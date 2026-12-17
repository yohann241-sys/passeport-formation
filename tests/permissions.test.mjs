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
 for(const profile of ['formateur','academie','manager','direction','admin','dch','collaborateur']){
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
 assert.equal(doc.academyData.rightsHistory.length,7);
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
  user=root;assert.equal((await request()).state.academyData.rightsHistory.length,5);
 }finally{await pg.close();}
});
