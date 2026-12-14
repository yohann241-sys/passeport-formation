import {importDate,matriculeKey} from './employee-import.mjs';
import {analyzeGroupWorkbook,importTime,trainingOccurrenceKey,GROUP_SESSION_COLUMNS} from './group-training.mjs';

const text=value=>String(value??'').trim();
const key=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const referenceKey=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export const MIXED_TRAINING_COLUMNS=['matricule','nom','prenom','email','service','code_formation','intitule_formation','date_seance','heure_debut','heure_fin','formateur_organisme','lieu','modalite','statut','presence','formation_externe','organisme_externe','justificatif','certificat_fichier','reference_session','date_demande','notes'];
const aliases={reference_session:['reference','référence de session','id session'],code_formation:['code'],intitule_formation:['formation','intitulé','titre de formation'],date_seance:['date','date formation','date de formation'],heure_debut:['début','heure de début'],heure_fin:['fin','heure de fin'],formateur_organisme:['formateur','organisme formateur','formateur / organisme'],email:['courriel','email salarié','e-mail'],prenom:['prénoms'],presence:['présence'],certificat_fichier:['nom du certificat','fichier certificat'],organisme_externe:['prestataire externe']};
const columns=new Map(MIXED_TRAINING_COLUMNS.flatMap(column=>[column,...(aliases[column]||[])].map(alias=>[key(alias),column])));
const mapRow=row=>{
 const mapped={};for(const [column,value] of Object.entries(row)){const field=columns.get(key(column));if(!field)continue;if(Object.hasOwn(mapped,field))throw Error('Plusieurs colonnes désignent le champ '+field+' : gardez une seule colonne.');mapped[field]=value;}
 return mapped;
};
function automaticReference(row,course){
 // Une formation créée hors catalogue garde la même référence lors d’un
 // réimport, même après attribution de son identifiant technique par le serveur.
 const identity=course&&(course.group==='Historique'||course.source==='Import groupé')?course.title:row.code_formation||row.intitule_formation;
 const signature=JSON.stringify([identity,row.date_seance,row.heure_debut,row.heure_fin,row.formateur_organisme,row.lieu,row.modalite,row.statut,row.formation_externe,row.organisme_externe].map(key));
 let a=2166136261,b=5381;for(const char of signature){a=Math.imul(a^char.charCodeAt(0),16777619);b=Math.imul(b,33)^char.charCodeAt(0);}
 return 'AUTO-'+row.date_seance+'-'+(a>>>0).toString(16).padStart(8,'0')+(b>>>0).toString(16).padStart(8,'0');
}

// Une ligne représente exactement un salarié et une séance ; aucune présence
// n’est propagée à une autre personne ou à un autre jour sans ligne explicite.
export function analyzeMixedTrainingRows(rows,employees,courses,existingSessions=[],{date1904=false,sheetName='Formations'}={}){
 if(!Array.isArray(rows)||rows.length>2000)throw Error('Limitez l’import à 2 000 lignes.');
 const errors=[],groups=new Map(),entries=[],sessionRows=[],participantRows=[];
 const error=(row,message)=>errors.push({sheet:sheetName,row,message});
 rows.forEach((raw,index)=>{
  const line=Number.isInteger(raw.__rowNum__)?raw.__rowNum__+1:index+2;
  if(Object.entries(raw).filter(([column])=>column!=='__rowNum__').every(([,value])=>!text(value)))return;
  let mapped;try{mapped=mapRow(raw);}catch(problem){error(line,problem.message);return;}
  const row=Object.fromEntries(MIXED_TRAINING_COLUMNS.map(column=>[column,text(mapped[column])]));
  let matches=[];
  if(row.matricule)matches=employees.filter(e=>matriculeKey(e.matricule)===matriculeKey(row.matricule));
  else if(row.email)matches=employees.filter(e=>text(e.email).toLowerCase()===row.email.toLowerCase());
  else if(row.nom&&row.prenom)matches=employees.filter(e=>key(e.nom)===key(row.nom)&&key(e.prenom)===key(row.prenom)&&(!row.service||key(e.service)===key(row.service)));
  else{error(line,'Identifiez le salarié par son matricule, son email, ou son nom et son prénom.');return;}
  if(matches.length!==1){error(line,matches.length?'Plusieurs salariés correspondent : renseignez le matricule exact.':'Salarié introuvable : importez d’abord son dossier et vérifiez le matricule (format Texte).');return;}
  const employee=matches[0];
  if(['nom','prenom','service'].some(column=>row[column]&&key(row[column])!==key(employee[column]))||row.email&&row.email.toLowerCase()!==text(employee.email).toLowerCase()){
   error(line,'Les identifiants, le nom ou le service renseignés ne correspondent pas au même salarié.');return;
  }
  row.matricule=text(employee.matricule);
  if(!row.code_formation&&row.intitule_formation){const matches=courses.filter(c=>key(c.title)===key(row.intitule_formation));if(matches.length>1){error(line,'Plusieurs formations portent cet intitulé : renseignez le code exact.');return;}if(matches.length===1)row.code_formation=matches[0].id;}
  const course=courses.find(c=>referenceKey(c.id)===referenceKey(row.code_formation));
  if(course){if(row.intitule_formation&&key(course.title)!==key(row.intitule_formation)){error(line,'Le code et l’intitulé désignent des formations différentes.');return;}row.code_formation=course.id;row.intitule_formation=course.title;}
  row.date_seance=importDate(mapped.date_seance,date1904);row.heure_debut=importTime(mapped.heure_debut);row.heure_fin=importTime(mapped.heure_fin);
  row.date_demande=text(mapped.date_demande)?importDate(mapped.date_demande,date1904):'';
  if(text(mapped.date_demande)&&!row.date_demande){error(line,'Date de demande invalide.');return;}
  row.formation_externe=row.formation_externe||'Non';
  const ref=row.reference_session||automaticReference(row,course);row.reference_session=ref;
  if(ref.length>80){error(line,'La référence de session ne doit pas dépasser 80 caractères.');return;}
  const metadata=JSON.stringify(GROUP_SESSION_COLUMNS.filter(column=>!['reference_session','date_seance','heure_debut','heure_fin'].includes(column)).map(column=>['statut','modalite','formation_externe'].includes(column)?key(row[column]):row[column]));
  let group=groups.get(referenceKey(ref));if(!group){group={ref,metadata,occurrences:new Map(),participants:new Map(),line};groups.set(referenceKey(ref),group);}
  if(group.metadata!==metadata){error(line,'Les informations communes de la session '+ref+' diffèrent. Utilisez une référence distincte pour une autre formation ou session.');return;}
  const occurrence={date:row.date_seance,start:row.heure_debut,end:row.heure_fin},occurrenceKey=trainingOccurrenceKey(occurrence);
  if(!group.occurrences.has(occurrenceKey)){const sessionRow={...row};Object.defineProperty(sessionRow,'__rowNum__',{value:line-1});sessionRows.push(sessionRow);group.occurrences.set(occurrenceKey,occurrence);}
  let participant=group.participants.get(employee.id);
  if(!participant){participant={line,employee,certificateFile:'',attendance:new Map()};group.participants.set(employee.id,participant);}
  if(participant.attendance.has(occurrenceKey)){error(line,'Le même salarié apparaît deux fois pour cette séance de '+ref+'.');return;}
  const allowed=['Présent','Absent','Excusé','À renseigner'],presence=row.presence?allowed.find(value=>key(value)===key(row.presence)):'À renseigner';
  if(!presence){error(line,'Présence invalide : Présent, Absent, Excusé ou À renseigner.');return;}
  if(key(row.statut)!==key('Réalisée')&&presence!=='À renseigner')error(line,'Une formation non réalisée ne peut pas porter de présence confirmée.');
  if(row.certificat_fichier&&participant.certificateFile&&row.certificat_fichier!==participant.certificateFile)error(line,'Plusieurs noms de certificat pour le même salarié et la même session.');
  if(row.certificat_fichier)participant.certificateFile=row.certificat_fichier;
  participant.attendance.set(occurrenceKey,presence);
  entries.push({row:line,employeeId:employee.id,matricule:row.matricule,name:[employee.nom,employee.prenom].filter(Boolean).join(' '),ref,courseId:row.code_formation,title:row.intitule_formation,...occurrence,presence});
 });
 for(const group of groups.values())for(const participant of group.participants.values()){
  if(participant.attendance.size!==group.occurrences.size)error(participant.line,'Séance manquante pour '+participant.employee.matricule+' dans '+group.ref+' : ajoutez une ligne par séance ou utilisez des références distinctes.');
  const row={reference_session:group.ref,matricule:participant.employee.matricule,presence:'À renseigner',certificat_fichier:participant.certificateFile};Object.defineProperty(row,'__rowNum__',{value:participant.line-1});participantRows.push(row);
 }
 const report=analyzeGroupWorkbook(sessionRows,participantRows,employees,courses,existingSessions);
 for(const problem of report.errors)error(problem.row,problem.message);
 for(const group of report.groups){const parsed=groups.get(referenceKey(group.ref));for(const participant of group.participants){const original=parsed.participants.get(participant.employeeId);participant.attendanceByOccurrence=Object.fromEntries(original.attendance);}}
 const employeeCount=new Set(entries.map(entry=>entry.employeeId)).size,courseCount=new Set(entries.map(entry=>entry.courseId||key(entry.title))).size;
 return {...report,errors,entries,employeeCount,courseCount,lineCount:entries.length,format:'mixed'};
}
