import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,official,validateDocument,applyOperations} from '../netlify/lib/domain.mjs';
import {academyCommand} from '../netlify/lib/academy.mjs';
import {sheets,weekly} from '../shared/academy.mjs';
import {dailyCertificates} from '../shared/daily-certificates.mjs';
import {deleteTrainingSession} from '../netlify/lib/session-deletion.mjs';
const actor={id:'academy',name:'Académie',academy:true,role:'admin',canDelete:true},stamp={id:'deletion',at:'2026-12-21T10:00:00Z',by:actor.id};
const cmd={action:'session-delete',sessionId:'s1',reason:'Session créée par erreur',confirmed:true};
const date='2025-01-02';
function fixture(){
 const d=emptyDocument();
 d.employees=[{id:'e',nom:'TEST',prenom:'A',service:'Accueil',matricule:'M1',skills:[]}];
 const base={status:'Réalisée',trainer:'Formateur',location:'Salle',coordinator:'Académie',mode:'Présentiel',batchId:'batch'};
 const guest={id:'g',nom:'INVITE',prenom:'B',service:'Externe',matricule:'',attendance:{o1:'Présent'}};
 d.sessions=[{...base,id:'s1',courseId:'F01',occurrences:[{id:'o1',date,start:'08:00',end:'09:00'}],manualParticipants:[guest]},
 {...base,id:'s2',courseId:'F02',occurrences:[{id:'o2',date,start:'09:00',end:'10:00'}],manualParticipants:[{...guest,attendance:{o2:'Présent'}}]},
 {...base,id:'s3',batchId:'other',courseId:'F01',occurrences:[{id:'o3',date:'2025-01-09',start:'09:00',end:'10:00'}]}];
 d.records=[{id:'r1',employeeId:'e',courseId:'F01',sessionId:'s1',decision:'Validée',attendance:{o1:'Présent'},evaluations:{}},
 {id:'r2',employeeId:'e',courseId:'F02',sessionId:'s2',decision:'Validée',attendance:{o2:'Présent'},evaluations:{}},
 {id:'r3',employeeId:'e',courseId:'F01',sessionId:'s3',decision:'Validée',attendance:{o3:'Présent'},evaluations:{}},
 {id:'request',employeeId:'e',courseId:'F03',decision:'Proposée',attendance:{},evaluations:{}}];
 const signature=(id,sessionId,recordId,occurrenceId)=>({id,sessionId,recordId,occurrenceId,at:stamp.at});
 d.academyData={signatures:[signature('sig1','s1','r1','o1'),signature('guest1','s1','guest:s1:g','o1'),signature('sig2','s2','r2','o2')],sent:[{id:'past',start:'2024-12-30',body:'Rapport original'},{id:'other',start:'2025-01-06',body:'Rapport autre semaine'}],operations:{followups:[{id:'f1',recordId:'r1'},{id:'f2',recordId:'r2'}],observations:[{id:'obs1',recordId:'r1'},{id:'obs2',recordId:'r2'}],plans:[{id:'p',date,status:'Réalisée',courseId:'F01',sessionId:'s1',modules:[{courseId:'F01',sessionId:'s1'},{courseId:'F02',sessionId:'s2'}]}],reports:[{id:'opsreport',start:'2024-12-30',body:'Original'}]}};
 d.notifications=[{id:'n1',audience:{roles:[],emails:[]},readBy:[],view:'planning',targetId:'s1'},{id:'n2',audience:{roles:[],emails:[]},readBy:[],view:'records',targetId:'r1'},{id:'n3',audience:{roles:[],emails:[]},readBy:[],view:'planning',targetId:'s2'}];
 return validateDocument(d);
}
test('suppression d’une seule session, y compris participants hors passeport, archives et reporting',async()=>{
 const before=fixture(),w0=weekly(sheets(before,official),date);assert.equal(w0.sessions,2);
 const next=await academyCommand(null,before,cmd,actor);
 assert.deepEqual(next.sessions,before.sessions.slice(1));
 assert.deepEqual(next.records,before.records.slice(1));
 assert.deepEqual(next.employees,before.employees);
 assert.deepEqual(next.courses,before.courses);
 assert.equal(before.sessions.length,3);
 assert.deepEqual(next.notifications.map(n=>n.id),['n3']);
 assert.equal(next.academyData.deletedSessions[0].session.id,'s1');
 assert.deepEqual(next.academyData.cancelledTrainings.map(x=>x.record.id),['r1']);
 assert.equal(next.academyData.signatures[0].archiveReason,cmd.reason);
 assert(next.academyData.signatures[1].archivedAt);
 assert.deepEqual(next.academyData.signatures[2],before.academyData.signatures[2]);
 assert.deepEqual(next.academyData.operations.followups,[{id:'f2',recordId:'r2'}]);
 assert.equal(next.academyData.operations.observations[0].recordId,'');
 assert.equal(next.academyData.operations.observations[1].recordId,'r2');
 assert.equal(next.academyData.operations.plans[0].status,'Planifiée');
 assert.deepEqual(next.academyData.operations.plans[0].modules,[{courseId:'F01',sessionId:''},{courseId:'F02',sessionId:'s2'}]);
 const w=weekly(sheets(next,official),date);assert.equal(w.sessions,1);assert.equal(w.minutes,60);assert.equal(w.presences,2);
 assert.deepEqual(sheets(next,official).map(s=>s.sessionId).sort(),['s2','s3']);
 assert(!JSON.stringify(dailyCertificates(next,date,official)).includes('s1'));
 assert.equal(next.academyData.sent[0].requiresRevision,true);
 assert.equal(next.academyData.sent[0].body,'Rapport original');
 assert.equal(next.academyData.sent[1].requiresRevision,undefined);
 assert.equal(next.academyData.operations.reports[0].requiresRevision,true);
 await assert.rejects(academyCommand(null,next,cmd,actor),e=>e.status===404);
});
test('confirmation, motif et droits obligatoires ; suppression brute refusée',async()=>{
 const d=fixture(),snapshot=structuredClone(d);
 for(const a of [{...actor,academy:false},{...actor,role:'dch'},{...actor,canDelete:false},{...actor,readOnly:true}])await assert.rejects(academyCommand(null,d,cmd,a),e=>e.status===403);
 for(const invalid of [{...cmd,confirmed:false},{...cmd,reason:' '}])await assert.rejects(academyCommand(null,d,invalid,actor),e=>e.status===422);
 assert.throws(()=>applyOperations(d,[{collection:'sessions',id:'s1',before:d.sessions[0],after:null},{collection:'records',id:'r1',before:d.records[0],after:null}],actor,'Suppression brute'),/suppression sécurisée/);
 assert.deepEqual(d,snapshot);
});
test('relations PMS et cycles suivants détachées sans effacer les dossiers indépendants',()=>{
 const d=fixture();d.records[2].parentRecordId='r1';d.pmsReviews=[{id:'pms',metrics:[{id:'m',recordId:'r1'},{id:'m2',recordId:'r2'}]}];
 deleteTrainingSession(d,cmd,stamp,actor,official);
 assert.equal(d.records.find(r=>r.id==='r3').parentRecordId,undefined);
 assert.equal(d.pmsReviews[0].metrics[0].recordId,'');
 assert.equal(d.pmsReviews[0].metrics[1].recordId,'r2');
 assert.deepEqual(d.academyData.deletedSessions[0].cycleLinks,[{recordId:'r3',parentRecordId:'r1'}]);
 assert.deepEqual(d.academyData.deletedSessions[0].pmsLinks,[{reviewId:'pms',metricId:'m',recordId:'r1'}]);
});
