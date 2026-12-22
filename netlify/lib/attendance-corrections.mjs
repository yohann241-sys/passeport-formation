// Les corrections sont réservées au super-administrateur de l’Académie.
// Une signature invalidée reste consultable uniquement en archive.
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const statuses=['À renseigner','Présent','Absent','Excusé','Retiré'];
const snapshot=v=>structuredClone(v);
export function attendanceCorrection(doc,input,stamp,actor,all,today){
 const data=doc.academyData;
 const reason=typeof input.reason==='string'?input.reason.trim():'';
 if(!reason||reason.length>1000)fail('Renseignez le motif de correction (1 à 1 000 caractères).');
 const kind=input.kind,operation=input.operation;
 if(!['session','plan','meeting'].includes(kind)||!['row','reset','remove-sheet'].includes(operation))fail('Correction d’émargement inconnue.');
 let context,before,signatureIds=[];
 const archiveSessionSignature=(row)=>{
  if(row.signature){
   const mark=data.signatures.find(m=>m.id===row.signature.id);
   mark.archivedAt=stamp.at;mark.archivedBy=actor.id;mark.archiveReason=reason;signatureIds.push(mark.id);
  }
 };
 const archiveDirectSignature=p=>{if(p.signature){signatureIds.push(p.signature.id);delete p.signature;}};
 if(kind==='session'){
  const sheet=all().find(s=>s.sessionId===input.id&&s.occurrenceId===input.occurrenceId);
  if(!sheet)fail('Feuille d’émargement introuvable.',404);
  const session=doc.sessions.find(s=>s.id===sheet.sessionId),occ=session.occurrences.find(o=>o.id===sheet.occurrenceId);
  context={sessionId:session.id,occurrenceId:occ.id,date:sheet.date,theme:sheet.theme,trainer:sheet.trainer,start:sheet.start,end:sheet.end};
  const set=(r,status)=>{
   const target=r.manualParticipantId?session.manualParticipants.find(p=>p.id===r.manualParticipantId):doc.records.find(p=>p.id===r.recordId);
   if(!target)fail('Participant introuvable.');
   if(!r.manualParticipantId&&target.evaluations?.j0&&status!=='Présent')fail('Une évaluation ou attestation d’acquis J0 dépend de cette présence. Conservez « Présent » pour refaire la signature, ou régularisez d’abord l’évaluation.');
   archiveSessionSignature(r);target.attendance[occ.id]=status;
  };
  if(operation==='row'){
   const row=[...sheet.rows,...(sheet.removedRows||[])].find(r=>r.recordId===input.recordId);
   if(!row)fail('Participant introuvable.',404);
   if(!statuses.includes(input.status))fail('Statut de présence invalide.');
   if(!['À renseigner','Retiré'].includes(input.status)&&(sheet.date>today||!['Confirmée','Réalisée'].includes(sheet.status)))fail('Confirmez la session et attendez le jour prévu pour renseigner une présence.');
   if(row.attendance===input.status&&!row.signature)fail('Aucune modification à enregistrer.');
   before=snapshot(row);set(row,input.status);
  }else{
   before=snapshot(sheet);
   if(operation==='reset'){
    // Les retraits explicites restent retirés ; seules les présences actives sont remises à zéro.
    for(const row of sheet.rows)set(row,'À renseigner');
   }else{
    const records=doc.records.filter(r=>r.sessionId===session.id);
    if(records.some(r=>Object.keys(r.evaluations||{}).length||r.origin==='historical'||r.externalCertificate))fail('Cette séance est liée à des évaluations, une reprise historique ou un certificat original. Retirez ou corrigez les présences individuellement sans supprimer cette séance.');
    if(session.occurrences.length===1){session.status='Annulée';for(const row of [...sheet.rows,...(sheet.removedRows||[])])set(row,'Retiré');}
    else{
     for(const row of sheet.rows)archiveSessionSignature(row);
     session.occurrences=session.occurrences.filter(o=>o.id!==occ.id);
     for(const r of records)delete r.attendance[occ.id];
     for(const p of session.manualParticipants||[])delete p.attendance[occ.id];
    }
   }
  }
 }else{
  const collection=kind==='meeting'?data.meetings||[]:data.operations?.plans||[];
  const parent=collection.find(p=>p.id===input.id);
  if(!parent)fail('Feuille introuvable.',404);
  if(kind==='plan'&&parent.status==='Annulée')fail('Cette activité est annulée.');
  const key=kind==='meeting'?'participants':'attendanceParticipants',people=parent[key]??=[];
  context={parentId:parent.id,theme:kind==='meeting'?parent.theme:parent.title,date:parent.date,trainer:parent.trainer||'',start:parent.start||'',end:parent.end||''};
  if(operation==='row'){
   const person=people.find(p=>p.id===input.personId);
   if(!person)fail('Participant introuvable.',404);
   if(!['À renseigner','Absent','Retiré'].includes(input.status))fail('Statut de présence invalide.');
   if(input.status==='Absent'&&parent.date>today)fail('L’émargement sera disponible le jour prévu.');
   if(input.status==='Retiré'&&kind==='meeting'&&(!people.some(p=>p.id!==person.id&&p.lead)))fail('Désignez un autre responsable avant de retirer cette personne, ou retirez la réunion entière.');
   before=snapshot(person);archiveDirectSignature(person);delete person.validated;
   if(input.status==='Retiré')people.splice(people.indexOf(person),1);else person.absent=input.status==='Absent';
  }else{
   before=snapshot(parent);
   for(const p of people){archiveDirectSignature(p);delete p.validated;p.absent=false;}
   if(operation==='remove-sheet'){
    if(kind==='meeting')collection.splice(collection.indexOf(parent),1);
    else parent[key]=[]; // L’activité de formation et ses sessions liées sont conservées.
   }
  }
  parent.updatedAt=stamp.at;parent.updatedBy=actor.id;
 }
 (data.attendanceCorrections??=[]).push({...stamp,actorName:actor.name||'Académie',kind,operation,reason,context,before,signatureIds:[...new Set(signatureIds)],...(operation==='row'?{status:input.status}:{})});
 doc.audit=[...doc.audit,{id:stamp.id,at:stamp.at,actorId:actor.id,text:'Correction émargement · '+kind+' · '+operation+' · '+reason}].slice(-500);
 return doc;
}
