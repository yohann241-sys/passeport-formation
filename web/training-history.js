'use strict';
const historyCanWrite=()=>['admin','dch','academie'].includes(realRole());
const historyActor=()=>authUser||{id:'demo',name:'Administrateur · aperçu local',role:'admin'};
function canEditTrainingRequest(r){return r.origin!=='historical'&&historyCanWrite();}

function proposalForm(employeeId='',courseId='',parentRecordId='',recordId=''){
 const existing=record(recordId);
 if(existing&&!canEditTrainingRequest(existing))return;
 if(!state.employees.length){modal('Créer d’abord un passeport',empty('Aucun salarié enregistré.','Créez un passeport pour y rattacher la demande.','employee-new','Créer un salarié'));return;}
 employeeId=existing?.employeeId||employeeId||((route().view==='employees'&&emp(route().id))?route().id:'');courseId=existing?.courseId||courseId;
 const c=course(courseId),r=existing||{};
 modal(existing?'Modifier la demande de formation':parentRecordId?'Prévoir la suite du parcours':'Proposer une formation',`<form id="proposal-form"><div class="form-grid">${selectField('Salarié','employeeId',state.employees.map(e=>[e.id,fullName(e)+' · '+e.matricule]),employeeId,true,'Choisir un salarié')}${selectField('Formation','courseId',courses().map(c=>[c.id,c.id+' · '+c.title]),courseId,true,'Choisir un module')}${existing?'':selectField('Proposition émise par','proposerRole',['DCH','Académie','Manager'],realRole()==='manager'?'Manager':realRole()==='dch'?'DCH':'Académie',true)+field('Nom du proposant','proposer',currentActor(),'text',true)}${field('Date réelle de la demande','createdDate',r.createdDate||today(),'date',true,`max="${today()}"`)}${field('Date cible souhaitée','targetDate',r.targetDate||'','date')}${selectField('Priorité','priority',['P1','P2','À arbitrer'],r.priority||c?.priority||'À arbitrer',true)}${field('Compétence à développer','skillLabel',r.skillLabel||'')}${existing?'':selectField('État de la proposition','decision',['Proposée','Validée'],'Proposée',true)}${textfield('Motif / objectif individuel','reason',r.reason||'',true)}${existing?textfield('Motif de correction des dates (si elles changent)','dateChangeReason'):''}</div><div class="note neutral" style="margin-top:18px">La date de demande peut être antérieure à la création du passeport. La date réelle d’enregistrement reste conservée. Une demande ne confirme pas la réalisation de la formation.</div>${actionsForm(existing?'Enregistrer les modifications':'Ajouter au plan')}</form>`);
 const form=$('#proposal-form');
 if(existing){$('[name=employeeId]',form).disabled=true;$('[name=courseId]',form).disabled=true;}
 form.onsubmit=async ev=>{ev.preventDefault();const v=Object.fromEntries(new FormData(form));v.employeeId=existing?.employeeId||v.employeeId;v.courseId=existing?.courseId||v.courseId;
  if(state.records.some(r=>r.id!==existing?.id&&r.id!==parentRecordId&&r.origin!=='historical'&&r.employeeId===v.employeeId&&r.courseId===v.courseId&&r.decision!=='Refusée'&&r.evaluations.dch?.status!=='Suivi clôturé'))return errorIn(form,'Une demande active existe déjà pour ce salarié et ce module.');
  const datesChanged=existing&&(v.createdDate!==existing.createdDate||v.targetDate!==(existing.targetDate||''));
  if(datesChanged&&!v.dateChangeReason?.trim())return errorIn(form,'Indiquez le motif de correction des dates.','dateChangeReason');
  if(await save(st=>{
   if(existing){const target=st.records.find(x=>x.id===existing.id);Object.assign(target,{createdDate:v.createdDate,targetDate:v.targetDate,priority:v.priority,skillLabel:v.skillLabel,reason:v.reason,dateChangeReason:v.dateChangeReason||''});}
   else{const target=newRecord(v.employeeId,v.courseId,{...v,parentRecordId});if(v.decision==='Validée'){target.validatedBy=currentActor();target.validatedDate=today();}st.records.push(target);}
  },existing?'Demande de formation modifiée':'Demande de formation ajoutée')){close();go('employees',v.employeeId);render();savedNotice(existing?'Demande mise à jour.':'Demande ajoutée au passeport.','Passeports individuels → Plan de formation','#employees/'+v.employeeId);}
 };
}

function historicalTrainingForm(employeeId=''){
 if(!historyCanWrite())return;
 if(!state.employees.length){toast('Ajoutez d’abord les salariés concernés.');return;}
 modal('Ajouter une formation déjà réalisée',`<form id="historical-training-form"><div class="note neutral">Reprenez une formation passée, y compris avant la création du passeport. Renseignez ses dates réelles et la source disponible. Les évaluations restent à renseigner uniquement si elles sont documentées.</div><div class="form-grid">${selectField('Formation du catalogue','courseId',courses().map(c=>[c.id,c.id+' · '+c.title]),'',false,'Formation hors catalogue / choisir un module')}${field('Intitulé si formation hors catalogue','title','','text',false,'maxlength="300"')}${field('Formateur / organisme','trainer','','text',true,'maxlength="300"')}${field('Lieu','location','','text',true,'maxlength="300"')}${selectField('Modalité','mode',['Présentiel','Distanciel','Mixte'],'Présentiel',true)}<label class="check-option"><input type="checkbox" name="externalTraining"><span>Formation externe</span></label>${field('Organisme externe (si formation externe)','provider')}${field('Date de la demande d’origine (si connue)','requestDate','','date',false,`max="${today()}"`)}${textfield('Objectif documenté (facultatif)','objective')}${textfield('Source / justificatif de la formation passée','evidence','',true)}${textfield('Observations / contexte de la reprise','notes')}</div><div class="form-section"><h3>Dates et horaires réels</h3><p>Ajoutez chaque séance telle qu’elle a eu lieu. La durée est calculée à partir de ces horaires.</p></div><div id="history-occurrences">${historyOccurrenceRow()}</div>${btn('Ajouter une séance','history-occ-add','small')}<div class="form-section"><h3>Participants à rattacher</h3><p>La reprise crée une session commune et un dossier distinct pour chaque salarié sélectionné.</p></div><div class="check-grid">${state.employees.map(e=>`<label class="check-option"><input type="checkbox" name="participants" value="${esc(e.id)}" ${e.id===employeeId?'checked':''}><span>${esc(fullName(e))}<small>${esc(e.service)} · ${esc(e.matricule)}</small></span></label>`).join('')}</div><div class="spacer"></div><label class="check-option"><input type="checkbox" name="attendanceConfirmed"><span>La source indiquée confirme la présence complète des participants sélectionnés à toutes les séances.<small>Si cette case reste décochée, les présences seront à confirmer et aucune attestation ne sera proposée.</small></span></label>${actionsForm('Ajouter cette formation réalisée')}</form>`,'REPRISE HISTORIQUE');
 const form=$('#historical-training-form');
 form.onsubmit=async ev=>{ev.preventDefault();const fd=new FormData(form),v=Object.fromEntries(fd);const input={courseId:v.courseId,title:v.title,objective:v.objective,trainer:v.trainer,location:v.location,mode:v.mode,requestDate:v.requestDate,evidence:v.evidence,notes:v.notes,attendanceConfirmed:fd.has('attendanceConfirmed'),externalTraining:fd.has('externalTraining'),provider:v.provider,employeeIds:fd.getAll('participants'),occurrences:$$('.session-occ',form).map(row=>({date:$('[name=occDate]',row).value,start:$('[name=occStart]',row).value,end:$('[name=occEnd]',row).value}))};
  try{
   const preview=structuredClone(state);WalyahExperience.addHistoricalTraining(preview,input,historyActor(),today());validateState(preview);
   if(await save(st=>WalyahExperience.addHistoricalTraining(st,input,historyActor(),today()),'Reprise d’une formation réalisée',{historicalTraining:input})){close();go('employees',input.employeeIds[0]);render();savedNotice('Formation passée ajoutée avec ses dates réelles.','Passeports individuels → Plan de formation','#employees/'+input.employeeIds[0]);}
  }catch(error){errorIn(form,error.message);}
 };
}
function historyOccurrenceRow(){return occurrenceRow({id:uid('occ'),date:'',start:'',end:''});}

function sessionDateCorrectionForm(id){
 if(!historyCanWrite())return;const s=session(id);if(!s)return;
 const count=state.records.filter(r=>r.sessionId===id).length;
 modal('Corriger les dates réelles',`<p class="help-content">${esc(course(s.courseId)?.title)} · ${count} participant${count>1?'s':''}. Cette correction concerne toute la session et conserve les horaires, les présences et les appréciations enregistrées. La cohérence des évaluations et du planning sera vérifiée.</p><form id="session-date-correction-form"><div id="date-correction-rows">${s.occurrences.map(o=>`<div class="training-date-row" data-id="${esc(o.id)}">${field('Date de la séance','date',o.date,'date',true)}<span class="tiny muted">${esc(o.start)} → ${esc(o.end)}</span></div>`).join('')}</div>${textfield('Motif de correction des dates','reason','',true)}${actionsForm('Enregistrer les dates corrigées')}</form>`,'CORRECTION TRACÉE');
 const form=$('#session-date-correction-form');form.onsubmit=async ev=>{ev.preventDefault();const input={sessionId:id,reason:new FormData(form).get('reason').trim(),dates:$$('.training-date-row',form).map(row=>({id:row.dataset.id,date:$('[name=date]',row).value}))};try{
  const preview=structuredClone(state);WalyahExperience.changeSessionDates(preview,input,historyActor());validateState(preview);
  if(await save(st=>WalyahExperience.changeSessionDates(st,input,historyActor()),'Correction des dates d’une session',{sessionDateCorrection:input})){close();render();savedNotice('Dates corrigées et historique conservé.','Formations → Calendrier → Session',()=>openSession(id));}
 }catch(error){errorIn(form,error.message);}};
}

function trainingHistoryDetails(r){
 const s=session(r.sessionId),requests=r.requestDateCorrections||[],dates=s?.dateCorrections||[];
 const recordedLater=r.registeredAt&&r.createdDate!==r.registeredAt.slice(0,10);
 if(!r.historical&&!requests.length&&!dates.length&&!recordedLater)return '';
 return `<details class="training-history-details"><summary>Source et historique des dates</summary>${r.historical?`<p>Source : ${esc(r.historical.evidence)}</p><p>Reprise saisie par ${esc(r.historical.recordedBy)} le ${fmt(r.registeredAt?.slice(0,10))}.${r.historical.requestDate?' Demande d’origine : '+fmt(r.historical.requestDate)+'.':''}</p>`:recordedLater?`<p>Demande du ${fmt(r.createdDate)} · Enregistrée dans le passeport le ${fmt(r.registeredAt.slice(0,10))}.</p>`:''}${requests.map(h=>`<p><strong>Demande corrigée</strong> · ${esc(h.author)} · ${esc(h.at?.slice(0,10))}<br>${fmt(h.before.createdDate)} → ${fmt(h.after.createdDate)} · Cible : ${fmt(h.before.targetDate)} → ${fmt(h.after.targetDate)}<br>${esc(h.reason)}</p>`).join('')}${dates.map(h=>`<p><strong>Dates de session corrigées</strong> · ${esc(h.author)} · ${esc(h.at?.slice(0,10))}<br>${h.before.map(o=>fmt(o.date)).join(', ')} → ${h.after.map(o=>fmt(o.date)).join(', ')}<br>${esc(h.reason)}</p>`).join('')}</details>`;
}

document.addEventListener('click',ev=>{const t=ev.target.closest('[data-action]');if(!t)return;switch(t.dataset.action){case 'history-new':historicalTrainingForm(t.dataset.employee||'');break;case 'history-occ-add':$('#history-occurrences').insertAdjacentHTML('beforeend',historyOccurrenceRow());break;case 'proposal-edit':proposalForm('','','',t.dataset.id);break;case 'session-dates-correct':sessionDateCorrectionForm(t.dataset.id);break;}});
