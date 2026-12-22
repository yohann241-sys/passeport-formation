import {trainingSheets,summarizeTraining} from './academy.mjs';
import { summarizePms } from './pms.mjs';
import { employeeServiceGroups } from './employee-service.mjs';
const shift=(date,n)=>new Date(Date.parse(date+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
// Uniquement des agrégats : aucune identité, adresse email ou appréciation libre.
export function summarizeDocument(doc,today,catalogue=[]){
  const training=summarizeTraining(trainingSheets(doc,catalogue).filter(s=>s.status==='Réalisée'&&s.date<=today),doc);
  const sessions=new Map(doc.sessions.map(s=>[s.id,s]));
  const end=r=>sessions.get(r.sessionId)?.occurrences.map(o=>o.date).sort().at(-1);
  const attended=r=>{const s=sessions.get(r.sessionId);return s?.status==='Réalisée'&&s.occurrences.length>0&&s.occurrences.every(o=>r.attendance?.[o.id]==='Présent');};
  const active=doc.records.filter(r=>r.decision!=='Refusée');
  const observed=active.filter(r=>['1','2','3','4'].includes(String(r.evaluations.manager?.level)));
  const transferred=observed.filter(r=>Number(r.evaluations.manager.level)>=3&&attended(r));
  const expected=active.filter(r=>r.evaluations.j0&&end(r)&&shift(end(r),30)<=today);
  const late=expected.filter(r=>!r.evaluations.manager&&shift(end(r),30)<today);
  const onTime=expected.filter(r=>r.evaluations.manager&&r.evaluations.manager.date>=shift(end(r),30)&&r.evaluations.manager.date<=shift(end(r),r.evaluations.manager.protocol?30:45));
  const j0=active.filter(r=>r.evaluations.j0&&r.evaluations.j0.result!=='Non évalué');
  const future=doc.sessions.filter(s=>!['Annulée','Réalisée'].includes(s.status)&&s.occurrences.some(o=>o.date>=today));
  const hours=active.reduce((total,r)=>total+(attended(r)?sessions.get(r.sessionId).occurrences.reduce((h,o)=>{const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3));return h+(min(o.end)-min(o.start))/60;},0):0),0);
  const serviceRows=employeeServiceGroups(doc).map(group=>{
    const {employees}=group,ids=new Set(employees.map(e=>e.id));
    const records=active.filter(r=>ids.has(r.employeeId)),seen=observed.filter(r=>ids.has(r.employeeId)),done=transferred.filter(r=>ids.has(r.employeeId));
    return {service:group.label,unassigned:group.unassigned,employees:employees.length,withPlan:employees.filter(e=>records.some(r=>r.employeeId===e.id)).length,records:records.length,completed:records.filter(attended).length,observed:seen.length,transferred:done.length,closed:records.filter(r=>r.evaluations.dch?.status==='Suivi clôturé').length};
  });
  const compared=active.filter(r=>r.evaluations.initial?.rate!=null&&r.evaluations.manager?.rate!=null);
  return {trainedPeople:training.people,trainedModules:training.modules.length,trainedSessions:training.sessions,trainedHours:Math.round(training.personMinutes/6)/10,trainedEvaluated:training.evaluated,trainedPassed:training.passed,pms:summarizePms(doc),asOf:today,employees:doc.employees.length,withPlan:doc.employees.filter(e=>active.some(r=>r.employeeId===e.id)).length,pendingBaseline:doc.employees.filter(e=>e.baselineStatus==='À compléter').length,unassigned:doc.employees.filter(e=>!e.managerEmail?.trim()).length,records:active.length,pending:active.filter(r=>r.decision==='Proposée').length,toPlan:active.filter(r=>r.decision==='Validée'&&(!r.sessionId||sessions.get(r.sessionId)?.status==='Annulée')).length,completed:active.filter(attended).length,upcoming:future.length,j0:j0.length,j0Passed:j0.filter(r=>r.evaluations.j0.result==='Satisfaisant').length,expected:expected.length,onTime:onTime.length,late:late.length,observed:observed.length,transferred:transferred.length,closed:active.filter(r=>r.evaluations.dch?.status==='Suivi clôturé').length,dchPending:active.filter(r=>r.evaluations.manager&&!r.evaluations.dch).length,reinforcement:active.filter(r=>r.evaluations.dch?.status==='Renforcement nécessaire').length,historical:active.filter(r=>r.origin==='historical').length,j0Pending:active.filter(r=>r.origin!=='historical'&&attended(r)&&!r.evaluations.j0).length,hours:Math.round(hours*10)/10,compared:compared.length,improved:compared.filter(r=>r.evaluations.manager.rate>r.evaluations.initial.rate).length,services:serviceRows,upcomingSessions:future.flatMap(s=>s.occurrences.filter(o=>o.date>=today).map(o=>({courseId:s.courseId,date:o.date,start:o.start,end:o.end,participants:active.filter(r=>r.sessionId===s.id).length}))).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start)).slice(0,5)};
}
