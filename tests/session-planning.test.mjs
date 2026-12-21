import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {actorFor,emptyDocument,visibleDocument,official,applyOperations,diffDocuments,validateDocument} from '../netlify/lib/domain.mjs';
import {sheets,weekly} from '../shared/academy.mjs';
const identity=(role,email=role+'@example.test')=>({roles:[role],email,id:role,name:'Compte '+role});
const acad=actorFor(identity('Académie'));
const fixture=()=>{
 const doc=emptyDocument();
 doc.employees=[{id:'emp-1',nom:'COLLABORATEUR',prenom:'Test',matricule:'TEST1',service:'Accueil',skills:[],managerEmail:'manager@example.test'}];
 return doc;
};
const modules=()=>{
 const doc=fixture();
 for(const [i,courseId] of ['F01','F02'].entries()){
  const id='s'+i,o='o'+i;
  doc.sessions.push({id,batchId:'formation-commune',courseId,trainer:'Intervenant',location:'Salle',mode:'Présentiel',coordinator:'Académie',status:'Réalisée',occurrences:[{id:o,date:'2025-01-03',start:i?'10:00':'08:00',end:i?'11:00':'10:00'}],manualParticipants:[{id:'guest-1',nom:'INVITE',prenom:'Exemple',service:'Prestataire',matricule:'',attendance:{[o]:'À renseigner'}}]});
  doc.records.push({id:'r'+i,employeeId:'emp-1',sessionId:id,courseId,decision:'Validée',attendance:{[o]:'Présent'},evaluations:{}});
 }
 return doc;
};
test('planification multi-modules atomique, passeports distincts, aucune fiche RH fictive',()=>{
 const original=fixture(),next=applyOperations(original,diffDocuments(original,modules()),acad,'Planification');
 assert.equal(next.sessions.length,2);assert.equal(next.records.length,2);assert.equal(next.employees.length,1);assert.equal(next.sessions[0].batchId,next.sessions[1].batchId);
 for(const s of next.sessions)assert.equal(s.manualParticipants.length,1);
 assert.equal(visibleDocument(next,actorFor(identity('manager'))).sessions.length,2);
 assert.equal(visibleDocument(next,actorFor(identity('manager'))).sessions[0].manualParticipants,undefined);
 const guestOnly=modules();guestOnly.records=[];assert.equal(validateDocument(guestOnly).sessions.length,2);
 const overlap=modules();overlap.sessions[1].occurrences[0].start='09:00';assert.throws(()=>validateDocument(overlap),/chevauchent/);
 const duplicate=modules();duplicate.sessions[1].manualParticipants.push({...duplicate.sessions[1].manualParticipants[0],id:'autre'});assert.throws(()=>validateDocument(duplicate),/en double/);
});
test('émargement de participants manuels via API, protection, distincts par module et droits',async()=>{
 const pg=new PGlite();
 try{
  for(const file of ['20261028000100_passport_v3','20261217000100_attendance'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+file+'.sql',import.meta.url),'utf8'));
  let user=identity('Académie'),rev=0;
  const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';
  async function api(body,path='',status=200){
   const res=await handler(new Request(origin+'/api/passport'+path,body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({revision:rev,...body})}:{}));
   assert.equal(res.status,status,await res.clone().text());
   if(path&&status===200)return res.text();
   const data=await res.json();if(res.ok)rev=data.revision;return data.state;
  }
  let saved=await api({restore:modules()});
  for(const i of [0,1]){
   const sign={action:'sign',sessionId:'s'+i,occurrenceId:'o'+i,recordId:'guest:s'+i+':guest-1',ink:[[[0,2],[40,10],[30,90],[10,40]]]};
   await api({academyCommand:{...sign,ink:[]}},'',422);
   saved=await api({academyCommand:sign});
   await api({academyCommand:sign},'',422);
   assert.equal(saved.sessions[i].manualParticipants[0].attendance['o'+i],'Présent');
   const sig=saved.academyData.signatures.at(-1);
   assert.match(await api(null,'?signature='+sig.id),/<path /);
  }
  const all=sheets(saved,official),w=weekly(all,'2025-01-03');
  assert.equal(w.manualPeople,1);assert.equal(w.people,1);assert.equal(w.minutes,180);assert.equal(w.personMinutes,360);
  assert.equal(w.signatures,2);assert.equal(w.presences,4);
  assert(all.every(x=>x.rows.some(p=>p.manualParticipantId==='guest-1'&&p.signature)));
  const changed=structuredClone(saved);changed.sessions[0].manualParticipants=[];await api({operations:diffDocuments(saved,changed)},'',422);
  user=identity('manager');const view=await api();assert(!JSON.stringify(view).includes('INVITE'));await api(null,'?signature='+saved.academyData.signatures.at(-1).id,403);
 }finally{await pg.close();}
});
