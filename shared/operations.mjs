import {SERVICE_OBSERVATION_GRIDS,recommendedObservationGrid,orderObservationGrids,MAX_OBSERVATION_CRITERIA,observationCriterionDetail,OBSERVATION_REFERENTIAL_VERSION} from './observation-grids.mjs';
export {SERVICE_OBSERVATION_GRIDS,recommendedObservationGrid,orderObservationGrids,MAX_OBSERVATION_CRITERIA,observationCriterionDetail,OBSERVATION_REFERENTIAL_VERSION};
import {actionReportDay,completedActionsSummary,completedActionsText} from './action-report.mjs';
// Registre opérationnel privé. Les identifiants et les traces d'écriture sont créés sur le serveur.
import {serviceLabelKey,employeeServiceChoices} from './employee-service.mjs';
import {lastProtocolDate,shiftProtocolDate} from './training-protocol.mjs';
import {sheets,trainingSummary,trainingReportParts,reportSelection,directPresent} from './academy.mjs';
export const CHANNELS=['Facebook','Instagram','Google Business','WhatsApp','IRL (en présentiel)','Autre canal'];
export const OBS_TYPES=['Ronde quotidienne','Grille métier','Diagnostic initial'];
export const THEMES=['Accueil et orientation','Communication et posture','Délais et rendez-vous','Coordination interservices','Identitovigilance','Hygiène et sécurité','Procédures et qualité','Facturation et assurance','Outils numériques','Infrastructure et équipement','Autre'];
export const SEVERITIES=['Faible','Modérée','Élevée','Critique'];
export const ANOMALY_STATUS=['Ouverte','En analyse','En traitement','Clôturée'];
export const ACTION_STATUS=['À faire','En cours','Réalisée','Vérifiée'];
export const FEEDBACK_STATUS=['À examiner','En traitement','Traité'];
export const SENTIMENTS=['Réclamation','Suggestion','Compliment','Question','Neutre'];
export const PLAN_STATUS=['À préparer','Planifiée','Réalisée','Reportée','Annulée'];
export const PLAN_MODULE_LIMIT=30;
// Les anciennes activités conservent leur rattachement unique sans migration.
export function planModules(plan){
 if(Array.isArray(plan?.modules))return plan.modules;
 return plan?.courseId||plan?.sessionId?[{courseId:plan.courseId||'',sessionId:plan.sessionId||'',manualTitle:''}]:[];
}
// L’émargement de l’activité est distinct des présences aux sessions du passeport.
// Une activité entièrement couverte par des feuilles de session complètes peut
// les utiliser, sans faire signer deux fois les mêmes personnes.
export function planAttendance(doc,plan,catalogue=[]){
 const participants=plan.attendanceParticipants||[],signed=participants.filter(p=>p.signature).length,absent=participants.filter(p=>p.absent).length,validated=participants.filter(directPresent).length,pending=participants.length-validated-absent;
 const modules=planModules(plan),ids=new Set(modules.map(m=>m.sessionId).filter(Boolean));
 const linked=ids.size?sheets(doc,catalogue).filter(s=>ids.has(s.sessionId)):[];
 const sessionComplete=!!modules.length&&modules.every(m=>m.sessionId)&&linked.length>0&&[...ids].every(id=>linked.some(s=>s.sessionId===id)&&linked.filter(s=>s.sessionId===id).every(s=>s.attendanceComplete));
 return {participants,signed,validated,absent,pending,linked,sessionComplete,complete:participants.length?!!validated&&!pending:sessionComplete};
}
export const FACT_TYPES=['Retard','Absence / départ du poste','Posture professionnelle','Tenue / présentation','Usage du téléphone','Accueil et communication','Respect des consignes','Non-conformité de procédure','Hygiène et sécurité','Coordination interservices','Bonne pratique remarquée','Autre fait'];
export const ANOMALY_OBJECTS=['Retard du personnel','Absence ou abandon de poste','Annulation ou retard de consultation','Attente excessive du patient','Défaut d’accueil ou d’orientation','Comportement ou posture inadaptée','Usage inapproprié du téléphone','Tenue professionnelle non conforme','Erreur de communication','Non-respect des consignes','Non-conformité de procédure','Défaut d’identitovigilance','Dossier ou bon d’assurance non conforme','Défaut de transmission interservices','Hygiène ou sécurité non conforme','Dysfonctionnement informatique','Équipement indisponible','Rupture de matériel ou consommables','Réclamation patient','Autre dysfonctionnement'];
export const ROUND_POINT_TYPES=[...FACT_TYPES,'Dysfonctionnement organisationnel','Contrôle / grille métier','Rappel de consigne','Correction immédiate','Microformation / accompagnement','Échange avec un responsable','Retour patient','Vérification de suivi','Autre action'];
export const ROUND_POINT_STATUS=['À suivre','Traité sur place','Sans suite nécessaire'];
export const isMultiRound=o=>o?.type==='Ronde quotidienne'&&Array.isArray(o.points);
export const completedObservation=o=>!isMultiRound(o)||o.roundStatus==='Clôturée';
export function observationServices(o){
 const labels=isMultiRound(o)?o.points.map(p=>p.service):[o.service],distinct=new Map();
 for(const label of labels){const key=serviceLabelKey(label);if(key&&!distinct.has(key))distinct.set(key,label);}
 return [...distinct.values()];
}
export const GRID_RESULTS=['Conforme','Partiel','Non conforme','Non observé'];
export const GRID_PRESETS=[
 {id:'preset-round',name:'Ronde quotidienne · tous services',job:'Tous métiers',criteria:['Accueil et disponibilité','Posture et respect des consignes','Organisation et propreté du poste','Communication et coordination','Respect des procédures','Sécurité et confidentialité']},
 {id:'preset-accueil',name:'Accueil et facturation',job:'Agent d’accueil / facturation',criteria:['Salutation, disponibilité et écoute','Identification et orientation du patient','Information fiable sur délais et parcours','Vérification des pièces et de l’assurance','Reformulation et clôture de l’échange','Confidentialité du dossier']},
 {id:'preset-soins',name:'Personnel soignant',job:'Infirmier / aide-soignant / sage-femme',criteria:['Transmissions et continuité de prise en charge','Identitovigilance selon procédure CDL','Hygiène et prévention des risques','Respect des protocoles du service','Communication avec le patient et l’équipe']},
 {id:'preset-med',name:'Personnel médical',job:'Médecin',criteria:['Ponctualité et continuité du service','Communication et information du patient','Traçabilité et conformité du dossier','Coordination avec les autres unités','Respect des procédures validées']},
 {id:'preset-tech',name:'Laboratoire et imagerie',job:'Personnel médico-technique',criteria:['Identification et traçabilité','Vérification des documents et procédures','Organisation et sécurité du poste','Communication des délais et résultats selon procédure','Coordination avec les services']},
 {id:'preset-secu',name:'Sécurité et moyens généraux',job:'Agent de sécurité / moyens généraux',criteria:['Posture professionnelle','Accueil et orientation','Respect du poste et des rondes','Vigilance et signalement des anomalies','Discrétion et usage du téléphone']},
 {id:'preset-rest',name:'Restauration',job:'Agent de restauration',criteria:['Hygiène et propreté','Accueil et hospitalité','Respect des consignes de service','Communication et traitement des réclamations']}
];
export const INTERVIEW_QUESTIONS=[
 {id:'difficulties',question:'Quelles difficultés avez-vous rencontrées cette semaine ?',focus:'Dysfonctionnements',theme:'Autre',links:['anomalies']},
 {id:'recurrence',question:'Quelles erreurs se répètent régulièrement ?',focus:'Récurrence',theme:'Procédures et qualité',links:['anomalies','plans']},
 {id:'procedures',question:'Quelles procédures sont mal maîtrisées ?',focus:'Besoins techniques',theme:'Procédures et qualité',links:['plans','anomalies']},
 {id:'behaviors',question:'Quels comportements doivent être améliorés ?',focus:'Besoins comportementaux',theme:'Communication et posture',links:['plans','anomalies']},
 {id:'complaints',question:'Quelles réclamations avez-vous reçues ?',focus:'Expérience patient',theme:'Autre',links:['feedback','anomalies']},
 {id:'skills',question:'Quelles compétences manquent à votre équipe ?',focus:'Besoins pédagogiques',theme:'Autre',links:['plans']},
 {id:'trainers',question:'Quels collaborateurs pourraient transmettre leur expertise ?',focus:'Formateurs internes',theme:'Autre',links:['trainers']},
 {id:'effectiveness',question:'Les formations précédentes ont-elles produit des résultats ?',focus:'Efficacité',theme:'Autre',links:['plans','anomalies']}
];
export const OPS_COLLECTIONS=['observations','interviews','grids','anomalies','actions','feedback','plans','trainers','followups','reports'];
export const opsData=doc=>doc.academyData?.operations||{};
const items=(doc,k)=>opsData(doc)[k]||[];
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const str=(v,label,max=500,required=true)=>{if(typeof v!=='string'&&v!=null)fail('Champ invalide : '+label);const s=String(v??'').trim();if((required&&!s)||s.length>max)fail('Champ invalide : '+label+' (maximum '+max+' caractères).');return s;};
const choice=(v,values,label)=>{if(!values.includes(v))fail('Valeur invalide : '+label);return v;};
export const validDay=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const day=(v,label,{optional=false,max='',min=''}={})=>{if(optional&&!v)return '';if(!validDay(v)||max&&v>max||min&&v<min)fail('Date invalide : '+label);return v;};
const ref=(list,id,label,optional=true)=>{if(optional&&!id)return '';if(typeof id!=='string'||!list.some(x=>x.id===id))fail('Référence introuvable : '+label);return id;};
const number=(v,min,max,label)=>{if(v===''||v==null||!Number.isInteger(Number(v))||Number(v)<min||Number(v)>max)fail('Valeur invalide : '+label);return Number(v);};
const service=v=>str(v,'service ou unité',150);
const text=(v,label,max=2500,required=true)=>str(v,label,max,required);
const normalized=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase().replace(/\s+/g,' ');
const searchKey=v=>normalized(v).replace(/[^a-z0-9]+/g,' ').trim();
const compact=v=>searchKey(v).replace(/ /g,'');
// Comparaison bornée à une faute de frappe; pas de sélection automatique.
function oneEdit(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 if(a===b)return true;
 if(a.length===b.length){let diff=0,first=-1;for(let i=0;i<a.length;i++)if(a[i]!==b[i]){if(first<0)first=i;diff++;if(diff>2)return false;}return diff===1||diff===2&&a[first]===b[first+1]&&a[first+1]===b[first];}
 const short=a.length<b.length?a:b,long=a.length<b.length?b:a;let i=0,j=0,d=0;while(i<short.length&&j<long.length){if(short[i]===long[j]){i++;j++;}else{if(++d>1)return false;j++;}}return true;
}
export function operationalEmployeeSearch(employees,query='',{service='',job='',limit=14}={}){
 const q=searchKey(query).slice(0,160),tokens=q.split(' ').filter(Boolean),qMat=compact(query);
 const scope=(employees||[]).filter(e=>e?.id&&(!service||service==='Tous services'||(service==='Non affecté'?!String(e.service||'').trim():serviceLabelKey(e.service)===serviceLabelKey(service)))&&(!job||job==='Tous métiers'||(job==='Métier non renseigné'?!String(e.poste||'').trim():normalized(e.poste)===normalized(job))));
 const results=[];
 for(const e of scope){
  const name=searchKey([e.prenom,e.nom].filter(Boolean).join(' ')),reverse=searchKey([e.nom,e.prenom].filter(Boolean).join(' ')),mat=compact(e.matricule),words=searchKey([e.prenom,e.nom,e.matricule,e.service,e.poste].filter(Boolean).join(' ')).split(' '),nameWords=name.split(' ');
  let score=0;if(q&&qMat===mat&&mat)score=1000;else if(q&&(q===name||q===reverse))score=900;else{
   for(const token of tokens){let best=0;
    if(nameWords.includes(token))best=80;
    else if(nameWords.some(w=>w.startsWith(token)))best=64;
    else if(words.includes(token))best=50;
    else if(words.some(w=>w.startsWith(token)))best=40;
    else if(words.some(w=>w.includes(token)))best=25;
    else if(token.length>=4&&nameWords.some(w=>oneEdit(w,token)))best=15;
    if(!best){score=-1;break;}score+=best;
   }
  }
  if(score>=0)results.push({employee:e,score});
 }
 return results.sort((a,b)=>b.score-a.score||String(a.employee.nom||'').localeCompare(String(b.employee.nom||''),'fr',{sensitivity:'base'})||String(a.employee.prenom||'').localeCompare(String(b.employee.prenom||''),'fr',{sensitivity:'base'})||String(a.employee.matricule||'').localeCompare(String(b.employee.matricule||''),'fr')).slice(0,Math.max(1,Math.min(100,Number(limit)||14))).map(x=>x.employee);
}
export function operationalJobs(employees,service=''){
 const jobs=new Map();
 for(const e of employees||[]){if(service&&service!=='Tous services'&&(service==='Non affecté'?String(e.service||'').trim():serviceLabelKey(e.service)!==serviceLabelKey(service)))continue;const job=String(e.poste||'').trim()||'Métier non renseigné',key=normalized(job);if(!jobs.has(key))jobs.set(key,job);}
 return [...jobs.values()].sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
}
// Responsables connus : services, managers rattachés et saisie libre. Ce choix ne modifie aucun droit.
export function operationalResponsibleChoices(doc,selectedService=''){
 const employees=doc.employees||[],grants=doc.academyData?.grants||[],key=serviceLabelKey(selectedService),services=new Map();
 for(const label of [...employeeServiceChoices({...doc,employees}),...grants.map(g=>g.service),...OPS_COLLECTIONS.flatMap(k=>items(doc,k).flatMap(x=>k==='observations'?observationServices(x):[x.service])),selectedService]){
  const k=serviceLabelKey(label);if(k&&!['tous services','non affecte'].includes(k)&&String(label).length<=150&&!services.has(k))services.set(k,String(label).trim());
 }
 const units=[...services].map(([k,label])=>({id:'service:'+k,label:'Service · '+label,owner:label,service:label})).sort((a,b)=>Number(b.id==='service:'+key)-Number(a.id==='service:'+key)||a.owner.localeCompare(b.owner,'fr'));
 const managers=new Map(),grant=grants.find(g=>g.key===key),unit=services.get(key)||selectedService;
 const add=(email,name)=>{
  const address=String(email||'').trim().toLowerCase(),person=address&&employees.find(e=>String(e.email||'').trim().toLowerCase()===address);
  const owner=String(person?[person.prenom,person.nom].filter(Boolean).join(' '):name||address).trim()||address;
  if(!owner||owner.length>150)return;
  const id='manager:'+(address||normalized(owner)),previous=managers.get(id);
  if(!previous||previous.owner===address)managers.set(id,{id,label:'Manager · '+owner+(address&&owner!==address?' ('+address+')':''),owner,service:unit});
 };
 if(key){
  for(const email of grant?.emails||[]){const e=employees.find(e=>String(e.managerEmail||'').trim().toLowerCase()===String(email).toLowerCase()&&serviceLabelKey(e.service)===key&&e.manager);add(email,e?.manager);}
  if(!grant||grant.includeIndividual)for(const e of employees.filter(e=>serviceLabelKey(e.service)===key)){
   const email=String(e.managerEmail||'').trim().toLowerCase();
   if(email&&((doc.academyData?.managedEmails||[]).includes(email)||grants.some(g=>g.emails.includes(email))))continue;
   add(email,e.manager);
  }
 }
 return [...managers.values()].sort((a,b)=>a.owner.localeCompare(b.owner,'fr')).concat(units);
}
function anomalyOwner(doc,v,prior){
 const ownerChoice=v.ownerChoice;
 if(ownerChoice===undefined){
  const owner=str(v.owner===undefined?prior?.owner:v.owner,'responsable',150,false);
  return {owner,ownerChoice:owner?(owner===prior?.owner&&prior.ownerChoice?prior.ownerChoice:'__manual__'):'',ownerService:owner&&owner===prior?.owner?prior.ownerService||'':''};
 }
 if(ownerChoice==='__manual__')return {owner:str(v.owner,'responsable',150),ownerChoice,ownerService:''};
 if(ownerChoice==='')return {owner:'',ownerChoice:'',ownerService:''};
 const selected=operationalResponsibleChoices(doc,v.service).find(x=>x.id===ownerChoice);
 if(!selected)fail('Responsable introuvable. Sélectionnez un service, un manager ou la saisie manuelle.');
 return {owner:selected.owner,ownerChoice,ownerService:selected.service};
}
// Les critères d’une grille ne sont individuels que si un salarié a été
// explicitement désigné comme sujet. Les participants à une ronde ne sont
// jamais automatiquement les personnes évaluées.
export function employeeOperationalHistory(doc,employeeId){
 if(!employeeId)return [];
 const rows=[];
 for(const o of items(doc,'observations').filter(completedObservation)){
  if(!isMultiRound(o)&&o.employeeId===employeeId)rows.push({collection:'observations',id:o.id,date:o.date,title:o.title||o.type,details:o.notes||'',service:o.service,time:'',status:'Observation individuelle',checks:o.checks||[],individual:true});
  for(const f of o.facts||[])if(f.employeeId===employeeId)rows.push({collection:'observations',id:o.id,date:o.date,title:f.kind,details:f.details,service:o.service,time:f.time||'',status:'Fait observé'});
  for(const p of o.points||[]){
   const individual=p.gridEmployeeId===employeeId;
   if(individual||p.employeeIds?.includes(employeeId))rows.push({collection:'observations',id:o.id,pointId:p.id,date:o.date,title:p.kind||'Point de ronde',details:[p.details,p.action?'Suite : '+p.action:''].filter(Boolean).join(' · '),service:p.service,time:p.time||'',status:p.status,...(individual?{individual:true,checks:p.checks||[]}:{})});
  }
 }
 for(const a of items(doc,'anomalies'))if(a.employeeId===employeeId)rows.push({collection:'anomalies',id:a.id,date:a.date,title:a.title,details:a.description,service:a.service,status:a.status});
 for(const r of items(doc,'feedback'))if(r.employeeId===employeeId)rows.push({collection:'feedback',id:r.id,date:r.date,title:r.theme+' · '+r.sentiment,details:r.summary,service:r.service,status:r.status});
 return rows.sort((a,b)=>b.date.localeCompare(a.date)||String(b.time||'').localeCompare(String(a.time||'')));
}
export function employeeObservationSummary(doc,employeeId){
 const grids=employeeOperationalHistory(doc,employeeId).filter(r=>r.individual&&r.checks?.length);
 const checks=grids.flatMap(r=>r.checks),count=result=>checks.filter(c=>c.result===result).length;
 return {grids:grids.length,conform:count('Conforme'),partial:count('Partiel'),nonconform:count('Non conforme'),unobserved:count('Non observé'),observed:count('Conforme')+count('Partiel')+count('Non conforme')};
}
const unique=(arr)=>new Set(arr).size===arr.length;
export const gridList=doc=>[...SERVICE_OBSERVATION_GRIDS,...GRID_PRESETS.map(g=>({...g,legacy:true})),...items(doc,'grids')];
function observationSubject(doc,scopeValue,idValue,previousScope,previousId,{required=true}={}){
 const employeeId=ref(doc.employees||[],idValue===undefined?previousId:idValue,'salarié observé');
 const scope=choice(scopeValue===undefined?(idValue===undefined&&previousScope?previousScope:employeeId?'individual':'collective'):scopeValue,['individual','collective'],'périmètre de l’observation');
 if(scope==='collective'&&employeeId)fail('Une grille collective ne doit pas être attribuée à un salarié.');
 if(scope==='individual'&&!employeeId&&required)fail('Sélectionnez le salarié observé dans la grille individuelle.');
 return {scope,employeeId};
}
function validateServiceChecks(gridId,checks,prior){
 const g=SERVICE_OBSERVATION_GRIDS.find(row=>row.id===gridId);
 if(!g)return;
 // A saved observation is a snapshot. Keep its exact labels on later edits.
 const labels=prior?.gridId===gridId&&prior.checks?.length?prior.checks.map(c=>c.label):g.criteria;
 if(checks.length!==labels.length||checks.some((c,i)=>c.label!==labels[i]))fail('Les critères doivent correspondre à la grille sélectionnée.');
}
export const finalAction=a=>a.status==='Vérifiée';
export const overdue=(a,today)=>!finalAction(a)&&a.due<today;
export function trainingFollowups(doc,today){
 const sessions=new Map((doc.sessions||[]).map(s=>[s.id,s])),employees=new Map((doc.employees||[]).map(e=>[e.id,e])),saved=new Map(items(doc,'followups').map(f=>[f.recordId,f]));
 return (doc.records||[]).flatMap(r=>{
  const s=sessions.get(r.sessionId),e=employees.get(r.employeeId),end=lastProtocolDate(s);
  if(!e||!end||r.decision!=='Validée'||s?.status!=='Réalisée'||!s.occurrences.every(o=>r.attendance?.[o.id]==='Présent'))return [];
  const due=shiftProtocolDate(end,7),followup=saved.get(r.id);
  return [{recordId:r.id,employeeId:e.id,name:[e.prenom,e.nom].filter(Boolean).join(' '),service:e.service||'Non affecté',courseId:r.courseId,end,due,followup,status:followup?'Renseigné':due<today?'En retard':due===today?'À faire aujourd’hui':'À venir'}];
 }).sort((a,b)=>a.due.localeCompare(b.due)||a.name.localeCompare(b.name,'fr'));
}
export function weekBounds(dayValue){
 if(!validDay(dayValue))fail('Semaine invalide.');
 const d=new Date(dayValue+'T12:00:00Z'),start=shiftProtocolDate(dayValue,-((d.getUTCDay()+6)%7));return {start,end:shiftProtocolDate(start,6)};
}
// Une semaine est couverte service par service, sans compter deux fois deux responsables rencontrés.
export function interviewCoverage(doc,selectedDay){
 const {start,end}=weekBounds(selectedDay),within=x=>x.date>=start&&x.date<=end,groups=new Map();
 const group=label=>{
  const key=serviceLabelKey(label);
  if(!key||['tous services','non affecte','service a renseigner'].includes(key))return null;
  if(!groups.has(key))groups.set(key,{key,service:label,observations:0,interviews:[],complete:0});
  return groups.get(key);
 };
 for(const o of items(doc,'observations').filter(within).filter(completedObservation))for(const label of observationServices(o)){const g=group(label);if(g)g.observations++;}
 for(const x of items(doc,'interviews').filter(within)){const g=group(x.service);if(g){g.interviews.push(x);if(x.status==='Renseigné')g.complete++;}}
 const services=[...groups.values()].map(g=>({...g,status:g.complete?'Renseigné':g.interviews.length?'À compléter':'À rencontrer'})).sort((a,b)=>Number(a.status==='Renseigné')-Number(b.status==='Renseigné')||a.service.localeCompare(b.service,'fr'));
 return {start,end,services,observed:services.filter(g=>g.observations>0).length,covered:services.filter(g=>g.observations>0&&g.complete>0).length,pending:services.filter(g=>g.observations>0&&!g.complete).length,completed:services.reduce((n,g)=>n+g.complete,0)};
}
function interviewLink(doc,v,prior){
 const id=v.interviewId===undefined?prior?.interviewId:v.interviewId;
 if(!id)return {};
 return {interviewId:ref(items(doc,'interviews'),id,'entretien',false),interviewQuestion:choice(v.interviewQuestion===undefined?prior?.interviewQuestion:v.interviewQuestion,INTERVIEW_QUESTIONS.map(q=>q.id),'question de l’entretien')};
}
const counts=(list,key)=>{const out=new Map();for(const item of list){const v=item[key]||'Non renseigné';out.set(v,(out.get(v)||0)+1);}return [...out].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'fr')).map(([label,count])=>({label,count}));};
export function operationalSummary(doc,today,selectedDay=today,catalogue=[]){
 const {start,end}=weekBounds(selectedDay),within=d=>d>=start&&d<=end,weekObs=items(doc,'observations').filter(x=>within(x.date)),obs=weekObs.filter(completedObservation),anomalies=items(doc,'anomalies'),newAnomalies=anomalies.filter(x=>within(x.date)),open=anomalies.filter(a=>a.status!=='Clôturée'),actions=items(doc,'actions'),late=actions.filter(a=>overdue(a,today)),feedback=items(doc,'feedback').filter(x=>within(x.date)),plans=items(doc,'plans').filter(x=>within(x.date)),follows=trainingFollowups(doc,today),weekFollowups=follows.filter(r=>within(r.due));
 const {internal,external,...training}=trainingSummary(doc,catalogue,selectedDay);
 const coverage=interviewCoverage(doc,selectedDay),activityAttendees=plans.filter(p=>p.status!=='Annulée').flatMap(p=>p.attendanceParticipants||[]);
 const roundPoints=obs.flatMap(o=>o.points||[]),checked=obs.flatMap(o=>[...(o.checks||[]),...(o.points||[]).flatMap(p=>p.checks||[])]).filter(c=>c.result!=='Non observé'),conform=checked.filter(c=>c.result==='Conforme').length;
 return {start,end,roundsInProgress:weekObs.filter(o=>!completedObservation(o)).length,roundPoints:roundPoints.length,roundActionsOnSite:roundPoints.filter(p=>p.status==='Traité sur place').length,roundPointsToFollow:roundPoints.filter(p=>p.status==='À suivre').length,interviews:coverage.completed,interviewServicesObserved:coverage.observed,interviewServicesCovered:coverage.covered,interviewServicesPending:coverage.pending,trainingSessions:training.sessions,trainees:training.people,trainingMinutes:training.minutes,training,observations:obs.length,rounds:obs.filter(o=>o.type==='Ronde quotidienne').length,diagnostics:obs.filter(o=>o.type==='Diagnostic initial').length,checked:checked.length,conform,anomalies:newAnomalies.length,open:open.length,critical:open.filter(a=>a.severity==='Critique'||a.severity==='Élevée').length,actions:actions.length,completedActions:completedActionsSummary(doc,start,end),openActions:actions.filter(a=>!finalAction(a)).length,late:late.length,verified:actions.filter(a=>a.status==='Vérifiée'&&within(a.verifiedDate)).length,feedback:feedback.length,complaints:feedback.filter(x=>x.sentiment==='Réclamation').length,feedbackPending:items(doc,'feedback').filter(x=>x.status!=='Traité').length,plans:plans.filter(x=>x.status!=='Annulée').length,micro:plans.filter(x=>x.type==='Microformation'&&x.status!=='Annulée').length,planDone:plans.filter(x=>x.status==='Réalisée').length,activitySignatures:activityAttendees.filter(p=>p.signature).length,activityAttendancePending:activityAttendees.filter(p=>!directPresent(p)&&!p.absent).length,planMinutes:plans.filter(x=>x.status!=='Annulée').reduce((n,p)=>n+p.minutes,0),j7Due:weekFollowups.length,j7Done:weekFollowups.filter(x=>x.followup).length,j7Late:follows.filter(x=>x.status==='En retard'||x.status==='À faire aujourd’hui').length,byService:counts(newAnomalies,'service'),byTheme:counts(newAnomalies,'theme'),bySeverity:counts(newAnomalies,'severity'),byChannel:counts(feedback,'channel'),bySentiment:counts(feedback,'sentiment')};
}
// Une ligne par critère réellement enregistré ; jamais de patient ni de résultat clinique.
export function observationCriterionRows(doc,start='',end=''){
 return items(doc,'observations').filter(completedObservation).filter(o=>(!start||o.date>=start)&&(!end||o.date<=end)).flatMap(o=>{
  const points=isMultiRound(o)?o.points:[o];
  return points.flatMap(p=>(p.checks||[]).map(c=>{
   const meta=observationCriterionDetail(p.gridId,c.label);
   return {observationId:o.id,pointId:isMultiRound(o)?p.id:'',employeeId:isMultiRound(o)?p.gridEmployeeId||'':o.employeeId||'',date:o.date,service:p.service||o.service||'Non renseigné',job:p.job||'',gridId:p.gridId||'',label:c.label,result:c.result,comment:c.comment||'',group:meta?.group||'Historique / grille personnalisée',critical:!!meta?.critical};
  }));
 });
}
export function observationTrainingNeeds(doc,start='',end='',employeeId=''){
 const rows=observationCriterionRows(doc,start,end).filter(r=>!employeeId||r.employeeId===employeeId),groups=new Map();
 for(const row of rows){
  const key=JSON.stringify([serviceLabelKey(row.service),row.label]);
  if(!groups.has(key))groups.set(key,{key,service:row.service,label:row.label,group:row.group,critical:row.critical,conform:0,partial:0,nonconform:0,unobserved:0,observed:0,gaps:0,sourceIds:new Set(),employeeIds:new Set(),collectiveGaps:0,latest:null});
  const g=groups.get(key);g.critical||=row.critical;
  if(row.result==='Non observé'){g.unobserved++;continue;}
  if(row.result==='Conforme'){g.conform++;g.observed++;continue;}
  if(!['Partiel','Non conforme'].includes(row.result))continue;
  if(row.result==='Partiel')g.partial++;else g.nonconform++;
  g.observed++;g.gaps++;g.sourceIds.add(row.observationId);if(row.employeeId)g.employeeIds.add(row.employeeId);else g.collectiveGaps++;
  if(!g.latest||row.date>=g.latest.date)g.latest=row;
 }
 return [...groups.values()].filter(g=>g.gaps).map(({sourceIds,employeeIds,...g})=>({...g,employeeIds:[...employeeIds],observations:sourceIds.size,priority:g.critical?'Vigilance prioritaire':sourceIds.size>=2?'Récurrent':'À analyser'})).sort((a,b)=>Number(b.critical)-Number(a.critical)||b.observations-a.observations||b.nonconform-a.nonconform||b.gaps-a.gaps||a.service.localeCompare(b.service,'fr')||a.label.localeCompare(b.label,'fr'));
}
const feedbackChannel=v=>['irl','in real life','en presentiel','presentiel','irl (in real life)','irl (en presentiel)'].includes(normalized(v))?'IRL (en présentiel)':v;
export function feedbackKey(v){return [v.date,normalized(feedbackChannel(v.channel)),serviceLabelKey(v.service),normalized(v.theme),normalized(v.summary),normalized(v.reference)].join('|');}
export function normalizeFeedback(v,today){
 return {date:day(v.date,'date du retour',{max:today}),channel:choice(feedbackChannel(v.channel),CHANNELS,'canal'),service:service(v.service),theme:choice(v.theme,THEMES,'thème'),sentiment:choice(v.sentiment,SENTIMENTS,'nature'),summary:text(v.summary,'synthèse anonymisée',2000),reference:text(v.reference,'référence non nominative',300,false),severity:choice(v.severity||'Modérée',SEVERITIES,'priorité'),status:choice(v.status||'À examiner',FEEDBACK_STATUS,'statut')};
}
// Une identité saisie librement reste dans le retour privé ; elle ne crée aucun salarié.
function feedbackPerson(doc,v,prior){
 const employeeId=ref(doc.employees||[],v.employeeId===undefined?prior?.employeeId:v.employeeId,'salarié concerné');
 const manualPersonName=str(v.manualPersonName===undefined?prior?.manualPersonName:v.manualPersonName,'nom et prénom de l’intervenant',150,false);
 const manualPersonRole=str(v.manualPersonRole===undefined?prior?.manualPersonRole:v.manualPersonRole,'fonction / métier',150,false);
 const manualPersonOrganization=str(v.manualPersonOrganization===undefined?prior?.manualPersonOrganization:v.manualPersonOrganization,'société / organisme',150,false);
 const manual=!!(manualPersonName||manualPersonRole||manualPersonOrganization);
 const mode=v.personMode===undefined?(manual?'manual':'employee'):choice(v.personMode,['employee','manual'],'mode d’identification');
 if((mode==='manual'&&employeeId)||(mode==='employee'&&manual))fail('Choisissez une seule identité : salarié enregistré ou intervenant saisi manuellement.');
 if(mode==='manual'&&!manualPersonName)fail('Champ invalide : nom et prénom de l’intervenant.');
 return {employeeId,manualPersonName,manualPersonRole,manualPersonOrganization};
}
// Prévisualisation et contrôle répétés sur le serveur. Pas de stockage du fichier brut.
export function analyzeFeedback(rows,existing,today){
 if(!Array.isArray(rows)||rows.length>500)fail('Maximum 500 retours par fichier.');
 const seen=new Set(existing.map(feedbackKey));return rows.map((row,index)=>{try{const value=normalizeFeedback(row,today),key=feedbackKey(value);if(seen.has(key))return {line:index+2,status:'Doublon',value};seen.add(key);return {line:index+2,status:'Prêt',value};}catch(e){return {line:index+2,status:'À corriger',error:e.message};}});
}
function roundTime(v,label){
 const value=str(v,label,5,false);if(value&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(value))fail('Heure invalide : '+label);return value;
}
function normalizeRound(doc,v,today,prior){
 const status=choice(v.roundStatus,['En cours','Clôturée'],'état de la ronde'),date=day(v.date,'date de la ronde',{max:today}),start=roundTime(v.start,'début'),end=roundTime(v.end,'fin');
 if(prior&&!isMultiRound(prior))fail('Les anciennes observations conservent leur format.');
 if(prior?.roundStatus==='Clôturée'&&status!=='Clôturée')fail('Une ronde clôturée ne peut pas redevenir un brouillon.');
 if(start&&end&&end<start)fail('L’heure de fin doit être postérieure au début.');
 if(!Array.isArray(v.points)||v.points.length>60)fail('Maximum 60 points par ronde.');
 const points=v.points.map(p=>{
  if(!p||typeof p!=='object')fail('Point de ronde invalide.');
  const id=str(p.id,'identifiant de point',100);if(!/^[a-zA-Z0-9_-]+$/.test(id))fail('Identifiant de point invalide.');
  const unit=str(p.service,'service du point',150,status==='Clôturée'),key=serviceLabelKey(unit);
  if(unit&&['tous services','service a renseigner'].includes(key)&&status==='Clôturée')fail('Précisez le service de chaque point de ronde.');
  const kind=p.kind?choice(p.kind,ROUND_POINT_TYPES,'nature du point'):'',details=text(p.details,'constat',1500,false),action=text(p.action,'action ou décision',1500,false);
  const ids=Array.isArray(p.employeeIds)?p.employeeIds:[];if(ids.length>20||!unique(ids))fail('Maximum 20 salariés distincts par point.');
  const employeeIds=ids.map(e=>ref(doc.employees||[],e,'salarié concerné',false));
  const time=roundTime(p.time,'heure du point'),gridId=str(p.gridId,'grille',150,false);
  const previous=prior?.points?.find(q=>q.id===id);
  if(gridId&&!gridList(doc).some(g=>g.id===gridId)&&previous?.gridId!==gridId)fail('Grille de contrôle introuvable.');
  const checks=Array.isArray(p.checks)?p.checks.map(c=>({label:str(c.label,'critère',180),result:choice(c.result,GRID_RESULTS,'résultat'),comment:text(c.comment,'commentaire',250,false)})):[];
  if(checks.length>MAX_OBSERVATION_CRITERIA||!unique(checks.map(c=>normalized(c.label)))||checks.length&&!gridId)fail('Grille de contrôle invalide.');
  validateServiceChecks(gridId,checks,previous);
  const observed=checks.some(c=>c.result!=='Non observé');
  const subject=gridId?observationSubject(doc,p.gridScope,p.gridEmployeeId,previous?.gridScope,previous?.gridEmployeeId,{required:status==='Clôturée'&&(observed||!!p.gridEmployeeId)}):{scope:'',employeeId:''};
  if(!gridId&&p.gridEmployeeId)fail('Sélectionnez une grille pour attribuer son résultat à un salarié.');
  if(status==='Clôturée'&&(!kind||!details&&!action&&!observed))fail('Pour clôturer, précisez le service, la nature et un constat, une action ou un critère observé pour chaque point.');
  return {id,service:unit,job:str(p.job,'métier',120,false),kind,time,details,action,status:choice(p.status||'À suivre',ROUND_POINT_STATUS,'suivi du point'),employeeIds,gridEmployeeId:subject.employeeId,gridScope:subject.scope,otherActors:str(p.otherActors,'autres intervenants',300,false),owner:str(p.owner,'responsable du suivi',150,false),due:day(p.due,'échéance',{optional:true}),gridId,checks};
 });
 if(!unique(points.map(p=>p.id)))fail('Deux points de ronde ont le même identifiant.');
 if(status==='Clôturée'&&!points.length)fail('Ajoutez au moins un point avant de clôturer la ronde.');
 const linked=items(doc,'anomalies').filter(a=>a.sourceKind==='observations'&&a.sourceId===prior?.id&&a.sourcePointId);
 if(linked.some(a=>!points.some(p=>p.id===a.sourcePointId)))fail('Un point lié à une anomalie ne peut pas être retiré.');
 const services=observationServices({type:'Ronde quotidienne',points}),unit=services.length===1?services[0]:services.length?'Tous services':'';
 return {date,type:'Ronde quotidienne',title:str(v.title,'objet de la ronde',180),service:unit,job:'',notes:text(v.notes,'synthèse de fin de ronde',2500,false),gridId:'',checks:[],facts:[],recordId:'',roundStatus:status,start,end,points};
}
function clean(doc,k,v,today,prior){
 const ops=opsData(doc);
 if(k==='feedback')return {...normalizeFeedback(v,today),...interviewLink(doc,v,prior),...feedbackPerson(doc,v,prior)};
 if(k==='interviews'){
  const unit=service(v.service);
  if(['tous services','non affecte','service a renseigner'].includes(serviceLabelKey(unit)))fail('Choisissez un service ou une unité précise.');
  if(!v.answers||typeof v.answers!=='object'||Array.isArray(v.answers))fail('Réponses de l’entretien invalides.');
  const answers=Object.fromEntries(INTERVIEW_QUESTIONS.map(q=>[q.id,text(v.answers[q.id],q.focus,1500,false)]));
  const answered=Object.values(answers).filter(Boolean).length;
  return {date:day(v.date,'date de l’entretien',{max:today}),service:unit,title:'Entretien · '+unit,responsible:str(v.responsible,'responsable(s) rencontré(s)',300),minutes:v.minutes===''||v.minutes==null?null:number(v.minutes,1,480,'durée'),answers,status:answered===INTERVIEW_QUESTIONS.length?'Renseigné':'À compléter',decisions:text(v.decisions,'suites convenues',2000,false)};
 }
 if(k==='grids'){
  const criteria=Array.isArray(v.criteria)?v.criteria.map(c=>str(c,'critère',180)):[];
  if(!criteria.length||criteria.length>MAX_OBSERVATION_CRITERIA||!unique(criteria.map(normalized)))fail('Prévoyez 1 à '+MAX_OBSERVATION_CRITERIA+' critères distincts.');
  return {name:str(v.name,'nom de la grille',120),job:str(v.job,'métier',120),criteria};
 }
 if(k==='observations'){
  if(Array.isArray(v.points)||isMultiRound(prior))return normalizeRound(doc,v,today,prior);
  const checks=Array.isArray(v.checks)?v.checks.map(c=>({label:str(c.label,'critère',180),result:choice(c.result,GRID_RESULTS,'résultat'),comment:text(c.comment,'commentaire',250,false)})):[];
  if(checks.length>MAX_OBSERVATION_CRITERIA||!unique(checks.map(c=>normalized(c.label))))fail('Grille de contrôle invalide.');
  const facts=Array.isArray(v.facts)?v.facts.map(f=>{if(!f||typeof f!=='object')fail('Fait individuel invalide.');const time=str(f.time,'heure',5,false);if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail('Heure du fait invalide.');return {employeeId:ref(doc.employees||[],f.employeeId,'salarié concerné',false),kind:choice(f.kind,FACT_TYPES,'nature du fait'),time,details:text(f.details,'fait individuel observé',1200)};}):v.facts===undefined?(prior?.facts||[]):null;
  if(!facts||facts.length>30)fail('Maximum 30 faits individuels par observation.');
  if(!checks.length&&!facts.length&&!String(v.notes||'').trim())fail('Renseignez au moins un constat, une grille ou un fait individuel.');
  const gridId=str(v.gridId,'grille',150,false);
  if(gridId&&!gridList(doc).some(g=>g.id===gridId)&&prior?.gridId!==gridId)fail('Grille introuvable.');
  validateServiceChecks(gridId,checks,prior);
  const subject=observationSubject(doc,v.observationScope,v.employeeId,prior?.observationScope,prior?.employeeId);
  const recordId=ref(doc.records||[],v.recordId,'formation liée');
  if(subject.employeeId&&recordId&&(doc.records||[]).find(r=>r.id===recordId)?.employeeId!==subject.employeeId)fail('La formation individuelle liée doit appartenir au salarié observé.');
  return {employeeId:subject.employeeId,observationScope:subject.scope,date:day(v.date,'observation',{max:today}),type:choice(v.type,OBS_TYPES,'type'),service:service(v.service),job:str(v.job,'métier',120,false),title:str(v.title,'objet',180),notes:text(v.notes,'constat factuel',2500,false),gridId,checks,facts,recordId};
 }
 if(k==='anomalies'){
  const sourceKind=choice(v.sourceKind||'direct',['direct','observations','feedback','interviews'],'origine'),sourceId=sourceKind==='direct'?'':ref(items(doc,sourceKind),v.sourceId,'origine',false);
  const sourcePointId=sourceKind==='observations'&&v.sourcePointId?ref(items(doc,'observations').find(o=>o.id===sourceId)?.points||[],v.sourcePointId,'point de ronde',false):'';
  const status=choice(v.status||'Ouverte',ANOMALY_STATUS,'statut'),cause=text(v.cause,'cause',2000,false),closure=text(v.closure,'preuve de clôture',1500,false);
  if(status==='Clôturée'){
   const actions=items(doc,'actions').filter(a=>a.anomalyId===prior?.id);
   if(!prior||!cause||!closure||!actions.length||actions.some(a=>!finalAction(a)))fail('La clôture exige une cause, une preuve et toutes les actions vérifiées.');
  }
  return {date:day(v.date,'anomalie',{max:today}),service:service(v.service),theme:choice(v.theme,THEMES,'thème'),title:str(v.title,'anomalie',180),description:text(v.description,'constat',2500),severity:choice(v.severity,SEVERITIES,'gravité'),...anomalyOwner(doc,v,prior),employeeId:ref(doc.employees||[],v.employeeId===undefined?prior?.employeeId:v.employeeId,'salarié concerné'),sourceKind,sourceId,sourcePointId,...(sourceKind==='interviews'?{sourceQuestion:choice(v.sourceQuestion===undefined?prior?.sourceQuestion:v.sourceQuestion,INTERVIEW_QUESTIONS.map(q=>q.id),'question de l’entretien')}:{sourceQuestion:''}),status,causeMethod:choice(v.causeMethod||'À analyser',['À analyser','5 pourquoi','Ishikawa','Analyse factuelle','Autre'],'méthode'),cause,closure,closedDate:status==='Clôturée'?(prior?.closedDate||today):''};
 }
 if(k==='actions'){
  const anomalyId=ref(items(doc,'anomalies'),v.anomalyId,'anomalie',false),parent=items(doc,'anomalies').find(x=>x.id===anomalyId);
  if(parent.status==='Clôturée'&&(prior?.anomalyId!==anomalyId||v.status!=='Vérifiée'))fail('Rouvrez l’anomalie avant de modifier son traitement.');
  if(prior&&prior.anomalyId!==anomalyId&&items(doc,'anomalies').find(a=>a.id===prior.anomalyId)?.status==='Clôturée')fail('Rouvrez l’anomalie avant de déplacer son action.');
  const status=choice(v.status||'À faire',ACTION_STATUS,'statut'),evidence=text(v.evidence,'preuve de réalisation / efficacité',2000,false);
  if(['Réalisée','Vérifiée'].includes(status)&&!evidence)fail('Renseignez une preuve avant de passer à ce statut.');
  const completed=['Réalisée','Vérifiée'].includes(status),wasCompleted=['Réalisée','Vérifiée'].includes(prior?.status);
  // Une nouvelle action réalisée peut être saisie rétroactivement. Une correction ultérieure conserve sa date.
  const completionDate=completed?day(v.completedDate||prior?.completedDate||(wasCompleted?'':today),'date de réalisation',{optional:true,max:today}):'';
  const legacyDate=completed&&wasCompleted&&!completionDate?(prior?.completionReferenceDate||actionReportDay(prior).date):'';
  if(status==='Vérifiée'&&completionDate&&prior?.verifiedDate&&completionDate>prior.verifiedDate)fail('La réalisation ne peut pas être postérieure à la vérification.');
  return {anomalyId,service:parent.service,title:str(v.title,'action',180),type:choice(v.type,['Formation','Procédure / organisation','Communication','Équipement / outil','Audit / contrôle','Autre'],'type'),owner:str(v.owner,'responsable',150),due:day(v.due,'échéance'),status,evidence,completedDate:completionDate,completionReferenceDate:legacyDate,verifiedDate:status==='Vérifiée'?(prior?.verifiedDate||today):''};
 }
 if(k==='plans'){
  const status=choice(v.status,PLAN_STATUS,'statut'),catalogue=[...(doc.courses||[]),...(v.availableCourses||[])],sessions=doc.sessions||[];
  if(v.modules===undefined&&prior?.modules&&(v.courseId!==undefined&&v.courseId!==prior.courseId||v.sessionId!==undefined&&v.sessionId!==prior.sessionId))fail('Actualisez l’application avant de modifier les modules de cette activité.',409);
  const raw=v.modules!==undefined?v.modules:prior?.modules??planModules(v);
  if(!Array.isArray(raw)||raw.length>PLAN_MODULE_LIMIT)fail('Maximum '+PLAN_MODULE_LIMIT+' modules par activité.');
  const keys=new Set(),modules=raw.map(m=>{
   if(!m||typeof m!=='object')fail('Module invalide.');
   const sessionId=ref(sessions,m.sessionId,'session'),linked=sessions.find(s=>s.id===sessionId),courseId=ref(catalogue,m.courseId||linked?.courseId,'module'),manualTitle=str(m.manualTitle,'intitulé du module libre',180,false);
   if(!courseId&&!manualTitle)fail('Sélectionnez ou saisissez un module.');
   if(courseId&&manualTitle)fail('Choisissez un module du catalogue ou un intitulé libre.');
   if(linked&&linked.courseId!==courseId)fail('Le module et la session associée doivent correspondre.');
   const key=courseId?'course:'+courseId:'manual:'+normalized(manualTitle);
   if(keys.has(key))fail('Ce module est déjà ajouté à cette activité.');keys.add(key);
   if(status==='Réalisée'&&linked&&linked.status!=='Réalisée')fail('La session associée doit être réalisée.');
   return {courseId,sessionId,manualTitle};
  });
  if(status==='Réalisée'&&(v.date>today||!String(v.notes||'').trim()&&(!modules.length||modules.some(m=>!m.sessionId))))fail('Une activité déclarée réalisée exige une date passée ou du jour et un résultat ou une session réalisée pour chaque module.');
  if(prior?.attendanceParticipants?.some(p=>p.signature||p.validated)&&['date','title','service','trainer','minutes'].some(k=>String(v[k]??'').trim()!==String(prior[k]??'')))fail('La date, le thème, le service, la durée et le formateur sont verrouillés après la première validation de présence ou signature.');
  if(status==='Réalisée'&&prior?.status!=='Réalisée'&&!planAttendance(doc,{...prior,modules},catalogue).complete)fail('Complétez l’émargement de toutes les personnes présentes avant de déclarer l’activité réalisée.');
  const first=modules.find(m=>m.courseId);
  return {...interviewLink(doc,v,prior),date:day(v.date,'date planifiée'),service:service(v.service),title:str(v.title,'thème',180),type:choice(v.type,['Microformation','Formation','Atelier pratique'],'format'),minutes:number(v.minutes,5,1440,'durée'),trainer:str(v.trainer,'formateur',150,false),
   audience:str(v.audience===undefined?prior?.audience:v.audience,'public cible',500,false),
   objective:text(v.objective,'objectif général',1500),
   specificObjectives:text(v.specificObjectives===undefined?prior?.specificObjectives:v.specificObjectives,'objectifs pédagogiques spécifiques',2500,false),
   behavioralObjectives:text(v.behavioralObjectives===undefined?prior?.behavioralObjectives:v.behavioralObjectives,'objectifs comportementaux',2500,false),
   status,modules,courseId:first?.courseId||'',sessionId:first?.sessionId||'',anomalyId:ref(items(doc,'anomalies'),v.anomalyId,'anomalie'),notes:text(v.notes,'résultat / notes',1500,false)};
 }
 if(k==='trainers'){if(v.email&&!/^\S+@[^@\s]+\.[^@\s]+$/.test(v.email))fail('Email professionnel invalide.');return {...interviewLink(doc,v,prior),name:str(v.name,'nom',150),type:choice(v.type,['Interne','Externe'],'type'),specialty:str(v.specialty,'expertise',250),organization:str(v.organization,'organisme / service',150,false),email:str(v.email,'email professionnel',254,false),notes:text(v.notes,'observations',1200,false)};}
 if(k==='followups'){
  const row=trainingFollowups(doc,today).find(r=>r.recordId===v.recordId);if(!row)fail('Une formation réalisée avec présence complète est nécessaire.');
  if(prior&&prior.recordId!==v.recordId)fail('Le rattachement du suivi est immuable.');
  if(items(doc,'followups').some(f=>f.recordId===v.recordId&&f.id!==prior?.id))fail('Ce suivi existe déjà.');
  return {recordId:row.recordId,date:day(v.date,'date du suivi',{min:row.end,max:today}),result:choice(v.result,['Acquis appliqués','Application partielle','Non appliqués','Non observé'],'résultat'),notes:text(v.notes,'observation terrain',2000),nextAction:text(v.nextAction,'action complémentaire',1500,false)};
 }
 fail('Registre inconnu.');
}
export const OP_REPORT_SECTIONS=[['counts','Effectif formé et sessions'],['modules','Modules dispensés'],['services','Services bénéficiaires'],['duration','Durées et heures-participants'],['performance','Résultats des évaluations J0'],['terrain','Observations et rondes'],['points','Points de ronde'],['interviews','Entretiens responsables'],['anomalies','Anomalies et actions'],['anomalyServices','Services les plus signalés'],['experience','Expérience patient'],['plans','Mini-plan'],['followups','Suivis J+7'],['notes','Priorités et besoins']];
export function operationalReportParts(m,notes=''){
 const t=trainingReportParts({...m.training,internal:[],external:[]});
 return {
 terrain:'Terrain : '+m.observations+' observations, '+m.rounds+' rondes clôturées, '+m.diagnostics+' diagnostics. Grilles : '+m.conform+' critères conformes sur '+m.checked+' observés.',
 points:'Points de ronde : '+(m.roundPoints||0)+' constats / actions, '+(m.roundActionsOnSite||0)+' traités sur place, '+(m.roundPointsToFollow||0)+' à suivre ; '+(m.roundsInProgress||0)+' rondes en cours non clôturées.',
 interviews:'Entretiens responsables d’unité : '+(m.interviews||0)+' renseignés ; '+(m.interviewServicesCovered||0)+' / '+(m.interviewServicesObserved||0)+' services observés couverts, '+(m.interviewServicesPending||0)+' à rencontrer ou compléter.',
 anomalies:'Dysfonctionnements : '+m.anomalies+' signalés cette semaine ; '+m.open+' ouverts à la date du rapport (dont '+m.critical+' élevés/critiques). Actions : '+m.verified+' vérifiées cette semaine ; '+m.late+' en retard.\n'+completedActionsText(m.completedActions),
 anomalyServices:'Services les plus signalés : '+(m.byService.slice(0,5).map(x=>x.label+' ('+x.count+')').join(', ')||'aucune anomalie saisie')+'.',
 experience:'Expérience patient : '+m.feedback+' retours saisis, '+m.complaints+' réclamations. Canaux : '+(m.byChannel.map(x=>x.label+' '+x.count).join(', ')||'aucun retour saisi')+'.',
 plans:'Mini-plan : '+m.plans+' activités prévues dont '+m.micro+' microformations ; '+m.planDone+' déclarées réalisées.',
 counts:t.counts,modules:t.modules,services:t.services,duration:t.duration,performance:t.performance,
 followups:'Suivis J+7 à échéance cette semaine : '+m.j7Done+' renseignés sur '+m.j7Due+'.',
 notes:'Priorités, décisions ou besoins (synthèse non nominative) : '+(notes||'Non renseigné')};
}
export function reportBody(m,notes='',sections){
 const parts=operationalReportParts(m,notes);
 return ['Pilotage opérationnel · '+m.start+' au '+m.end,...reportSelection(sections,OP_REPORT_SECTIONS).map(k=>parts[k])].join('\n\n');
}
// L'édition courante est reconstruite à partir du registre, sans modifier la transmission originale.
export function currentOperationalReport(doc,saved,today,catalogue=[]){
 const prefix='Priorités, décisions ou besoins (synthèse non nominative) : ';
 const legacyNotes=saved.body?.includes(prefix)?saved.body.slice(saved.body.indexOf(prefix)+prefix.length):'';
 const notes=saved.notes??(legacyNotes==='Non renseigné'?'':legacyNotes),sections=reportSelection(saved.sections,OP_REPORT_SECTIONS);
 const summary=operationalSummary(doc,today,saved.start,catalogue),body=reportBody(summary,notes,sections);
 return {summary,notes,sections,body,changed:body!==saved.body};
}
export function applyOperationalCommand(doc,input,actor,today,stamp,official=[]){
 if(!actor?.academy||actor.role!=='admin')fail('Accès réservé à l’Académie.',403);
 if(!input||typeof input!=='object')fail('Commande invalide.');
 const ops=(doc.academyData??={}).operations??={};
 const action=input.action;let result={};
 const meta=()=>({id:stamp.id,createdAt:stamp.at,createdBy:actor.id,updatedAt:stamp.at,updatedBy:actor.id,createdByName:actor.name||'',updatedByName:actor.name||''});
 if(action==='ops-import-feedback'){
  const report=analyzeFeedback(input.rows,items(doc,'feedback'),today);
  if(report.some(r=>r.status==='À corriger'))fail('Corrigez les lignes invalides avant import.');
  for(const row of report.filter(r=>r.status==='Prêt'))(ops.feedback??=[]).push({...meta(),id:stamp.id+'_'+row.line,...row.value});
 }else if(action==='ops-report'){
  const notes=text(input.notes,'synthèse non nominative',900,false),m=operationalSummary(doc,today,day(input.day,'semaine',{max:today}),official),sections=reportSelection(input.sections,OP_REPORT_SECTIONS),body=reportBody(m,notes,sections);
  if(!sections.length)fail('Sélectionnez au moins une rubrique.');
  if(body.length>4000)fail('La synthèse dépasse 4 000 caractères. Sélectionnez moins de rubriques.');
  if(items(doc,'reports').some(r=>r.body===body))fail('Ce rapport a déjà été transmis.');
  (ops.reports??=[]).push({...meta(),start:m.start,end:m.end,body,sections,notes});
  result={report:{id:stamp.id,subject:'Académie CDL · Pilotage opérationnel du '+m.start,body,audience:{roles:['direction'],emails:[]}}};
 }else if(action==='ops-save'){
  const k=choice(input.collection,OPS_COLLECTIONS.filter(k=>k!=='reports'),'registre'),list=ops[k]??=[],prior=input.id?list.find(r=>r.id===input.id):null;
  if(input.id&&!prior)fail('Élément introuvable.',404);
  if(!input.value||typeof input.value!=='object')fail('Formulaire invalide.');
  const value=clean(doc,k,{...input.value,availableCourses:official},today,prior);
  const duplicate=k==='feedback'&&list.some(r=>r.id!==prior?.id&&feedbackKey(r)===feedbackKey(value));
  if(duplicate)fail('Ce retour est déjà enregistré.');
  if(prior)Object.assign(prior,value,{updatedAt:stamp.at,updatedBy:actor.id,updatedByName:actor.name||''});
  else list.push({...meta(),...value});
 }else fail('Commande opérationnelle inconnue.');
 for(const k of OPS_COLLECTIONS)if((ops[k]||[]).length>10000)fail('Limite du registre atteinte. Contactez l’administrateur.');
 if(JSON.stringify(ops).length>8*1024*1024)fail('Capacité du registre dépassée.');
 return result;
}

export function managerObservationProjection(doc,ids,actorId){
 const result=[];
 for(const o of items(doc,'observations').filter(completedObservation)){
  if(!isMultiRound(o)&&o.employeeId&&ids.has(o.employeeId)&&o.checks?.length){
   const editable=o.managerCreated===true&&o.createdBy===actorId&&!(o.facts||[]).length&&!o.recordId;
   result.push({id:o.id,employeeId:o.employeeId,date:o.date,service:o.service,job:o.job,gridId:o.gridId,checks:o.checks.map(({label,result,comment})=>({label,result,comment})),title:'Observation individuelle',notes:editable?o.notes||'':'',editable});
  }
  for(const p of o.points||[])if(p.gridEmployeeId&&ids.has(p.gridEmployeeId)&&p.checks?.length)result.push({id:o.id+'_'+p.id,employeeId:p.gridEmployeeId,date:o.date,service:p.service,job:p.job,gridId:p.gridId,checks:p.checks.map(({label,result,comment})=>({label,result,comment})),title:'Grille individuelle de ronde',editable:false});
 }
 return result.sort((a,b)=>b.date.localeCompare(a.date));
}
// Exclusively used after a server-side employee scope check.
export function applyManagerObservation(doc,input,actor,employee,today,stamp){
 if(actor.role!=='manager'||input.action!=='manager-observation-save'||!employee||input.employeeId!==employee.id)fail('Observation non autorisée.',403);
 const ops=(doc.academyData??={}).operations??={},list=ops.observations??=[];
 const prior=input.id?list.find(o=>o.id===input.id):null;
 if(input.id&&(!prior||prior.employeeId!==employee.id||prior.createdBy!==actor.id||prior.managerCreated!==true||isMultiRound(prior)||prior.facts?.length||prior.recordId))fail('Cette observation ne peut pas être modifiée par votre compte.',403);
 const v=input.value||{},unit=prior?.service||employee.service||'Non affecté',recommended=recommendedObservationGrid(unit);
 if(!SERVICE_OBSERVATION_GRIDS.some(g=>g.id===v.gridId)||v.gridId!==recommended&&v.gridId!=='preset-service-common'&&v.gridId!==prior?.gridId)fail('Choisissez la grille du service ou la grille commune.');
 const value=clean(doc,'observations',{employeeId:employee.id,observationScope:'individual',date:v.date,type:'Grille métier',service:unit,job:prior?.job||employee.poste||'',title:'Observation individuelle · '+(employee.poste||unit),notes:v.notes,gridId:v.gridId,checks:v.checks,facts:[],recordId:''},today,prior);
 if(!value.checks.some(c=>c.result!=='Non observé'))fail('Renseignez au moins un critère observé.');
 const update={...value,managerCreated:true,updatedAt:stamp.at,updatedBy:actor.id,updatedByName:actor.name||''};
 if(prior)Object.assign(prior,update);else list.push({id:stamp.id,createdAt:stamp.at,createdBy:actor.id,createdByName:actor.name||'',...update});
 if(list.length>10000||JSON.stringify(ops).length>8*1024*1024)fail('Capacité du registre dépassée.');
}
