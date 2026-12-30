import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {actorFor,emptyDocument,visibleDocument,official,applyOperations} from '../netlify/lib/domain.mjs';
import {sheets,weekly,weekOf} from '../shared/academy.mjs';
import {inScope} from '../netlify/lib/scope.mjs';
const identity=(role,email=role+'@example.test')=>({roles:[role],email,id:role,name:'Compte '+role});
const fixture=()=>{
 const d=emptyDocument();
 d.employees=['Accueil','Soins','Accueil'].map((service,i)=>({id:'e'+i,nom:'TEMOIN'+i,prenom:'Exemple',service,matricule:'M'+i,skills:[],managerEmail:i?'autre@example.test':'ancien@example.test'}));
 d.sessions=[{id:'s',courseId:'F01',trainer:'Intervenant',mode:'Présentiel',location:'Salle',coordinator:'CDL',status:'Réalisée',occurrences:[{id:'o',date:'2025-01-03',start:'08:00',end:'09:30'}]}];
 d.records=d.employees.slice(0,2).map((e,i)=>({id:'r'+i,employeeId:e.id,sessionId:'s',courseId:'F01',decision:'Validée',attendance:{o:i?'Absent':'À renseigner'},evaluations:{}}));
 return d;
};
test('Droits explicites de l’Académie et lecture seule même en présence de plusieurs rôles',()=>{
 for(const role of ['Académie','academie','academy']){
  const actor=actorFor(identity(role));assert.equal(actor.role,'admin');assert.equal(actor.academy,true);
 }
 for(const role of ['formateur','admin','dch','manager','direction','collaborateur'])assert.equal(actorFor({...identity(role),userMetadata:{roles:['academie']}}).academy,false);
 for(const role of ['manager','direction']){
  const actor=actorFor({...identity(role),roles:['admin',role]});assert.equal(actor.readOnly,true);
  assert.throws(()=>applyOperations(fixture(),[{collection:'records'}],{role},'x'),{status:403});
 }
 assert.equal(visibleDocument(fixture(),{role:'manager',email:''}).employees.length,0);
});
test('Semaine à cheval sur deux années, séances multiples, formateurs et absences',()=>{
 const d=fixture();
 d.sessions[0].occurrences.push({id:'o2',date:'2025-01-05',start:'08:00',end:'09:00'},{id:'o3',date:'2025-01-06',start:'08:00',end:'09:00'});
 d.records[0].attendance={o:'Présent',o2:'Présent'};
 d.sessions.push({...d.sessions[0],id:'ext',externalTraining:true,trainer:'Expert',provider:'Club',occurrences:[{id:'b',date:'2024-12-30',start:'09:00',end:'10:00'}]});
 d.records.push(...d.records.map(r=>({...r,id:r.id+'b',sessionId:'ext',attendance:{b:'Présent'}})));
 const w=weekly(sheets(d,official),'2025-01-01');
 assert.deepEqual(weekOf(w.start),{start:'2024-12-30',end:'2025-01-05'});
 assert.equal(w.people,2);assert.equal(w.sessions,2);assert.equal(w.occurrences,3);assert.equal(w.minutes,210);assert.equal(w.personMinutes,270);
 assert.deepEqual(w.external,['Expert (Club)']);assert.deepEqual(w.internal,['Intervenant']);assert.equal(w.incomplete,3);
});
test('API et PostgreSQL · restriction par service, signature manuscrite, brouillon, transmission et isolation',async()=>{
 const pg=new PGlite();
 try{
  for(const file of ['20261028000100_passport_v3','20261217000100_attendance'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+file+'.sql',import.meta.url),'utf8'));
  let user=identity('Académie');
  const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';
  let rev=0;
  async function api(body,path='',status=200){
   const r=await handler(new Request(origin+'/api/passport'+path,body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({revision:rev,...body})}:{}));
   assert.equal(r.status,status,await r.clone().text());
   if(path&&status===200)return r.text();
   const data=await r.json();if(r.ok)rev=data.revision;return data.state;
  }
  const command=(academyCommand,status)=>api({academyCommand},'',status);
  const grant={action:'grant',service:'Accueil',emails:['responsable@example.test']};
  await api({restore:fixture()});
  await command(grant);
  const sign={action:'sign',sessionId:'s',occurrenceId:'o',recordId:'r0',ink:[[[0,2],[40,10],[30,90],[10,40]]]};
  const report={action:'send',day:'2025-01-03',notes:{issues:'Délais',actions:'Tutorat',needs:'Exercices'}};
  await command({...sign,ink:[]},422);await command({...sign,recordId:'r1'},422);
  await command({...report,action:'draft'});
  const validated=await command({action:'session-validate',sessionId:'s',confirmed:true});
  assert.equal(validated.records[0].attendance.o,'Présent');assert.equal(validated.records[1].attendance.o,'Absent');
  const beforeSign=await command({...report,sections:['counts']});assert.match(beforeSign.academyData.sent[0].body,/1 personne/);assert(!beforeSign.academyData.sent[0].body.includes('Émargements'));
  const saved=await command(sign);await command(sign,422);
  assert.equal(saved.records[0].attendance.o,'Présent');
  const signature='?signature='+saved.academyData.signatures[0].id;
  assert.match(await api(null,signature),/<path /);
  const view=await command(report);
  assert.equal(view.academyData.sent.length,2);assert.equal(view.academyData.drafts.length,0);
  await command(report,422);
  const m=identity('manager','responsable@example.test');
  assert(inScope(view,actorFor(m),view.employees[2]));
  assert(!inScope(view,actorFor(m),{...view.employees[2],service:'Soins',managerEmail:m.email}));
  assert(!inScope(view,actorFor(identity('manager','ancien@example.test')),view.employees[0]));
  for(user of [m,identity('direction'),identity('dch'),identity('admin'),identity('formateur'),identity('collaborateur')]){
   if(user.roles[0]==='collaborateur'){await api(null,'',403);await api(null,signature,403);await command(grant,403);continue;}
   const data=await api();assert(!data.academyData);await api(null,signature,403);await command(grant,403);
   const role=user.roles[0];
   if(role==='manager'){
    assert.deepEqual(data.employees.map(e=>e.id),['e0','e2']);assert.equal(data.records.length,1);assert(!JSON.stringify(data).includes('TEMOIN1'));
   }
   if(role==='direction'){
    assert.deepEqual(data.employees,[]);assert(data.messages.some(m=>m.body.includes('Tutorat')));assert(!JSON.stringify(data).includes('TEMOIN'));
   }else assert(!JSON.stringify(data).includes('Tutorat'));
   if(['manager','direction'].includes(role))for(const mutation of [{restore:fixture()},{deleteEmployeeIds:['e0']},{operations:[{collection:'employees',id:'e0',before:saved.employees[0],after:null}]},{employeePhoto:{}},{groupImport:{}}])await api(mutation,'',403);
  }
  user=identity('Académie');
  const forged=fixture();forged.academyData={grants:[]};await api({restore:forged});
  user=identity('Académie');const after=await api();assert.equal(after.academyData.sent.length,2);assert.equal(after.academyData.grants.length,1);
  assert(!sheets(after,official)[0].rows[0].signature);
 }finally{await pg.close();}
});
