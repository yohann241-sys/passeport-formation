export const DEFAULT_EMPLOYEE_SERVICES=['Accueil','Admissions et facturation','Call Center','Soins','Laboratoire','Pratique médicale','Imagerie','Qualité','DCH','Walyah Académie','Administration','Opérations','Restauration','Direction générale'];
export const SERVICE_BATCH_LIMIT=5000;
export const cleanServiceLabel=value=>String(value??'').trim().replace(/\s+/g,' ');
export const serviceLabelKey=value=>cleanServiceLabel(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function employeeServiceChoices(doc){
 const choices=new Map();for(const value of [...DEFAULT_EMPLOYEE_SERVICES,...doc.employees.map(e=>e.service)]){const label=cleanServiceLabel(value),key=serviceLabelKey(label);if(label&&!choices.has(key))choices.set(key,label);}
 return [...choices.values()].sort((a,b)=>a.localeCompare(b,'fr'));
}
export function assignEmployeesToService(doc,input,actor){
 const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
 if(!['admin','dch','academie'].includes(actor?.role))fail('Le rattachement aux services est réservé à la DCH, à l’Académie et à l’administration.',403);
 const ids=input?.employeeIds;if(!Array.isArray(ids)||!ids.length||ids.length>SERVICE_BATCH_LIMIT||ids.some(id=>typeof id!=='string'||!id||id.length>150)||new Set(ids).size!==ids.length)fail('Sélectionnez entre 1 et '+SERVICE_BATCH_LIMIT+' salariés distincts.');
 if(typeof input.service!=='string')fail('Renseignez le nom du service.');
 const entered=cleanServiceLabel(input.service);if(!entered||entered.length>160)fail('Le nom du service est obligatoire et limité à 160 caractères.');
 const service=employeeServiceChoices(doc).find(label=>serviceLabelKey(label)===serviceLabelKey(entered))||entered;
 const known=new Map(doc.employees.map(e=>[e.id,e]));if(ids.some(id=>!known.has(id)))fail('Un salarié sélectionné est introuvable. Rechargez les dossiers avant de réessayer.',409);
 const changedIds=ids.filter(id=>known.get(id).service!==service);
 for(const id of changedIds)known.get(id).service=service;
 return {service,employeeIds:[...ids],changedIds};
}
