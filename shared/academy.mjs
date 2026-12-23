import {completedActionsSummary,completedActionsText} from './action-report.mjs';
const distinct=values=>[...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
const minutes=time=>Number(time.slice(0,2))*60+Number(time.slice(3));
export const duration=n=>Math.floor(n/60)+' h '+String(n%60).padStart(2,'0');
export function weekOf(day){
 const date=new Date(day+'T12:00:00Z');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==day)throw Object.assign(Error('Date de semaine invalide.'),{status:422});
 date.setUTCDate(date.getUTCDate()-(date.getUTCDay()+6)%7);
 const start=date.toISOString().slice(0,10);
 date.setUTCDate(date.getUTCDate()+6);
 return {start,end:date.toISOString().slice(0,10)};
}
export function sheets(doc,courses){
 const titles=new Map(courses.map(c=>[c.id,c.title]));
 const people=new Map(doc.employees.map(e=>[e.id,e]));
 const bySession=new Map(),signed=new Map();
 for(const r of doc.records)if(r.sessionId&&r.decision!=='Refusée'){
  if(!bySession.has(r.sessionId))bySession.set(r.sessionId,[]);
  bySession.get(r.sessionId).push(r);
 }
 for(const sign of doc.academyData?.signatures||[])if(!sign.archivedAt)signed.set(JSON.stringify([sign.recordId,sign.occurrenceId]),sign);
 return doc.sessions.filter(s=>s.status!=='Annulée').flatMap(s=>s.occurrences.map(o=>{
  const meta={sessionId:s.id,occurrenceId:o.id,courseId:s.courseId,theme:titles.get(s.courseId)||s.courseId,trainer:s.trainer,external:!!s.externalTraining,provider:s.provider||'',date:o.date,start:o.start,end:o.end};
  const rows=(bySession.get(s.id)||[]).map(r=>{
   const e=people.get(r.employeeId),attendance=r.attendance[o.id]||'À renseigner';
   const mark=signed.get(JSON.stringify([r.id,o.id]));
   const signature=attendance==='Présent'&&mark?.employeeId===e.id&&Object.keys(meta).every(k=>mark[k]===meta[k])?mark:null;
   return {employeeId:e.id,recordId:r.id,name:signature?.name||[e.nom,e.prenom].filter(Boolean).join(' '),service:signature?.service||e.service?.trim()||'',matricule:signature?.matricule||e.matricule,attendance,signature};
  });
  for(const p of s.manualParticipants||[]){
   const attendance=p.attendance[o.id]||'À renseigner',recordId='guest:'+s.id+':'+p.id,mark=signed.get(JSON.stringify([recordId,o.id]));
   const signature=attendance==='Présent'&&mark?.manualParticipantId===p.id&&Object.keys(meta).every(k=>mark[k]===meta[k])&&mark.name===[p.nom,p.prenom].join(' ')&&mark.service===p.service&&mark.matricule===(p.matricule||'')?mark:null;
   rows.push({employeeId:'',manualParticipantId:p.id,recordId,name:[p.nom,p.prenom].join(' '),service:p.service,matricule:p.matricule||'',attendance,signature});
  }
  rows.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
  const removedRows=rows.filter(r=>r.attendance==='Retiré');
  const activeRows=rows.filter(r=>r.attendance!=='Retiré');
  const present=activeRows.filter(r=>r.attendance==='Présent');
  return {...meta,status:s.status,minutes:minutes(o.end)-minutes(o.start),rows:activeRows,removedRows,services:distinct(activeRows.map(r=>r.service)),present:present.length,signed:present.filter(r=>r.signature).length,
   attendanceComplete:!!present.length&&activeRows.every(r=>r.attendance!=='À renseigner'),complete:!!present.length&&activeRows.every(r=>r.attendance!=='À renseigner'&&(r.attendance!=='Présent'||r.signature))};
 })).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start));
}
// Le statut de présence, et non la signature, est la source du reporting.
const normalize=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('fr').replace(/[^a-z0-9]+/g,' ').trim();
const nameKey=r=>normalize(r.name).split(' ').sort().join(' ')+'|'+normalize(r.service);
const strongKey=r=>r.employeeId?'employee:'+r.employeeId:normalize(r.matricule)?'matricule:'+normalize(r.matricule):'';
function identityResolver(rows){
 const matricules=new Map(),names=new Map(),add=(map,k,v)=>{if(!k||!v)return;if(!map.has(k))map.set(k,new Set());map.get(k).add(v);};
 for(const r of rows)if(r.employeeId)add(matricules,normalize(r.matricule),strongKey(r));
 const key=r=>{const matched=matricules.get(normalize(r.matricule));return r.employeeId?strongKey(r):matched?.size===1?[...matched][0]:strongKey(r);};
 for(const r of rows)add(names,nameKey(r),key(r));
 return r=>{const matched=names.get(nameKey(r));return key(r)||(matched?.size===1?[...matched][0]:'name:'+nameKey(r));};
}
export function directPresent(p){return !p.absent&&!!(p.signature||p.validated);}
export function trainingSheets(doc,catalogue=[]){
 const all=sheets(doc,[...catalogue,...(doc.courses||[])]),titles=new Map([...catalogue,...(doc.courses||[])].map(c=>[c.id,c.title]));
 for(const p of doc.academyData?.operations?.plans||[]){
  if(p.status!=='Réalisée')continue;
  const modules=Array.isArray(p.modules)?p.modules:p.courseId||p.sessionId?[{courseId:p.courseId,sessionId:p.sessionId}]:[];
  const linked=all.filter(s=>s.status==='Réalisée'&&s.date===p.date&&modules.some(m=>m.sessionId===s.sessionId));
  const rows=(p.attendanceParticipants||[]).filter(directPresent).map(r=>({...r,manualParticipantId:r.employeeId?'':r.id,attendance:'Présent'}));
  const free=modules.filter(m=>!m.sessionId||(rows.length&&!linked.some(s=>s.sessionId===m.sessionId)));
  const remaining=Math.max(0,(Number(p.minutes)||0)-linked.reduce((n,s)=>n+s.minutes,0));
  const definitions=free.length?free:linked.length?[]:modules.length?[]:[{manualTitle:p.title}];
  for(const [i,m] of definitions.entries())all.push({sessionId:'plan:'+p.id,occurrenceId:'plan:'+p.id+':'+i,courseId:m.courseId||'manual:'+normalize(m.manualTitle||p.title),theme:titles.get(m.courseId)||m.manualTitle||p.title,trainer:p.trainer,date:p.date,status:'Réalisée',minutes:Math.floor(remaining/definitions.length)+(i<remaining%definitions.length?1:0),rows,present:rows.length,signed:rows.filter(r=>r.signature).length,complete:true,attendanceComplete:true});
  // Les présences directes supplémentaires d'une activité liée contribuent à l'effectif,
  // sans leur attribuer une seconde durée ou des modules non attestés.
  if(!definitions.length&&linked.length){
   const known=linked.flatMap(s=>s.rows.filter(r=>r.attendance==='Présent')),identity=identityResolver([...known,...rows]),ids=new Set(known.map(identity)),extra=rows.filter(r=>!ids.has(identity(r)));
   if(extra.length&&linked.length===1){linked[0].rows=[...linked[0].rows,...extra];}
   else if(extra.length)all.push({sessionId:'plan:'+p.id,occurrenceId:'plan:'+p.id,date:p.date,status:'Réalisée',minutes:0,rows:extra,present:extra.length,signed:extra.filter(r=>r.signature).length,complete:true,attendanceComplete:true,supplement:true});
  }
 }
 return all;
}
export function summarizeTraining(list,doc){
 const present=list.flatMap(x=>x.rows.filter(r=>r.attendance==='Présent'));
 const identity=identityResolver(present),people=new Set(present.map(identity)),modules=new Map(),services=new Map();
 let personMinutes=0,participations=0;
 for(const s of list){
  const rows=s.rows.filter(r=>r.attendance==='Présent'),ids=new Set(rows.map(identity));
  if(!s.supplement){personMinutes+=ids.size*s.minutes;participations+=ids.size;
   const k=s.courseId||s.theme||s.sessionId,m=modules.get(k)||{title:s.theme||k,people:new Set(),sessions:new Set(),minutes:0};
   for(const id of ids)m.people.add(id);m.sessions.add(s.sessionId);m.minutes+=s.minutes;modules.set(k,m);
  }
  for(const r of rows){const k=normalize(r.service)||'non renseigne',v=services.get(k)||{label:r.service||'Non renseigné',people:new Set()};v.people.add(identity(r));services.set(k,v);}
 }
 const records=new Set(present.map(r=>r.recordId).filter(Boolean));
 const evaluated=(doc?.records||[]).filter(r=>records.has(r.id)&&r.evaluations?.j0?.result&&r.evaluations.j0.result!=='Non évalué');
 const real=list.filter(x=>!x.supplement);
 return {sessions:new Set(real.map(x=>x.sessionId)).size,occurrences:real.length,people:people.size,
  manualPeople:new Set(present.filter(r=>!r.employeeId).map(identity)).size,participations,personMinutes,minutes:real.reduce((n,x)=>n+x.minutes,0),
  modules:[...modules.values()].map(m=>({title:m.title,people:m.people.size,sessions:m.sessions.size,minutes:m.minutes})).sort((a,b)=>a.title.localeCompare(b.title,'fr')),
  services:distinct(present.map(r=>r.service)),serviceCounts:[...services.values()].map(v=>({label:v.label,count:v.people.size})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'fr')),
  themes:distinct(real.map(x=>x.theme)),internal:distinct(real.filter(x=>!x.external).map(x=>x.trainer)),external:distinct(real.filter(x=>x.external).map(x=>x.trainer+(x.provider&&x.provider!==x.trainer?' ('+x.provider+')':''))),
  incomplete:list.filter(x=>!x.complete).length,pending:list.reduce((n,x)=>n+x.rows.filter(r=>r.attendance==='À renseigner').length,0),signatures:list.reduce((n,x)=>n+(x.signed||0),0),presences:present.length,
  evaluated:evaluated.length,passed:evaluated.filter(r=>r.evaluations.j0.result==='Satisfaisant').length};
}
export function weekly(all,day,doc){
 const {start,end}=weekOf(day);
 return {start,end,...summarizeTraining(all.filter(x=>x.date>=start&&x.date<=end&&x.status==='Réalisée'),doc),completedActions:completedActionsSummary(doc,start,end)};
}
export function trainingSummary(doc,catalogue,day){return weekly(trainingSheets(doc,catalogue),day,doc);}
export const REPORT_SECTIONS=[['counts','Effectif formé et sessions'],['modules','Modules dispensés'],['services','Services bénéficiaires'],['duration','Durées et heures-participants'],['performance','Résultats des évaluations J0'],['trainers','Formateurs'],['issues','Difficultés constatées'],['actions','Actions correctives'],['needs','Besoins à venir']];
export function reportSelection(sections,allowed=REPORT_SECTIONS){
 if(sections===undefined)return allowed.map(x=>x[0]);
 if(!Array.isArray(sections)||sections.some(k=>!allowed.some(x=>x[0]===k)))throw Object.assign(Error('Rubriques du rapport invalides.'),{status:422});
 return allowed.map(x=>x[0]).filter(k=>sections.includes(k));
}
export function trainingReportParts(w,n={}){
 const join=items=>items.join(', ')||'Aucun';
 return {counts:w.people+' personne(s) formée(s) distincte(s) · '+w.sessions+' session(s) réalisée(s) · '+w.modules.length+' module(s) distinct(s)',
 modules:'Modules dispensés : '+join(w.modules.map(m=>m.title+' ('+m.people+' formé(s))')),
 services:'Services bénéficiaires : '+join(w.serviceCounts.map(v=>v.label+' ('+v.count+')')),
 duration:'Durée dispensée : '+duration(w.minutes)+' | Heures-participants : '+duration(w.personMinutes)+' | '+w.participations+' participation(s) aux séances',
 performance:w.evaluated?'Réussite J0 : '+Math.round(w.passed/w.evaluated*100)+' % ('+w.passed+' / '+w.evaluated+' évaluations satisfaisantes).':'Réussite J0 : aucune évaluation renseignée sur les présences de la période.',
 trainers:'Formateurs internes : '+join(w.internal)+' ; externes : '+join(w.external),
 issues:'Difficultés et insuffisances sur le terrain\n'+(n.issues||'Non renseigné'),
 actions:'Actions correctives engagées\n'+(n.actions||'Non renseigné')+'\n'+completedActionsText(w.completedActions),
 needs:'Besoins de la semaine suivante\n'+(n.needs||'Non renseigné')};
}
export function reportText(w,n={},sections){
 const parts=trainingReportParts(w,n);
 return ['Académie CDL · Du '+w.start.split('-').reverse().join('/')+' au '+w.end.split('-').reverse().join('/'),...reportSelection(sections).map(k=>parts[k])].join('\n\n');
}
export function currentTrainingReport(doc,saved,catalogue=[]){
 const summary=trainingSummary(doc,catalogue,saved.start),notes=saved.notes||{},sections=reportSelection(saved.sections),body=reportText(summary,notes,sections);
 return {summary,notes,sections,body,changed:body!==saved.body};
}
export function validateSessionPresence(doc,input,today){
 const fail=message=>{throw Object.assign(Error(message),{status:422});};
 const s=doc.sessions.find(s=>s.id===input.sessionId);
 if(!s||s.status==='Annulée'||s.occurrences.some(o=>o.date>today)||input.confirmed!==true)fail('Confirmez une session non annulée dont toutes les séances ont eu lieu.');
 let count=0;
 const rows=[...doc.records.filter(r=>r.sessionId===s.id&&r.decision!=='Refusée').map(r=>[r,r.id]),...(s.manualParticipants||[]).map(p=>[p,'guest:'+s.id+':'+p.id])];
 const absent=input.absent??[];if(!Array.isArray(absent)||absent.some(x=>!x||typeof x.recordId!=='string'||typeof x.occurrenceId!=='string'))fail('Liste des absences invalide.');
 const exclusions=new Set(absent.map(x=>JSON.stringify([x.recordId,x.occurrenceId])));
 for(const [r,id] of rows)for(const o of s.occurrences){const k=JSON.stringify([id,o.id]);r.attendance??={};if(!r.attendance[o.id]||r.attendance[o.id]==='À renseigner'){r.attendance[o.id]=exclusions.delete(k)?'Absent':'Présent';count++;}}
 if(exclusions.size)fail('Certaines présences ont changé ; rechargez la session.');
 s.status='Réalisée';return count;
}
export function validatePlanPresence(plan,confirmed,today,stamp){
 if(!confirmed||plan.status==='Annulée'||plan.date>today)throw Object.assign(Error('Confirmez une activité non annulée qui a eu lieu.'),{status:422});
 let count=0;for(const p of plan.attendanceParticipants||[])if(!p.absent&&!p.signature&&!p.validated){p.validated={...stamp};count++;}
 plan.status='Réalisée';return count;
}
