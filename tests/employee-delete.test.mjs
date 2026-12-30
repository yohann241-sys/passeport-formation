import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {emptyDocument,deleteEmployeeBatch,validateDocument,applyOperations,diffDocuments} from '../netlify/lib/domain.mjs';
import {employeeDeletionSummary} from '../shared/employee-delete.mjs';
import {createHandler} from '../netlify/functions/passport.mjs';
const admin={id:'admin',name:'Administrateur',email:'admin@example.test',role:'admin'};
const dch={id:'dch',name:'DCH',email:'dch@example.test',role:'dch'};
function fixture(){
 const d=emptyDocument();
 d.employees=[1,2,3].map(n=>({id:'e'+n,matricule:'00'+n,nom:'TEST '+n,service:n===2?'Soins':'Accueil',skills:[],managerEmail:'manager'+n+'@example.test'}));
 d.sessions=[{id:'s1',courseId:'F01',status:'Réalisée',trainer:'Formateur',location:'CDL',mode:'Présentiel',coordinator:'Académie',occurrences:[{id:'o',date:'2026-01-01',start:'08:00',end:'09:00'}]}];
 d.records=[1,2].map(n=>({id:'r'+n,employeeId:'e'+n,courseId:'F01',sessionId:'s1',decision:'Validée',evaluations:{},attendance:{o:'Présent'}}));
 d.pmsReviews=[1,2].map(n=>({id:'p'+n,employeeId:'e'+n,periodStart:'2026-01-01',periodEnd:'2026-01-31',trainingWeight:0,status:'Validé',comments:'Bilan observé',reviewNote:'Avis DCH',validatedBy:'DCH',validatedAt:'2026-02-01T12:00:00Z',snapshot:{performance:100,training:null,global:100},history:[{comments:'Ancienne appréciation'}],metrics:[{id:'metric'+n,category:'Qualité',label:'Conformité',target:80,actual:80,baseline:70,weight:1,evidence:'Registre',action:'Suivi',dueDate:'2026-02-28',recordId:'r'+n}]}));
 d.legacyArchive=[{employeeId:'e1',matricule:'001'},{employeeId:'e2',matricule:'002'},{matricule:'003'}];
 const notification=(id,view,targetId)=>({id,view,targetId,audience:{roles:['dch'],emails:[]},readBy:[],title:'Suivi',text:'Bilan',createdAt:'2026-02-01T12:00:00Z'});
 d.notifications=[notification('n1','employees','e1'),notification('n2','pms','p1'),notification('n3','employees','e2'),notification('n4','pms','p2'),notification('n5','evaluations','r1')];
 d.messages=[{id:'message',subject:'Organisation',body:'Session commune',senderId:'dch',senderName:'DCH',senderEmail:dch.email,senderRole:'dch',createdAt:'2026-02-01T12:00:00Z',readBy:[],audience:{roles:['academie'],emails:[]}}];
 return validateDocument(d);
}
test('suppression individuelle : dossiers associés retirés, autres salariés et sessions partagées conservés',()=>{
 const current=fixture(),saved=structuredClone(current),summary=employeeDeletionSummary(current,['e1']);
 assert.equal(summary.employees.length,1);assert.equal(summary.records.length,1);assert.equal(summary.pms.length,1);assert.equal(summary.notifications.length,3);
 const next=deleteEmployeeBatch(current,['e1'],dch);
 assert.deepEqual(current,saved);assert.deepEqual(next.employees.map(e=>e.id),['e2','e3']);assert.deepEqual(next.records.map(r=>r.id),['r2']);assert.deepEqual(next.pmsReviews.map(r=>r.id),['p2']);
 assert.deepEqual(next.sessions,current.sessions);assert.deepEqual(next.messages,current.messages);assert.deepEqual(next.pmsReviews[0],current.pmsReviews[1]);
 assert.deepEqual(next.notifications.map(n=>n.id),['n3','n4']);assert(!next.legacyArchive.some(a=>a.employeeId==='e1'));assert.match(next.audit.at(-1).text,/1 employé/);assert.equal(next.audit.at(-1).actorId,dch.id);
});
test('suppression par sélection : un groupe puis la totalité des employés, sans retirer les sessions',()=>{
 const d=fixture(),group=deleteEmployeeBatch(d,['e1','e3'],admin);assert.deepEqual(group.employees.map(e=>e.id),['e2']);assert.deepEqual(group.legacyArchive,[{employeeId:'e2',matricule:'002'}]);
 const all=deleteEmployeeBatch(d,['e1','e2','e3'],admin);for(const key of ['employees','records','pmsReviews','legacyArchive','notifications'])assert.deepEqual(all[key],[],key);assert.equal(all.sessions.length,1);assert.equal(all.messages.length,1);validateDocument(all);
});
test('suppression : droits vérifiés côté serveur et sélections invalides ou périmées refusées',()=>{
 const d=fixture();for(const role of ['manager','academie','collaborateur','direction'])assert.throws(()=>deleteEmployeeBatch(d,['e1'],{...admin,role}),{status:403});
 for(const ids of [[],null,'e1',['e1','e1'],[null]])assert.throws(()=>deleteEmployeeBatch(d,ids,admin),{status:422});
 assert.throws(()=>deleteEmployeeBatch(d,['e1','absent'],dch),{status:409});assert.equal(d.employees.length,3);
 const next=structuredClone(d);next.employees=[];assert.throws(()=>applyOperations(d,diffDocuments(d,next),admin,'Suppression directe'),{status:403});
});
test('API : suppression transactionnelle DCH, protection des droits, conflits et sauvegarde de la version antérieure',async()=>{
 const pg=new PGlite();try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release(){}};let identity={...admin,roles:['academie']};
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>client}})});
  const request=body=>new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined});
  const send=body=>handler(request(body));const load=async()=>(await send()).json();
  let snapshot=await load();const seeded=await send({revision:snapshot.revision,operations:[],restore:fixture()});assert.equal(seeded.status,200);snapshot=await seeded.json();
  identity={id:'manager1',name:'Manager',email:'manager1@example.test',roles:['manager']};assert.equal((await send({revision:snapshot.revision,deleteEmployeeIds:['e1']})).status,403);
  identity={...dch,roles:['dch']};assert.equal((await send({revision:snapshot.revision,deleteEmployeeIds:['e1'],operations:[{collection:'settings'}]})).status,422);
  assert.equal((await send({revision:snapshot.revision,deleteEmployeeIds:['e1','missing']})).status,409);
  const result=await send({revision:snapshot.revision,deleteEmployeeIds:['e1','e3'],operations:[]});assert.equal(result.status,200,await result.clone().text());const deleted=await result.json();assert.equal(deleted.revision,snapshot.revision+1);assert.deepEqual(deleted.state.employees.map(e=>e.id),['e2']);assert.equal(deleted.state.pmsReviews.length,1);
  assert.equal((await send({revision:snapshot.revision,deleteEmployeeIds:['e2']})).status,409);
  const archived=await pg.query('SELECT document FROM walyah_passport_v3_versions WHERE revision=$1',[snapshot.revision]);assert.equal(archived.rows[0].document.employees.length,3);assert.equal(archived.rows[0].document.pmsReviews.length,2);
  const audit=await pg.query('SELECT actor_role,changed_ids FROM walyah_passport_v3_audit ORDER BY revision DESC LIMIT 1');assert.equal(audit.rows[0].actor_role,'dch');assert.equal(audit.rows[0].changed_ids.length,2);
  identity={...admin,roles:['academie']};const restored=await send({revision:deleted.revision,operations:[],restore:archived.rows[0].document});assert.equal(restored.status,200);assert.equal((await restored.json()).state.employees.length,3);
 }finally{await pg.close();}
});
