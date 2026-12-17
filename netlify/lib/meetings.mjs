import {randomUUID} from 'node:crypto';

const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
function label(value,max,field){
 if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail('Champ obligatoire ou trop long · '+field);
 return value.trim().replace(/\s+/g,' ');
}
function meetingInfo(input){
 const {date,start,end}=input;
 const time=t=>typeof t==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(t);
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||new Date(date).toISOString().slice(0,10)!==date)fail('Date de réunion invalide.');
 if(!time(start)||!time(end)||start>=end)fail('La fin de la réunion doit suivre le début le même jour.');
 const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));
 return {theme:label(input.theme,300,'Thème ou objectif'),date,start,end,minutes:minutes(end)-minutes(start)};
}
function makeParticipant(doc,raw,locked){
 if(!raw||typeof raw!=='object'||typeof raw.lead!=='boolean')fail('Participant invalide.');
 if(locked&&raw.lead)fail('Les responsables sont verrouillés après le premier émargement.');
 const person={id:randomUUID(),lead:raw.lead};
 if(raw.employeeId){
  const e=doc.employees.find(e=>e.id===raw.employeeId);
  if(!e)fail('Ce collaborateur est introuvable. Actualisez le registre.');
  return {...person,employeeId:e.id,name:[e.nom,e.prenom].filter(Boolean).join(' '),service:e.service||'',matricule:e.matricule};
 }
 return {...person,employeeId:null,name:label(raw.name,160,'Nom et prénom'),service:raw.service?label(raw.service,160,'Service ou organisme'):'',matricule:''};
}
const personKey=p=>p.employeeId?'id:'+p.employeeId:JSON.stringify([p.name,p.service]).toLocaleLowerCase('fr');
export async function updateMeeting(doc,input,stamp,today,storeInk){
 const meetings=doc.academyData.meetings??=[];
 const meeting=meetings.find(m=>m.id===input.meetingId);
 if(input.action==='meeting-save'){
  if(input.meetingId&&!meeting)fail('Réunion introuvable.',404);
  const locked=meeting?.participants.some(p=>p.signature);
  const meta=meetingInfo(input);
  if(locked&&Object.entries(meta).some(([k,v])=>meeting[k]!==v))fail('La réunion est verrouillée après le premier émargement.');
  if(!Array.isArray(input.people)||input.people.length>500)fail('Liste de participants invalide.');
  const participants=locked?[...meeting.participants]:[];
  for(const p of input.people)participants.push(makeParticipant(doc,p,locked));
  if(!participants.length||participants.length>500)fail('Choisissez entre 1 et 500 participants.');
  if(!participants.some(p=>p.lead))fail('Désignez au moins un responsable.');
  const keys=participants.map(personKey);
  if(meeting&&!locked){
   const previous=new Map(meeting.participants.map(p=>[personKey(p),p]));
   for(const person of participants){
    const old=previous.get(personKey(person));
    if(old?.absent&&meeting.date===meta.date)person.absent=true;
   }
  }
  if(new Set(keys).size!==keys.length)fail('Une même personne figure plusieurs fois sur la feuille.');
  if(meeting)Object.assign(meeting,meta,{participants,updatedAt:stamp.at,updatedBy:stamp.by});
  else meetings.push({...stamp,...meta,participants});
  return;
 }
 if(!meeting)fail('Réunion introuvable.',404);
 if(meeting.date>today)fail('L’émargement sera disponible le jour de la réunion.');
 const p=meeting.participants.find(p=>p.id===input.personId);
 if(!p)fail('Participant introuvable sur cette feuille.',404);
 if(p.signature)fail('Cette personne a déjà signé.');
 if(input.action==='meeting-absence'){
  if(typeof input.absent!=='boolean')fail('Présence invalide.');
  p.absent=input.absent;
  p.updatedAt=stamp.at;p.updatedBy=stamp.by;
  return;
 }
 if(input.action!=='meeting-sign'||p.absent)fail('Retirez la mention d’absence avant de faire signer.');
 await storeInk(input.ink);
 p.signature=stamp;
}
