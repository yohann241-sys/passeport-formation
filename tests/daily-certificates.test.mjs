import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dailyCertificates} from '../shared/daily-certificates.mjs';
import {emptyDocument,visibleDocument,actorFor,official,validateDocument} from '../netlify/lib/domain.mjs';
const day='2026-01-05';
function fixture(){
 const doc=emptyDocument();
 doc.employees=[{id:'e1',nom:'ALPHA',prenom:'Ana',matricule:'M1',service:'Accueil',skills:[],managerEmail:'manager@example.test'},{id:'e2',nom:'BETA',prenom:'Béa',matricule:'M2',service:'Soins',skills:[],managerEmail:'else@example.test'}];
 function session(id,courseId,start,end,status='Réalisée'){
  const o={id:'o'+id,date:day,start,end};const s={id,courseId,trainer:'Formateur',location:'Salle',coordinator:'Académie',mode:'Présentiel',status,occurrences:[o]};
  doc.sessions.push(s);return s;
 }
 const a=session('s1','F01','08:00','09:15'),b=session('s2','F02','10:00','11:30'),c=session('s3','F03','11:30','12:00','Confirmée'),d=session('s4','F04','13:00','14:00','Annulée');
 a.occurrences.push({id:'otherDay',date:'2026-01-06',start:'08:00',end:'09:00'});
 b.occurrences.push({id:'absentSlot',date:day,start:'14:00',end:'15:00'});
 function record(id,s,e,attendance){doc.records.push({id,employeeId:e,courseId:s.courseId,sessionId:s.id,decision:'Validée',attendance,evaluations:{}});}
 record('r1',a,'e1',{os1:'Présent',otherDay:'Absent'});record('r2',b,'e1',{os2:'Présent',absentSlot:'Absent'});record('r3',c,'e1',{os3:'Présent'});record('r4',d,'e1',{os4:'Présent'});record('r5',a,'e2',{os1:'Absent',otherDay:'Présent'});record('r6',b,'e2',{os2:'À renseigner',absentSlot:'Présent'});
 for(const s of [a,b])s.manualParticipants=[{id:'guest1',nom:'INVITE',prenom:'Tom',service:'Externe',matricule:'',attendance:Object.fromEntries(s.occurrences.map(o=>[o.id,o.date===day&&o.id!=='absentSlot'?'Présent':'Absent']))}];
 return doc;
}
test('une attestation individuelle quotidienne regroupe les créneaux et modules réellement suivis',()=>{
 const doc=fixture();validateDocument(doc);
 const rows=dailyCertificates(doc,day,official,'2026-12-21');assert.equal(rows.length,3);
 const a=rows.find(p=>p.employeeId==='e1');assert.deepEqual(a.modules.map(m=>m.courseId),['F01','F02']);assert.equal(a.minutes,165);assert(a.modules[0].multiDay);assert(a.modules[1].partial);assert.equal(a.overlap,false);
 const b=rows.find(p=>p.employeeId==='e2');assert.deepEqual(b.modules.map(m=>m.courseId),['F02']);assert.equal(b.minutes,60);
 const g=rows.find(p=>p.manual);assert.equal(g.minutes,165);assert.equal(g.modules.length,2);
 assert.equal(dailyCertificates(doc,'2026-01-06',official,'2026-12-21').length,1);
 assert.deepEqual(dailyCertificates(doc,day,official,'2026-01-04'),[]);
 const manager=actorFor({id:'mgr',roles:['manager'],email:'manager@example.test'});
 const visible=dailyCertificates(visibleDocument(doc,manager),day,official,'2026-12-21');assert.deepEqual(visible.map(p=>p.employeeId),['e1']);
});
test('des participants saisis manuellement portant le même nom mais des identifiants distincts ne sont pas fusionnés',()=>{
 const doc=fixture(),g=doc.sessions[1].manualParticipants[0];g.id='other-guest';
 const rows=dailyCertificates(doc,day,official,'2026-12-21');assert.equal(rows.filter(p=>p.manual).length,2);
 assert(rows.filter(p=>p.manual).every(p=>p.modules.length===1));
});
test('les chevauchements détectés empêchent l’émission de l’attestation',()=>{
 const doc=fixture();doc.sessions[1].occurrences[0].start='09:00';
 const rows=dailyCertificates(doc,day,official,'2026-12-21');
 assert(rows.find(p=>p.employeeId==='e1').overlap);assert(rows.find(p=>p.manual).overlap);
});
