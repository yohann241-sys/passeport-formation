// Compléments aux appréciations existantes. Aucune évaluation passée n'est créée automatiquement.
export const PROTOCOL_STAGES=[['initial','Avant · Diagnostic initial'],['j0','Après · Évaluation des acquis'],['manager','J+30 · Évaluation de l’efficacité']];
export const PROTOCOL_FIELDS={
 initial:[
  ['problem','Dysfonctionnement identifié ou besoin préventif'],
  ['practices','Pratiques professionnelles observées sur le terrain'],
  ['nonconformities','Comportements ou procédures non conformes'],
  ['unitLead','Nom du responsable d’unité consulté'],
  ['leadFeedback','Observations recueillies auprès du responsable'],
  ['objectives','Objectifs précis de la formation']
 ],
 j0:[
  ['understanding','Compréhension des consignes',['Acquise','Partielle','Non acquise','Non évaluée']],
  ['practice','Mises en situation pratiques / exercices et résultats'],
  ['participantFeedback','Appréciation du participant']
 ],
 manager:[
  ['unit','Unité visitée'],
  ['unitLead','Nom du responsable d’unité interrogé'],
  ['resolution','Évolution du dysfonctionnement initial',['Disparu','Diminué','Inchangé','Aggravé','Non vérifié','Sans objet · prévention']],
  ['actionOwner','Responsable de l’action corrective',null,'action'],
  ['actionDue','Date de contrôle de l’action corrective','date','action']
 ]
};
export const shiftProtocolDate=(day,n)=>new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export const firstProtocolDate=s=>s?.occurrences?.map(o=>o.date).sort()[0]||'';
export const lastProtocolDate=s=>s?.occurrences?.map(o=>o.date).sort().at(-1)||'';
export const protocolDue=s=>lastProtocolDate(s)?shiftProtocolDate(lastProtocolDate(s),30):'';
export const correctiveNeeded=p=>!!p&&['Diminué','Inchangé','Aggravé','Non vérifié'].includes(p.resolution);
const fail=msg=>{throw Object.assign(Error(msg),{status:422});};
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
export function validateProtocol(stage,v,s,{required=false,checkTiming=true}={}){
 const fields=PROTOCOL_FIELDS[stage];
 if(!fields)return;
 const p=v.protocol;
 if(p==null){if(required)fail('Complétez la fiche du protocole de formation.');return;}
 if(typeof p!=='object'||Array.isArray(p)||p.version!==1)fail('Fiche de protocole invalide.');
 const allowed=new Set(['version',...fields.map(x=>x[0])]);
 if(Object.keys(p).some(k=>!allowed.has(k)))fail('Champ de protocole inconnu.');
 for(const [key,title,type,condition] of fields){
  const value=p[key];
  if(condition==='action'&&!correctiveNeeded(p)&&!value)continue;
  if(typeof value!=='string'||!value.trim()||value.length>4000)fail('Complétez le champ « '+title+' ».');
  if(Array.isArray(type)&&!type.includes(value))fail('Choix invalide pour '+title+'.');
  if(type==='date'&&(!validDate(value)||value<v.date))fail('La date de contrôle doit être égale ou postérieure au constat terrain.');
 }
 if(checkTiming&&stage==='initial'&&s&&(v.date>firstProtocolDate(s)||v.periodEnd>firstProtocolDate(s)))fail('Le diagnostic doit être daté avant ou le jour du début de la formation (avant la séance).');
 if(checkTiming&&stage==='manager'&&s&&v.date<protocolDue(s))fail('L’évaluation d’efficacité doit intervenir à partir de J+30 après la dernière séance.');
 if(stage==='manager'&&v.level==='N/O'&&!['Non vérifié','Sans objet · prévention'].includes(p.resolution))fail('Sans observation exploitable, le dysfonctionnement doit rester non vérifié.');
 if(stage==='j0'&&p.understanding==='Non évaluée'&&v.result==='Satisfaisant')fail('Une compréhension non évaluée ne permet pas de conclure à des acquis satisfaisants.');
}
export function protocolProgress(r,s,today){
 const e=r.evaluations||{},due=protocolDue(s),attended=s?.status==='Réalisée'&&s.occurrences.every(o=>r.attendance?.[o.id]==='Présent');
 const state=(key,waiting)=>{
  const v=e[key];if(!v)return waiting;
  if(!v.protocol)return 'Ancienne fiche';
  if(key==='j0'&&(v.result==='Non évalué'||v.protocol.understanding==='Non évaluée'))return 'Non évalué';
  if(key==='manager'&&(v.level==='N/O'||v.protocol.resolution==='Non vérifié'))return 'Non vérifié';
  return 'Renseigné';
 };
 return {
  initial:state('initial','À compléter'),
  j0:state('j0',attended?'À compléter':'Après formation'),
  manager:state('manager',attended&&due<=today?(due<today?'En retard':'À réaliser aujourd’hui'):'À venir'),
  due,attended,
  corrective:correctiveNeeded(e.manager?.protocol)
 };
}
