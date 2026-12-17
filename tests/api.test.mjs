import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument,diffDocuments} from '../netlify/lib/domain.mjs';
const user={id:'admin-id',email:'admin@cdl.test',name:'Admin',roles:['admin']};
const origin='https://passeportcdl.netlify.app';
const request=(body,options={})=>new Request(origin+'/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json','Origin':origin,...options.headers}:{},body:body?JSON.stringify(body):undefined});
test('l’API refuse un visiteur non connecté avant tout accès à la base',async()=>{let touched=false;const handler=createHandler({getUser:async()=>null,getDatabase:()=>{touched=true}});assert.equal((await handler(request())).status,401);assert.equal(touched,false)});
test('l’API refuse un compte sans rôle et une origine externe',async()=>{const unauthorized=createHandler({getUser:async()=>({...user,roles:[]}),getDatabase:()=>({pool:{connect:async()=>({query:async()=>({rows:[]}),release(){}})}})});assert.equal((await unauthorized(request())).status,403);const handler=createHandler({getUser:async()=>user});assert.equal((await handler(request({revision:0,operations:[]},{headers:{Origin:'https://autre.test'}}))).status,403)});
test('migration SQL, écriture transactionnelle, conflit et restauration sur un vrai moteur Postgres local',async()=>{
 const pg=new PGlite();await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));const client={query:(...args)=>pg.query(...args),release:()=>{}};const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>client}})});
 const first=await(await handler(request())).json();assert.equal(first.revision,0);assert.equal(first.state.schema,3);
 const next=structuredClone(first.state);next.employees.push({id:'e1',matricule:'CDL-001',nom:'TEST',prenom:'Salarié',skills:[],managerEmail:'manager@cdl.test'});
 const write=await handler(request({revision:0,operations:diffDocuments(first.state,next),description:'Création salarié'}));assert.equal(write.status,200);const saved=await write.json();assert.equal(saved.revision,1);assert.equal(saved.state.employees.length,1);
 const stale=await handler(request({revision:0,operations:diffDocuments(first.state,next)}));assert.equal(stale.status,409);assert.equal((await stale.json()).revision,1);
 const broken=structuredClone(saved.state);broken.employees[0].matricule='';const denied=await handler(request({revision:1,operations:diffDocuments(saved.state,broken)}));assert.equal(denied.status,422);
 const intact=await(await handler(request())).json();assert.equal(intact.revision,1);assert.equal(intact.state.employees[0].matricule,'CDL-001');
 const restored=await handler(request({revision:1,operations:diffDocuments(intact.state,emptyDocument()),restore:emptyDocument()}));assert.equal(restored.status,200);assert.equal((await restored.json()).revision,2);
 const versions=await pg.query('SELECT revision FROM walyah_passport_v3_versions ORDER BY revision');assert.deepEqual(versions.rows.map(r=>r.revision),[0,1]);const audit=await pg.query('SELECT actor_id,actor_role FROM walyah_passport_v3_audit');assert.equal(audit.rows.length,2);assert.equal(audit.rows[0].actor_id,user.id);await pg.close();
});
test('API : demande administrateur, notification DCH, échange interne et synthèse direction persistés',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release:()=>{}};let identity=user;
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>client}})});
  const load=async()=>{const response=await handler(request());assert.equal(response.status,200);return response.json();};
  const update=async(snapshot,mutate)=>{const next=structuredClone(snapshot.state);mutate(next);const response=await handler(request({revision:snapshot.revision,operations:diffDocuments(snapshot.state,next)}));assert.equal(response.status,200,await response.clone().text());return response.json();};
  let snapshot=await load();
  await update(snapshot,n=>n.employees.push({id:'e1',matricule:'001',nom:'CONFIDENTIEL',prenom:'Test',service:'Accueil',email:'salarie@example.test',managerEmail:'manager@example.test',skills:[]}));
  identity={id:'m',email:'manager@example.test',name:'Manager',roles:['manager']};snapshot=await load();assert.equal((await handler(request({revision:snapshot.revision,operations:[]}))).status,403);identity=user;snapshot=await load();
  snapshot=await update(snapshot,n=>n.records.push({id:'r1',employeeId:'e1',courseId:'F01',decision:'Proposée',sessionId:null,evaluations:{},attendance:{}}));
  identity={id:'d',email:'dch@example.test',name:'DCH',roles:['dch']};snapshot=await load();assert.equal(snapshot.state.notifications.length,1);
  snapshot=await update(snapshot,n=>n.notifications[0].readBy.push('d'));assert(snapshot.state.notifications[0].readBy.includes('d'));
  snapshot=await update(snapshot,n=>n.messages.push({id:'message',subject:'Planning proposé',body:'Prévoir une séance.',audience:{roles:['direction'],emails:[]},readBy:[]}));
  identity={id:'dg',email:'direction@example.test',name:'Direction',roles:['direction']};snapshot=await load();assert.equal(snapshot.state.analytics.employees,1);assert.deepEqual(snapshot.state.employees,[]);assert(!JSON.stringify(snapshot.state).includes('CONFIDENTIEL'));assert.equal(snapshot.state.messages.length,1);assert.equal(snapshot.state.notifications.length,1);
  assert.equal((await handler(request({revision:snapshot.revision,operations:[]}))).status,403);
 }finally{await pg.close();}
});
