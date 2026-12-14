'use strict';
let selectedEmployeeIds=new Set();
const canDeleteEmployees=()=>['admin','dch'].includes(realRole());
const employeeListFiltered=()=>state.employees.filter(e=>norm([fullName(e),e.matricule,e.poste].join(' ')).includes(norm(filters.employees))&&(!filters.service||e.service===filters.service));

function employeesView(){
 const list=employeeListFiltered(),canDelete=canDeleteEmployees(),canSelect=canEditEmployeeAssignment(),visible=new Set(list.map(e=>e.id));
 selectedEmployeeIds=new Set([...selectedEmployeeIds].filter(id=>visible.has(id)));
 const allSelected=list.length>0&&list.every(e=>selectedEmployeeIds.has(e.id));
 return heading('Les passeports salariés','Les compétences existantes et les formations à construire, réunies dans un dossier individuel.',(canSelect?btn('Créer un service','employee-service-new'):'')+(historyCanWrite()?btn('Importer un groupe de formation','group-import')+btn('Ajouter une formation réalisée','history-new'):'')+btn(icon('download')+' Importer','employee-import')+btn(icon('plus')+' Nouveau salarié','employee-new','primary'))+`<div class="toolbar"><div class="search">${icon('search')}<input type="search" data-filter="employees" value="${esc(filters.employees)}" placeholder="Rechercher un nom, un matricule, une fonction…" aria-label="Rechercher un salarié"></div><select data-filter="service" aria-label="Service">${options([...new Set(state.employees.map(e=>e.service))].sort(),filters.service,'Tous les services')}</select><span class="count-label">${list.length} passeport${list.length>1?'s':''}</span></div>${canSelect&&list.length?`<div class="employee-selection-bar"><div><strong>${selectedEmployeeIds.size} employé${selectedEmployeeIds.size>1?'s':''} sélectionné${selectedEmployeeIds.size>1?'s':''}</strong><small>La sélection porte sur les résultats affichés. Affectez ces salariés à un service.</small></div><div class="actions">${btn('Tout sélectionner ('+list.length+')','employee-select-all','small')}${btn('Effacer la sélection','employee-select-clear','small')}${btn('Affecter à un service','employee-service-selected','small',selectedEmployeeIds.size?'':'disabled')}${canDelete?btn('Supprimer la sélection','employee-delete-selected','danger',selectedEmployeeIds.size?'':'disabled'):''}</div></div>`:''}<section class="panel">${list.length?`<div class="table-wrap"><table><thead><tr>${canSelect?`<th class="employee-check"><input type="checkbox" data-employee-select-all aria-label="Sélectionner tous les résultats affichés" ${allSelected?'checked':''}></th>`:''}<th>Collaborateur</th><th>Service / métier</th><th>Positionnement</th><th>Parcours</th><th>Actions</th></tr></thead><tbody>${list.map(e=>{const rs=recordsFor(e).filter(r=>r.decision!=='Refusée'),done=rs.filter(r=>r.evaluations.dch?.status==='Suivi clôturé').length;return `<tr>${canSelect?`<td class="employee-check"><input type="checkbox" data-employee-select="${esc(e.id)}" aria-label="Sélectionner ${esc(fullName(e))}" ${selectedEmployeeIds.has(e.id)?'checked':''}></td>`:''}<td><a class="person" href="#employees/${esc(e.id)}">${employeeAvatar(e)}<span><strong>${esc(fullName(e))}</strong><small>${esc(e.matricule)} · Entrée ${fmt(e.hireDate)}</small></span></a></td><td>${esc(e.service)}<span class="cell-sub">${esc(e.poste)}</span></td><td>${pill(e.skills.length+' compétences','green')}<span class="cell-sub">${e.baselineStatus==='À compléter'?btn('Bilan d’entrée à compléter','employee-baseline','baseline-link',`data-id="${esc(e.id)}" aria-label="${canEditEmployeeBaseline()?'Compléter':'Consulter'} le bilan d’entrée de ${esc(fullName(e))}"`):'Bilan du '+fmt(e.baselineDate)}</span></td><td><div class="progress"><i style="width:${rs.length?done/rs.length*100:0}%"></i></div><span class="cell-sub">${done} / ${rs.length} suivis clôturés</span></td><td><div class="actions"><a href="#employees/${esc(e.id)}" class="text-link">Ouvrir →</a>${canEditEmployeeAssignment()?btn('Service et métier','employee-assignment','small',`data-id="${esc(e.id)}" aria-label="Modifier le service et le métier de ${esc(fullName(e))}"`):''}${canManageEmployeePhotos()?btn('Photo','employee-photo-open','small',`data-id="${esc(e.id)}" aria-label="Gérer la photo de ${esc(fullName(e))}"`):''}${canDelete?btn('Supprimer','employee-delete','small danger',`data-id="${esc(e.id)}" aria-label="Supprimer ${esc(fullName(e))}"`):''}</div></td></tr>`;}).join('')}</tbody></table></div>`:empty(state.employees.length?'Aucun résultat.':'Aucun passeport salarié',state.employees.length?'Modifiez la recherche ou le filtre de service.':'Ajoutez un salarié, cochez les compétences déjà présentes et proposez ses premières formations.','employee-new','Créer un passeport')}</section>`;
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
   selectedEmployeeIds.clear();close();go('employees');render();toast(count+' employé'+(count>1?'s supprimés':' supprimé')+' avec les dossiers associés.');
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
