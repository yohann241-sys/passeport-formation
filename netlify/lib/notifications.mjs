import {opsData,trainingFollowups,finalAction,overdue,interviewCoverage,isMultiRound} from '../../shared/operations.mjs';
import {canReceiveNotifications} from '../../shared/channels.mjs';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual as equal} from 'node:util';
import {managersFor} from './scope.mjs';
import {protocolDue,correctiveNeeded} from '../../shared/training-protocol.mjs';
const roles=['dch','academie'];
const email=v=>String(v||'').trim().toLowerCase();
const staff=(doc,e,personal=true)=>({roles,emails:[...new Set([...managersFor(doc,e),...(personal?[e?.email]:[])].filter(Boolean).map(email))]});
const label=e=>[e?.prenom,e?.nom].filter(Boolean).join(' ');
// Effacement personnel : les notifications sources restent intactes pour les autres destinataires.
export function dismissedNotifications(doc,actor){
 return new Set((doc.notificationDismissals||[]).find(x=>x.userId===actor.id)?.ids||[]);
}
function pruneDismissals(doc){
 if(!doc.notificationDismissals)return;
 const retained=new Set((doc.notifications||[]).map(n=>n.id));
 // Les rappels sont synthétiques et doivent rester effacés à échéance inchangée.
 doc.notificationDismissals=doc.notificationDismissals.map(x=>({...x,ids:x.ids.filter(id=>retained.has(id)||id.startsWith('reminder:')||id.startsWith('ops-reminder:'))})).filter(x=>x.ids.length);
}
export function createNotifications(current,next,operations,actor){
 next.notifications??=[];
 const oldIds=new Set((current.notifications||[]).map(n=>n.id));
 const push=(title,text,audience,view,targetId,category,extra={})=>{
  if(!audience.roles.length&&!audience.emails.length)return;
  if(next.notifications.some(n=>!oldIds.has(n.id)&&n.title===title&&n.targetId===targetId&&n.view===view&&n.stage===extra.stage))return;
  next.notifications.push({id:randomUUID(),title,text,audience,view,targetId,category,createdAt:new Date().toISOString(),actorId:actor.id,readBy:[],...extra});
 };
 for(const {collection,before:b,after:a} of operations){
  if(!a)continue;
  if(collection==='messages'&&!b)push('Nouveau message',a.subject,a.audience,'messages',a.id,'Messages');
  if(collection==='employees')push(b?'Dossier salarié actualisé':'Nouveau passeport salarié',label(a)+' · '+(a.service||'Service à compléter'),staff(next,a),'employees',a.id,'Salariés et dossiers');
  if(collection==='pmsReviews'&&a.status!==b?.status&&a.status!=='Brouillon'){
   const e=next.employees.find(e=>e.id===a.employeeId);
   push(a.status==='Validé'?'Bilan PMS validé':'Bilan PMS à valider',a.periodStart+' → '+a.periodEnd,{...staff(next,e,a.status==='Validé'),roles:['dch','admin']},'pms',a.id,'PMS');
  }
  if(collection==='sessions'){
   const rs=next.records.filter(r=>r.sessionId===a.id),emails=[...new Set(rs.flatMap(r=>staff(next,next.employees.find(e=>e.id===r.employeeId)).emails))];
   // Les destinataires de service ne reçoivent que les sessions de leurs propres collaborateurs.
   push(!b?'Nouvelle session de formation':a.status!==b.status?'Statut de session actualisé':'Planning de formation actualisé',a.courseId+' · '+a.status,{roles,emails},'planning',a.id,'Planning et présence');
  }
  if(collection==='records'){
   const e=next.employees.find(e=>e.id===a.employeeId),audience=staff(next,e),title=a.courseId+' · '+label(e);
   if(!b)push(a.decision==='Proposée'?'Nouvelle demande de formation':'Formation ajoutée au plan',title,audience,'records',a.id,'Demandes et formations');
   else if(a.decision!==b.decision)push('Décision sur une formation',title+' · '+a.decision,audience,'records',a.id,'Demandes et formations');
   else if(a.sessionId!==b.sessionId)push('Planning de formation actualisé',title,audience,'records',a.id,'Planning et présence');
   if(b&&!equal(a.attendance,b.attendance))push('Présence actualisée',title,audience,'records',a.id,'Planning et présence');
   for(const stage of ['initial','j0','manager','dch'])if(a.evaluations?.[stage]&&!equal(a.evaluations[stage],b?.evaluations?.[stage]))push('Évaluation mise à jour',title+' · '+({initial:'Diagnostic initial',j0:'Acquis',manager:'Efficacité J+30',dch:'Bilan DCH'})[stage],audience,'evaluations',a.id,'Évaluations et J+30',{stage});
   if(b&&a.externalCertificate&&!equal(a.externalCertificate,b.externalCertificate))push('Certificat externe actualisé',title,audience,'records',a.id,'Demandes et formations');
  }
  if(collection==='importReviews'&&a.status==='À examiner'&&(!b||!equal(a.source,b.source)))push('Import à examiner',a.name,{roles,emails:[]},'imports',a.id,'Imports à examiner',{includeActor:true});
  if(collection.startsWith('ops:')){
   const k=collection.slice(4),labels={interviews:'Entretiens responsables d’unité',observations:'Observations terrain',anomalies:'Dysfonctionnements',actions:'Actions correctives',feedback:'Expérience patient',plans:'Mini-plan de formation',followups:'Évaluations et J+7'};
   if(k==='observations'&&isMultiRound(a)){if(a.roundStatus==='Clôturée'&&b?.roundStatus!=='Clôturée')push('Rapport de ronde clôturé',a.title+' · '+a.points.length+' point(s)',{roles:['academie'],emails:[]},'ops',a.id,'Rondes quotidiennes',{academyOnly:true,opsCollection:k});continue;}
   if(labels[k]){
    const critical=k==='anomalies'&&a.severity==='Critique'&&a.status!=='Clôturée';
    push((critical?'Anomalie critique':b?'Mise à jour':'Nouvelle entrée')+' · '+labels[k],(a.title||a.theme||a.recordId)+' · '+(a.service||''),{roles:['academie'],emails:[]},'ops',a.id,labels[k],{academyOnly:true,includeActor:critical,opsCollection:k});
   }
  }
  if(collection==='meetings'&&(!b||a.theme!==b.theme||a.date!==b.date||a.start!==b.start||a.end!==b.end))push(b?'Réunion actualisée':'Nouvelle réunion',a.theme+' · '+a.date,{roles:['academie'],emails:[]},'academy',a.id,'Réunions et émargement',{academyOnly:true});
 }
 // Les alertes anciennes sont conservées jusqu'à la limite du registre.
 if(next.notifications.length>15000)next.notifications=next.notifications.slice(-15000);
 pruneDismissals(next);
}
export function extraNotificationOps(before,after){
 const out=[];
 for(const [collection,bs,as] of [['importReviews',before.importReviews,after.importReviews],['meetings',before.academyData?.meetings,after.academyData?.meetings],...['observations','interviews','anomalies','actions','feedback','plans','followups'].map(k=>['ops:'+k,opsData(before)[k],opsData(after)[k]])]){
  const old=new Map((bs||[]).map(x=>[x.id,x]));
  for(const a of as||[])if(!equal(old.get(a.id),a))out.push({collection,before:old.get(a.id),after:a});
 }
 return out;
}
export function appendReminders(visible,doc,actor,today){
 const dismissed=dismissedNotifications(doc,actor);
 visible.notifications=visible.notifications.filter(n=>!dismissed.has(n.id));
 if(!canReceiveNotifications(actor)){visible.notifications=[];return visible;}
 const reads=new Map((doc.notificationReads||[]).map(x=>[x.id,x.readBy]));
 const sessions=new Map(visible.sessions.map(s=>[s.id,s])),employees=new Map(visible.employees.map(e=>[e.id,e]));
 const push=(r,date,kind,title)=>{
  if(!date||date>today)return;
  const id='reminder:'+kind+':'+r.id+':'+date;
  if(dismissed.has(id))return;
  visible.notifications.push({id,title,text:r.courseId+' · '+label(employees.get(r.employeeId))+' · '+date,category:'Évaluations et J+30',view:'evaluations',targetId:r.id,stage:'manager',createdAt:date+'T00:00:00Z',readBy:reads.get(id)||[]});
 };
 for(const r of visible.records){
  const s=sessions.get(r.sessionId),ev=r.evaluations||{};
  if(s?.status!=='Réalisée'||!ev.j0||r.decision!=='Validée'||ev.dch?.status==='Suivi clôturé')continue;
  if(!ev.manager||ev.manager.level==='N/O')push(r,protocolDue(s),'j30','Suivi d’efficacité J+30 à renseigner');
  if(correctiveNeeded(ev.manager?.protocol))push(r,ev.manager.protocol.actionDue,'action','Action corrective à contrôler');
 }
 if(actor.academy){
  const op=opsData(doc);
  const alert=(id,date,collection,title,text,category,targetId)=>{const key='ops-reminder:'+id+':'+date;if(dismissed.has(key))return;visible.notifications.push({id:key,title,text,category,view:'ops',targetId,opsCollection:collection,createdAt:date+'T00:00:00Z',readBy:reads.get(key)||[]});};
  for(const o of op.observations||[])if(isMultiRound(o)&&o.roundStatus==='En cours')alert('ronde-'+o.id,o.date,'observations','Ronde en cours à terminer',o.title+' · '+o.points.length+' point(s)','Rondes quotidiennes',o.id);
  const coverage=interviewCoverage(doc,today);if(coverage.pending)alert('interviews-week',coverage.start,'interviews','Entretiens hebdomadaires à compléter',coverage.pending+' service(s) observé(s) à rencontrer ou compléter','Entretiens responsables d’unité','week:'+coverage.start);
  for(const a of op.actions||[])if(!finalAction(a)&&a.due<=today)alert(a.id,a.due,'actions','Action corrective à contrôler',a.title+' · '+a.service,'Actions correctives',a.id);
  for(const f of trainingFollowups(doc,today))if(!f.followup&&f.due<=today)alert(f.recordId,f.due,'followups','Suivi J+7 à renseigner',f.name+' · '+f.courseId,'Évaluations et J+7',f.recordId);
 }
 return visible;
}
export function readChannel(current,visible,actor,input){
 const fail=(msg,status=422)=>{throw Object.assign(Error(msg),{status})};
 if(!input||!['notifications','messages'].includes(input.kind)||!Array.isArray(input.ids)||input.ids.length>15000||input.ids.some(id=>typeof id!=='string'||!id||id.length>400)||Object.keys(input).some(k=>!['kind','ids','action'].includes(k))||input.action!==undefined&&!['read','dismiss'].includes(input.action)||input.action==='dismiss'&&input.kind!=='notifications')fail('Action de notification invalide.');
 if(input.kind==='notifications'&&!canReceiveNotifications(actor))fail('Notifications réservées à la DCH et aux super administrateurs.',403);
 const allowed=new Set(visible[input.kind].map(n=>n.id));
 const dismiss=input.action==='dismiss',already=dismiss?dismissedNotifications(current,actor):new Set();
 if(input.ids.some(id=>!allowed.has(id)&&!already.has(id)))fail('Ce contenu ne vous est pas accessible.',403);
 const next=structuredClone(current);
 if(dismiss){
  if(!input.ids.length)return next;
  next.notificationDismissals??=[];
  let entry=next.notificationDismissals.find(x=>x.userId===actor.id);
  if(!entry){entry={userId:actor.id,ids:[]};next.notificationDismissals.push(entry);}
  entry.ids=[...new Set([...entry.ids,...input.ids])];
  pruneDismissals(next);
  return next;
 }
 next.notificationReads??=[];
 const stored=new Map((next[input.kind]||[]).map(x=>[x.id,x]));
 const receipts=new Map(next.notificationReads.map(x=>[x.id,x]));
 for(const id of new Set(input.ids)){
  let item=stored.get(id);
  if(!item&&input.kind==='notifications'){item=receipts.get(id);if(!item){item={id,readBy:[]};next.notificationReads.push(item);receipts.set(id,item);}}
  if(item&&!item.readBy.includes(actor.id))item.readBy.push(actor.id);
 }
 if(next.notificationReads.length>15000)next.notificationReads=next.notificationReads.slice(-15000);
 return next;
}
