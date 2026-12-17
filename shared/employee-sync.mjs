import {employeeFields,importDate,matriculeKey} from './employee-import.mjs';
const text=v=>String(v??'').trim();
const key=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const nameKey=e=>[key(e.nom),key(e.prenom)].sort().join('|');
const email=v=>text(v).toLowerCase();
const emailOK=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const fields=employeeFields.map(f=>f.key);
export function employeeSource(rows,mapping,{firstRow=2,date1904=false}={}){
 if(mapping.matricule===''||mapping.matricule==null)throw Error('Associez la colonne Matricule.');
 const used=Object.values(mapping).filter(v=>v!==''&&v!=null).map(String);
 if(new Set(used).size!==used.length)throw Error('Une colonne ne peut correspondre qu’à un seul champ.');
 if(rows.length>2000)throw Error('Limitez chaque import à 2 000 lignes.');
 return {format:'employees',date1904,tables:[{name:'Salariés',rows:rows.map((row,i)=>({line:firstRow+i,excluded:false,values:Object.fromEntries(fields.filter(k=>mapping[k]!==''&&mapping[k]!=null).map(k=>{const raw=row[Number(mapping[k])];return [k,k==='hireDate'&&typeof raw==='number'?raw:text(raw)];}))})).filter(row=>Object.values(row.values).some(v=>text(v)))}]};
}
export function analyzeEmployeeSync(source,employees){
 const rows=source.tables[0].rows.filter(r=>!r.excluded),known=new Map(employees.map(e=>[matriculeKey(e.matricule),e]));
 const counts=(fn)=>{const out=new Map();for(const row of rows){const k=fn(row.values);if(k)out.set(k,(out.get(k)||0)+1);}return out;};
 const ids=counts(e=>matriculeKey(e.matricule)),mails=counts(e=>email(e.email)),names=counts(e=>e.nom&&e.prenom?nameKey(e):'');
 const entries=rows.map(row=>{
  const values=row.values,e=Object.fromEntries(fields.map(k=>[k,text(values[k])])),mat=matriculeKey(e.matricule),prior=known.get(mat),errors=[],warnings=[];
  const issue=(category,message)=>errors.push({sheet:'Salariés',row:row.line,category,message});
  if(!mat)issue('Identité','Matricule manquant : identifiez la personne.');
  if(mat&&ids.get(mat)>1)issue('Doublon','Matricule répété dans le fichier. Conservez une seule ligne après examen.');
  if(e.email&&mails.get(email(e.email))>1)issue('Doublon','Email salarié répété dans le fichier.');
  if(e.nom&&e.prenom&&names.get(nameKey(e))>1)issue('Identité','Nom et prénom répétés dans le fichier. Vérifiez les homonymes.');
  if(e.email&&employees.some(x=>x.id!==prior?.id&&email(x.email)===email(e.email)))issue('Identité','Cet email appartient à un autre matricule.');
  if(e.nom&&e.prenom&&employees.some(x=>x.id!==prior?.id&&nameKey(x)===nameKey(e)))issue('Identité','Un salarié de même nom et prénom est déjà présent sous un autre matricule.');
  if(prior){
   for(const k of ['nom','prenom'])if(e[k]&&prior[k]&&key(e[k])!==key(prior[k]))issue('Identité','Le '+k+' ne correspond pas au matricule existant. Vérifiez le dossier.');
   // Un matricule seul ne suffit pas à autoriser un changement d'identité.
  }else if(!e.nom||!e.prenom)issue('Identité','Nom et prénom nécessaires pour créer un nouveau passeport.');
  if(e.hireDate){const d=importDate(values.hireDate,source.date1904);if(!d)issue('Autre anomalie','Date d’embauche invalide.');e.hireDate=d;}
  for(const k of ['email','managerEmail']){e[k]=email(e[k]);if(e[k]&&!emailOK(e[k]))issue('Autre anomalie','Adresse email invalide · '+k);}
  if(Object.values(e).some(v=>v.length>500))issue('Autre anomalie','Une valeur dépasse 500 caractères.');
  const patch=Object.fromEntries(fields.filter(k=>k!=='matricule'&&e[k]&&e[k]!==text(prior?.[k])).map(k=>[k,k==='nom'?e[k].toUpperCase():e[k]]));
  if(prior&&e.nom&&key(e.nom)===key(prior.nom))delete patch.nom;
  if(prior&&e.prenom&&key(e.prenom)===key(prior.prenom))delete patch.prenom;
  if(!prior&&!e.service)warnings.push('Service à compléter');
  if(!prior&&!e.hireDate)warnings.push('Date d’embauche à compléter');
  if(!prior&&!e.poste)warnings.push('Poste à compléter');
  const status=errors.length?'review':!prior?'create':Object.keys(patch).length?'update':'unchanged';
  return {row:row.line,employee:e,employeeId:prior?.id,patch,status,errors,warnings};
 });
 return {entries,errors:entries.flatMap(e=>e.errors),creates:entries.filter(e=>e.status==='create').length,updates:entries.filter(e=>e.status==='update').length,unchanged:entries.filter(e=>e.status==='unchanged').length,review:entries.filter(e=>e.status==='review').length,groups:entries.filter(e=>e.status!=='review'),sessionCount:0,participantCount:entries.filter(e=>e.status!=='review').length};
}
export function applyEmployeeSync(doc,report,actor,today){
 const ids=[];
 for(const row of report.entries){
  if(row.status==='create'){
   const e={...row.employee,id:'emp_'+crypto.randomUUID(),nom:row.employee.nom.toUpperCase(),skills:[],baselineStatus:'À compléter',baselineDate:today,baselineAuthor:actor.name,baselineRole:actor.academy||actor.role==='academie'?'Académie':'DCH',baselineNotes:'Bilan d’entrée à compléter.',baselineEvidence:'',createdAt:new Date().toISOString()};
   doc.employees.push(e);ids.push(e.id);
  }else if(row.status==='update'){
   Object.assign(doc.employees.find(e=>e.id===row.employeeId),row.patch);ids.push(row.employeeId);
  }
 }
 return ids;
}
