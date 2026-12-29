import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument,actorFor,visibleDocument} from '../netlify/lib/domain.mjs';
import {effectiveActor,listAccounts,changeAccess} from '../netlify/lib/permissions.mjs';
const person=(id,...roles)=>({id,email:id+'@example.test',name:id,roles,userMetadata:{roles:['academie'],secret:'non-public'}});
const root=person('root','Académie'),account=person('compte'),admin=person('admin','admin');
const dir={
 async getUser(id){return [root,admin,account].find(u=>u.id===id);},
 async listUsers({page}){return [[root,admin],[account]][page-1]||[];}
};
const action=(a,profile,more={})=>({action:'save',id:a.id,email:a.email,profile,wasSuspended:a.suspended,previous:a.profile,services:null,...more});
function fixture(){
 const doc=emptyDocument();
 doc.employees=['Accueil','Soins','Accueil'].map((service,i)=>({id:'e'+i,matricule:'M'+i,nom:'NOM'+i,prenom:'Prénom',service,managerEmail:'ancien@example.test',skills:[]}));
 return doc;
}
test('Annuaire réservé à l’Académie, plusieurs pages, données minimales et compte personnel protégé',async()=>{
 const actor=actorFor(root),doc=fixture();
 const accounts=await listAccounts(dir,doc,actor);
 assert.equal(accounts.length,3);assert(!JSON.stringify(accounts).includes('non-public'));
 const self=accounts.find(a=>a.self);assert.equal(self.id,root.id);
 await assert.rejects(changeAccess(dir,doc,actor,action(self,'manager')),{status:403});
 for(const role of ['admin','formateur','manager','direction','collaborateur','dch']){
  const user=actorFor(person('u',role));
  await assert.rejects(listAccounts(dir,doc,user),{status:403});
  await assert.rejects(changeAccess(dir,doc,user,action(self,'dch')),{status:403});
 }
 const a=accounts.find(x=>x.id===account.id);
 await assert.rejects(changeAccess(dir,doc,actor,action(a,'academie')),{status:422});
 await assert.rejects(changeAccess(dir,doc,actor,action(a,'unknown')),{status:422});
 await assert.rejects(changeAccess(dir,doc,actor,action(a,'manager',{services:['Inconnu']})),{status:422});
 await assert.rejects(changeAccess(dir,doc,actor,action(a,'admin',{email:'autre@example.test'})),{status:409});
 await assert.rejects(listAccounts({listUsers(){throw Error('confidentiel')}},doc,actor),{status:503});
});
test('Profils pédagogiques et super administration distincts, changement d’adresse, délégation et retrait immédiat',async()=>{
 let doc=fixture();
 for(const profile of ['formateur','academie','manager','direction','admin','dch']){
  const a=(await listAccounts(dir,doc,actorFor(root))).find(x=>x.id===account.id);
  doc=await changeAccess(dir,doc,actorFor(root),action(a,profile,{confirmSuper:true,canDelete:false}));
  const actual=effectiveActor(doc,account);
  assert.equal(actual.academy,profile==='academie');
  assert.equal(actual.readOnly,['manager','direction'].includes(profile));
  assert.equal(actual.canDelete,profile==='academie');
  assert.equal(actual.role,({academie:'admin',formateur:'academie'})[profile]||profile);
  assert.equal(!!visibleDocument(doc,actual).academyData,profile==='academie');
  assert.throws(()=>effectiveActor(doc,{...account,email:'autre@example.test'}),{status:423});
 }
 assert.equal(doc.academyData.rightsHistory.length,6);
});
test('API PostgreSQL · compte sans rôle, services, suspension, réactivation, suppression conditionnelle et refus de restauration',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  let user=root,rev=0;
  const handler=createHandler({getUser:async()=>user,directory:dir,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';
  async function request(payload,status=200,path=''){
   const r=await handler(new Request(origin+'/api/passport'+path,payload?{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({revision:rev,...payload})}:{}));
   const result=await r.json();assert.equal(r.status,status,result.error);if(r.ok)rev=result.revision;return result;
  }
  const accountInfo=async()=>{user=root;return (await request(null,200,'?users=1')).accounts.find(a=>a.id===account.id);};
  await request({restore:fixture()});
  user=account;await request(null,403);
  const first=await accountInfo();
  await request({accessCommand:action(first,'manager',{services:['Accueil']})});
  user=account;let reply=await request();assert.deepEqual(reply.state.employees.map(e=>e.id),['e0','e2']);
  assert.equal(reply.user.readOnly,true);assert(!reply.state.academyData);
  await request(null,403,'?users=1');await request({deleteEmployeeIds:['e1']},403);
  user=person('ancien','manager');assert.equal((await request()).state.employees.length,3);
  let a=await accountInfo();assert.deepEqual(a.services,['Accueil']);
  await request({accessCommand:action(a,'manager',{services:['Soins']})});
  user=account;assert.deepEqual((await request()).state.employees.map(e=>e.id),['e1']);
  a=await accountInfo();await request({accessCommand:action(a,'manager',{employeeIds:['e0'],services:null})});
  user=account;assert.deepEqual((await request()).state.employees.map(e=>e.id),['e0']);
  const {SERVICE_OBSERVATION_GRIDS}=await import('../shared/operations.mjs'),grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.id==='preset-service-common');
  const command={action:'manager-observation-save',employeeId:'e0',value:{date:'2025-12-01',gridId:grid.id,checks:grid.criteria.map((label,i)=>({label,result:i===0?'Conforme':'Non observé',comment:''}))}};
  await request({academyCommand:{...command,employeeId:'e1'}},403);
  let observation=await request({academyCommand:command});
  assert.equal(observation.state.managerObservations.length,1);assert.equal(observation.state.managerObservations[0].employeeId,'e0');
  assert.equal(observation.state.academyData,undefined);
  user=root;assert.equal((await request()).state.academyData.operations.observations[0].employeeId,'e0');

  a=await accountInfo();
  await request({accessCommand:action(a,'manager',{action:'suspend'})});
  user=account;await request(null,423);await request({operations:[]},423);await request(null,423,'?photo=e1');
  a=await accountInfo();assert(a.suspended);
  await request({accessCommand:action(a,'admin',{canDelete:false})});
  user=account;reply=await request();assert.equal(reply.user.role,'admin');assert.equal(reply.user.canDelete,false);
  await request({deleteEmployeeIds:['e0']},403);await request({restore:emptyDocument()},403);
  await request({operations:[{collection:'employees',before:reply.state.employees[0],after:null,id:'e0'}]},403);
  await request({accessCommand:action(a,'academie',{confirmSuper:true})},403);
  a=await accountInfo();
  await request({accessCommand:action(a,'dch',{canDelete:true})});
  user=account;assert.equal((await request({deleteEmployeeIds:['e0']})).state.employees.length,2);
  user=root;assert.equal((await request()).state.academyData.rightsHistory.length,6);
 }finally{await pg.close();}
});

test('Invitation · permissions validées avant envoi, lien salarié unique, statut et accès au service',async()=>{
 const {inviteAccount}=await import('../netlify/lib/permissions.mjs');
 const doc=fixture(),actor=actorFor(root),people=[root,admin,account];let calls=0;
 const directory={async listUsers({page}){return page===1?people:[]},async getUser(id){return people.find(u=>u.id===id)},async inviteUser(email){calls++;const u={id:'invite-'+calls,email,invitedAt:'2026-12-18T10:00:00Z',roles:[]};people.push(u);return u;}};
 const cmd={action:'invite',email:'  manager@example.test ',name:'Manager clinique',employeeId:'e0',profile:'manager',services:['Accueil'],canDelete:false,confirmSuper:false};
 for(const role of ['admin','dch','formateur','manager','direction','collaborateur'])await assert.rejects(inviteAccount(directory,doc,actorFor(person('no',role)),cmd),{status:403});
 for(const bad of [{profile:'academie',services:null},{services:[]},{services:['Inconnu']},{email:'invalide'},{email:'compte@example.test'},{employeeId:'absent'},{profile:'collaborateur',services:null,employeeId:null}]){
  await assert.rejects(inviteAccount(directory,doc,actor,{...cmd,...bad}),{status:422});
 }
 assert.equal(calls,0);
 const next=await inviteAccount(directory,doc,actor,cmd);
 assert.equal(calls,1);assert.equal(doc.employees[0].email,undefined);assert.equal(next.employees[0].email,'manager@example.test');
 const granted=people.at(-1),actual=effectiveActor(next,granted);
 assert.equal(actual.role,'manager');assert.equal(actual.name,'Prénom NOM0');assert.equal(actual.readOnly,true);
 assert.deepEqual(visibleDocument(next,actual).employees.map(e=>e.id),['e0','e2']);
 const info=(await listAccounts(directory,next,actor)).find(a=>a.id===granted.id);
 assert.equal(info.status,'invited');assert.equal(info.profile,'manager');assert.deepEqual(info.services,['Accueil']);
 granted.confirmedAt='2026-12-18T12:00:00Z';
 assert.equal((await listAccounts(directory,next,actor)).find(a=>a.id===granted.id).status,'active');
 await assert.rejects(inviteAccount(directory,next,actor,cmd),{status:422});assert.equal(calls,1);
 const next2=await inviteAccount(directory,next,actor,{...cmd,email:'manager2@example.test',name:'Second manager',employeeId:null});
 assert.deepEqual(visibleDocument(next2,effectiveActor(next2,people.at(-1))).employees.map(e=>e.id),['e0','e2']);
 assert.deepEqual(visibleDocument(next2,effectiveActor(next2,granted)).employees.map(e=>e.id),['e0','e2']);
 assert.equal(next2.academyData.rightsHistory.at(-1).action,'invite');
 await assert.rejects(inviteAccount(directory,next2,actor,{...cmd,email:'autre@example.test'}),{status:422});
 assert.equal(calls,2);
});

test('Invitation Identity · requête POST documentée, aucune donnée ou jeton exposé, réponses vides et erreurs',async()=>{
 const {inviteIdentityUser}=await import('../netlify/lib/permissions.mjs');
 let request;
 const config=()=>({url:'https://example.test/.netlify/identity',token:'SECRET_TEST'});
 const result=await inviteIdentityUser('new@example.test',{getConfig:config,fetcher:async(url,options)=>{request={url,...options};return Response.json({id:'new-id',email:'new@example.test',secret:'should-never-return'});}});
 assert.deepEqual(result,{id:'new-id',email:'new@example.test'});assert.equal(request.url,'https://example.test/.netlify/identity/invite');assert.equal(request.method,'POST');assert.equal(request.redirect,'error');
 assert.deepEqual(JSON.parse(request.body),{email:'new@example.test'});assert.equal(request.headers.Authorization,'Bearer SECRET_TEST');
 assert.equal(await inviteIdentityUser('new@example.test',{getConfig:config,fetcher:async()=>new Response(null,{status:204})}),null);
 await assert.rejects(inviteIdentityUser('new@example.test',{getConfig:()=>null,fetcher:async()=>assert.fail('pas d’appel sans configuration')}),{status:503});
 await assert.rejects(inviteIdentityUser('new@example.test',{getConfig:config,fetcher:async()=>new Response('SECRET_TEST',{status:422})}),err=>err.status===422&&!err.message.includes('SECRET_TEST'));
});

test('API PostgreSQL · invitation externe Direction, salarié rattaché et annuaire persistant ; aucun accès forgé',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  let user=root,rev=0,calls=0;
  const people=[root];const directory={async listUsers({page}){return page===1?people:[]},async getUser(id){return people.find(u=>u.id===id)},async inviteUser(email){calls++;people.push({id:'new-'+calls,email,invitedAt:new Date().toISOString(),roles:[]});return null;}};
  const handler=createHandler({getUser:async()=>user,directory,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';
  async function request(payload,status=200,path=''){
   const r=await handler(new Request(origin+'/api/passport'+path,payload?{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({revision:rev,...payload})}:{}));
   const result=await r.json();assert.equal(r.status,status,result.error);if(r.ok)rev=result.revision;return result;
  }
  await request({restore:fixture()});const direction={action:'invite',email:'dg@example.test',name:'Direction',employeeId:null,profile:'direction',services:null};
  user=person('RH','dch');await request({accessCommand:direction},403);assert.equal(calls,0);
  user=root;let reply=await request({accessCommand:direction});assert.equal(reply.state.academyData.permissions.length,1);
  user=people.at(-1);reply=await request();assert.equal(reply.user.role,'direction');assert.equal(reply.state.employees.length,0);await request({accessCommand:direction},403);
  user=root;await request({accessCommand:{action:'invite',email:'salarie@example.test',name:'Salarié',employeeId:'e1',profile:'collaborateur',services:null}},422);
  user={...person('salarie','collaborateur'),email:'salarie@example.test'};await request(null,403);await request(null,403,'?users=1');
  user=root;const accounts=(await request(null,200,'?users=1')).accounts;assert.equal(accounts.length,2);assert.equal(accounts.filter(a=>a.status==='invited').length,1);
  const before=rev;await request({accessCommand:direction},422);assert.equal(calls,1);assert.equal(rev,before);
 }finally{await pg.close();}
});
