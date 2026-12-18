// Fonctions pures partagées par l'assistant d'import et ses contrôles.
export const HR_EMPLOYEE_FIELDS = [
  {key:'matricule',label:'Matricule',required:true,aliases:['matricule','matr.','matr','id salarié','employee id']},
  {key:'nom',label:'Nom',required:true,aliases:['nom','nom(s)','nom de famille','last name']},
  {key:'prenom',label:'Prénom',required:true,aliases:['prénom','prénom(s)','first name']},
  {key:'civilite',label:'Civilité',aliases:['civilité','sexe','civilite']},
  {key:'birthDate',label:'Date de naissance',aliases:['date naiss.','date naissance','date de naissance','birth date']},
  {key:'contractType',label:'Type de contrat',aliases:['type de contrat','type contrat','contrat']},
  {key:'hireDate',label:'Date d’entrée',required:true,aliases:['date entrée','date d’entrée','dateEmbauche','date embauche','date d’embauche','embauche','hire date']},
  {key:'endDate',label:'Date de fin',aliases:['date de fin','date fin','fin contrat','date fin contrat']},
  {key:'poste',label:'Poste',required:true,aliases:['poste','fonction','intitulé du poste']},
  {key:'department',label:'Département/Service RH',aliases:['département/service','département/service RH','département RH','department RH']},
];
export const employeeFields = [
  ...HR_EMPLOYEE_FIELDS,
  {key:'service',label:'Unité opérationnelle',required:true,aliases:['service','unité opérationnelle','département','department']},
  {key:'email',label:'Email du salarié',aliases:['email','e-mail','courriel','email salarié']},
  {key:'manager',label:'Manager référent',aliases:['manager','responsable','manager référent']},
  {key:'managerEmail',label:'Email du manager',aliases:['managerEmail','email manager','email du manager','courriel manager']},
];
const normalized=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export const matriculeKey=v=>String(v??'').trim().toLocaleLowerCase('fr');
export function suggestMapping(headers,{rh=false}={}){
 const mapping=Object.fromEntries((rh?HR_EMPLOYEE_FIELDS:employeeFields).map(f=>[f.key,String(headers.findIndex(h=>[f.key,...f.aliases,...(rh&&f.key==='department'?['département','service','department']:[])].some(a=>normalized(a)===normalized(h))))]).map(([k,v])=>[k,v==='-1'?'':v]));
 if(!rh&&mapping.department===mapping.service)mapping.department='';
 return mapping;
}

export function employeeHeaderIndex(data){
  const index=data.findIndex(row=>{const m=suggestMapping(row);return ['matricule','nom','prenom'].every(k=>m[k]!==''&&m[k]!=null);});
  return index<0?data.findIndex(row=>row.some(v=>String(v??'').trim())):index;
}
export function isOfficialHRHeader(headers){
  const m=suggestMapping(headers,{rh:true});
  return HR_EMPLOYEE_FIELDS.every(f=>m[f.key]!==''&&m[f.key]!=null);
}
export function validDate(value){return /^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T12:00:00Z'))&&new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;}
export function importDate(value,date1904=false){
  if(value instanceof Date)return Number.isNaN(+value)?'':value.toISOString().slice(0,10);
  if(typeof value==='number'){
    const serial=Math.floor(value);
    if(serial<0||serial>100000||!date1904&&serial===60)return '';
    const date=new Date(Date.UTC(date1904?1904:1899,date1904?0:11,date1904?1:31)+(serial-(date1904||serial<60?0:1))*86400000).toISOString().slice(0,10);
    return validDate(date)?date:'';
  }
  const raw=String(value??'').trim();
  const fr=/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(raw);
  const date=fr?`${fr[3]}-${fr[2].padStart(2,'0')}-${fr[1].padStart(2,'0')}`:raw;
  return validDate(date)?date:'';
}
export function analyzeEmployees(rows,mapping,existing=[],{firstRow=2,date1904=false}={}){
  if(rows.length>2000)throw Error('Limitez chaque import à 2 000 lignes.');
  const missing=employeeFields.filter(f=>f.required&&(mapping[f.key]===''||mapping[f.key]==null));
  if(missing.length)throw Error('Associez les colonnes obligatoires : '+missing.map(f=>f.label).join(', ')+'.');
  const mapped=Object.values(mapping).filter(v=>v!==''&&v!=null).map(String);
  if(new Set(mapped).size!==mapped.length)throw Error('Une colonne ne peut être associée qu’à un seul champ.');
  const known=new Set(existing.map(e=>matriculeKey(e.matricule))),seen=new Set(),entries=[];
  const emailOK=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
  rows.forEach((row,index)=>{
    if(!row.some(v=>String(v??'').trim()))return;
    const employee=Object.fromEntries(employeeFields.map(f=>[f.key,mapping[f.key]===''||mapping[f.key]==null?'':String(row[Number(mapping[f.key])]??'').trim()]));
    const errors=[],warnings=[],key=matriculeKey(employee.matricule);
    for(const f of employeeFields.filter(f=>f.required&&f.key!=='hireDate'))if(!employee[f.key])errors.push(f.label+' manquant');
    const dateValue=mapping.hireDate===''?'':row[Number(mapping.hireDate)];
    employee.hireDate=importDate(dateValue,date1904);
    if(!employee.hireDate)errors.push('Date d’embauche invalide (AAAA-MM-JJ ou JJ/MM/AAAA)');
    employee.email=employee.email.toLowerCase();employee.managerEmail=employee.managerEmail.toLowerCase();
    for(const [k,label] of [['email','Email salarié'],['managerEmail','Email manager']])if(employee[k]&&!emailOK(employee[k]))errors.push(label+' invalide');
    if(!employee.managerEmail)warnings.push('Email manager absent : affectation à compléter pour le suivi d’équipe');
    if(Object.values(employee).some(v=>v.length>500))errors.push('Une valeur dépasse 500 caractères');
    let status=errors.length?'error':'ready';
    if(key&&known.has(key)){status='duplicate';warnings.push('Matricule déjà présent : dossier existant conservé');}
    else if(key&&seen.has(key)){status='error';errors.push('Matricule répété dans ce fichier');}
    if(key)seen.add(key);
    entries.push({row:firstRow+index,employee,status,errors,warnings});
  });
  return {entries,candidates:entries.filter(e=>e.status==='ready').map(e=>e.employee),ready:entries.filter(e=>e.status==='ready').length,errors:entries.filter(e=>e.status==='error').length,duplicates:entries.filter(e=>e.status==='duplicate').length,warnings:entries.filter(e=>e.status==='ready'&&e.warnings.length).length};
}
