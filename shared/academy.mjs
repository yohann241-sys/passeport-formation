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
  const meta={sessionId:s.id,occurrenceId:o.id,courseId:s.courseId,theme:titles.get(s.courseId),trainer:s.trainer,external:!!s.externalTraining,provider:s.provider||'',date:o.date,start:o.start,end:o.end};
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
   complete:!!present.length&&activeRows.every(r=>r.attendance!=='À renseigner'&&(r.attendance!=='Présent'||r.signature))};
 })).sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start));
}
export function weekly(all,day){
 const {start,end}=weekOf(day);
 const list=all.filter(x=>x.date>=start&&x.date<=end&&x.status==='Réalisée');
 const present=list.flatMap(x=>x.rows.filter(r=>r.attendance==='Présent'));
 return {start,end,sessions:new Set(list.map(x=>x.sessionId)).size,occurrences:list.length,people:new Set(present.filter(r=>r.employeeId).map(r=>r.employeeId)).size,manualPeople:new Set(present.filter(r=>r.manualParticipantId).map(r=>r.manualParticipantId)).size,
  minutes:list.reduce((n,x)=>n+x.minutes,0),personMinutes:list.reduce((n,x)=>n+x.present*x.minutes,0),
  themes:distinct(list.map(x=>x.theme)),services:distinct(present.map(r=>r.service)),
  internal:distinct(list.filter(x=>!x.external).map(x=>x.trainer)),external:distinct(list.filter(x=>x.external).map(x=>x.trainer+(x.provider&&x.provider!==x.trainer?' ('+x.provider+')':''))),
  incomplete:list.filter(x=>!x.complete).length,signatures:list.reduce((n,x)=>n+x.signed,0),presences:present.length};
}
export function reportText(w,n){
 const join=items=>items.join(', ')||'Aucun';
 return ['Académie CDL · Du '+w.start.split('-').reverse().join('/')+' au '+w.end.split('-').reverse().join('/'),
  w.sessions+' session(s) réalisée(s) · '+w.occurrences+' séance(s) · '+w.people+' collaborateur(s) distinct(s)'+(w.manualPeople?' · '+w.manualPeople+' participant(s) hors passeport':''),
  'Durée dispensée · '+duration(w.minutes)+'   |   Heures-participants · '+duration(w.personMinutes),
  'Émargements · '+w.signatures+' / '+w.presences,
  'Thématiques · '+join(w.themes),'Services et unités · '+join(w.services),'Formateurs internes · '+join(w.internal),'Formateurs externes · '+join(w.external),
  'Difficultés et insuffisances sur le terrain\n'+n.issues,'Actions correctives engagées\n'+n.actions,'Besoins de la semaine suivante\n'+n.needs].join('\n\n');
}
