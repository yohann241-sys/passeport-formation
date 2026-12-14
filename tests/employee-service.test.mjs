import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {assignEmployeesToService,employeeServiceChoices} from '../shared/employee-service.mjs';
import {emptyDocument,applyOperations,diffDocuments} from '../netlify/lib/domain.mjs';
import {createHandler} from '../netlify/functions/passport.mjs';
const dch={id:'d',name:'DCH',email:'dch@example.test',role:'dch'};
function fixture(){const doc=emptyDocument();doc.employees=[{id:'e1',matricule:'001',nom:'UN',service:'Accueil',poste:'Agent',managerEmail:'manager@example.test',baselineStatus:'À compléter',baselineNotes:'Bilan à faire',baselineGridHistory:[],skills:[]},{id:'e2',matricule:'002',nom:'DEUX',service:'Soins',poste:'Infirmier',baselineGridHistory:[],skills:[]},{id:'e3',matricule:'003',nom:'TROIS',service:'Équipe support',poste:'Technicien',baselineGridHistory:[],skills:[]}];doc.records=[{id:'r',employeeId:'e1',courseId:'F01',decision:'Proposée',sessionId:null,evaluations:{},attendance:{}}];return doc;}
test('services : un nouveau service regroupe seulement les salariés choisis et conserve leurs dossiers',()=>{
 const doc=fixture(),before=structuredClone(doc);const result=assignEmployeesToService(doc,{service:'  Unité   de formation ',employeeIds:['e1','e2']},dch);
 assert.equal(result.service,'Unité de formation');assert.deepEqual(result.changedIds,['e1','e2']);assert.equal(doc.employees.length,3);
 for(const id of ['e1','e2']){const old=before.employees.find(e=>e.id===id);assert.deepEqual(doc.employees.find(e=>e.id===id),{...old,service:result.service});}
 assert.deepEqual(doc.employees[2],before.employees[2]);assert.deepEqual(doc.records,before.records);assert.deepEqual(doc.pmsReviews,before.pmsReviews);
 assert(employeeServiceChoices(doc).includes('Unité de formation'));
});
test('services : intitulés existants réutilisés, variantes regroupées et rattachements identiques sans modification',()=>{
 const doc=fixture();doc.employees.push({id:'e4',service:' EQUIPE   SUPPORT '});
 assert.equal(employeeServiceChoices(doc).filter(s=>s.toLowerCase().includes('support')).length,1);
 const result=assignEmployeesToService(doc,{service:'equipe    support',employeeIds:['e1','e3']},dch);
 assert.equal(result.service,'Équipe support');assert.deepEqual(result.changedIds,['e1']);
 const again=assignEmployeesToService(doc,{service:'Équipe support',employeeIds:['e1','e3']},dch);assert.deepEqual(again.changedIds,[]);
});
test('services : sélection invalide, libellé vide et salarié absent refusés avant toute mutation',()=>{
 for(const input of [{service:'Nouveau',employeeIds:[]},{service:'Nouveau',employeeIds:['e1','e1']},{service:'Nouveau',employeeIds:['e1','absent']},{service:' ',employeeIds:['e1']},{service:'s'.repeat(161),employeeIds:['e1']},{service:42,employeeIds:['e1']},{service:'Nouveau',employeeIds:Array.from({length:5001},(_,i)=>'e'+i)}]){const doc=fixture(),before=structuredClone(doc);assert.throws(()=>assignEmployeesToService(doc,input,dch));assert.deepEqual(doc,before);}
});
test('services : permissions conservées pour le groupe et refus serveur des comptes en consultation ou managers',()=>{
 for(const role of ['admin','dch','academie']){const before=fixture(),next=structuredClone(before),actor={...dch,role};assignEmployeesToService(next,{service:'Unité de formation',employeeIds:['e1','e2']},actor);const saved=applyOperations(before,diffDocuments(before,next),actor,'Affectation groupée');assert.equal(saved.employees[0].service,'Unité de formation');assert.equal(saved.employees[1].service,'Unité de formation');assert.deepEqual(saved.records,before.records);}
 for(const role of ['manager','collaborateur','direction']){assert.throws(()=>assignEmployeesToService(fixture(),{service:'Nouveau',employeeIds:['e1']},{...dch,role}),{status:403});const before=fixture(),next=structuredClone(before);next.employees[0].service=next.employees[1].service='Nouveau';assert.throws(()=>applyOperations(before,diffDocuments(before,next),{...dch,role,email:'manager@example.test'},'Tentative'),{status:403});}
});
test('API Postgres : affectation groupée persistée, révision concurrente et lot invalide sans écriture partielle',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release(){}},handler=createHandler({getUser:async()=>({id:dch.id,name:dch.name,email:dch.email,roles:['dch']}),getDatabase:()=>({pool:{connect:async()=>client}})});
  const request=body=>new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined});
  let snapshot=await(await handler(request())).json();let response=await handler(request({revision:snapshot.revision,operations:diffDocuments(snapshot.state,fixture())}));assert.equal(response.status,200);snapshot=await response.json();
  const next=structuredClone(snapshot.state);assignEmployeesToService(next,{service:'Unité de formation',employeeIds:['e1','e2']},dch);const payload={revision:snapshot.revision,operations:diffDocuments(snapshot.state,next),description:'Affectation à Unité de formation'};
  response=await handler(request(payload));assert.equal(response.status,200);snapshot=await response.json();assert.deepEqual(snapshot.state.employees.slice(0,2).map(e=>e.service),['Unité de formation','Unité de formation']);assert.equal(snapshot.state.employees[2].service,'Équipe support');assert.equal(snapshot.state.employees[0].baselineStatus,'À compléter');assert.equal(snapshot.state.records[0].employeeId,'e1');
  assert.equal((await handler(request(payload))).status,409);
  const bad=structuredClone(snapshot.state);bad.employees[0].service='Ne doit pas être enregistré';bad.employees[1].matricule='';response=await handler(request({revision:snapshot.revision,operations:diffDocuments(snapshot.state,bad)}));assert.equal(response.status,422);
  const reloaded=await(await handler(request())).json();assert.equal(reloaded.revision,snapshot.revision);assert.deepEqual(reloaded.state,snapshot.state);
  const versions=await pg.query('SELECT revision FROM walyah_passport_v3_versions ORDER BY revision');assert.deepEqual(versions.rows.map(r=>r.revision),[0,1]);
 }finally{await pg.close();}
});
