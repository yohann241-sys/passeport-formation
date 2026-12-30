import {planningCourse,MANUAL_PLANNING_GROUP} from '../../shared/planning-course.mjs';
import {unapprovedPlanningCollisions} from '../../shared/planning-overrides.mjs';
import {createNotifications,appendReminders,dismissedNotifications} from './notifications.mjs';
import {validateProtocol} from '../../shared/training-protocol.mjs';
import {createHash} from 'node:crypto';
import {managerObservationProjection} from '../../shared/operations.mjs';
import {inScope,managersFor} from './scope.mjs';
import {validateAssessmentGrids} from '../../shared/assessment-grid.mjs';
import {addGroupTrainings} from '../../shared/group-training.mjs';
import {validateEmployeePhotos} from '../../shared/employee-photo.mjs';
import {processImportReview,validateImportReviews} from '../../shared/import-review.mjs';
import {validateTrainingHistory,addHistoricalTraining,changeSessionDates,stampRequestDates} from '../../shared/training-history.mjs';
import { removeEmployeeBatch } from '../../shared/employee-delete.mjs';
import { validatePms, pmsScore } from '../../shared/pms.mjs';
import {pmsGridChoices} from '../../shared/pms-cycle.mjs';
import { randomUUID } from 'node:crypto';
import { summarizeDocument } from '../../shared/insights.mjs';
import { channelsFor, canReadMessage, canReadNotification } from '../../shared/channels.mjs';
import catalogue from './catalogue.json' with { type: 'json' };
export const official=catalogue;
export const emptyDocument=()=>({schema:3,importReviews:[],pmsReviews:[],messages:[],notifications:[],employees:[],records:[],sessions:[],skills:[],courses:[],settings:{organization:'Centre Diagnostic de Libreville',issuer:'Walyah Académie',signer:'',signerTitle:'Responsable de formation',city:'Libreville'},audit:[],legacyArchive:[]});
import { isDeepStrictEqual as equal } from 'node:util';
const lower=s=>String(s||'').trim().toLowerCase();
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status})};

const identityRoles=user=>(user?.roles||user?.app_metadata?.roles||user?.appMetadata?.roles||[]).map(lower);
export const isOwner=user=>Boolean(user?.id&&createHash('sha256').update(lower(user.email)).digest('hex')==='1cf6d050036c9925b2900ecb7513f262bff9bb8aad0e5d4229679ba6ec20240e');
function isAcademy(user){
 // Seuls les attributs fournis par Netlify Identity côté serveur font autorité.
 return identityRoles(user).some(r=>['academie','académie','academy'].includes(r))||isOwner(user);
}
export function roleFor(user){
 if(isAcademy(user))return 'admin';
 const roles=identityRoles(user);
 for(const [role,aliases] of Object.entries({
  direction:['direction','directeur','direction_generale','dg'],
  manager:['manager','chef_service','chef de service','responsable de service'],
  admin:['admin','administrateur'],dch:['dch','drh','rh'],academie:['formateur'],collaborateur:['collaborateur','employee','salarie']
 }))if(roles.some(r=>aliases.includes(r)))return role;
 return null;
}
export function actorFor(user){
 const role=roleFor(user);
 if(!user||!role)fail('Ce compte ne possède pas de rôle autorisé pour le passeport.',403);
 return {id:user.id,email:lower(user.email),name:user.name||user.user_metadata?.full_name||user.userMetadata?.full_name||user.email,role,academy:isAcademy(user),readOnly:['manager','direction'].includes(role)};
}
// Le calendrier global appartient exclusivement à la DCH et à l'Académie super-admin.
export const globalPlanning=actor=>actor.academy===true||actor.role==='dch';
export function assignedTraining(doc,actor){
 const email=lower(actor.email);
 const employeeIds=new Set(doc.employees.filter(e=>inScope(doc,{...actor,role:'manager'},e)).map(e=>e.id));
 const trainers=doc.academyData?.operations?.trainers||[];
 const ownSessions=new Set(doc.sessions.filter(s=>{
  if(actor.role!=='academie'||!email)return false;
  if(lower(s.trainer)===email)return true;
  const matched=trainers.filter(t=>lower(t.name)===lower(s.trainer));
  return matched.length===1&&lower(matched[0].email)===email;
 }).map(s=>s.id));
 const records=doc.records.filter(r=>employeeIds.has(r.employeeId)||ownSessions.has(r.sessionId)||!!actor.id&&r.proposerId===actor.id&&!r.sessionId);
 return {records,sessionIds:new Set([...ownSessions,...records.map(r=>r.sessionId).filter(Boolean)])};
}
export function visibleDocument(doc,actor){
 const channel=channelsFor(doc,actor),dismissed=dismissedNotifications(doc,actor);
 channel.notifications=channel.notifications.filter(n=>!dismissed.has(n.id));
 if(!actor.academy&&actor.role!=='direction'){
  const reports=new Set([...(doc.academyData?.sent||[]),...(doc.academyData?.operations?.reports||[])].map(r=>r.id));
  channel.messages=channel.messages.filter(m=>!reports.has(m.id));
  channel.notifications=channel.notifications.filter(n=>!reports.has(n.targetId));
 }
 if(actor.role==='direction'){return {...emptyDocument(),...channel,analytics:{...summarizeDocument(doc,today(),official),calendar:doc.sessions.flatMap(s=>s.occurrences.map(o=>({date:o.date,start:o.start,end:o.end,courseId:s.courseId,title:[...official,...doc.courses].find(c=>c.id===s.courseId)?.title||s.courseId,status:s.status,participants:doc.records.filter(r=>r.sessionId===s.id&&r.decision!=='Refusée').length+(s.manualParticipants||[]).length}))).sort((a,b)=>(a.date+a.start).localeCompare(b.date+b.start))}};}
 const {academyData,notificationReads,notificationDismissals,...common}=doc;
 if(globalPlanning(actor))return appendReminders({...structuredClone(common),audit:actor.academy?structuredClone(doc.audit||[]):[],...(actor.academy?{academyData:structuredClone(academyData||{})}:{}),pmsReviews:actor.role==='academie'?[]:structuredClone(doc.pmsReviews||[]),...channel},doc,actor,today());
 if(['admin','academie'].includes(actor.role)){
  const {records,sessionIds}=assignedTraining(doc,actor);
  const pmsEmployeeIds=actor.role==='admin'?doc.employees.filter(e=>inScope(doc,{...actor,role:'manager'},e)).map(e=>e.id):[];
  // Les fonctions RH existantes restent accessibles ; les parcours et séances d'autrui ne sont pas transmis.
  return {...structuredClone(common),audit:[],legacyArchive:[],importReviews:[],records:structuredClone(records),
   sessions:structuredClone(doc.sessions.filter(s=>sessionIds.has(s.id)).map(({manualParticipants,...s})=>s)),
   courses:structuredClone(doc.courses.filter(c=>!c.planningOnly||records.some(r=>r.courseId===c.id)||doc.sessions.some(s=>sessionIds.has(s.id)&&s.courseId===c.id))),
   pmsEmployeeIds,pmsReviews:actor.role==='academie'?[]:structuredClone((doc.pmsReviews||[]).filter(r=>pmsEmployeeIds.includes(r.employeeId))),...channel};
 }
 const employees=doc.employees.filter(e=>inScope(doc,actor,e));
 const ids=new Set(employees.map(e=>e.id)),records=doc.records.filter(r=>ids.has(r.employeeId)),sessionIds=new Set(records.map(r=>r.sessionId));
 const pmsReviews=(doc.pmsReviews||[]).filter(r=>ids.has(r.employeeId)&&(actor.role!=='collaborateur'||r.status==='Validé'));
 channel.notifications=channel.notifications.filter(n=>n.view==='employees'?ids.has(n.targetId):n.view==='pms'?pmsReviews.some(r=>r.id===n.targetId):['records','evaluations','certificates'].includes(n.view)?records.some(r=>r.id===n.targetId):n.view==='planning'?sessionIds.has(n.targetId):n.view==='messages'&&channel.messages.some(m=>m.id===n.targetId));
 return appendReminders({...emptyDocument(),...channel,...(actor.role==='manager'?{managerObservations:managerObservationProjection(doc,ids,actor.id)}:{}),pmsReviews:structuredClone(pmsReviews),employees:structuredClone(actor.role==='manager'?employees.map(({birthDate,contractType,endDate,civilite,...e})=>e):employees),records:structuredClone(records),sessions:structuredClone(doc.sessions.filter(s=>sessionIds.has(s.id)).map(({manualParticipants,...s})=>s)),skills:structuredClone(doc.skills),courses:structuredClone(doc.courses.filter(c=>!c.planningOnly||records.some(r=>r.courseId===c.id))),settings:{organization:doc.settings.organization,issuer:doc.settings.issuer,city:doc.settings.city,signerTitle:doc.settings.signerTitle,signer:doc.settings.signer}},doc,actor,today());
}
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Libreville',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const lastDate=s=>s?.occurrences?.map(o=>o.date).sort().at(-1)||'';
const isDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T12:00:00Z'))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s;
const nonempty=(s,name)=>{if(typeof s!=='string'||!s.trim())fail('Champ obligatoire : '+name)};

const timeHours=o=>{const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3));return(min(o.end)-min(o.start))/60};
export const hasFullAttendance=(r,doc)=>{const s=doc.sessions.find(s=>s.id===r.sessionId);return s?.status==='Réalisée'&&s.occurrences.every(o=>r.attendance[o.id]==='Présent')};
export function validateDocument(doc){
 if(doc?.schema!==3)fail('Format de document incompatible.');
 doc.messages??=[];doc.notifications??=[];doc.pmsReviews??=[];
 for(const key of ['employees','records','sessions','courses','skills','pmsReviews','audit','legacyArchive']){if(!Array.isArray(doc[key])||doc[key].length>15000)fail('Collection invalide : '+key);if(!['audit','legacyArchive'].includes(key)){const ids=doc[key].map(x=>x.id);if(ids.some(x=>typeof x!=='string'||!x||x.length>150)||new Set(ids).size!==ids.length)fail('Identifiants invalides : '+key)}}
 for(const key of ['messages','notifications'])if(!Array.isArray(doc[key])||doc[key].length>15000||new Set(doc[key].map(x=>x.id)).size!==doc[key].length)fail('Canal interne invalide.');
 for(const m of doc.messages){for(const key of ['id','subject','body','senderId','senderName','senderEmail','senderRole','createdAt'])nonempty(m[key],key);if(m.subject.length>160||m.body.length>4000||!Array.isArray(m.readBy)||!m.audience||!Array.isArray(m.audience.roles)||!Array.isArray(m.audience.emails))fail('Message interne invalide.');}
 for(const n of doc.notifications)if(!n.id||!n.audience||!Array.isArray(n.readBy))fail('Notification invalide.');
 for(const [k,v] of Object.entries(doc.settings||{}))if(typeof v!=='string'||v.length>1000)fail('Paramètres invalides.');for(const k of ['organization','issuer','city','signerTitle'])nonempty(doc.settings?.[k],k);
 const cs=new Set([...official,...doc.courses].map(c=>c.id)),es=new Set(doc.employees.map(e=>e.id)),ss=new Set(doc.sessions.map(s=>s.id)),matricules=new Set();
 if(cs.size!==official.length+doc.courses.length)fail('Un module utilise un code officiel déjà existant.');
 for(const c of doc.courses){
  if(c.planningOnly===true){if(c.group!==MANUAL_PLANNING_GROUP)fail('Catégorie du module hors catalogue invalide.');try{planningCourse(c.id,c);}catch(error){fail(error.message);}}
  for(const k of ['title','group','audience','objective','practice','kpi','j0','terrain'])nonempty(c[k],'formation '+k);
  for(const [k,label] of [['specificObjectives','objectifs pédagogiques spécifiques'],['behavioralObjectives','objectifs comportementaux']])if(c[k]!==undefined&&(typeof c[k]!=='string'||c[k].length>2500))fail('Champ invalide : '+label+' (maximum 2500 caractères).');
 }
 for(const e of doc.employees){for(const k of ['nom','matricule'])nonempty(e[k],k);if(!Array.isArray(e.skills))fail('Compétences invalides.');if(matricules.has(lower(e.matricule)))fail('Matricule en double.');matricules.add(lower(e.matricule));for(const k of ['birthDate','endDate'])if(e[k]&&!isDate(e[k]))fail('Date RH invalide : '+k);if(isDate(e.hireDate)&&e.birthDate&&e.birthDate>e.hireDate)fail('La date de naissance est postérieure à la date d’entrée.');if(isDate(e.hireDate)&&e.endDate&&e.endDate<e.hireDate)fail('La date de fin est antérieure à la date d’entrée.');for(const k of ['civilite','contractType','department'])if(e[k]!=null&&(typeof e[k]!=='string'||e[k].length>500))fail('Champ RH invalide : '+k);}
 for(const s of doc.sessions){if(s.externalTraining&&(!s.provider||typeof s.provider!=='string'||s.provider.length>2000))fail('Organisme externe invalide.');if(!cs.has(s.courseId)||!Array.isArray(s.occurrences)||!s.occurrences.length||s.occurrences.length>100)fail('Session invalide.');for(const k of ['trainer','location','mode','coordinator'])nonempty(s[k],k);if(!['Planifiée','Confirmée','Réalisée','Annulée'].includes(s.status))fail('Statut de session invalide.');const ids=new Set();for(const o of s.occurrences){if(!o.id||ids.has(o.id)||!isDate(o.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(o.end)||o.end<=o.start)fail('Date ou horaires invalides.');ids.add(o.id);if(s.status==='Réalisée'&&o.date>today())fail('Une session future ne peut être réalisée.')}}
 for(const s of doc.sessions){
  if(s.batchId!==undefined&&(typeof s.batchId!=='string'||!s.batchId||s.batchId.length>150))fail('Identifiant de planification invalide.');
  if(s.manualParticipants===undefined)continue;
  const guests=s.manualParticipants;
  if(!Array.isArray(guests)||guests.length>500)fail('Participants manuels invalides (maximum 500).');
  const ids=new Set(),names=new Set(),matricules=new Set(),occ=new Set(s.occurrences.map(o=>o.id));
  for(const p of guests){
   if(!p||typeof p.id!=='string'||!p.id||p.id.length>150||p.id.includes('|')||ids.has(p.id))fail('Identifiant de participant manuel invalide ou dupliqué.');
   ids.add(p.id);
   for(const [key,max] of [['nom',100],['prenom',100],['service',160],['matricule',80]])if(typeof p[key]!=='string'||p[key].length>max||(key!=='matricule'&&!p[key].trim()))fail('Champ invalide : '+key+' du participant manuel.');
   const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' '),key=norm(p.nom+' '+p.prenom+' '+p.service),mat=norm(p.matricule);
   if(names.has(key)||mat&&matricules.has(mat))fail('Participant manuel en double.');names.add(key);if(mat)matricules.add(mat);
   if(!p.attendance||typeof p.attendance!=='object'||Array.isArray(p.attendance)||Object.keys(p.attendance).length!==occ.size||Object.entries(p.attendance).some(([id,v])=>!occ.has(id)||!['À renseigner','Présent','Absent','Excusé','Retiré'].includes(v)))fail('Présence du participant manuel invalide.');
  }
 }
 // Les modules d’une même planification disposent chacun de leurs horaires.
 const batches=new Map();
 for(const s of doc.sessions)if(s.batchId&&s.status!=='Annulée'){
  const prior=batches.get(s.batchId)||[];
  if(prior.some(x=>x.courseId===s.courseId))fail('Module en double dans la planification.');
  if(prior.some(x=>x.occurrences.some(o=>s.occurrences.some(z=>z.date===o.date&&z.start<o.end&&z.end>o.start))))fail('Les horaires des modules se chevauchent.');
  batches.set(s.batchId,[...prior,s]);
 }
 for(const r of doc.records){if(r.planningOverrides!==undefined&&(!Array.isArray(r.planningOverrides)||r.planningOverrides.length>10000||new Set(r.planningOverrides).size!==r.planningOverrides.length||r.planningOverrides.some(k=>typeof k!=='string'||!k||k.length>1000)))fail('Dérogation de planning invalide.');if(!es.has(r.employeeId)||!cs.has(r.courseId)||r.sessionId&&!ss.has(r.sessionId)||!r.evaluations||!r.attendance)fail('Rattachement de passeport invalide.');if(!['Proposée','Validée','Refusée'].includes(r.decision))fail('Décision invalide.');if(r.parentRecordId){const p=doc.records.find(x=>x.id===r.parentRecordId);if(!p||p.id===r.id||p.employeeId!==r.employeeId||p.courseId!==r.courseId||!['Renforcement nécessaire','Suivi clôturé'].includes(p.evaluations.dch?.status))fail('Le cycle de formation précédent est invalide.');}const s=doc.sessions.find(x=>x.id===r.sessionId);if(s&&s.courseId!==r.courseId)fail('Module différent de celui de la session.');for(const value of Object.values(r.attendance))if(!['À renseigner','Présent','Absent','Excusé','Retiré'].includes(value))fail('Présence invalide.');const ev=r.evaluations;
  for(const [stage,v] of Object.entries(ev)){if(!['initial','j0','manager','dch'].includes(stage))fail('Étape d’évaluation inconnue.');nonempty(v.author,'auteur');if(!isDate(v.date)||v.date>today())fail('Date d’appréciation invalide.');if(stage==='initial'||stage==='manager'){if(!Number.isInteger(v.sample)||v.sample<0||v.numerator!==null&&(!Number.isInteger(v.numerator)||v.numerator<0||v.numerator>v.sample))fail('Échantillon ou nombre de situations conformes invalide.');if(!isDate(v.periodStart)||!isDate(v.periodEnd)||v.periodEnd<v.periodStart||v.periodEnd>today()||v.date<v.periodEnd)fail('Période observée invalide.');const expected=v.sample>0&&v.numerator!==null?Math.round(v.numerator/v.sample*1000)/10:null;v.rate=stage==='manager'&&v.level==='N/O'?null:expected;}
  if(stage==='initial'){for(const k of ['indicator','calculation','comment'])nonempty(v[k],k);if(v.target!==null&&(!Number.isFinite(v.target)||v.target<0||v.target>100||!v.targetAuthor?.trim()))fail('La cible doit être un taux validé entre 0 et 100.');if(s&&(v.periodEnd>lastDate(s)||v.date>lastDate(s)))fail('L’état initial doit précéder la fin de la session.');}
  if(stage==='j0'){if(!ev.initial||!hasFullAttendance(r,doc))fail('J0 exige un état initial et la présence complète à une session réalisée.');if(v.date<lastDate(s))fail('J0 ne peut précéder la fin de la session.');for(const k of ['test','score','result','mastered','gaps','appreciation','recommendation'])nonempty(v[k],k);if(!['Satisfaisant','À renforcer','Non évalué'].includes(v.result))fail('Conclusion J0 invalide.');}
  if(stage==='manager'){if(!ev.j0||v.date<ev.j0.date||v.periodStart<lastDate(s))fail('L’avis manager doit suivre J0.');if(!['N/O','1','2','3','4'].includes(v.level))fail('Niveau de compétence invalide.');if(v.level!=='N/O'&&(!v.sample||v.numerator===null))fail('Un niveau observé exige un échantillon exploitable.');for(const k of ['situations','result','evolution','appreciation','progress','limits'])nonempty(v[k],k);const delta=Math.floor((Date.parse(v.date+'T12:00:00Z')-Date.parse(lastDate(s)+'T12:00:00Z'))/86400000);v.timing=v.protocol?(delta<30?'Précoce':delta===30?'À J+30':'Après J+30'):delta<30?'Précoce':delta>45?'Hors délai':'Dans le délai';}
  validateProtocol(stage,v,s);
  if(stage==='dch'){if(!ev.manager||v.date<ev.manager.date)fail('Le bilan DCH doit suivre l’avis manager.');for(const k of ['appreciation','needs','actions','status'])nonempty(v[k],k);if(!['DCH renseignée','Suivi clôturé','Renforcement nécessaire'].includes(v.status))fail('Statut DCH invalide.');if(v.nextReview&&(!isDate(v.nextReview)||v.nextReview<v.date))fail('L’échéance de contrôle doit suivre le bilan DCH.');if(v.status==='Suivi clôturé'&&!(Number(ev.manager.level)>=3))fail('La clôture exige un transfert observé de niveau 3 ou 4.');if(v.status==='Suivi clôturé'&&ev.manager.protocol&&['Diminué','Inchangé','Aggravé','Non vérifié'].includes(ev.manager.protocol.resolution))fail('Une action corrective complémentaire est nécessaire. Maintenez le suivi ouvert.');}
  }
 }
 for(const e of doc.employees){const rs=doc.records.filter(r=>r.employeeId===e.id&&r.sessionId);for(let i=0;i<rs.length;i++)for(let j=i+1;j<rs.length;j++){if(rs[i].sessionId===rs[j].sessionId)fail('Deux inscriptions au même module de session.');const a=doc.sessions.find(s=>s.id===rs[i].sessionId),b=doc.sessions.find(s=>s.id===rs[j].sessionId);if(a.status==='Annulée'||b.status==='Annulée'||rs[i].decision==='Refusée'||rs[j].decision==='Refusée')continue;if(unapprovedPlanningCollisions(a,b,rs[i],rs[j]).length)fail('Conflit de planning pour '+e.matricule+' : confirmez la dérogation dans la planification.');}}
 validatePms(doc,today());
 validateTrainingHistory(doc,today());
 validateImportReviews(doc);
 validateEmployeePhotos(doc);
 validateAssessmentGrids(doc);
 return doc;
}
export function diffDocuments(before,after){const ops=[];for(const collection of ['courses','skills','employees','sessions','records','messages','notifications','pmsReviews']){const bs=new Map((before[collection]||[]).map(x=>[x.id,x])),as=new Map((after[collection]||[]).map(x=>[x.id,x]));for(const id of new Set([...bs.keys(),...as.keys()]))if(!equal(bs.get(id),as.get(id)))ops.push({collection,id,before:bs.get(id)||null,after:as.get(id)||null})}if(!equal(before.settings,after.settings))ops.push({collection:'settings',before:before.settings,after:after.settings});if(!equal(before.legacyArchive,after.legacyArchive))ops.push({collection:'legacyArchive',before:before.legacyArchive,after:after.legacyArchive});return structuredClone(ops)}
export function importGroupTrainings(current,input,actor){
 const next=structuredClone(current),result=addGroupTrainings(next,input?.groups,actor,today(),official);
 validateDocument(next);next.audit=[...current.audit,{id:randomUUID(),at:new Date().toISOString(),actorId:actor.id,text:'Import groupé de '+result.length+' session(s), '+result.reduce((n,g)=>n+g.participants,0)+' inscription(s) · '+actor.name}].slice(-500);return next;
}
export function reviewTrainingImport(current,input,actor){
 const next=structuredClone(current),batch=processImportReview(next,input,actor,today(),official);
 validateDocument(next);next.audit=[...current.audit,{id:randomUUID(),at:new Date().toISOString(),actorId:actor.id,text:'Examen d’import · '+batch.name+' · '+input.action+' · '+actor.name}].slice(-500);return next;
}
export function registerHistoricalTraining(current,input,actor){
 const next=structuredClone(current),result=addHistoricalTraining(next,input,actor,today());
 validateDocument(next);
 next.audit=[...current.audit,{id:randomUUID(),at:new Date().toISOString(),actorId:actor.id,text:'Formation réalisée ajoutée a posteriori : '+result.courseId+' · '+result.employeeIds.length+' participant(s) · '+actor.name}].slice(-500);
 return next;
}
export function correctSessionDates(current,input,actor){
 const next=structuredClone(current),s=changeSessionDates(next,input,actor);
 try{validateDocument(next);}catch(error){if(error.status)error.message='Dates incompatibles avec le planning ou les évaluations existantes : '+error.message;throw error;}
 next.audit=[...current.audit,{id:randomUUID(),at:new Date().toISOString(),actorId:actor.id,text:'Dates de session corrigées : '+s.courseId+' · '+input.reason+' · '+actor.name}].slice(-500);
 return next;
}
export function deleteEmployeeBatch(current,ids,actor){
 if(actor.canDelete===false||!['admin','dch'].includes(actor.role))fail('La suppression des employés est réservée à l’administration et à la DCH.',403);
 if(!Array.isArray(ids)||!ids.length||ids.length>15000||ids.some(id=>typeof id!=='string'||!id||id.length>150)||new Set(ids).size!==ids.length)fail('Sélection d’employés invalide.');
 const known=new Set(current.employees.map(e=>e.id));if(ids.some(id=>!known.has(id)))fail('La sélection contient un employé absent. Rechargez les dossiers.',409);
 const next=structuredClone(current),summary=removeEmployeeBatch(next,ids);
 validateDocument(next);
 next.audit=[...current.audit,{id:randomUUID(),at:new Date().toISOString(),text:'Suppression de '+summary.employees.length+' employé(s), '+summary.records.length+' parcours et '+summary.pms.length+' bilans PMS · '+actor.name+' ('+actor.role+')',actorId:actor.id}].slice(-500);
 return next;
}
function authorize(op,current,next,actor){
 if(actor.canDelete===false&&op.before&&!op.after)fail('La suppression est désactivée pour votre compte.',403);
 const {collection,before:b,after:a}=op,privileged=['admin','dch','academie'].includes(actor.role);
 if(collection==='settings'&&!actor.academy)fail('Identité de l’organisme réservée aux super administrateurs.',403);
 if(['messages','notifications'].includes(collection)){
  if(!a)fail('La suppression du canal interne est interdite.',403);
  if(b){
   const allowed=collection==='messages'?canReadMessage(b,actor):canReadNotification(b,actor);
   if(!allowed)fail('Ce message ne vous est pas destiné.',403);
   const expected={...b,readBy:[...new Set([...(b.readBy||[]),actor.id])]};
   if(!equal(a,expected))fail('Vous pouvez uniquement marquer votre lecture.',403);
   return;
  }
  if(collection==='notifications')fail('Les notifications sont créées automatiquement.',403);
  if(!a.audience||a.audience.roles?.length+a.audience.emails?.length!==1)fail('Choisissez un destinataire.');
  if(a.audience.roles.length&&!['dch','academie','direction'].includes(a.audience.roles[0]))fail('Destinataire non autorisé.',403);
  if(a.audience.emails.length){
   const email=lower(a.audience.emails[0]);
   const scope=visibleDocument(current,actor).employees;
   if(!scope.some(e=>lower(e.email)===email||lower(e.managerEmail)===email)&&!(current.messages||[]).some(m=>lower(m.senderEmail)===email&&canReadMessage(m,actor)))fail('Ce destinataire ne fait pas partie de votre périmètre.',403);
   a.audience.emails=[email];
  }
  const clean={id:op.id,subject:String(a.subject||'').trim(),body:String(a.body||'').trim(),audience:structuredClone(a.audience),senderId:actor.id,senderEmail:actor.email,senderName:actor.name,senderRole:actor.role,createdAt:new Date().toISOString(),readBy:[actor.id]};
  Object.keys(a).forEach(k=>delete a[k]);Object.assign(a,clean);return;
 }
 if(collection==='pmsReviews'){
  const forbidden=message=>fail(message,403);
  if(!['admin','dch','manager'].includes(actor.role))forbidden('La saisie PMS est réservée aux managers concernés, à l’administration et à la DCH.');
  const employee=current.employees.find(e=>e.id===(a||b)?.employeeId);
  if(!employee||actor.role==='admin'&&!actor.academy&&!inScope(current,{...actor,role:'manager'},employee))forbidden('Ce salarié ne relève pas de votre périmètre PMS.');
  if(!a)forbidden('Un bilan PMS ne peut pas être supprimé.');
  if(actor.role==='manager'){
   if(!inScope(current,actor,employee)||!a.performanceCycle||b&&!b.performanceCycle)forbidden('Le manager peut uniquement renseigner les nouveaux cycles de son périmètre.');
   if(b&&b.status!=='Brouillon'||!['Brouillon','À valider'].includes(a.status))forbidden('Le manager peut modifier uniquement un brouillon ou le soumettre.');
   if(a.reviewNote!==(b?.reviewNote||'')||a.performanceCycle.position)forbidden('La revue collective est réservée à la DCH.');
   const allowed=['id','employeeId','periodStart','periodEnd','status','trainingWeight','metrics','comments','reviewNote','performanceCycle','history','updatedBy','updatedAt','actorId','validatedBy','validatedAt','snapshot'];
   if(Object.keys(a).some(k=>!allowed.includes(k)))forbidden('Champ PMS non autorisé.');
  }
  if(!b&&a.performanceCycle&&(a.performanceCycle.version!==3||!pmsGridChoices(employee).some(g=>g.id===a.performanceCycle.gridId)))forbidden('Référentiel incompatible avec le service.');
  if(b?.performanceCycle&&(!a.performanceCycle||a.performanceCycle.gridId!==b.performanceCycle.gridId||a.performanceCycle.version!==b.performanceCycle.version))forbidden('Le référentiel du bilan est immuable.');
  if(b&&!b.performanceCycle&&a.performanceCycle)forbidden('Les anciens bilans gardent leur méthodologie historique.');
  if(b&&a.employeeId!==b.employeeId)forbidden('Le salarié du bilan PMS est immuable.');
  if(!b&&a.status!=='Brouillon')forbidden('Créez d’abord un brouillon PMS.');
  if(b?.status==='Validé'){
   if(!['admin','dch'].includes(actor.role)||a.status!=='Brouillon')forbidden('Le bilan PMS validé est verrouillé. La DCH peut le rouvrir.');
   const clean={...b,status:'Brouillon',...(b.performanceCycle?{performanceCycle:{...b.performanceCycle,position:''}}:{})};for(const k of ['validatedBy','validatedAt','snapshot'])delete clean[k];
   Object.keys(a).forEach(k=>delete a[k]);Object.assign(a,clean);
  }
  if(a.status==='Validé'){
   if(!['admin','dch'].includes(actor.role)||b?.status!=='À valider')forbidden('La validation PMS est réservée à la DCH après soumission.');
   const expected={...b,status:'Validé',reviewNote:a.reviewNote,...(b.performanceCycle?{performanceCycle:{...b.performanceCycle,position:a.performanceCycle?.position}}:{})};
   if(!equal(a,expected))forbidden('Validez le bilan soumis sans modifier ses mesures. Rouvrez-le pour les corriger.');
   a.validatedBy=actor.name;a.validatedAt=new Date().toISOString();a.snapshot=pmsScore(a,current,true);
  }else{delete a.validatedBy;delete a.validatedAt;delete a.snapshot;}
  a.history=structuredClone(b?.history||[]);
  if(b){const previous=structuredClone(b);delete previous.history;a.history.push(previous);a.history=a.history.slice(-100);}
  a.updatedBy=actor.name;a.updatedAt=new Date().toISOString();a.actorId=actor.id;
  return;
 }
 if(['collaborateur','direction'].includes(actor.role))fail('Ce compte possède un accès en consultation uniquement.',403);
 if(collection==='sessions'&&!globalPlanning(actor))fail('Planification réservée à la DCH et aux super administrateurs.',403);
 if(collection==='records'&&!globalPlanning(actor)){
  const scope=assignedTraining(current,actor);
  if(b&&!scope.records.some(r=>r.id===b.id)||a?.sessionId!==b?.sessionId&&a?.sessionId)fail('Ce parcours ou cette session ne relève pas de votre périmètre.',403);
 }
 if(collection==='records'){
 const employee=next.employees.find(e=>e.id===(a||b)?.employeeId)||current.employees.find(e=>e.id===(a||b)?.employeeId);
 if(!privileged)fail('Ce salarié ne relève pas de votre périmètre.',403);
 if(!a)fail('Utilisez l’annulation du module dans le passeport individuel (Académie).',403);
 if(!equal(a.externalCertificate,b?.externalCertificate)||!equal(a.certificateHistory,b?.certificateHistory))fail('Utilisez l’ajout sécurisé pour modifier les certificats joints.',403);
 stampRequestDates(a,b,actor,today());
 if(!b){if(Object.values(a.attendance||{}).includes('Retiré'))fail('Utilisez la correction dédiée pour retirer un participant.');if(Object.keys(a.evaluations||{}).length)fail('Les évaluations doivent être saisies séparément après création du parcours.');a.evaluationHistory=[];a.proposer=actor.name;a.proposerId=actor.id;a.proposerRole=actor.role==='dch'?'DCH':actor.role==='academie'?'Académie':actor.role==='manager'?'Manager':'Administration';return}
 if(b.sessionId===a.sessionId){
  for(const [oid,old] of Object.entries(b.attendance||{})){
   if(old!==a.attendance?.[oid]&&(old==='Retiré'||a.attendance?.[oid]==='Retiré'||current.academyData?.signatures?.some(m=>!m.archivedAt&&m.recordId===b.id&&m.occurrenceId===oid)))fail('Utilisez la correction d’émargement réservée à l’Académie pour modifier cette présence.');
  }
 }
 if(a.proposerId!==b.proposerId)fail('L’auteur de la demande est immuable.',403);
 if((a.parentRecordId||null)!==(b.parentRecordId||null))fail('Le cycle précédent est immuable.');
 if(a.employeeId!==b.employeeId||a.courseId!==b.courseId)fail('Le salarié et le module d’un parcours existant sont immuables.');
 const changed=Object.keys({...b,...a}).filter(k=>!equal(b[k],a[k]));
 const allStages=new Set([...Object.keys(b.evaluations||{}),...Object.keys(a.evaluations||{})]);for(const stage of allStages){const old=b.evaluations[stage],value=a.evaluations[stage];if(equal(old,value))continue;const allowed=stage==='initial'?privileged:stage==='j0'?['admin','academie'].includes(actor.role):stage==='manager'?actor.role==='admin':['admin','dch'].includes(actor.role);if(!allowed)fail('Votre rôle ne peut pas renseigner l’avis '+stage+'.',403);if(!value)fail('Une appréciation enregistrée ne peut pas être supprimée.');if(stage==='initial'&&b.evaluations.j0||stage==='j0'&&b.evaluations.manager||stage==='manager'&&b.evaluations.dch)fail('Cette appréciation est verrouillée par l’étape suivante.');if([...allStages].filter(k=>!equal(b.evaluations[k],a.evaluations[k])).length>1)fail('Enregistrez une appréciation à la fois.');validateProtocol(stage,value,next.sessions.find(s=>s.id===a.sessionId),{required:true});value.author=actor.name;value.actorId=actor.id;value.actorEmail=actor.email;value.role=stage==='j0'?'Académie':stage==='manager'?'Évaluation de l’efficacité':stage==='dch'?'DCH':'Positionnement initial';value.updatedAt=new Date().toISOString();}
 // L’historique est recalculé côté serveur, jamais accepté depuis le client.
 a.evaluationHistory=structuredClone(b.evaluationHistory||[]);for(const stage of allStages)if(b.evaluations[stage]&&!equal(b.evaluations[stage],a.evaluations[stage]))a.evaluationHistory.push({stage,...b.evaluations[stage]});
 if(b.sessionId&&Object.keys(b.evaluations).length&&a.sessionId!==b.sessionId)fail('La session est verrouillée dès la première mesure.');
 if(b.evaluations.j0&&(!equal(b.attendance,a.attendance)||a.sessionId!==b.sessionId))fail('La présence et la session sont verrouillées après J0.');return;
 }
 if(collection==='employees'&&a){
  a.baselineGridHistory=structuredClone(b?.baselineGridHistory||[]);
  if(!equal(a.baselineGrid,b?.baselineGrid)){
   if(b?.baselineGrid)a.baselineGridHistory.push({grid:structuredClone(b.baselineGrid),author:b.baselineGridUpdatedBy||b.baselineAuthor||'',at:b.baselineGridUpdatedAt||'',replacedAt:new Date().toISOString()});
   a.baselineGridHistory=a.baselineGridHistory.slice(-100);a.baselineGridUpdatedBy=actor.name;a.baselineGridUpdatedAt=new Date().toISOString();
  }else{if(b?.baselineGridUpdatedBy)a.baselineGridUpdatedBy=b.baselineGridUpdatedBy;if(b?.baselineGridUpdatedAt)a.baselineGridUpdatedAt=b.baselineGridUpdatedAt;}
 }
 if(collection==='employees'&&!equal(a?.photo,b?.photo))fail('Utilisez la gestion sécurisée des photos du salarié.',403);
 if(collection==='employees'&&!a)fail('Utilisez la suppression groupée des dossiers employés.',403);
 if(!privileged)fail('Cette opération nécessite un rôle DCH ou Académie.',403);
 if(collection==='legacyArchive'&&actor.role!=='admin'&&actor.role!=='dch')fail('La reprise d’archives est réservée à la DCH.',403);
 if(collection==='sessions'&&b&&!a)fail('Utilisez la suppression sécurisée de session réservée à l’Académie.',403);
 if(collection==='sessions'&&b){
  if(a&&b.batchId&&b.batchId!==a.batchId)fail('Le rattachement de la planification est verrouillé.');
  // Un participant manuel ayant signé ne peut pas être effacé, déplacé ni déclaré absent par une édition de session.
  const marks=(current.academyData?.signatures||[]).filter(m=>m.sessionId===b.id&&m.manualParticipantId&&!m.archivedAt);
  for(const m of marks){
   const old=b.manualParticipants?.find(p=>p.id===m.manualParticipantId),person=a?.manualParticipants?.find(p=>p.id===m.manualParticipantId);
   if(!old||!person||['nom','prenom','service','matricule'].some(k=>old[k]!==person[k])||person.attendance[m.occurrenceId]!=='Présent'||!equal(a.occurrences.find(o=>o.id===m.occurrenceId),b.occurrences.find(o=>o.id===m.occurrenceId))||['trainer','courseId','provider','externalTraining'].some(k=>a[k]!==b[k])||a.status==='Annulée')fail('Un participant manuel a déjà signé : sa signature et les informations de la séance sont protégées.');
  }
 }
 if(collection==='sessions'&&b&&!equal(a?.dateCorrections,b.dateCorrections))fail('Utilisez la correction dédiée pour modifier les dates et leur historique.',403);
 if(collection==='sessions'&&b){const locked=current.records.some(r=>r.sessionId===b.id&&Object.keys(r.evaluations).length);if(locked&&(!a||!equal(a.occurrences,b.occurrences)||a.courseId!==b.courseId))fail('La session est verrouillée par des évaluations existantes.');if(b.status==='Réalisée'&&current.records.some(r=>r.sessionId===b.id&&r.evaluations.j0)&&a?.status!=='Réalisée')fail('La réalisation est verrouillée après J0.');}
 if(!a&&collection!=='settings'&&collection!=='legacyArchive'&&actor.role!=='admin')fail('Suppression réservée à l’administrateur.',403);
}
export function applyOperations(current,operations,actor,description){if(actor.role==='direction'||actor.role==='manager'&&(!Array.isArray(operations)||!operations.length||operations.some(op=>op?.collection!=='pmsReviews')))fail('Lecture seule.',403);if(!Array.isArray(operations)||!operations.length||operations.length>5000)fail('Liste de modifications invalide.');const next=structuredClone(current),keys=new Set();next.messages??=[];next.notifications??=[];next.pmsReviews??=[];
 for(const raw of operations){const op=structuredClone(raw);if(!['courses','skills','employees','sessions','records','settings','legacyArchive','messages','notifications','pmsReviews'].includes(op.collection))fail('Collection non autorisée.');const key=op.collection+':'+(op.id||'');if(keys.has(key))fail('Modification en double.');keys.add(key);if(['settings','legacyArchive'].includes(op.collection)){if(!equal(current[op.collection],op.before))fail('Les données ont changé. Rechargez avant de réessayer.',409);next[op.collection]=op.after}else{const i=next[op.collection].findIndex(x=>x.id===op.id),actual=i>=0?next[op.collection][i]:null;if(!equal(actual,op.before))fail('Le dossier a été modifié entre-temps.',409);if(op.after&&op.after.id!==op.id)fail('Identifiant incohérent.');if(op.after){if(i>=0)next[op.collection][i]=op.after;else next[op.collection].push(op.after)}else if(i>=0)next[op.collection].splice(i,1)}}
 for(const op of operations){const actual={...op,after:['settings','legacyArchive'].includes(op.collection)?next[op.collection]:next[op.collection].find(x=>x.id===op.id)||null};authorize(actual,current,next,actor)}
 createNotifications(current,next,operations,actor);
 validateDocument(next);next.audit=[...current.audit,{id:randomUUID(),at:new Date().toISOString(),text:description+' · '+actor.name+' ('+actor.role+')',actorId:actor.id}].slice(-500);return next;
}

