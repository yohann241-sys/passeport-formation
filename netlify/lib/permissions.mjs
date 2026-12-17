import {actorFor,roleFor,isOwner} from './domain.mjs';
import {employeeServiceGroups,serviceLabelKey} from '../../shared/employee-service.mjs';
import {randomUUID} from 'node:crypto';

const lower=v=>String(v||'').trim().toLowerCase();
const fail=(message,status=403)=>{throw Object.assign(Error(message),{status})};
const profiles=['academie','admin','dch','formateur','direction','manager','collaborateur'];
const canDelete=profile=>['academie','admin','dch'].includes(profile);
const entry=(doc,id)=>doc.academyData?.permissions?.find(x=>x.id===id);

function identityProfile(user){
 const role=roleFor(user);
 if(!role)return '';
 if(role==='academie')return 'formateur';
 return actorFor(user).academy?'academie':role;
}

// L'identité provient exclusivement du serveur. Les droits du Passeport sont
// relus à chaque requête, indépendamment de la durée de validité du jeton.
export function effectiveActor(doc,user){
 const rule=isOwner(user)?null:entry(doc,user.id);
 if(!rule)return actorFor(user);
 if(rule.suspended)fail('Votre accès au Passeport est suspendu. Contactez l’Académie.',423);
 if(!profiles.includes(rule.profile)||lower(user.email)!==rule.email)fail('Votre accès doit être vérifié par l’Académie.',423);
 const actor=actorFor({...user,roles:[rule.profile]});
 actor.canDelete=actor.academy||canDelete(rule.profile)&&rule.canDelete===true;
 return actor;
}

function describe(doc,user,actor){
 const email=lower(user.email),source=identityProfile(user),owner=isOwner(user);
 const rule=owner?null:entry(doc,user.id);
 const profile=rule?.profile??source;
 const grants=(doc.academyData?.grants||[]).filter(g=>g.emails.includes(email));
 return {id:user.id,email,name:String(user.name||user.userMetadata?.full_name||''),source,profile,
  self:user.id===actor.id,owner,managed:!!rule,suspended:!!rule?.suspended,changedEmail:!!rule&&email!==rule.email,
  canDelete:profile==='academie'||canDelete(profile)&&(rule?rule.canDelete===true:true),
  services:grants.map(g=>g.service),fixed:!!doc.academyData?.managedEmails?.includes(email)||!!grants.length};
}
function requireSuper(actor){
 if(actor.role!=='admin'||!actor.academy)fail('Gestion des droits réservée aux super administrateurs de l’Académie.');
}
export async function listAccounts(directory,doc,actor){
 requireSuper(actor);
 const users=new Map();
 try{
  for(let page=1;page<=100;page++){
   const part=await directory.listUsers({page,perPage:100});
   if(!part.length)break;
   const count=users.size;
   for(const u of part)if(u.id&&u.email)users.set(u.id,describe(doc,u,actor));
   if(users.size===count)break;
   if(page===100)throw Error('Annuaire trop volumineux');
  }
 }catch{fail('Annuaire Netlify Identity indisponible. Rechargez la liste dans un instant.',503);}
 return [...users.values()].sort((a,b)=>a.email.localeCompare(b.email,'fr'));
}

function setServices(data,doc,email,services){
 const groups=employeeServiceGroups(doc).filter(g=>!g.unassigned);
 if(!Array.isArray(services)||services.some(s=>typeof s!=='string'||!groups.some(g=>g.service===s)))fail('Choisissez des services existants.',422);
 const keys=new Set(services.map(serviceLabelKey));
 data.managedEmails=[...new Set([...(data.managedEmails||[]),email])];
 data.grants??=[];
 for(const g of data.grants)g.emails=g.emails.filter(e=>e!==email);
 for(const group of groups){
  const key=serviceLabelKey(group.service);
  if(!keys.has(key))continue;
  let g=data.grants.find(x=>x.key===key);
  if(!g){
   // Un ajout par compte ne doit pas retirer les anciens rattachements individuels de ses collègues.
   g={key,service:group.service,emails:[],includeIndividual:true};
   data.grants.push(g);
  }
  if(g.emails.length>=20)fail('Ce service compte déjà 20 responsables.',422);
  g.emails.push(email);
 }
}
export async function changeAccess(directory,doc,actor,command){
 requireSuper(actor);
 if(!command||typeof command.id!=='string'||!command.id||command.id===actor.id)fail('Vous ne pouvez pas modifier votre propre accès.');
 let user;
 try{user=await directory.getUser(command.id);}catch{fail('Impossible de vérifier ce compte dans Netlify Identity. Actualisez la liste.',409);}
 if(!user?.email||user.id!==command.id||lower(user.email)!==command.email)fail('Le compte a changé. Rechargez les utilisateurs.',409);
 if(isOwner(user)||user.id===actor.id||lower(user.email)===actor.email)fail('Ce compte est protégé.');
 const before=describe(doc,user,actor);
 if(command.previous!==before.profile||command.wasSuspended!==before.suspended)fail('Les droits ont changé. Rechargez les utilisateurs.',409);
 const next=structuredClone(doc),data=next.academyData??={};
 const at=new Date().toISOString();
 const updated={id:user.id,email:before.email,profile:before.profile,canDelete:before.canDelete,suspended:before.suspended,at,by:actor.id};
 if(command.action==='suspend'){
  if(before.suspended)fail('Compte déjà suspendu.',422);
  updated.suspended=true;
 }else if(command.action==='save'){
  if(!profiles.includes(command.profile))fail('Choisissez un profil autorisé.',422);
  if(command.profile==='academie'&&command.confirmSuper!==true)fail('Confirmez explicitement les droits de super administrateur.',422);
  updated.profile=command.profile;
  updated.canDelete=updated.profile==='academie'||canDelete(updated.profile)&&command.canDelete===true;
  updated.suspended=false;
  if(command.profile==='manager'){
   if(command.services!==null)setServices(data,next,before.email,command.services);
   else if(before.fixed)fail('Sélectionnez les services de ce manager.',422);
  }else if(before.profile==='manager'&&before.fixed)setServices(data,next,before.email,[]);
 }else fail('Action de gestion des droits invalide.',422);
 data.permissions=(data.permissions||[]).filter(x=>x.id!==updated.id);
 data.permissions.push(updated);
 const after=describe(next,user,actor);
 const summary=u=>({profile:u.profile,canDelete:u.canDelete,suspended:u.suspended,services:u.services,fixed:u.fixed});
 data.rightsHistory=[...(data.rightsHistory||[]),{id:randomUUID(),at,author:actor.email,email:before.email,before:summary(before),after:summary(after)}].slice(-500);
 return next;
}
