import {actorFor,roleFor,isOwner,validateDocument} from './domain.mjs';
import {employeeServiceGroups,serviceLabelKey} from '../../shared/employee-service.mjs';
import {randomUUID} from 'node:crypto';
import {getIdentityConfig} from '@netlify/identity';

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
 if(!rule){const actor=actorFor(user);if(actor.role==='collaborateur')fail('Le Passeport est réservé aux responsables habilités, à l’Académie et à la Direction.');return actor;}
 if(rule.suspended)fail('Votre accès au Passeport est suspendu. Contactez l’Académie.',423);
 if(!profiles.includes(rule.profile)||lower(user.email)!==rule.email)fail('Votre accès doit être vérifié par l’Académie.',423);
 const actor=actorFor({...user,name:rule.name||user.name,roles:[rule.profile]});
 if(actor.role==='collaborateur')fail('Le Passeport est réservé aux responsables habilités, à l’Académie et à la Direction.');
 actor.canDelete=actor.academy||canDelete(rule.profile)&&rule.canDelete===true;
 return actor;
}

function describe(doc,user,actor){
 const email=lower(user.email),source=identityProfile(user),owner=isOwner(user);
 const rule=owner?null:entry(doc,user.id);
 const profile=rule?.profile??source;
 const grants=(doc.academyData?.grants||[]).filter(g=>g.emails.includes(email));
 const individual=(doc.academyData?.managerEmployeeGrants||[]).find(g=>g.email===email);
 const status=rule?.suspended?'suspended':user.confirmedAt||user.lastSignInAt?'active':user.invitedAt||rule?.invitedAt?'invited':'unverified';
 return {id:user.id,email,name:String(rule?.name||user.name||user.userMetadata?.full_name||''),source,profile,status,invitedAt:user.invitedAt||rule?.invitedAt||'',
  self:user.id===actor.id,owner,managed:!!rule,suspended:!!rule?.suspended,changedEmail:!!rule&&email!==rule.email,
  canDelete:profile==='academie'||canDelete(profile)&&(rule?rule.canDelete===true:true),
  services:grants.map(g=>g.service),employeeIds:individual?.employeeIds||[],scopeMode:individual?'employees':grants.length||doc.academyData?.managedEmails?.includes(email)?'services':'legacy',fixed:!!doc.academyData?.managedEmails?.includes(email)||!!grants.length};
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
 data.managerEmployeeGrants=(data.managerEmployeeGrants||[]).filter(g=>g.email!==email);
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
function setEmployeeGrants(data,doc,email,ids){
 if(!Array.isArray(ids)||ids.some(id=>typeof id!=='string'||!doc.employees.some(e=>e.id===id))||new Set(ids).size!==ids.length)fail('Sélectionnez des salariés existants et distincts.',422);
 setServices(data,doc,email,[]);
 data.managerEmployeeGrants.push({email,employeeIds:ids});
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
 const previousRule=entry(doc,user.id);
 const updated={...(previousRule?.name?{name:previousRule.name}:{}),...(previousRule?.invitedAt?{invitedAt:previousRule.invitedAt}:{}),id:user.id,email:before.email,profile:before.profile,canDelete:before.canDelete,suspended:before.suspended,at,by:actor.id};
 if(command.action==='suspend'){
  if(before.suspended)fail('Compte déjà suspendu.',422);
  updated.suspended=true;
 }else if(command.action==='save'){
  if(!profiles.includes(command.profile)||command.profile==='collaborateur')fail('Choisissez un profil autorisé.',422);
  if(command.profile==='academie'&&command.confirmSuper!==true)fail('Confirmez explicitement les droits de super administrateur.',422);
  updated.profile=command.profile;
  updated.canDelete=updated.profile==='academie'||canDelete(updated.profile)&&command.canDelete===true;
  updated.suspended=false;
  if(command.profile==='manager'){
   if(command.employeeIds!=null){if(command.services!=null)fail('Choisissez un seul mode d’affectation.',422);setEmployeeGrants(data,next,before.email,command.employeeIds);}
   else if(command.services!==null)setServices(data,next,before.email,command.services);
   else if(before.fixed)fail('Sélectionnez les services de ce manager.',422);
  }else if(before.profile==='manager'&&before.fixed)setServices(data,next,before.email,[]);
 }else fail('Action de gestion des droits invalide.',422);
 data.permissions=(data.permissions||[]).filter(x=>x.id!==updated.id);
 data.permissions.push(updated);
 const after=describe(next,user,actor);
 const summary=u=>({profile:u.profile,canDelete:u.canDelete,suspended:u.suspended,services:u.services,employeeIds:u.employeeIds,scopeMode:u.scopeMode,fixed:u.fixed});
 data.rightsHistory=[...(data.rightsHistory||[]),{id:randomUUID(),at,author:actor.email,email:before.email,before:summary(before),after:summary(after)}].slice(-500);
 return next;
}

// Le SDK fournit la configuration serveur de l'annuaire, et GoTrue expose POST /invite.
// Le jeton reste entièrement dans le contexte de la fonction Netlify.
export async function inviteIdentityUser(email,{getConfig=getIdentityConfig,fetcher=fetch}={}){
 const config=getConfig(),token=config?.token;
 let url;
 try{url=new URL(String(config?.url||'').replace(/\/+$/,'')+'/invite');}catch{fail('Configuration Identity indisponible.',503);}
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||!token)fail('Le service d’invitation Netlify Identity est indisponible.',503);
 let response;
 try{response=await fetcher(url.href,{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({email})});}
 catch{fail('Le service d’invitation n’a pas confirmé l’envoi. Actualisez la liste avant de réessayer.',503);}
 if(!response.ok){
  if([409,422].includes(response.status))fail('Netlify a refusé cette invitation. Vérifiez l’adresse et actualisez la liste des comptes.',422);
  if(response.status===429)fail('Trop d’invitations envoyées. Réessayez plus tard.',429);
  fail('Netlify Identity n’a pas accepté l’invitation. Vérifiez la configuration des invitations ou actualisez la liste.',503);
 }
 // Certains déploiements renvoient le compte, d’autres une réponse vide.
 const body=await response.json().catch(()=>null);
 const user=body?.data||body;
 return user?.id&&lower(user.email)===email?{id:String(user.id),email:lower(user.email)}:null;
}

export async function inviteAccount(directory,doc,actor,command){
 requireSuper(actor);
 if(!command||command.action!=='invite')fail('Action d’invitation invalide.',422);
 const email=lower(command.email);
 if(typeof command.email!=='string'||email.length>254||!/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email)||/[\x00-\x1f\x7f]/.test(email))fail('Renseignez une adresse email valide.',422);
 if(email===lower(actor.email)||isOwner({id:'protected',email}))fail('Ce compte est protégé.');
 if(!profiles.includes(command.profile)||command.profile==='collaborateur')fail('Choisissez un profil autorisé.',422);
 if(command.profile==='academie'&&command.confirmSuper!==true)fail('Confirmez explicitement les droits de super administrateur.',422);
 if(command.profile==='manager'&&!(Array.isArray(command.employeeIds)&&command.employeeIds.length)&&!(Array.isArray(command.services)&&command.services.length))fail('Cochez au moins un salarié ou un service pour le manager.',422);
 if(command.employeeIds!=null&&(command.profile!=='manager'||command.services!=null))fail('Choisissez un seul mode d’affectation, réservé au manager.',422);
 if(command.profile!=='manager'&&command.services!=null&&(!Array.isArray(command.services)||command.services.length))fail('Le périmètre par service est réservé aux managers.',422);
 if(typeof command.name!=='string'||command.name.length>220||/[\x00-\x1f\x7f]/.test(command.name))fail('Renseignez un nom valide.',422);
 if(command.employeeId!=null&&(typeof command.employeeId!=='string'||command.employeeId.length>150))fail('Salarié invalide.',422);

 const next=structuredClone(doc),data=next.academyData??={};
 const employee=command.employeeId?next.employees.find(e=>e.id===command.employeeId):null;
 if(command.employeeId&&!employee)fail('Ce salarié n’est plus dans le registre. Rechargez les dossiers.',422);
 if(command.profile==='collaborateur'&&!employee)fail('Sélectionnez le salarié titulaire de ce passeport.',422);
 if(next.employees.some(e=>e.id!==employee?.id&&lower(e.email)===email))fail('Cette adresse est déjà rattachée à un autre salarié. Sélectionnez le bon dossier.',422);
 let name=command.name.trim();
 if(employee){
  if(employee.email&&lower(employee.email)!==email)fail('Cette fiche possède déjà une autre adresse. Corrigez-la dans le dossier salarié avant de créer un accès.',422);
  name=[employee.prenom,employee.nom].filter(Boolean).join(' ').trim();
  employee.email=email;
 }
 if(!name||name.length>220)fail('Renseignez le nom et le prénom du nouvel utilisateur.',422);
 // Prévalider les droits et les fiches avant de déclencher un email externe.
 if(command.profile==='manager'){if(command.employeeIds!=null)setEmployeeGrants(data,next,email,command.employeeIds);else setServices(data,next,email,command.services);}
 validateDocument(next);
 const accounts=await listAccounts(directory,doc,actor);
 if(accounts.some(a=>a.email===email))fail('Ce compte existe déjà. Actualisez la liste puis utilisez « Gérer les droits ».',422);
 if(typeof directory.inviteUser!=='function')fail('L’invitation de comptes Identity est indisponible.',503);

 let invited;
 try{invited=await directory.inviteUser(email);}catch(error){
  if(error.status)throw error;
  fail('L’invitation n’a pas été confirmée. Actualisez la liste avant de réessayer.',503);
 }
 // Le compte vient d’être invité sans rôle Identity ni mot de passe. Vérifier son
 // identifiant réel avant d’attribuer les droits, même si /invite renvoie 204.
 let user;
 try{
  if(invited?.id&&lower(invited.email)===email)user=await directory.getUser(invited.id);
  else{
   const matches=(await listAccounts(directory,doc,actor)).filter(a=>a.email===email);
   if(matches.length===1)user=await directory.getUser(matches[0].id);
  }
 }catch{}
 if(!user?.id||typeof user.id!=='string'||user.id.length>150||lower(user.email)!==email||isOwner(user)||user.id===actor.id||entry(doc,user.id))fail('Invitation acceptée par Netlify, mais le compte n’a pas encore pu être confirmé. Actualisez la liste et vérifiez ses droits.',503);
 const at=new Date().toISOString();
 const rule={id:user.id,email,name,profile:command.profile,canDelete:command.profile==='academie'||canDelete(command.profile)&&command.canDelete===true,suspended:false,invitedAt:at,at,by:actor.id};
 data.permissions=[...(data.permissions||[]),rule];
 const summary=u=>({profile:u.profile,canDelete:u.canDelete,suspended:u.suspended,services:u.services,employeeIds:u.employeeIds,scopeMode:u.scopeMode,fixed:u.fixed});
 const after=describe(next,user,actor);
 data.rightsHistory=[...(data.rightsHistory||[]),{id:randomUUID(),at,author:actor.email,email,action:'invite',before:{profile:'',canDelete:false,suspended:false,services:[],fixed:false},after:summary(after)}].slice(-500);
 return next;
}
