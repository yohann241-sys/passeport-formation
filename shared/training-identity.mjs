import {matriculeKey} from './employee-import.mjs';

const text=value=>String(value??'').trim();
const key=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const email=value=>text(value).toLowerCase();
const tokens=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().match(/[a-z0-9]+/g)||[];

function isTruncated(supplied,full){
 const a=tokens(supplied),b=tokens(full);
 if(!a.length||a.length>b.length||key(supplied).length<3)return false;
 return a.every((part,i)=>part===b[i]||(i===a.length-1&&part.length>=3&&b[i].startsWith(part)));
}

export function resolveTrainingIdentity(row,employees){
 const fail=(reason,message)=>({reason,message}),mail=row.email?employees.filter(e=>email(e.email)===email(row.email)):[];
 let candidates;
 if(row.matricule){
  const id=matriculeKey(row.matricule);
  candidates=id?employees.filter(e=>matriculeKey(e.matricule)===id):[];
 }else if(row.email)candidates=mail;
 else if(key(row.nom)&&key(row.prenom))candidates=employees.filter(e=>key(e.nom)===key(row.nom)&&key(e.prenom)===key(row.prenom)&&(!row.service||key(e.service)===key(row.service)));
 else return fail('missing','Identifiez le salarié par son matricule, son email, ou son nom et son prénom.');
 if(candidates.length!==1)return candidates.length
  ?fail('ambiguous','Plusieurs salariés correspondent : vérifiez les identifiants dans la base.')
  :fail('unknown','Salarié introuvable : vérifiez les identifiants et le matricule (format Texte).');
 const employee=candidates[0];
 if(row.email&&(mail.length!==1||mail[0]!==employee)||row.service&&key(row.service)!==key(employee.service)){
  return fail('conflict','L’email ou le service ne confirme pas le même salarié de façon unique.');
 }
 const differences=['nom','prenom'].filter(field=>row[field]&&key(row[field])!==key(employee[field]));
 if(!differences.length)return {employee,matchedTruncation:false};
 if(!row.matricule||differences.some(field=>!isTruncated(row[field],employee[field]))){
  return fail('conflict','Les identifiants et le nom renseignés ne correspondent pas au même salarié.');
 }
 const exactOtherName=['nom','prenom'].some(field=>key(row[field])&&key(row[field])===key(employee[field]));
 const corroborated=(row.email&&mail.length===1&&mail[0]===employee)||(key(row.service)&&exactOtherName);
 return corroborated?{employee,matchedTruncation:true}
  :fail('unverified','Nom tronqué non confirmé : ajoutez un email unique ou le service et l’autre champ de nom exact.');
}

