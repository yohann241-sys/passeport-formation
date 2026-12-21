import {planModules} from '../../shared/operations.mjs';
import {weekOf} from '../../shared/academy.mjs';

const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};

// Retrait atomique d'une seule session. Les autres sessions, même dans le
// même groupe de planification, ainsi que les collaborateurs restent intacts.
export function deleteTrainingSession(doc,input,stamp,actor,catalogue=[]){
 if(!actor?.academy||actor.role!=='admin'||actor.canDelete===false||actor.readOnly)fail('Suppression réservée au super administrateur de l’Académie.',403);
 if(input?.confirmed!==true)fail('Confirmez explicitement la suppression de cette session.');
 const reason=typeof input.reason==='string'?input.reason.trim():'';
 if(!reason||reason.length>1000)fail('Renseignez un motif de suppression (1 à 1 000 caractères).');
 const session=doc.sessions.find(s=>s.id===input.sessionId);
 if(!session)fail('Cette session a déjà été supprimée ou est introuvable.',404);
 const data=doc.academyData??={},ops=data.operations;
 const records=doc.records.filter(r=>r.sessionId===session.id),ids=new Set(records.map(r=>r.id));
 const marks=(data.signatures||[]).filter(m=>m.sessionId===session.id||ids.has(m.recordId));
 const c=[...catalogue,...doc.courses].find(c=>c.id===session.courseId),courseTitle=c?.title||session.courseId;
 const archive={...stamp,actorName:actor.name||'Académie',reason,courseTitle,session:structuredClone(session),recordIds:[...ids],signatureIds:marks.map(m=>m.id),planLinks:[],cycleLinks:[],pmsLinks:[],reportIds:[]};
 for(const m of marks)if(!m.archivedAt){m.archivedAt=stamp.at;m.archivedBy=actor.id;m.archiveReason=reason;}
 const followups=(ops?.followups||[]).filter(f=>ids.has(f.recordId)),followupIds=new Set(followups.map(f=>f.id));
 for(const r of records){
  const e=doc.employees.find(e=>e.id===r.employeeId);
  (data.cancelledTrainings??=[]).push({...stamp,id:stamp.id+':'+r.id,actorName:archive.actorName,reason,deletedSessionId:session.id,employeeId:r.employeeId,employeeName:[e?.nom,e?.prenom].filter(Boolean).join(' '),courseTitle,record:structuredClone(r),sessionSnapshot:structuredClone({id:session.id,trainer:session.trainer,status:session.status,occurrences:session.occurrences}),signatureIds:marks.filter(m=>m.recordId===r.id).map(m=>m.id),followups:structuredClone(followups.filter(f=>f.recordId===r.id)),observationLinks:(ops?.observations||[]).filter(o=>o.recordId===r.id).map(o=>o.id)});
 }
 if(ops?.followups)ops.followups=ops.followups.filter(f=>!ids.has(f.recordId));
 for(const o of ops?.observations||[])if(ids.has(o.recordId))o.recordId='';
 // Les cycles suivants et les bilans PMS sont des dossiers distincts :
 // on retire uniquement la référence devenue invalide, jamais le dossier.
 for(const r of doc.records)if(!ids.has(r.id)&&ids.has(r.parentRecordId)){archive.cycleLinks.push({recordId:r.id,parentRecordId:r.parentRecordId});delete r.parentRecordId;}
 for(const review of doc.pmsReviews||[])for(const m of review.metrics||[])if(ids.has(m.recordId)){archive.pmsLinks.push({reviewId:review.id,metricId:m.id,recordId:m.recordId});m.recordId='';}
 // Un mini-plan reste disponible pour une replanification du module.
 // Ses autres modules et son éventuelle feuille d'émargement indépendante sont conservés.
 const weeks=new Set(session.status==='Réalisée'?session.occurrences.map(o=>weekOf(o.date).start):[]);
 for(const p of ops?.plans||[]){
  const modules=planModules(p);
  if(p.sessionId!==session.id&&!modules.some(m=>m.sessionId===session.id))continue;
  archive.planLinks.push({id:p.id,sessionId:p.sessionId||'',status:p.status,modules:structuredClone(modules)});
  p.modules=modules.map(m=>m.sessionId===session.id?{...m,sessionId:''}:m);
  const first=p.modules.find(m=>m.courseId);
  p.courseId=first?.courseId||'';p.sessionId=first?.sessionId||'';
  if(p.status==='Réalisée'){p.status='Planifiée';if(p.date)weeks.add(weekOf(p.date).start);}
  p.updatedAt=stamp.at;p.updatedBy=actor.id;p.updatedByName=archive.actorName;
 }
 doc.records=doc.records.filter(r=>!ids.has(r.id));
 doc.sessions=doc.sessions.filter(s=>s.id!==session.id);
 doc.notifications=(doc.notifications||[]).filter(n=>!(n.view==='planning'&&n.targetId===session.id)&&!(['records','evaluations','certificates'].includes(n.view)&&ids.has(n.targetId))&&!(n.view==='ops'&&n.opsCollection==='followups'&&(ids.has(n.targetId)||followupIds.has(n.targetId))));
 // Le reporting courant est calculé depuis les données actives. Les rapports
 // déjà transmis sont des pièces historiques : ils restent intacts, mais sont
 // explicitement signalés comme à actualiser et peuvent être retransmis.
 for(const report of [...(data.sent||[]),...(ops?.reports||[])])if(weeks.has(report.start)){
  report.requiresRevision=true;archive.reportIds.push(report.id);
 }
 (data.deletedSessions??=[]).push(archive);
 doc.audit=[...doc.audit,{id:stamp.id,at:stamp.at,actorId:actor.id,text:'Suppression session '+session.id+' · '+session.courseId+' · '+records.length+' passeport(s) · '+archive.actorName+' · '+reason}].slice(-500);
 return doc;
}
