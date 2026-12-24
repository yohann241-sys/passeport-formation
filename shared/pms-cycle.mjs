import {SERVICE_OBSERVATION_GRIDS,recommendedObservationGrid,COMMON_OBSERVATION_CRITERIA} from './observation-grids.mjs';

export const PMS_LEVELS=[['','À renseigner'],['N/O','N/O — Non observé'],['1','1 — Non maîtrisé'],['2','2 — En acquisition'],['3','3 — Maîtrisé'],['4','4 — Maîtrise avancée']];
export const PMS_CYCLE_KINDS=['Point de suivi','Bilan intermédiaire','Bilan annuel'];
export const PMS_POSITIONS=['Accompagnement prioritaire','Autonomie à consolider','Autonome et fiable','Expert métier','Référent potentiel','Données insuffisantes'];
const VALUES=[
 ['transparence','Transparence — signale et trace les faits, écarts et informations utiles'],
 ['excellence','Excellence clinique — respecte les procédures, la qualité et la sécurité selon son périmètre'],
 ['experience','Expérience patient — écoute, informe ou contribue à la continuité d’une prise en charge respectueuse']
];
const clean=(v,max=2000)=>typeof v==='string'&&v.length<=max;
const realDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const fail=msg=>{throw Object.assign(Error(msg),{status:422})};
const keys=(v,allowed)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(k=>allowed.includes(k));
function template(gridId){
 const grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.id===gridId);
 if(!grid)return null;
 const technical=grid.criteria.slice(grid.commonCount,grid.commonCount+3);
 const source=technical.length?technical:COMMON_OBSERVATION_CRITERIA.slice(3,6);
 return [
  ...source.map((label,i)=>({id:'metier-'+(i+1),axis:'metier',label,critical:technical.length>0&&i===0})),
  ...VALUES.map(([id,label])=>({id,axis:'valeurs',label,critical:false}))
 ];
}
export function newPmsCycle(service){
 const gridId=recommendedObservationGrid(service)||'preset-service-common';
 return {version:2,gridId,kind:'Bilan annuel',criteria:template(gridId).map(c=>({...c,level:'',evidence:''})),development:{action:'',owner:'',dueDate:'',recordId:''},aspirations:'',position:''};
}
export function pmsCycleAssessment(cycle){
 if(!cycle)return null;
 const score=axis=>{
  const rows=cycle.criteria.filter(c=>c.axis===axis);
  const values=rows.filter(c=>['1','2','3','4'].includes(c.level)&&c.evidence.trim()).map(c=>Number(c.level));
  return {observed:values.length,total:rows.length,mean:values.length>=2?Math.round(values.reduce((s,v)=>s+v,0)/values.length*10)/10:null};
 };
 const critical=cycle.criteria.filter(c=>c.critical);
 const criticalStatus=critical.some(c=>['1','2'].includes(c.level)&&c.evidence.trim())?'À renforcer':critical.some(c=>!['3','4'].includes(c.level)||!c.evidence.trim())?'Non observé':critical.length?'Maîtrisé':'Sans objet';
 return {metier:score('metier'),valeurs:score('valeurs'),criticalStatus};
}
export function validatePmsCycle(r,doc,today){
 const c=r.performanceCycle;
 if(c==null)return;
 if(!keys(c,['version','gridId','kind','criteria','development','aspirations','position'])||c.version!==2||!PMS_CYCLE_KINDS.includes(c.kind)||!clean(c.aspirations)||!clean(c.position,80)||c.position&&!PMS_POSITIONS.includes(c.position))fail('Cycle de performance invalide.');
 if(r.trainingWeight!==null)fail('La formation est un indice distinct dans le nouveau cycle.');
 const required=template(c.gridId);
 if(!required||!Array.isArray(c.criteria)||c.criteria.length!==required.length)fail('Référentiel de compétences PMS invalide.');
 for(let i=0;i<required.length;i++){
  const row=c.criteria[i],ref=required[i];
  if(!keys(row,['id','axis','label','critical','level','evidence'])||['id','axis','label','critical'].some(k=>row[k]!==ref[k])||!PMS_LEVELS.some(([v])=>v===row.level)||!clean(row.evidence))fail('Critère de compétence PMS invalide.');
  if(r.status!=='Brouillon'&&(!row.level||!row.evidence.trim()))fail('Chaque aptitude doit comporter un niveau et une preuve ou un motif de non-observation.');
 }
 const d=c.development;
 if(!keys(d,['action','owner','dueDate','recordId'])||!['action','owner','dueDate','recordId'].every(k=>clean(d[k])))fail('Plan de développement invalide.');
 if(d.action.trim()&&(!d.owner.trim()||!realDate(d.dueDate)))fail('Renseignez un responsable et une échéance pour le plan de développement.');
 if(!d.action.trim()&&(d.owner||d.dueDate||d.recordId))fail('Le plan de développement doit comporter une action.');
 if(d.recordId&&!doc.records.some(x=>x.id===d.recordId&&x.employeeId===r.employeeId))fail('La formation associée au plan doit appartenir au même salarié.');
 if(c.criteria.some(row=>row.level&&row.level!=='N/O')&&r.periodStart>today)fail('Une période future ne peut pas comporter d’observation PMS.');
 if(r.status!=='Validé'&&c.position)fail('Le positionnement est renseigné lors de la revue collective.');
 if(r.status==='Validé'){
  if(!c.position)fail('Le positionnement professionnel est obligatoire pour la revue collective.');
  const s=pmsCycleAssessment(c);
  if(s.criticalStatus==='À renforcer'&&(!d.action.trim()||!['Accompagnement prioritaire','Autonomie à consolider','Données insuffisantes'].includes(c.position)))fail('Une aptitude critique insuffisamment maîtrisée exige un plan de développement et un positionnement adapté.');
  if((s.criticalStatus==='Non observé'||s.metier.mean===null||s.valeurs.mean===null)&&c.position!=='Données insuffisantes')fail('Données insuffisantes pour conclure : programmez une nouvelle observation.');
 }
}
