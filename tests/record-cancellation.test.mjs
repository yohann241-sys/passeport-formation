import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument,official} from '../netlify/lib/domain.mjs';
import {sheets} from '../shared/academy.mjs';
import {dailyCertificates} from '../shared/daily-certificates.mjs';
import {cancelTrainingRecord} from '../netlify/lib/record-cancellation.mjs';
const user=role=>({id:role,name:role,email:role+'@example.test',roles:[role]});
const ink=[[[5,5],[40,10],[30,90],[10,40]]];
function fixture(){
 const doc=emptyDocument();
 doc.employees=[{id:'e1',nom:'TEST',prenom:'Erreur',service:'Accueil',matricule:'M1',skills:[]},{id:'e2',nom:'AUTRE',prenom:'Participant',service:'Accueil',matricule:'M2',skills:[]}];
 doc.sessions=[{id:'s',courseId:'F01',status:'Réalisée',trainer:'Formateur',location:'Salle',coordinator:'Académie',mode:'Présentiel',externalTraining:true,provider:'Prestataire',occurrences:[{id:'o',date:'2025-01-02',start:'08:00',end:'09:00'}]}];
 doc.records=doc.employees.map((e,i)=>({id:'r'+(i+1),employeeId:e.id,courseId:'F01',sessionId:'s',decision:'Validée',attendance:{o:'À renseigner'},evaluations:{}}));
 doc.records.push({id:'proposed',employeeId:'e1',courseId:'F02',decision:'Proposée',attendance:{},evaluations:{}});
 return doc;
}
test('annulation individuelle : droits, motif, présence, certificat, autre participant et historique',async()=>{
 const pg=new PGlite();
 try{
  for(const f of ['20261028000100_passport_v3','20261214000100_external_certificates','20261217000100_attendance'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+f+'.sql',import.meta.url),'utf8'));
  let identity=user('Académie'),rev=0;
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';
  async function api(body,path='',status=200){
   const res=await handler(new Request(origin+'/api/passport'+path,body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({revision:rev,...body})}:{}));
   assert.equal(res.status,status,await res.clone().text());if(path&&status===200)return res.text();const d=await res.json();if(res.ok)rev=d.revision;return d.state;
  }
  const command=(academyCommand,status)=>api({academyCommand},'',status);
  await api({restore:fixture()});
  const sign=recordId=>command({action:'sign',sessionId:'s',occurrenceId:'o',recordId,ink});
  const a=await sign('r1'),sig=a.academyData.signatures[0].id;
  await sign('r2');
  const withCert=await api({certificateUpload:{recordId:'r1',mime:'application/pdf',name:'attestation.pdf',base64:Buffer.from('%PDF-1.4\n').toString('base64')}}),cert=withCert.records.find(r=>r.id==='r1').externalCertificate.id;
  const cancel={action:'record-cancel',recordId:'r1',reason:'Attribution erronée'};
  for(const role of ['manager','direction','dch','admin']){identity=user(role);await command(cancel,403);}
  identity=user('Académie');await command({...cancel,reason:'  '},422);
  let saved=await command(cancel);
  assert.deepEqual(saved.records.map(r=>r.id),['r2','proposed']);assert.equal(saved.employees.length,2);
  assert.deepEqual(saved.sessions,withCert.sessions);assert.deepEqual(saved.records[0],withCert.records.find(r=>r.id==='r2'));
  const history=saved.academyData.cancelledTrainings[0];assert.equal(history.reason,cancel.reason);assert.equal(history.record.externalCertificate.id,cert);assert.deepEqual(history.signatureIds,[sig]);assert(saved.academyData.signatures[0].archivedAt);assert(!saved.academyData.signatures[1].archivedAt);
  assert.deepEqual(sheets(saved,official)[0].rows.map(r=>r.recordId),['r2']);assert(!dailyCertificates(saved,'2025-01-02',official).some(c=>c.employeeId==='e1'));
  assert.match(await api(null,'?signature='+sig),/<path /);
  assert.match(await api(null,'?certificate='+cert),/%PDF/);
  await command(cancel,404);saved=await command({...cancel,recordId:'proposed'});assert.equal(saved.academyData.cancelledTrainings.length,2);
  identity=user('dch');assert(!(await api()).academyData);await api(null,'?certificate='+cert,404);
 }finally{await pg.close();}
});
test('les liens opérationnels sont archivés et les dépendances PMS/cycle protégées',()=>{
 const actor={id:'a',name:'Académie',academy:true,role:'admin'},stamp={id:'cancel',at:'2026-12-21T10:00:00Z',by:'a'},input={recordId:'r1',reason:'Erreur'};
 const doc=fixture();doc.academyData={operations:{followups:[{id:'f',recordId:'r1',notes:'Suivi'},{id:'f2',recordId:'r2'}],observations:[{id:'o1',recordId:'r1'},{id:'o2',recordId:'r2'}]}};
 doc.pmsReviews=[{metrics:[{recordId:'r1'}]}];assert.throws(()=>cancelTrainingRecord(doc,input,stamp,actor),/PMS/);assert.equal(doc.records.length,3);
 doc.pmsReviews=[];doc.records[2].parentRecordId='r1';assert.throws(()=>cancelTrainingRecord(doc,input,stamp,actor),/cycle/);delete doc.records[2].parentRecordId;
 cancelTrainingRecord(doc,input,stamp,actor);assert.deepEqual(doc.academyData.operations.followups,[{id:'f2',recordId:'r2'}]);assert.equal(doc.academyData.operations.observations[0].recordId,'');assert.equal(doc.academyData.operations.observations[1].recordId,'r2');assert.deepEqual(doc.academyData.cancelledTrainings[0].observationLinks,['o1']);assert.equal(doc.academyData.cancelledTrainings[0].followups[0].notes,'Suivi');
});
