import {inScope} from './scope.mjs';
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x);
const text=(v,max=4000)=>typeof v==='string'&&v.length<=max;
const fields=['periodStart','periodEnd','trainingWeight','cycleGridId','cycleKind','cycleStatus','cycleActivity','cycleInterviewDate','cycleComplementary','cycleStrengths','cyclePriorities','cycleObjective','cycleAction','cycleOwner','cycleDue','cycleRecordId','cycleResult','cycleFollowUp','cycleEmployeeComment','cycleAspirations','comments'];
const metricFields=['id','category','label','baseline','target','actual','weight','evidence','action','dueDate','recordId'];
export function validWorkingPayload(p){
 if(!plain(p)||Object.keys(p).some(k=>!['fields','criteria','metrics'].includes(k))||!plain(p.fields)||Object.entries(p.fields).some(([k,v])=>!fields.includes(k)||!text(v))||!Array.isArray(p.criteria)||p.criteria.length>100||!Array.isArray(p.metrics)||p.metrics.length>30)fail('Brouillon de saisie invalide.');
 if(p.criteria.some(c=>!plain(c)||Object.keys(c).some(k=>!['id','level','evidence','notAssigned'].includes(k))||!text(c.id,150)||!c.id||!['','1','2','3','4','N/O'].includes(c.level)||!text(c.evidence)||typeof c.notAssigned!=='boolean')||new Set(p.criteria.map(c=>c.id)).size!==p.criteria.length)fail('Critères du brouillon invalides.');
 if(p.metrics.some(m=>!plain(m)||Object.keys(m).some(k=>!metricFields.includes(k))||metricFields.some(k=>!text(m[k],k==='id'?150:4000)))||new Set(p.metrics.map(m=>m.id)).size!==p.metrics.length)fail('Indicateurs du brouillon invalides.');
 if(Buffer.byteLength(JSON.stringify(p))>400000)fail('Brouillon trop volumineux.',413);
 return p;
}
function permitted(doc,actor,employeeId,reviewId){
 const employee=doc.employees.find(e=>e.id===employeeId);
 if(!employee||!['admin','dch','manager'].includes(actor.role)||
    (actor.role==='manager'||actor.role==='admin'&&!actor.academy)&&!inScope(doc,{...actor,role:'manager'},employee))fail('Brouillon hors de votre périmètre PMS.',403);
 const review=reviewId?doc.pmsReviews?.find(r=>r.id===reviewId&&r.employeeId===employeeId):null;
 if(reviewId&&(!review||review.status!=='Brouillon'||actor.role==='manager'&&!review.performanceCycle))fail('Ce bilan n’est plus modifiable.',409);
 return review?.updatedAt||'';
}
export async function workingDraft(client,doc,actor,input){
 const {ownerId,employeeId,reviewId='',action,expectedVersion,baseUpdatedAt='',payload}=input||{};
 if(ownerId!==actor.id)fail('Le compte actif a changé.',403);
 if(!text(employeeId,150)||!employeeId||!text(reviewId,150)||!['get','save','clear'].includes(action))fail('Référence de brouillon invalide.');
 const base=permitted(doc,actor,employeeId,reviewId);
 const args=[actor.id,employeeId,reviewId];
 const {rows:[row]}=await client.query('SELECT base_updated_at,version,payload,updated_at FROM walyah_passport_v3_pms_working_drafts WHERE owner_id=$1 AND employee_id=$2 AND review_id=$3',args);
 if(action==='get')return {draft:row?{version:row.version,baseUpdatedAt:row.base_updated_at,payload:row.payload,updatedAt:row.updated_at,stale:row.base_updated_at!==base}:null};
 if(!Number.isInteger(expectedVersion)||expectedVersion<0)fail('Version de brouillon invalide.');
 if((row?.version||0)!==expectedVersion)fail('Une autre fenêtre a modifié cette saisie. Rouvrez la fiche avant de continuer.',409);
 if(action==='clear'){
  await client.query('DELETE FROM walyah_passport_v3_pms_working_drafts WHERE owner_id=$1 AND employee_id=$2 AND review_id=$3',args);
  return {draft:null};
 }
 if(baseUpdatedAt!==base||row&&row.base_updated_at!==base)fail('Le bilan a été modifié entre-temps. Reprenez la version partagée.',409);
 validWorkingPayload(payload);
 const {rows:[saved]}=await client.query('INSERT INTO walyah_passport_v3_pms_working_drafts(owner_id,employee_id,review_id,base_updated_at,payload) VALUES($1,$2,$3,$4,$5::jsonb) ON CONFLICT(owner_id,employee_id,review_id) DO UPDATE SET payload=EXCLUDED.payload,version=walyah_passport_v3_pms_working_drafts.version+1,updated_at=now() RETURNING version,updated_at',[...args,base,JSON.stringify(payload)]);
 return {draft:{version:saved.version,updatedAt:saved.updated_at,baseUpdatedAt:base}};
}
