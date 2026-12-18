'use strict';
const opModel=()=>WalyahExperience.operations;
const opData=()=>opModel().opsData(state);
const opItems=k=>opData()[k]||[];
const opCan=()=>!!authUser?.academy&&authUser.role==='admin';
const opNames={interviews:'Entretien avec un responsable d’unité',observations:'Observation terrain',grids:'Grille métier',anomalies:'Anomalie',actions:'Action corrective',feedback:'Retour patient',plans:'Activité de formation',trainers:'Formateur',followups:'Suivi J+7',reports:'Rapport'};
const opLinks={interviews:['observations','entretien:'],observations:['observations',''],grids:['observations','grid:'],anomalies:['anomalies',''],actions:['anomalies','action:'],feedback:['experience',''],plans:['formations','plan:'],trainers:['formations','trainer:'],followups:['evaluations','j7:'],reports:['reporting','report:']};
let opWeek='',opLastService='',opFilters={},opImportDraft=null;
const opDecode=v=>{try{return decodeURIComponent(v);}catch{return '';}};
const opHref=(k,id)=>'#'+opLinks[k][0]+'/'+opLinks[k][1]+encodeURIComponent(id);
const opButton=(label,k,id='',style='small')=>`<button type="button" class="btn ${style}" data-op="edit" data-k="${esc(k)}" data-id="${esc(id)}">${label}</button>`;
const opExportButton=k=>`<button class="btn small" data-op="export-register" data-k="${esc(k)}">${icon('download')} Export Excel</button>`;
const opLink=(label,href,style='small')=>`<a class="btn ${style}" href="${esc(href)}">${esc(label)}</a>`;
function opNavigate(k,id){location.hash=opHref(k,id);render();}
const opTabs=(base,tabs,active)=>`<nav class="op-tabs" aria-label="Sous-rubriques">${tabs.map(([id,label,href])=>`<a href="${esc(href||('#'+base+(id?'/'+id:'')))}" ${active===id?'aria-current="page"':''}>${esc(label)}</a>`).join('')}</nav>`;
const opTone=s=>['Critique','En retard','Non conforme','Réclamation'].includes(s)?'red':['Élevée','Ouverte','À compléter','À rencontrer','À examiner','À faire','À faire aujourd’hui','Partiel','En analyse','Application partielle'].includes(s)?'amber':['Vérifiée','Clôturée','Traité','Renseigné','Réalisée','Compliment','Conforme','Acquis appliqués'].includes(s)?'green':'blue';
const opPill=s=>pill(s,opTone(s));
const opServices=()=>[...new Set([...state.employees.map(e=>e.service),...opModel().OPS_COLLECTIONS.flatMap(k=>opItems(k).map(x=>x.service)),'Tous services','Non affecté'].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
function opService(v=''){return field('Service / unité','service',v||opLastService,'text',true,'list="op-service-options" maxlength="150"')+`<datalist id="op-service-options">${opServices().map(s=>`<option value="${esc(s)}"></option>`).join('')}</datalist>`;}
// Sélecteur de salariés : identité explicitement confirmée, résultats classés et filtrés.
const opEmployeeLabel=e=>e?[fullName(e),e?.matricule?'Mat. '+e.matricule:'',e?.service||'Non affecté',e?.poste||'Métier non renseigné'].filter(Boolean).join(' · '):'';
function opEmployeePicker(id='',label='Salarié concerné (facultatif)'){
 const e=emp(id);
 return `<div class="op-employee-picker full" data-op-picker><span class="op-picker-label">${esc(label)}</span><input type="hidden" name="employeeId" data-employee-id value="${esc(e?.id||'')}"><div data-picked class="op-picked" ${e?'':'hidden'}>${e?opPickedHTML(e):''}</div><div data-picker-search ${e?'hidden':''}><div class="op-picker-controls"><input class="control" type="search" data-employee-search placeholder="Nom, prénom, matricule, métier…" aria-label="Rechercher un salarié" autocomplete="off"><label class="op-picker-all"><input type="checkbox" data-employee-all> Tous services / métiers</label></div><div class="op-picker-results" data-employee-results role="group" aria-label="Résultats de recherche"></div></div></div>`;
}
function opPickedHTML(e){return `<div class="op-picked-info">${employeeAvatar(e,'small')}<span><strong>${esc(fullName(e))}</strong><small>${esc([e.matricule,e.service,e.poste].filter(Boolean).join(' · '))}</small></span></div><button type="button" class="btn small" data-pick-clear>Changer / retirer</button>`;}
function opRefreshPicker(picker){
 if(!picker||picker.querySelector('[data-employee-id]').value)return;
 const form=picker.closest('form'),service=picker.querySelector('[data-employee-all]').checked?'':form?.elements.service?.value||'',job=picker.querySelector('[data-employee-all]').checked?'':form?.elements.jobChoice?.value||'',q=picker.querySelector('[data-employee-search]').value;
 const people=opModel().operationalEmployeeSearch(state.employees,q,{service,job:job==='__manual__'?'':job,limit:14});
 picker.querySelector('[data-employee-results]').innerHTML=people.length?people.map(e=>`<button type="button" class="op-employee-result" data-pick-id="${esc(e.id)}">${employeeAvatar(e,'list')}<span><strong>${esc(fullName(e))}</strong><small>${esc([e.matricule?'Mat. '+e.matricule:'',e.service||'Non affecté',e.poste||'Métier non renseigné'].join(' · '))}</small></span>${icon('chevron')}</button>`).join(''):'<p class="tiny muted op-picker-empty">Aucun salarié correspondant. Essayez un autre nom ou activez tous les services.</p>';
}
function opChooseEmployee(picker,id){
 const e=emp(id),selected=picker.querySelector('[data-picked]'),search=picker.querySelector('[data-picker-search]');picker.querySelector('[data-employee-id]').value=e?.id||'';
 selected.hidden=!e;selected.innerHTML=e?opPickedHTML(e):'';search.hidden=!!e;
 if(!e){picker.querySelector('[data-employee-search]').value='';opRefreshPicker(picker);picker.querySelector('[data-employee-search]').focus();}
}
const opObsService=v=>opSelect('Service / unité','service',[...new Set([...opServices(),v||opLastService].filter(Boolean))],v||opLastService||'',true,'Choisir le service');
function opJobChoices(service,selected=''){
 const jobs=opModel().operationalJobs(state.employees,service);
 return options([['Tous métiers','Tous métiers / équipes'],...jobs,...(selected&&!jobs.includes(selected)&&selected!=='Tous métiers'&&selected!=='__manual__'?[selected]:[]),['__manual__','Autre métier / équipe (saisie)']],selected||'Tous métiers');
}
function opJobField(service,job=''){
 return `<label class="field"><span>Métier / équipe</span><select name="jobChoice">${opJobChoices(service,job)}</select></label><label class="field" data-job-manual hidden><span>Métier / équipe (saisie)</span><input name="jobManual" maxlength="120"></label>`;
}
function opFactRow(f={}){
 return `<article class="op-fact" data-op-fact><div class="op-fact-head"><strong>Fait individuel</strong><button type="button" class="btn small" data-remove-fact>Retirer</button></div>${opEmployeePicker(f.employeeId||'','Salarié observé') }<div class="form-grid">${opSelect('Fait ou comportement','factKind',opModel().FACT_TYPES,f.kind||'',false,'Choisir un fait')}${field('Heure du constat (facultatif)','factTime',f.time||'','time')}${textfield('Constat factuel (ce qui a été observé)','factDetails',f.details||'')}</div></article>`;
}
function opFactPanel(v){
 return `<section class="op-fact-panel"><div class="panel-head"><div><h3>Faits individuels</h3><p class="tiny muted">Associez chaque fait à un salarié identifié. Distinguez les faits observés des appréciations.</p></div><button type="button" class="btn soft small" data-add-fact>${icon('plus')} Ajouter un fait</button></div><div data-facts-list>${(v.facts?.length?v.facts:(v.type||'Ronde quotidienne')==='Ronde quotidienne'?[{}]:[]).map(opFactRow).join('')}</div></section>`;
}
function opAnomalyTitle(v){
 const choices=opModel().ANOMALY_OBJECTS,manual=!!v&&!choices.includes(v),chosen=manual?'__manual__':v||'';
 return `<label class="field"><span>Objet de l’anomalie *</span><select name="anomalyChoice" required>${options([...choices,['__manual__','Autre objet (saisie manuelle)']],chosen,'Choisir un objet')}</select></label><label class="field full" data-anomaly-manual ${manual?'':'hidden'}><span>Préciser l’objet *</span><input name="title" type="text" value="${esc(manual?v:'')}" maxlength="180" ${manual?'required':''}></label>`;
}
function opOwnerOptions(choices,selected){
 return '<option value="">À définir</option>'+choices.map(c=>`<option value="${esc(c.id)}" data-owner="${esc(c.owner)}" ${selected===c.id?'selected':''}>${esc(c.label)}</option>`).join('')+`<option value="__manual__" ${selected==='__manual__'?'selected':''}>Autre responsable (saisie manuelle)</option>`;
}
function opOwnerField(v){
 const choices=opModel().operationalResponsibleChoices(state,v.service||opLastService),selected=choices.some(c=>c.id===v.ownerChoice)?v.ownerChoice:v.owner?'__manual__':'',manual=selected==='__manual__';
 return `<label class="field"><span>Responsable du traitement</span><select name="ownerChoice">${opOwnerOptions(choices,selected)}</select></label><label class="field" data-owner-manual ${manual?'':'hidden'}><span>Nom ou service du responsable *</span><input name="owner" maxlength="150" value="${esc(manual?v.owner||'':'')}" ${manual?'required':''}></label>`;
}
function opUpdateOwner(form,serviceChanged=false){
 const select=form.elements.ownerChoice,input=form.elements.owner,manualField=form.querySelector('[data-owner-manual]');
 if(!select)return;
 if(serviceChanged){
  const choices=opModel().operationalResponsibleChoices(state,form.elements.service.value),previous=select.value,previousOwner=select.selectedOptions[0]?.dataset.owner||'';
  let selected=previous;
  if(previous&&previous!=='__manual__'&&!choices.some(c=>c.id===previous)){selected='__manual__';input.value=previousOwner;}
  select.innerHTML=opOwnerOptions(choices,selected);
 }
 const manual=select.value==='__manual__';manualField.hidden=!manual;input.required=manual;
 if(manual&&!serviceChanged)input.focus();
}
function opBindPeople(form,k){
 const refresh=()=>form.querySelectorAll('[data-op-picker]').forEach(opRefreshPicker);
 refresh();
 form.addEventListener('input',ev=>{if(ev.target.matches('[data-employee-search]'))opRefreshPicker(ev.target.closest('[data-op-picker]'));});
 form.addEventListener('change',ev=>{
  if(k==='anomalies'&&ev.target.name==='service')opUpdateOwner(form,true);
  if(k==='anomalies'&&ev.target.name==='ownerChoice')opUpdateOwner(form);
  if(ev.target.name==='service'&&k==='observations'){form.elements.jobChoice.innerHTML=opJobChoices(ev.target.value);form.querySelector('[data-job-manual]').hidden=true;form.elements.jobManual.required=false;}
  if(ev.target.name==='jobChoice'){const manual=ev.target.value==='__manual__';form.querySelector('[data-job-manual]').hidden=!manual;form.elements.jobManual.required=manual;}
  if(ev.target.name==='anomalyChoice'){const manual=ev.target.value==='__manual__';form.querySelector('[data-anomaly-manual]').hidden=!manual;form.elements.title.required=manual;if(manual)form.elements.title.focus();}
  if(ev.target.name==='service'||ev.target.name==='jobChoice'||ev.target.matches('[data-employee-all]'))refresh();
 });
 form.addEventListener('click',ev=>{
  const pick=ev.target.closest('[data-pick-id]'),clear=ev.target.closest('[data-pick-clear]'),add=ev.target.closest('[data-add-fact]'),remove=ev.target.closest('[data-remove-fact]');
  if(pick)opChooseEmployee(pick.closest('[data-op-picker]'),pick.dataset.pickId);
  if(clear)opChooseEmployee(clear.closest('[data-op-picker]'),'');
  if(add){if(form.querySelectorAll('[data-op-fact]').length>=30){toast('Maximum 30 faits par ronde.');return;}form.querySelector('[data-facts-list]').insertAdjacentHTML('beforeend',opFactRow());refresh();form.querySelector('[data-facts-list]').lastElementChild.querySelector('[data-employee-search]').focus();}
  if(remove)remove.closest('[data-op-fact]').remove();
 });
 form.addEventListener('keydown',ev=>{if(ev.target.matches('[data-employee-search]')&&['Enter','ArrowDown'].includes(ev.key)){ev.preventDefault();ev.target.closest('[data-op-picker]').querySelector('[data-pick-id]')?.focus();}});
}
function opFactsFromForm(form){
 const facts=[];
 for(const row of form.querySelectorAll('[data-op-fact]')){
  const employeeId=row.querySelector('[data-employee-id]').value,kind=row.querySelector('[name=factKind]').value,time=row.querySelector('[name=factTime]').value,details=row.querySelector('[name=factDetails]').value.trim();
  if(!employeeId&&!kind&&!time&&!details&&!row.querySelector('[data-employee-search]').value.trim())continue;
  if(!employeeId||!kind||!details)throw Error('Pour chaque fait individuel, sélectionnez un salarié et précisez le fait et le constat.');
  facts.push({employeeId,kind,time,details});
 }
 return facts;
}
const opEmployeeHistoryHref=id=>'#employees/'+encodeURIComponent(id)+'?tab=terrain';
function opEmployeeReference(id){
 const e=emp(id);return e?`<a class="op-person-link" href="${esc(opEmployeeHistoryHref(e.id))}">${employeeAvatar(e,'small')}<span><b>${esc(fullName(e))}</b><small>${esc([e.matricule,e.service,e.poste].filter(Boolean).join(' · '))}</small></span>${icon('chevron')}</a>`:'<span class="muted tiny">Aucun salarié identifié</span>';
}
function opEmployeeHistoryPanel(e){
 if(!opCan())return '';
 const rows=opModel().employeeOperationalHistory(state,e.id);
 return `<section class="panel pad"><div class="panel-head"><h2>Observations et retours terrain</h2>${pill('Académie uniquement','blue')}</div><p class="tiny muted">Les faits et les retours signalés sont des éléments de suivi, non une conclusion disciplinaire.</p>${rows.length?rows.map(r=>`<article class="op-row"><div class="op-row-content"><a class="op-row-title" href="${esc(opHref(r.collection,r.id))}">${esc(r.title)}</a><p>${esc([fmt(r.date),r.time,r.service,r.collection==='feedback'?'Retour patient':r.collection==='anomalies'?'Anomalie':'Ronde / observation'].filter(Boolean).join(' · '))}</p><small>${esc(r.details)}</small></div><div class="op-row-end">${opPill(r.status)}${opLink('Ouvrir',opHref(r.collection,r.id))}</div></article>`).join(''):'<div class="op-empty">Aucun fait individuel, anomalie ni retour patient rattaché à ce salarié.</div>'}</section>`;
}
const opDate=(label,name,v='',future=false)=>field(label,name,v||today(),'date',true,future?'':'max="'+today()+'"');
const opSelect=(label,name,values,v='',required=true,blank='')=>selectField(label,name,values,v,required,blank);
const opTitle=(label,name,v='')=>field(label,name,v,'text',true,'maxlength="180"');
const opHidden=(name,value)=>`<input type="hidden" name="${esc(name)}" value="${esc(value)}">`;
const opDateOrder=rows=>[...rows].sort((a,b)=>String(b.date||b.updatedAt||'').localeCompare(String(a.date||a.updatedAt||''))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
function opFilterBar(key,statuses=[]){
 const f=opFilters[key]||{};
 return `<form class="op-filter" data-op-filter="${esc(key)}"><label>Recherche<input class="control" name="q" type="search" value="${esc(f.q||'')}" placeholder="Thème, constat, responsable…"></label><label>Service<select class="control" name="service">${options(opServices(),f.service||'','Tous les services')}</select></label>${statuses.length?`<label>Statut<select class="control" name="status">${options(statuses,f.status||'','Tous les statuts')}</select></label>`:''}<button class="btn" type="submit">Filtrer</button><button class="btn" type="button" data-op="reset" data-key="${esc(key)}">Réinitialiser</button></form>`;
}
function opFiltered(rows,key){
 const f=opFilters[key]||{},q=norm(f.q||'');
 return rows.filter(x=>(!f.service||norm(x.service)===norm(f.service))&&(!f.status||x.status===f.status)&&(!q||norm([x.title,x.name,x.theme,x.description,x.notes,x.owner,x.summary,x.job,x.courseId,x.trainer,x.responsible,x.decisions,...Object.values(x.answers||{}),x.employeeId?opEmployeeLabel(emp(x.employeeId)):'',...(x.facts||[]).map(f=>opEmployeeLabel(emp(f.employeeId))+' '+f.kind+' '+f.details)].join(' ')).includes(q)));
}
function opList(rows,k,opts={}){
 if(!rows.length)return '<div class="op-empty">Aucun élément pour cette sélection.</div>';
 return `<div class="op-list">${rows.map(x=>{
  const id=k==='followups'?x.recordId:x.id,title=opts.title?opts.title(x):x.title||x.name||x.theme||'Suivi J+7';
  const status=opts.status?opts.status(x):x.status,meta=opts.meta?opts.meta(x):[x.date?fmt(x.date):'',x.service,x.type||x.theme].filter(Boolean).join(' · ');
  return `<article class="op-row"><div class="op-row-content"><a class="op-row-title" href="${esc(opHref(k,id))}">${esc(title)}</a><p>${esc(meta)}</p>${opts.note?`<small>${esc(opts.note(x))}</small>`:''}</div><div class="op-row-end">${x.severity?opPill(x.severity):''}${status?opPill(status):''}<a class="btn small" href="${esc(opHref(k,id))}">Ouvrir ${icon('chevron')}</a></div></article>`;
 }).join('')}</div>`;
}
function opBars(title,items,href=''){
 const max=Math.max(1,...items.map(x=>x.count));
 return `<section class="panel op-chart"><div class="panel-head"><h2>${esc(title)}</h2>${href?opLink('Voir',href):''}</div>${items.length?items.map(x=>`<div class="op-bar"><div><span>${esc(x.label)}</span><strong>${x.count}</strong></div><div class="op-track"><i style="width:${x.count/max*100}%"></i></div></div>`).join(''):'<p class="muted">Aucune donnée sur la période.</p>'}</section>`;
}
function opKpi(label,value,desc,href,tone=''){
 return `<a class="op-kpi ${tone}" href="${esc(href)}"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(desc)}</small></a>`;
}
function opWeekControl(m){return `<div class="op-week"><button type="button" class="btn small" data-op="week" data-shift="-7" aria-label="Semaine précédente">←</button><label><span>${fmt(m.start)} – ${fmt(m.end)}</span><input type="date" aria-label="Choisir une semaine" id="op-week-date" value="${esc(opWeek||today())}"></label><button type="button" class="btn small" data-op="week" data-shift="7" aria-label="Semaine suivante">→</button><button type="button" class="btn small" data-op="week-today">Aujourd’hui</button></div>`;}
function opQuick(){
 return `<div class="op-quick"><button class="op-quick-button" data-op="new-round">${icon('clipboard')}<span>Ronde rapide</span>${icon('plus')}</button><button class="op-quick-button" data-op="edit" data-k="anomalies">${icon('shield')}<span>Signaler une anomalie</span>${icon('plus')}</button><button class="op-quick-button" data-op="edit" data-k="feedback">${icon('message')}<span>Saisir un retour patient</span>${icon('plus')}</button><button class="op-quick-button" data-op="edit" data-k="plans">${icon('calendar')}<span>Prévoir une formation</span>${icon('plus')}</button></div>`;
}
function operationalDashboard(){
 if(!opCan())return dashboardView();
 const m=opModel().operationalSummary(state,today(),opWeek||today());
 const tasks=opItems('actions').filter(x=>!opModel().finalAction(x)).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,5);
 const recent=opDateOrder(opItems('anomalies').filter(x=>x.status!=='Clôturée')).slice(0,4);
 return `<header class="op-welcome"><div><div class="eyebrow">ACADÉMIE CDL · SUPERVISION</div><h1>Tableau de bord général</h1><p>Opérations, qualité de service et compétences.</p></div><div class="actions">${btn('Importer les salariés','employee-import','small')}${opWeekControl(m)}</div></header>${opQuick()}
 <div class="op-kpis">${opKpi('Observations',m.observations,m.rounds+' rondes cette semaine','#observations')}${opKpi('Anomalies ouvertes',m.open,m.critical+' élevées ou critiques','#anomalies',m.critical?'danger':'')}${opKpi('Actions en retard',m.late,m.openActions+' actions à vérifier','#anomalies/actions',m.late?'danger':'')}${opKpi('Retours patient',m.feedback,m.complaints+' réclamations','#experience')}${opKpi('Sessions réalisées',m.trainingSessions,m.trainees+' salariés distincts','#academy/register')}${opKpi('Suivis J+7 dus',m.j7Late,m.j7Done+' / '+m.j7Due+' renseignés cette semaine','#evaluations/j7',m.j7Late?'attention':'')}</div>
 <div class="op-two"><section class="panel"><div class="panel-head"><h2>Actions à suivre</h2>${opLink('Toutes les actions','#anomalies/actions')}</div>${opList(tasks,'actions',{meta:x=>x.owner+' · Échéance '+fmt(x.due),status:x=>opModel().overdue(x,today())?'En retard':x.status})}</section><section class="panel"><div class="panel-head"><h2>Anomalies ouvertes</h2>${opLink('Registre','#anomalies')}</div>${opList(recent,'anomalies')}</section></div>
 <div class="op-launch"><a href="#observations/entretiens">${icon('users')}<span><b>Entretiens responsables d’unité</b><small>${m.interviewServicesCovered} / ${m.interviewServicesObserved} services observés couverts · ${m.interviewServicesPending} à suivre</small></span>${icon('chevron')}</a><a href="#dashboard/formation">${icon('book')}<span><b>Tableau de bord formation</b><small>Passeports, calendrier, indicateurs et PMS</small></span>${icon('chevron')}</a><a href="#reporting">${icon('file')}<span><b>Reporting Direction</b><small>Synthèse de la semaine et exports</small></span>${icon('chevron')}</a><a href="#academy/meetings">${icon('users')}<span><b>Réunions et émargement</b><small>Registres et signatures</small></span>${icon('chevron')}</a></div>
 <div class="op-two">${opBars('Anomalies signalées par service',m.byService,'#anomalies')}${opBars('Retours par canal',m.byChannel,'#experience')}</div>`;
}
function opRenderChecks(gridId,prior){
 const grid=opModel().gridList(state).find(g=>g.id===gridId),data=prior?.gridId===gridId&&prior.checks?.length?prior.checks.map(c=>c.label):grid?.criteria||[];
 return data.length?`<div class="op-check-list"><h3>Critères observés</h3>${data.map((label,i)=>{const old=prior?.checks?.find(c=>c.label===label);return `<div class="op-check-row"><span>${esc(label)}</span>${opHidden('check-label-'+i,label)}${opSelect('Appréciation','check-result-'+i,opModel().GRID_RESULTS,old?.result||'Non observé')}${field('Commentaire (facultatif)','check-comment-'+i,old?.comment||'','text',false,'maxlength="250"')}</div>`;}).join('')}</div>`:'';
}
function opInterviewAnswerFields(v){
 return `<section class="op-interview-questions"><div class="panel-head"><h3>Questions de la semaine</h3><span class="tiny muted" data-interview-progress></span></div><p class="tiny muted">Notez les éléments qui permettent d’agir. Enregistrez même si certaines réponses restent à compléter. Ne saisissez pas de données identifiantes de patients.</p>${opModel().INTERVIEW_QUESTIONS.map(q=>`<div class="op-interview-question"><div class="op-interview-question-head"><label for="interview-${esc(q.id)}"><strong>${esc(q.question)}</strong><small>${esc(q.focus)}</small></label><div class="actions"><button type="button" class="btn small" data-answer-fill="RAS" data-answer-id="${esc(q.id)}">RAS</button><button type="button" class="btn small" data-answer-fill="Non abordé" data-answer-id="${esc(q.id)}">Non abordé</button></div></div><textarea id="interview-${esc(q.id)}" name="answer-${esc(q.id)}" rows="2" maxlength="1500" placeholder="Constats, exemples ou besoins…">${esc(v.answers?.[q.id]||'')}</textarea></div>`).join('')}</section>`;
}
function opBindInterview(form){
 const refresh=()=>{const inputs=[...form.querySelectorAll('[name^="answer-"]')],filled=inputs.filter(x=>x.value.trim()).length;form.querySelector('[data-interview-progress]').textContent=filled+' / '+inputs.length+' réponses';};
 const managers=()=>{const names=[...new Set(opModel().operationalResponsibleChoices(state,form.elements.service.value).filter(c=>c.id.startsWith('manager:')).map(c=>c.owner))];form.querySelector('#op-interview-managers').innerHTML=names.map(n=>`<option value="${esc(n)}"></option>`).join('');};
 form.addEventListener('click',ev=>{const b=ev.target.closest('[data-answer-fill]');if(b){const input=form.elements['answer-'+b.dataset.answerId];if(!input.value.trim()||['RAS','Non abordé'].includes(input.value.trim())){input.value=b.dataset.answerFill;refresh();}else{input.focus();toast('Effacez la réponse avant de la remplacer.');}}});
 form.addEventListener('input',ev=>{if(ev.target.name.startsWith('answer-'))refresh();});
 form.addEventListener('change',ev=>{if(ev.target.name==='service')managers();});
 managers();refresh();
}
function opInterviewOrigin(x){
 const id=x.interviewId||(x.sourceKind==='interviews'?x.sourceId:'');
 if(!id)return '';
 const source=opItems('interviews').find(i=>i.id===id),q=opModel().INTERVIEW_QUESTIONS.find(q=>q.id===(x.interviewQuestion||x.sourceQuestion));
 return source?`<div class="op-detail full">Origine : <a href="${esc(opHref('interviews',id))}">${esc(source.title+' · '+fmt(source.date)+(q?' · '+q.focus:''))}</a></div>`:'';
}
const opInterviewLinkLabels={anomalies:'Signaler une anomalie',plans:'Prévoir une formation',feedback:'Saisir un retour patient',trainers:'Référencer un formateur'};
function opInterviewDetails(x){
 const kinds=['anomalies','plans','feedback','trainers'];
 return opModel().INTERVIEW_QUESTIONS.map(q=>{
  const answer=x.answers?.[q.id]||'',actionable=answer&&!['ras','non aborde','rien a signaler','aucun','aucune'].includes(norm(answer));
  const linked=kinds.flatMap(k=>opItems(k).filter(r=>k==='anomalies'?r.sourceKind==='interviews'&&r.sourceId===x.id&&r.sourceQuestion===q.id:r.interviewId===x.id&&r.interviewQuestion===q.id).map(r=>[k,r]));
  return `<div class="op-detail full op-interview-detail"><span>${esc(q.focus)}</span><h3>${esc(q.question)}</h3><p>${esc(answer||'À renseigner')}</p>${linked.length?`<div class="op-interview-links">${linked.map(([k,r])=>opLink((r.title||r.name||r.theme||opNames[k])+' · '+(r.status||opNames[k]),opHref(k,r.id))).join('')}</div>`:''}${actionable?`<div class="actions">${q.links.map(k=>`<button class="btn small" data-op="interview-followup" data-id="${esc(x.id)}" data-question="${esc(q.id)}" data-k="${esc(k)}">${esc(opInterviewLinkLabels[k])}</button>`).join('')}</div>`:''}</div>`;
 }).join('');
}
function opInterviewView(head){
 const M=opModel(),c=M.interviewCoverage(state,opWeek||today()),rows=opFiltered(opDateOrder(opItems('interviews').filter(x=>x.date>=c.start&&x.date<=c.end)),'interviews');
 return head+opWeekControl(c)+`<div class="op-kpis small-kpis">${opKpi('Services observés',c.observed,'Sur la semaine','#observations/entretiens')}${opKpi('Services couverts',c.covered,c.completed+' entretien(s) renseigné(s)','#observations/entretiens')}${opKpi('À rencontrer / compléter',c.pending,'Services observés','#observations/entretiens',c.pending?'attention':'')}</div><section class="panel"><div class="panel-head"><h2>Suivi hebdomadaire par service</h2><span class="tiny muted">Les observations de la semaine déterminent les services à rencontrer.</span></div>${c.services.length?c.services.map(g=>`<article class="op-row"><div class="op-row-content"><strong>${esc(g.service)}</strong><p>${g.observations} observation(s) · ${g.interviews.length} entretien(s)</p></div><div class="op-row-end">${opPill(g.status)}${g.interviews.filter(x=>x.status!=='Renseigné').map(x=>opLink('Compléter',opHref('interviews',x.id))).join('')}<button class="btn small" data-op="new-interview" data-service="${esc(g.service)}">${g.interviews.length?'Nouvel entretien':'Saisir l’entretien'}</button></div></article>`).join(''):'<div class="op-empty">Aucun service observé ou rencontré cette semaine. Vous pouvez saisir un entretien à tout moment.</div>'}</section><section class="panel"><h2>Entretiens enregistrés</h2>${opFilterBar('interviews',['À compléter','Renseigné'])}${opList(rows,'interviews',{title:x=>x.responsible,meta:x=>fmt(x.date)+' · '+x.service+(x.minutes?' · '+x.minutes+' min':''),note:x=>Object.values(x.answers||{}).filter(Boolean).length+' / 8 réponses'+(x.decisions?' · '+x.decisions.slice(0,120):'')})}</section>`;
}
function opForm(k,id='',preset={}){
 if(!opCan())return;
 const M=opModel(),old=id?opItems(k).find(x=>x.id===id):null;
 if(id&&!old){toast('Élément introuvable.');return;}
 const v={...preset,...old};let fields='',extra='';
 const notes=(label='Constat factuel',key='notes',required=false)=>textfield(label,key,v[key]||'',required);
 const f=(label,key,required=false)=>field(label,key,v[key]||'','text',required);
 if(k==='observations'){
  const grid=v.gridId||((v.type||'Ronde quotidienne')==='Ronde quotidienne'?'preset-round':'');
  fields=opDate('Date','date',v.date)+opObsService(v.service)+opSelect('Type','type',M.OBS_TYPES,v.type||'Ronde quotidienne')+opJobField(v.service||opLastService,v.job||'')+opTitle('Objet de l’observation','title',v.title||'')+opSelect('Grille à utiliser','gridId',M.gridList(state).map(g=>[g.id,g.name]),grid,false,'Observation libre')+notes()+opSelect('Formation individuelle liée (facultatif)','recordId',state.records.map(r=>[r.id,fullName(emp(r.employeeId))+' · '+(course(r.courseId)?.title||r.courseId)]),v.recordId||'',false,'Aucune');
  extra=opFactPanel(v)+`<div id="op-checks">${opRenderChecks(grid,old)}</div>`;
 }else if(k==='interviews'){
  fields=field('Date de l’entretien','date',v.date??today(),'date',true,'max="'+today()+'"')+opService(v.service)+field('Responsable(s) rencontré(s)','responsible',v.responsible||'','text',true,'list="op-interview-managers" maxlength="300" placeholder="Sélection ou saisie libre"')+'<datalist id="op-interview-managers"></datalist>'+field('Durée en minutes (facultatif)','minutes',v.minutes??'','number',false,'min="1" max="480" step="1"');
  extra=opInterviewAnswerFields(v)+notes('Décisions / prochaines actions convenues','decisions');
 }else if(k==='grids'){
  fields=opTitle('Nom de la grille','name',v.name)+f('Métier concerné','job',true)+textfield('Critères (un par ligne, 20 maximum)','criteria',(v.criteria||[]).join('\n'),true);
 }else if(k==='anomalies'){
  fields=opDate('Date du constat','date',v.date)+opService(v.service)+opEmployeePicker(v.employeeId||'','Salarié concerné (facultatif)')+opAnomalyTitle(v.title||'')+opSelect('Thématique','theme',M.THEMES,v.theme||'Autre')+opSelect('Gravité','severity',M.SEVERITIES,v.severity||'Modérée')+opOwnerField(v)+notes('Dysfonctionnement constaté','description',true)+opSelect('Statut','status',M.ANOMALY_STATUS,v.status||'Ouverte')+opSelect('Méthode d’analyse','causeMethod',['À analyser','5 pourquoi','Ishikawa','Analyse factuelle','Autre'],v.causeMethod||'À analyser')+notes('Cause identifiée / analyse','cause')+notes('Preuve ou motif de clôture','closure')+opHidden('sourceKind',v.sourceKind||'direct')+opHidden('sourceId',v.sourceId||'')+opHidden('sourceQuestion',v.sourceQuestion||'');
 }else if(k==='actions'){
  const linked=opItems('anomalies').filter(a=>a.status!=='Clôturée'||a.id===v.anomalyId);
  if(!linked.length){toast('Enregistrez d’abord une anomalie.');return;}
  fields=opSelect('Anomalie concernée','anomalyId',linked.map(a=>[a.id,a.title+' · '+a.service]),v.anomalyId||'',true,'Choisir')+opTitle('Action à mener','title',v.title)+opSelect('Type','type',['Formation','Procédure / organisation','Communication','Équipement / outil','Audit / contrôle','Autre'],v.type||'Formation')+f('Responsable','owner',true)+opDate('Échéance','due',v.due||addDays(today(),7),true)+opSelect('Statut','status',M.ACTION_STATUS,v.status||'À faire')+notes('Preuve de réalisation / efficacité','evidence');
 }else if(k==='feedback'){
  fields=opDate('Date du retour','date',v.date)+opSelect('Canal','channel',M.CHANNELS,v.channel||'WhatsApp')+opService(v.service)+opEmployeePicker(v.employeeId||'','Salarié concerné par le retour (facultatif)')+opSelect('Thème','theme',M.THEMES,v.theme||'Autre')+opSelect('Nature','sentiment',M.SENTIMENTS,v.sentiment||'Réclamation')+opSelect('Priorité','severity',M.SEVERITIES,v.severity||'Modérée')+notes('Synthèse anonymisée','summary',true)+f('Référence non nominative (facultative)','reference')+opSelect('Statut','status',M.FEEDBACK_STATUS,v.status||'À examiner');
  extra='<p class="tiny muted">L’identité du salarié est facultative et réservée à l’Académie. Le retour n’établit pas à lui seul sa responsabilité. Ne saisissez aucune identité de patient, coordonnée ou donnée médicale identifiable.</p>';
 }else if(k==='plans'){
  const trainerNames=[...new Set([...opItems('trainers').map(t=>t.name),...state.sessions.map(s=>s.trainer)].filter(Boolean))];
  fields=opDate('Date proposée','date',v.date,true)+opService(v.service)+opTitle('Thème / sujet','title',v.title)+opSelect('Format','type',['Microformation','Formation','Atelier pratique'],v.type||'Microformation')+field('Durée (minutes)','minutes',v.minutes||15,'number',true,'min="5" max="1440" step="1"')+field('Formateur','trainer',v.trainer||'','text',false,'list="op-trainers-list"')+`<datalist id="op-trainers-list">${trainerNames.map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>`+notes('Objectif et activité pratique','objective',true)+opSelect('Statut','status',M.PLAN_STATUS,v.status||'À préparer')+opSelect('Module du catalogue (facultatif)','courseId',courses().map(c=>[c.id,c.id+' · '+c.title]),v.courseId||'',false,'Aucun')+opSelect('Session à rattacher (facultatif)','sessionId',state.sessions.map(s=>[s.id,(course(s.courseId)?.title||s.courseId)+' · '+fmt(startDate(s))+' · '+s.status]),v.sessionId||'',false,'Pas encore planifiée')+opSelect('Anomalie à traiter (facultatif)','anomalyId',opItems('anomalies').map(a=>[a.id,a.title]),v.anomalyId||'',false,'Aucune')+notes('Résultat / notes','notes');
 }else if(k==='trainers'){
  fields=opTitle('Nom du formateur','name',v.name)+opSelect('Type','type',['Interne','Externe'],v.type||'Interne')+f('Expertise / spécialité','specialty',true)+f('Service ou organisme','organization')+field('Email professionnel','email',v.email||'','email')+notes('Observations','notes');
 }else if(k==='followups'){
  const row=M.trainingFollowups(state,today()).find(r=>r.recordId===v.recordId);if(!row){toast('Formation non éligible au suivi.');return;}
  fields=opHidden('recordId',row.recordId)+opDate('Date du suivi','date',v.date)+opSelect('Transfert des acquis','result',['Acquis appliqués','Application partielle','Non appliqués','Non observé'],v.result||'Non observé')+notes('Observation terrain / retour du responsable','notes',true)+notes('Action complémentaire','nextAction');
  extra=`<p class="note neutral">${esc(row.name)} · ${esc(course(row.courseId)?.title||row.courseId)} · Échéance J+7 : ${fmt(row.due)}</p>`;
 }else return;
 if(['plans','feedback','trainers'].includes(k)&&v.interviewId)fields+=opHidden('interviewId',v.interviewId)+opHidden('interviewQuestion',v.interviewQuestion);
 modal((old?'Modifier : ':'Nouveau : ')+opNames[k],`<form id="op-form" class="op-form"><div class="form-grid">${fields}</div>${extra}${actionsForm('Enregistrer')}</form>`,'PILOTAGE OPÉRATIONNEL');
 const form=$('#op-form');
 if(['observations','anomalies','feedback'].includes(k))opBindPeople(form,k);
 if(k==='interviews')opBindInterview(form);
 if(k==='observations')form.querySelector('[name=gridId]').onchange=ev=>{$('#op-checks').innerHTML=opRenderChecks(ev.target.value,old);};
 form.onsubmit=async ev=>{
  ev.preventDefault();const fd=new FormData(form),value=Object.fromEntries(fd);
  if(k==='interviews')value.answers=Object.fromEntries(M.INTERVIEW_QUESTIONS.map(q=>[q.id,fd.get('answer-'+q.id)]));
  if(k==='grids')value.criteria=value.criteria.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(k==='observations'){try{value.facts=opFactsFromForm(form);}catch(e){return errorIn(form,e.message);}value.job=value.jobChoice==='__manual__'?value.jobManual:value.jobChoice;delete value.employeeId;value.checks=[];for(let i=0;fd.has('check-label-'+i);i++)value.checks.push({label:fd.get('check-label-'+i),result:fd.get('check-result-'+i),comment:fd.get('check-comment-'+i)});}
  if(['feedback','anomalies'].includes(k)&&!value.employeeId&&form.querySelector('[data-employee-search]').value.trim())return errorIn(form,'Confirmez le salarié concerné dans les résultats, ou effacez la recherche.');
  if(k==='anomalies'){value.title=value.anomalyChoice==='__manual__'?value.title:value.anomalyChoice;if(!value.title?.trim())return errorIn(form,'Choisissez ou saisissez un objet.');if(value.ownerChoice==='__manual__'&&!value.owner?.trim())return errorIn(form,'Précisez le responsable du traitement.');}
  const before=new Set(opItems(k).map(x=>x.id)),submit=$('button[type=submit]',form);submit.disabled=true;
  if(await save(()=>{},'Pilotage · '+opNames[k],{academyCommand:{action:'ops-save',collection:k,id:id||undefined,value}})){
   if(value.service)opLastService=value.service;if(k==='interviews')opWeek=value.date;const created=opItems(k).find(x=>!before.has(x.id));close();
   opNavigate(k,k==='followups'?value.recordId:id||created?.id);toast('Enregistrement effectué.');
  }else if(submit.isConnected)submit.disabled=false;
 };
}
function opNotFound(){return '<section class="panel">'+empty('Élément introuvable','Il a peut-être été retiré ou ne fait pas partie de votre périmètre.')+'</section>';}
function opDetails(k,id){
 const x=opItems(k).find(r=>r.id===id);if(!x)return opNotFound();
 const detail=(label,value)=>`<div class="op-detail"><span>${esc(label)}</span><p>${esc(value||'—')}</p></div>`;
 const back=opLink('Retour au registre',k==='interviews'?'#observations/entretiens':'#'+opLinks[k][0]);
 let main='',actions=opButton('Modifier',k,id,'primary');
 if(k==='observations'){
  main=detail('Type',x.type)+detail('Métier',x.job)+detail('Constat',x.notes)+`<div class="op-detail full"><h3>Faits individuels</h3>${x.facts?.length?x.facts.map((f,i)=>`<article class="op-fact-summary">${opEmployeeReference(f.employeeId)}<div><strong>${esc(f.kind)}</strong>${f.time?' · '+esc(f.time):''}<p>${esc(f.details)}</p><button type="button" class="btn small" data-op="from-fact" data-id="${esc(id)}" data-index="${i}">Créer une anomalie liée à ce fait</button></div></article>`).join(''):'<p class="tiny muted">Aucun fait individuel rattaché.</p>'}</div>`+`<div class="op-detail full"><h3>Grille observée</h3>${x.checks?.length?x.checks.map(c=>`<div class="op-check-detail"><strong>${esc(c.label)}</strong>${opPill(c.result)}<small>${esc(c.comment)}</small></div>`).join(''):'Aucun critère renseigné.'}</div>`;
  actions+=`<button class="btn soft" data-op="from-source" data-k="observations" data-id="${esc(id)}">Créer une anomalie</button>`;
  if(x.recordId&&record(x.recordId))main+=`<div class="op-detail full">${btn('Ouvrir le diagnostic individuel','evaluation-open','soft',`data-id="${esc(x.recordId)}" data-stage="initial"`)}</div>`;
  main+=`<div class="op-detail full"><h3>Anomalies liées</h3>${opList(opItems('anomalies').filter(a=>a.sourceKind===k&&a.sourceId===id),'anomalies')}</div>`;
 }else if(k==='interviews'){
  main=detail('Responsable(s) rencontré(s)',x.responsible)+detail('Durée',x.minutes?x.minutes+' min':'')+detail('État du questionnaire',x.status)+detail('Décisions / prochaines actions',x.decisions)+opInterviewDetails(x);
 }else if(k==='anomalies'){
  const source=x.sourceId?opItems(x.sourceKind).find(r=>r.id===x.sourceId):null;
  main=`<div class="op-detail full"><h3>Salarié concerné</h3>${opEmployeeReference(x.employeeId)}</div>`+detail('Gravité',x.severity)+detail('Thématique',x.theme)+detail('Responsable du traitement',x.owner)+detail('Service chargé du traitement',x.ownerService)+detail('Statut',x.status)+detail('Constat',x.description)+detail('Méthode d’analyse',x.causeMethod)+detail('Cause identifiée',x.cause)+detail('Preuve de clôture',x.closure);
  if(source&&x.sourceKind!=='interviews')main+=`<div class="op-detail full">Origine : <a href="${esc(opHref(x.sourceKind,source.id))}">${esc(source.title||source.theme)}</a></div>`;
  main+=`<div class="op-detail full"><div class="panel-head"><h3>Actions correctives</h3>${x.status!=='Clôturée'?`<button class="btn primary small" data-op="new-action" data-id="${esc(id)}">Ajouter une action</button>`:''}</div>${opList(opItems('actions').filter(a=>a.anomalyId===id),'actions',{meta:a=>a.owner+' · '+fmt(a.due)})}</div><div class="op-detail full"><div class="panel-head"><h3>Formations liées</h3><button class="btn small" data-op="new-plan" data-id="${esc(id)}">Prévoir une formation</button></div>${opList(opItems('plans').filter(a=>a.anomalyId===id),'plans')}</div>`;
 }else if(k==='actions'){
  const a=opItems('anomalies').find(a=>a.id===x.anomalyId);
  main=detail('Responsable',x.owner)+detail('Échéance',fmt(x.due))+detail('Type',x.type)+detail('Statut',x.status)+detail('Preuve / efficacité',x.evidence)+detail('Contrôle réalisé',x.verifiedDate?fmt(x.verifiedDate):'');
  if(a)main+=`<div class="op-detail full"><a href="${esc(opHref('anomalies',a.id))}">Anomalie d’origine : ${esc(a.title)}</a></div>`;
 }else if(k==='feedback'){
  main=`<div class="op-detail full"><h3>Salarié concerné</h3>${opEmployeeReference(x.employeeId)}</div>`+detail('Canal',x.channel)+detail('Nature',x.sentiment)+detail('Thème',x.theme)+detail('Statut',x.status)+detail('Priorité',x.severity)+detail('Référence',x.reference)+detail('Synthèse anonymisée',x.summary);
  actions+=`<button class="btn soft" data-op="from-source" data-k="feedback" data-id="${esc(id)}">Créer une anomalie</button>`;
  main+=`<div class="op-detail full"><h3>Anomalies liées</h3>${opList(opItems('anomalies').filter(a=>a.sourceKind===k&&a.sourceId===id),'anomalies')}</div>`;
 }else if(k==='plans'){
  main=detail('Format',x.type)+detail('Durée prévue',x.minutes+' min')+detail('Formateur',x.trainer)+detail('Statut',x.status)+detail('Objectif et activité',x.objective)+detail('Résultat / notes',x.notes);
  if(x.courseId)main+=detail('Catalogue',course(x.courseId)?.title||x.courseId);
  if(x.sessionId&&session(x.sessionId))main+=`<div class="op-detail full">${btn('Ouvrir la session','session-open','soft',`data-id="${esc(x.sessionId)}"`)}</div>`;
  else actions+=`<button class="btn soft" data-op="plan-session" data-id="${esc(id)}">Planifier cette activité</button>`;
  if(x.anomalyId&&opItems('anomalies').some(a=>a.id===x.anomalyId))main+=`<div class="op-detail full"><a href="${esc(opHref('anomalies',x.anomalyId))}">Anomalie d’origine</a></div>`;
 }else if(k==='trainers')main=detail('Type',x.type)+detail('Expertise',x.specialty)+detail('Service / organisme',x.organization)+detail('Email professionnel',x.email)+detail('Observations',x.notes);
 else if(k==='grids')main=detail('Métier',x.job)+`<div class="op-detail full"><h3>Critères</h3><ul>${x.criteria.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`;
 main+=opInterviewOrigin(x);
 return heading(esc(x.title||x.name||x.theme||opNames[k]),esc([x.date?fmt(x.date):'',x.service||''].filter(Boolean).join(' · ')),back+actions,'PILOTAGE OPÉRATIONNEL')+`<section class="panel op-detail-grid">${main}<div class="op-detail full tiny muted">Dernière modification : ${esc(x.updatedByName||'Académie')} · ${esc(new Date(x.updatedAt).toLocaleString('fr-FR',{timeZone:'Africa/Libreville'}))}</div></section>`;
}
function observationsView(id){
 if(!opCan())return '';
 const tabs=[['','Toutes les observations'],['rondes','Rondes quotidiennes'],['grilles','Grilles par métier'],['diagnostics','Diagnostics initiaux'],['entretiens','Entretiens responsables d’unité']];
 if(id?.startsWith('entretien:'))return opDetails('interviews',opDecode(id.slice(10)));
 if(id?.startsWith('grid:'))return opDetails('grids',opDecode(id.slice(5)));
 if(id&&!tabs.some(t=>t[0]===id))return opDetails('observations',opDecode(id));
 const tab=id||'',type=tab==='rondes'?'Ronde quotidienne':tab==='diagnostics'?'Diagnostic initial':'';
 const head=heading('Observations terrain','Rondes, constats factuels et diagnostics avant formation.',tab==='entretiens'?'<button class="btn primary" data-op="new-interview">Nouvel entretien</button>'+opExportButton('interviews'):tab==='grilles'?opButton('Nouvelle grille','grids','','primary'):`<button class="btn primary" data-op="new-observation" data-type="${esc(type||'Ronde quotidienne')}">${icon('plus')} Nouvelle observation</button>`+opExportButton('observations'),'PILOTAGE OPÉRATIONNEL')+opTabs('observations',tabs,tab);
 if(tab==='entretiens')return opInterviewView(head);
 if(tab==='grilles')return head+`<div class="op-grid-cards">${opModel().gridList(state).map(g=>`<article class="panel op-grid-card"><h3>${esc(g.name)}</h3><p class="muted">${esc(g.job)} · ${g.criteria.length} critères</p><ul>${g.criteria.map(c=>`<li>${esc(c)}</li>`).join('')}</ul><div class="actions"><button class="btn primary small" data-op="use-grid" data-id="${esc(g.id)}">Observer avec cette grille</button>${g.id.startsWith('preset-')?'':opButton('Modifier','grids',g.id)}</div></article>`).join('')}</div>`;
 const rows=opFiltered(opDateOrder(opItems('observations').filter(o=>!type||o.type===type)),'observations');
 return head+`<section class="panel">${opFilterBar('observations')}${opList(rows,'observations',{note:o=>(o.facts?.length?o.facts.length+' fait(s) individuel(s) · ':'')+(o.checks?.length?o.checks.filter(c=>c.result==='Conforme').length+' conformes / '+o.checks.filter(c=>c.result!=='Non observé').length+' observés':o.notes?.slice(0,100)||'')})}</section>`;
}
function anomaliesView(id){
 if(!opCan())return '';
 const tabs=[['','Registre des anomalies'],['causes','Analyse des causes'],['actions','Actions correctives']];
 if(id?.startsWith('action:'))return opDetails('actions',opDecode(id.slice(7)));
 if(id&&!tabs.some(t=>t[0]===id))return opDetails('anomalies',opDecode(id));
 const tab=id||'',isAction=tab==='actions',M=opModel(),rows=isAction?[...opItems('actions')].sort((a,b)=>a.due.localeCompare(b.due)):opDateOrder(opItems('anomalies'));
 return heading('Dysfonctionnements','Du constat à la vérification des actions correctives.',(isAction?opButton('Nouvelle action','actions','','primary'):opButton('Signaler une anomalie','anomalies','','primary'))+opExportButton(isAction?'actions':'anomalies'),'PILOTAGE OPÉRATIONNEL')+opTabs('anomalies',tabs,tab)+
 `<div class="op-kpis small-kpis">${opKpi('Ouvertes',opItems('anomalies').filter(a=>a.status!=='Clôturée').length,'Registre','#anomalies')}${opKpi('Causes à analyser',opItems('anomalies').filter(a=>!a.cause&&a.status!=='Clôturée').length,'Constats ouverts','#anomalies/causes')}${opKpi('Actions en retard',opItems('actions').filter(a=>M.overdue(a,today())).length,'Non vérifiées','#anomalies/actions','danger')}</div><section class="panel">${opFilterBar(isAction?'actions':'anomalies',isAction?M.ACTION_STATUS:M.ANOMALY_STATUS)}${opList(opFiltered(rows,isAction?'actions':'anomalies'),isAction?'actions':'anomalies',isAction?{meta:a=>a.service+' · '+a.owner+' · '+fmt(a.due),status:a=>M.overdue(a,today())?'En retard':a.status}:tab==='causes'?{note:a=>a.cause?a.cause.slice(0,150):'Cause à analyser'}:{note:a=>[a.employeeId&&emp(a.employeeId)?fullName(emp(a.employeeId)):'',a.owner?'Responsable : '+a.owner:'Responsable à définir'].filter(Boolean).join(' · ')})}</section>`;
}
const opChannelTabs=[['','Tous les canaux'],['facebook','Facebook'],['instagram','Instagram'],['google','Google Business'],['whatsapp','WhatsApp'],['irl','IRL (en présentiel)'],['reclamations','Analyse des réclamations']];
function experienceView(id){
 if(!opCan())return '';
 if(id&&!opChannelTabs.some(t=>t[0]===id))return opDetails('feedback',opDecode(id));
 const tab=id||'',channel=opChannelTabs.find(t=>t[0]===tab)?.[1],M=opModel(),all=opItems('feedback'),subset=all.filter(x=>!tab||tab==='reclamations'?(!tab||x.sentiment==='Réclamation'):x.channel===channel),m=M.operationalSummary(state,today(),opWeek||today());
 const complaints=all.filter(x=>x.sentiment==='Réclamation'&&x.date>=m.start&&x.date<=m.end),complaintChannels=M.CHANNELS.map(label=>({label,count:complaints.filter(x=>x.channel===label).length})).filter(x=>x.count);
 const actions=`<button class="btn primary" data-op="new-feedback" data-channel="${esc(M.CHANNELS.includes(channel)?channel:'WhatsApp')}">Nouveau retour</button><button class="btn" data-op="import-feedback">Import Excel / CSV</button><button class="btn" data-op="export-feedback">Exporter</button>`;
 return heading('Expérience patient','Réclamations, suggestions et signaux positifs. Saisies et imports de synthèses anonymisées.',actions,'PILOTAGE OPÉRATIONNEL')+opTabs('experience',opChannelTabs,tab)+
 (tab==='reclamations'?`<div class="op-two">${opBars('Réclamations par canal · semaine',complaintChannels)}${opBars('Nature de tous les retours · semaine',m.bySentiment)}</div>`:'')+
 `<section class="panel">${opFilterBar('feedback',M.FEEDBACK_STATUS)}${opList(opFiltered(opDateOrder(subset),'feedback'),'feedback',{title:x=>x.theme+' · '+x.sentiment,meta:x=>fmt(x.date)+' · '+x.channel+' · '+x.service,note:x=>(x.employeeId&&emp(x.employeeId)?fullName(emp(x.employeeId))+' · ':'')+x.summary.slice(0,130)})}</section>`;
}
function formationsOpsView(id){
 if(!opCan())return '';
 const tabs=[['','Mini-plan hebdomadaire'],['micro','Microformations'],['trainers','Formateurs'],['catalogue','Catalogue','#catalogue'],['planning','Calendrier','#planning'],['register','Registre / émargement','#academy/register'],['certificates','Attestations','#certificates']];
 if(id?.startsWith('plan:'))return opDetails('plans',opDecode(id.slice(5)));
 if(id?.startsWith('trainer:'))return opDetails('trainers',opDecode(id.slice(8)));
 const tab=id||'',head=heading('Formations','Planifier des interventions courtes et rattacher les sessions aux passeports.',tab==='trainers'?opButton('Nouveau formateur','trainers','','primary'):`<button class="btn primary" data-op="new-training" data-type="Microformation">Prévoir une activité</button>`+opExportButton('plans'),'PILOTAGE OPÉRATIONNEL')+opTabs('formations',tabs,tab);
 if(tab==='trainers'){
  const known=new Set(opItems('trainers').map(t=>norm(t.name))),derived=[...new Set(state.sessions.map(s=>s.trainer).filter(Boolean))].filter(n=>!known.has(norm(n)));
  return head+`<section class="panel"><h2>Annuaire des formateurs</h2>${opList(opItems('trainers'),'trainers',{meta:t=>[t.type,t.specialty,t.organization].filter(Boolean).join(' · ')})}${derived.length?`<h3>Intervenants détectés dans les sessions</h3>${derived.map(n=>`<div class="op-row"><strong>${esc(n)}</strong><button class="btn small" data-op="trainer-from" data-name="${esc(n)}">Compléter la fiche</button></div>`).join('')}`:''}</section>`;
 }
 const M=opModel(),m=M.operationalSummary(state,today(),opWeek||today()),all=opItems('plans').filter(p=>p.date>=m.start&&p.date<=m.end&&(!tab||p.type==='Microformation')).sort((a,b)=>a.date.localeCompare(b.date));
 return head+opWeekControl(m)+`<div class="op-kpis small-kpis">${opKpi('Activités prévues',m.plans,'Semaine','#formations')}${opKpi('Microformations',m.micro,'Semaine','#formations/micro')}${opKpi('Déclarées réalisées',m.planDone,'Vérifier le registre','#academy/register')}</div><section class="panel">${opFilterBar('plans',M.PLAN_STATUS)}${opList(opFiltered(all,'plans'),'plans',{meta:x=>fmt(x.date)+' · '+x.service+' · '+x.minutes+' min · '+(x.trainer||'Formateur à définir')})}</section>`;
}
function opJ7Detail(recordId){
 const x=opModel().trainingFollowups(state,today()).find(r=>r.recordId===recordId);if(!x)return opNotFound();
 const saved=x.followup,btnEdit=`<button class="btn primary" data-op="j7" data-id="${esc(recordId)}">${saved?'Modifier le suivi':'Renseigner le suivi'}</button>`;
 return heading('Suivi J+7 · '+esc(x.name),esc(course(x.courseId)?.title||x.courseId)+' · Échéance '+fmt(x.due),opLink('Retour','#evaluations/j7')+btnEdit,'ÉVALUATIONS')+`<section class="panel op-detail-grid"><div class="op-detail"><span>Service</span><p>${esc(x.service)}</p></div><div class="op-detail"><span>Statut</span>${opPill(x.status)}</div><div class="op-detail"><span>Date du suivi</span><p>${saved?fmt(saved.date):'À renseigner'}</p></div><div class="op-detail"><span>Résultat</span><p>${esc(saved?.result||'Non renseigné')}</p></div><div class="op-detail full"><span>Observation</span><p>${esc(saved?.notes||'—')}</p></div><div class="op-detail full"><span>Action complémentaire</span><p>${esc(saved?.nextAction||'—')}</p></div><div class="op-detail full">${opLink('Ouvrir le passeport','#employees/'+x.employeeId)} ${btn('Évaluation des acquis','evaluation-open','soft',`data-id="${esc(recordId)}"`)} ${btn('Suivi J+30','evaluation-open','soft',`data-id="${esc(recordId)}" data-stage="manager"`)}</div></section>`;
}
function opEvaluationsView(id){
 if(!opCan())return evaluationsView();
 const tab=id||'',tabs=[['','Toutes les évaluations'],['initial','Diagnostic initial'],['j0','Évaluation des acquis'],['j7','Suivi J+7'],['j30','Efficacité J+30']];
 if(tab.startsWith('j7:'))return opJ7Detail(opDecode(tab.slice(3)));
 const nav=opTabs('evaluations',tabs,tab);
 if(!tab)return nav+evaluationsView();
 if(tab==='j7'){const rows=opModel().trainingFollowups(state,today());return heading('Suivi J+7','Vérifiez les premiers usages des acquis après une session réalisée.',opExportButton('followups'),'ÉVALUATIONS')+nav+`<section class="panel">${opFilterBar('j7',['À venir','À faire aujourd’hui','En retard','Renseigné'])}${opList(opFiltered(rows,'j7'),'followups',{title:r=>r.name+' · '+(course(r.courseId)?.title||r.courseId),meta:r=>r.service+' · Échéance '+fmt(r.due)})}</section>`;}
 const stage=tab==='j30'?'manager':tab;
 if(!['initial','j0','manager'].includes(stage))return nav+evaluationsView();
 const eligible=state.records.filter(r=>r.decision!=='Refusée'&&(stage==='initial'||completed(r)));
 const rows=eligible.map(r=>({id:r.id,title:fullName(emp(r.employeeId))+' · '+(course(r.courseId)?.title||r.courseId),service:emp(r.employeeId)?.service,status:r.evaluations[stage]?'Renseigné':'À renseigner',r}));
 return heading(tabs.find(t=>t[0]===tab)?.[1]||'Évaluation','Accès direct aux fiches du protocole.','','ÉVALUATIONS')+nav+`<section class="panel">${opFilterBar('evaluation-stage',['À renseigner','Renseigné'])}<div class="op-list">${opFiltered(rows,'evaluation-stage').map(x=>`<article class="op-row"><div><strong>${esc(x.title)}</strong><p>${esc(x.service||'')}${stage==='manager'&&due(x.r)?' · Échéance '+fmt(due(x.r).start):''}</p></div><div class="op-row-end">${opPill(x.status)}${btn('Ouvrir la fiche','evaluation-open','small',`data-id="${esc(x.id)}" data-stage="${stage}"`)}</div></article>`).join('')||'<div class="op-empty">Aucune fiche pour cette sélection.</div>'}</div></section>`;
}
function opReportingView(id){
 if(!opCan())return '';
 if(id?.startsWith('report:')){
  const r=opItems('reports').find(r=>r.id===id.slice(7));if(!r)return opNotFound();
  return heading('Rapport transmis',fmt(r.start)+' – '+fmt(r.end),opLink('Retour','#reporting')+`<button class="btn" data-op="print-report" data-id="${esc(r.id)}">Imprimer / PDF</button>`,'REPORTING DIRECTION')+`<section class="panel"><div class="op-report-text">${esc(r.body)}</div></section>`;
 }
 const M=opModel(),m=M.operationalSummary(state,today(),opWeek||today()),actions='<button class="btn primary" data-op="send-report">Préparer et transmettre</button><button class="btn" data-op="export-report">Export Excel</button><button class="btn" data-op="print-report">Imprimer / PDF</button>';
 return heading('Reporting Direction','Synthèse hebdomadaire du pilotage. Les indicateurs proviennent des registres enregistrés.',actions,'PILOTAGE OPÉRATIONNEL')+opWeekControl(m)+opTabs('reporting',[['','Synthèse opérationnelle'],['formation','Rapport formation','#academy/week'],['archives','Archives formation','#academy/archive']], '')+
 `<section class="panel op-report-text">${esc(M.reportBody(m,'À compléter lors de la transmission.'))}</section><div class="op-two">${opBars('Anomalies par thématique',m.byTheme)}${opBars('Retours par canal',m.byChannel)}</div><section class="panel"><h2>Rapports transmis à la Direction</h2>${opList([...opItems('reports')].reverse(),'reports',{title:r=>'Semaine du '+fmt(r.start),meta:r=>fmt(r.start)+' – '+fmt(r.end)+' · Transmis le '+new Date(r.createdAt).toLocaleDateString('fr-FR')})}</section>`;
}
function opReportForm(){
 const m=opModel().operationalSummary(state,today(),opWeek||today());
 modal('Transmettre le reporting',`<form id="op-report-form"><div class="op-report-text note neutral">${esc(opModel().reportBody(m,''))}</div>${textfield('Priorités, décisions attendues et besoins (sans données identifiantes)','notes','',true)}${actionsForm('Transmettre à la Direction')}</form>`,'REPORTING HEBDOMADAIRE');
 const form=$('#op-report-form');form.onsubmit=async ev=>{ev.preventDefault();const notes=new FormData(form).get('notes');if(await save(()=>{},'Transmission du rapport opérationnel',{academyCommand:{action:'ops-report',day:opWeek||today(),notes}})){close();render();toast('Rapport transmis dans la messagerie Direction.');}};
}
const opExport=(rows,name,sheet='Registre')=>{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows.length?rows:[{Information:'Aucun élément'}]),sheet);XLSX.writeFile(wb,name+'.xlsx');};
function opExportRegister(k){
 let rows=[];
 if(k==='observations')rows=opItems(k).map(x=>({Date:x.date,Type:x.type,Service:x.service,Métier:x.job,Objet:x.title,Constat:x.notes,'Faits individuels':(x.facts||[]).map(f=>[opEmployeeLabel(emp(f.employeeId)),f.kind,f.time,f.details].filter(Boolean).join(' · ')).join(' | '),Grille:(x.checks||[]).map(c=>c.label+' : '+c.result+(c.comment?' ('+c.comment+')':'')).join(' | '),'Modifié par':x.updatedByName}));
 else if(k==='interviews'){const M=opModel(),c=M.interviewCoverage(state,opWeek||today());rows=opItems(k).filter(x=>x.date>=c.start&&x.date<=c.end).map(x=>({Date:x.date,Service:x.service,'Responsable(s)':x.responsible,'Durée (min)':x.minutes??'',Statut:x.status,...Object.fromEntries(M.INTERVIEW_QUESTIONS.map(q=>[q.question,x.answers?.[q.id]||''])),'Décisions / suites':x.decisions}));}
 else if(k==='anomalies')rows=opItems(k).map(x=>({Date:x.date,Service:x.service,Thème:x.theme,Anomalie:x.title,'Salarié concerné':opEmployeeLabel(emp(x.employeeId)),Constat:x.description,Gravité:x.severity,Responsable:x.owner,'Service du responsable':x.ownerService||'',Statut:x.status,Méthode:x.causeMethod,Cause:x.cause,Clôture:x.closure,'Date clôture':x.closedDate}));
 else if(k==='actions')rows=opItems(k).map(x=>({Anomalie:opItems('anomalies').find(a=>a.id===x.anomalyId)?.title||'',Service:x.service,Action:x.title,Type:x.type,Responsable:x.owner,Échéance:x.due,Statut:x.status,Preuve:x.evidence,Vérification:x.verifiedDate}));
 else if(k==='plans')rows=opItems(k).map(x=>({Date:x.date,Service:x.service,Thème:x.title,Format:x.type,Minutes:x.minutes,Formateur:x.trainer,Objectif:x.objective,Statut:x.status,Module:x.courseId,Session:x.sessionId,Notes:x.notes}));
 else if(k==='followups')rows=opModel().trainingFollowups(state,today()).map(x=>({Salarié:x.name,Service:x.service,Module:x.courseId,'Fin de formation':x.end,'Échéance J+7':x.due,Statut:x.status,'Date du suivi':x.followup?.date||'',Résultat:x.followup?.result||'',Observation:x.followup?.notes||'','Action complémentaire':x.followup?.nextAction||''}));
 else return;
 opExport(rows,'Registre_'+k+'_CDL_'+today());
}
function opReportExport(){
 const m=opModel().operationalSummary(state,today(),opWeek||today()),wb=XLSX.utils.book_new(),metrics=Object.entries(m).filter(([,v])=>!Array.isArray(v)).map(([clé,valeur])=>({Indicateur:clé,Valeur:valeur}));
 XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(metrics),'Indicateurs');
 for(const [key,label] of [['byService','Services'],['byTheme','Thèmes'],['bySeverity','Gravité'],['byChannel','Canaux'],['bySentiment','Nature']])XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(m[key].length?m[key]:[{label:'Aucun',count:0}]),label);
 XLSX.writeFile(wb,'Reporting_operationnel_CDL_'+m.start+'.xlsx');
}
function opPrintReport(id){
 const saved=id?opItems('reports').find(r=>r.id===id):null,m=opModel().operationalSummary(state,today(),opWeek||today()),body=saved?.body||opModel().reportBody(m,'');
 printHTML(`<article class="print-passport"><img class="cert-logo" src="assets/logo-walyah.png" alt="Walyah Académie"><h1>Reporting opérationnel CDL</h1><div style="white-space:pre-wrap">${esc(body)}</div></article>`,'Reporting opérationnel '+(saved?.start||m.start));
}
const OP_FEEDBACK_COLS=['date','channel','service','theme','sentiment','summary','reference','severity','status'];
const OP_FEEDBACK_LABELS=['Date','Canal','Service','Thème','Nature','Synthèse','Référence','Priorité','Statut'];
function opFeedbackTemplate(){
 const wb=XLSX.utils.book_new(),sheet=XLSX.utils.aoa_to_sheet([OP_FEEDBACK_LABELS]);XLSX.utils.book_append_sheet(wb,sheet,'Retours');
 const M=opModel();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Champ','Valeurs autorisées / format'],['date','AAAA-MM-JJ'],['channel',M.CHANNELS.join(' | ')],['service','Service ou unité'],['theme',M.THEMES.join(' | ')],['sentiment',M.SENTIMENTS.join(' | ')],['summary','Synthèse anonymisée sans identité ou données médicales'],['reference','Référence non nominative facultative'],['severity',M.SEVERITIES.join(' | ')],['status',M.FEEDBACK_STATUS.join(' | ')]]),'Aide');
 XLSX.writeFile(wb,'Modele_retours_patient_CDL.xlsx');
}
function opFeedbackImport(){
 modal('Importer des retours patient',`<p>Utilisez le modèle Excel ou un CSV avec les mêmes colonnes. Les doublons exacts sont ignorés. Anonymisez les messages avant import.</p><button class="btn" data-op="feedback-template">Télécharger le modèle</button><form id="op-feedback-import"><label class="field"><span>Fichier Excel ou CSV</span><input type="file" accept=".xlsx,.xls,.csv" required name="file"></label>${actionsForm('Analyser le fichier')}</form>`,'EXPÉRIENCE PATIENT');
 const form=$('#op-feedback-import');form.onsubmit=async ev=>{
  ev.preventDefault();try{
   const file=form.elements.file.files[0];if(file.size>5*1024*1024)throw Error('Limite de 5 Mo.');
   const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false,sheetRows:502}),sheet=wb.Sheets['Retours']||wb.Sheets[wb.SheetNames[0]],rows=XLSX.utils.sheet_to_json(sheet,{defval:'',raw:true});
   if(rows.length>500)throw Error('Limite de 500 lignes.');
   const aliases={date:'date',channel:'channel',canal:'channel',service:'service',theme:'theme',thematique:'theme',sentiment:'sentiment',nature:'sentiment',summary:'summary',synthese:'summary',reference:'reference',severity:'severity',gravite:'severity',priorite:'severity',status:'status',statut:'status'};
   const input=rows.map(row=>{const values={};for(const [col,val] of Object.entries(row)){const k=aliases[norm(col)];if(k)values[k]=k==='date'?(WalyahExperience.importDate?WalyahExperience.importDate(val,!!wb.Workbook?.WBProps?.date1904):typeof val==='number'?XLSX.SSF.format('yyyy-mm-dd',val):String(val)):String(val??'').trim();}return values;});
   const report=opModel().analyzeFeedback(input,opItems('feedback'),today()),ready=report.filter(r=>r.status==='Prêt').length,invalid=report.filter(r=>r.status==='À corriger').length;
   opImportDraft=input;modal('Vérifier les retours',`<div class="pill-list">${pill(ready+' prêt(s)','green')}${pill(report.filter(r=>r.status==='Doublon').length+' doublon(s)','blue')}${pill(invalid+' à corriger',invalid?'red':'green')}</div><div class="table-wrap"><table><thead><tr><th>Ligne</th><th>Canal / thème</th><th>Contrôle</th></tr></thead><tbody>${report.map(r=>`<tr><td>${r.line}</td><td>${esc(r.value?[r.value.channel,r.value.theme].join(' · '):'')}</td><td>${esc(r.error||r.status)}</td></tr>`).join('')}</tbody></table></div><div class="form-actions"><button class="btn" data-op="import-feedback">Changer de fichier</button><button class="btn primary" data-op="confirm-feedback" ${!ready||invalid?'disabled':''}>Importer ${ready} retour(s)</button></div>`,'EXPÉRIENCE PATIENT');
  }catch(e){errorIn(form,e.message);}
 };
}
async function openOperationalNotification(n){
 if(!opCan())return false;
 const k=n.opsCollection;if(!opLinks[k])return false;
 if(k==='interviews'&&n.targetId.startsWith('week:')){const day=n.targetId.slice(5);if(opModel().validDay(day)){opWeek=day;location.hash='#observations/entretiens';render();return true;}}
 if(k==='followups'){
  const item=opItems(k).find(x=>x.id===n.targetId);const id=item?.recordId||n.targetId;if(opModel().trainingFollowups(state,today()).some(r=>r.recordId===id)){opNavigate(k,id);return true;}
 }else if(opItems(k).some(x=>x.id===n.targetId)){opNavigate(k,n.targetId);return true;}
 return false;
}
document.addEventListener('submit',ev=>{const f=ev.target.closest?.('[data-op-filter]');if(!f)return;ev.preventDefault();opFilters[f.dataset.opFilter]=Object.fromEntries(new FormData(f));render();});
document.addEventListener('change',ev=>{if(ev.target.id==='op-week-date'){opWeek=ev.target.value||today();render();}});
document.addEventListener('click',async ev=>{
 const b=ev.target.closest('[data-op]');if(!b||!opCan())return;
 const {op,k,id,key,type,channel,name}=b.dataset;
 if(op==='edit')opForm(k,id||'');
 else if(op==='new-round')opForm('observations','',{type:'Ronde quotidienne',title:'Ronde du '+fmt(today())});
 else if(op==='new-observation')opForm('observations','',{type});
 else if(op==='use-grid'){const g=opModel().gridList(state).find(g=>g.id===id);if(g)opForm('observations','',{type:'Grille métier',gridId:g.id,job:g.job,title:g.name});}
 else if(op==='new-interview'){const c=opModel().weekBounds(opWeek||today()),d=today();opForm('interviews','',{service:b.dataset.service||'',date:d>=c.start&&d<=c.end?d:''});}
 else if(op==='interview-followup'){
  const x=opItems('interviews').find(x=>x.id===id),q=opModel().INTERVIEW_QUESTIONS.find(q=>q.id===b.dataset.question),answer=x?.answers?.[q?.id];
  if(!x||!q||!answer||!q.links.includes(k))return;
  const link={interviewId:id,interviewQuestion:q.id},description='Signalé lors de l’entretien du '+fmt(x.date)+' : '+answer;
  if(k==='anomalies')opForm(k,'',{service:x.service,date:x.date,title:q.focus,description,theme:q.theme,sourceKind:'interviews',sourceId:id,sourceQuestion:q.id});
  else if(k==='plans')opForm(k,'',{...link,service:x.service,date:today(),type:'Microformation',objective:answer});
  else if(k==='feedback')opForm(k,'',{...link,service:x.service,date:x.date,channel:'Autre canal',summary:answer,theme:q.theme});
  else if(k==='trainers')opForm(k,'',{...link,organization:x.service,type:'Interne',notes:description.slice(0,1200)});
 }
 else if(op==='new-feedback')opForm('feedback','',{channel});
 else if(op==='new-training')opForm('plans','',{type});
 else if(op==='from-source'){const x=opItems(k).find(x=>x.id===id);if(x)opForm('anomalies','',{sourceKind:k,sourceId:id,service:x.service,title:x.title||x.theme,description:x.notes||x.summary||'',employeeId:k==='feedback'?x.employeeId||'':'',theme:x.theme||'Autre',severity:x.severity||'Modérée',date:x.date});}
 else if(op==='from-fact'){const x=opItems('observations').find(x=>x.id===id),f=x?.facts?.[Number(b.dataset.index)];if(f)opForm('anomalies','',{sourceKind:'observations',sourceId:id,service:x.service,employeeId:f.employeeId,title:f.kind==='Retard'?'Retard du personnel':f.kind,description:[f.time,f.details].filter(Boolean).join(' · '),date:x.date});}
 else if(op==='new-action'){const x=opItems('anomalies').find(x=>x.id===id);if(x)opForm('actions','',{anomalyId:id,owner:x.owner});}
 else if(op==='new-plan'){const x=opItems('anomalies').find(x=>x.id===id);if(x)opForm('plans','',{anomalyId:id,service:x.service,title:x.title});}
 else if(op==='plan-session'){const x=opItems('plans').find(x=>x.id===id);if(x)sessionForm('','',x.date,{courseId:x.courseId,trainer:x.trainer,minutes:x.minutes,notes:x.objective,planId:id});}
 else if(op==='trainer-from')opForm('trainers','',{name});
 else if(op==='j7'){const saved=opItems('followups').find(f=>f.recordId===id);opForm('followups',saved?.id||'',{recordId:id});}
 else if(op==='reset'){delete opFilters[key];render();}
 else if(op==='week'){opWeek=addDays(opWeek||today(),Number(b.dataset.shift));render();}
 else if(op==='week-today'){opWeek=today();render();}
 else if(op==='send-report')opReportForm();
 else if(op==='export-report')opReportExport();
 else if(op==='export-register')opExportRegister(k);
 else if(op==='print-report')opPrintReport(id);
 else if(op==='export-feedback')opExport(opItems('feedback').map(x=>({...Object.fromEntries(OP_FEEDBACK_COLS.map((k,i)=>[OP_FEEDBACK_LABELS[i],x[k]])),'Salarié concerné':x.employeeId?opEmployeeLabel(emp(x.employeeId)):''})),'Retours_patient_CDL_'+today(),'Retours');
 else if(op==='feedback-template')opFeedbackTemplate();
 else if(op==='import-feedback')opFeedbackImport();
 else if(op==='confirm-feedback'&&opImportDraft){b.disabled=true;if(await save(()=>{},'Import retours patient',{academyCommand:{action:'ops-import-feedback',rows:opImportDraft}})){opImportDraft=null;close();go('experience');render();toast('Retours fiables enregistrés sans doublons.');}else if(b.isConnected)b.disabled=false;}
});
