export const validTrainingDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const text=(v,label,max=2000)=>{if(typeof v!=='string'||!v.trim()||v.length>max)fail('Champ obligatoire ou invalide : '+label);return v.trim();};
const uid=prefix=>prefix+'_'+crypto.randomUUID();
const clock=v=>typeof v==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const historicalWriter=actor=>['admin','dch','academie'].includes(actor?.role);

export function validateTrainingHistory(doc,today){
 for(const r of doc.records){
  if(r.createdDate!=null&&(!validTrainingDate(r.createdDate)||r.createdDate>today))fail('La date de demande doit être une date valide, passée ou du jour.');
  if(r.targetDate&&!validTrainingDate(r.targetDate))fail('Date cible de formation invalide.');
  if(r.origin==='historical'){
   const s=doc.sessions.find(s=>s.id===r.sessionId);
   if(!s||s.status!=='Réalisée'||s.occurrences.some(o=>o.date>today))fail('Une reprise historique doit être liée à une formation déjà réalisée.');
   text(r.historical?.evidence,'source de la formation historique');
   if(!r.registeredAt||!r.historical?.recordedBy)fail('Auteur ou date de saisie historique manquant.');
  }
 }
}

export function addHistoricalTraining(doc,input,actor,today){
 if(!historicalWriter(actor))fail('La reprise des formations réalisées est réservée à la DCH, à l’Académie et à l’administration.',403);
 if(!input||typeof input!=='object')fail('Formation historique invalide.');
 for(const key of ['notes','objective','title','requestDate','courseId','provider'])if(input[key]!=null&&(typeof input[key]!=='string'||input[key].length>4000))fail('Information historique invalide : '+key);
 if(input.externalTraining===true&&!input.provider?.trim())fail('Renseignez l’organisme de formation externe.');
 const ids=input.employeeIds;
 if(!Array.isArray(ids)||!ids.length||ids.length>15000||new Set(ids).size!==ids.length||ids.some(id=>!doc.employees.some(e=>e.id===id)))fail('Sélection de participants historiques invalide.');
 const evidence=text(input.evidence,'source / justificatif'),trainer=text(input.trainer,'formateur',300),location=text(input.location,'lieu',300);
 if(!['Présentiel','Distanciel','Mixte'].includes(input.mode))fail('Modalité historique invalide.');
 if(input.requestDate&&(!validTrainingDate(input.requestDate)||input.requestDate>today))fail('Date de la demande historique invalide.');
 if(!Array.isArray(input.occurrences)||!input.occurrences.length||input.occurrences.length>100)fail('Renseignez les dates réelles de formation.');
 const occurrences=input.occurrences.map(o=>{
  if(!o||!validTrainingDate(o.date)||o.date>today||!clock(o.start)||!clock(o.end)||o.end<=o.start)fail('Les séances historiques doivent avoir des dates passées ou du jour et des horaires valides.');
  return{id:uid('occ'),date:o.date,start:o.start,end:o.end};
 });
 for(let i=0;i<occurrences.length;i++)for(let j=i+1;j<occurrences.length;j++){const a=occurrences[i],b=occurrences[j];if(a.date===b.date&&a.start<b.end&&a.end>b.start)fail('Deux séances de la reprise historique se chevauchent.');}
 const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 const hours=Math.round(occurrences.reduce((n,o)=>n+(minutes(o.end)-minutes(o.start))/60,0)*100)/100;
 let courseId=input.courseId;
 if(!courseId){
  const title=text(input.title,'intitulé de la formation',300),previous=doc.courses.find(c=>c.group==='Historique'&&c.title.trim().toLocaleLowerCase('fr')===title.toLocaleLowerCase('fr'));courseId=previous?.id||uid('HIST');
  if(!previous)doc.courses.push({id:courseId,title,group:'Historique',audience:'Participants nommés dans la session historique.',objective:input.objective?.trim()||'Objectif non documenté dans les éléments repris.',practice:'Pratique non documentée dans les éléments repris.',kpi:'Indicateur non documenté dans les éléments repris.',j0:'Évaluation initiale non documentée dans les éléments repris.',terrain:'Suivi à renseigner à partir d’une observation réelle.',hours,priority:'À arbitrer',source:'Reprise d’une formation réalisée',proposed:true});
 }
 const signature=rows=>rows.map(o=>[o.date,o.start,o.end].join(':')).sort().join('|');
 for(const id of ids)if(doc.records.some(r=>r.employeeId===id&&r.courseId===courseId&&r.decision!=='Refusée'&&doc.sessions.some(s=>s.id===r.sessionId&&s.status!=='Annulée'&&signature(s.occurrences)===signature(occurrences))))fail('Cette formation est déjà inscrite aux mêmes dates pour un participant.');
 const at=new Date().toISOString(),sessionId=uid('session');
 doc.sessions.push({id:sessionId,courseId,trainer,location,mode:input.mode,status:'Réalisée',coordinator:actor.name,notes:String(input.notes||'').slice(0,4000),occurrences,source:'historical',registeredAt:at,externalTraining:input.externalTraining===true,provider:input.externalTraining===true?input.provider.trim():''});
 for(const employeeId of ids)doc.records.push({id:uid('rec'),employeeId,courseId,createdDate:input.requestDate||today,registeredAt:at,proposer:actor.name,proposerRole:actor.role==='dch'?'DCH':actor.role==='academie'?'Académie':'Administration',reason:input.notes?.trim()||'Saisie a posteriori d’une formation réalisée.',priority:'À arbitrer',targetDate:'',skillLabel:'',decision:'Validée',validatedBy:actor.name,validatedDate:today,sessionId,attendance:Object.fromEntries(occurrences.map(o=>[o.id,input.attendanceConfirmed===true?'Présent':'À renseigner'])),evaluations:{},origin:'historical',historical:{evidence,requestDate:input.requestDate||'',recordedBy:actor.name,actorId:actor.id},evaluationHistory:[],requestDateCorrections:[]});
 return{sessionId,employeeIds:ids,courseId};
}

export function changeSessionDates(doc,input,actor){
 if(!historicalWriter(actor))fail('La correction des dates est réservée à la DCH, à l’Académie et à l’administration.',403);
 const s=doc.sessions.find(s=>s.id===input?.sessionId);if(!s)fail('Session introuvable.');
 const reason=text(input.reason,'motif de correction');
 if(!Array.isArray(input.dates)||input.dates.length!==s.occurrences.length||input.dates.some(d=>!d||!s.occurrences.some(o=>o.id===d.id)||!validTrainingDate(d.date))||new Set(input.dates.map(d=>d.id)).size!==s.occurrences.length)fail('La correction doit conserver les séances et modifier uniquement leurs dates.');
 const before=s.occurrences.map(o=>({id:o.id,date:o.date})),map=new Map(input.dates.map(d=>[d.id,d.date]));
 if(before.every(o=>map.get(o.id)===o.date))fail('Aucune date n’a été modifiée.');
 for(const o of s.occurrences)o.date=map.get(o.id);
 s.dateCorrections=[...(s.dateCorrections||[]),{at:new Date().toISOString(),actorId:actor.id,author:actor.name,reason,before,after:s.occurrences.map(o=>({id:o.id,date:o.date}))}];
 return s;
}

export function stampRequestDates(after,before,actor,today){
 if(!before){
  if(after.origin==='historical'||after.historical)fail('Utilisez la reprise dédiée pour ajouter une formation réalisée.',403);
  after.createdDate=after.createdDate||today;after.registeredAt=new Date().toISOString();after.requestDateCorrections=[];delete after.dateChangeReason;
  return;
 }
 if((before.origin||'')!==(after.origin||'')||JSON.stringify(before.historical)!==JSON.stringify(after.historical))fail('L’origine et la preuve de la reprise historique sont conservées.',403);
 if(before.registeredAt)after.registeredAt=before.registeredAt;else delete after.registeredAt;
 after.requestDateCorrections=structuredClone(before.requestDateCorrections||[]);
 const changed=(after.createdDate||'')!==(before.createdDate||'')||(after.targetDate||'')!==(before.targetDate||'');
 if(changed){const reason=text(after.dateChangeReason,'motif de correction des dates');after.requestDateCorrections.push({at:new Date().toISOString(),actorId:actor.id,author:actor.name,reason,before:{createdDate:before.createdDate||'',targetDate:before.targetDate||''},after:{createdDate:after.createdDate||'',targetDate:after.targetDate||''}});}
 delete after.dateChangeReason;
}
