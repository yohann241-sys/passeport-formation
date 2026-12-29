import {serviceLabelKey} from '../../shared/employee-service.mjs';
const lower=s=>String(s||'').trim().toLowerCase();
export function managersFor(doc,e){
 if(!e)return [];
 const grants=doc.academyData?.grants||[];
 const service=grants.find(g=>g.key===serviceLabelKey(e.service));
 const personal=doc.academyData?.managerEmployeeGrants||[],serviceEmails=(service?.emails||[]).filter(email=>!personal.some(g=>g.email===email));
 const explicit=personal.filter(g=>g.employeeIds.includes(e.id)).map(g=>g.email);
 if(service&&!service.includeIndividual)return [...new Set([...serviceEmails,...explicit])];
 const address=lower(e.managerEmail);
 // Une affectation explicite remplace les anciens rattachements individuels.
 const assigned=[...new Set([...serviceEmails,...explicit])];
 return address&&!doc.academyData?.managedEmails?.includes(address)&&!grants.some(g=>g.emails.includes(address))?[...assigned,address]:assigned;
}
export function inScope(doc,actor,e){
 const email=lower(actor.email);
 if(!email||!e)return false;
 return actor.role==='manager'?managersFor(doc,e).includes(email):actor.role==='collaborateur'&&lower(e.email)===email;
}
