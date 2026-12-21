'use strict';
const meetings=()=>acData().meetings||[];
const findMeeting=id=>meetings().find(m=>m.id===id);
const meetingButton=(title,action,key='',kind='small')=>`<button type="button" class="btn ${kind}" data-meeting="${action}" data-mkey="${esc(key)}">${title}</button>`;
const meetingLeads=m=>m.participants.filter(p=>p.lead).map(p=>p.name).join(', ');
const meetingDuration=m=>acModel().duration(m.minutes);
function meetingStatus(m){
 const count=m.participants.length,signed=m.participants.filter(p=>p.signature).length,absent=m.participants.filter(p=>p.absent).length;
 const pending=count-signed-absent;
 return {count,signed,absent,pending,label:m.date>today()?'À venir':pending?'À compléter':'Feuille complète'};
}
function meetingsView(){
 if(!authUser?.academy)return '';
 return `<section class="panel ac-card"><div class="panel-head"><div><h2>Registre des réunions</h2><p>${meetings().length} réunion(s) · Les durées sont suivies séparément des heures de formation.</p></div>
 ${meetings().length?meetingButton('Exporter en Excel','excel'):''}</div>
 <div class="meeting-filters"><input id="meeting-search" type="search" class="control" placeholder="Thème, responsable ou participant" aria-label="Rechercher une réunion"><input type="month" class="control" id="meeting-month" aria-label="Mois de la réunion">${meetingButton('Tout afficher','reset')}</div>
 <div id="meeting-list">${meetingRows(meetings())}</div></section>`;
}
function meetingRows(items){
 if(!items.length)return empty(meetings().length?'Aucune réunion pour cette recherche':'Aucune réunion enregistrée',meetings().length?'Modifiez les filtres pour retrouver une feuille.':'Utilisez « Nouvelle réunion » pour préparer la première feuille de présence.');
 return [...items].sort((a,b)=>(b.date+b.start).localeCompare(a.date+a.start)).map(m=>{
  const s=meetingStatus(m);
  return `<article class="meet-item"><div><strong>${fmt(m.date)}</strong><small>${m.start} – ${m.end} · ${meetingDuration(m)}</small></div>
   <div><h3>${esc(m.theme)}</h3><small>Responsable(s) · ${esc(meetingLeads(m))}</small></div>
   <div>${pill(s.label,s.label==='À venir'?'blue':s.pending?'amber':'green')}<small>${s.signed} signature(s) sur ${s.count} · ${s.absent} absence(s)</small></div>
   <div class="actions">${meetingButton('Ouvrir la feuille','open',m.id,'soft small')}${meetingButton('Dupliquer','copy',m.id)}</div></article>`;
 }).join('');
}
function filteredMeetings(){
 const text=norm($('#meeting-search')?.value||''),month=$('#meeting-month')?.value||'';
 return meetings().filter(m=>m.date.startsWith(month)&&norm([m.theme,...m.participants.flatMap(p=>[p.name,p.service,p.matricule])].join(' ')).includes(text));
}
function meetingForm(source,copy=false){
 const editing=source&&!copy,locked=editing&&source.participants.some(p=>p.signature);
 const people=source?source.participants.map(p=>({...p})):[],original=locked?people.length:0;
 const team=WalyahExperience.sortEmployeesByName(state.employees);
 const readonly=locked?'readonly':'';
 modal(copy?'Dupliquer la réunion':locked?'Ajouter des participants':editing?'Modifier la réunion':'Nouvelle réunion',`<form id="meeting-form">
 ${copy?'<p class="note neutral">Choisissez la nouvelle date. Les signatures et les absences ne sont pas reprises.</p>':''}
 ${locked?'<p class="note neutral">Après la première signature, seuls les ajouts de participants sont possibles.</p>':''}
 ${field('Thème ou objectif de la réunion','theme',source?.theme||'','text',true,'maxlength="300" '+readonly)}
 <div class="meet-times">${field('Date','date',editing?source.date:today(),'date',true,readonly)}${field('Début','start',source?.start||'09:00','time',true,readonly)}${field('Fin','end',source?.end||'10:00','time',true,readonly)}<div><small>Durée</small><strong id="meet-duration"></strong></div></div>
 <h3>Responsables et participants</h3><p>${locked?'Recherchez une personne à ajouter.':'Ajoutez les personnes présentes ou attendues, puis cochez « Responsable » pour une ou plusieurs d’entre elles.'}</p>
 <div class="meet-picker"><input type="search" id="meet-find" class="control" placeholder="Nom, matricule ou service" aria-label="Rechercher un collaborateur"><div id="meet-results"></div>
 <details id="meet-outside"><summary>Ajouter une personne extérieure</summary><div class="meet-guest">${field('Nom et prénom','guest','','text',false,'maxlength="160"')}${field('Organisme ou service','org','','text',false,'maxlength="160"')}${meetingButton('Ajouter','guest')}</div></details></div>
 <div class="panel-head"><h3 id="meet-count"></h3></div><div id="meet-people"></div>
 <div class="form-actions">${btn('Annuler','close')}<button type="submit" class="btn primary">${editing?'Enregistrer les modifications':'Créer la feuille d’émargement'}</button></div></form>`,'ACADÉMIE CDL · RÉUNIONS',locked?'#meet-find':'[name=theme]');
 const form=$('#meeting-form'),f=form.elements;
 function duration(){
  const min=t=>Number(t.slice(0,2))*60+Number(t.slice(3)),n=min(f.end.value)-min(f.start.value);
  $('#meet-duration').textContent=n>0?acModel().duration(n):'À vérifier';
 }
 function results(){
  const term=norm($('#meet-find').value),taken=new Set(people.map(p=>p.employeeId));
  const matches=team.filter(e=>!taken.has(e.id)&&norm([e.nom,e.prenom,e.service,e.matricule].join(' ')).includes(term));
  $('#meet-results').innerHTML=matches.length?matches.slice(0,60).map(e=>`<button type="button" data-pick="${esc(e.id)}"><span>${esc([e.nom,e.prenom].filter(Boolean).join(' '))}<small>${esc(e.service)} · ${esc(e.matricule)}</small></span><b>+ Ajouter</b></button>`).join('')+(matches.length>60?'<small>Affinez la recherche pour voir les autres résultats.</small>':''):'<small>Aucun autre collaborateur trouvé.</small>';
 }
 function refresh(){
  $('#meet-count').textContent=people.length+' personne(s) · '+people.filter(p=>p.lead).length+' responsable(s)';
  $('#meet-people').innerHTML=people.map((p,i)=>`<div class="meet-person"><span><strong>${esc(p.name)}</strong><small>${esc(p.service)} ${esc(p.matricule||'')}</small></span>
  ${locked?(p.lead?pill('Responsable','red'):''):`<label><input type="checkbox" data-lead="${i}" ${p.lead?'checked':''}> Responsable</label>`}
  ${i<original?'':meetingButton('Retirer','remove',i)}</div>`).join('');
  results();
 }
 function add(person){
  people.push({...person,lead:false});$('#meet-find').value='';refresh();
 }
 form.oninput=ev=>{
  if(ev.target.id==='meet-find')results();
  if(['start','end'].includes(ev.target.name))duration();
 };
 form.onchange=ev=>{
  if(ev.target.hasAttribute('data-lead')){
   people[Number(ev.target.dataset.lead)].lead=ev.target.checked;
   $('#meet-count').textContent=people.length+' personne(s) · '+people.filter(p=>p.lead).length+' responsable(s)';
  }
 };
 form.onkeydown=ev=>{if(ev.key==='Enter'&&ev.target.closest('.meet-picker'))ev.preventDefault();};
 form.onclick=ev=>{
  const b=ev.target.closest('button');if(!b)return;
  if(b.dataset.pick){
   const e=team.find(x=>x.id===b.dataset.pick);
   if(e&&!people.some(p=>p.employeeId===e.id))add({employeeId:e.id,name:[e.nom,e.prenom].filter(Boolean).join(' '),service:e.service,matricule:e.matricule});
  }else if(b.dataset.meeting==='guest'){
   const name=f.guest.value.trim(),service=f.org.value.trim();
   if(!name)return errorIn(form,'Renseignez le nom et le prénom de l’invité.','guest');
   if(people.some(p=>!p.employeeId&&norm(p.name)===norm(name)&&norm(p.service)===norm(service)))return errorIn(form,'Cette personne figure déjà sur la feuille.','guest');
   add({name,service});f.guest.value='';f.org.value='';
  }else if(b.dataset.meeting==='remove'&&Number(b.dataset.mkey)>=original){
   people.splice(Number(b.dataset.mkey),1);refresh();
  }
 };
 form.onsubmit=async ev=>{
  ev.preventDefault();
  if(!f.theme.value.trim())return errorIn(form,'Renseignez le thème.','theme');if(f.end.value<=f.start.value)return errorIn(form,'L’heure de fin doit être postérieure au début.','end');
  if(f.guest.value.trim()||f.org.value.trim())return errorIn(form,'Cliquez sur « Ajouter » pour inscrire votre invité ou videz les champs.',f.guest.value.trim()?'guest':'org');
  if(!people.length||!people.some(p=>p.lead))return errorIn(form,'Ajoutez les participants et cochez au moins un responsable.',people.length?form.querySelector('[data-lead]'):form.querySelector('#meet-find'));
  if(locked&&people.length===original)return errorIn(form,'Choisissez un participant à ajouter.','meet-find');
  const command={action:'meeting-save',meetingId:editing?source.id:null,theme:f.theme.value,date:f.date.value,start:f.start.value,end:f.end.value,
   people:people.slice(original).map(({employeeId,name,service,lead})=>({employeeId,name,service,lead}))};
  const submit=$('[type=submit]',form);submit.disabled=true;
  if(await acSave(command,'Réunion enregistrée.'))openMeeting(editing?source.id:meetings().at(-1).id);
  else if(form.isConnected){submit.disabled=false;errorIn(form,$('#toast').textContent||'La réunion n’a pas été enregistrée.');}
 };
 refresh();duration();
}
function meetingSheet(m,print=false){
 const s=meetingStatus(m),now=m.date<=today();
 return `<article class="ac-card meet-sheet"><div class="eyebrow">ACADÉMIE CDL · FEUILLE D’ÉMARGEMENT</div>
 <h2>${esc(m.theme)}</h2><p><strong>${fmt(m.date)} · ${m.start} – ${m.end} · ${meetingDuration(m)}</strong><br>Responsable(s) · ${esc(meetingLeads(m))}</p>
 <p>${s.count} personne(s) inscrite(s) · ${s.signed} signature(s) · ${s.absent} absence(s) · ${s.pending} en attente</p>
 ${!print&&!now?'<p class="note neutral">Les signatures seront ouvertes le jour de la réunion.</p>':''}
 <div class="table-wrap"><table><thead><tr><th>Nom et prénom</th><th>Service ou organisme</th><th>Signature et horodatage</th></tr></thead><tbody>${m.participants.map(p=>{
  const key=m.id+':'+p.id;
  const ink=p.signature?`<img class="ac-ink" src="/api/passport?signature=${encodeURIComponent(p.signature.id)}" alt="Signature manuscrite"><small>${acTime(p.signature.at)}</small>`:'';
  const actions=print||!now?(p.absent?'Absence':'En attente'):p.absent?'Absence '+meetingButton('Annuler l’absence','undo',key):`<div class="actions">${meetingButton('Signer','sign',key,'primary small')}${meetingButton('Absent','absent',key)}</div>`;
  return `<tr><td><strong>${esc(p.name)}</strong><small>${p.lead?'Responsable':'Participant'} ${esc(p.matricule)}</small></td><td>${esc(p.service||'—')}</td><td>${ink||actions}${!print?`<div class="actions">${meetingButton('Modifier','correct',key)}${meetingButton('Retirer','withdraw',key)}</div>`:''}</td></tr>`;
 }).join('')}</tbody></table></div>${print?'':`<div class="form-actions">${meetingButton(s.signed?'Ajouter des participants':'Modifier','edit',m.id)}${meetingButton('Imprimer / PDF','print',m.id,'soft')}${meetingButton('Réinitialiser la feuille','reset-sheet',m.id)}${meetingButton('Retirer la feuille','remove-sheet',m.id,'danger')}${meetingButton('Terminer','done',m.id,'primary')}</div>`}</article>`;
}
function openMeeting(id){
 const m=findMeeting(id);if(m&&authUser?.academy)modal('Émargement de la réunion',meetingSheet(m),'REGISTRE DES RÉUNIONS');
}
function signMeeting(m,p){
 modal('Signature du participant',`<div class="ac-card"><h2>${esc(p.name)}</h2><p>${esc(p.service)} ${esc(p.matricule)}</p><p>Je confirme ma présence à la réunion « ${esc(m.theme)} » du ${fmt(m.date)}, de ${m.start} à ${m.end}.</p>
 <canvas id="ac-pad" width="600" height="210" aria-label="Tracer sa signature"></canvas><small>Signez avec le doigt, un stylet ou la souris.</small>
 <div class="form-actions">${meetingButton('Retour','open',m.id)}<button class="btn" id="ac-erase">Effacer le tracé</button><button class="btn primary" id="ac-confirm" disabled>Valider ma signature</button></div></div>`,'RÉUNION · ÉMARGEMENT');
 attachSignaturePad(async ink=>{
  if(!await acSave({action:'meeting-sign',meetingId:m.id,personId:p.id,ink},'Signature enregistrée.'))return false;
  openMeeting(m.id);return true;
 });
}
function exportMeetings(){
 const rows=filteredMeetings().flatMap(m=>m.participants.map(p=>({
  Réunion:m.id,Date:m.date,Début:m.start,Fin:m.end,'Durée (min)':m.minutes,Thème:m.theme,Responsables:meetingLeads(m),
  'Nom et prénom':p.name,Matricule:p.matricule,'Service ou organisme':p.service,Rôle:p.lead?'Responsable':'Participant',
  Émargement:p.signature?'Signé':p.absent?'Absent':'En attente','Signature (Libreville)':p.signature?acTime(p.signature.at):''
 })));
 if(!rows.length)return toast('Aucune réunion à exporter.');
 const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),'Réunions');
 XLSX.writeFile(wb,'Reunions_CDL_'+today()+'.xlsx');
}
document.addEventListener('input',ev=>{
 if(authUser?.academy&&['meeting-search','meeting-month'].includes(ev.target.id))$('#meeting-list').innerHTML=meetingRows(filteredMeetings());
});
document.addEventListener('click',async ev=>{
 const button=ev.target.closest('[data-meeting]');if(!button||!authUser?.academy)return;
 const action=button.dataset.meeting,[id,pid]=button.dataset.mkey.split(':'),m=findMeeting(id),p=m?.participants.find(x=>x.id===pid);
 if(action==='new')return meetingForm();
 if(action==='excel')return exportMeetings();
 if(action==='reset'){$('#meeting-search').value=$('#meeting-month').value='';$('#meeting-list').innerHTML=meetingRows(meetings());return;}
 if(!m)return;
 if(action==='open')openMeeting(id);
 if(action==='done')close();
 if(action==='edit'||action==='copy')meetingForm(m,action==='copy');
 if(action==='sign'&&p&&!p.signature&&!p.absent)signMeeting(m,p);
 if(['absent','undo'].includes(action)&&p){
  if(await acSave({action:'meeting-absence',meetingId:id,personId:pid,absent:action==='absent'},'Présence mise à jour.'))openMeeting(id);
 }
 if(['correct','withdraw','reset-sheet','remove-sheet'].includes(action)){
  const row=['correct','withdraw'].includes(action);if(row&&!p)return;
  acCorrectionForm({kind:'meeting',id,operation:row?'row':action==='reset-sheet'?'reset':'remove-sheet',...(row?{personId:p.id}:{})},(row?p.name+' · ':'')+m.theme+' · '+fmt(m.date),()=>{if(findMeeting(id))openMeeting(id);else{close();render();}},action==='withdraw'?'Retiré':'À renseigner');
 }
 if(action==='print'){
  const area=$('#print-area');area.innerHTML=meetingSheet(m,true);
  try{await Promise.all($$('img',area).map(img=>img.decode()));}
  catch{area.innerHTML='';toast('Une signature ne se charge pas. Rechargez les dossiers avant impression.');return;}
  close();window.print();area.innerHTML='';openMeeting(id);
 }
});
