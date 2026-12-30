import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument,visibleDocument,actorFor,applyOperations,diffDocuments} from '../netlify/lib/domain.mjs';
import {readChannel} from '../netlify/lib/notifications.mjs';
const user=(id,role)=>({id,email:id+'@example.test',name:id,roles:[role]});
const identities={super:user('root','academie'),dch:user('dch','dch'),direction:user('dg','direction'),manager:user('manager','manager'),other:user('other','manager'),admin:user('admin','admin'),trainer:user('trainer','formateur')};
const actor=k=>actorFor(identities[k]);
const fixture=()=>{
 const d=emptyDocument();
 d.employees=['a','b'].map((id,i)=>({id,matricule:id,nom:'PRIVE_'+id,prenom:'Test',service:i?'Autre':'Accueil',managerEmail:(i?'other':'manager')+'@example.test',skills:[]}));
 d.sessions=['a','b','c'].map((id,i)=>({id:'s'+id,courseId:['F01','F02','F03'][i],trainer:i?'Autre intervenant':'Formateur attribué',coordinator:'Académie',location:'Salle '+id,mode:'Présentiel',status:'Planifiée',occurrences:[{id:'o'+id,date:'2099-02-01',start:'08:00',end:'09:00'}]}));
 d.records=['a','b'].map(id=>({id:'r'+id,employeeId:id,courseId:id==='a'?'F01':'F02',sessionId:'s'+id,decision:'Validée',attendance:{['o'+id]:'À renseigner'},evaluations:{}}));
 d.records.push({id:'own',employeeId:'a',courseId:'F03',sessionId:null,decision:'Proposée',attendance:{},evaluations:{},proposerId:'admin'});
 d.audit.push({id:'audit',text:'Modification confidentielle',at:'2026-12-30T08:00:00Z'});
 d.notifications.push({id:'n',title:'Notification',view:'records',targetId:'ra',audience:{roles:['admin','dch','academie','manager','direction'],emails:[identities.manager.email]},readBy:[],actorId:'x',createdAt:'2026-12-30T08:00:00Z'});
 d.academyData={operations:{trainers:[{id:'t',name:'Formateur attribué',email:identities.trainer.email}]}};
 return d;
};
test('Cloisonnement serveur : chaque manager et formateur voit ses parcours, jamais le calendrier global ni le journal',()=>{
 const d=fixture();
 const ids=k=>visibleDocument(d,actor(k)).sessions.map(s=>s.id);
 for(const name of ['super','dch'])assert.deepEqual(ids(name),['sa','sb','sc']);
 assert.deepEqual(ids('manager'),['sa']);assert.deepEqual(ids('other'),['sb']);
 assert.deepEqual(ids('trainer'),['sa']);assert.deepEqual(ids('admin'),[]);
 assert.deepEqual(visibleDocument(d,actor('admin')).records.map(r=>r.id),['own']);
 assert.deepEqual(visibleDocument(d,actor('trainer')).records.map(r=>r.id),['ra']);
 const direction=visibleDocument(d,actor('direction'));
 assert.equal(direction.analytics.calendar.length,3);assert.deepEqual(direction.sessions,[]);assert.deepEqual(direction.records,[]);assert(!JSON.stringify(direction).includes('PRIVE_'));
 assert.equal(visibleDocument(d,actor('super')).audit.length,1);
 for(const name of ['dch','manager','other','admin','trainer','direction'])assert.deepEqual(visibleDocument(d,actor(name)).audit,[],name);
 for(const name of ['super','dch'])assert(visibleDocument(d,actor(name)).notifications.some(n=>n.id==='n'));
 for(const name of ['manager','other','admin','trainer','direction']){
  const view=visibleDocument(d,actor(name));assert.deepEqual(view.notifications,[],name);
  assert.throws(()=>readChannel(d,view,actor(name),{kind:'notifications',ids:['n']}),{status:403});
 }
 // Un homonyme ne suffit pas pour attribuer des formations.
 d.academyData.operations.trainers.push({id:'t2',name:'Formateur attribué',email:'autre@example.test'});
 assert.deepEqual(ids('trainer'),[]);
});
test('Identité de l’organisme et planification : contrôle serveur indépendamment de l’interface',()=>{
 const d=fixture(),after=structuredClone(d);after.settings.organization='Autre organisme';
 const ops=diffDocuments(d,after);
 for(const k of ['dch','manager','other','admin','trainer','direction'])assert.throws(()=>applyOperations(d,ops,actor(k),'Test'),{status:403},k);
 assert.equal(applyOperations(d,ops,actor('super'),'Test').settings.organization,'Autre organisme');
 const edited=structuredClone(d);edited.sessions[1].location='Autre salle';
 for(const k of ['manager','admin','trainer','direction'])assert.throws(()=>applyOperations(d,diffDocuments(d,edited),actor(k),'Test'),{status:403},k);
});
test('API transactionnelle : la DCH et un admin ordinaire ne peuvent pas modifier les paramètres, même par restauration',async()=>{
 const pg=new PGlite();try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release(){}};
  let identity=identities.super;
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>client}})});
  const origin='https://passeportcdl.netlify.app',call=body=>handler(new Request(origin+'/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:origin}:{},body:body?JSON.stringify(body):undefined}));
  let s=await(await call()).json();
  const before=s.state.settings,after={...before,city:'Autre ville'};
  for(const k of ['dch','admin','trainer','manager','direction']){
   identity=identities[k];
   assert.equal((await call({revision:s.revision,operations:[{collection:'settings',before,after}]})).status,403,k);
   assert.equal((await call({revision:s.revision,restore:{...emptyDocument(),settings:after}})).status,403,k);
  }
  identity=identities.super;
  const res=await call({revision:s.revision,operations:[{collection:'settings',before,after}]});assert.equal(res.status,200);
  s=await res.json();assert.equal(s.state.settings.city,'Autre ville');assert(s.state.audit.length);
  for(const k of ['dch','admin','trainer','manager','direction']){
   identity=identities[k];const v=await(await call()).json();assert.deepEqual(v.state.audit,[],k);
  }
 }finally{await pg.close();}
});

test('Périmètre PMS de l’administration : salariés autorisés identifiés même sans bilan',()=>{
 const d=fixture();d.employees[0].managerEmail=identities.admin.email;
 const adminView=visibleDocument(d,actor('admin'));assert.deepEqual(adminView.pmsEmployeeIds,['a']);
 assert.equal(adminView.employees.length,2);assert.equal(adminView.pmsReviews.length,0);
 assert(!('pmsEmployeeIds' in visibleDocument(d,actor('direction'))));
 assert.deepEqual(visibleDocument(d,actor('trainer')).pmsEmployeeIds,[]);
});
