import {importDate,matriculeKey} from './employee-import.mjs';
import {addHistoricalTraining,historicalWriter,validTrainingDate} from './training-history.mjs';
const clean=v=>String(v??'').trim();
const norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const uid=p=>p+'_'+crypto.randomUUID();
export const GROUP_SESSION_COLUMNS=['reference_session','code_formation','intitule_formation','date_seance','heure_debut','heure_fin','formateur_organisme','lieu','modalite','statut','formation_externe','organisme_externe','justificatif','date_demande','notes'];
export const GROUP_PARTICIPANT_COLUMNS=['reference_session','matricule','presence','certificat_fichier'];
export const trainingOccurrenceKey=o=>o.date+'T'+o.start+'-'+o.end;
export function importTime(v){
 if(typeof v==='number'){if(v<0||v>=1)return '';const minutes=Math.round(v*1440);return minutes<1440?String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0'):'';}
 const m=/^(\d{1,2})[:h](\d{2})(?::00)?$/.exec(clean(v));return m&&Number(m[1])<24&&Number(m[2])<60?m[1].padStart(2,'0')+':'+m[2]:'';
}
const rowObject=row=>Object.fromEntries(Object.entries(row).map(([k,v])=>[norm(k).replace(/[\s-]+/g,'_'),v]));
const choice=(v,choices)=>choices.find(c=>norm(c)===norm(v))||'';
const textField=(v,label,required=false,max=2000)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())fail('Champ invalide : '+label);return v.trim();};

export function analyzeGroupWorkbook(sessionRows,participantRows,employees,courses,existingSessions=[],{date1904=false}={}){
 if(!Array.isArray(sessionRows)||!Array.isArray(participantRows)||sessionRows.length>2000||participantRows.length>2000)fail('Limitez chaque import à 2 000 lignes par feuille.');
 const errors=[],groups=new Map(),employeeMap=new Map(employees.map(e=>[matriculeKey(e.matricule),e])),courseMap=new Map(courses.map(c=>[norm(c.id),c.id]));
 const error=(sheet,row,message)=>errors.push({sheet,row,message});
 const asOf=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Libreville',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 sessionRows.forEach((raw,index)=>{
  const line=Number.isInteger(raw.__rowNum__)?raw.__rowNum__+1:index+2;const row=rowObject(raw);if(Object.values(row).every(v=>!clean(v)))return;
  const ref=clean(row.reference_session);if(!ref){error('Sessions',line,'Référence de session manquante.');return;}
  const courseCode=clean(row.code_formation),courseId=courseCode?courseMap.get(norm(courseCode)):'';
  if(courseCode&&!courseId)error('Sessions',line,'Code de formation introuvable : '+courseCode);
  const external=choice(row.formation_externe,['Oui','Non']);if(clean(row.formation_externe)&&!external)error('Sessions',line,'formation_externe doit être Oui ou Non.');
  const metadata={ref,courseId:courseId||'',title:clean(row.intitule_formation),trainer:clean(row.formateur_organisme),location:clean(row.lieu),mode:choice(row.modalite,['Présentiel','Distanciel','Mixte']),status:choice(row.statut,['Réalisée','Planifiée','Confirmée']),externalTraining:external==='Oui',provider:clean(row.organisme_externe),evidence:clean(row.justificatif),requestDate:clean(row.date_demande)?importDate(row.date_demande,date1904):'',notes:clean(row.notes)};
  if(clean(row.date_demande)&&!metadata.requestDate)error('Sessions',line,'Date de demande invalide.');
  if(!metadata.courseId&&!metadata.title)error('Sessions',line,'Renseignez le code de formation ou un intitulé hors catalogue.');
  for(const [key,label] of [['trainer','Formateur / organisme'],['location','Lieu'],['mode','Modalité'],['status','Statut']])if(!metadata[key])error('Sessions',line,label+' manquant ou invalide.');
  if(metadata.externalTraining&&!metadata.provider)error('Sessions',line,'Organisme externe manquant.');
  if(metadata.status==='Réalisée'&&!metadata.evidence)error('Sessions',line,'Un justificatif est obligatoire pour une formation réalisée.');
  const occurrence={date:importDate(row.date_seance,date1904),start:importTime(row.heure_debut),end:importTime(row.heure_fin)};
  if(!occurrence.date||!occurrence.start||!occurrence.end||occurrence.end<=occurrence.start)error('Sessions',line,'Date ou horaires de séance invalides.');
  if(metadata.requestDate>asOf)error('Sessions',line,'La date de demande ne peut pas être future.');
  if(metadata.status==='Réalisée'&&occurrence.date>asOf)error('Sessions',line,'Une formation réalisée ne peut pas avoir de séance future.');
  const key=norm(ref);let group=groups.get(key);
  if(!group){group={...metadata,occurrences:[],participants:[],_metadata:JSON.stringify(metadata),_row:line};groups.set(key,group);if(existingSessions.some(s=>norm(s.importRef)===key))error('Sessions',line,'Cette référence a déjà été importée.');}
  else if(group._metadata!==JSON.stringify(metadata))error('Sessions',line,'Les informations communes doivent être identiques pour toutes les séances de '+ref+'.');
  group.occurrences.push(occurrence);
 });
 const seen=new Set();participantRows.forEach((raw,index)=>{
  const line=Number.isInteger(raw.__rowNum__)?raw.__rowNum__+1:index+2;const row=rowObject(raw);if(Object.values(row).every(v=>!clean(v)))return;
  const ref=norm(row.reference_session),group=groups.get(ref),matricule=matriculeKey(row.matricule),employee=employeeMap.get(matricule);
  if(!group){error('Participants',line,'Référence absente de la feuille Sessions.');return;}
  if(!employee){error('Participants',line,'Matricule introuvable : '+clean(row.matricule)+'. Importez d’abord le salarié.');return;}
  const key=ref+'|'+employee.id;if(seen.has(key)){error('Participants',line,'Participant répété dans la même session.');return;}seen.add(key);
  const presence=clean(row.presence)?choice(row.presence,['Présent','Absent','Excusé','À renseigner']):'À renseigner';
  if(!presence)error('Participants',line,'Présence invalide.');
  if(group.status!=='Réalisée'&&presence!=='À renseigner')error('Participants',line,'Une session non réalisée ne peut pas porter de présence confirmée.');
  group.participants.push({employeeId:employee.id,presence:presence||'À renseigner',certificateFile:clean(row.certificat_fichier)});
 });
 const values=[...groups.values()];for(const g of values)if(!g.participants.length)error('Sessions',g._row,'Aucun participant valide pour '+g.ref+'.');
 if(values.length>200)error('Sessions',0,'Limitez chaque import à 200 sessions.');
 return{groups:values.map(({_metadata,_row,...g})=>g),errors,sessionCount:values.length,participantCount:values.reduce((n,g)=>n+g.participants.length,0)};
}

export function addGroupTrainings(doc,groups,actor,today,official=[]){
 if(!historicalWriter(actor))fail('L’import groupé est réservé à la DCH, à l’Académie et à l’administration.',403);
 if(!Array.isArray(groups)||!groups.length||groups.length>200)fail('Importez entre 1 et 200 sessions.');
 const refs=new Set(doc.sessions.filter(s=>s.importRef).map(s=>norm(s.importRef))),results=[];
 if(groups.reduce((n,g)=>n+(Array.isArray(g?.participants)?g.participants.length:0),0)>2000)fail('Limitez chaque import à 2 000 participants.');
 for(const input of groups){
  if(!input||typeof input!=='object')fail('Session importée invalide.');
  const ref=textField(input.ref,'référence de session',true,80),key=norm(ref);if(refs.has(key))fail('Référence déjà importée : '+ref);refs.add(key);
  for(const [k,required] of [['courseId',false],['title',false],['trainer',true],['location',true],['provider',false],['evidence',false],['requestDate',false],['notes',false]])textField(input[k]??'',k,required,k==='notes'?4000:2000);
  if(!['Réalisée','Planifiée','Confirmée'].includes(input.status)||!['Présentiel','Distanciel','Mixte'].includes(input.mode))fail('Statut ou modalité de session invalide.');
  if(input.externalTraining!==true&&input.externalTraining!==false)fail('Précisez si la formation est externe.');
  if(input.externalTraining&&!input.provider?.trim())fail('Organisme externe obligatoire.');
  if(input.requestDate&&(!validTrainingDate(input.requestDate)||input.requestDate>today))fail('Date de demande invalide.');
  if(!Array.isArray(input.participants)||!input.participants.length||new Set(input.participants.map(p=>p?.employeeId)).size!==input.participants.length)fail('Participants absents ou répétés.');
  for(const p of input.participants){if(!doc.employees.some(e=>e.id===p?.employeeId)||!['Présent','Absent','Excusé','À renseigner'].includes(p.presence))fail('Participant ou présence invalide.');textField(p.certificateFile??'','nom du certificat');if(input.status!=='Réalisée'&&p.presence!=='À renseigner')fail('Présence confirmée sur une session non réalisée.');}
  if(!Array.isArray(input.occurrences)||!input.occurrences.length||input.occurrences.length>100||input.occurrences.some(o=>!o||!validTrainingDate(o.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.end)||o.end<=o.start))fail('Séances importées invalides.');
  const occurrenceKeys=new Set(input.occurrences.map(trainingOccurrenceKey));
  for(const p of input.participants)if(p.attendanceByOccurrence!==undefined){
   const attendance=p.attendanceByOccurrence;
   if(!attendance||typeof attendance!=='object'||Array.isArray(attendance)||Object.keys(attendance).length!==occurrenceKeys.size||Object.entries(attendance).some(([key,value])=>!occurrenceKeys.has(key)||!['Présent','Absent','Excusé','À renseigner'].includes(value)))fail('Présences par séance incomplètes ou invalides.');
   if(input.status!=='Réalisée'&&Object.values(attendance).some(value=>value!=='À renseigner'))fail('Présence confirmée sur une session non réalisée.');
  }
  for(let i=0;i<input.occurrences.length;i++)for(let j=i+1;j<input.occurrences.length;j++){const a=input.occurrences[i],b=input.occurrences[j];if(a.date===b.date&&a.start<b.end&&a.end>b.start)fail('Deux séances importées se chevauchent.');}
  if(input.courseId&&![...official,...doc.courses].some(c=>c.id===input.courseId))fail('Code de formation introuvable.');
  let sessionId,courseId=input.courseId||doc.courses.find(c=>norm(c.title)===norm(input.title)&&(c.group==='Historique'||c.source==='Import groupé'))?.id||'';
  if(input.status==='Réalisée'){
   const result=addHistoricalTraining(doc,{...input,courseId,employeeIds:input.participants.map(p=>p.employeeId),attendanceConfirmed:false},actor,today);sessionId=result.sessionId;courseId=result.courseId;
  }else{
   if(!courseId){const title=textField(input.title,'intitulé de formation',true,300),existing=doc.courses.find(c=>norm(c.title)===norm(title)&&c.source==='Import groupé');courseId=existing?.id||uid('IMP');if(!existing)doc.courses.push({id:courseId,title,group:'Formation importée',audience:'Salariés inscrits à la session.',objective:'Objectif à compléter avec le responsable de formation.',practice:'Pratique à compléter.',kpi:'Indicateur à définir.',j0:'Évaluation à définir.',terrain:'Observation terrain à définir.',hours:null,priority:'À arbitrer',source:'Import groupé',proposed:true});}
   sessionId=uid('session');doc.sessions.push({id:sessionId,courseId,trainer:input.trainer,location:input.location,mode:input.mode,status:input.status,coordinator:actor.name,notes:input.notes||'',occurrences:input.occurrences.map(o=>({...o,id:uid('occ')}))});
   for(const p of input.participants){let r=doc.records.find(r=>r.employeeId===p.employeeId&&r.courseId===courseId&&!r.sessionId&&!Object.keys(r.evaluations||{}).length&&r.decision!=='Refusée'&&r.origin!=='historical');if(!r){r={id:uid('rec'),employeeId:p.employeeId,courseId,createdDate:input.requestDate||today,registeredAt:new Date().toISOString(),proposer:actor.name,proposerRole:actor.role==='dch'?'DCH':actor.role==='academie'?'Académie':'Administration',reason:input.notes||'Inscription par import groupé.',priority:'À arbitrer',targetDate:'',skillLabel:'',evaluations:{},evaluationHistory:[],requestDateCorrections:[]};doc.records.push(r);}Object.assign(r,{sessionId,decision:'Validée',validatedBy:actor.name,validatedDate:today,attendance:{}});}
  }
  const s=doc.sessions.find(s=>s.id===sessionId);Object.assign(s,{importRef:ref,externalTraining:input.externalTraining,provider:input.externalTraining?input.provider.trim():''});
  for(const r of doc.records.filter(r=>r.sessionId===sessionId)){const p=input.participants.find(p=>p.employeeId===r.employeeId);r.attendance=Object.fromEntries(s.occurrences.map(o=>[o.id,p.attendanceByOccurrence?.[trainingOccurrenceKey(o)]??p.presence]));if(p.certificateFile)r.certificateFileHint=p.certificateFile;}
  results.push({ref,sessionId,courseId,participants:input.participants.length});
 }
 return results;
}

export function sessionExportRows(doc,id,courses){
 const s=doc.sessions.find(s=>s.id===id);if(!s)fail('Session introuvable.');const ref=s.importRef||s.id,c=courses.find(c=>c.id===s.courseId),records=doc.records.filter(r=>r.sessionId===id&&s.occurrences.some(o=>r.attendance[o.id]!=='Retiré'));
 const sessions=s.occurrences.map(o=>({reference_session:ref,code_formation:s.courseId,intitule_formation:c?.title||'',date_seance:o.date,heure_debut:o.start,heure_fin:o.end,formateur_organisme:s.trainer,lieu:s.location,modalite:s.mode,statut:s.status,formation_externe:s.externalTraining?'Oui':'Non',organisme_externe:s.provider||'',justificatif:records.find(r=>r.historical?.evidence)?.historical.evidence||'',date_demande:records[0]?.historical?.requestDate||'',notes:s.notes||''}));
 const participants=records.map(r=>{const e=doc.employees.find(e=>e.id===r.employeeId),values=s.occurrences.map(o=>r.attendance[o.id]||'À renseigner'),uniform=values.every(v=>v===values[0]);return{reference_session:ref,matricule:e?.matricule||'',presence:uniform&&values[0]!=='Retiré'?values[0]:'À renseigner',certificat_fichier:r.externalCertificate?.name||r.certificateFileHint||'',nom:e?.nom||'',prenom:e?.prenom||'',service:e?.service||'',heures_presentes:s.occurrences.reduce((n,o)=>{const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3));return n+(r.attendance[o.id]==='Présent'?(min(o.end)-min(o.start))/60:0);},0),resultat_J0:r.evaluations.j0?.result||'',niveau_terrain:r.evaluations.manager?.level||'',note_presence:values.includes('Retiré')?'Participant retiré de certains créneaux : consulter la feuille Présences.':uniform?'':'Présences différentes selon les séances : consulter la feuille Présences.'};});
 const attendance=records.flatMap(r=>{const e=doc.employees.find(e=>e.id===r.employeeId);return s.occurrences.map(o=>({reference_session:ref,matricule:e?.matricule||'',date_seance:o.date,heure_debut:o.start,heure_fin:o.end,presence:r.attendance[o.id]||'À renseigner'}));});
 return{sessions,participants,attendance};
}
