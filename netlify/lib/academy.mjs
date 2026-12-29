import {deleteTrainingSession} from './session-deletion.mjs';
import {cancelTrainingRecord} from './record-cancellation.mjs';
import {attendanceCorrection} from './attendance-corrections.mjs';
import {inScope} from './scope.mjs';
import {applyManagerObservation,applyOperationalCommand} from '../../shared/operations.mjs';
import {updateMeeting} from './meetings.mjs';
import {randomUUID} from 'node:crypto';
import {applyOperations,official,validateDocument} from './domain.mjs';
import {sheets,trainingSummary,reportText,reportSelection,validateSessionPresence,validatePlanPresence} from '../../shared/academy.mjs';
import {serviceLabelKey,employeeServiceGroups} from '../../shared/employee-service.mjs';
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status})};
function checkInk(ink){
 const invalid=()=>fail('Tracez votre signature dans le cadre avant de valider.');
 if(!Array.isArray(ink)||!ink.length||ink.length>96)invalid();
 let points=0,length=0;
 for(const stroke of ink){
  if(!Array.isArray(stroke)||!stroke.length)invalid();
  let last;
  for(const p of stroke){
   if(++points>2400||!Array.isArray(p)||p.length!==2||!p.every(Number.isInteger)||p[0]<0||p[0]>600||p[1]<0||p[1]>210)invalid();
   if(last)length+=Math.hypot(p[0]-last[0],p[1]-last[1]);
   last=p;
  }
 }
 if(points<4||length<25)invalid();
}
export async function signatureResponse(client,doc,actor,id){
 if(!actor.academy||!(doc.academyData?.signatures?.some(s=>s.id===id)||doc.academyData?.attendanceCorrections?.some(c=>c.signatureIds.includes(id))||doc.academyData?.meetings?.some(m=>m.participants.some(p=>p.signature?.id===id))||doc.academyData?.operations?.plans?.some(p=>p.attendanceParticipants?.some(r=>r.signature?.id===id))))fail('Signature inaccessible.',403);
 const {rows:[row]}=await client.query('SELECT strokes FROM walyah_attendance_ink WHERE id=$1',[id]);
 if(!row)fail('Signature introuvable.',404);
 checkInk(row.strokes);
 const path=row.strokes.map(s=>'M'+s.map(p=>p.join(' ')).join(' L')).join(' ');
 return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 210"><path stroke="#132c50" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" d="'+path+'"/></svg>',{headers:{'Content-Type':'image/svg+xml','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Cross-Origin-Resource-Policy':'same-origin'}});
}
// Une correction ne doit jamais réappliquer une ancienne signature.
export function archiveChangedSignatures(doc){
 const marks=doc.academyData?.signatures;
 if(!marks?.length)return;
 const valid=new Set(sheets(doc,[...official,...doc.courses]).flatMap(s=>s.rows.map(r=>r.signature?.id)));
 for(const mark of marks)if(!mark.archivedAt&&!valid.has(mark.id))mark.archivedAt=new Date().toISOString();
}
export async function academyCommand(client,current,input,actor){
 if(actor.role==='manager'&&input?.action==='manager-observation-save'){
  const next=structuredClone(current),employee=next.employees.find(e=>e.id===input.employeeId);
  if(!inScope(next,actor,employee))fail('Ce salarié ne fait pas partie de votre périmètre.',403);
  const at=new Date().toISOString(),stamp={id:randomUUID(),at,by:actor.id},today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Libreville'}).format(new Date());
  applyManagerObservation(next,input,actor,employee,today,stamp);
  next.audit=[...next.audit,{id:stamp.id,at,actorId:actor.id,text:'Observation individuelle · Manager'}].slice(-500);
  return validateDocument(next);
 }
 if(!actor.academy||actor.role!=='admin')fail('Accès réservé à l’Académie.',403);
 let next=structuredClone(current);
 const data=next.academyData??={};
 const at=new Date().toISOString(),today=new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Libreville'}).format(new Date());
 const stamp={id:randomUUID(),at,by:actor.id};
 const all=()=>sheets(next,[...official,...next.courses]);
 const storeInk=async ink=>{
  checkInk(ink);
  await client.query('INSERT INTO walyah_attendance_ink (id,strokes) VALUES ($1,$2::jsonb)',[stamp.id,JSON.stringify(ink)]);
 };
 if(typeof input?.action==='string'&&input.action.startsWith('ops-')){
  const result=applyOperationalCommand(next,input,actor,today,stamp,official);
  next.audit=[...next.audit,{id:stamp.id,at,actorId:actor.id,text:'Pilotage opérationnel · '+input.action+(input.collection?' · '+input.collection:'')}].slice(-500);
  if(result.report)return applyOperations(next,[{collection:'messages',id:stamp.id,before:null,after:result.report}],actor,'Transmission du pilotage opérationnel à la Direction');
  return validateDocument(next);
 }
 if(typeof input?.action==='string'&&input.action.startsWith('plan-attendance-')){
  const plan=data.operations?.plans?.find(p=>p.id===input.planId);
  if(!plan)fail('Activité de formation introuvable.',404);
  if(plan.status==='Annulée')fail('Cette activité est annulée.');
  const people=plan.attendanceParticipants??=[];
  if(input.action==='plan-attendance-validate'){
   validatePlanPresence(plan,input.confirmed,today,stamp);
  }else if(input.action==='plan-attendance-add'){
   if(!Array.isArray(input.people)||!input.people.length||people.length+input.people.length>500)fail('Choisissez entre 1 et 500 participants.');
   for(const raw of input.people){
    if(!raw||typeof raw!=='object')fail('Participant invalide.');
    const e=raw.employeeId&&next.employees.find(e=>e.id===raw.employeeId);
    if(raw.employeeId&&!e)fail('Collaborateur introuvable.');
    const name=e?[e.nom,e.prenom].filter(Boolean).join(' '):raw.name,service=e?e.service||'':raw.service||'';
    if(typeof name!=='string'||!name.trim()||name.length>160||typeof service!=='string'||service.length>160)fail('Champ invalide : nom et prénom du participant ou service.');
    if(people.some(p=>e?p.employeeId===e.id:!p.employeeId&&p.name.toLocaleLowerCase('fr')===name.trim().toLocaleLowerCase('fr')&&p.service.toLocaleLowerCase('fr')===service.trim().toLocaleLowerCase('fr')))fail('Ce participant figure déjà sur la feuille.');
    people.push({id:randomUUID(),employeeId:e?.id||'',name:name.trim(),service:service.trim(),matricule:e?.matricule||''});
   }
  }else{
   const p=people.find(p=>p.id===input.personId);
   if(!p)fail('Participant introuvable.',404);
   if(p.signature)fail('Ce participant a déjà signé. Sa signature est protégée.');
   if(input.action==='plan-attendance-remove')people.splice(people.indexOf(p),1);
   else{
    if(plan.date>today)fail('L’émargement sera disponible à partir du jour de la formation.');
    if(input.action==='plan-attendance-absence'){
     if(typeof input.absent!=='boolean')fail('Présence invalide.');p.absent=input.absent;delete p.validated;
    }else if(input.action==='plan-attendance-sign'){
     if(p.absent)fail('Annulez la mention d’absence avant de faire signer.');
     if(!plan.trainer?.trim())fail('Renseignez le nom du formateur sur la fiche de l’activité avant la signature.');
     await storeInk(input.ink);p.signature=stamp;
    }else fail('Commande d’émargement inconnue.');
   }
  }
  plan.updatedAt=stamp.at;plan.updatedBy=actor.id;plan.updatedByName=actor.name||'Académie';
  next.audit=[...next.audit,{id:stamp.id,at,actorId:actor.id,text:'Émargement activité · '+input.action}].slice(-500);
  return validateDocument(next);
 }
 if(input?.action==='session-delete'){deleteTrainingSession(next,input,stamp,actor,official);return validateDocument(next);}
 if(input?.action==='record-cancel'){cancelTrainingRecord(next,input,stamp,actor);return validateDocument(next);}
 if(input?.action==='attendance-correct'){attendanceCorrection(next,input,stamp,actor,all,today);archiveChangedSignatures(next);return validateDocument(next);}
 switch(input?.action){
  case 'session-validate':{
   const count=validateSessionPresence(next,input,today);
   next.audit=[...next.audit,{id:stamp.id,at,actorId:actor.id,text:'Validation administrative de présence · '+input.sessionId+' · '+count+' présence(s) renseignée(s)'}].slice(-500);
   break;
  }
  case 'meeting-save':
  case 'meeting-absence':
  case 'meeting-sign':
   await updateMeeting(next,input,stamp,today,storeInk);
   break;
  case 'grant':{
   const key=serviceLabelKey(input.service),grants=data.grants??=[];
   const group=employeeServiceGroups(next).find(g=>serviceLabelKey(g.service)===key);
   if(!key||(!group&&!grants.some(g=>g.key===key)))fail('Service inconnu.');
   const emails=input.emails;
   if(!Array.isArray(emails)||emails.length>20||emails.some(e=>typeof e!=='string'||e.length>254||!/^\S+@[^@\s]+\.[^@\s]+$/.test(e)))fail('Adresse de manager invalide.');
   data.managedEmails=[...new Set([...(data.managedEmails||[]),...emails.map(e=>e.toLowerCase())])];
   data.grants=grants.filter(g=>g.key!==key);
   data.grants.push({...stamp,key,service:group?.service||grants.find(g=>g.key===key).service,emails:[...new Set(emails.map(e=>e.toLowerCase()))]});
   break;
  }
  case 'sign':{
   const sheet=all().find(s=>s.sessionId===input.sessionId&&s.occurrenceId===input.occurrenceId);
   const row=sheet?.rows.find(r=>r.recordId===input.recordId);
   if(!row||sheet.date>today||!['Confirmée','Réalisée'].includes(sheet.status))fail('Séance non ouverte à la signature.');
   if(row.signature||['Absent','Excusé'].includes(row.attendance))fail('Présence incompatible ou signature déjà enregistrée.');
   if(row.manualParticipantId){
    const p=next.sessions.find(s=>s.id===sheet.sessionId)?.manualParticipants?.find(p=>p.id===row.manualParticipantId);
    if(!p?.prenom?.trim()||!p.service?.trim())fail('Complétez le nom, prénom et service du participant.');
    p.attendance[sheet.occurrenceId]='Présent';
   }else{
    const e=next.employees.find(e=>e.id===row.employeeId);
    if(!row.service||!e?.prenom?.trim())fail('Complétez le prénom et le service du salarié.');
    const r=next.records.find(r=>r.id===row.recordId);
    r.attendance[sheet.occurrenceId]='Présent';
   }
   const {rows,removedRows,status,services,complete,attendanceComplete,present,signed,...meta}=sheet;
   const {signature,attendance,...person}=row;
   (data.signatures??=[]).push({...stamp,...meta,...person});
   await storeInk(input.ink);
   break;
  }
  case 'draft':
  case 'send':{
   const w=trainingSummary(next,official,input.day),notes={},sections=reportSelection(input.sections);
   for(const field of ['issues','actions','needs']){
    const value=input.notes?.[field]??'';
    if(typeof value!=='string'||value.length>900)fail('Chaque rubrique est limitée à 900 caractères.');
    notes[field]=value.trim();
   }
   data.drafts=(data.drafts||[]).filter(d=>d.start!==w.start);
   if(input.action==='draft'){data.drafts.push({...stamp,start:w.start,notes,sections});break;}
   if(w.start>today)fail('Impossible de transmettre un rapport pour une semaine future.');
   if(!sections.length)fail('Sélectionnez au moins une rubrique.');
   const body=reportText(w,notes,sections);
   if(body.length>4000)fail('La synthèse dépasse 4 000 caractères. Raccourcissez les observations.');
   if((data.sent||[]).filter(x=>x.start===w.start).at(-1)?.body===body)fail('Ce rapport a déjà été transmis.');
   (data.sent??=[]).push({...stamp,start:w.start,body,notes,sections});
   const message={id:stamp.id,subject:'Académie CDL · Rapport hebdomadaire du '+w.start.split('-').reverse().join('/'),body,audience:{roles:['direction'],emails:[]}};
   return applyOperations(next,[{collection:'messages',id:stamp.id,before:null,after:message}],actor,'Transmission à la Direction');
  }
  default:fail('Commande Académie inconnue.');
 }
 return validateDocument(next);
}
