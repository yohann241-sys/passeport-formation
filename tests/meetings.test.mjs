import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {actorFor,emptyDocument,official} from '../netlify/lib/domain.mjs';
import {academyCommand} from '../netlify/lib/academy.mjs';
import {sheets,weekly} from '../shared/academy.mjs';
const user=role=>({id:role,email:role+'@example.test',roles:[role],name:'Compte '+role});
const actor=actorFor(user('academie'));
const fixture=()=>{
 const doc=emptyDocument();
 doc.employees=[{id:'e1',matricule:'M1',nom:'TEST',prenom:'Anne',service:'Accueil',skills:[]}];
 return doc;
};
const create={action:'meeting-save',theme:'Coordination de la semaine',date:'2025-05-12',start:'09:15',end:'10:45',people:[
 {employeeId:'e1',name:'Nom remplacé',lead:true},
 {name:'Responsable invité',service:'Partenaire',lead:true},
 {name:'Autre participant',lead:false}
]};
test('Réunion · date, horaires, responsables, doublons et identité des participants',async()=>{
 const doc=fixture(),run=patch=>academyCommand(null,doc,{...create,...patch},actor);
 for(const patch of [{theme:' '},{date:'2025-02-30'},{end:'09:10'},{start:'80:99'},{people:[]},{people:[{lead:false,name:'Participant'}]},{people:[...create.people,create.people[0]]},{people:[{lead:true,employeeId:'introuvable'}]}])await assert.rejects(run(patch),{status:422});
 const next=await run({}),m=next.academyData.meetings[0];
 assert.equal(m.minutes,90);assert.equal(m.participants[0].name,'TEST Anne');assert.equal(m.participants.filter(p=>p.lead).length,2);
 assert.equal(weekly(sheets(next,official),m.date).minutes,0);assert.deepEqual(next.records,[]);assert.deepEqual(next.sessions,[]);
 const later=await run({date:'2099-01-01'}),future=later.academyData.meetings[0];
 await assert.rejects(academyCommand(null,later,{action:'meeting-sign',meetingId:future.id,personId:future.participants[0].id,ink:[]},actor),/jour de la réunion/);
});
test('Réunions · signatures en base, absences, verrouillage, accès privés et copie indépendante',async()=>{
 const pg=new PGlite();
 try{
  for(const name of ['20261028000100_passport_v3','20261217000100_attendance'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+name+'.sql',import.meta.url),'utf8'));
  let identity=user('academie'),revision=0;
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';
  async function call(payload,status=200,path=''){
   const response=await handler(new Request(origin+'/api/passport'+path,payload?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({revision,...payload})}:{}));
   assert.equal(response.status,status,await response.clone().text());
   if(path&&status===200)return response.text();
   const r=await response.json();if(response.ok)revision=r.revision;return r.state;
  }
  const write=(academyCommand,status)=>call({academyCommand},status);
  await call({restore:fixture()});
  const doc=await write(create),m=doc.academyData.meetings[0],meetingId=m.id;
  const mark={action:'meeting-sign',meetingId,personId:m.participants[0].id,ink:[[[10,10],[40,90],[60,80],[70,30]]]};
  await write({...mark,ink:[]},422);await write({...mark,personId:'extérieur'},404);
  const signed=await write(mark),signature=signed.academyData.meetings[0].participants[0].signature;
  assert(signature.at);assert(!JSON.stringify(signed).includes('[[10,10]'));
  const url='?signature='+signature.id;
  assert.match(await call(null,200,url),/<path/);
  await write(mark,422);await write({...mark,action:'meeting-absence',absent:true},422);
  await write({...create,meetingId,theme:'Titre modifié',people:[]},422);
  await write({...create,meetingId,people:[{name:'Ajout',lead:true}]},422);
  const result=await write({...create,meetingId,people:[{name:'Retardataire',lead:false}]});
  assert.equal(result.academyData.meetings[0].participants.length,4);
  assert.equal(result.academyData.meetings[0].participants[0].signature.id,signature.id);
  const other={...mark,personId:m.participants[1].id};
  await write({...other,action:'meeting-absence',absent:true});await write(other,422);
  await write({...other,action:'meeting-absence',absent:false});await write(other);
  const copy=await write({...create,date:'2025-05-19',people:m.participants.map(p=>({...p,signature,absent:true}))});
  assert.equal(copy.academyData.meetings.length,2);
  assert(copy.academyData.meetings[1].participants.every(p=>!p.signature&&!p.absent));
  assert.equal((await pg.query('SELECT * FROM walyah_attendance_ink')).rows.length,2);
  for(const role of ['admin','manager','direction','dch','formateur','collaborateur']){
   identity=user(role);if(role==='collaborateur'){await call(null,403);await call(null,403,url);await write(create,403);continue;}const state=await call(null);
   assert(!state.academyData);assert(!JSON.stringify(state).includes(create.theme));
   await call(null,403,url);await write(create,403);await write(mark,403);
  }
 }finally{await pg.close();}
});
