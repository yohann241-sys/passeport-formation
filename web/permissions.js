'use strict';
// Les droits affichés sont ceux du Passeport, calculés par la fonction Netlify.
const accessProfiles={
 collaborateur:['Salarié · accès désactivé','Les salariés ne disposent pas d’un accès au Passeport.'],
 manager:['Manager','Consulte uniquement les dossiers de son périmètre et renseigne les grilles individuelles et le PMS.'],
 direction:['Direction','Consulte les indicateurs globaux et les synthèses transmises. Aucun dossier individuel.'],
 formateur:['Formateur','Gère les formations, les dossiers et les évaluations pédagogiques. Aucun accès au reporting privé ni au PMS.'],
 dch:['DCH / RH','Gère les salariés, les formations et les bilans PMS de tous les services.'],
 admin:['Administration','Administre les dossiers et les bilans de tous les services. Aucun accès au reporting privé ni à la gestion des droits.'],
 academie:['Académie · Super administrateur','Accès complet aux données, signatures, rapports, suppressions et droits des autres utilisateurs.']
};
const profileName=p=>accessProfiles[p]?.[0]||'Sans accès';
const accountStatus={invited:'Invité · en attente',active:'Actif',suspended:'Suspendu',unverified:'État à vérifier'};
const accessSummary=u=>u.suspended?'Suspendu':profileName(u.profile)+(u.profile==='manager'?(u.scopeMode==='employees'?' · '+(u.employeeIds||[]).length+' salarié(s)':u.fixed?' · '+(u.services.join(', ')||'Aucun service'):' · Selon les fiches'):['dch','admin'].includes(u.profile)?(u.canDelete?' · Suppression autorisée':' · Sans suppression'):'');
const rightsButton=(label,action,i='',kind='')=>`<button class="btn ${kind}" type="button" data-rights="${action}" data-user-index="${i}">${label}</button>`;
function rightsView(){
 if(!authUser?.academy)return '';
 const changes=(acData().rightsHistory||[]).slice().reverse();
 return `<section class="panel ac-card"><div class="panel-head"><div><h2>Utilisateurs et droits</h2><p>Invitez les utilisateurs, choisissez leur profil et attribuez leurs droits.</p></div><div class="actions">${rightsButton('Actualiser','refresh')}${rightsButton(icon('plus')+' Nouvel utilisateur','invite','','primary')}</div></div>
 <div class="rights-tools"><input id="rights-query" class="control" type="search" placeholder="Nom, adresse ou service" aria-label="Rechercher un utilisateur">
 <select id="rights-filter" class="control" aria-label="Filtrer par profil"><option value="all">Tous les profils</option>${Object.entries(accessProfiles).map(([p,[label]])=>`<option value="${p}">${label}</option>`).join('')}<option value="none">Sans accès</option><option value="invited">Invités · en attente</option><option value="active">Actifs</option><option value="paused">Suspendus</option></select><span class="muted" id="rights-count" aria-live="polite"></span></div>
 <div id="rights-list" aria-live="polite">Chargement des comptes…</div></section>
 <section class="panel ac-card"><details><summary>Historique des modifications de comptes · ${changes.length}</summary>${changes.map(c=>`<div class="rights-history"><strong>${esc(c.email)}${c.action==='invite'?' · Invitation':''}</strong><div>${esc(accessSummary(c.before))} → ${esc(accessSummary(c.after))}</div><small>${acTime(c.at)} · ${esc(c.author)}</small></div>`).join('')||'<p>Aucune modification enregistrée.</p>'}</details></section>`;
}
function drawRights(list){
 const key=norm($('#rights-query').value),filter=$('#rights-filter').value;
 const matches=list.accounts.map((a,i)=>({a,i})).filter(({a})=>
  (filter==='all'||filter===(a.suspended?'paused':a.profile||'none')||['invited','active'].includes(filter)&&filter===a.status)&&norm([a.name,a.email,...a.services].join(' ')).includes(key));
 $('#rights-count').textContent=matches.length+' / '+list.accounts.length+' comptes';
 list.innerHTML=matches.length?`<div class="rights-table">${matches.map(({a,i})=>{
  const locked=a.self||a.owner;
  return `<div class="rights-row"><div><strong>${esc(a.name||a.email)}</strong><small>${esc(a.name?a.email:'')}${a.self?' · Vous':''}</small></div>
  <div>${pill(a.suspended?'Suspendu':a.changedEmail?'À vérifier':profileName(a.profile),a.suspended?'amber':a.profile==='academie'?'red':a.profile?'green':'')}
  <small>${a.profile==='manager'?(a.scopeMode==='employees'?esc((a.employeeIds||[]).length+' salarié(s) attribué(s)'):a.fixed?esc(a.services.join(' · ')||'Aucun service attribué'):'Rattachements individuels'):a.managed?'Défini dans le Passeport':'Profil Identity'}</small><small class="rights-status">${esc(accountStatus[a.status]||'État à vérifier')} ${a.status==='invited'&&a.invitedAt?' · '+acTime(a.invitedAt):''}</small></div>
  <div class="actions">${locked?'<span class="muted">Compte protégé</span>':rightsButton(a.suspended?'Réactiver':'Gérer les droits','manage',i,'small soft')+(!a.suspended&&a.profile?rightsButton('Suspendre','pause',i,'small'):'')}</div></div>`;
 }).join('')}</div>`:empty('Aucun compte trouvé','Vérifiez votre recherche ou le filtre de profil.');
}
async function loadRights(){
 const list=$('#rights-list');
 if(!list||!authUser?.academy)return;
 list.textContent='Chargement des comptes…';
 const request=Symbol();list.request=request;list.accounts=null;
 try{
  const data=await api({},true,'?users=1');
  if(!list.isConnected||list.request!==request||!authUser?.academy)return;
  if(data.revision!==cloudRevision){list.textContent='Les dossiers ont changé. Cliquez sur Actualiser avant de modifier les droits.';return;}
  list.accounts=data.accounts;drawRights(list);
  $('#rights-query').oninput=$('#rights-filter').onchange=()=>{if(list.accounts)drawRights(list);};
 }catch(e){if(list.isConnected&&list.request===request)list.textContent=e.message;}
}
function rightsEmployeeSelector(selected=[]){
 const people=WalyahExperience.sortEmployeesByName(state.employees);
 return `<div id="rights-employees" hidden><p>Seuls les salariés cochés seront visibles par ce manager, même s’ils changent de service. Les nouveaux salariés doivent être ajoutés manuellement.</p><input id="rights-employee-search" class="control" type="search" placeholder="Nom, prénom, matricule, service…" autocomplete="off"><p class="tiny muted" id="rights-employee-count"></p><div class="rights-checks" style="max-height:320px;overflow:auto">${people.map(e=>`<label data-rights-employee data-search="${esc(norm([fullName(e),e.matricule,e.service,e.poste].join(' ')))}"><input type="checkbox" name="managedEmployeeId" value="${esc(e.id)}" ${selected.includes(e.id)?'checked':''}> ${esc(fullName(e)+' · '+[e.matricule,e.service,e.poste].filter(Boolean).join(' · '))}</label>`).join('')||'<p>Aucun salarié disponible.</p>'}</div></div>`;
}
function bindRightsEmployeeSelector(form){
 const input=$('#rights-employee-search'),rows=[...form.querySelectorAll('[data-rights-employee]')],count=$('#rights-employee-count');
 if(!input)return;const update=()=>{const q=norm(input.value);for(const row of rows)row.hidden=!row.dataset.search.includes(q);count.textContent=rows.filter(row=>row.querySelector('input').checked).length+' salarié(s) sélectionné(s)';};input.oninput=update;form.addEventListener('change',ev=>{if(ev.target.name==='managedEmployeeId')update();});update();
}
function inviteRights(){
 if(!authUser?.academy)return;
 const all=WalyahExperience.sortEmployeesByName(state.employees);
 const groups=WalyahExperience.employeeServiceGroups(state).filter(g=>!g.unassigned);
 const roles=Object.entries(accessProfiles).filter(([p])=>p!=='collaborateur').map(([p,[label]])=>`<option value="${p}">${esc(label)}</option>`).join('');
 const employeeOptions=(query='',selected='')=>'<option value="">Autre personne (sans fiche salarié)</option>'+all.filter(e=>e.id===selected||norm([fullName(e),e.matricule,e.service,e.email].join(' ')).includes(norm(query))).map(e=>`<option value="${esc(e.id)}" ${e.id===selected?'selected':''}>${esc(fullName(e)+' · '+e.matricule+(e.service?' · '+e.service:''))}</option>`).join('');
 modal('Nouvel utilisateur',`<form id="rights-form">
 <div class="note neutral">Le destinataire recevra un email Netlify pour choisir son mot de passe. Aucun mot de passe n’est visible par l’Académie.</div>
 <div class="form-section"><h3>Identité du compte</h3></div>
 <label class="field"><span>Rechercher un salarié (nom ou matricule)</span><input id="invite-search" type="search" placeholder="Rechercher dans les passeports" autocomplete="off"></label>
 <label class="field"><span>Fiche du responsable habilité (facultatif)</span><select name="employeeId">${employeeOptions()}</select></label>
 <div class="form-grid">${field('Nom et prénom','fullName','','text',true,'maxlength="220" autocomplete="off"')}${field('Adresse email professionnelle','email','','email',true,'maxlength="254" autocomplete="off"')}</div>
 <div class="form-section"><h3>Droits d’accès</h3></div>
 <label class="field"><span>Profil dans le Passeport</span><select name="profile" required><option value="">Sélectionner un profil</option>${roles}</select></label>
 <p class="note neutral" id="rights-info">Choisissez les droits à accorder.</p>
 <div id="rights-manager" hidden><label class="field"><span>Périmètre du manager</span><select name="scope"><option value="employees">Choisir les salariés nommément</option><option value="fixed">Choisir les services entiers</option></select></label><div id="rights-services"><div class="rights-checks">
 ${groups.map(g=>`<label><input type="checkbox" name="service" value="${esc(g.service)}"> ${esc(g.service)} · ${g.total}</label>`).join('')||'<p>Aucun service disponible.</p>'}</div></div>${rightsEmployeeSelector()}</div>
 <div id="rights-delete" hidden><label><input type="checkbox" name="remove"> Autoriser la suppression des salariés et de leurs dossiers</label><small class="muted">Laissez cette option décochée pour conserver ce droit à l’Académie.</small></div>
 <div id="rights-super" class="note warn" hidden><label><input type="checkbox" name="superAccess"> Je confirme l’attribution des droits de super administrateur à ce compte.</label></div>
 <div class="form-actions">${btn('Annuler','close')}<button class="btn primary" type="submit">${icon('message')} Envoyer l’invitation</button></div>
 </form>`,'ADMINISTRATION DES ACCÈS');
 const form=$('#rights-form'),f=form.elements;
 const employee=()=>all.find(e=>e.id===f.employeeId.value);
 const toggle=()=>{
  const p=f.profile.value;$('#rights-info').textContent=accessProfiles[p]?.[1]||'Choisissez les droits à accorder.';
  $('#rights-manager').hidden=p!=='manager';$('#rights-delete').hidden=!['admin','dch'].includes(p);$('#rights-super').hidden=p!=='academie';f.superAccess.required=p==='academie';
  $('#rights-services').hidden=f.scope.value!=='fixed';$('#rights-employees').hidden=f.scope.value!=='employees';
 };
 $('#invite-search').oninput=e=>{const selected=f.employeeId.value;f.employeeId.innerHTML=employeeOptions(e.target.value,selected);f.employeeId.value=selected;};
 f.employeeId.onchange=()=>{const e=employee();f.fullName.value=e?fullName(e):'';f.fullName.readOnly=!!e;f.email.value=e?.email||'';f.email.readOnly=!!e?.email;};
 f.profile.onchange=()=>{f.superAccess.checked=false;f.remove.checked=false;toggle();};f.scope.onchange=toggle;bindRightsEmployeeSelector(form);toggle();
 form.onsubmit=async ev=>{
  ev.preventDefault();const p=f.profile.value,services=p==='manager'&&f.scope.value==='fixed'?new FormData(form).getAll('service'):null,employeeIds=p==='manager'&&f.scope.value==='employees'?new FormData(form).getAll('managedEmployeeId'):null;
  if(p==='manager'&&!(services?.length||employeeIds?.length))return errorIn(form,'Cochez au moins un salarié ou un service.');
  const command={action:'invite',employeeId:f.employeeId.value||null,name:f.fullName.value.trim(),email:f.email.value.trim().toLowerCase(),profile:p,services,employeeIds,canDelete:f.remove.checked,confirmSuper:f.superAccess.checked};
  const submit=$('[type=submit]',form);submit.disabled=true;submit.textContent='Envoi de l’invitation…';
  const ok=await save(()=>{},'Invitation d’un nouvel utilisateur',{accessCommand:command});
  if(ok){close();render();savedNotice('Invitation envoyée. Les droits sont enregistrés.','Administration → Utilisateurs et droits','#academy/users');}
  else if(form.isConnected){submit.disabled=false;submit.textContent='Envoyer l’invitation';errorIn(form,$('#toast').textContent||'Invitation non confirmée. Actualisez les comptes avant de réessayer.');}
 };
}
function editRights(a){
 if(!authUser?.academy||a.self||a.owner)return;
 const groups=WalyahExperience.employeeServiceGroups(state).filter(g=>!g.unassigned);
 const roles=Object.entries(accessProfiles).filter(([p])=>p!=='collaborateur').map(([p,[label]])=>`<option value="${p}" ${a.profile===p?'selected':''}>${label}</option>`).join('');
 modal(a.suspended?'Réactiver l’accès':'Gérer les droits',`<form id="rights-form">
 <h2>${esc(a.name||a.email)}</h2><p>${esc(a.email)} · ${esc(accessSummary(a))}</p>
 <label class="field"><span>Profil dans le Passeport</span><select name="profile" required><option value="">Sélectionner un profil</option>${roles}</select></label>
 <p class="note neutral" id="rights-info"></p>
 <div id="rights-manager"><label class="field"><span>Périmètre de responsabilité</span><select name="scope">
 <option value="employees" ${a.scopeMode==='employees'||!a.profile?'selected':''}>Choisir les salariés nommément</option><option value="fixed" ${a.scopeMode==='services'?'selected':''}>Choisir les services entiers</option>${!a.fixed?`<option value="individual" ${a.profile==='manager'?'selected':''}>Fiches portant son adresse de manager</option>`:''}</select></label>
 <div id="rights-services"><p>Les nouveaux salariés des services cochés seront inclus automatiquement.</p><div class="rights-checks">
 ${groups.map(g=>`<label><input type="checkbox" name="service" value="${esc(g.service)}" ${a.services.includes(g.service)?'checked':''}> ${esc(g.service)} · ${g.total}</label>`).join('')||'<p>Aucun service disponible.</p>'}</div></div>${rightsEmployeeSelector(a.employeeIds||[])}</div>
 <div id="rights-delete"><label><input type="checkbox" name="remove" ${a.canDelete&&['admin','dch'].includes(a.profile)?'checked':''}> Autoriser la suppression des salariés et de leurs dossiers</label><p class="muted">Pour le profil Administration, cette autorisation permet aussi la restauration d’une sauvegarde.</p></div>
 <div id="rights-super" class="note warn"><label><input type="checkbox" name="superAccess"> Je confirme l’attribution du rôle de super administrateur à ce compte.</label></div>
 <p class="muted">Les changements s’appliquent au Passeport dès la prochaine requête de ce compte.</p>
 <div class="form-actions">${btn('Annuler','close')}<button class="btn primary" type="submit">${a.suspended?'Réactiver et enregistrer':'Enregistrer les droits'}</button></div></form>`,'ADMINISTRATION DES ACCÈS');
 const form=$('#rights-form'),f=form.elements;
 const toggle=()=>{
  const p=f.profile.value;
  $('#rights-info').textContent=accessProfiles[p]?.[1]||'Choisissez les droits à accorder.';
  $('#rights-manager').hidden=p!=='manager';
  $('#rights-services').hidden=f.scope.value!=='fixed';$('#rights-employees').hidden=f.scope.value!=='employees';
  $('#rights-delete').hidden=!['admin','dch'].includes(p);
  $('#rights-super').hidden=p!=='academie';f.superAccess.required=p==='academie';
 };
 f.profile.onchange=()=>{f.superAccess.checked=false;f.remove.checked=false;toggle();};
 f.scope.onchange=toggle;bindRightsEmployeeSelector(form);toggle();
 form.onsubmit=async ev=>{
  ev.preventDefault();
  const profile=f.profile.value;
  const services=profile==='manager'&&f.scope.value==='fixed'?new FormData(form).getAll('service'):null,employeeIds=profile==='manager'&&f.scope.value==='employees'?new FormData(form).getAll('managedEmployeeId'):null;
  if(services&&!services.length)return errorIn(form,'Cochez au moins un service ou suspendez le compte.',form.querySelector('[name=service]'));
  await postRights(a,{action:'save',profile,services,employeeIds,canDelete:f.remove.checked,confirmSuper:f.superAccess.checked},form);
 };
}
async function postRights(a,changes,form){
 const command={id:a.id,email:a.email,previous:a.profile,wasSuspended:a.suspended,...changes};
 const submit=$('[type=submit]',form);submit.disabled=true;
 const ok=await save(()=>{},'Administration des droits',{accessCommand:command});
 if(ok){close();render();savedNotice(changes.action==='suspend'?'Accès suspendu.':'Droits enregistrés.','Administration → Utilisateurs et droits','#academy/users');}
 else if(form.isConnected){submit.disabled=false;errorIn(form,$('#toast').textContent||'Impossible d’enregistrer les droits.');}
}
document.addEventListener('click',ev=>{
 const t=ev.target.closest('[data-rights]');
 if(!t||!authUser?.academy)return;
 if(t.dataset.rights==='refresh'){loadCloud();return;}
 if(t.dataset.rights==='invite'){inviteRights();return;}
 const account=$('#rights-list')?.accounts?.[Number(t.dataset.userIndex)];
 if(!account||account.owner||account.self)return;
 if(t.dataset.rights==='manage')editRights(account);
 if(t.dataset.rights==='pause'){
  modal('Suspendre cet accès ?',`<form id="pause-form"><p><strong>${esc(account.email)}</strong> perdra l’accès au Passeport. Ses dossiers seront conservés et vous pourrez réactiver son compte.</p><div class="form-actions">${btn('Annuler','close')}<button type="submit" class="btn danger">Suspendre l’accès</button></div></form>`,'UTILISATEURS ET DROITS');
  $('#pause-form').onsubmit=ev=>{ev.preventDefault();postRights(account,{action:'suspend'},ev.currentTarget);};
 }
});
