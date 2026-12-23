'use strict';
const acModel=()=>WalyahExperience.academy;
const acData=()=>state.academyData||{};
const acSheets=()=>acModel().sheets(state,courses());
const acButton=(text,action,key='',kind='')=>`<button type="button" class="btn ${kind}" data-ac="${action}" data-key="${esc(key)}">${text}</button>`;
const acTime=at=>new Date(at).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Libreville'});
let acDay='',acFilter='',acPerson='';
function managerServices(){
 if(realRole()!=='manager')return '';
 const groups=WalyahExperience.employeeServiceGroups(state);
 return heading('Mes services','Consultation des collaborateurs rattachés à votre compte.','','ESPACE MANAGER · LECTURE SEULE')+
 (groups.map(g=>`<section class="panel ac-card"><div class="panel-head"><h2><a href="${esc(employeeServiceHref(g.service,g.unassigned))}">${esc(g.label)} · ${g.total} →</a></h2></div>
 <div class="ac-team">${g.employees.map(e=>`<a href="#employees/${esc(e.id)}">${employeeAvatar(e,'small')}<span><strong>${esc(fullName(e))}</strong><small>${esc(e.poste)} · ${esc(e.matricule)}</small></span></a>`).join('')}</div></section>`).join('')||empty('Aucun rattachement','L’Académie peut associer votre adresse professionnelle à un service dans les accès managers.'));
}
function academyView(id){
 if(!authUser?.academy)return '';
 if(!id){acPerson='';acFilter='';}
 const tab=['week','access','archive','users','meetings'].includes(id)?id:'register';
 const titles={register:'Registre des formations',meetings:'Réunions et émargement',week:'Rapport hebdomadaire de formation',archive:'Archives',users:'Utilisateurs et droits',access:'Accès managers'};
 return heading(titles[tab],'',tab==='meetings'?meetingButton(icon('plus')+' Nouvelle réunion','new','','primary'):tab==='register'?btn(icon('plus')+' Planifier une session','session-new','primary'):'',tab==='register'?'FORMATIONS':tab==='week'?'RAPPORTS':'ADMINISTRATION')+
 (tab==='meetings'?meetingsView():tab==='users'?rightsView():tab==='access'?acGrants():tab==='week'?acReport():tab==='archive'?acArchive():acRegister());
}
function acGrants(){
 const grants=acData().grants||[],groups=WalyahExperience.employeeServiceGroups(state).filter(g=>!g.unassigned);
 const key=WalyahExperience.serviceLabelKey;
 for(const g of grants)if(!groups.some(x=>key(x.service)===g.key))groups.push({service:g.service,total:0,employees:[]});
 return `<section class="panel ac-card"><h2>Managers par service</h2><p>Attribuez d’abord le profil Manager dans <a href="#academy/users">Utilisateurs et droits</a>. Une affectation donne accès en lecture à tous les collaborateurs du service, y compris les nouveaux arrivants.</p>
 <p class="muted">Sans affectation explicite, chaque manager voit les fiches qui portent son adresse. Les affectations par service remplacent ces liens individuels pour le service et le manager concernés.</p>
 ${groups.map(g=>{
 const grant=grants.find(x=>x.key===key(g.service));
 const existing=[...new Set(g.employees.map(e=>e.managerEmail?.trim().toLowerCase()).filter(Boolean))];
 return `<form class="ac-grant" data-service="${esc(g.service)}"><div><strong>${esc(g.service)} · ${g.total}</strong><small>${grant?grant.includeIndividual?'Service et fiches individuelles':grant.emails.length?'Service attribué':'Accès désactivé':'Fiches individuelles · '+esc(existing.join(', ')||'aucun manager')}</small></div>
 <label class="field"><span>Adresses séparées par une virgule</span><input name="emails" type="email" multiple placeholder="manager@centre-diagnostic.com" value="${esc(grant?.emails.join(', ')||'')}"></label>
 <button class="btn" type="submit">Enregistrer</button></form>`;
 }).join('')||'<p>Aucun service renseigné.</p>'}</section>`;
}
function acRegister(){
 const all=acSheets(),person=acPerson&&emp(acPerson);
 const items=all.map((s,i)=>({s,i})).filter(({s})=>(!person||s.rows.some(r=>r.employeeId===person.id))&&(!acFilter||!s.attendanceComplete&&s.status==='Réalisée'));
 return `<section class="panel ac-card"><div class="panel-head"><div><h2>${person?esc(fullName(person)):'Feuilles d’émargement'} · ${items.length}</h2><p>Une feuille par séance. Les présences peuvent être validées sans signature.</p></div><div class="actions">${person?acButton('Tous les salariés','all'):''}${acButton(acFilter?'Toutes les séances':'Réalisées à compléter','filter')}${items.length?acButton('Exporter le registre Excel','excel'):''}</div></div>
 ${items.length?`<div class="table-wrap"><table><thead><tr><th>Date et durée</th><th>Thématique et formateur</th><th>Services</th><th>Émargement</th><th></th></tr></thead><tbody>${items.map(({s,i})=>`<tr><td>${fmt(s.date)}<small>${s.start} – ${s.end} · ${acModel().duration(s.minutes)}</small></td><td><strong>${esc(s.theme)}</strong><small>${esc(s.trainer)} · ${s.external?'Externe':'Interne'}</small></td><td>${esc(s.services.join(', ')||'À renseigner')}</td><td>${pill(s.status!=='Réalisée'?s.status:s.attendanceComplete?'Présences validées':'Présences à renseigner',s.attendanceComplete?'green':'amber')}<small>${s.signed} signature(s) · ${s.rows.length} inscrit(s)</small></td><td>${acButton('Ouvrir','sheet',i,'small soft')} ${acButton('Retirer','remove-sheet',i,'small')}</td></tr>`).join('')}</tbody></table></div>`:empty('Aucune séance à afficher','Les séances apparaissent automatiquement depuis le planning.')}</section>`+opPlanAttendanceRegister(person?.id||'',!!acFilter);
}
function acCorrectionForm(command,description,returnTo,initial='À renseigner'){
 if(!authUser?.academy)return;
 const row=command.operation==='row',session=command.kind==='session',remove=command.operation==='remove-sheet';
 const statuses=session?[['À renseigner','En attente / signature à refaire'],['Présent','Présent (signature à refaire si déjà signée)'],['Absent','Absent'],['Excusé','Excusé'],['Retiré','Retirer de cette feuille']]:[['À renseigner','En attente / signature à refaire'],['Absent','Absent'],['Retiré','Retirer de la feuille']];
 const title=row?'Modifier l’émargement':remove?'Retirer la feuille':'Réinitialiser la feuille';
 const explanation=row?'La correction est enregistrée dans les archives. Toute signature existante est invalidée ; le participant devra signer de nouveau si nécessaire.':remove?(session?'Cette action annule la session si elle ne comporte qu’une séance, ou retire uniquement ce créneau de la planification. Les informations et signatures d’origine sont conservées dans les archives.':command.kind==='meeting'?'La réunion est retirée du registre actif. La feuille et ses signatures sont conservées dans les archives.':'La liste d’émargement directe est vidée. L’activité et ses sessions liées restent enregistrées.'):'Toutes les présences actives de cette feuille reviennent en attente et les signatures existantes sont invalidées. Les archives conservent les informations d’origine.';
 modal(title,`<form id="ac-correction-form"><div class="note ${remove?'warn':'neutral'}"><strong>${esc(description)}</strong><p>${esc(explanation)}</p></div>${row?selectField('Nouveau statut','status',statuses,initial,true):''}<label class="field"><span>Motif de la correction *</span><textarea name="reason" maxlength="1000" required rows="3" placeholder="Ex. : erreur de saisie, doublon, signature à refaire…"></textarea></label><div class="form-actions"><button type="button" class="btn" data-ac-correction-back>Annuler</button><button type="submit" class="btn primary">${row?'Enregistrer la correction':remove?'Confirmer le retrait':'Confirmer la réinitialisation'}</button></div></form>`,'CORRECTION · ACADÉMIE CDL');
 const f=$('#ac-correction-form');$('[data-ac-correction-back]',f).onclick=returnTo;
 f.onsubmit=async ev=>{ev.preventDefault();const v=Object.fromEntries(new FormData(f));if(!v.reason.trim())return errorIn(f,'Renseignez le motif.','reason');const submit=$('[type=submit]',f);submit.disabled=true;if(!await acSave({...command,action:'attendance-correct',...v},'Correction enregistrée.')&&f.isConnected)submit.disabled=false;};
}
function acSessionCorrection(index,j,operation='row',initial='À renseigner',removed=false){
 const s=acSheets()[index];if(!s)return;
 const r=operation==='row'?(removed?s.removedRows:s.rows)[j]:null;
 if(operation==='row'&&!r)return;
 const reopen=()=>{const i=acSheets().findIndex(x=>x.sessionId===s.sessionId&&x.occurrenceId===s.occurrenceId);if(i>=0)acOpen(i);else{close();render();}};
 acCorrectionForm({kind:'session',operation,id:s.sessionId,occurrenceId:s.occurrenceId,...(r?{recordId:r.recordId}:{})},(r?r.name+' · ':'')+s.theme+' · '+fmt(s.date),reopen,initial);
}
function acCorrectionHistory(){
 const items=(acData().attendanceCorrections||[]).slice().reverse();
 if(!items.length)return '';
 const types={session:'Session de formation',plan:'Activité',meeting:'Réunion'},ops={row:'Participant corrigé',reset:'Feuille réinitialisée','remove-sheet':'Feuille retirée'};
 return `<section class="panel ac-card"><div class="panel-head"><h2>Historique des corrections d’émargement · ${items.length}</h2></div>${items.map(c=>{
  const prior=c.operation==='row'?[c.before]:c.kind==='session'?c.before.rows||[]:c.before.participants||c.before.attendanceParticipants||[];
  return `<details><summary>${esc(ops[c.operation]+' · '+types[c.kind]+' · '+c.context.theme)} · ${fmt(c.context.date)}</summary><p><strong>${esc(c.reason)}</strong><br>${esc(c.actorName)} · ${acTime(c.at)}${c.status?' · Nouveau statut : '+esc(c.status):''}</p>${prior.map(p=>`<div class="op-row"><div><strong>${esc(p.name||'')}</strong><small>${esc(p.attendance||(p.signature?'Signé':p.absent?'Absent':'En attente'))}</small></div></div>`).join('')}${(c.signatureIds||[]).map(id=>`<img class="ac-ink" src="/api/passport?signature=${encodeURIComponent(id)}" alt="Signature invalidée et archivée">`).join('')}</details>`;
 }).join('')}</section>`;
}
function acSheet(s,index,print=false){
 const signing=['Confirmée','Réalisée'].includes(s.status)&&s.date<=today();
 return `<div class="ac-card"><div class="eyebrow">ACADÉMIE CDL · FEUILLE D’ÉMARGEMENT</div><h2>${esc(s.theme)}</h2>
 <p><strong>${fmt(s.date)} · ${s.start} – ${s.end} · ${acModel().duration(s.minutes)}</strong><br>${s.external?'Formateur externe':'Formateur interne'} · ${esc(s.trainer)} ${esc(s.provider)}<br>Services et unités · ${esc(s.services.join(', ')||'À compléter')}</p>
 <p>${esc(s.status)} · ${s.signed} signature(s) · ${s.present} présent(s) · ${s.rows.length} inscrit(s)</p>
 ${!print&&!signing?'<p class="note warn">La signature est ouverte à partir du jour prévu, pour une session confirmée ou réalisée.</p>':''}
 <div class="table-wrap"><table><thead><tr><th>Nom et prénom</th><th>Service</th><th>Présence</th><th>Signature</th>${print?'':'<th>Actions</th>'}</tr></thead><tbody>${s.rows.map((r,j)=>`<tr><td>${esc(r.name)}<small>${esc(r.matricule|| (r.manualParticipantId?'Hors passeport':''))}</small></td><td>${esc(r.service||'À compléter')}</td><td>${esc(r.attendance)}</td><td>${r.signature?`<img class="ac-ink" src="/api/passport?signature=${encodeURIComponent(r.signature.id)}" alt="Signature"><small>${acTime(r.signature.at)}</small>`:!print&&signing&&!['Absent','Excusé'].includes(r.attendance)?acButton('Signer','sign',index+','+j,'primary small'):'—'}</td>${print?'':`<td><div class="actions">${acButton('Modifier','correct-row',index+','+j,'small')}${acButton('Retirer','remove-row',index+','+j,'small')}</div></td>`}</tr>`).join('')}</tbody></table></div>
 ${!print&&s.removedRows?.length?`<details class="note neutral"><summary>Participants retirés · ${s.removedRows.length}</summary>${s.removedRows.map((r,j)=>`<div class="op-row"><div>${esc(r.name)}<small>${esc(r.service)}</small></div>${acButton('Réintégrer','restore-row',index+','+j,'small')}</div>`).join('')}</details>`:''}
 ${print?'':`<div class="form-actions">${session(s.sessionId)?.occurrences.every(o=>o.date<=today())?acButton('Valider les présences de la session','validate-session',s.sessionId,'primary'):''}${acButton('Modifier la session','edit-session',index)}${acButton('Session et absences','session',index)}${acButton('Imprimer / PDF','print',index,'soft')}${acButton('Réinitialiser la feuille','reset-sheet',index)}${acButton('Retirer la feuille','remove-sheet',index,'danger')}${btn('Fermer','close')}</div>`}</div>`;
}
function acValidateSession(id){
 const s=session(id);if(!s||s.status==='Annulée'||s.occurrences.some(o=>o.date>today()))return;
 const rows=acSheets().filter(x=>x.sessionId===id).flatMap(x=>x.rows.filter(r=>r.attendance==='À renseigner').map(r=>({name:r.name,date:x.date,start:x.start,recordId:r.recordId,occurrenceId:x.occurrenceId})));
 modal('Valider la session et les présences',`<form id="ac-validate-session"><p>Confirmez les présences effectives. Décochez les personnes absentes pour chaque séance. Les statuts déjà renseignés sont conservés. Aucune signature ne sera créée.</p>${rows.length?'<div style="max-height:40vh;overflow:auto">'+rows.map((r,i)=>'<label class="check-option"><input type="checkbox" name="present" value="'+i+'" checked><span>'+esc(r.name)+' · '+fmt(r.date)+' · '+esc(r.start)+'</span></label>').join('')+'</div>':'<p>Toutes les présences sont déjà renseignées.</p>'}<label class="check-option"><input type="checkbox" name="confirmed" required><span>Je confirme que la session a été réalisée et que les présences sont exactes.</span></label>${actionsForm('Valider et comptabiliser')}</form>`,'VALIDATION ADMINISTRATIVE');
 const form=$('#ac-validate-session');form.onsubmit=async ev=>{ev.preventDefault();const fd=new FormData(form),present=new Set(fd.getAll('present').map(Number)),absent=rows.filter((r,i)=>!present.has(i)).map(({recordId,occurrenceId})=>({recordId,occurrenceId}));const submit=$('[type=submit]',form);submit.disabled=true;if(!await acSave({action:'session-validate',sessionId:id,confirmed:true,absent},'Session réalisée et présences validées. Reporting actualisé.')&&submit.isConnected)submit.disabled=false;};
}
function acOpen(i){modal('Émargement',acSheet(acSheets()[i],i),'SUIVI ADMINISTRATIF');}
function acSavedLocation(command){
 const action=command.action;
 if(action==='attendance-correct'){
  if(command.operation==='remove-sheet')return ['Administration → Archives → Corrections d’émargement','#academy/archive'];
  if(command.kind==='meeting')return ['Administration → Réunions et émargement',()=>openMeeting(command.id)];
  if(command.kind==='plan')return ['Formations → Mini-plan → Émargement',()=>opOpenPlanAttendance(command.id)];
  return ['Formations → Émargements',()=>{const i=acSheets().findIndex(x=>x.sessionId===command.id&&x.occurrenceId===command.occurrenceId);if(i>=0)acOpen(i);else{go('academy','register');render();}}];
 }
 if(action==='session-validate')return ['Formations → Calendrier → Session et présences',()=>openSession(command.sessionId)];
 if(action==='sign')return ['Formations → Émargements → Émargement',()=>{const i=acSheets().findIndex(x=>x.sessionId===command.sessionId&&x.occurrenceId===command.occurrenceId);if(i>=0)acOpen(i);else{go('academy','register');render();}}];
 if(action.startsWith('meeting-'))return ['Administration → Réunions et émargement',()=>openMeeting(command.meetingId||meetings().at(-1)?.id)];
 if(action.startsWith('plan-attendance-'))return ['Formations → Mini-plan → Émargement',()=>opOpenPlanAttendance(command.planId)];
 if(action==='grant')return ['Administration → Accès managers','#academy/access'];
 if(action==='draft')return ['Rapports → Rapport formation','#academy/week'];
 if(action==='send')return ['Administration → Archives → Rapports transmis à la Direction','#academy/archive'];
 return ['Formations → Émargements','#academy/register'];
}
async function acSave(command,label){
 const editing=command.action==='sign'&&$('#ac-notes')?.dataset.dirty?acRead():null;
 const ok=await save(()=>{},label,{academyCommand:command});
 if(ok){
  close();render();
  const form=$('#ac-notes');
  if(form&&editing&&form.dataset.start===editing.day){
   for(const [key,value] of Object.entries(editing.notes))form.elements[key].value=value;
   for(const box of $('[name=sections]',form))box.checked=editing.sections.includes(box.value);
   form.dataset.dirty='true';
  }
  const [where,target]=acSavedLocation(command);savedNotice(label,where,target);
 }
 return ok;
}
function acSign(i,j){
 const s=acSheets()[i],r=s.rows[j];
 modal('Signature du participant',`<div class="ac-card"><h2>${esc(r.name)}</h2><p>${esc(r.service)} · ${esc(r.matricule)}</p><p>Je confirme ma présence à la formation « ${esc(s.theme)} » du ${fmt(s.date)}, de ${s.start} à ${s.end}, animée par ${esc(s.trainer)}.</p>
 <canvas id="ac-pad" width="600" height="210" aria-label="Tracer sa signature"></canvas><small>Signez avec le doigt, un stylet ou la souris.</small>
 <div class="form-actions">${acButton('Retour','sheet',i)}<button class="btn" id="ac-erase">Effacer le tracé</button><button class="btn primary" id="ac-confirm" disabled>Valider ma signature</button></div></div>`,'ACADÉMIE CDL · ÉMARGEMENT');
 attachSignaturePad(async ink=>{
  if(!await acSave({action:'sign',recordId:r.recordId,occurrenceId:s.occurrenceId,sessionId:s.sessionId,ink},'Signature enregistrée'))return false;
  return true;
 });
}
function attachSignaturePad(submit){
 const pad=$('#ac-pad'),ctx=pad.getContext('2d'),ink=[],confirm=$('#ac-confirm');
 let pointer=null,total=0;
 ctx.lineWidth=4;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle='#132c50';
 function draw(ev){
  if(pointer!==ev.pointerId||total>=2400)return;
  const b=pad.getBoundingClientRect(),stroke=ink.at(-1),last=stroke.at(-1);
  const point=[Math.max(0,Math.min(600,Math.round((ev.clientX-b.left)*600/b.width))),Math.max(0,Math.min(210,Math.round((ev.clientY-b.top)*210/b.height)))];
  if(last&&Math.hypot(point[0]-last[0],point[1]-last[1])<2)return;
  if(last){ctx.beginPath();ctx.moveTo(...last);ctx.lineTo(...point);ctx.stroke();}
  stroke.push(point);confirm.disabled=++total<4;
 }
 pad.onpointerdown=ev=>{if(pointer!==null||ink.length>=96||total>=2400)return;pointer=ev.pointerId;pad.setPointerCapture(pointer);ink.push([]);draw(ev);};
 pad.onpointermove=draw;pad.onlostpointercapture=pad.onpointerup=pad.onpointercancel=ev=>{if(pointer===ev.pointerId)pointer=null;};
 $('#ac-erase').onclick=()=>{ink.length=total=0;pointer=null;ctx.clearRect(0,0,600,210);confirm.disabled=true;};
 confirm.onclick=async()=>{
  confirm.disabled=true;
  if(!await submit(ink))confirm.disabled=false;
 };
}
function acSectionChoices(list,selected){
 return '<div class="form-grid">'+list.map(([key,label])=>'<label class="check-option"><input type="checkbox" name="sections" value="'+esc(key)+'" '+(selected.includes(key)?'checked':'')+'><span>'+esc(label)+'</span></label>').join('')+'</div>';
}
function acReport(){
 const M=acModel(),w=M.trainingSummary(state,courses(),acDay||today()),data=acData();
 const sent=data.sent?.filter(x=>x.start===w.start).at(-1),draft=data.drafts?.find(x=>x.start===w.start),notes=(draft||sent)?.notes||{},sections=(draft||sent)?.sections||['counts','modules','services','duration','performance','actions'];
 return `<div class="ac-period">${acButton('←','previous')}<label>Semaine du <input class="control" type="date" id="ac-day" value="${w.start}"> au ${fmt(w.end)}</label>${acButton('→','next')}${acButton('Cette semaine','now')}${draft?pill('Brouillon du '+acTime(draft.at),'amber'):sent?pill('Transmis le '+acTime(sent.at),'green'):''}</div>
 <div class="stats">${stat('Personnes formées',w.people,'Effectif distinct, tous participants','users')}${stat('Modules dispensés',w.modules.length,w.sessions+' session(s) réalisée(s)','calendar')}${stat('Durée dispensée',M.duration(w.minutes),M.duration(w.personMinutes)+' heures-participants','clock')}${stat('Réussite J0',w.evaluated?Math.round(w.passed/w.evaluated*100)+' %':'—',w.passed+' / '+w.evaluated+' évaluations satisfaisantes','clipboard')}</div>
 ${sent&&M.currentTrainingReport(state,sent,courses()).changed?'<div class="note warn">Le rapport contient les données actualisées depuis la transmission initiale. Vous pouvez le rééditer sans modifier l’archive originale.</div>':''}
 ${w.pending?'<p class="note neutral">'+w.pending+' présence(s) à renseigner ne sont pas encore comptées. Les signatures ne sont pas nécessaires au reporting. '+acButton('Voir les présences','register')+'</p>':''}
 <section class="panel ac-card"><h2>Composer le rapport Direction</h2><form id="ac-notes" data-start="${w.start}">${acSectionChoices(M.REPORT_SECTIONS,sections)}
 ${[['issues','Difficultés et insuffisances constatées'],['actions','Actions correctives engagées'],['needs','Besoins de formation à venir']].map(([key,label])=>`<label class="field"><span>${label} (facultatif)</span><textarea rows="2" name="${key}" maxlength="900">${esc(notes[key]||'')}</textarea></label>`).join('')}
 <p class="muted">La Direction reçoit uniquement les rubriques sélectionnées, sans émargement ni identité de participant.</p><h3>Aperçu</h3><div id="ac-report-preview" class="ac-summary">${esc(M.reportText(w,notes,sections))}</div>
 <div class="form-actions">${acButton('Enregistrer le brouillon','draft')}${acButton('Imprimer / PDF','report-print')}<button class="btn primary" ${w.start>today()?'disabled':''}>Vérifier avant transmission</button></div></form></section>`;
}
function acDeletedSessions(){
 const entries=(acData().deletedSessions||[]).slice().reverse();
 return entries.length?'<section class="panel ac-card"><h2>Sessions supprimées</h2><p>Retirées du planning, des passeports et du reporting actif. Historique réservé à l’Académie.</p>'+entries.map(x=>'<details><summary><strong>'+esc(x.courseTitle)+'</strong> · '+fmt(x.session.occurrences[0].date)+' · '+esc(x.actorName)+' · '+acTime(x.at)+'</summary><p><strong>Motif :</strong> '+esc(x.reason)+'</p><p>'+x.recordIds.length+' inscription(s) · '+(x.session.manualParticipants||[]).length+' hors passeport · '+x.signatureIds.length+' signature(s) archivée(s).</p><p class="tiny muted">'+x.session.occurrences.map(o=>fmt(o.date)+' · '+esc(o.start)+'–'+esc(o.end)).join(' · ')+'</p></details>').join('')+'</section>':'';
}
function acArchive(){
 const older=(acData().signatures||[]).filter(s=>s.archivedAt);
 const history=older.length?`<section class="panel ac-card"><h2>Émargements antérieurs à une correction</h2><p>Ces signatures restent attachées aux informations d’origine et sont exclues de la feuille en cours.</p>${older.slice().reverse().map(s=>`<details><summary>${fmt(s.date)} · ${esc(s.theme)} · ${esc(s.name)}</summary><p>${esc(s.service)} · ${esc(s.trainer)} · ${s.start} – ${s.end} · ${acModel().duration(s.minutes)}</p><img class="ac-ink" src="/api/passport?signature=${encodeURIComponent(s.id)}" alt="Signature archivée"><small>Signé le ${acTime(s.at)} · archivé le ${acTime(s.archivedAt)}</small></details>`).join('')}</section>`:'';
 return `<section class="panel ac-card"><h2>Historique des transmissions à la Direction</h2>${(acData().sent||[]).map((v,i)=>{const current=acModel().currentTrainingReport(state,v,courses());return `<details><summary>Semaine du ${fmt(v.start)} · transmis le ${acTime(v.at)}${current.changed?' · Rapport actualisé':''}</summary>${current.changed?'<p class="note warn">Version actualisée depuis les registres, sans modification de la transmission initiale.</p>':''}<div class="ac-summary">${esc(current.body)}</div>${acButton('Imprimer / PDF actualisé','archive',i)}<details><summary>Version initialement transmise</summary><div class="ac-summary">${esc(v.body)}</div></details></details>`;}).reverse().join('')||'<p>Aucun rapport transmis.</p>'}</section>`+acDeletedSessions()+history+acCorrectionHistory();
}
function acRead(){
 const form=$('#ac-notes'),day=form.dataset.start,fd=new FormData(form),notes=Object.fromEntries(['issues','actions','needs'].map(k=>[k,fd.get(k)||''])),sections=fd.getAll('sections');
 return {day,notes,sections,body:acModel().reportText(acModel().trainingSummary(state,courses(),day),notes,sections)};
}
function acPrint(body){printHTML(`<article class="print-passport"><h1>Rapport hebdomadaire</h1><div class="ac-summary">${esc(body)}</div></article>`,'Rapport hebdomadaire · Académie CDL');}
function acExcel(){
 const rows=[];
 for(const s of acSheets()){
  if(acFilter&&(s.attendanceComplete||s.status!=='Réalisée'))continue;
  for(const r of s.rows.length?s.rows:[{}]){
   if(acPerson&&acPerson!==r.employeeId)continue;
   rows.push({Session:s.sessionId,Date:s.date,Début:s.start,Fin:s.end,'Durée (minutes)':s.minutes,Thématique:s.theme,Formateur:s.trainer,Type:s.external?'Externe':'Interne',Statut:s.status,Matricule:r.matricule,'Nom et prénom':r.name,Service:r.service,Présence:r.attendance,'Signature recueillie le':r.signature?acTime(r.signature.at):''});
  }
 }
 const wb=XLSX.utils.book_new();
 XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),'Registre');
 XLSX.writeFile(wb,'Registre_Academie_CDL_'+today()+'.xlsx');
}
document.addEventListener('submit',async ev=>{
 if(!authUser?.academy)return;
 const f=ev.target;
 if(f.id==='ac-notes'){
  ev.preventDefault();
  const {body,day,notes,sections}=acRead();if(!sections.length)return toast('Sélectionnez au moins une rubrique.');
  modal('Vérifier le rapport',`<div class="ac-summary">${esc(body)}</div><div class="form-actions"><button class="btn" data-action="close">Revenir au brouillon</button><button id="ac-send" class="btn primary">Transmettre à la Direction</button></div>`,'MESSAGERIE INTERNE');
  $('#ac-send').onclick=()=>acSave({action:'send',day,notes,sections},'Rapport transmis à la Direction');
 }else if(f.classList.contains('ac-grant')){
  ev.preventDefault();
  const service=f.dataset.service,emails=f.elements.emails.value.split(',').map(v=>v.trim()).filter(Boolean);
  const info=emails.length?'Remplacer les rattachements actuels et autoriser la consultation de tout le service '+service+' pour les managers suivants ?\n'+emails.join(', '):'Désactiver l’accès de tous les managers au service '+service+' ?';
  if(window.confirm(info))await acSave({action:'grant',service,emails},'Accès du service enregistrés');
 }
});
function acMove(day){
 if($('#ac-notes')?.dataset.dirty&&!window.confirm('Changer de semaine sans enregistrer les modifications ?')){ $('#ac-day').value=$('#ac-notes').dataset.start;return; }
 acDay=day;render();
}
document.addEventListener('change',ev=>{if(authUser?.academy&&ev.target.id==='ac-day'&&ev.target.value)acMove(ev.target.value);});
for(const event of ['input','change'])document.addEventListener(event,ev=>{if(ev.target.closest('#ac-notes')){const preview=$('#ac-report-preview');if(preview)preview.textContent=acRead().body;$('#ac-notes').dataset.dirty='true';}});
document.addEventListener('click',async ev=>{
 const t=ev.target.closest('[data-ac]');
 if(!t||!authUser?.academy)return;
 const {ac,key}=t.dataset;
 switch(ac){
  case 'all':acPerson='';render();break;
  case 'person':acPerson=key;acFilter='';location.hash='academy/register';break;
  case 'filter':acFilter=!acFilter;render();break;
  case 'excel':acExcel();break;
  case 'sheet':acOpen(+key);break;
  case 'register':go('academy','register');render();break;
  case 'validate-session':acValidateSession(key);break;
  case 'session':openSession(acSheets()[key].sessionId);break;
  case 'edit-session':sessionForm(acSheets()[key].sessionId);break;
  case 'correct-row':case 'remove-row':case 'restore-row':{const [i,j]=key.split(',').map(Number);acSessionCorrection(i,j,'row',ac==='remove-row'?'Retiré':'À renseigner',ac==='restore-row');break;}
  case 'reset-sheet':case 'remove-sheet':acSessionCorrection(+key,null,ac==='reset-sheet'?'reset':'remove-sheet');break;
  case 'sign':acSign(...key.split(',').map(Number));break;
  case 'print':{
   const s=acSheets()[key];
   const area=$('#print-area');area.innerHTML=acSheet(s,key,true);
   try{await Promise.all($$('img',area).map(img=>img.decode()));}catch{toast('Une signature ne se charge pas. Rechargez les dossiers avant impression.');return;}
   close();window.print();area.innerHTML='';acOpen(+key);break;
  }
  case 'report-print':acPrint(acRead().body);break;
  case 'archive':acPrint(acModel().currentTrainingReport(state,acData().sent[key],courses()).body);break;
  case 'draft':{const {day,notes,sections}=acRead();await acSave({action:'draft',day,notes,sections},'Brouillon enregistré');break;}
  case 'previous':case 'next':case 'now':acMove(ac==='now'?today():addDays($('#ac-notes').dataset.start,ac==='next'?7:-7));break;
 }
});
