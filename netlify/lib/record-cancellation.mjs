import {official} from './domain.mjs';
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};

// Retire exclusivement l'attribution individuelle, sans modifier le module ni la session.
export function cancelTrainingRecord(doc,input,stamp,actor){
 if(!actor.academy||actor.role!=='admin')fail('Annulation réservée à l’Académie.',403);
 const r=doc.records.find(r=>r.id===input.recordId);
 if(!r)fail('Ce module ne figure plus dans le passeport.',404);
 const reason=typeof input.reason==='string'?input.reason.trim():'';
 if(!reason||reason.length>1000)fail('Renseignez le motif de l’annulation (1 à 1 000 caractères).');
 if(doc.records.some(x=>x.parentRecordId===r.id))fail('Ce module est lié à un cycle de formation suivant. Annulez d’abord le cycle suivant s’il est également erroné, ou contactez l’administration pour corriger ce lien.');
 if((doc.pmsReviews||[]).some(p=>p.metrics?.some(m=>m.recordId===r.id)))fail('Ce module est lié à un bilan PMS. Corrigez d’abord ce rattachement dans le bilan concerné.');
 const data=doc.academyData??={},ops=data.operations;
 const e=doc.employees.find(e=>e.id===r.employeeId),c=[...official,...doc.courses].find(c=>c.id===r.courseId),s=doc.sessions.find(s=>s.id===r.sessionId);
 const marks=(data.signatures||[]).filter(m=>m.recordId===r.id);
 for(const m of marks)if(!m.archivedAt){m.archivedAt=stamp.at;m.archivedBy=actor.id;m.archiveReason=reason;}
 const followups=(ops?.followups||[]).filter(f=>f.recordId===r.id),followupIds=new Set(followups.map(f=>f.id));
 const observationLinks=(ops?.observations||[]).filter(o=>o.recordId===r.id).map(o=>o.id);
 if(ops?.followups)ops.followups=ops.followups.filter(f=>f.recordId!==r.id);
 for(const o of ops?.observations||[])if(o.recordId===r.id)o.recordId='';
 (data.cancelledTrainings??=[]).push({...stamp,actorName:actor.name||'Académie',reason,employeeId:r.employeeId,employeeName:[e?.nom,e?.prenom].filter(Boolean).join(' '),courseTitle:c?.title||r.courseId,record:structuredClone(r),sessionSnapshot:s?structuredClone({id:s.id,trainer:s.trainer,status:s.status,occurrences:s.occurrences}):null,signatureIds:marks.map(m=>m.id),followups:structuredClone(followups),observationLinks});
 doc.records=doc.records.filter(x=>x.id!==r.id);
 doc.notifications=(doc.notifications||[]).filter(n=>!(n.targetId===r.id&&['records','evaluations','certificates'].includes(n.view))&&!(n.view==='ops'&&n.opsCollection==='followups'&&(n.targetId===r.id||followupIds.has(n.targetId))));
 doc.audit=[...doc.audit,{id:stamp.id,at:stamp.at,actorId:actor.id,text:'Annulation du module '+r.courseId+' · Passeport '+r.employeeId+' · '+(actor.name||'Académie')}].slice(-500);
}
