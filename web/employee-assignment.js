const canEditEmployeeAssignment=()=>['admin','dch','academie'].includes(realRole());

function employeeAssignmentForm(id){
 if(!canEditEmployeeAssignment())return toast('La modification du service et du métier est réservée à la DCH, à l’Académie et à l’administration.');
 const e=emp(id);if(!e)return toast('Salarié introuvable. Rechargez les dossiers.');
 const services=[...new Set([...state.employees.map(e=>e.service),'Accueil','Admissions et facturation','Call Center','Soins','Laboratoire','Pratique médicale','Imagerie','Qualité','DCH','Walyah Académie','Administration','Opérations','Restauration','Direction générale'].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
 const jobs=[...new Set(state.employees.map(e=>e.poste).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
 modal('Modifier le service et le métier',`<p class="muted tiny">${esc(fullName(e))} · ${esc(e.matricule)}</p><p class="help-content">Choisissez une proposition ou saisissez un nouveau service et un nouveau métier.</p><form id="employee-assignment-form"><div class="form-grid">${field('Service','service',e.service||'','text',true,'list="assignment-services" maxlength="160"')}<datalist id="assignment-services">${options(services)}</datalist>${field('Métier / fonction','poste',e.poste||'','text',true,'list="assignment-jobs" maxlength="200"')}<datalist id="assignment-jobs">${options(jobs)}</datalist></div>${actionsForm('Enregistrer le service et le métier')}</form>`,'DOSSIER SALARIÉ','[name=service]');
 $('#employee-assignment-form').onsubmit=async ev=>{
  ev.preventDefault();const f=ev.currentTarget;if(!canEditEmployeeAssignment())return errorIn(f,'Votre rôle ne permet pas de modifier ce dossier.');
  const values=Object.fromEntries(new FormData(f)),service=values.service.trim(),poste=values.poste.trim();
  if(!service||!poste)return errorIn(f,'Renseignez le service et le métier.');
  if(service.length>160||poste.length>200)return errorIn(f,'Le service est limité à 160 caractères et le métier à 200 caractères.');
  const submit=$('button[type=submit]',f);submit.disabled=true;
  const ok=await save(st=>{const employee=st.employees.find(employee=>employee.id===id);if(!employee)throw Error('Salarié introuvable. Rechargez les dossiers.');employee.service=service;employee.poste=poste;},'Service et métier modifiés : '+e.matricule+' · '+(e.service||'Non renseigné')+' / '+(e.poste||'Non renseigné')+' → '+service+' / '+poste);
  if(ok){close();go('employees',id);render();toast('Service et métier mis à jour.');}else if(submit.isConnected)submit.disabled=false;
 };
}
