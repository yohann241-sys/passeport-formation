'use strict';
const opModel=()=>WalyahExperience.operations;
const opData=()=>opModel().opsData(state);
const opItems=k=>opData()[k]||[];
const opCan=()=>!!authUser?.academy&&authUser.role==='admin';
const opNames={interviews:'Entretien avec un responsable d’unité',observations:'Observation terrain',grids:'Grille métier',anomalies:'Anomalie',actions:'Action corrective',feedback:'Retour patient',plans:'Activité de formation',trainers:'Formateur',followups:'Suivi J+7',reports:'Rapport'};
const opSavedLocations={interviews:'Terrain → Observations et rondes → Entretiens responsables d’unité',observations:'Terrain → Observations et rondes',grids:'Terrain → Observations et rondes → Grilles métier',anomalies:'Terrain → Anomalies et actions → Registre des anomalies',actions:'Terrain → Anomalies et actions → Actions correctives',feedback:'Expérience patient → Registre des retours',plans:'Formations → Mini-plan de formation',trainers:'Formations → Formateurs',followups:'Passeports → Évaluations et suivi → Suivi J+7'};
const opLinks={interviews:['observations','entretien:'],observations:['observations',''],grids:['observations','grid:'],anomalies:['anomalies',''],actions:['anomalies','action:'],feedback:['experience',''],plans:['formations','plan:'],trainers:['formations','trainer:'],followups:['evaluations','j7:'],reports:['reporting','report:']};
let opReportSections=null,opReportNotes='';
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
const opServices=()=>[...new Set([...state.employees.map(e=>e.service),...opModel().OPS_COLLECTIONS.flatMap(k=>opItems(k).flatMap(x=>k==='observations'?opModel().observationServices(x):[x.service])),'Tous services','Non affecté'].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
function opService(v=''){return field('Service / unité','service',v||opLastService,'text',true,'list="op-service-options" maxlength="150"')+`<datalist id="op-service-options">${opServices().map(s=>`<option value="${esc(s)}"></option>`).join('')}</datalist>`;}
// Sélecteur de salariés : identité explicitement confirmée, résultats classés et filtrés.
const opEmployeeLabel=e=>e?[fullName(e),e?.matricule?'Mat. '+e.matricule:'',e?.service||'Non affecté',e?.poste||'Métier non renseigné'].filter(Boolean).join(' · '):'';
function opEmployeePicker(id='',label='Salarié concerné (facultatif)',name='employeeId'){
 const e=emp(id);
 return `<div class="op-employee-picker full" data-op-picker><span class="op-picker-label">${esc(label)}</span><input type="hidden" name="${esc(name)}" data-employee-id value="${esc(e?.id||'')}"><div data-picked class="op-picked" ${e?'':'hidden'}>${e?opPickedHTML(e):''}</div><div data-picker-search ${e?'hidden':''}><div class="op-picker-controls"><input class="control" type="search" data-employee-search placeholder="Nom, prénom, matricule, métier…" aria-label="Rechercher un salarié" autocomplete="off"><label class="op-picker-all"><input type="checkbox" data-employee-all> Tous services / métiers</label></div><div class="op-picker-results" data-employee-results role="group" aria-label="Résultats de recherche"></div></div></div>`;
}
function opGridSubject(v={},point=false){
 const id=point?v.gridEmployeeId:v.employeeId,scope=(point?v.gridScope:v.observationScope)||(id||!v.id?'individual':'collective');
 return `<section class="op-fact-panel full" data-grid-subject><h3>Attribution de la grille</h3>${opSelect('Périmètre','gridSubjectScope',[['individual','Individuelle — un salarié identifié'],['collective','Collective — équipe / service']],scope)}<div data-grid-person ${scope==='collective'?'hidden':''}>${opEmployeePicker(id||'','Salarié évalué (obligatoire)','gridSubjectEmployee')}</div><p class="tiny muted">Seuls les résultats de cette grille individuelle seront inscrits dans le passeport du salarié sélectionné. Les autres intervenants ne sont pas évalués par cette grille.</p></section>`;
}
function opToggleSubject(subject,hasGrid=true){
 if(!subject)return;subject.hidden=!hasGrid;
 const individual=hasGrid&&subject.querySelector('[name=gridSubjectScope]').value==='individual';
 const person=subject.querySelector('[data-grid-person]');person.hidden=!individual;
 if(individual)opRefreshPicker(person.querySelector('[data-op-picker]'));
}
function opReadSubject(container,required=true){
 const subject=container.querySelector('[data-grid-subject]'),scope=subject.querySelector('[name=gridSubjectScope]').value,employeeId=scope==='individual'?subject.querySelector('[data-employee-id]').value:'';
 if(scope==='individual'&&!employeeId&&required)throw Object.assign(Error('Sélectionnez le salarié évalué ou choisissez une grille collective.'),{fieldTarget:subject.querySelector('[data-employee-search]')});
 return {scope,employeeId};
}
function opPickedHTML(e){return `<div class="op-picked-info">${employeeAvatar(e,'small')}<span><strong>${esc(fullName(e))}</strong><small>${esc([e.matricule,e.service,e.poste].filter(Boolean).join(' · '))}</small></span></div><button type="button" class="btn small" data-pick-clear>Changer / retirer</button>`;}
function opRefreshPicker(picker){
 if(!picker||picker.querySelector('[data-employee-id]').value)return;
 const form=picker.closest('form'),point=picker.closest('[data-round-point]'),service=picker.querySelector('[data-employee-all]').checked?'':point?point.querySelector('[name=pointService]').value:form?.elements.service?.value||'',job=picker.querySelector('[data-employee-all]').checked?'':point?point.querySelector('[name=jobChoice]').value:form?.elements.jobChoice?.value||'',q=picker.querySelector('[data-employee-search]').value;
 const people=opModel().operationalEmployeeSearch(state.employees,q,{service,job:job==='__manual__'?'':job,limit:14});
 picker.querySelector('[data-employee-results]').innerHTML=people.length?people.map(e=>`<button type="button" class="op-employee-result" data-pick-id="${esc(e.id)}">${employeeAvatar(e,'list')}<span><strong>${esc(fullName(e))}</strong><small>${esc([e.matricule?'Mat. '+e.matricule:'',e.service||'Non affecté',e.poste||'Métier non renseigné'].join(' · '))}</small></span>${icon('chevron')}</button>`).join(''):'<p class="tiny muted op-picker-empty">Aucun salarié correspondant. Essayez un autre nom ou activez tous les services.</p>';
}
function opChooseEmployee(picker,id){
 const e=emp(id),selected=picker.querySelector('[data-picked]'),search=picker.querySelector('[data-picker-search]');picker.querySelector('[data-employee-id]').value=e?.id||'';
 selected.hidden=!e;selected.innerHTML=e?opPickedHTML(e):'';search.hidden=!!e;
 if(!e){picker.querySelector('[data-employee-search]').value='';opRefreshPicker(picker);picker.querySelector('[data-employee-search]').focus();}
}
const opObservationServices=()=>[...new Set([...opServices(),...opModel().SERVICE_OBSERVATION_GRIDS.map(g=>g.service).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'fr'));
const opObsService=v=>opSelect('Service / unité','service',[...new Set([...opObservationServices(),v||opLastService].filter(Boolean))],v||opLastService||'',true,'Choisir le service');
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
  if(pick){const picker=pick.closest('[data-op-picker]');opChooseEmployee(picker,pick.dataset.pickId);if(k==='observations'&&picker.closest('[data-grid-subject]')){const e=emp(pick.dataset.pickId);if(e&&!form.elements.service.value&&e.service){form.elements.service.value=e.service;form.elements.service.dispatchEvent(new Event('change',{bubbles:true}));if(e.poste){form.elements.jobChoice.value=e.poste;}}}}
  if(clear){const picker=clear.closest('[data-op-picker]');if(!picker.closest('[data-grid-subject]')||confirm('Changer le salarié évalué réattribuera les critères à la nouvelle personne. Vérifiez les résultats avant de sauvegarder. Continuer ?'))opChooseEmployee(picker,'');}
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
  if(!employeeId||!kind||!details)throw Object.assign(Error('Complétez ce fait individuel : salarié, nature et constat.'),{fieldTarget:!employeeId?row.querySelector('[data-employee-search]'):!kind?row.querySelector('[name=factKind]'):row.querySelector('[name=factDetails]')});
  facts.push({employeeId,kind,time,details});
 }
 return facts;
}
const opEmployeeHistoryHref=id=>'#employees/'+encodeURIComponent(id)+'?tab=terrain';
function opEmployeeReference(id){
 const e=emp(id);return e?`<a class="op-person-link" href="${esc(opEmployeeHistoryHref(e.id))}">${employeeAvatar(e,'small')}<span><b>${esc(fullName(e))}</b><small>${esc([e.matricule,e.service,e.poste].filter(Boolean).join(' · '))}</small></span>${icon('chevron')}</a>`:'<span class="muted tiny">Aucun salarié identifié</span>';
}
const opFeedbackPersonLabel=x=>x.manualPersonName?[x.manualPersonName,x.manualPersonRole,x.manualPersonOrganization,'Saisie manuelle'].filter(Boolean).join(' · '):opEmployeeLabel(emp(x.employeeId));
function opFeedbackPersonReference(x){
 if(x.manualPersonName)return `<div class="op-person-link"><span><b>${esc(x.manualPersonName)}</b><small>${esc([x.manualPersonRole,x.manualPersonOrganization].filter(Boolean).join(' · '))}</small></span>${pill('Saisie manuelle','blue')}</div>`;
 return opEmployeeReference(x.employeeId);
}
function opFeedbackPersonField(v){
 const manual=!!v.manualPersonName;
 return `<section class="op-feedback-person full"><div class="form-grid">${opSelect('Personne concernée par le retour (facultatif)','personMode',[['employee','Rechercher dans le personnel'],['manual','Saisie manuelle – prestataire / autre']],manual?'manual':'employee')}<div class="full" data-feedback-employee ${manual?'hidden':''}>${opEmployeePicker(v.employeeId||'','Rechercher le salarié concerné')}</div><div class="form-grid full" data-feedback-manual ${manual?'':'hidden'}>${field('Nom et prénom de l’intervenant','manualPersonName',v.manualPersonName||'','text',true,'maxlength="150" autocomplete="off" '+(manual?'':'disabled'))}${field('Fonction / métier','manualPersonRole',v.manualPersonRole||'','text',false,'maxlength="150" '+(manual?'':'disabled'))}${field('Société / organisme','manualPersonOrganization',v.manualPersonOrganization||'','text',false,'maxlength="150" '+(manual?'':'disabled'))}<p class="tiny muted full">Cette saisie identifie un intervenant pour ce retour uniquement, sans créer de passeport salarié.</p></div></div></section>`;
}
function opBindFeedbackPerson(form){
 const mode=form.elements.personMode,picker=form.querySelector('[data-feedback-employee]'),manual=form.querySelector('[data-feedback-manual]');
 const toggle=()=>{
  const isManual=mode.value==='manual';
  picker.hidden=isManual;manual.hidden=!isManual;
  for(const el of picker.querySelectorAll('input,button'))el.disabled=isManual;
  for(const el of manual.querySelectorAll('input'))el.disabled=!isManual;
  form.elements.manualPersonName.required=isManual;
  if(!isManual)opRefreshPicker(picker.querySelector('[data-op-picker]'));
 };
 mode.addEventListener('change',()=>{toggle();if(mode.value==='manual')form.elements.manualPersonName.focus();});toggle();
}
function opIndividualChecks(rows){
 const checks=rows.flatMap(r=>r.checks||[]),count=result=>checks.filter(c=>c.result===result).length;
 return `<div class="op-kpis small-kpis">${[['Grilles',rows.length],['Conformes',count('Conforme')],['Partiels',count('Partiel')],['Non conformes',count('Non conforme')],['Non observés',count('Non observé')]].map(([label,n])=>`<div class="op-kpi"><small>${label}</small><strong>${n}</strong></div>`).join('')}</div>`;
}
function opEmployeeHistoryPanel(e){
 const manager=authUser?.role==='manager';if(!opCan()&&!manager)return '';
 const rows=manager?(state.managerObservations||[]).filter(r=>r.employeeId===e.id):opModel().employeeOperationalHistory(state,e.id);
 const grids=manager?rows:rows.filter(r=>r.individual&&r.checks?.length);
 return `<section class="panel pad"><div class="panel-head"><div><h2>${manager?'Grilles d’observation individuelles':'Observations et retours terrain'}</h2><p class="tiny muted">${esc(opEmployeeLabel(e))}</p></div><button class="btn primary small" data-op="employee-grid-new" data-id="${esc(e.id)}">${icon('plus')} Nouvelle grille individuelle</button></div><p class="tiny muted">Seuls les critères attribués nominativement à cette personne sont comptabilisés. Les résultats non observés ne constituent pas un écart.</p>${opIndividualChecks(grids)}${rows.length?rows.map(r=>`<article class="op-row"><div class="op-row-content">${manager?`<strong>${esc(r.title)}</strong>`:`<a class="op-row-title" href="${esc(opHref(r.collection,r.id))}">${esc(r.title)}</a>`}<p>${esc([fmt(r.date),r.time,r.service].filter(Boolean).join(' · '))}</p><small>${esc(r.details||r.notes||'')}</small>${r.checks?.length?`<details><summary>Voir les ${r.checks.length} critères</summary>${r.checks.map(c=>`<div class="op-check-detail"><strong>${esc(c.label)}</strong>${opPill(c.result)}<small>${esc(c.comment||'')}</small></div>`).join('')}</details>`:''}</div><div class="op-row-end">${manager?(r.editable?`<button class="btn small" data-op="employee-grid-edit" data-employee="${esc(e.id)}" data-id="${esc(r.id)}">Modifier</button>`:''):`${opPill(r.status)}${opLink('Ouvrir',opHref(r.collection,r.id))}`}</div></article>`).join(''):'<div class="op-empty">Aucune observation individuelle rattachée à ce salarié.</div>'}</section>`;
}
function opManagerObservationForm(employeeId,id=''){
 if(authUser?.role!=='manager')return;
 const e=emp(employeeId),prior=id?(state.managerObservations||[]).find(r=>r.id===id&&r.employeeId===employeeId&&r.editable):null;if(!e||id&&!prior)return;
 const gridId=prior?.gridId||opModel().recommendedObservationGrid(e.service||'Non affecté'),choices=opModel().SERVICE_OBSERVATION_GRIDS.filter(g=>[gridId,'preset-service-common'].includes(g.id)).map(g=>[g.id,g.name]);
 modal(id?'Modifier la grille individuelle':'Nouvelle grille individuelle',`<form id="manager-observation-form" class="op-form"><p class="note neutral"><strong>Salarié évalué :</strong> ${esc(opEmployeeLabel(e))}</p><div class="form-grid">${opDate('Date de l’observation','date',prior?.date)}${opSelect('Grille métier','gridId',choices,gridId)}${textfield('Synthèse factuelle (facultatif)','notes',prior?.notes||'')}</div><div id="manager-checks">${opRenderChecks(gridId,prior)}</div>${actionsForm('Enregistrer dans le passeport')}</form>`,'OBSERVATION INDIVIDUELLE');
 const form=$('#manager-observation-form');opBindGridSelect(form.elements.gridId,$('#manager-checks'),prior);
 form.onsubmit=async ev=>{
  ev.preventDefault();const fd=new FormData(form),checks=[];for(let i=0;fd.has('check-label-'+i);i++)checks.push({label:fd.get('check-label-'+i),result:fd.get('check-result-'+i),comment:fd.get('check-comment-'+i)});
  if(!checks.some(c=>c.result!=='Non observé'))return errorIn(form,'Renseignez au moins un critère observé.');
  const submit=form.querySelector('[type=submit]');submit.disabled=true;
  if(await save(()=>{},'Grille individuelle · Manager',{academyCommand:{action:'manager-observation-save',employeeId,id:id||undefined,value:{date:fd.get('date'),gridId:fd.get('gridId'),notes:fd.get('notes'),checks}}})){close();location.hash=opEmployeeHistoryHref(employeeId);render();savedNotice('Grille enregistrée dans le passeport de '+fullName(e),'Passeports → Observations terrain',opEmployeeHistoryHref(employeeId));}
  else if(submit.isConnected)submit.disabled=false;
 };
}
const opDate=(label,name,v='',future=false)=>field(label,name,v||today(),'date',true,future?'':'max="'+today()+'"');
const opSelect=(label,name,values,v='',required=true,blank='')=>selectField(label,name,values,v,required,blank);
const opTitle=(label,name,v='')=>field(label,name,v,'text',true,'maxlength="180"');
const opHidden=(name,value)=>`<input type="hidden" name="${esc(name)}" value="${esc(value)}">`;
const opDateOrder=rows=>[...rows].sort((a,b)=>String(b.date||b.updatedAt||'').localeCompare(String(a.date||a.updatedAt||''))||String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
function opFilterBar(key,statuses=[]){
 const f=opFilters[key]||{};
 return `<form class="op-filter" data-op-filter="${esc(key)}"><label>Recherche<input class="control" name="q" type="search" value="${esc(f.q||'')}" placeholder="Thème, constat, responsable…"></label><label>Service<select class="control" name="service">${options(opServices(),f.service||'','Tous les services')}</select></label>${statuses.length?`<label>Statut<select class="control" name="status">${options(statuses,f.status||'','Tous les statuts')}</select></label>`:''}<button class="btn" type="submit">Rechercher</button><button class="btn" type="button" data-op="reset" data-key="${esc(key)}">Réinitialiser</button></form>`;
}
function opFiltered(rows,key){
 const f=opFilters[key]||{},q=norm(f.q||'');
 return rows.filter(x=>(!f.service||norm(x.service)===norm(f.service)||(x.points||[]).some(p=>norm(p.service)===norm(f.service)))&&(!f.status||(x.type==='Ronde quotidienne'?(x.roundStatus||'Clôturée'):x.status)===f.status)&&(!q||norm([x.title,x.name,x.theme,x.description,x.notes,x.owner,x.summary,x.job,x.courseId,x.trainer,x.responsible,x.decisions,x.manualPersonName,x.manualPersonRole,x.manualPersonOrganization,x.audience,x.objective,x.specificObjectives,x.behavioralObjectives,...Object.values(x.answers||{}),...(x.points||[]).map(p=>[p.service,p.job,p.kind,p.details,p.action,p.owner,p.otherActors,opEmployeeLabel(emp(p.gridEmployeeId)),...(p.employeeIds||[]).map(id=>opEmployeeLabel(emp(id)))].join(' ')),...(key==='plans'?opPlanModules(x).map(opPlanModuleLabel):[]),x.employeeId?opEmployeeLabel(emp(x.employeeId)):'',...(x.facts||[]).map(f=>opEmployeeLabel(emp(f.employeeId))+' '+f.kind+' '+f.details)].join(' ')).includes(q)));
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
 return `<div class="op-quick"><button class="op-quick-button" data-op="new-round">${icon('clipboard')}<span>Ronde rapide</span>${icon('plus')}</button><button class="op-quick-button" data-op="edit" data-k="anomalies">${icon('shield')}<span>Signaler une anomalie</span>${icon('plus')}</button><button class="op-quick-button" data-op="edit" data-k="feedback">${icon('message')}<span>Saisir un retour patient</span>${icon('plus')}</button><button type="button" class="op-quick-button quick-session" data-action="session-new">${icon('calendar')}<span>Planifier une session</span>${icon('plus')}</button></div>`;
}
function operationalDashboard(){
 if(!opCan())return dashboardView();
 const m=opModel().operationalSummary(state,today(),opWeek||today(),courses());
 const tasks=opItems('actions').filter(x=>!opModel().finalAction(x)).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,5);
 const recent=opDateOrder(opItems('anomalies').filter(x=>x.status!=='Clôturée')).slice(0,4);
 return `<header class="op-welcome"><div><div class="eyebrow">ACADÉMIE CDL · SUPERVISION</div><h1>Tableau de bord général</h1><p>Opérations, qualité de service et compétences.</p></div><div class="actions"><a class="btn soft" href="#pms">${icon('target')} PMS · Performance</a>${btn('Importer les salariés','employee-import','small')}${opWeekControl(m)}</div></header>${opQuick()}
 <div class="op-kpis">${opKpi('Observations',m.observations,m.rounds+' rondes clôturées · '+m.roundsInProgress+' en cours','#observations')}${opKpi('Anomalies ouvertes',m.open,m.critical+' élevées ou critiques','#anomalies',m.critical?'danger':'')}${opKpi('Actions en retard',m.late,m.openActions+' actions à vérifier','#anomalies/actions',m.late?'danger':'')}${opKpi('Retours patient',m.feedback,m.complaints+' réclamations','#experience')}${opKpi('Sessions réalisées',m.trainingSessions,m.trainees+' personnes formées distinctes','#academy/register')}${opKpi('Suivis J+7 dus',m.j7Late,m.j7Done+' / '+m.j7Due+' renseignés cette semaine','#evaluations/j7',m.j7Late?'attention':'')}</div>
 <div class="op-two"><section class="panel"><div class="panel-head"><h2>Actions à suivre</h2>${opLink('Toutes les actions','#anomalies/actions')}</div>${opList(tasks,'actions',{meta:x=>x.owner+' · Échéance '+fmt(x.due),status:x=>opModel().overdue(x,today())?'En retard':x.status})}</section><section class="panel"><div class="panel-head"><h2>Anomalies ouvertes</h2>${opLink('Registre','#anomalies')}</div>${opList(recent,'anomalies')}</section></div>
 <div class="op-launch"><a href="#observations/entretiens">${icon('users')}<span><b>Entretiens responsables d’unité</b><small>${m.interviewServicesCovered} / ${m.interviewServicesObserved} services observés couverts · ${m.interviewServicesPending} à suivre</small></span>${icon('chevron')}</a><a href="#dashboard/formation">${icon('book')}<span><b>Tableau de bord formation</b><small>Passeports, calendrier, indicateurs et PMS</small></span>${icon('chevron')}</a><a href="#reporting">${icon('file')}<span><b>Reporting Direction</b><small>Synthèse de la semaine et exports</small></span>${icon('chevron')}</a><a href="#academy/meetings">${icon('users')}<span><b>Réunions et émargement</b><small>Registres et signatures</small></span>${icon('chevron')}</a></div>
 <div class="op-two">${opBars('Anomalies signalées par service',m.byService,'#anomalies')}${opBars('Retours par canal',m.byChannel,'#experience')}</div>`;
}
function opGridChoices(service){
 return opModel().orderObservationGrids(opModel().gridList(state),service).map(g=>[g.id,g.name+(g.legacy?' (ancienne grille)':'')]);
}
function opCriterionGroups(grid){
 const groups=[];
 for(const [i,meta] of (grid?.details||[]).entries()){
  const common=i<grid.commonCount,group=groups.at(-1);
  if(!group||group.name!==meta.group||group.common!==common)groups.push({name:meta.group,common,rows:[]});
  groups.at(-1).rows.push({...meta,i});
 }
 return groups;
}
function opRenderChecks(gridId,prior){
 const grid=opModel().gridList(state).find(g=>g.id===gridId),data=prior?.gridId===gridId&&prior.checks?.length?prior.checks.map(c=>c.label):grid?.criteria||[];
 if(!data.length)return '';
 const grouped=grid?.details&&data.length===grid.criteria.length&&data.every((label,i)=>label===grid.criteria[i]);
 const row=(label,i,critical=false)=>{const old=prior?.gridId===gridId?prior?.checks?.find(c=>c.label===label):null;return `<div class="op-check-row"><span>${esc(label)}${critical?'<small class="op-critical-label">Vigilance prioritaire</small>':''}</span>${opHidden('check-label-'+i,label)}${opSelect('Appréciation','check-result-'+i,opModel().GRID_RESULTS,old?.result||'Non observé')}${field('Commentaire factuel (facultatif)','check-comment-'+i,old?.comment||'','text',false,'maxlength="250" placeholder="Fait ou preuve, sans donnée patient"')}</div>`;};
 const groups=grouped?opCriterionGroups(grid):[];
 const body=grouped?groups.map((g,index)=>`${index===0?'<h4 class="op-criteria-group">Socle commun · tous services</h4>':!g.common&&groups[index-1].common?'<h4 class="op-criteria-group">Critères techniques · '+esc(grid.service)+'</h4>':''}<details class="op-criterion-section" ${index===0||g.rows.some(r=>prior?.checks?.some(c=>c.label===r.label&&c.result!=='Non observé'))?'open':''}><summary><strong>${esc(g.name)}</strong><span class="tiny muted">${g.rows.length} critères</span></summary>${g.rows.map(r=>row(r.label,r.i,r.critical)).join('')}</details>`).join(''):data.map((label,i)=>row(label,i)).join('');
 return `<div class="op-check-list"><h3>Critères observés · ${data.length}</h3><p class="tiny muted">Conforme : attendu constaté. Partiel : application incomplète. Non conforme : écart factuel. Non observé : non vérifié, non applicable ou hors habilitation (exclu des résultats). Un point de vigilance en écart nécessite un relais au référent. Aucun nom ni donnée médicale de patient dans les commentaires.</p>${!grouped&&grid?.details?'<p class="note neutral">Observation historique : les libellés enregistrés restent inchangés.</p>':''}${body}</div>`;
}
function opHasGridInput(container){
 return [...container.querySelectorAll('[name^="check-result-"]')].some(c=>c.value!=='Non observé')||[...container.querySelectorAll('[name^="check-comment-"]')].some(c=>c.value.trim());
}
function opBindGridSelect(select,container,prior){
 select.dataset.appliedGrid=select.value;
 select.addEventListener('change',()=>{
  if(select.value===select.dataset.appliedGrid)return;
  if(opHasGridInput(container)&&!confirm('Changer de grille efface les appréciations et commentaires en cours pour cette grille. Continuer ?')){select.value=select.dataset.appliedGrid;return;}
  container.innerHTML=opRenderChecks(select.value,prior);select.dataset.appliedGrid=select.value;delete select.dataset.autoGrid;
 });
}
function opSuggestGrid(select,container,service,prior){
 const current=select.value,preferred=opModel().recommendedObservationGrid(service);
 select.innerHTML=options(opGridChoices(service),current,'Aucune grille');
 if(preferred&&!prior?.gridId&&(!current||select.dataset.autoGrid===current&&!opHasGridInput(container))){
  select.value=preferred;container.innerHTML=opRenderChecks(preferred,prior);select.dataset.appliedGrid=preferred;select.dataset.autoGrid=preferred;
  select.closest('details.op-round-extra')?.setAttribute('open','');
 }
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
const opRoundClock=()=>new Intl.DateTimeFormat('fr-FR',{timeZone:'Africa/Libreville',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
function opRoundActor(id=''){
 return `<div class="op-round-actor" data-round-actor>${opEmployeePicker(id,'Salarié concerné')}<button type="button" class="btn small" data-round-remove-actor>Retirer ce salarié</button></div>`;
}
function opRoundPoint(p={},open=true){
 const M=opModel(),grid=p.gridId||'';
 return `<details class="op-round-point" data-round-point data-point-id="${esc(p.id||uid('point'))}" ${open?'open':''}><summary><span data-round-summary>Point de ronde</span><span class="tiny muted">Ouvrir / replier</span></summary><div class="op-round-point-body"><div class="form-grid">${field('Service / unité','pointService',p.service||'','text',false,'list="op-round-services" maxlength="150" placeholder="Choisir ou saisir"')}${opJobField(p.service||'',p.job||'')}${opSelect('Nature du point','pointKind',M.ROUND_POINT_TYPES,p.kind||'',false,'Choisir')}${field('Heure du point (facultatif)','pointTime',p.time||'','time')}${textfield('Constat / élément relevé','pointDetails',p.details||'')}${textfield('Action menée ou suite à donner','pointAction',p.action||'')}${opSelect('État du point','pointStatus',M.ROUND_POINT_STATUS,p.status||'À suivre')}</div><details class="op-round-extra" ${p.owner||p.due||p.otherActors||grid?'open':''}><summary>Suivi détaillé, autres intervenants et grille métier</summary><div class="form-grid">${field('Responsable du suivi (facultatif)','pointOwner',p.owner||'','text',false,'maxlength="150"')}${field('Échéance (facultatif)','pointDue',p.due||'','date')}${field('Autres intervenants (facultatif)','pointOtherActors',p.otherActors||'','text',false,'maxlength="300" placeholder="Responsable, prestataire, etc."')}</div><div class="form-grid">${opSelect('Grille métier (facultatif)','pointGrid',opGridChoices(p.service),grid,false,'Aucune grille')}</div>${opGridSubject(p,true)}<div data-round-checks>${opRenderChecks(grid,p)}</div></details><div class="op-round-actors"><div class="panel-head"><strong>Salariés concernés (facultatif)</strong><button type="button" class="btn small" data-round-add-actor>${icon('plus')} Ajouter un salarié</button></div><div data-round-actors>${(p.employeeIds||[]).map(opRoundActor).join('')}</div></div><div class="actions"><button type="button" class="btn small" data-round-remove-point>Retirer ce point</button></div></div></details>`;
}
function opRoundReadPoints(form,roundStatus){
 const points=[];
 for(const row of form.querySelectorAll('[data-round-point]')){
  const get=n=>row.querySelector('[name="'+n+'"]')?.value||'',employeeIds=[];
  for(const picker of row.querySelectorAll('[data-round-actor] [data-op-picker]')){
   const employeeId=picker.querySelector('[data-employee-id]').value;
   if(!employeeId&&picker.querySelector('[data-employee-search]').value.trim())throw Object.assign(Error('Confirmez le salarié recherché ou effacez sa recherche.'),{fieldTarget:picker.querySelector('[data-employee-search]')});
   if(employeeId&&!employeeIds.includes(employeeId))employeeIds.push(employeeId);
  }
  const checks=[];for(let i=0;row.querySelector('[name="check-label-'+i+'"]');i++)checks.push({label:get('check-label-'+i),result:get('check-result-'+i),comment:get('check-comment-'+i)});
  const subject=get('pointGrid')?opReadSubject(row,roundStatus==='Clôturée'&&checks.some(c=>c.result!=='Non observé')):{scope:'',employeeId:''};
  const point={gridScope:subject.scope,gridEmployeeId:subject.employeeId,id:row.dataset.pointId,service:get('pointService').trim(),job:get('jobChoice')==='__manual__'?get('jobManual').trim():get('jobChoice'),kind:get('pointKind'),time:get('pointTime'),details:get('pointDetails').trim(),action:get('pointAction').trim(),status:get('pointStatus'),owner:get('pointOwner').trim(),due:get('pointDue'),otherActors:get('pointOtherActors').trim(),employeeIds,gridId:get('pointGrid'),checks};
  if(point.service||point.kind||point.time||point.details||point.action||point.owner||point.due||point.otherActors||point.employeeIds.length||point.gridId||(point.job&&point.job!=='Tous métiers'))points.push(point);
 }
 return points;
}
function opRoundForm(id='',preset={}){
 if(!opCan())return;
 const old=id?opItems('observations').find(o=>o.id===id):null;
 if(id&&!opModel().isMultiRound(old))return;
 const v={...preset,...old},closed=v.roundStatus==='Clôturée',clock=opRoundClock();let savedId=id;
 const fields=opDate('Date de la ronde','date',v.date)+field('Heure de début','start',v.start??clock,'time')+field('Heure de fin (facultatif)','end',v.end||'','time')+opTitle('Intitulé de la ronde','title',v.title||('Ronde du '+fmt(v.date||today())+' · '+clock));
 modal(closed?'Modifier le rapport de ronde':id?'Poursuivre la ronde':'Nouvelle ronde multiservice',`<form id="op-round-form" class="op-form"><div class="form-grid">${fields}</div><datalist id="op-round-services">${opObservationServices().filter(s=>s!=='Tous services').map(s=>`<option value="${esc(s)}"></option>`).join('')}</datalist><div class="op-round-toolbar"><div><h3>Points de la ronde</h3><p class="tiny muted">Un point par constat ou action. Changez de service et ajoutez des intervenants librement.</p></div><span class="tiny muted" data-round-counter></span></div><div data-round-points>${(v.points?.length?v.points:[{}]).map(p=>opRoundPoint(p)).join('')}</div><button type="button" class="btn soft" data-round-add-point>${icon('plus')} Ajouter un point / une action</button><div class="op-round-summary">${textfield('Synthèse de fin de ronde (facultatif)','notes',v.notes||'')}</div><p class="tiny muted">Les points sont conservés dans le même rapport. Le rapport complet reste réservé à l’Académie ; les managers habilités voient uniquement les grilles nominatives de leurs salariés.</p><p class="tiny" data-round-saved role="status">${id?'Fiche déjà enregistrée.':''}</p><div class="form-actions">${btn('Fermer','close')}${closed?'':'<button type="submit" class="btn" data-round-state="En cours">Enregistrer en cours</button>'}<button type="submit" class="btn primary" data-round-state="Clôturée">${closed?'Enregistrer le rapport':'Clôturer et enregistrer'}</button></div></form>`,'RONDE QUOTIDIENNE');
 const form=$('#op-round-form');
 const refresh=()=>{
  const rows=[...form.querySelectorAll('[data-round-point]')];rows.forEach((row,i)=>{opToggleSubject(row.querySelector('[data-grid-subject]'),!!row.querySelector('[name=pointGrid]').value);const service=row.querySelector('[name=pointService]').value,kind=row.querySelector('[name=pointKind]').value;row.querySelector('[data-round-summary]').textContent=['Point '+(i+1),service,kind].filter(Boolean).join(' · ');});
  form.querySelector('[data-round-counter]').textContent=rows.length+' point(s)';
 };
 const refreshPickers=row=>row.querySelectorAll('[data-op-picker]').forEach(opRefreshPicker);
 refresh();refreshPickers(form);
 form.querySelectorAll('[data-round-point]').forEach(row=>opBindGridSelect(row.querySelector('[name=pointGrid]'),row.querySelector('[data-round-checks]'),old?.points?.find(p=>p.id===row.dataset.pointId)));
 form.addEventListener('input',ev=>{if(ev.target.matches('[data-employee-search]'))opRefreshPicker(ev.target.closest('[data-op-picker]'));if(ev.target.name==='pointService')refresh();});
 form.addEventListener('change',ev=>{
  const row=ev.target.closest('[data-round-point]');if(!row)return;
  if(ev.target.name==='pointService'){const job=row.querySelector('[name=jobChoice]');job.innerHTML=opJobChoices(ev.target.value);row.querySelector('[data-job-manual]').hidden=true;row.querySelector('[name=jobManual]').value='';refreshPickers(row);opSuggestGrid(row.querySelector('[name=pointGrid]'),row.querySelector('[data-round-checks]'),ev.target.value,old?.points?.find(p=>p.id===row.dataset.pointId));}
  if(ev.target.name==='jobChoice'){row.querySelector('[data-job-manual]').hidden=ev.target.value!=='__manual__';refreshPickers(row);}
  if(ev.target.matches('[data-employee-all]'))opRefreshPicker(ev.target.closest('[data-op-picker]'));
  refresh();
 });
 form.addEventListener('click',ev=>{
  const pick=ev.target.closest('[data-pick-id]'),clear=ev.target.closest('[data-pick-clear]'),row=ev.target.closest('[data-round-point]');
  if(pick){const picker=pick.closest('[data-op-picker]'),selected=!!picker.closest('[data-round-actor]')&&[...row.querySelectorAll('[data-round-actor] [data-employee-id]')].some(x=>x.value===pick.dataset.pickId&&x!==picker.querySelector('[data-employee-id]'));if(selected){toast('Ce salarié est déjà rattaché à ce point.');return;}opChooseEmployee(picker,pick.dataset.pickId);if(picker.closest('[data-grid-subject]')){const e=emp(pick.dataset.pickId),service=row.querySelector('[name=pointService]');if(e&&!service.value&&e.service){service.value=e.service;service.dispatchEvent(new Event('change',{bubbles:true}));}}}
  if(clear){const picker=clear.closest('[data-op-picker]');if(!picker.closest('[data-grid-subject]')||confirm('Changer le salarié évalué réattribuera les critères à la nouvelle personne. Vérifiez les résultats avant de sauvegarder. Continuer ?'))opChooseEmployee(picker,'');}
  if(ev.target.closest('[data-round-add-actor]')){const list=row.querySelector('[data-round-actors]');if(list.children.length>=20){toast('Maximum 20 salariés par point.');return;}list.insertAdjacentHTML('beforeend',opRoundActor());opRefreshPicker(list.lastElementChild.querySelector('[data-op-picker]'));list.lastElementChild.querySelector('[data-employee-search]').focus();}
  if(ev.target.closest('[data-round-remove-actor]'))ev.target.closest('[data-round-actor]').remove();
  if(ev.target.closest('[data-round-add-point]')){const list=form.querySelector('[data-round-points]');if(list.children.length>=60){toast('Maximum 60 points par ronde.');return;}for(const row of list.children){if(row.querySelector('[name=pointService]').value&&row.querySelector('[name=pointKind]').value&&(row.querySelector('[name=pointDetails]').value||row.querySelector('[name=pointAction]').value||[...row.querySelectorAll('[name^=check-result-]')].some(c=>c.value!=='Non observé')))row.open=false;}list.insertAdjacentHTML('beforeend',opRoundPoint());const added=list.lastElementChild;opBindGridSelect(added.querySelector('[name=pointGrid]'),added.querySelector('[data-round-checks]'));refresh();added.querySelector('[name=pointService]').focus();}
  if(ev.target.closest('[data-round-remove-point]')){const linked=opItems('anomalies').some(a=>a.sourceKind==='observations'&&a.sourceId===savedId&&a.sourcePointId===row.dataset.pointId);if(linked){toast('Ce point est lié à une anomalie et ne peut être retiré.');return;}if(!confirm('Retirer ce point de la ronde ?'))return;row.remove();refresh();}
 });
 form.addEventListener('keydown',ev=>{if(ev.target.matches('[data-employee-search]')&&['Enter','ArrowDown'].includes(ev.key)){ev.preventDefault();ev.target.closest('[data-op-picker]').querySelector('[data-pick-id]')?.focus();}});
 form.onsubmit=async ev=>{
  ev.preventDefault();const fd=new FormData(form),roundStatus=closed?'Clôturée':ev.submitter?.dataset.roundState||'En cours';let points;
  try{points=opRoundReadPoints(form,roundStatus);if(fd.get('start')&&fd.get('end')&&fd.get('end')<fd.get('start'))return errorIn(form,'L’heure de fin doit être postérieure au début.','end');if(roundStatus==='Clôturée'){if(!points.length)return errorIn(form,'Ajoutez au moins un point à la ronde.',form.querySelector('[name=pointService]'));for(const p of points){const row=[...form.querySelectorAll('[data-round-point]')].find(r=>r.dataset.pointId===p.id);if(!p.service||['tous services','non affecte','service a renseigner'].includes(WalyahExperience.serviceLabelKey(p.service)))return errorIn(form,'Précisez le service de ce point.',row.querySelector('[name=pointService]'));if(!p.kind)return errorIn(form,'Choisissez la nature de ce point.',row.querySelector('[name=pointKind]'));if(!p.details&&!p.action&&!p.checks.some(c=>c.result!=='Non observé'))return errorIn(form,'Renseignez un constat, une action ou un critère observé.',row.querySelector('[name=pointDetails]'));}}}catch(e){return errorIn(form,e);}
  const value={date:fd.get('date'),type:'Ronde quotidienne',title:fd.get('title'),start:fd.get('start'),end:fd.get('end'),notes:fd.get('notes'),roundStatus,points},before=new Set(opItems('observations').map(o=>o.id)),buttons=[...form.querySelectorAll('[data-round-state]')];buttons.forEach(b=>b.disabled=true);
  if(await save(()=>{},'Ronde · '+(roundStatus==='Clôturée'?'rapport clôturé':'enregistrée en cours'),{academyCommand:{action:'ops-save',collection:'observations',id:savedId||undefined,value}})){
   savedId=savedId||opItems('observations').find(o=>!before.has(o.id))?.id;
   if(roundStatus==='Clôturée'){close();opNavigate('observations',savedId);savedNotice('Rapport unique de ronde enregistré.','Terrain → Observations et rondes → Rondes quotidiennes',opHref('observations',savedId));}
   else{form.querySelector('[data-round-saved]').textContent='Enregistré. Vous pouvez continuer ou fermer puis reprendre cette même ronde.';render();savedInline('Ronde en cours sauvegardée. Vous pouvez continuer.','Terrain → Observations et rondes → Rondes quotidiennes',opHref('observations',savedId));}
  }
  buttons.forEach(b=>b.disabled=false);
 };
}
function opRoundDetail(x){
 const services=opModel().observationServices(x),points=x.points||[],links=opItems('anomalies').filter(a=>a.sourceKind==='observations'&&a.sourceId===x.id);
 const head=heading(esc(x.title),esc([fmt(x.date),[x.start,x.end].filter(Boolean).join(' – '),x.roundStatus].filter(Boolean).join(' · ')),opLink('Retour aux rondes','#observations/rondes')+opButton(x.roundStatus==='Clôturée'?'Modifier le rapport':'Poursuivre la ronde','observations',x.id,'primary')+`<button class="btn" data-op="new-round">Nouvelle ronde</button><button class="btn" data-op="export-round" data-id="${esc(x.id)}">Excel</button><button class="btn" data-op="print-round" data-id="${esc(x.id)}">Imprimer / PDF</button>`,'PILOTAGE OPÉRATIONNEL');
 return head+`<div class="op-kpis small-kpis">${opKpi('Services',services.length,services.join(', ')||'Non renseignés','#observations/'+encodeURIComponent(x.id))}${opKpi('Points',points.length,'Dans ce même rapport','#observations/'+encodeURIComponent(x.id))}${opKpi('À suivre',points.filter(p=>p.status==='À suivre').length,'Actions ou constats','#observations/'+encodeURIComponent(x.id),'attention')}</div><section class="panel op-detail-grid"><div class="op-detail full"><h2>Synthèse de ronde</h2><p>${esc(x.notes||'Aucune synthèse complémentaire.')}</p><small class="muted">${esc(x.createdByName||'Académie')} · ${opPill(x.roundStatus)}</small></div>${points.map((p,i)=>`<article class="op-detail full op-round-report-point"><div class="panel-head"><div><h3>${esc((i+1)+'. '+(p.kind||'Point à compléter'))}</h3><p>${esc([p.service,p.job,p.time].filter(Boolean).join(' · '))}</p></div>${opPill(p.status)}</div>${p.details?`<p><strong>Constat :</strong> ${esc(p.details)}</p>`:''}${p.action?`<p><strong>Action / suite :</strong> ${esc(p.action)}</p>`:''}${p.owner||p.due?`<p><strong>Suivi :</strong> ${esc([p.owner,p.due?fmt(p.due):''].filter(Boolean).join(' · '))}</p>`:''}${p.employeeIds?.length?p.employeeIds.map(opEmployeeReference).join(''):''}${p.otherActors?`<p><strong>Autres intervenants :</strong> ${esc(p.otherActors)}</p>`:''}${p.checks?.length?`<div class="op-grid-review">${p.gridEmployeeId?opEmployeeReference(p.gridEmployeeId):'<p>Grille collective</p>'}${p.checks.map(c=>`<div class="op-check-detail"><strong>${esc(c.label)}</strong>${opPill(c.result)}<small>${esc(c.comment)}</small></div>`).join('')}</div>`:''}${links.filter(a=>a.sourcePointId===p.id).map(a=>opLink('Anomalie : '+a.title,opHref('anomalies',a.id))).join('')}${x.roundStatus==='Clôturée'&&p.status==='À suivre'?`<div class="actions"><button class="btn small" data-op="from-round-point" data-id="${esc(x.id)}" data-point="${esc(p.id)}">Créer une anomalie si nécessaire</button></div>`:''}</article>`).join('')||'<p class="muted">Ronde en cours, aucun point enregistré.</p>'}</section>`;
}
function opRoundPointExport(p,i){
 return {'Point':i+1,Service:p.service,Métier:p.job,Heure:p.time,Nature:p.kind,Constat:p.details,'Action / suite':p.action,Statut:p.status,Salariés:(p.employeeIds||[]).map(id=>opEmployeeLabel(emp(id))).join(' | '),'Autres intervenants':p.otherActors,Responsable:p.owner,Échéance:p.due,'Grille attribuée à':p.gridEmployeeId?opEmployeeLabel(emp(p.gridEmployeeId)):'Collective / non nominative',Grille:(p.checks||[]).map(c=>c.label+' : '+c.result+(c.comment?' ('+c.comment+')':'')).join(' | ')};
}
function opRoundExport(id){
 const x=opItems('observations').find(o=>o.id===id);if(!opModel().isMultiRound(x))return;
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet([{Date:x.date,Intitulé:x.title,Statut:x.roundStatus,Début:x.start,Fin:x.end,Services:opModel().observationServices(x).join(' | '),Auteur:x.createdByName,Synthèse:x.notes,'Identifiant':x.id}]),'Rapport unique');
 XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(x.points.map(opRoundPointExport)),'Points de ronde');XLSX.writeFile(wb,'Ronde_CDL_'+x.date+'_'+x.id.slice(-8)+'.xlsx');
}
function opRoundPrint(id){
 const x=opItems('observations').find(o=>o.id===id);if(!opModel().isMultiRound(x))return;
 printHTML(`<article class="print-passport"><img class="cert-logo" src="assets/logo-walyah.png" alt="Walyah Académie"><h1>Rapport de ronde quotidienne</h1><h2>${esc(x.title)}</h2><p>${esc([fmt(x.date),x.start,x.end,x.roundStatus,x.createdByName].filter(Boolean).join(' · '))}</p><p>Académie uniquement · ${esc(opModel().observationServices(x).join(' / '))}</p><p style="white-space:pre-wrap">${esc(x.notes||'')}</p>${x.points.map((p,i)=>`<section style="break-inside:avoid;border-top:1px solid #ddd;padding:8px 0"><h3>${esc((i+1)+'. '+(p.kind||'Point à compléter'))}</h3>${Object.entries(opRoundPointExport(p,i)).filter(([k,v])=>k!=='Point'&&k!=='Nature'&&v).map(([k,v])=>`<p style="white-space:pre-wrap;overflow-wrap:anywhere;margin:4px 0"><strong>${esc(k)} :</strong> ${esc(v)}</p>`).join('')}</section>`).join('')}</article>`,'Ronde CDL '+x.date);
}
// Référentiel évolutif : métiers RH, thèmes de formation et valeurs déjà saisies.
function opTrainerChoices(key,current=''){
 const trainers=opItems('trainers'),values=key==='specialty'?
  [...state.employees.map(e=>e.poste),...opModel().THEMES.filter(t=>t!=='Autre'),...state.courses.map(c=>c.group),...trainers.map(t=>t.specialty)]:
  [...WalyahExperience.employeeServiceChoices(state),...trainers.map(t=>t.organization)];
 const unique=new Map();for(const raw of [current,...values]){const v=String(raw||'').trim();if(v&&!unique.has(norm(v)))unique.set(norm(v),v);}
 return [...unique.values()].sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
}
function opTrainerField(key,label,current='',required=false){
 const choices=opTrainerChoices(key,current),manual='__trainer_manual__';
 return opSelect(label,key+'Choice',[...choices,[manual,'Autre · saisir manuellement']],String(current||'').trim(),required,required?'Choisir une spécialité':'Choisir un service / organisme')+
  `<label class="field full" data-trainer-manual="${key}" hidden><span>${key==='specialty'?'Préciser l’expertise / spécialité':'Préciser le service / organisme'} *</span><input name="${key}" type="text" maxlength="${key==='specialty'?250:150}" disabled></label>`;
}
function opBindTrainer(form){
 for(const key of ['specialty','organization']){
  const choice=form.elements[key+'Choice'],input=form.elements[key],wrapper=form.querySelector('[data-trainer-manual="'+key+'"]');
  const toggle=()=>{const manual=choice.value==='__trainer_manual__';wrapper.hidden=!manual;input.disabled=!manual;input.required=manual;};
  choice.addEventListener('change',()=>{toggle();if(!input.disabled)input.focus();});toggle();
 }
}
const opPlanModules=x=>opModel().planModules(x).map(m=>({...m,courseId:m.courseId||session(m.sessionId)?.courseId||''}));
const opPlanModuleLabel=m=>m.manualTitle||course(m.courseId)?.title||m.courseId||'';
function opPlanModuleRow(m={}){
 const manual=!!(m.manualTitle||m.manual),selected=manual?'__manual__':m.courseId||'';
 const choices=[...courses().map(c=>[c.id,c.id+' · '+c.title]),['__manual__','Autre module – saisie manuelle']];
 const sessions=state.sessions.filter(s=>s.courseId===selected).map(s=>[s.id,fmt(startDate(s))+' · '+s.status+' · '+s.trainer]);
 return `<div class="op-plan-module" data-plan-module><div class="form-grid">${opSelect('Module du catalogue','moduleCourse',choices,selected,false,'Choisir un module')}<label class="field" data-plan-session ${manual||!selected?'hidden':''}><span>Session liée (facultatif)</span><select name="moduleSession" ${manual||!selected?'disabled':''}>${options(sessions,m.sessionId||'','Pas encore planifiée')}</select></label><div class="form-grid full" data-plan-manual ${manual?'':'hidden'}>${field('Intitulé du nouveau module','moduleTitle',m.manualTitle||'','text',true,'maxlength="180" '+(manual?'':'disabled'))}<div class="actions"><button class="btn small" type="button" data-plan-create>Créer dans le catalogue</button></div></div></div><button class="btn small" type="button" data-plan-remove>Retirer</button></div>`;
}
function opPlanModuleField(v){
 const modules=opPlanModules(v);
 return `<section class="op-plan-module-panel full"><div class="panel-head"><h3>Modules de formation</h3><button class="btn soft small" type="button" data-plan-add>${icon('plus')} Ajouter un module</button></div><div data-plan-modules>${(modules.length?modules:[{}]).map(opPlanModuleRow).join('')}</div><p class="tiny muted">Sélectionnez plusieurs modules, ou saisissez un module absent du catalogue. Chaque module peut avoir sa propre session.</p></section>`;
}
function opReadPlanModules(form,draft=false){
 const modules=[],seen=new Set();
 for(const row of form.querySelectorAll('[data-plan-module]')){
  const select=row.querySelector('[name=moduleCourse]'),id=select.value,title=row.querySelector('[name=moduleTitle]'),s=row.querySelector('[name=moduleSession]');
  if(!id){if(draft)modules.push({courseId:'',sessionId:'',manualTitle:''});continue;}
  const manual=id==='__manual__',manualTitle=manual?title.value.trim():'',key=manual?'manual:'+norm(manualTitle):id;
  if(!draft&&manual&&!manualTitle)throw Object.assign(Error('Renseignez l’intitulé du nouveau module.'),{fieldTarget:title});
  if(!draft&&seen.has(key))throw Object.assign(Error('Ce module est déjà ajouté à cette activité.'),{fieldTarget:manual?title:select});
  seen.add(key);modules.push({courseId:manual?'':id,sessionId:manual?'':s.value||'',manualTitle,...(draft&&manual?{manual:true}:{})});
 }
 return modules;
}
function opBindPlanModules(form,id,preset){
 const list=form.querySelector('[data-plan-modules]');
 form.addEventListener('change',ev=>{
  if(ev.target.name!=='moduleCourse')return;
  const row=ev.target.closest('[data-plan-module]'),id=ev.target.value,manual=id==='__manual__',title=row.querySelector('[name=moduleTitle]'),s=row.querySelector('[name=moduleSession]');
  row.querySelector('[data-plan-manual]').hidden=!manual;title.disabled=!manual;title.required=manual;
  row.querySelector('[data-plan-session]').hidden=!id||manual;s.disabled=!id||manual;
  s.innerHTML=options(state.sessions.filter(x=>x.courseId===id).map(x=>[x.id,fmt(startDate(x))+' · '+x.status+' · '+x.trainer]),'','Pas encore planifiée');
  if(manual)title.focus();
 });
 form.addEventListener('click',ev=>{
  const add=ev.target.closest('[data-plan-add]'),remove=ev.target.closest('[data-plan-remove]'),create=ev.target.closest('[data-plan-create]');
  if(add){if(list.children.length>=opModel().PLAN_MODULE_LIMIT)return toast('Maximum '+opModel().PLAN_MODULE_LIMIT+' modules par activité.');list.insertAdjacentHTML('beforeend',opPlanModuleRow());list.lastElementChild.querySelector('select').focus();}
  if(remove)remove.closest('[data-plan-module]').remove();
  if(create){
   const rows=[...list.querySelectorAll('[data-plan-module]')],index=rows.indexOf(create.closest('[data-plan-module]')),draft=Object.fromEntries(new FormData(form));draft.modules=opReadPlanModules(form,true);
   const resume=()=>opForm('plans',id,preset,draft);
   customCourseForm({title:draft.modules[index]?.manualTitle||'',audience:draft.audience||draft.service||'',onCancel:resume,onCreated:courseId=>{draft.modules[index]={courseId,sessionId:'',manualTitle:''};resume();}});
  }
 });
}
// Le rattachement d’une session ne remplace jamais les autres modules du mini-plan.
function opPlanSessionValue(p,courseId,sessionId,sessionStatus,trainer,date){
 const modules=opPlanModules(p),m=modules.find(m=>m.courseId===courseId),title=course(courseId)?.title;
 if(m)m.sessionId=sessionId;
 else{const manual=title&&modules.find(m=>m.manualTitle&&norm(m.manualTitle)===norm(title));if(manual)Object.assign(manual,{courseId,sessionId,manualTitle:''});else modules.push({courseId,sessionId,manualTitle:''});}
 const single=modules.length===1,allDone=modules.every(m=>m.sessionId&&session(m.sessionId)?.status==='Réalisée')&&opModel().planAttendance(state,{...p,modules},courses()).complete;
 return {...p,modules,...(single?{trainer,date}:{}),status:allDone?'Réalisée':single&&sessionStatus==='Annulée'?'Annulée':'Planifiée'};
}
const opPlanAttendanceData=p=>opModel().planAttendance(state,p,courses());
const opAttendanceButton=(label,action,id,person='',style='small')=>`<button type="button" class="btn ${style}" data-op="${action}" data-id="${esc(id)}" data-person="${esc(person)}">${label}</button>`;
function opPlanAttendanceRegister(personId='',incomplete=false){
 const plans=opDateOrder(opItems('plans')).filter(p=>p.status!=='Annulée'&&(!personId||p.attendanceParticipants?.some(r=>r.employeeId===personId))&&(!incomplete||p.status==='Réalisée'&&!opPlanAttendanceData(p).complete));
 if(!plans.length)return '';
 return `<section class="panel ac-card"><div class="panel-head"><h2>Émargement des activités de formation</h2>${opExportButton('plans')}</div>${plans.map(p=>{const a=opPlanAttendanceData(p);return `<article class="op-row"><div><strong>${esc(p.title)}</strong><p>${fmt(p.date)} · ${esc(p.service)} · ${p.minutes} min</p><small>${a.signed} signature(s) · ${a.pending} en attente</small></div><div class="op-row-end">${pill(a.complete?'Complète':'À compléter',a.complete?'green':'amber')}${opAttendanceButton('Ouvrir la feuille','plan-attendance',p.id,'','small soft')}</div></article>`;}).join('')}</section>`;
}
function opPlanAttendanceSheet(p,print=false){
 const a=opPlanAttendanceData(p),now=p.date<=today()&&p.status!=='Annulée',linked=acSheets();
 return `<div class="ac-card"><div class="eyebrow">ACADÉMIE CDL · FEUILLE D’ÉMARGEMENT</div><h2>${esc(p.title)}</h2><p><strong>${fmt(p.date)} · ${p.minutes} min</strong><br>Formateur : ${esc(p.trainer||'À renseigner')}<br>Service / unité : ${esc(p.service)}</p><p>${a.validated} présence(s) validée(s) · ${a.signed} signature(s) · ${a.absent} absence(s) · ${a.pending} en attente ${a.complete?pill('Présences validées','green'):pill('À compléter','amber')}</p>
 ${!print&&!now?'<p class="note neutral">Les signatures sont ouvertes le jour de l’activité et après sa réalisation, sauf annulation.</p>':''}
 ${a.linked.length?`<div class="note neutral"><strong>Feuilles des sessions liées</strong>${a.linked.map(s=>`<div class="actions">${esc(s.theme)} · ${fmt(s.date)} · ${s.signed}/${s.present} présents signés ${!print?acButton('Ouvrir la feuille','sheet',linked.findIndex(x=>x.sessionId===s.sessionId&&x.occurrenceId===s.occurrenceId),'small'):''}</div>`).join('')}</div>`:''}
 <div class="table-wrap"><table><thead><tr><th>Nom et prénom</th><th>Service / organisme</th><th>Émargement</th></tr></thead><tbody>${a.participants.map(r=>`<tr><td><strong>${esc(r.name)}</strong><small>${esc(r.matricule||(!r.employeeId?'Externe':''))}</small></td><td>${esc(r.service||'—')}</td><td>${r.signature?`<img class="ac-ink" src="/api/passport?signature=${encodeURIComponent(r.signature.id)}" alt="Signature manuscrite"><small>${acTime(r.signature.at)}</small>`:print||!now?(r.absent?'Absent':r.validated?'Présence validée (sans signature)':'En attente'):`<div class="actions">${r.validated?pill('Présence validée','green'):''}${r.absent?opAttendanceButton('Annuler l’absence','plan-attendance-undo',p.id,r.id):opAttendanceButton('Signer','plan-attendance-sign',p.id,r.id,'primary small')+opAttendanceButton('Absent','plan-attendance-absent',p.id,r.id)}</div>`}${!print&&p.status!=='Annulée'?`<div class="actions">${opAttendanceButton('Modifier','plan-attendance-correct',p.id,r.id)}${opAttendanceButton('Retirer','plan-attendance-withdraw',p.id,r.id)}</div>`:''}</td></tr>`).join('')||'<tr><td colspan="3">Aucun participant inscrit sur cette feuille.</td></tr>'}</tbody></table></div>
 ${print?'':`<div class="form-actions">${p.status!=='Annulée'?opAttendanceButton('Ajouter des participants','plan-attendance-add',p.id,'','primary'):''}${a.participants.length?opAttendanceButton('Imprimer / PDF','plan-attendance-print',p.id):''}${now&&a.participants.length&&(a.pending||p.status!=='Réalisée')?opAttendanceButton('Valider l’activité et les présences','plan-attendance-validate',p.id,'','primary'):''}${p.status!=='Annulée'&&a.participants.length?opAttendanceButton('Réinitialiser la feuille','plan-attendance-reset',p.id)+opAttendanceButton('Vider la feuille','plan-attendance-clear',p.id,'','danger'):''}${btn('Fermer','close')}</div>`}</div>`;
}
function opOpenPlanAttendance(id){const p=opItems('plans').find(p=>p.id===id);if(p)modal('Émargement de l’activité',opPlanAttendanceSheet(p),'ACADÉMIE CDL · FORMATIONS');}
function opPlanAttendanceAdd(p){
 const people=[],already=p.attendanceParticipants||[];
 modal('Ajouter des participants',`<form id="plan-attendance-form"><label class="field"><span>Rechercher un salarié</span><input class="control" type="search" id="pa-search" placeholder="Nom, prénom, matricule, métier ou service"></label><div class="op-picker-results" id="pa-results"></div><details><summary>Ajouter une personne extérieure</summary><div class="form-grid">${field('Nom et prénom','guest','','text',false,'maxlength="160"')}${field('Service / organisme','organization','','text',false,'maxlength="160"')}<button class="btn small" type="button" data-pa-guest>Ajouter la personne</button></div></details><div class="panel-head"><h3 id="pa-count"></h3></div><div id="pa-people"></div><div class="form-actions">${opAttendanceButton('Retour','plan-attendance',p.id)}<button type="submit" class="btn primary">Enregistrer les participants</button></div></form>`,'ÉMARGEMENT');
 const f=$('#plan-attendance-form'),search=$('#pa-search'),results=$('#pa-results'),list=$('#pa-people');
 const refresh=()=>{
  const taken=new Set([...already,...people].map(r=>r.employeeId).filter(Boolean));
  const matches=opModel().operationalEmployeeSearch(state.employees.filter(e=>!taken.has(e.id)),search.value,{limit:30});
  results.innerHTML=matches.map(e=>`<button class="op-employee-result" type="button" data-pa-pick="${esc(e.id)}">${employeeAvatar(e,'list')}<span><strong>${esc(fullName(e))}</strong><small>${esc([e.matricule,e.service,e.poste].filter(Boolean).join(' · '))}</small></span>+ Ajouter</button>`).join('')||'<p class="tiny muted">Aucun autre salarié trouvé.</p>';
  $('#pa-count').textContent=people.length+' participant(s) à ajouter';list.innerHTML=people.map((r,i)=>`<div class="op-row"><div><strong>${esc(r.name)}</strong><small>${esc(r.service||'')}</small></div><button type="button" class="btn small" data-pa-remove="${i}">Retirer</button></div>`).join('');
 };
 search.oninput=refresh;search.onkeydown=ev=>{if(ev.key==='Enter')ev.preventDefault();};
 f.onclick=ev=>{const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.paPick){const e=emp(b.dataset.paPick);if(e&&!people.some(r=>r.employeeId===e.id))people.push({employeeId:e.id,name:fullName(e),service:e.service||''});search.value='';refresh();}
  if(b.hasAttribute('data-pa-guest')){const name=f.elements.guest.value.trim(),service=f.elements.organization.value.trim();if(!name)return errorIn(f,'Renseignez le nom et prénom.','guest');if([...already,...people].some(r=>!r.employeeId&&norm(r.name)===norm(name)&&norm(r.service||'')===norm(service)))return errorIn(f,'Cette personne figure déjà sur la feuille.','guest');people.push({name,service});f.elements.guest.value=f.elements.organization.value='';refresh();}
  if(b.hasAttribute('data-pa-remove')){people.splice(Number(b.dataset.paRemove),1);refresh();}
 };
 f.onsubmit=async ev=>{ev.preventDefault();if(f.elements.guest.value.trim()||f.elements.organization.value.trim())return errorIn(f,'Cliquez sur Ajouter la personne ou videz ces champs.','guest');if(!people.length)return errorIn(f,'Ajoutez au moins un participant.',search);const submit=$('button[type=submit]',f);submit.disabled=true;if(!await acSave({action:'plan-attendance-add',planId:p.id,people},'Participants enregistrés.')&&submit.isConnected)submit.disabled=false;};
 refresh();
}
function opPlanAttendanceSign(p,r){
 modal('Signature du participant',`<div class="ac-card"><h2>${esc(r.name)}</h2><p>${esc(r.service)} · ${esc(r.matricule)}</p><p>Je confirme ma présence à l’activité « ${esc(p.title)} » du ${fmt(p.date)}, d’une durée de ${p.minutes} minutes, animée par ${esc(p.trainer||'le formateur')}.</p><canvas id="ac-pad" width="600" height="210" aria-label="Tracer sa signature"></canvas><small>Signez avec le doigt, un stylet ou la souris.</small><div class="form-actions">${opAttendanceButton('Retour','plan-attendance',p.id)}<button class="btn" id="ac-erase">Effacer le tracé</button><button class="btn primary" id="ac-confirm" disabled>Valider ma signature</button></div></div>`,'FORMATION · ÉMARGEMENT');
 attachSignaturePad(async ink=>{if(!await acSave({action:'plan-attendance-sign',planId:p.id,personId:r.id,ink},'Signature enregistrée.'))return false;return true;});
}
function opForm(k,id='',preset={},draft=null){
 if(!opCan())return;
 const M=opModel(),old=id?opItems(k).find(x=>x.id===id):null;
 if(id&&!old){toast('Élément introuvable.');return;}
 if(k==='observations'&&(M.isMultiRound(old)||!old&&(!preset.type||preset.type==='Ronde quotidienne')))return opRoundForm(id,preset);
 const v={...preset,...old,...draft};let fields='',extra='';
 const notes=(label='Constat factuel',key='notes',required=false)=>textfield(label,key,v[key]||'',required);
 const f=(label,key,required=false)=>field(label,key,v[key]||'','text',required);
 if(k==='observations'){
  const grid=old?(v.gridId||''):(v.gridId||M.recommendedObservationGrid(v.service||opLastService));
  fields=opDate('Date','date',v.date)+opObsService(v.service)+opSelect('Type','type',M.OBS_TYPES,v.type||'Ronde quotidienne')+opJobField(v.service||opLastService,v.job||'')+opTitle('Objet de l’observation','title',v.title||'')+opSelect('Grille à utiliser','gridId',opGridChoices(v.service||opLastService),grid,false,'Observation libre')+notes()+opSelect('Formation individuelle liée (facultatif)','recordId',state.records.map(r=>[r.id,fullName(emp(r.employeeId))+' · '+(course(r.courseId)?.title||r.courseId)]),v.recordId||'',false,'Aucune');
  extra=opGridSubject(v)+`<div id="op-checks">${opRenderChecks(grid,old)}</div>`+opFactPanel(v);
 }else if(k==='interviews'){
  fields=field('Date de l’entretien','date',v.date??today(),'date',true,'max="'+today()+'"')+opService(v.service)+field('Responsable(s) rencontré(s)','responsible',v.responsible||'','text',true,'list="op-interview-managers" maxlength="300" placeholder="Sélection ou saisie libre"')+'<datalist id="op-interview-managers"></datalist>'+field('Durée en minutes (facultatif)','minutes',v.minutes??'','number',false,'min="1" max="480" step="1"');
  extra=opInterviewAnswerFields(v)+notes('Décisions / prochaines actions convenues','decisions');
 }else if(k==='grids'){
  fields=opTitle('Nom de la grille','name',v.name)+f('Métier concerné','job',true)+textfield('Critères (un par ligne, '+M.MAX_OBSERVATION_CRITERIA+' maximum)','criteria',(v.criteria||[]).join('\n'),true);
 }else if(k==='anomalies'){
  fields=opDate('Date du constat','date',v.date)+opService(v.service)+opEmployeePicker(v.employeeId||'','Salarié concerné (facultatif)')+opAnomalyTitle(v.title||'')+opSelect('Thématique','theme',M.THEMES,v.theme||'Autre')+opSelect('Gravité','severity',M.SEVERITIES,v.severity||'Modérée')+opOwnerField(v)+notes('Dysfonctionnement constaté','description',true)+opSelect('Statut','status',M.ANOMALY_STATUS,v.status||'Ouverte')+opSelect('Méthode d’analyse','causeMethod',['À analyser','5 pourquoi','Ishikawa','Analyse factuelle','Autre'],v.causeMethod||'À analyser')+notes('Cause identifiée / analyse','cause')+notes('Preuve ou motif de clôture','closure')+opHidden('sourceKind',v.sourceKind||'direct')+opHidden('sourceId',v.sourceId||'')+opHidden('sourceQuestion',v.sourceQuestion||'')+opHidden('sourcePointId',v.sourcePointId||'');
 }else if(k==='actions'){
  const linked=opItems('anomalies').filter(a=>a.status!=='Clôturée'||a.id===v.anomalyId);
  if(!linked.length){toast('Enregistrez d’abord une anomalie.');return;}
  fields=opSelect('Anomalie concernée','anomalyId',linked.map(a=>[a.id,a.title+' · '+a.service]),v.anomalyId||'',true,'Choisir')+opTitle('Action à mener','title',v.title)+opSelect('Type','type',['Formation','Procédure / organisation','Communication','Équipement / outil','Audit / contrôle','Autre'],v.type||'Formation')+f('Responsable','owner',true)+opDate('Échéance','due',v.due||addDays(today(),7),true)+opSelect('Statut','status',M.ACTION_STATUS,v.status||'À faire')+field('Date de réalisation (si effectuée)','completedDate',v.completedDate||'','date',false,'max="'+today()+'"')+notes('Preuve de réalisation / efficacité','evidence');
  extra='<p class="tiny muted">Pour une action effectuée antérieurement, renseignez sa date réelle : elle sera ajoutée au rapport de cette semaine. Sans date, une nouvelle réalisation prend la date du jour.</p>';
 }else if(k==='feedback'){
  fields=opDate('Date du retour','date',v.date)+opSelect('Canal','channel',M.CHANNELS,v.channel||'WhatsApp')+opService(v.service)+opFeedbackPersonField(v)+opSelect('Thème','theme',M.THEMES,v.theme||'Autre')+opSelect('Nature','sentiment',M.SENTIMENTS,v.sentiment||'Réclamation')+opSelect('Priorité','severity',M.SEVERITIES,v.severity||'Modérée')+notes('Synthèse anonymisée','summary',true)+f('Référence non nominative (facultative)','reference')+opSelect('Statut','status',M.FEEDBACK_STATUS,v.status||'À examiner');
  extra='<p class="tiny muted">L’identité de l’intervenant est facultative et réservée à l’Académie. Le retour n’établit pas à lui seul sa responsabilité. Ne saisissez aucune identité de patient, coordonnée ou donnée médicale identifiable.</p>';
 }else if(k==='plans'){
  const trainerNames=[...new Set([...opItems('trainers').map(t=>t.name),...state.sessions.map(s=>s.trainer)].filter(Boolean))];
  fields=opDate('Date proposée','date',v.date,true)+opService(v.service)+opTitle('Thème / sujet','title',v.title)+opSelect('Format','type',['Microformation','Formation','Atelier pratique'],v.type||'Microformation')+field('Durée totale (minutes)','minutes',v.minutes||15,'number',true,'min="5" max="1440" step="1"')+field('Formateur','trainer',v.trainer||'','text',false,'list="op-trainers-list"')+`<datalist id="op-trainers-list">${trainerNames.map(n=>`<option value="${esc(n)}"></option>`).join('')}</datalist>`+trainingObjectiveFields(v,!old)+opSelect('Statut','status',M.PLAN_STATUS,v.status||'À préparer')+opPlanModuleField(v)+opSelect('Anomalie à traiter (facultatif)','anomalyId',opItems('anomalies').map(a=>[a.id,a.title]),v.anomalyId||'',false,'Aucune')+notes('Résultat / notes','notes');
 }else if(k==='trainers'){
  fields=field('Nom du formateur','name',v.name,'text',true,'maxlength="150"')+opSelect('Type','type',['Interne','Externe'],v.type||'Interne')+opTrainerField('specialty','Expertise / spécialité',v.specialty,true)+opTrainerField('organization','Service / organisme (facultatif)',v.organization)+field('Email professionnel','email',v.email||'','email',false,'maxlength="254"')+textfield('Observations','notes',v.notes||'');
 }else if(k==='followups'){
  const row=M.trainingFollowups(state,today()).find(r=>r.recordId===v.recordId);if(!row){toast('Formation non éligible au suivi.');return;}
  fields=opHidden('recordId',row.recordId)+opDate('Date du suivi','date',v.date)+opSelect('Transfert des acquis','result',['Acquis appliqués','Application partielle','Non appliqués','Non observé'],v.result||'Non observé')+notes('Observation terrain / retour du responsable','notes',true)+notes('Action complémentaire','nextAction');
  extra=`<p class="note neutral">${esc(row.name)} · ${esc(course(row.courseId)?.title||row.courseId)} · Échéance J+7 : ${fmt(row.due)}</p>`;
 }else return;
 if(['plans','feedback','trainers'].includes(k)&&v.interviewId)fields+=opHidden('interviewId',v.interviewId)+opHidden('interviewQuestion',v.interviewQuestion);
 modal((old?'Modifier : ':'Nouveau : ')+opNames[k],`<form id="op-form" class="op-form"><div class="form-grid">${fields}</div>${extra}${actionsForm('Enregistrer')}</form>`,'PILOTAGE OPÉRATIONNEL');
 const form=$('#op-form');
 if(['observations','anomalies','feedback'].includes(k))opBindPeople(form,k);
 if(k==='feedback')opBindFeedbackPerson(form);
 if(k==='interviews')opBindInterview(form);
 if(k==='trainers')opBindTrainer(form);
 if(k==='plans'){opBindPlanModules(form,id,preset);if(old?.attendanceParticipants?.some(p=>p.signature)){for(const key of ['date','title','service','trainer','minutes'])form.elements[key].readOnly=true;}}
 if(k==='observations'){const subject=form.querySelector('[data-grid-subject]'),scope=subject.querySelector('[name=gridSubjectScope]');
  scope.onchange=()=>opToggleSubject(subject);opToggleSubject(subject);
  const filterRecords=()=>{const id=scope.value==='individual'?subject.querySelector('[data-employee-id]').value:'',select=form.elements.recordId,previous=select.value;select.innerHTML=options(state.records.filter(r=>id?r.employeeId===id:scope.value==='collective'&&r.id===old?.recordId).map(r=>[r.id,course(r.courseId)?.title||r.courseId]),previous,'Aucune');};
  subject.addEventListener('click',()=>queueMicrotask(filterRecords));scope.addEventListener('change',filterRecords);filterRecords();
  const select=form.elements.gridId,target=$('#op-checks');opBindGridSelect(select,target,old);if(!old&&!preset.gridId&&select.value)select.dataset.autoGrid=select.value;if(!old)form.elements.service.addEventListener('change',()=>opSuggestGrid(select,target,form.elements.service.value,old));}
 form.onsubmit=async ev=>{
  ev.preventDefault();const fd=new FormData(form),value=Object.fromEntries(fd);
  if(k==='trainers'){for(const key of ['specialty','organization']){value[key]=value[key+'Choice']==='__trainer_manual__'?String(value[key]||'').trim():value[key+'Choice'];delete value[key+'Choice'];}if(!value.specialty)return errorIn(form,'Sélectionnez ou précisez une spécialité.',form.elements.specialty.disabled?'specialtyChoice':'specialty');}
  if(k==='plans'){try{value.modules=opReadPlanModules(form);}catch(e){return errorIn(form,e);}for(const field of ['moduleCourse','moduleSession','moduleTitle'])delete value[field];}
  if(k==='interviews')value.answers=Object.fromEntries(M.INTERVIEW_QUESTIONS.map(q=>[q.id,fd.get('answer-'+q.id)]));
  if(k==='grids')value.criteria=value.criteria.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
  if(k==='observations'){try{value.facts=opFactsFromForm(form);}catch(e){return errorIn(form,e);}value.job=value.jobChoice==='__manual__'?value.jobManual:value.jobChoice;try{const subject=opReadSubject(form);value.employeeId=subject.employeeId;value.observationScope=subject.scope;}catch(e){return errorIn(form,e);}value.checks=[];for(let i=0;fd.has('check-label-'+i);i++)value.checks.push({label:fd.get('check-label-'+i),result:fd.get('check-result-'+i),comment:fd.get('check-comment-'+i)});}
  if(k==='feedback'){
   if(value.personMode==='manual'){value.employeeId='';if(!value.manualPersonName?.trim())return errorIn(form,'Renseignez le nom et prénom de l’intervenant.','manualPersonName');}
   else{value.manualPersonName='';value.manualPersonRole='';value.manualPersonOrganization='';}
  }
  if((k==='anomalies'||k==='feedback'&&value.personMode!=='manual')&&!value.employeeId&&form.querySelector('[data-employee-search]').value.trim())return errorIn(form,'Confirmez le salarié dans les résultats'+(k==='feedback'?', choisissez la saisie manuelle':'')+' ou effacez la recherche.',form.querySelector('[data-employee-search]'));
  if(k==='anomalies'){value.title=value.anomalyChoice==='__manual__'?value.title:value.anomalyChoice;if(!value.title?.trim())return errorIn(form,'Choisissez ou saisissez un objet.',value.anomalyChoice==='__manual__'?'title':'anomalyChoice');if(value.ownerChoice==='__manual__'&&!value.owner?.trim())return errorIn(form,'Précisez le responsable du traitement.','owner');}
  const before=new Set(opItems(k).map(x=>x.id)),submit=$('button[type=submit]',form);submit.disabled=true;
  if(await save(()=>{},'Pilotage · '+opNames[k],{academyCommand:{action:'ops-save',collection:k,id:id||undefined,value}})){
   if(value.service)opLastService=value.service;if(k==='interviews')opWeek=value.date;const created=opItems(k).find(x=>!before.has(x.id));close();
   const targetId=k==='followups'?value.recordId:id||created?.id;opNavigate(k,targetId);savedNotice('Enregistrement effectué : '+opNames[k]+'.',opSavedLocations[k]||'Pilotage opérationnel',opHref(k,targetId));
  }else if(submit.isConnected)submit.disabled=false;
 };
}
function opNotFound(){return '<section class="panel">'+empty('Élément introuvable','Il a peut-être été retiré ou ne fait pas partie de votre périmètre.')+'</section>';}
function opDetails(k,id){
 const x=opItems(k).find(r=>r.id===id);if(!x)return opNotFound();
 if(k==='observations'&&opModel().isMultiRound(x))return opRoundDetail(x);
 const detail=(label,value)=>`<div class="op-detail"><span>${esc(label)}</span><p>${esc(value||'—')}</p></div>`;
 const back=opLink('Retour au registre',k==='interviews'?'#observations/entretiens':'#'+opLinks[k][0]);
 let main='',actions=opButton('Modifier',k,id,'primary');
 if(k==='observations'){
  main=`<div class="op-detail full"><h3>Salarié évalué</h3>${x.employeeId?opEmployeeReference(x.employeeId):'<p>Observation collective / non nominative</p>'}</div>`+detail('Type',x.type)+detail('Métier',x.job)+detail('Constat',x.notes)+`<div class="op-detail full"><h3>Faits individuels</h3>${x.facts?.length?x.facts.map((f,i)=>`<article class="op-fact-summary">${opEmployeeReference(f.employeeId)}<div><strong>${esc(f.kind)}</strong>${f.time?' · '+esc(f.time):''}<p>${esc(f.details)}</p><button type="button" class="btn small" data-op="from-fact" data-id="${esc(id)}" data-index="${i}">Créer une anomalie liée à ce fait</button></div></article>`).join(''):'<p class="tiny muted">Aucun fait individuel rattaché.</p>'}</div>`+`<div class="op-detail full"><h3>Grille observée</h3>${x.checks?.length?x.checks.map(c=>`<div class="op-check-detail"><strong>${esc(c.label)}</strong>${opPill(c.result)}<small>${esc(c.comment)}</small></div>`).join(''):'Aucun critère renseigné.'}</div>`;
  actions+=`<button class="btn soft" data-op="from-source" data-k="observations" data-id="${esc(id)}">Créer une anomalie</button>`;
  if(x.recordId&&record(x.recordId))main+=`<div class="op-detail full">${btn('Ouvrir le diagnostic individuel','evaluation-open','soft',`data-id="${esc(x.recordId)}" data-stage="initial"`)}</div>`;
  main+=`<div class="op-detail full"><h3>Anomalies liées</h3>${opList(opItems('anomalies').filter(a=>a.sourceKind===k&&a.sourceId===id),'anomalies')}</div>`;
 }else if(k==='interviews'){
  main=detail('Responsable(s) rencontré(s)',x.responsible)+detail('Durée',x.minutes?x.minutes+' min':'')+detail('État du questionnaire',x.status)+detail('Décisions / prochaines actions',x.decisions)+opInterviewDetails(x);
 }else if(k==='anomalies'){
  const source=x.sourceId?opItems(x.sourceKind).find(r=>r.id===x.sourceId):null;
  main=`<div class="op-detail full"><h3>Salarié concerné</h3>${opEmployeeReference(x.employeeId)}</div>`+detail('Gravité',x.severity)+detail('Thématique',x.theme)+detail('Responsable du traitement',x.owner)+detail('Service chargé du traitement',x.ownerService)+detail('Statut',x.status)+detail('Constat',x.description)+detail('Méthode d’analyse',x.causeMethod)+detail('Cause identifiée',x.cause)+detail('Preuve de clôture',x.closure);
  if(source&&x.sourceKind!=='interviews')main+=`<div class="op-detail full">Origine : <a href="${esc(opHref(x.sourceKind,source.id))}">${esc(source.title||source.theme)}</a>${x.sourcePointId?' · '+esc(source.points?.find(p=>p.id===x.sourcePointId)?.kind||'Point de ronde'):''}</div>`;
  main+=`<div class="op-detail full"><div class="panel-head"><h3>Actions correctives</h3>${x.status!=='Clôturée'?`<button class="btn primary small" data-op="new-action" data-id="${esc(id)}">Ajouter une action</button>`:''}</div>${opList(opItems('actions').filter(a=>a.anomalyId===id),'actions',{meta:a=>a.owner+' · '+fmt(a.due)})}</div><div class="op-detail full"><div class="panel-head"><h3>Formations liées</h3><button class="btn small" data-op="new-plan" data-id="${esc(id)}">Prévoir une formation</button></div>${opList(opItems('plans').filter(a=>a.anomalyId===id),'plans')}</div>`;
 }else if(k==='actions'){
  const a=opItems('anomalies').find(a=>a.id===x.anomalyId);
  main=detail('Responsable',x.owner)+detail('Échéance',fmt(x.due))+detail('Type',x.type)+detail('Statut',x.status)+detail('Date de réalisation',x.completedDate?fmt(x.completedDate):'Non renseignée')+detail('Preuve / efficacité',x.evidence)+detail('Contrôle réalisé',x.verifiedDate?fmt(x.verifiedDate):'');
  if(a)main+=`<div class="op-detail full"><a href="${esc(opHref('anomalies',a.id))}">Anomalie d’origine : ${esc(a.title)}</a></div>`;
 }else if(k==='feedback'){
  main=`<div class="op-detail full"><h3>Personne concernée</h3>${opFeedbackPersonReference(x)}</div>`+detail('Canal',x.channel)+detail('Nature',x.sentiment)+detail('Thème',x.theme)+detail('Statut',x.status)+detail('Priorité',x.severity)+detail('Référence',x.reference)+detail('Synthèse anonymisée',x.summary);
  actions+=`<button class="btn soft" data-op="from-source" data-k="feedback" data-id="${esc(id)}">Créer une anomalie</button>`;
  main+=`<div class="op-detail full"><h3>Anomalies liées</h3>${opList(opItems('anomalies').filter(a=>a.sourceKind===k&&a.sourceId===id),'anomalies')}</div>`;
 }else if(k==='plans'){
  main=detail('Format',x.type)+detail('Durée prévue',x.minutes+' min')+detail('Formateur',x.trainer)+detail('Statut',x.status)+detail('Public cible',x.audience)+detail('Objectif général',x.objective)+detail('Objectifs pédagogiques spécifiques',x.specificObjectives)+detail('Objectifs comportementaux',x.behavioralObjectives)+detail('Résultat / notes',x.notes);
  const a=opPlanAttendanceData(x);main+=`<div class="op-detail full"><h3>Émargement des participants</h3><p>${a.complete?'Feuille complète':a.validated+' présence(s) validée(s) · '+a.pending+' en attente'}${a.linked.length?' · '+a.linked.length+' feuille(s) de session liée(s)':''}</p>${opAttendanceButton('Ouvrir la feuille d’émargement','plan-attendance',x.id,'','primary small')}</div>`;
  const modules=opPlanModules(x);
  if(modules.length)main+=`<div class="op-detail full"><h3>Modules de formation (${modules.length})</h3>${modules.map((m,i)=>`<article class="op-row"><div class="op-row-content"><strong>${esc(opPlanModuleLabel(m))}</strong><p>${esc(m.manualTitle?'Saisie libre – hors catalogue':m.courseId)}${m.sessionId&&session(m.sessionId)?' · '+esc(fmt(startDate(session(m.sessionId)))+' · '+session(m.sessionId).status):''}</p></div><div class="op-row-end">${m.sessionId&&session(m.sessionId)?btn('Ouvrir la session','session-open','soft small',`data-id="${esc(m.sessionId)}"`):m.courseId?`<button class="btn soft small" data-op="plan-session" data-id="${esc(id)}" data-course="${esc(m.courseId)}">Planifier ce module</button>`:`<button class="btn soft small" data-op="plan-manual-session" data-id="${esc(id)}" data-index="${i}">Planifier ce module hors catalogue</button><button class="btn small" data-op="plan-catalogue" data-id="${esc(id)}" data-index="${i}">Créer dans le catalogue</button>`}</div></article>`).join('')}</div>`;
  else actions+=`<button class="btn soft" data-op="plan-session" data-id="${esc(id)}">Planifier cette activité</button>`;
  if(x.anomalyId&&opItems('anomalies').some(a=>a.id===x.anomalyId))main+=`<div class="op-detail full"><a href="${esc(opHref('anomalies',x.anomalyId))}">Anomalie d’origine</a></div>`;
 }else if(k==='trainers')main=`<div class="op-detail full"><h3>Salarié évalué</h3>${x.employeeId?opEmployeeReference(x.employeeId):'<p>Observation collective / non nominative</p>'}</div>`+detail('Type',x.type)+detail('Expertise',x.specialty)+detail('Service / organisme',x.organization)+detail('Email professionnel',x.email)+detail('Observations',x.notes);
 else if(k==='grids')main=detail('Métier',x.job)+`<div class="op-detail full"><h3>Critères</h3><ul>${x.criteria.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></div>`;
 main+=opInterviewOrigin(x);
 return heading(esc(x.title||x.name||x.theme||opNames[k]),esc([x.date?fmt(x.date):'',x.service||''].filter(Boolean).join(' · ')),back+actions,'PILOTAGE OPÉRATIONNEL')+`<section class="panel op-detail-grid">${main}<div class="op-detail full tiny muted">Dernière modification : ${esc(x.updatedByName||'Académie')} · ${esc(new Date(x.updatedAt).toLocaleString('fr-FR',{timeZone:'Africa/Libreville'}))}</div></section>`;
}
function opObservationNeeds(){
 const M=opModel(),week=M.weekBounds(opWeek||today()),f=opFilters.needs||{},all=M.observationTrainingNeeds(state,week.start,week.end,f.employeeId||'');
 return {week,all,rows:all.filter(r=>!f.service||WalyahExperience.serviceLabelKey(r.service)===WalyahExperience.serviceLabelKey(f.service)).filter(r=>!f.priority||r.priority===f.priority)};
}
function opObservationNeedsView(head){
 const {week,all,rows}=opObservationNeeds(),f=opFilters.needs||{};
 const services=[...new Set(all.map(r=>r.service))].sort((a,b)=>a.localeCompare(b,'fr'));
 return head+opWeekControl(week)+`<div class="op-kpis small-kpis">${opKpi('Critères en écart',rows.length,'Partiels ou non conformes','#observations/besoins')}${opKpi('Vigilance prioritaire',rows.filter(r=>r.critical).length,'À faire qualifier par le référent','#observations/besoins','attention')}${opKpi('Récurrences',rows.filter(r=>r.observations>=2).length,'Au moins deux observations distinctes','#observations/besoins')}</div><section class="panel"><div class="panel-head"><h2>Écarts à analyser avec les managers</h2><button class="btn small" data-op="export-needs">Export Excel</button></div><p class="note neutral">Les résultats non observés sont exclus du dénominateur. Une récurrence = au moins deux observations distinctes. Vérifiez la cause (compétence, procédure, organisation, équipement…) et le contexte avant de planifier une formation. Les écarts historiques gardent leur libellé ; aucun classement de services ou de salariés.</p><form class="op-filter" data-op-filter="needs"><label>Service<select name="service" class="control">${options(services,f.service||'','Tous les services')}</select></label><label>Salarié<select name="employeeId" class="control">${options(state.employees.map(e=>[e.id,opEmployeeLabel(e)]),f.employeeId||'','Tous / collectifs')}</select></label><label>Priorité<select name="priority" class="control">${options(['Vigilance prioritaire','Récurrent','À analyser'],f.priority||'','Toutes')}</select></label><button class="btn" type="submit">Filtrer</button></form><div class="op-needs-list">${rows.map(r=>`<article class="op-need-row"><div><small class="muted">${esc(r.service)} · ${esc(r.group)}</small><h3>${esc(r.label)}</h3><p class="tiny muted">${r.conform} conforme(s) · ${r.partial} partiel(s) · ${r.nonconform} non conforme(s) · ${r.unobserved} non observé(s). ${r.observed} évaluation(s) observée(s) · ${r.observations} observation(s) distincte(s) en écart.</p><p class="tiny">${r.employeeIds.map(id=>opEmployeeReference(id)).join('')} ${r.collectiveGaps?esc(r.collectiveGaps+' écart(s) collectif(s)'):''}</p><a class="tiny" href="#observations/${encodeURIComponent(r.latest.observationId)}">Dernier constat · ${fmt(r.latest.date)}</a></div><div class="op-need-actions">${opPill(r.priority)}<button type="button" class="btn small" data-op="plan-need" data-need="${esc(r.key)}">Préparer une formation</button></div></article>`).join('')||'<p class="op-empty">Aucun écart enregistré pour cette sélection.</p>'}</div></section>`;
}
function opPrintObservationGrid(grid){
 const groups=grid.details?opCriterionGroups(grid):[{name:'Critères',rows:grid.criteria.map(label=>({label}))}];
 const output=$('#print-area');
 output.innerHTML=`<section class="op-grid-print"><header><img src="assets/logo-walyah.png" alt="Walyah Académie"><div><h1>Grille d’observation métier</h1><h2>${esc(grid.service||grid.name)}</h2><p>Référentiel ${esc(grid.version||'personnalisé / historique')} · ${grid.criteria.length} critères</p></div></header><p>Date : _____________________ &nbsp; Responsable : __________________________</p><p>Unité / métier : _____________________ &nbsp; Collaborateur / matricule (si concerné) : _____________________</p><p>Référence ronde ou diagnostic : _____________________</p><p><b>C</b> Conforme · <b>P</b> Partiel · <b>NC</b> Non conforme · <b>NO</b> Non observé ou hors périmètre. ★ Vigilance prioritaire : signaler l’écart au référent. Uniquement des faits, sans données identifiantes de patients.</p><table><colgroup><col style="width:48%"><col style="width:5%"><col style="width:5%"><col style="width:5%"><col style="width:5%"><col style="width:32%"></colgroup><thead><tr><th>Critère observable</th><th>C</th><th>P</th><th>NC</th><th>NO</th><th>Commentaire / preuve</th></tr></thead><tbody>${groups.map(g=>`<tr class="op-print-group"><th colspan="6">${esc(g.name)}</th></tr>${g.rows.map(c=>`<tr><td>${c.critical?'★ ':''}${esc(c.label)}</td><td>□</td><td>□</td><td>□</td><td>□</td><td></td></tr>`).join('')}`).join('')}</tbody></table><section class="op-grid-print-followup"><h2>Synthèse et suites</h2><p>Points forts / bonnes pratiques : ______________________________________________</p><p>Écarts et preuves : _________________________________________________________</p><p>Cause à vérifier : □ Compétence □ Procédure □ Organisation □ Moyens □ Autre</p><p>Action / formation proposée : _________________________________________________</p><p>Responsable : _____________________ &nbsp; Échéance : _____________________</p><p>Date et preuve de réobservation : ______________________________________________</p><p>Signature du manager : _____________________</p><small>Usage interne confidentiel · Transparence · Excellence clinique · Parcours patient</small></section></section>`;
 window.print();output.innerHTML='';
}
function observationsView(id){
 if(!opCan())return '';
 const tabs=[['','Toutes les observations'],['rondes','Rondes quotidiennes'],['grilles','Grilles par métier'],['diagnostics','Diagnostics initiaux'],['besoins','Besoins de formation'],['entretiens','Entretiens responsables d’unité']];
 if(id?.startsWith('entretien:'))return opDetails('interviews',opDecode(id.slice(10)));
 if(id?.startsWith('grid:'))return opDetails('grids',opDecode(id.slice(5)));
 if(id&&!tabs.some(t=>t[0]===id))return opDetails('observations',opDecode(id));
 const tab=id||'',type=tab==='rondes'?'Ronde quotidienne':tab==='diagnostics'?'Diagnostic initial':'';
 const head=heading('Observations terrain','Rondes, constats factuels et diagnostics avant formation.',tab==='entretiens'?'<button class="btn primary" data-op="new-interview">Nouvel entretien</button>'+opExportButton('interviews'):tab==='grilles'?opButton('Nouvelle grille','grids','','primary'):`<button class="btn primary" data-op="new-observation" data-type="${esc(type||'Ronde quotidienne')}">${icon('plus')} ${tab==='diagnostics'?'Nouveau diagnostic':'Nouvelle ronde'}</button>`+(tab===''?'<button class="btn" data-op="new-observation" data-type="Diagnostic initial">Nouvelle observation / diagnostic</button>':'')+opExportButton('observations'),'PILOTAGE OPÉRATIONNEL')+opTabs('observations',tabs,tab);
 if(tab==='entretiens')return opInterviewView(head);
 if(tab==='besoins')return opObservationNeedsView(head);
 if(tab==='grilles'){
  const M=opModel(),all=M.gridList(state),filter=opFilters.grids?.grid||'',visible=all.filter(g=>filter==='legacy'?g.legacy:filter?g.id===filter:!g.legacy);
  return head+`<form class="op-filter" data-op-filter="grids"><label>Service / grille<select name="grid" class="control">${options([['','Toutes les grilles actuelles'],...all.filter(g=>!g.legacy).map(g=>[g.id,g.name]),['legacy','Anciennes grilles (historique)']],filter)}</select></label></form><p class="note neutral">Référentiel V4.53 · 21 critères transversaux et 18 à 19 critères techniques par service. Observez uniquement les critères pertinents pour le métier et les procédures validées. Les anciennes observations restent intactes. Imprimez une grille vierge pour les managers.</p><div class="op-grid-cards">${visible.map(g=>`<article class="panel op-grid-card"><h3>${esc(g.name)}</h3><p class="muted">${esc(g.job)} · ${g.criteria.length} critères</p>${g.details?opCriterionGroups(g).map((group,i,groups)=>`${i===0?' <strong class="op-grid-section-title">Socle commun</strong>':!group.common&&groups[i-1].common?' <strong class="op-grid-section-title">Critères techniques · '+esc(g.service)+'</strong>':''}<details class="op-criterion-preview"><summary>${esc(group.name)} · ${group.rows.length}</summary><ul>${group.rows.map(c=>`<li>${esc(c.label)}${c.critical?' <small class="op-critical-label">Vigilance</small>':''}</li>`).join('')}</ul></details>`).join(''):`<details class="op-criterion-preview"><summary>Afficher les critères</summary><ul>${g.criteria.map(c=>`<li>${esc(c)}</li>`).join('')}</ul></details>`}<div class="actions"><button class="btn primary small" data-op="use-grid" data-id="${esc(g.id)}">Observer</button><button class="btn small" data-op="print-grid" data-id="${esc(g.id)}">Imprimer / PDF</button>${g.id.startsWith('preset-')?'':opButton('Modifier','grids',g.id)}</div></article>`).join('')}</div>`;

 }

 const rows=opFiltered(opDateOrder(opItems('observations').filter(o=>!type||o.type===type)),tab==='rondes'?'rondes':'observations');
 return head+`<section class="panel">${opFilterBar(tab==='rondes'?'rondes':'observations',tab==='rondes'?['En cours','Clôturée']:[])}${opList(rows,'observations',{status:o=>o.type==='Ronde quotidienne'?(o.roundStatus||'Clôturée'):o.status,meta:o=>[fmt(o.date),opModel().isMultiRound(o)?[o.start,opModel().observationServices(o).join(' / ')].filter(Boolean).join(' · '):o.service,o.type].filter(Boolean).join(' · '),note:o=>opModel().isMultiRound(o)?o.points.length+' point(s) · '+(o.points||[]).filter(p=>p.status==='À suivre').length+' à suivre':(o.facts?.length?o.facts.length+' fait(s) individuel(s) · ':'')+(o.checks?.length?o.checks.filter(c=>c.result==='Conforme').length+' conformes / '+o.checks.filter(c=>c.result!=='Non observé').length+' observés':o.notes?.slice(0,100)||'')})}</section>`;
}
function anomaliesView(id){
 if(!opCan())return '';
 const tabs=[['','Registre des anomalies'],['causes','Analyse des causes'],['actions','Actions correctives']];
 if(id?.startsWith('action:'))return opDetails('actions',opDecode(id.slice(7)));
 if(id&&!tabs.some(t=>t[0]===id))return opDetails('anomalies',opDecode(id));
 const tab=id||'',isAction=tab==='actions',M=opModel(),rows=isAction?[...opItems('actions')].sort((a,b)=>a.due.localeCompare(b.due)):opDateOrder(opItems('anomalies'));
 return heading('Anomalies et actions','Du constat à la vérification des actions correctives.',(isAction?opButton('Nouvelle action','actions','','primary'):opButton('Signaler une anomalie','anomalies','','primary'))+opExportButton(isAction?'actions':'anomalies'),'PILOTAGE OPÉRATIONNEL')+opTabs('anomalies',tabs,tab)+
 `<div class="op-kpis small-kpis">${opKpi('Ouvertes',opItems('anomalies').filter(a=>a.status!=='Clôturée').length,'Registre','#anomalies')}${opKpi('Causes à analyser',opItems('anomalies').filter(a=>!a.cause&&a.status!=='Clôturée').length,'Constats ouverts','#anomalies/causes')}${opKpi('Actions en retard',opItems('actions').filter(a=>M.overdue(a,today())).length,'Non vérifiées','#anomalies/actions','danger')}</div><section class="panel">${opFilterBar(isAction?'actions':'anomalies',isAction?M.ACTION_STATUS:M.ANOMALY_STATUS)}${opList(opFiltered(rows,isAction?'actions':'anomalies'),isAction?'actions':'anomalies',isAction?{meta:a=>a.service+' · '+a.owner+' · '+fmt(a.due),status:a=>M.overdue(a,today())?'En retard':a.status}:tab==='causes'?{note:a=>a.cause?a.cause.slice(0,150):'Cause à analyser'}:{note:a=>[a.employeeId&&emp(a.employeeId)?fullName(emp(a.employeeId)):'',a.owner?'Responsable : '+a.owner:'Responsable à définir'].filter(Boolean).join(' · ')})}</section>`;
}
const opChannelTabs=[['','Tous les canaux'],['facebook','Facebook'],['instagram','Instagram'],['google','Google Business'],['whatsapp','WhatsApp'],['irl','IRL (en présentiel)'],['reclamations','Analyse des réclamations']];
function experienceView(id){
 if(!opCan())return '';
 if(id&&!opChannelTabs.some(t=>t[0]===id))return opDetails('feedback',opDecode(id));
 const tab=id||'',channel=opChannelTabs.find(t=>t[0]===tab)?.[1],M=opModel(),all=opItems('feedback'),subset=all.filter(x=>!tab||tab==='reclamations'?(!tab||x.sentiment==='Réclamation'):x.channel===channel),m=M.operationalSummary(state,today(),opWeek||today(),courses());
 const complaints=all.filter(x=>x.sentiment==='Réclamation'&&x.date>=m.start&&x.date<=m.end),complaintChannels=M.CHANNELS.map(label=>({label,count:complaints.filter(x=>x.channel===label).length})).filter(x=>x.count);
 const actions=`<button class="btn primary" data-op="new-feedback" data-channel="${esc(M.CHANNELS.includes(channel)?channel:'WhatsApp')}">Nouveau retour</button><button class="btn" data-op="import-feedback">Import Excel / CSV</button><button class="btn" data-op="export-feedback">Exporter</button>`;
 return heading('Expérience patient','Réclamations, suggestions et signaux positifs. Saisies et imports de synthèses anonymisées.',actions,'PILOTAGE OPÉRATIONNEL')+opTabs('experience',opChannelTabs,tab)+
 (tab==='reclamations'?`<div class="op-two">${opBars('Réclamations par canal · semaine',complaintChannels)}${opBars('Nature de tous les retours · semaine',m.bySentiment)}</div>`:'')+
 `<section class="panel">${opFilterBar('feedback',M.FEEDBACK_STATUS)}${opList(opFiltered(opDateOrder(subset),'feedback'),'feedback',{title:x=>x.theme+' · '+x.sentiment,meta:x=>fmt(x.date)+' · '+x.channel+' · '+x.service,note:x=>[opFeedbackPersonLabel(x),x.summary.slice(0,130)].filter(Boolean).join(' · ')})}</section>`;
}
function formationsOpsView(id){
 if(!opCan())return '';
 const tabs=[['','Toutes les activités'],['micro','Microformations']];
 if(id?.startsWith('plan:'))return opDetails('plans',opDecode(id.slice(5)));
 if(id?.startsWith('trainer:'))return opDetails('trainers',opDecode(id.slice(8)));
 const tab=id||'',head=heading(tab==='trainers'?'Formateurs':'Mini-plan hebdomadaire',tab==='trainers'?'':'Préparez les activités de la semaine. Pour inscrire des participants, ouvrez le calendrier ou planifiez la session depuis une activité.',tab==='trainers'?opButton('Nouveau formateur','trainers','','primary'):`<button class="btn primary" data-op="new-training" data-type="Microformation">Prévoir une activité</button>`+opExportButton('plans'),'FORMATIONS')+(tab==='trainers'?'':opTabs('formations',tabs,tab));
 if(tab==='trainers'){
  const known=new Set(opItems('trainers').map(t=>norm(t.name))),derived=[...new Set(state.sessions.map(s=>s.trainer).filter(Boolean))].filter(n=>!known.has(norm(n)));
  return head+`<section class="panel">${opList(opItems('trainers'),'trainers',{meta:t=>[t.type,t.specialty,t.organization].filter(Boolean).join(' · ')})}${derived.length?`<h3>Intervenants détectés dans les sessions</h3>${derived.map(n=>`<div class="op-row"><strong>${esc(n)}</strong><button class="btn small" data-op="trainer-from" data-name="${esc(n)}">Compléter la fiche</button></div>`).join('')}`:''}</section>`;
 }
 const M=opModel(),m=M.operationalSummary(state,today(),opWeek||today(),courses()),all=opItems('plans').filter(p=>p.date>=m.start&&p.date<=m.end&&(!tab||p.type==='Microformation')).sort((a,b)=>a.date.localeCompare(b.date));
 return head+opWeekControl(m)+`<div class="op-kpis small-kpis">${opKpi('Activités prévues',m.plans,'Semaine','#formations')}${opKpi('Microformations',m.micro,'Semaine','#formations/micro')}${opKpi('Déclarées réalisées',m.planDone,'Vérifier le registre','#academy/register')}</div><section class="panel">${opFilterBar('plans',M.PLAN_STATUS)}${opList(opFiltered(all,'plans'),'plans',{meta:x=>fmt(x.date)+' · '+x.service+' · '+x.minutes+' min · '+(x.trainer||'Formateur à définir'),note:x=>[x.audience?'Public : '+x.audience:'',...opPlanModules(x).map(opPlanModuleLabel),opPlanAttendanceData(x).complete?'Émargement complet':'Émargement à compléter'].filter(Boolean).join(' · ')})}</section>`;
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
  const version=opModel().currentOperationalReport(state,r,today(),courses());
  return heading('Rapport opérationnel actualisé',fmt(r.start)+' – '+fmt(r.end),opLink('Retour','#reporting')+`<button class="btn" data-op="print-report" data-id="${esc(r.id)}">Imprimer / PDF actualisé</button><button class="btn primary" data-op="revise-report" data-id="${esc(r.id)}">Rééditer le rapport</button>`,'REPORTING DIRECTION')+`<section class="panel"><p class="note ${version.changed?'warn':'neutral'}">${version.changed?'Rapport actualisé automatiquement depuis les registres. La transmission originale a été conservée et n’est pas modifiée.':'Rapport à jour des données enregistrées.'}</p><div class="op-report-text">${esc(version.body)}</div><details><summary>Version initialement transmise</summary><div class="op-report-text">${esc(r.body)}</div></details></section>`;
 }
 const M=opModel(),m=M.operationalSummary(state,today(),opWeek||today(),courses()),sections=opReportSections??['counts','modules','services','duration','performance','anomalies'],actions='<button class="btn primary" data-op="send-report">Préparer et transmettre</button><button class="btn" data-op="export-report">Export Excel</button><button class="btn" data-op="print-report">Imprimer / PDF</button>';
 return heading('Reporting Direction','Synthèse hebdomadaire du pilotage. Les indicateurs proviennent des registres enregistrés.',actions,'PILOTAGE OPÉRATIONNEL')+opWeekControl(m)+opTabs('reporting',[['','Synthèse opérationnelle'],['formation','Rapport formation','#academy/week'],['archives','Archives formation','#academy/archive']], '')+
 `<div class="stats">${stat('Personnes formées',m.trainees,'Effectif distinct, tous participants','users')}${stat('Modules dispensés',m.training.modules.length,m.trainingSessions+' sessions','calendar')}${stat('Réussite J0',m.training.evaluated?Math.round(m.training.passed/m.training.evaluated*100)+' %':'—',m.training.passed+' / '+m.training.evaluated+' évaluations satisfaisantes','check')}</div><section class="panel"><h2>Composer le rapport Direction</h2><form id="op-report-config">${acSectionChoices(M.OP_REPORT_SECTIONS,sections)}<label class="field"><span>Priorités, décisions et besoins (facultatif)</span><textarea name="notes" maxlength="900" rows="3">${esc(opReportNotes)}</textarea></label></form><h3>Aperçu des rubriques sélectionnées</h3><div class="op-report-text" id="op-report-preview">${esc(M.reportBody(m,opReportNotes,sections))}</div></section><section class="panel"><h2>Rapports transmis à la Direction</h2>${opList([...opItems('reports')].reverse(),'reports',{title:r=>'Semaine du '+fmt(r.start),meta:r=>fmt(r.start)+' – '+fmt(r.end)+' · Transmis le '+new Date(r.createdAt).toLocaleDateString('fr-FR')+(opModel().currentOperationalReport(state,r,today(),courses()).changed?' · Actualisé depuis la transmission':'')})}</section>`;
}
function opReportConfig(){
 const M=opModel(),form=$('#op-report-config');
 if(form){const fd=new FormData(form);opReportSections=fd.getAll('sections');opReportNotes=fd.get('notes')||'';}
 return {sections:opReportSections??['counts','modules','services','duration','performance','anomalies'],notes:opReportNotes};
}
for(const event of ['input','change'])document.addEventListener(event,ev=>{
 if(!ev.target.closest('#op-report-config'))return;
 const M=opModel(),m=M.operationalSummary(state,today(),opWeek||today(),courses()),{notes,sections}=opReportConfig(),preview=$('#op-report-preview');if(preview)preview.textContent=M.reportBody(m,notes,sections);
});
function opReportForm(){
 const M=opModel(),m=M.operationalSummary(state,today(),opWeek||today(),courses()),{notes,sections}=opReportConfig();
 if(!sections.length)return toast('Sélectionnez au moins une rubrique.');
 if(m.start>today())return toast('Impossible de transmettre une semaine future.');
 modal('Vérifier avant transmission',`<form id="op-report-form"><p>Seules ces rubriques seront communiquées à la Direction.</p><div class="op-report-text note neutral">${esc(M.reportBody(m,notes,sections))}</div>${actionsForm('Transmettre à la Direction')}</form>`,'REPORTING HEBDOMADAIRE');
 const form=$('#op-report-form');form.onsubmit=async ev=>{ev.preventDefault();if(await save(()=>{},'Transmission du rapport opérationnel',{academyCommand:{action:'ops-report',day:opWeek||today(),notes,sections}})){close();render();savedNotice('Rapport transmis dans la messagerie Direction.','Rapports → Rapport opérationnel → Rapports transmis','#reporting');}};
}
const opExport=(rows,name,sheet='Registre')=>{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows.length?rows:[{Information:'Aucun élément'}]),sheet);XLSX.writeFile(wb,name+'.xlsx');};
function opExportRegister(k){
 let rows=[];
 if(k==='observations')rows=opItems(k).map(x=>({Identifiant:x.id,Date:x.date,Type:x.type,Statut:x.roundStatus||'',Début:x.start||'',Fin:x.end||'',Services:opModel().observationServices(x).join(' | '),'Nombre de points':x.points?.length||0,Service:x.service,Métier:x.job,'Salarié évalué':x.employeeId?opEmployeeLabel(emp(x.employeeId)):'Collective / non nominative',Objet:x.title,Constat:x.notes,'Faits individuels':(x.facts||[]).map(f=>[opEmployeeLabel(emp(f.employeeId)),f.kind,f.time,f.details].filter(Boolean).join(' · ')).join(' | '),Grille:(x.checks||[]).map(c=>c.label+' : '+c.result+(c.comment?' ('+c.comment+')':'')).join(' | '),'Modifié par':x.updatedByName}));
 else if(k==='interviews'){const M=opModel(),c=M.interviewCoverage(state,opWeek||today());rows=opItems(k).filter(x=>x.date>=c.start&&x.date<=c.end).map(x=>({Date:x.date,Service:x.service,'Responsable(s)':x.responsible,'Durée (min)':x.minutes??'',Statut:x.status,...Object.fromEntries(M.INTERVIEW_QUESTIONS.map(q=>[q.question,x.answers?.[q.id]||''])),'Décisions / suites':x.decisions}));}
 else if(k==='anomalies')rows=opItems(k).map(x=>({Date:x.date,Service:x.service,Thème:x.theme,Anomalie:x.title,'Salarié concerné':opEmployeeLabel(emp(x.employeeId)),Constat:x.description,Gravité:x.severity,Responsable:x.owner,'Service du responsable':x.ownerService||'',Statut:x.status,Méthode:x.causeMethod,Cause:x.cause,Clôture:x.closure,'Date clôture':x.closedDate}));
 else if(k==='actions')rows=opItems(k).map(x=>({Anomalie:opItems('anomalies').find(a=>a.id===x.anomalyId)?.title||'',Service:x.service,Action:x.title,Type:x.type,Responsable:x.owner,Échéance:x.due,Statut:x.status,'Date de réalisation':x.completedDate||'',Preuve:x.evidence,Vérification:x.verifiedDate}));
 else if(k==='plans')rows=opItems(k).map(x=>({Date:x.date,Service:x.service,Thème:x.title,Format:x.type,Minutes:x.minutes,Formateur:x.trainer, 'Public cible':x.audience||'','Objectif général':x.objective,'Objectifs pédagogiques spécifiques':x.specificObjectives||'','Objectifs comportementaux':x.behavioralObjectives||'',Statut:x.status,'Émargement':opPlanAttendanceData(x).complete?'Complet':'À compléter','Signatures activité':opPlanAttendanceData(x).signed,'En attente':opPlanAttendanceData(x).pending,Modules:opPlanModules(x).map(opPlanModuleLabel).join(' | '),Sessions:opPlanModules(x).map(m=>[opPlanModuleLabel(m),m.sessionId&&session(m.sessionId)?fmt(startDate(session(m.sessionId)))+' · '+session(m.sessionId).status:'Non planifiée'].join(' : ')).join(' | '),Notes:x.notes}));
 else if(k==='followups')rows=opModel().trainingFollowups(state,today()).map(x=>({Salarié:x.name,Service:x.service,Module:x.courseId,'Fin de formation':x.end,'Échéance J+7':x.due,Statut:x.status,'Date du suivi':x.followup?.date||'',Résultat:x.followup?.result||'',Observation:x.followup?.notes||'','Action complémentaire':x.followup?.nextAction||''}));
 else return;
 if(k==='observations'){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows.length?rows:[{Information:'Aucun élément'}]),'Registre');const points=opItems(k).flatMap(o=>(o.points||[]).map((p,i)=>({'Identifiant ronde':o.id,Date:o.date,Ronde:o.title,...opRoundPointExport(p,i)})));XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(points.length?points:[{Information:'Aucun point'}]),'Points regroupés');const criteria=opModel().observationCriterionRows(state).map(r=>({'Identifiant observation':r.observationId,'Point de ronde':r.pointId,Date:r.date,Service:r.service,Métier:r.job,Domaine:r.group,Critère:r.label,Vigilance:r.critical?'Oui':'',Appréciation:r.result,Commentaire:r.comment}));XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(criteria.length?criteria:[{Information:'Aucun critère'}]),'Critères détaillés');XLSX.writeFile(wb,'Registre_observations_CDL_'+today()+'.xlsx');return;}
 if(k==='plans'){const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows.length?rows:[{Information:'Aucune activité'}]),'Activités');const attendees=opItems(k).flatMap(p=>(p.attendanceParticipants||[]).map(r=>({Activité:p.title,Date:p.date,Formateur:p.trainer,Durée:p.minutes,'Nom et prénom':r.name,Matricule:r.matricule,Service:r.service,Émargement:r.signature?'Signé':r.absent?'Absent':'En attente','Signature (Libreville)':r.signature?acTime(r.signature.at):''})));XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(attendees.length?attendees:[{Information:'Aucun émargement direct'}]),'Émargements');XLSX.writeFile(wb,'Registre_activites_CDL_'+today()+'.xlsx');return;}
 opExport(rows,'Registre_'+k+'_CDL_'+today());
}
function opReportExport(){
 const M=opModel(),m=M.operationalSummary(state,today(),opWeek||today(),courses()),{sections,notes}=opReportConfig(),parts=M.operationalReportParts(m,notes);
 if(!sections.length)return toast('Sélectionnez au moins une rubrique.');
 opExport(sections.map(k=>({Rubrique:M.OP_REPORT_SECTIONS.find(x=>x[0]===k)[1],Synthèse:parts[k]})),'Reporting_operationnel_CDL_'+m.start,'Rapport Direction');
}
function opPrintReport(id){
 const saved=id?opItems('reports').find(r=>r.id===id):null,M=opModel();
 let body,start;
 if(saved){const current=M.currentOperationalReport(state,saved,today(),courses());body=current.body;start=current.summary.start;}
 else{const m=M.operationalSummary(state,today(),opWeek||today(),courses()),config=opReportConfig();body=M.reportBody(m,config.notes,config.sections);start=m.start;}
 printHTML(`<article class="print-passport"><img class="cert-logo" src="assets/logo-walyah.png" alt="Walyah Académie"><h1>Reporting opérationnel CDL</h1><div style="white-space:pre-wrap">${esc(body)}</div></article>`,'Reporting opérationnel '+start);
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
 const b=ev.target.closest('[data-op]');if(!b)return;
 if(b.dataset.op==='employee-grid-new'){
  const e=emp(b.dataset.id);if(!e)return;
  if(authUser?.role==='manager')return opManagerObservationForm(e.id);
  if(opCan())return opForm('observations','',{employeeId:e.id,observationScope:'individual',type:'Grille métier',service:e.service||'Non affecté',job:e.poste,title:'Observation individuelle · '+fullName(e)});
  return;
 }
 if(b.dataset.op==='employee-grid-edit')return opManagerObservationForm(b.dataset.employee,b.dataset.id);
 if(!opCan())return;
 const {op,k,id,key,type,channel,name}=b.dataset;
 if(op==='edit')opForm(k,id||'');
 else if(op==='plan-attendance')opOpenPlanAttendance(id);
 else if(op.startsWith('plan-attendance-')){const p=opItems('plans').find(p=>p.id===id),r=p?.attendanceParticipants?.find(r=>r.id===b.dataset.person);if(!p)return;if(['plan-attendance-correct','plan-attendance-withdraw','plan-attendance-reset','plan-attendance-clear'].includes(op)){
 const row=['plan-attendance-correct','plan-attendance-withdraw'].includes(op);if(row&&!r)return;
 acCorrectionForm({kind:'plan',id,operation:row?'row':op==='plan-attendance-reset'?'reset':'remove-sheet',...(row?{personId:r.id}:{})},(r?r.name+' · ':'')+p.title+' · '+fmt(p.date),()=>opOpenPlanAttendance(id),op==='plan-attendance-withdraw'?'Retiré':'À renseigner');
 }else if(op==='plan-attendance-add')opPlanAttendanceAdd(p);else if(op==='plan-attendance-sign'&&r&&!r.signature&&!r.absent)opPlanAttendanceSign(p,r);else if(op==='plan-attendance-validate'){if(window.confirm('Confirmer la réalisation de cette activité et la présence de toutes les personnes restantes ? Les absences sont conservées et aucune signature ne sera créée.'))await acSave({action:'plan-attendance-validate',planId:id,confirmed:true},'Activité et présences validées. Reporting actualisé.');}else if(op==='plan-attendance-finish')opForm('plans',id,{}, {status:'Réalisée'});else if(op==='plan-attendance-print'){const area=$('#print-area');area.innerHTML=opPlanAttendanceSheet(p,true);try{await Promise.all($$('img',area).map(img=>img.decode()));}catch{toast('Une signature ne se charge pas.');return;}close();window.print();area.innerHTML='';opOpenPlanAttendance(id);}else if(r&&['plan-attendance-absent','plan-attendance-undo','plan-attendance-remove'].includes(op)){const action=op==='plan-attendance-remove'?op:'plan-attendance-absence';await acSave({action,planId:id,personId:r.id,absent:op==='plan-attendance-absent'},'Émargement mis à jour.');}}
 else if(op==='new-round')opRoundForm();
 else if(op==='new-observation')opForm('observations','',{type});
 else if(op==='print-grid'){const g=opModel().gridList(state).find(g=>g.id===id);if(g)opPrintObservationGrid(g);}
 else if(op==='export-needs'){const {rows,week}=opObservationNeeds();opExport(rows.map(r=>({Service:r.service,Domaine:r.group,Critère:r.label,Priorité:r.priority,Conformes:r.conform,Partiels:r.partial,'Non conformes':r.nonconform,'Non observés':r.unobserved,'Évaluations observées':r.observed,'Observations distinctes en écart':r.observations,'Dernier constat':r.latest.date,'Identifiant observation':r.latest.observationId,'Point de ronde':r.latest.pointId,'Salariés évalués':r.employeeIds.map(id=>opEmployeeLabel(emp(id))).join(' | '),'Écarts collectifs':r.collectiveGaps})), 'Besoins_formation_CDL_'+week.start,'Écarts à analyser');}
 else if(op==='plan-need'){const {rows,week}=opObservationNeeds(),r=rows.find(x=>x.key===b.dataset.need);if(r)opForm('plans','',{service:r.service,date:today(),type:'Atelier pratique',minutes:30,title:('Renforcement · '+r.group).slice(0,180),audience:r.latest.job||r.service,objective:'Renforcer la maîtrise du critère observé : '+r.label,specificObjectives:'Démontrer le comportement attendu en situation professionnelle, selon la procédure validée : '+r.label,behavioralObjectives:'Appliquer le comportement attendu et solliciter le référent en cas de doute.',notes:'Écart terrain à confirmer avec le manager. Semaine du '+week.start+' au '+week.end+' : '+r.partial+' partiel(s), '+r.nonconform+' non conforme(s) sur '+r.observed+' évaluations observées. Dernier constat : '+r.latest.observationId+(r.latest.pointId?' / '+r.latest.pointId:'')+'. Vérifier la cause avant validation de l’activité et prévoir une réobservation.'});}
 else if(op==='use-grid'){const g=opModel().gridList(state).find(g=>g.id===id);if(g)opForm('observations','',{type:'Grille métier',gridId:g.id,job:g.job,title:g.name,service:g.service||''});}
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
 else if(op==='from-round-point'){const x=opItems('observations').find(o=>o.id===id),p=x?.points?.find(p=>p.id===b.dataset.point);if(p)opForm('anomalies','',{service:p.service,date:x.date,title:p.kind==='Retard'?'Retard du personnel':p.kind,description:[p.details,p.action].filter(Boolean).join(' · ').slice(0,2500),employeeId:p.employeeIds?.length===1?p.employeeIds[0]:'',owner:p.owner||'',sourceKind:'observations',sourceId:id,sourcePointId:p.id});}
 else if(op==='export-round')opRoundExport(id);
 else if(op==='print-round')opRoundPrint(id);
 else if(op==='from-fact'){const x=opItems('observations').find(x=>x.id===id),f=x?.facts?.[Number(b.dataset.index)];if(f)opForm('anomalies','',{sourceKind:'observations',sourceId:id,service:x.service,employeeId:f.employeeId,title:f.kind==='Retard'?'Retard du personnel':f.kind,description:[f.time,f.details].filter(Boolean).join(' · '),date:x.date});}
 else if(op==='new-action'){const x=opItems('anomalies').find(x=>x.id===id);if(x)opForm('actions','',{anomalyId:id,owner:x.owner});}
 else if(op==='new-plan'){const x=opItems('anomalies').find(x=>x.id===id);if(x)opForm('plans','',{anomalyId:id,service:x.service,title:x.title});}
 else if(op==='plan-session'){const x=opItems('plans').find(x=>x.id===id),courseId=b.dataset.course||'';if(x){const modules=opPlanModules(x),duration=modules.length>1?(course(courseId)?.hours?Math.round(course(courseId).hours*60):Math.max(5,Math.round(x.minutes/modules.length))):x.minutes;sessionForm('','',x.date,{courseId,planCourseId:courseId,trainer:x.trainer,minutes:duration,notes:x.objective,planId:id});}}
 else if(op==='plan-manual-session'){const x=opItems('plans').find(x=>x.id===id),index=Number(b.dataset.index),m=x&&opPlanModules(x)[index];if(m?.manualTitle){const count=opPlanModules(x).length;sessionForm('','',x.date,{manualTitle:m.manualTitle,trainer:x.trainer,minutes:Math.max(5,Math.round(x.minutes/Math.max(1,count))),notes:x.objective,planId:id,audience:x.audience||x.service,objective:x.objective,specificObjectives:x.specificObjectives,behavioralObjectives:x.behavioralObjectives});}}
 else if(op==='plan-catalogue'){const x=opItems('plans').find(x=>x.id===id),index=Number(b.dataset.index),m=x&&opPlanModules(x)[index];if(m?.manualTitle)customCourseForm({title:m.manualTitle,audience:x.audience||x.service,onCancel:()=>{close();opNavigate('plans',id);},onCreated:async courseId=>{const p=opItems('plans').find(p=>p.id===id);if(!p){close();return;}const modules=opPlanModules(p);if(!modules[index]?.manualTitle){close();savedNotice('Module ajouté au catalogue. Rechargez la fiche pour le rattacher.','Catalogue de formations',()=>openCourse(courseId));return;}modules[index]={courseId,sessionId:'',manualTitle:''};if(await save(()=>{},'Référencer le module dans l’activité',{academyCommand:{action:'ops-save',collection:'plans',id,value:{...p,modules}}})){close();opNavigate('plans',id);savedNotice('Module ajouté au catalogue et rattaché à l’activité.','Formations → Mini-plan de formation',opHref('plans',id));}else{close();opNavigate('plans',id);savedNotice('Module créé dans le catalogue. Rattachez-le en modifiant l’activité.','Catalogue de formations',()=>openCourse(courseId));}}});}
 else if(op==='trainer-from')opForm('trainers','',{name});
 else if(op==='j7'){const saved=opItems('followups').find(f=>f.recordId===id);opForm('followups',saved?.id||'',{recordId:id});}
 else if(op==='reset'){delete opFilters[key];render();}
 else if(op==='week'){opWeek=addDays(opWeek||today(),Number(b.dataset.shift));render();}
 else if(op==='week-today'){opWeek=today();render();}
 else if(op==='revise-report'){const r=opItems('reports').find(r=>r.id===id);if(r){const v=opModel().currentOperationalReport(state,r,today(),courses());opWeek=r.start;opReportSections=v.sections;opReportNotes=v.notes;go('reporting');render();}}
 else if(op==='send-report')opReportForm();
 else if(op==='export-report')opReportExport();
 else if(op==='export-register')opExportRegister(k);
 else if(op==='print-report')opPrintReport(id);
 else if(op==='export-feedback')opExport(opItems('feedback').map(x=>({...Object.fromEntries(OP_FEEDBACK_COLS.map((k,i)=>[OP_FEEDBACK_LABELS[i],x[k]])),'Salarié concerné':x.employeeId?opEmployeeLabel(emp(x.employeeId)):'','Intervenant saisi manuellement':x.manualPersonName||'','Fonction / métier':x.manualPersonRole||'','Société / organisme':x.manualPersonOrganization||''})),'Retours_patient_CDL_'+today(),'Retours');
 else if(op==='feedback-template')opFeedbackTemplate();
 else if(op==='import-feedback')opFeedbackImport();
 else if(op==='confirm-feedback'&&opImportDraft){b.disabled=true;if(await save(()=>{},'Import retours patient',{academyCommand:{action:'ops-import-feedback',rows:opImportDraft}})){opImportDraft=null;close();go('experience');render();savedNotice('Retours fiables enregistrés sans doublons.','Expérience patient → Registre des retours','#experience');}else if(b.isConnected)b.disabled=false;}
});

document.addEventListener('change',ev=>{
 const field=ev.target;
 if(!field.matches('form[data-op-filter] select'))return;
 const form=field.form,key=form.dataset.opFilter;
 opFilters[key]=Object.fromEntries(new FormData(form));render();
 document.querySelector('form[data-op-filter="'+key+'"] select[name="'+field.name+'"]')?.focus({preventScroll:true});
});
