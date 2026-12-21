import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument,official} from '../netlify/lib/domain.mjs';
import {sheets} from '../shared/academy.mjs';
import {dailyCertificates} from '../shared/daily-certificates.mjs';
const user=(role,email=role+'@example.test')=>({id:role,name:role,email,roles:[role]});
const ink=[[[5,5],[40,10],[30,90],[10,40]]];
function data(){
 const doc=emptyDocument();
 doc.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',service:'Accueil',matricule:'M1',skills:[]}];
 doc.sessions=[{id:'s',courseId:'F01',status:'Réalisée',trainer:'Formateur',location:'Salle',coordinator:'Académie',mode:'Présentiel',occurrences:[{id:'o',date:'2025-01-02',start:'08:00',end:'09:00'},{id:'o2',date:'2025-01-03',start:'08:00',end:'09:00'}],manualParticipants:[{id:'g',nom:'Invité',prenom:'Test',service:'Externe',matricule:'',attendance:{o:'À renseigner',o2:'À renseigner'}}]}];
 doc.records=[{id:'r',employeeId:'e1',courseId:'F01',sessionId:'s',decision:'Validée',attendance:{o:'À renseigner',o2:'À renseigner'},evaluations:{}}];
 return doc;
}
test('corrections de session : signature invalidée, historique privé, retrait et réintégration, retrait du créneau',async()=>{
 const pg=new PGlite();
 try{
  for(const f of ['20261028000100_passport_v3','20261217000100_attendance'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+f+'.sql',import.meta.url),'utf8'));
  let identity=user('Académie'),rev=0;
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';
  async function api(body,path='',status=200){
   const res=await handler(new Request(origin+'/api/passport'+path,body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({revision:rev,...body})}:{}));
   assert.equal(res.status,status,await res.clone().text());if(path&&status===200)return res.text();const d=await res.json();if(res.ok)rev=d.revision;return d.state;
  }
  const command=(academyCommand,status)=>api({academyCommand},'',status);
  await api({restore:data()});
  const sign={action:'sign',sessionId:'s',occurrenceId:'o',recordId:'r',ink};
  let saved=await command(sign);const sig=saved.academyData.signatures[0].id;
  const correction={action:'attendance-correct',kind:'session',id:'s',occurrenceId:'o',recordId:'r',operation:'row',status:'Retiré',reason:'Inscription erronée'};
  await command({...correction,reason:''},422);
  saved=await command(correction);
  assert.equal(saved.records[0].attendance.o,'Retiré');assert.equal(saved.employees.length,1);
  let sheet=sheets(saved,official).find(s=>s.occurrenceId==='o');assert.equal(sheet.rows.length,1);assert.equal(sheet.removedRows[0].recordId,'r');assert(!dailyCertificates(saved,'2025-01-02',official).length);
  assert(saved.academyData.signatures[0].archivedAt);assert.match(await api(null,'?signature='+sig),/<path /);await command(sign,422);
  saved=await command({...correction,status:'À renseigner',reason:'Réintégrer'});assert.equal(sheets(saved,official).find(s=>s.occurrenceId==='o').rows.length,2);
  saved=await command(sign);assert.notEqual(saved.academyData.signatures.at(-1).id,sig);
  saved=await command({...correction,operation:'reset',reason:'Refaire la feuille'});assert.equal(saved.records[0].attendance.o,'À renseigner');
  saved=await command({...correction,operation:'remove-sheet',reason:'Créneau doublon'});assert.deepEqual(saved.sessions[0].occurrences.map(o=>o.id),['o2']);assert(!('o' in saved.records[0].attendance));assert(!('o' in saved.sessions[0].manualParticipants[0].attendance));
  saved=await command({...correction,occurrenceId:'o2',operation:'remove-sheet',reason:'Session annulée'});assert.equal(saved.sessions[0].status,'Annulée');assert.equal(sheets(saved,official).length,0);assert.equal(saved.records.length,1);
  identity=user('manager');assert(!(await api()).academyData);await command(correction,403);await api(null,'?signature='+sig,403);
 }finally{await pg.close();}
});

import {academyCommand} from '../netlify/lib/academy.mjs';
import {actorFor} from '../netlify/lib/domain.mjs';
test('correction des feuilles de réunion et d’activité : motif et signatures historiques conservés',async()=>{
 const actor=actorFor(user('Académie')),doc=data(),p={id:'p',employeeId:'e1',name:'Exemple TEST',service:'Accueil',lead:true,signature:{id:'sig',at:'2025-01-03T12:00:00Z',by:'a'}};
 doc.academyData={meetings:[{id:'m',theme:'Réunion',date:'2025-01-03',start:'08:00',end:'09:00',minutes:60,participants:[structuredClone(p)]}],operations:{plans:[{id:'plan',title:'Activité',date:'2025-01-03',status:'Réalisée',attendanceParticipants:[structuredClone(p)]}]}};
 let result=await academyCommand(null,doc,{action:'attendance-correct',kind:'meeting',id:'m',personId:'p',operation:'row',status:'À renseigner',reason:'Signature erronée'},actor);
 assert(!result.academyData.meetings[0].participants[0].signature);assert.deepEqual(result.academyData.attendanceCorrections[0].signatureIds,['sig']);
 await assert.rejects(academyCommand(null,result,{action:'attendance-correct',kind:'meeting',id:'m',personId:'p',operation:'row',status:'Retiré',reason:'Erreur'},actor),/responsable/);
 result=await academyCommand(null,result,{action:'attendance-correct',kind:'meeting',id:'m',operation:'remove-sheet',reason:'Doublon'},actor);assert.equal(result.academyData.meetings.length,0);
 result=await academyCommand(null,result,{action:'attendance-correct',kind:'plan',id:'plan',operation:'remove-sheet',reason:'Liste incorrecte'},actor);
 assert.equal(result.academyData.operations.plans.length,1);assert.equal(result.academyData.operations.plans[0].attendanceParticipants.length,0);assert.deepEqual(result.academyData.attendanceCorrections.at(-1).signatureIds,['sig']);
});
