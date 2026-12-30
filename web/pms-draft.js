'use strict';
// La saisie de secours est personnelle, distincte du bilan PMS officiel.
// Aucun stockage persistant côté appareil : la copie durable reste sur le serveur.
const pmsWorkingEntries=new Map();
let pmsWorkingActive=null;
const pmsWorkingOwner=()=>demoMode?'demo':authUser?.id||'';
const pmsWorkingKey=(owner,employee,review)=>JSON.stringify([owner,employee,review]);
const pmsWorkingFields=['periodStart','periodEnd','trainingWeight','cycleGridId','cycleKind','cycleStatus','cycleActivity','cycleInterviewDate','cycleComplementary','cycleStrengths','cyclePriorities','cycleObjective','cycleAction','cycleOwner','cycleDue','cycleRecordId','cycleResult','cycleFollowUp','cycleEmployeeComment','cycleAspirations','comments'];
const pmsWorkingMetricFields=['category','label','baseline','target','actual','weight','evidence','action','dueDate','recordId'];
function pmsWorkingSnapshot(form,gridId=''){
 const fields={};for(const name of pmsWorkingFields){const el=$('[name='+name+']',form);if(el)fields[name]=el.value;}
 if(gridId&&!fields.cycleGridId)fields.cycleGridId=gridId;
 return {fields,criteria:$$('.pms-cycle-criterion',form).map(row=>({id:row.dataset.criterion,level:$('[name=cycleLevel]',row).value,evidence:$('[name=cycleEvidence]',row).value,notAssigned:!!$('[name=cycleNotAssigned]',row)?.checked})),metrics:$$('.pms-indicator',form).map(row=>({id:row.dataset.metricId,...Object.fromEntries(pmsWorkingMetricFields.map(k=>[k,$('[name='+k+']',row).value]))}))};
}
function pmsWorkingRestore(form,payload,employeeId){
 for(const [name,value] of Object.entries(payload.fields)){if(!pmsWorkingFields.includes(name))continue;const el=$('[name='+name+']',form);if(el)el.value=value;}
 for(const row of $$('.pms-cycle-criterion',form)){
  const value=payload.criteria.find(c=>c.id===row.dataset.criterion);if(!value)continue;
  $('[name=cycleLevel]',row).value=value.level;$('[name=cycleEvidence]',row).value=value.evidence;
  const check=$('[name=cycleNotAssigned]',row);if(check)check.checked=value.notAssigned;
 }
 const holder=$('#pms-metrics',form);
 holder.innerHTML=payload.metrics.map(m=>pmsMetricForm(m,employeeId)).join('');
 for(const row of $$('.pms-indicator',form)){const m=payload.metrics.find(x=>x.id===row.dataset.metricId);for(const k of pmsWorkingMetricFields){const el=$('[name='+k+']',row);if(el)el.value=m[k];}}
 if(payload.metrics.length)holder.closest('details').open=true;
}
function pmsWorkingStatus(entry,message,kind=''){
 if(pmsWorkingActive!==entry)return;
 const node=$('#pms-working-status',entry.form);
 if(node){node.textContent=message;node.dataset.state=kind;}
 const discard=$('#pms-working-discard',entry.form);if(discard)discard.hidden=!entry.payload&&!entry.dirty&&entry.version===0;
}
function pmsWorkingCapture(entry=pmsWorkingActive){
 if(!entry||entry.finished||entry.owner!==pmsWorkingOwner()||!entry.form?.isConnected)return;
 const payload=pmsWorkingSnapshot(entry.form,entry.gridId);
 const value=JSON.stringify(payload);
 if(value===entry.value)return;
 entry.value=value;entry.payload=payload;entry.dirty=value!==entry.savedValue;
 if(entry.dirty){pmsWorkingStatus(entry,'Saisie en cours…','pending');pmsWorkingSchedule(entry);}
}
function pmsWorkingSchedule(entry){
 clearTimeout(entry.timer);
 if(entry.finished)return;
 entry.timer=setTimeout(()=>{void pmsWorkingFlush(entry);},750);
}
async function pmsWorkingFlush(entry=pmsWorkingActive){
 if(!entry||entry.finished||entry.owner!==pmsWorkingOwner())return false;
 clearTimeout(entry.timer);
 if(entry.pending){await entry.pending;return entry.dirty?pmsWorkingFlush(entry):true;}
 if(!entry.dirty)return true;
 if(entry.blocked){pmsWorkingStatus(entry,'Saisie conservée dans cette fenêtre seulement. '+entry.blocked,'error');return false;}
 if(demoMode){entry.savedValue=entry.value;entry.dirty=false;pmsWorkingStatus(entry,'Saisie conservée dans cette fenêtre (aperçu).','saved');return true;}
 if(!entry.ready){pmsWorkingStatus(entry,'Saisie conservée dans cette fenêtre seulement ; connexion à vérifier.','error');return false;}
 const value=entry.value,payload=structuredClone(entry.payload);
 entry.pending=(async()=>{
  try{
   const body=JSON.stringify({pmsWorkingDraft:{action:'save',ownerId:entry.owner,employeeId:entry.employeeId,reviewId:entry.reviewId,expectedVersion:entry.version,baseUpdatedAt:entry.baseUpdatedAt,payload}});
   const result=await api({method:'POST',body,...(new TextEncoder().encode(body).length<60000?{keepalive:true}:{})});
   entry.version=result.draft.version;entry.savedValue=value;entry.dirty=entry.value!==value;
   pmsWorkingStatus(entry,entry.dirty?'Saisie en cours…':'Saisie de secours enregistrée automatiquement.','saved');
   return true;
  }catch(e){if(e.status===409)entry.blocked='Une autre version existe ; ne fermez pas cette fenêtre avant d’avoir vérifié le bilan.';pmsWorkingStatus(entry,entry.blocked||'Connexion indisponible : saisie conservée dans cette fenêtre.','error');return false;}
 })();
 const ok=await entry.pending;entry.pending=null;
 if(ok&&entry.dirty)pmsWorkingSchedule(entry);
 return ok;
}
function pmsWorkingBeforeClose(){
 const entry=pmsWorkingActive;if(!entry)return;
 pmsWorkingCapture(entry);pmsWorkingActive=null;
 void pmsWorkingFlush(entry).then(ok=>{if(!ok&&entry.dirty&&entry.owner===pmsWorkingOwner())toast('Saisie PMS conservée dans cette fenêtre. Vérifiez la connexion avant de quitter l’application.');});
}
function pmsWorkingReset(){
 for(const entry of pmsWorkingEntries.values()){entry.finished=true;clearTimeout(entry.timer);}
 pmsWorkingEntries.clear();pmsWorkingActive=null;
}
async function pmsWorkingLoad(employeeId,reviewId,baseUpdatedAt){
 const owner=pmsWorkingOwner(),key=pmsWorkingKey(owner,employeeId,reviewId);
 let entry=pmsWorkingEntries.get(key);
 if(entry&&entry.baseUpdatedAt===baseUpdatedAt&&!entry.finished){
  if(entry.loading)await entry.loading;
  if(entry.ready||entry.dirty||demoMode){if(!entry.ready&&entry.dirty)void pmsWorkingReconnect(entry);return entry;}
 }
 entry={key,owner,employeeId,reviewId,baseUpdatedAt,version:0,ready:demoMode,dirty:false,payload:null,value:null,savedValue:null,finished:false};
 pmsWorkingEntries.set(key,entry);
 if(demoMode)return entry;
 entry.loading=(async()=>{try{
  const q='?pmsWorkingDraft=1&ownerId='+encodeURIComponent(owner)+'&employeeId='+encodeURIComponent(employeeId)+'&reviewId='+encodeURIComponent(reviewId);
  const result=await api({},true,q);
  entry.ready=true;
  if(result.draft){
   entry.version=result.draft.version;
   if(result.draft.stale)entry.blocked='Le bilan partagé a changé. La saisie précédente n’est pas appliquée automatiquement.';
   entry.payload=result.draft.payload;entry.value=entry.savedValue=JSON.stringify(entry.payload);entry.fromServer=true;
  }
 }catch(e){entry.ready=false;entry.blocked=e.status===403?'Accès à la saisie refusé.':'';}
 })();
 await entry.loading;entry.loading=null;
 return entry;
}
async function pmsWorkingDiscard(entry){
 if(!entry||entry.owner!==pmsWorkingOwner()||!window.confirm('Effacer uniquement votre saisie de secours et reprendre le bilan enregistré ?'))return;
 clearTimeout(entry.timer);
 if(entry.pending)await entry.pending;
 if(!demoMode&&entry.version>0){
  try{await api({method:'POST',body:JSON.stringify({pmsWorkingDraft:{action:'clear',ownerId:entry.owner,employeeId:entry.employeeId,reviewId:entry.reviewId,expectedVersion:entry.version}})});}
  catch(e){pmsWorkingStatus(entry,'La saisie n’a pas été effacée. '+e.message,'error');return;}
 }
 entry.finished=true;pmsWorkingEntries.delete(entry.key);
 if(pmsWorkingActive===entry)pmsWorkingActive=null;
 void pmsForm(entry.reviewId,entry.employeeId);
}
function pmsWorkingBind(entry,form,gridId){
 entry.form=form;entry.gridId=gridId;pmsWorkingActive=entry;
 const initial=JSON.stringify(pmsWorkingSnapshot(form,gridId));
 if(entry.value===null||entry.fromServer&&!entry.blocked){entry.value=entry.savedValue=initial;entry.fromServer=false;entry.dirty=false;}
 else if(!entry.blocked){entry.value=initial;entry.dirty=initial!==entry.savedValue;}
 else{entry.value=initial;}
 if(entry.blocked)pmsWorkingStatus(entry,entry.blocked,'error');
 else if(entry.payload)pmsWorkingStatus(entry,entry.dirty?'Saisie récupérée de cette fenêtre.':'Saisie sauvegardée retrouvée.','saved');
 else pmsWorkingStatus(entry,entry.ready?'La saisie est sauvegardée automatiquement, sans validation.':'Connexion indisponible : saisie conservée dans cette fenêtre seulement.',entry.ready?'':'error');
 const discard=$('#pms-working-discard',form);if(discard)discard.onclick=()=>void pmsWorkingDiscard(entry);
 form.addEventListener('input',()=>pmsWorkingCapture(entry));
 form.addEventListener('change',()=>pmsWorkingCapture(entry));
 if(entry.dirty)pmsWorkingSchedule(entry);
}
async function pmsWorkingFinish(entry){
 if(!entry)return;
 entry.finished=true;clearTimeout(entry.timer);
 if(entry.pending)await entry.pending;
 pmsWorkingEntries.delete(entry.key);
 if(pmsWorkingActive===entry)pmsWorkingActive=null;
 if(!demoMode&&entry.ready&&entry.version>0&&entry.owner===pmsWorkingOwner()){
  try{await api({method:'POST',body:JSON.stringify({pmsWorkingDraft:{action:'clear',ownerId:entry.owner,employeeId:entry.employeeId,reviewId:entry.reviewId,expectedVersion:entry.version}})});}catch{}
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&pmsWorkingActive){pmsWorkingCapture();void pmsWorkingFlush();}});
window.addEventListener('pagehide',()=>{if(pmsWorkingActive){pmsWorkingCapture();void pmsWorkingFlush();}});
async function pmsWorkingReconnect(entry){
 if(entry.finished||entry.owner!==pmsWorkingOwner()||entry.ready||demoMode)return;
 try{
  const q='?pmsWorkingDraft=1&ownerId='+encodeURIComponent(entry.owner)+'&employeeId='+encodeURIComponent(entry.employeeId)+'&reviewId='+encodeURIComponent(entry.reviewId);
  const result=await api({},true,q);
  entry.ready=true;
  if(result.draft){entry.version=result.draft.version;entry.blocked='Une saisie serveur existe déjà. Enregistrez manuellement après vérification du bilan.';}
  else if(entry.dirty)await pmsWorkingFlush(entry);
 }catch{}
}
window.addEventListener('online',()=>{for(const entry of pmsWorkingEntries.values())if(entry.dirty){if(entry.ready)void pmsWorkingFlush(entry);else void pmsWorkingReconnect(entry);}});
