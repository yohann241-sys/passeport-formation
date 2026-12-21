'use strict';
let selectedEmployeeIds=new Set();
const canDeleteEmployees=()=>authUser?.canDelete!==false&&['admin','dch'].includes(realRole());
function employeeServiceHref(service='',unassigned=false){return '#employees'+(unassigned?'?service=&unassigned=1':service?'?service='+encodeURIComponent(service):'');}
function employeeUnassignedServiceToken(){let value='__unassigned_service__';const services=WalyahExperience.employeeServiceChoices(state);while(services.includes(value))value+='_';return value;}
const employeeListFiltered=()=>state.employees.filter(e=>norm([fullName(e),e.matricule,e.poste,e.department,e.service].join(' ')).includes(norm(filters.employees))&&(filters.unassignedService?!WalyahExperience.serviceLabelKey(e.service):!filters.service||WalyahExperience.serviceLabelKey(e.service)===WalyahExperience.serviceLabelKey(filters.service)));

function employeePassportRow(e,canSelect,canDelete){
 const rs=recordsFor(e).filter(r=>r.decision!=='Refusée'),done=rs.filter(r=>r.evaluations.dch?.status==='Suivi clôturé').length;
 return `<tr data-employee-row="${esc(e.id)}">${canSelect?`<td class="employee-check"><input type="checkbox" data-employee-select="${esc(e.id)}" aria-label="Sélectionner ${esc(fullName(e))}" ${selectedEmployeeIds.has(e.id)?'checked':''}></td>`:''}<td><a class="person" href="#employees/${esc(e.id)}">${employeeAvatar(e)}<span><strong>${esc(e.nom||'')} ${esc(e.prenom||'')}</strong><small>${esc(e.matricule)} · Entrée ${fmt(e.hireDate)}</small></span></a></td><td>${esc(e.service||'Non renseigné')}<span class="cell-sub">${esc(e.poste)}</span></td><td>${pill(e.skills.length+' compétences','green')}<span class="cell-sub">${e.baselineStatus==='À compléter'?btn('Bilan d’entrée à compléter','employee-baseline','baseline-link',`data-id="${esc(e.id)}" aria-label="${canEditEmployeeBaseline()?'Compléter':'Consulter'} le bilan d’entrée de ${esc(fullName(e))}"`):'Bilan du '+fmt(e.baselineDate)}</span></td><td><div class="progress"><i style="width:${rs.length?done/rs.length*100:0}%"></i></div><span class="cell-sub">${done} / ${rs.length} suivis clôturés</span></td><td><div class="actions"><a href="#employees/${esc(e.id)}" class="text-link">Ouvrir →</a>${canEditEmployeeAssignment()?btn('Service et métier','employee-assignment','small',`data-id="${esc(e.id)}" aria-label="Modifier le service et le métier de ${esc(fullName(e))}"`):''}${canManageEmployeePhotos()?btn('Photo','employee-photo-open','small',`data-id="${esc(e.id)}" aria-label="Gérer la photo de ${esc(fullName(e))}"`):''}${canDelete?btn('Supprimer','employee-delete','small danger',`data-id="${esc(e.id)}" aria-label="Supprimer ${esc(fullName(e))}"`):''}</div></td></tr>`;
}

function employeesView(){
 const list=employeeListFiltered(),canDelete=canDeleteEmployees(),canSelect=canEditEmployeeAssignment(),visible=new Set(list.map(e=>e.id)),groups=WalyahExperience.employeeServiceGroups(state,list);
 selectedEmployeeIds=new Set([...selectedEmployeeIds].filter(id=>visible.has(id)));
 const allSelected=list.length>0&&list.every(e=>selectedEmployeeIds.has(e.id)),usedServiceKeys=new Set(state.employees.map(e=>WalyahExperience.serviceLabelKey(e.service)).filter(Boolean)),serviceOptions=WalyahExperience.employeeServiceChoices(state).filter(service=>usedServiceKeys.has(WalyahExperience.serviceLabelKey(service)));
 if(filters.service&&!serviceOptions.some(service=>WalyahExperience.serviceLabelKey(service)===WalyahExperience.serviceLabelKey(filters.service)))serviceOptions.push(filters.service);
 const selectedService=serviceOptions.find(service=>WalyahExperience.serviceLabelKey(service)===WalyahExperience.serviceLabelKey(filters.service))||'',unassignedToken=employeeUnassignedServiceToken(),hasUnassigned=state.employees.some(e=>!WalyahExperience.serviceLabelKey(e.service));
 const title=filters.unassignedService?'Service à renseigner':selectedService||'Les passeports salariés';
 const toolbar=`<div class="toolbar"><div class="search">${icon('search')}<input type="search" data-filter="employees" value="${esc(filters.employees)}" placeholder="Nom, matricule, métier, département…" aria-label="Rechercher un salarié"></div><select data-filter="service" aria-label="Service">${options([...serviceOptions,...(hasUnassigned?[[unassignedToken,'Service à renseigner']]:[])],filters.unassignedService?unassignedToken:selectedService,'Tous les services')}</select>${filterReset('employees')}<span class="count-label">${list.length} passeport${list.length>1?'s':''} · ${groups.filter(group=>!group.unassigned).length} service(s)</span></div>`;
 const selection=canSelect&&list.length?`<div class="employee-selection-bar"><div><label class="checkbox-row"><input type="checkbox" data-employee-select-all aria-label="Sélectionner tous les résultats affichés" ${allSelected?'checked':''}><strong>${selectedEmployeeIds.size} employé${selectedEmployeeIds.size>1?'s':''} sélectionné${selectedEmployeeIds.size>1?'s':''}</strong></label><small>Tout sélectionner sur cette liste (${list.length})</small></div><div class="actions" ${selectedEmployeeIds.size?'':'hidden'}>${btn('Effacer la sélection','employee-select-clear','small')}${btn('Affecter à un service','employee-service-selected','small',selectedEmployeeIds.size?'':'disabled')}${canDelete?btn('Supprimer la sélection','employee-delete-selected','danger',selectedEmployeeIds.size?'':'disabled'):''}</div></div>`:'';
 const sections=groups.map((group,index)=>`<section class="panel employee-service-group" data-employee-service-group="${esc(group.key)}" aria-labelledby="employee-service-title-${index}"><div class="panel-head"><div><div class="eyebrow">${group.unassigned?'AFFECTATION À COMPLÉTER':'LISTE DU SERVICE'}</div><h2 id="employee-service-title-${index}">${esc(group.label)}</h2><p>${group.employees.length===group.total?group.total+' salarié(s)':group.employees.length+' salarié(s) affiché(s) sur '+group.total} · tri par nom puis prénom</p></div><div class="actions">${canSelect&&!group.unassigned?btn('Inscrire un salarié','employee-new','small',`data-service="${esc(group.service)}" aria-label="Inscrire un salarié dans le service ${esc(group.label)}"`):''}</div></div><div class="table-wrap"><table aria-label="Salariés · ${esc(group.label)}"><thead><tr>${canSelect?'<th class="employee-check">Choix</th>':''}<th>Collaborateur</th><th>Service / métier</th><th>Positionnement</th><th>Parcours</th><th>Actions</th></tr></thead><tbody>${group.employees.map(e=>employeePassportRow(e,canSelect,canDelete)).join('')}</tbody></table></div></section>`).join('');
 return (filters.service||filters.unassignedService?'<a class="text-link" href="#dashboard/services">Indicateurs par service</a><div class="spacer"></div>':'')+heading(esc(title),'Listes par service, remplies et actualisées automatiquement. Salariés classés par nom puis prénom.',(canSelect||historyCanWrite()||!readOnly()?foldActions('Gérer la liste',(canSelect?btn('Créer un service','employee-service-new'):'')+(historyCanWrite()?btn('Importer un groupe de formation','group-import')+btn('Ajouter une formation réalisée','history-new'):'')+btn(icon('download')+' Importer les salariés','employee-import')):'')+btn(icon('plus')+' Nouveau salarié','employee-new','primary'))+toolbar+selection+(list.length?sections:`<section class="panel">${empty(state.employees.length?'Aucun résultat.':'Aucun passeport salarié',state.employees.length?'Modifiez la recherche ou le filtre de service.':'Ajoutez ou importez des salariés : les listes de services seront remplies automatiquement.','employee-new','Créer un passeport')}</section>`);
}

function confirmEmployeeDeletion(ids){
 if(!canDeleteEmployees())return;
 const selected=[...new Set(ids)].filter(id=>emp(id));
 if(!selected.length){toast('Sélectionnez au moins un employé.');return;}
 const summary=WalyahExperience.employeeDeletionSummary(state,selected),count=summary.employees.length;
 modal(count===1?'Supprimer cet employé ?':'Supprimer ces '+count+' employés ?',`<form id="employee-delete-form"><p class="help-content">La suppression retire les employés sélectionnés et leurs dossiers du passeport.</p><div class="stats">${stat('Employés',count,'Dossiers sélectionnés','users')}${stat('Parcours de formation',summary.records.length,'Présences, évaluations et attestations associées','book')}${stat('Bilans PMS',summary.pms.length,'Avec leurs historiques','target')}</div><ul class="employee-delete-list">${summary.employees.slice(0,50).map(e=>`<li><strong>${esc(fullName(e))}</strong> · ${esc(e.matricule)} · ${esc(e.service)}</li>`).join('')}${count>50?`<li>Et ${count-50} autres employés sélectionnés.</li>`:''}</ul><p class="tiny muted">${summary.archives.length} archive${summary.archives.length>1?'s':''} associée${summary.archives.length>1?'s':''} et ${summary.notifications.length} notification${summary.notifications.length>1?'s':''} de dossier seront également retirées. Les sessions partagées, le catalogue et les dossiers des autres employés sont conservés.</p><div class="form-actions">${btn('Annuler','close')}<button class="btn danger" type="submit">Supprimer ${count===1?'cet employé':'ces '+count+' employés'}</button></div></form>`,'SUPPRESSION DES DOSSIERS');
 const form=$('#employee-delete-form');
 form.onsubmit=async ev=>{ev.preventDefault();const submit=$('button[type=submit]',form);submit.disabled=true;try{
  if(await save(st=>WalyahExperience.removeEmployeeBatch(st,selected),'Suppression de '+count+' employé'+(count>1?'s':''),{deleteEmployeeIds:selected})){
   selectedEmployeeIds.clear();close();go('employees');render();savedNotice(count+' employé'+(count>1?'s supprimés':' supprimé')+' avec les dossiers associés.','Passeports individuels → Liste actualisée','#employees');
  }
 }finally{submit.disabled=false;}};
}

document.addEventListener('change',ev=>{
 if(!canEditEmployeeAssignment())return;
 const t=ev.target;
 if(t.matches('[data-employee-select]')){if(t.checked)selectedEmployeeIds.add(t.dataset.employeeSelect);else selectedEmployeeIds.delete(t.dataset.employeeSelect);render();}
 if(t.matches('[data-employee-select-all]')){selectedEmployeeIds=t.checked?new Set(employeeListFiltered().map(e=>e.id)):new Set();render();}
});
document.addEventListener('click',ev=>{
 const t=ev.target.closest('[data-action]');if(!t||!canEditEmployeeAssignment())return;
 switch(t.dataset.action){
  case 'employee-delete':if(canDeleteEmployees())confirmEmployeeDeletion([t.dataset.id]);break;
  case 'employee-delete-selected':if(canDeleteEmployees())confirmEmployeeDeletion([...selectedEmployeeIds]);break;
  case 'employee-select-all':selectedEmployeeIds=new Set(employeeListFiltered().map(e=>e.id));render();break;
  case 'employee-select-clear':selectedEmployeeIds.clear();render();break;
 }
});
