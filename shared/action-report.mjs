// Aucune identité, preuve ou description libre ne quitte le registre privé.
// Pour les dossiers antérieurs au champ completedDate, le jour de vérification
// ou d'enregistrement est un repère documentaire, pas une date de réalisation certifiée.
const done = a => ['Réalisée','Vérifiée'].includes(a.status);
export function actionReportDay(a){
 if(a.completedDate)return {date:a.completedDate,legacy:false};
 if(a.completionReferenceDate)return {date:a.completionReferenceDate,legacy:true};
 if(a.verifiedDate)return {date:a.verifiedDate,legacy:true};
 const stamp=a.updatedAt||a.createdAt;
 if(!stamp||!Number.isFinite(Date.parse(stamp)))return {date:'',legacy:true};
 return {date:new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Libreville'}).format(new Date(stamp)),legacy:true};
}
export function completedActionsSummary(doc,start,end){
 const groups=new Map();let total=0,legacy=0;
 for(const a of doc?.academyData?.operations?.actions||[]){
  if(!done(a))continue;
  const {date,legacy:approx}=actionReportDay(a);
  if(!date||date<start||date>end)continue;
  total++;if(approx)legacy++;
  const service=a.service||'Service non renseigné',type=a.type||'Autre';
  const key=JSON.stringify([service,type]);
  if(!groups.has(key))groups.set(key,{service,type,count:0});
  groups.get(key).count++;
 }
 return {total,legacy,groups:[...groups.values()].sort((a,b)=>a.service.localeCompare(b.service,'fr')||a.type.localeCompare(b.type,'fr'))};
}
export function completedActionsText(summary={total:0,legacy:0,groups:[]}){
 const shown=summary.groups.slice(0,12),rest=summary.groups.slice(12).reduce((n,g)=>n+g.count,0);
 return 'Actions effectuées : '+summary.total+' réalisée(s) ou vérifiée(s) sur la période.'+(shown.length?' '+shown.map(g=>g.service+' · '+g.type+' ('+g.count+')').join(' ; ')+'.':'')+(rest?' '+rest+' action(s) dans les autres catégories.':'')+(summary.legacy?' '+summary.legacy+' date(s) de référence d’enregistrement ou de vérification, réalisation exacte non renseignée.':'');
}
