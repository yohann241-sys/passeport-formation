const canEditEmployeeAssignment=()=>['admin','dch','academie'].includes(realRole());
const assignmentLabel=value=>String(value??'').trim().replace(/\s+/g,' ');
function assignmentChoices(values){
 const choices=new Map();for(const value of values){const label=assignmentLabel(value),key=norm(label);if(label&&!choices.has(key))choices.set(key,label);}
 return [...choices.values()].sort((a,b)=>a.localeCompare(b,'fr'));
}

function employeeAssignmentForm(id){
 if(!canEditEmployeeAssignment())return toast('La modification du service et du métier est réservée à la DCH, à l’Académie et à l’administration.');
 const e=emp(id);if(!e)return toast('Salarié introuvable. Rechargez les dossiers.');
 const services=assignmentChoices(['Accueil','Admissions et facturation','Call Center','Soins','Laboratoire','Pratique médicale','Imagerie','Qualité','DCH','Walyah Académie','Administration','Opérations','Restauration','Direction générale',...state.employees.map(e=>e.service)]);
 const jobs=assignmentChoices(state.employees.map(e=>e.poste));
 const selectedService=services.find(value=>norm(value)===norm(assignmentLabel(e.service)))||'',selectedJob=jobs.find(value=>norm(value)===norm(assignmentLabel(e.poste)))||'';
 modal('Modifier le service et le métier',`<p class="muted tiny">${esc(fullName(e))} · ${esc(e.matricule)}</p><p class="help-content">Sélectionnez le service et le métier dans les listes communes aux salariés. Les variantes de casse, d’accents et d’espacement sont regroupées.</p><form id="employee-assignment-form"><div class="form-grid">${selectField('Service','service',services,selectedService,true,'Choisir un service')}${selectField('Métier / fonction','poste',jobs,selectedJob,true,'Choisir un métier')}</div>${actionsForm('Enregistrer le service et le métier')}</form>`,'DOSSIER SALARIÉ','[name=service]');
 $('#employee-assignment-form').onsubmit=async ev=>{
  ev.preventDefault();const f=ev.currentTarget;if(!canEditEmployeeAssignment())return errorIn(f,'Votre rôle ne permet pas de modifier ce dossier.');
  const values=Object.fromEntries(new FormData(f)),service=values.service.trim(),poste=values.poste.trim();
  if(!service||!poste)return errorIn(f,'Renseignez le service et le métier.');
  if(!services.includes(service)||!jobs.includes(poste))return errorIn(f,'Sélectionnez un service et un métier proposés dans les menus.');
  if(service.length>160||poste.length>200)return errorIn(f,'Le service est limité à 160 caractères et le métier à 200 caractères.');
  const submit=$('button[type=submit]',f);submit.disabled=true;
  const ok=await save(st=>{const employee=st.employees.find(employee=>employee.id===id);if(!employee)throw Error('Salarié introuvable. Rechargez les dossiers.');employee.service=service;employee.poste=poste;},'Service et métier modifiés : '+e.matricule+' · '+(e.service||'Non renseigné')+' / '+(e.poste||'Non renseigné')+' → '+service+' / '+poste);
  if(ok){close();go('employees',id);render();toast('Service et métier mis à jour.');}else if(submit.isConnected)submit.disabled=false;
 };
}
