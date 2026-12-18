import {employeeFields,HR_EMPLOYEE_FIELDS,importDate,matriculeKey,validDate} from './employee-import.mjs';
const text=v=>String(v??'').trim();
const key=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const nameKey=e=>[key(e.nom),key(e.prenom)].sort().join('|');
const email=v=>text(v).toLowerCase();
const emailOK=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const fields=employeeFields.map(f=>f.key);
const hrFields=HR_EMPLOYEE_FIELDS.map(f=>f.key);
const dateFields=['birthDate','hireDate','endDate'];
const has=(obj,k)=>Object.prototype.hasOwnProperty.call(obj,k);
export function employeeSource(rows,mapping,{firstRow=2,date1904=false,identityMode}={}){
 if(mapping.matricule===''||mapping.matricule==null)throw Error('Associez la colonne Matricule.');
 const rh=identityMode==='matricule-rh',allowed=rh?hrFields:fields;
 if(rh&&hrFields.some(k=>mapping[k]===''||mapping[k]==null))throw Error('Associez les 10 colonnes de la norme RH, y compris la date de fin (qui peut rester vide).');
 const used=allowed.map(k=>mapping[k]).filter(v=>v!==''&&v!=null).map(String);
 if(new Set(used).size!==used.length)throw Error('Une colonne ne peut correspondre qu’à un seul champ.');
 if(rows.length>2000)throw Error('Limitez chaque import à 2 000 lignes.');
 return {format:'employees',date1904,...(rh?{identityMode}:{}),tables:[{name:'Salariés',rows:rows.map((row,i)=>({line:firstRow+i,excluded:false,values:Object.fromEntries(allowed.filter(k=>mapping[k]!==''&&mapping[k]!=null).map(k=>{const raw=row[Number(mapping[k])];return [k,dateFields.includes(k)&&typeof raw==='number'?raw:text(raw)];}))})).filter(row=>Object.values(row.values).some(v=>text(v))).filter(row=>!(rh&&['total','totaux','totalgeneral'].includes(key(row.values.matricule))&&Object.entries(row.values).every(([k,v])=>k==='matricule'||!text(v)||k==='nom'&&/^\d+$/.test(text(v)))))}]};
}
export function analyzeEmployeeSync(source,employees){
 const rh=source.identityMode==='matricule-rh';
 const rows=source.tables[0].rows.filter(r=>!r.excluded),known=new Map();
 for(const e of employees){const k=matriculeKey(e.matricule);if(k)known.set(k,[...(known.get(k)||[]),e]);}
 const counts=(fn)=>{const out=new Map();for(const row of rows){const k=fn(row.values);if(k)out.set(k,(out.get(k)||0)+1);}return out;};
 const ids=counts(e=>matriculeKey(e.matricule)),mails=counts(e=>email(e.email)),names=counts(e=>e.nom&&e.prenom?nameKey(e):'');
 const entries=rows.map(row=>{
  const values=row.values,allowed=rh?hrFields:fields,e=Object.fromEntries(allowed.map(k=>[k,text(values[k])])),mat=matriculeKey(e.matricule),matches=known.get(mat)||[],prior=matches.length===1?matches[0]:undefined,errors=[],warnings=[];
  const issue=(category,message)=>errors.push({sheet:'Salariés',row:row.line,category,message});
  if(!mat)issue('Identité','Matricule manquant : identifiez la personne.');
  if(mat&&matches.length>1)issue('Doublon','Plusieurs passeports correspondent à ce matricule.');
  if(mat&&ids.get(mat)>1)issue('Doublon','Matricule répété dans le fichier. Conservez une seule ligne après examen.');
  if(e.email&&mails.get(email(e.email))>1)issue('Doublon','Email salarié répété dans le fichier.');
  if((!rh||!prior)&&e.nom&&e.prenom&&names.get(nameKey(e))>1)issue('Identité','Nom et prénom répétés dans le fichier. Vérifiez les homonymes.');
  if(e.email&&employees.some(x=>x.id!==prior?.id&&email(x.email)===email(e.email)))issue('Identité','Cet email appartient à un autre matricule.');
  if((!rh||!prior)&&e.nom&&e.prenom&&employees.some(x=>x.id!==prior?.id&&nameKey(x)===nameKey(e)))issue('Identité','Un salarié de même nom et prénom est déjà présent sous un autre matricule.');
  if(prior){
   for(const k of ['nom','prenom'])if(e[k]&&prior[k]&&key(e[k])!==key(prior[k])){
    if(rh)warnings.push('Rectification RH du '+k+' sur le même matricule.');
    else issue('Identité','Le '+k+' ne correspond pas au matricule existant. Vérifiez le dossier.');
   }
  }else if(!e.nom||!e.prenom)issue('Identité','Nom et prénom nécessaires pour créer un nouveau passeport.');
  if(rh)for(const k of hrFields.filter(k=>k!=='endDate'&&k!=='matricule'))if(!e[k])issue('Autre anomalie',HR_EMPLOYEE_FIELDS.find(f=>f.key===k).label+' manquant.');
  for(const k of dateFields)if(e[k]){const d=importDate(values[k],source.date1904);if(!d)issue('Autre anomalie',employeeFields.find(f=>f.key===k).label+' invalide.');e[k]=d;}
  const effective=k=>e[k]||text(prior?.[k]);
  const birth=effective('birthDate'),hire=effective('hireDate'),end=rh&&has(values,'endDate')&&!text(values.endDate)&&key(e.contractType)==='cdi'?'':effective('endDate');
  if(validDate(birth)&&validDate(hire)&&birth>hire)issue('Autre anomalie','La date de naissance est postérieure à la date d’entrée.');
  if(validDate(end)&&validDate(hire)&&end<hire)issue('Autre anomalie','La date de fin est antérieure à la date d’entrée.');
  if(rh&&key(e.contractType)==='cdd'&&!text(values.endDate))warnings.push('Date de fin du CDD à compléter.');
  if(!rh)for(const k of ['email','managerEmail']){e[k]=email(e[k]);if(e[k]&&!emailOK(e[k]))issue('Autre anomalie','Adresse email invalide · '+k);}
  if(Object.values(e).some(v=>v.length>500))issue('Autre anomalie','Une valeur dépasse 500 caractères.');
  if(rh&&e.department&&!text(prior?.service)){e.service=e.department;if(!prior)warnings.push('Unité opérationnelle initialisée au département RH, à préciser si nécessaire.');}
  const patch=Object.fromEntries([...allowed,...(rh&&e.service?['service']:[])].filter(k=>k!=='matricule'&&e[k]&&(k==='nom'?e[k].toUpperCase():e[k])!==text(prior?.[k])).map(k=>[k,k==='nom'?e[k].toUpperCase():e[k]]));
  if(rh&&prior&&has(values,'endDate')&&!text(values.endDate)&&key(e.contractType)==='cdi'&&prior.endDate)patch.endDate='';
  if(!rh&&prior&&e.nom&&key(e.nom)===key(prior.nom))delete patch.nom;
  if(!rh&&prior&&e.prenom&&key(e.prenom)===key(prior.prenom))delete patch.prenom;
  if(!prior&&!e.service)warnings.push('Service à compléter');
  if(!prior&&!e.hireDate)warnings.push('Date d’entrée à compléter');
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
   const e={email:'',manager:'',managerEmail:'',service:'',...row.employee,id:'emp_'+crypto.randomUUID(),nom:row.employee.nom.toUpperCase(),skills:[],baselineStatus:'À compléter',baselineDate:today,baselineAuthor:actor.name,baselineRole:actor.academy||actor.role==='academie'?'Académie':'DCH',baselineNotes:'Bilan d’entrée à compléter.',baselineEvidence:'',createdAt:new Date().toISOString()};
   doc.employees.push(e);ids.push(e.id);
  }else if(row.status==='update'){
   Object.assign(doc.employees.find(e=>e.id===row.employeeId),row.patch);ids.push(row.employeeId);
  }
 }
 return ids;
}
