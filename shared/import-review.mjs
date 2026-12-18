import {analyzeEmployeeSync,applyEmployeeSync} from './employee-sync.mjs';
import {analyzeMixedTrainingRows} from './mixed-training-import.mjs';
import {analyzeGroupWorkbook,addGroupTrainings} from './group-training.mjs';

const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const required=(value,label,max=2000)=>{if(typeof value!=='string'||!value.trim()||value.length>max)fail('Champ invalide : '+label);return value.trim();};
const bytes=value=>{let size=0;for(const char of JSON.stringify(value)){const code=char.codePointAt(0);size+=code<128?1:code<2048?2:code<65536?3:4;}return size;};
export const canReviewImports=actor=>['admin','dch','academie'].includes(actor?.role);
export function validateImportSource(source){
 if(!source||!['mixed','group','employees'].includes(source.format)||typeof source.date1904!=='boolean'||!Array.isArray(source.tables))fail('Source d’import invalide.');
 if(source.identityMode!==undefined&&(source.format!=='employees'||source.identityMode!=='matricule-rh'))fail('Mode d’identité invalide.');
 const names=source.tables.map(table=>table?.name);
 if(source.format==='employees'&&(names.length!==1||names[0]!=='Salariés')||source.format==='mixed'&&(names.length!==1||!['Formations','Import'].includes(names[0]))||source.format==='group'&&(names.length!==2||!names.includes('Sessions')||!names.includes('Participants')))fail('Feuilles d’import invalides.');
 for(const table of source.tables){
  if(!Array.isArray(table.rows)||table.rows.length>2000)fail('Limitez chaque feuille à 2 000 lignes.');
  const lines=new Set();for(const row of table.rows){
   if(!row||!Number.isInteger(row.line)||row.line<2||row.line>2100||lines.has(row.line)||typeof row.excluded!=='boolean')fail('Lignes d’import invalides.');lines.add(row.line);
   validateImportValues(row.values);
   if(row.originalValues!==undefined)validateImportValues(row.originalValues);
   if(row.reason!==undefined&&(typeof row.reason!=='string'||row.reason.length>1000))fail('Motif de correction invalide.');
  }
 }
 if(bytes(source)>2*1024*1024)fail('Le fichier de travail dépasse 2 Mo de données : répartissez les lignes en plusieurs lots.');
 return source;
}
function validateImportValues(values){
 if(!values||typeof values!=='object'||Array.isArray(values)||Object.keys(values).length>51)fail('Colonnes d’import invalides.');
 for(const [key,value] of Object.entries(values))if(!key||key.length>100||key==='__rowNum__'||key==='__proto__'||!['string','number','boolean'].includes(typeof value)||typeof value==='string'&&value.length>4000||typeof value==='number'&&!Number.isFinite(value))fail('Valeur d’import invalide.');
}
export function analyzeImportSource(source,employees,courses,sessions=[],records=[]){
 validateImportSource(source);
 if(source.format==='employees')return analyzeEmployeeSync(source,employees);
 const rows=name=>source.tables.find(table=>table.name===name).rows.filter(row=>!row.excluded).map(row=>{const values={...row.values};Object.defineProperty(values,'__rowNum__',{value:row.line-1});return values;});
 const options={date1904:source.date1904};
 const report=source.format==='mixed'?analyzeMixedTrainingRows(rows(source.tables[0].name),employees,courses,sessions,{...options,sheetName:source.tables[0].name}):analyzeGroupWorkbook(rows('Sessions'),rows('Participants'),employees,courses,sessions,options);
 const schedule=records.filter(record=>record.decision!=='Refusée'&&record.sessionId).map(record=>({...record,session:sessions.find(session=>session.id===record.sessionId)})).filter(record=>record.session&&record.session.status!=='Annulée');
 const norm=value=>String(value??'').trim().toLowerCase(),signature=occurrences=>JSON.stringify(occurrences.map(o=>o.date+'T'+o.start+'-'+o.end).sort());
 for(const group of report.groups)for(const participant of group.participants){
  const collision=schedule.find(record=>record.employeeId===participant.employeeId&&record.session.occurrences.some(a=>group.occurrences.some(b=>a.date===b.date&&a.start<b.end&&a.end>b.start)));
  if(collision){
   const duplicate=(group.courseId?collision.courseId===group.courseId:!collision.courseId&&norm(collision.title)===norm(group.title))&&signature(collision.session.occurrences)===signature(group.occurrences),employee=employees.find(e=>e.id===participant.employeeId);
   const entry=report.entries?.find(entry=>norm(entry.ref)===norm(group.ref)&&entry.employeeId===participant.employeeId),participantRow=source.format==='group'?rows('Participants').find(row=>norm(row.reference_session)===norm(group.ref)&&norm(row.matricule)===norm(employee?.matricule)):null;
   report.errors.push({sheet:source.format==='mixed'?source.tables[0].name:'Participants',row:entry?.row||(participantRow?.__rowNum__??0)+1,message:duplicate?'Salarié déjà inscrit aux mêmes séances de cette formation.':'Conflit de planning pour '+employee?.matricule+' : vérifiez les dates avant import.'});
  }
  schedule.push({employeeId:participant.employeeId,courseId:group.courseId,title:group.title,session:{occurrences:group.occurrences}});
 }
 return {...report,errors:report.errors.map(issue=>({...issue,category:/deux fois|doubl|répété|déjà.*import|déjà inscrit/i.test(issue.message)?'Doublon':/salarié|matricule|identifi|correspond|prénom|homonyme|tronqu|email|\bnom\b/i.test(issue.message)?'Identité':'Autre anomalie'}))};
}
export function validateImportReviews(doc){
 doc.importReviews??=[];
 if(!Array.isArray(doc.importReviews)||doc.importReviews.length>100||new Set(doc.importReviews.map(batch=>batch?.id)).size!==doc.importReviews.length)fail('Dossiers d’import invalides.');
 for(const batch of doc.importReviews){
  for(const field of ['id','name','createdAt','createdBy','createdById','updatedAt'])required(batch[field],field,200);
  if(!['À examiner','Importé','Classé sans suite'].includes(batch.status)||!Array.isArray(batch.history)||batch.history.length>100)fail('Statut ou historique d’examen invalide.');
  validateImportSource(batch.source);
  for(const event of batch.history)for(const field of ['at','by','actorId','action','detail'])required(event[field],field,2000);
 }
 if(bytes(doc.importReviews)>8*1024*1024)fail('L’espace d’examen dépasse sa limite de taille.');
 return doc.importReviews;
}

// Appelé dans une transaction serveur. L’analyse est refaite sur les salariés,
// le catalogue et les sessions actuels avant toute inscription au passeport.
export function processImportReview(doc,input,actor,today,official=[]){
 if(!canReviewImports(actor))fail('L’examen des imports est réservé à la DCH, à l’Académie et à l’administration.',403);
 if(!input||typeof input!=='object')fail('Action d’examen invalide.');
 doc.importReviews??=[];const at=new Date().toISOString();let batch;
 const event=(action,detail)=>{batch.history.push({at,by:actor.name,actorId:actor.id,action,detail});batch.history=batch.history.slice(-100);batch.updatedAt=at;};
 if(input.action==='sync-employees'){
  const name=required(input.name,'nom du fichier',180),source=structuredClone(validateImportSource(input.source));
  if(source.format!=='employees'||source.tables[0].rows.some(r=>r.excluded)||!source.tables[0].rows.length)fail('Fichier de salariés invalide.');
  const report=analyzeEmployeeSync(source,doc.employees);
  const needsReview=new Set(report.entries.filter(e=>e.status==='review').map(e=>e.row));
  const remaining=source.tables[0].rows.filter(r=>needsReview.has(r.line));
  const previous=doc.importReviews.find(b=>b.status==='À examiner'&&b.source.format==='employees'&&b.name===name&&b.source.identityMode===source.identityMode&&JSON.stringify(b.source.tables[0].rows)===JSON.stringify(remaining));
  if(remaining.length&&!previous&&doc.importReviews.length>=100)fail('Limite de dossiers d’examen atteinte.');
  const employeeIds=applyEmployeeSync(doc,report,actor,today);
  if(remaining.length&&!previous){
   source.tables[0].rows=remaining;
   for(const r of remaining){delete r.originalValues;delete r.reason;delete r.editedAt;delete r.editedBy;}
   batch={id:'import_'+crypto.randomUUID(),name,status:'À examiner',source,createdAt:at,createdBy:actor.name,createdById:actor.id,updatedAt:at,history:[]};
   doc.importReviews.push(batch);event('Synchronisation partielle',remaining.length+' ligne(s) à examiner. Les lignes fiables ont été intégrées.');
  }
  validateImportReviews(doc);
  return {name,id:batch?.id||previous?.id,employeeIds,stats:{creates:report.creates,updates:report.updates,unchanged:report.unchanged,review:report.review}};
 }else if(input.action==='save'){
  const name=required(input.name,'nom du fichier',180),source=structuredClone(validateImportSource(input.source));
  if(doc.importReviews.length>=100)fail('Limite de 100 dossiers d’examen atteinte.');
  if(doc.importReviews.some(item=>item.status==='À examiner'&&item.name===name&&JSON.stringify(item.source)===JSON.stringify(source)))fail('Ce fichier est déjà conservé dans À examiner.');
  if(!source.tables.some(table=>table.rows.length))fail('Le fichier ne contient aucune ligne.');
  // Les champs de traitement restent définis exclusivement par le serveur.
  for(const table of source.tables)for(const row of table.rows){if(row.excluded)fail('Un nouvel import ne peut pas contenir de ligne déjà écartée.');delete row.originalValues;delete row.reason;delete row.editedAt;delete row.editedBy;}
  batch={id:'import_'+crypto.randomUUID(),name,status:'À examiner',source,createdAt:at,createdBy:actor.name,createdById:actor.id,updatedAt:at,history:[]};doc.importReviews.push(batch);event('Conservation','Fichier conservé pour examen manuel.');
 }else{
  batch=doc.importReviews.find(item=>item.id===input.id);if(!batch)fail('Dossier d’examen introuvable.',404);
  if(input.action==='reopen'){
   if(batch.status!=='Classé sans suite')fail('Seul un dossier classé peut être rouvert.');
   const reason=required(input.reason,'motif de réouverture',1000);batch.status='À examiner';event('Réouverture',reason);
  }else{
   if(batch.status!=='À examiner')fail('Ce dossier est déjà traité.');
   if(input.action==='edit'){
    const table=batch.source.tables.find(table=>table.name===input.sheet),row=table?.rows.find(row=>row.line===input.line);if(!row)fail('Ligne d’examen introuvable.',404);
    const reason=required(input.reason,'motif de correction',1000);validateImportValues(input.values);if(typeof input.excluded!=='boolean')fail('Précisez si la ligne est écartée.');
    row.originalValues??=structuredClone(row.values);row.values=structuredClone(input.values);row.excluded=input.excluded;row.reason=reason;row.editedAt=at;row.editedBy=actor.name;
    event(input.excluded?'Ligne écartée':'Ligne corrigée',input.sheet+' · ligne '+input.line+' · '+reason);
   }else if(input.action==='close'){
    const reason=required(input.reason,'motif de classement',1000);batch.status='Classé sans suite';event('Classement',reason);
   }else if(input.action==='import'){
    const report=analyzeImportSource(batch.source,doc.employees,[...official,...doc.courses],doc.sessions,doc.records);
    if(report.errors.length)fail('Ce dossier contient encore '+report.errors.length+' anomalie(s). Corrigez ou écartez les lignes concernées.');
    if(!report.groups.length)fail('Aucune ligne à importer. Classez le dossier sans suite si toutes les lignes ont été écartées.');
    if(batch.source.format==='employees'){
     batch.employeeIds=applyEmployeeSync(doc,report,actor,today);batch.status='Importé';batch.importedAt=at;batch.importedBy=actor.name;
     event('Import validé',report.creates+' créé(s), '+report.updates+' actualisé(s), '+report.unchanged+' inchangé(s).');
     validateImportReviews(doc);return batch;
    }
    const result=addGroupTrainings(doc,report.groups,actor,today,official);batch.status='Importé';batch.importedAt=at;batch.importedBy=actor.name;batch.sessionIds=result.map(item=>item.sessionId);
    event('Import validé',result.length+' session(s) et '+result.reduce((sum,item)=>sum+item.participants,0)+' inscription(s) enregistrées après examen.');
   }else fail('Action d’examen inconnue.');
  }
 }
 validateImportReviews(doc);return batch;
}
