'use strict';
const ROLE_LABELS={admin:'Administration',manager:'Manager',dch:'DCH',direction:'Direction',academie:'Académie',collaborateur:'Salarié'};
let dashboardRole='';
let inboxTab='received';
let pendingMessageId='';
const realRole=()=>authUser?.role||'admin';
const canPlanGlobal=()=>!authUser||!!authUser.academy||realRole()==='dch';
const canSeeNotifications=()=>!authUser||!!authUser.academy||realRole()==='dch';
const canEditOrganization=()=>!authUser||!!authUser.academy;
const readOnly=()=>['direction','manager','collaborateur'].includes(realRole());
const unreadNotifications=()=> (state.notifications||[]).filter(n=>!n.readBy.includes(authUser?.id||'demo')).length;
const unreadMessages=()=> (state.messages||[]).filter(m=>m.senderId!==(authUser?.id||'demo')&&!m.readBy.includes(authUser?.id||'demo')).length;
function allowedNav(){return NAV.filter(([view])=>view==='planning'?canPlanGlobal()||realRole()==='direction':view==='notifications'?canSeeNotifications():['academy','users','observations','anomalies','experience','formations','reporting'].includes(view)?!!authUser?.academy:view==='services'?realRole()==='manager':view==='imports'?canPlanGlobal():view==='pms'&&realRole()==='academie'?false:realRole()==='direction'?['dashboard','catalogue','pms','messages','notifications'].includes(view):!['settings'].includes(view)||['admin','dch','academie'].includes(realRole()));}
function refreshAlerts(){
 const badge=$('#notification-count');if(badge){badge.textContent=unreadNotifications();badge.hidden=!unreadNotifications();}
 const inbox=$('#message-count');if(inbox){inbox.textContent=unreadMessages();inbox.hidden=!unreadMessages();}
}
function homeMenu(role){
 const normal=[['employees','Passeports','users','Compétences & parcours'],['catalogue','Catalogue','book','Choisir une formation'],['planning','Calendrier','calendar','Sessions & échéances'],['evaluations','Évaluations','clipboard','Acquis & impact'],['certificates','Attestations','award','Documents préremplis'],['messages','Messages','message','Échanger en interne']];
 const direction=[['dashboard/effectifs','Effectifs','users','Couverture des parcours'],['catalogue','Catalogue','book','27 modules de référence'],['planning','Calendrier','calendar','Prochaines séances'],['dashboard/impact','Impact','target','Transfert sur le terrain'],['dashboard/services','Services','dashboard','Indicateurs comparés'],['messages','Messages','message','Échanger en interne']];
 const nodes=role==='direction'?direction:normal.filter(([path])=>path!=='planning'||canPlanGlobal());
 return `<section class="hub-panel" aria-labelledby="home-menu-title"><div class="hub-caption"><div><h2 id="home-menu-title">Menu principal</h2><p class="hub-hint">Accès direct à vos rubriques</p></div><span class="pill red">${esc(ROLE_LABELS[role]||'Académie')}</span></div><nav class="home-menu" aria-label="Rubriques du passeport"><div class="home-menu-center" aria-hidden="true"><img src="assets/mark.svg" alt=""><strong>Passeport</strong><span>de formation</span></div>${nodes.map(([path,label,i,desc],n)=>`<a href="#${path}" class="home-menu-card node-${n}" aria-label="${esc(label+' : '+desc)}"><span class="home-menu-icon" aria-hidden="true">${icon(i)}</span><span class="home-menu-copy"><strong>${label}</strong><small>${desc}</small></span>${path==='messages'&&unreadMessages()?`<b class="home-menu-badge" aria-label="${unreadMessages()} messages non lus">${unreadMessages()}</b>`:''}</a>`).join('')}</nav></section>`;
}
function dashboardView(){
 const role=realRole()==='admin'?(authUser?.academy||!authUser?dashboardRole||'academie':'admin'):realRole();
 const m=state.analytics||WalyahExperience.summarizeDocument(state,today(),courses());
 const pct=(a,b)=>b?Math.round(a/b*100)+' %':'—';
 const definitions={
  manager:{title:'Tableau de bord manager',sub:'',action:realRole()==='manager'?'<a class="btn primary" href="#services">Mes services</a>':'',stats:[['Salariés de mon équipe',m.employees,'Passeports dans votre périmètre','users'],['Formations suivies',m.completed,'Présence complète confirmée','book'],['Observations en retard',m.late,'Échéance J+30 dépassée','clock'],['Transfert observé',pct(m.transferred,m.observed),m.observed+' dossiers observés','target']],tasks:[[m.late,'Observations terrain en retard','Consulter les avis et les échéances de votre équipe.','evaluations'],[m.expected-m.late-m.onTime,'Suivis terrain à vérifier','Consulter les échéances et les avis déjà saisis.','evaluations']]},
  dch:{title:'Tableau de bord DCH',sub:'',action:btn(icon('download')+' Importer des salariés','employee-import','primary'),stats:[['Passeports salariés',m.employees,m.unassigned+' affectations manager à compléter','users'],['Demandes à valider',m.pending,'Propositions des différents intervenants','book'],['Formations à planifier',m.toPlan,'Besoins validés sans session active','calendar'],['Bilans DCH attendus',m.dchPending,'Après l’observation du manager','clipboard']],tasks:[[m.pending,'Demandes de formation','Examiner les besoins proposés et décider de leur suite.','dashboard/demandes'],[m.pendingBaseline,'Bilans d’entrée à compléter','Vérifier les compétences après l’import des salariés.','employees'],[m.dchPending,'Bilans DCH à renseigner','Décider des actions et des besoins complémentaires.','evaluations']]},
  academie:{title:'Tableau de bord Académie',sub:'',action:btn(icon('plus')+' Planifier une session','session-new','primary'),stats:[['Sessions à venir',m.upcoming,'Séances liées aux passeports','calendar'],['Formations à planifier',m.toPlan,'Demandes validées sans session','book'],['Évaluations J0 attendues',m.j0Pending,'Présence complète confirmée','clipboard'],['Validation des acquis',pct(m.j0Passed,m.j0),m.j0+' évaluations J0 exploitables','check']],tasks:[[m.toPlan,'Formations à planifier','Regrouper les besoins et établir les dates des séances.','planning'],[m.j0Pending,'Évaluations à l’issue des sessions','Renseigner l’épreuve, les acquis et les recommandations.','evaluations'],[m.reinforcement,'Renforcements identifiés','Préparer la suite des parcours avec la DCH.','employees']]},
  admin:{title:'Tableau de bord administration',sub:'',action:'',stats:[['Passeports salariés',m.employees,'Registre RH','users'],['Parcours attribués',m.records,'Dans votre périmètre','book'],['Observations en retard',m.late,'Dans votre périmètre','clock'],['Bilans attendus',m.dchPending,'Dans votre périmètre','clipboard']],tasks:[[m.late,'Observations à suivre','Consulter les échéances de votre périmètre.','evaluations'],[m.dchPending,'Bilans à renseigner','Consulter les dossiers attribués.','evaluations']]},
  direction:{title:'Tableau de bord direction',sub:'',action:'',stats:[['Personnes formées',m.trainedPeople,'Effectif distinct, tous participants','users'],['Modules dispensés',m.trainedModules,m.trainedSessions+' sessions réalisées','book'],['Heures de formation',hfmt(m.trainedHours)+' h','Heures-participants','clock'],['Réussite J0',pct(m.trainedPassed,m.trainedEvaluated),m.trainedPassed+' / '+m.trainedEvaluated+' évaluations satisfaisantes','target']],tasks:[[m.toPlan,'Besoins à programmer','Demandes validées encore sans session active.','dashboard/services'],[m.late,'Observations terrain en retard','Suivis attendus après J+45.','dashboard/impact'],[m.reinforcement,'Parcours à renforcer','Besoins complémentaires identifiés par la DCH.','dashboard/impact']]},
  collaborateur:{title:'Mon tableau de bord',sub:'',action:'',stats:[['Formations au plan',m.records,'Parcours proposés ou validés','book'],['Formations suivies',m.completed,'Présence complète confirmée','check'],['Sessions à venir',m.upcoming,'Votre calendrier de formation','calendar'],['Transferts observés',m.transferred,'Compétences mises en pratique','target']],tasks:[[m.pending,'Propositions en attente','Les formations proposées pour votre parcours.','employees'],[m.upcoming,'Prochaines formations','Consulter les dates et les horaires de vos séances.','planning']]}
 };
 const d=definitions[role]||definitions.dch;
 if(role==='manager'){
  const year=today().slice(0,4),reviews=(state.pmsReviews||[]).filter(r=>r.performanceCycle&&r.periodEnd.slice(0,4)===year),covered=new Set(reviews.map(r=>r.employeeId));
  d.tasks.push([state.employees.filter(e=>!covered.has(e.id)).length,'Évaluations PMS à préparer','Créer les fiches de notation de votre équipe.','pms'],[reviews.filter(r=>r.status==='Brouillon').length,'Brouillons PMS à compléter','Terminer les évaluations individuelles et les soumettre à la DCH.','pms']);
 }

 if(role==='academie'&&!canPlanGlobal()){
  d.title='Tableau de bord formateur';d.action='';
  d.stats=[['Parcours attribués',m.records,'Vos formations et dossiers attribués','book'],['Évaluations J0 attendues',m.j0Pending,'Présence complète confirmée','clipboard'],['Validation des acquis',pct(m.j0Passed,m.j0),m.j0+' évaluations exploitables','check']];
  d.tasks=[[m.j0Pending,'Évaluations à l’issue des sessions','Évaluer les participants de vos formations attribuées.','evaluations']];
 }

 const selector=realRole()==='admin'&&canPlanGlobal()?`<label class="dashboard-switch"><span>${demoMode?'Aperçu local':'Vue administrateur · périmètre global'}</span><select id="dashboard-role" aria-label="Tableau de bord à afficher">${options(['dch','manager','direction','academie'].map(r=>[r,ROLE_LABELS[r]]),role)}</select></label>`:`<span class="scope-chip">${icon('shield')} Espace ${esc(ROLE_LABELS[role])}${role==='manager'?' · mon équipe':role==='direction'?' · synthèse en consultation':''}</span>`;
 return `<div class="home-toolbar"><h1>Formation</h1>${authUser?.academy?'<a class="btn soft" href="#dashboard">← Pilotage général</a>':''}${realRole()!=='academie'?'<a class="btn soft" href="#pms">'+icon('target')+' PMS · Pilotage de la performance</a>':''}<div class="home-scope">${selector}</div><div class="actions">${authUser?.academy?'<a class="btn primary" href="#academy/week">Pilotage et reporting</a>':d.action}</div></div><div class="hub-overview">${homeMenu(role)}<section class="priority-panel"><div class="panel-head"><div><h2>${role==='direction'?'Points d’attention':'Actions à traiter'}</h2></div>${icon('target')}</div><div class="priority-items">${d.tasks.map(([count,title,desc,path])=>`<a class="priority-item" href="#${path}"><span class="priority-number ${count?'has-count':''}">${count}</span><span><strong>${title}</strong><small>${desc}</small></span>${icon('chevron')}</a>`).join('')}</div><div class="priority-help">${icon('shield')} ${role==='direction'?'Les indicateurs de cette vue sont agrégés. Les messages restent limités à leurs destinataires.':role==='manager'?'Vos dossiers sont limités aux salariés qui vous sont rattachés par leur email manager.':'Les décisions et les évaluations restent rattachées aux passeports individuels.'}</div></section></div><div class="stats" id="effectifs">${d.stats.map(x=>stat(...x)).join('')}</div><div class="grid2 dashboard-bottom">${canPlanGlobal()||realRole()==='direction'?`<section class="panel" id="calendrier"><div class="panel-head"><div><h2>Prochaines séances</h2></div><a href="#planning" class="text-link">Voir le calendrier →</a></div>${m.upcomingSessions.length?m.upcomingSessions.map(s=>`<div class="event-line"><div class="event-date"><strong>${Number(s.date.slice(8))}</strong>${shortDate(s.date).replace(/^\d+\s*/,'')}</div><div><h3>${esc(course(s.courseId)?.title||s.courseId)}</h3><p>${s.courseId} · ${s.start}–${s.end}</p></div>${pill(s.participants+' inscrits','red')}</div>`).join(''):empty('Aucune séance à venir','Les prochaines séances planifiées apparaîtront ici.')}</section>`:''}<section class="panel pad" id="impact"><h2>Indicateurs de formation</h2>${metricBar('Validation des acquis à J0',m.j0Passed,m.j0)}${metricBar('Suivis managers dans le délai',m.onTime,m.expected)}${metricBar('Transfert de niveau 3 ou 4',m.transferred,m.observed)}<p class="metric-caption">Les dossiers non observés sont exclus du transfert. ${m.compared} comparaisons avant / après disponibles, dont ${m.improved} en progression.</p></section></div>${serviceDashboard(m)}${requestsDashboard()}${!state.employees.length&&realRole()!=='direction'&&['admin','dch','academie'].includes(realRole())?`<section class="onboarding-card"><div>${icon('users')}<h2>Importer les salariés</h2><p>Téléchargez le modèle Excel, importez votre liste puis complétez les compétences à l’embauche.</p></div><div class="actions">${btn('Modèle Excel','employee-template')}${btn('Importer ma liste','employee-import','primary')}</div></section>`:''}`;
}
function metricBar(label,a,b){const value=b?Math.round(a/b*100):0;return `<div class="metric-bar"><div><span>${label}</span><strong>${b?value+' %':'—'}</strong></div><div class="progress"><i style="width:${value}%"></i></div><small>${a} / ${b} dossiers</small></div>`;}
function serviceDashboard(m){return `<section class="panel" id="services"><div class="panel-head"><div><div class="eyebrow">VUE PAR SERVICE</div><h2>Indicateurs par service</h2></div><span class="count-label">${m.services.length} services</span></div>${m.services.length?`<div class="table-wrap"><table><thead><tr><th>Service</th><th>Salariés</th><th>Avec un plan</th><th>Formations suivies</th><th>Transfert observé</th></tr></thead><tbody>${m.services.map(s=>`<tr><td>${realRole()!=='direction'?`<a class="service-dashboard-link" href="${esc(employeeServiceHref(s.service,s.unassigned))}" aria-label="Voir les collaborateurs du service ${esc(s.service)}"><strong>${esc(s.service)}</strong><span>Voir les collaborateurs</span></a>`:`<strong>${esc(s.service)}</strong>`}</td><td>${s.employees}</td><td>${s.withPlan} / ${s.employees}</td><td>${s.completed}</td><td>${s.observed?Math.round(s.transferred/s.observed*100)+' %':'—'}<span class="cell-sub">${s.observed} dossiers observés</span></td></tr>`).join('')}</tbody></table></div>`:empty('Aucune donnée par service','Les indicateurs sont calculés à partir des passeports enregistrés.')}</section>`;}
function employeeTemplate(){const wb=XLSX.utils.book_new(),cols=WalyahExperience.HR_EMPLOYEE_FIELDS.map(f=>f.label),sheet=XLSX.utils.aoa_to_sheet([cols]);sheet['!cols']=cols.map(label=>({wch:Math.max(18,label.length+4)}));XLSX.utils.book_append_sheet(wb,sheet,'Salariés');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Norme RH CDL'],['Un matricule unique par salarié. Il fait foi lors des mises à jour.'],['Dates : JJ/MM/AAAA ou AAAA-MM-JJ. Date de fin vide pour un CDI.'],['Département/Service RH : département officiel. L’unité opérationnelle existante est conservée.'],['Les anomalies sont conservées dans À examiner. Aucun salarié absent du fichier n’est supprimé.']]),'Aide');XLSX.writeFile(wb,'Modele_import_salaries_CDL_Norme_RH.xlsx');}

function importEmployees(){
 if(!['admin','dch','academie'].includes(realRole()))return;
 let wb=null,rows=[],headers=[],mapping={},report=null,source=null,fileName='',sheetInfo=null,firstRow=2,date1904=false,step=1,rh=false;
 const steps=()=>`<ol class="import-steps" aria-label="Étapes de l’import">${['Choisir le fichier','Associer les colonnes','Vérifier et importer'].map((s,i)=>`<li class="${step===i+1?'active':step>i+1?'done':''}" ${step===i+1?'aria-current="step"':''}><span>${step>i+1?'✓':i+1}</span>${s}</li>`).join('')}</ol>`;
 function fileScreen(){step=1;modal('Importer les salariés',steps()+`<p class="help-content">Importez votre liste actualisée : les nouveaux salariés auront un passeport et les matricules déjà connus seront mis à jour sans perdre leur historique.</p><div class="import-template"><div>${icon('file')}<strong>Un fichier prêt à remplir</strong><p>10 colonnes RH officielles et une feuille d’aide pour préparer votre liste.</p></div>${btn(icon('download')+' Modèle Excel','employee-template')}</div><form id="import-file-form"><label class="import-drop field"><span>Sélectionnez votre fichier Excel ou CSV</span><input type="file" id="import-file" accept=".xlsx,.xls,.csv" required><small>XLSX, XLS ou CSV · 10 Mo · 2 000 lignes maximum</small></label><div id="sheet-choice"></div>${actionsForm('Continuer')}</form>`,'SYNCHRONISER LES SALARIÉS · IMPORT GUIDÉ');
  const f=$('#import-file-form');$('#import-file').onchange=async ev=>{try{const file=ev.target.files[0];if(!file)return;wb=null;if(file.size>10*1024*1024)throw Error('Le fichier dépasse 10 Mo.');fileName=file.name;wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false,sheetRows:2003,dateNF:'yyyy-mm-dd'});if(!wb.SheetNames.length)throw Error('Le classeur ne contient aucune feuille.');$('#sheet-choice').innerHTML=`<div class="spacer"></div>${selectField('Feuille à importer','sheet',wb.SheetNames,wb.SheetNames[0],true)}`;}catch(e){wb=null;errorIn(f,e.message);}};
  f.onsubmit=ev=>{ev.preventDefault();try{if(!wb)throw Error('Sélectionnez un fichier valide et attendez sa lecture.');const sheet=wb.Sheets[$('[name=sheet]',f).value],range=XLSX.utils.decode_range(sheet['!fullref']||sheet['!ref']||'A1');if(range.e.r-range.s.r>2000||range.e.c-range.s.c>99)throw Error('La feuille dépasse 2 000 lignes ou 100 colonnes. Réduisez-la avant l’import.');const data=XLSX.utils.sheet_to_json(sheet,{header:1,raw:true,defval:'',blankrows:true});const hi=WalyahExperience.employeeHeaderIndex(data);if(hi<0)throw Error('Cette feuille est vide.');headers=data[hi].map((v,i)=>String(v||'Colonne '+(i+1)));rows=data.slice(hi+1);firstRow=range.s.r+hi+2;sheetInfo={sheet,startCol:range.s.c};date1904=!!wb.Workbook?.WBProps?.date1904;rh=WalyahExperience.isOfficialHRHeader(headers);mapping=WalyahExperience.suggestMapping(headers,{rh});mapScreen();}catch(e){errorIn(f,e.message);}};
 }
 function mapScreen(){step=2;const fields=rh?WalyahExperience.HR_EMPLOYEE_FIELDS:WalyahExperience.employeeFields;modal('Associer les colonnes',steps()+`<div class="note neutral"><strong>${rh?'Norme RH officielle · le matricule fait foi':'Import partiel · contrôles d’identité conservateurs'}</strong><p>${rh?'Le matricule unique permet de rectifier le nom et le prénom. Le département RH est actualisé et l’unité opérationnelle existante est conservée. Seules les dix colonnes RH sont importées.':'Les anciens fichiers non conformes restent utilisables, mais les écarts de nom/prénom sont soumis à examen.'}</p><label><input type="checkbox" id="official-rh-mode" ${rh?'checked':''}> Utiliser la norme RH officielle (10 colonnes)</label></div><form id="import-map-form"><div class="mapping-list">${fields.map(f=>`<div class="mapping-row"><span>${esc(f.label)}${rh||f.key==='matricule'?' *':''}</span>${selectField('Colonne du fichier pour '+f.label,f.key,headers.map((h,i)=>[String(i),String(i+1)+' · '+h]),mapping[f.key],rh||f.key==='matricule','Ne pas importer')}</div>`).join('')}</div><div class="form-actions"><button class="btn" type="button" id="import-back-file">Changer de fichier</button><button class="btn primary" type="submit">Vérifier les lignes ${icon('arrow')}</button></div></form>`,'SYNCHRONISER LES SALARIÉS · IMPORT GUIDÉ');$('#official-rh-mode').onchange=ev=>{rh=ev.target.checked;mapping=WalyahExperience.suggestMapping(headers,{rh});mapScreen();};$('#import-back-file').onclick=fileScreen;$('#import-map-form').onsubmit=ev=>{ev.preventDefault();mapping=Object.fromEntries(new FormData(ev.currentTarget));try{const input=rows.map((row,i)=>{
 const copy=[...row],col=Number(mapping.matricule);
 if(mapping.matricule!==''&&typeof copy[col]==='number'){
  const cell=sheetInfo.sheet[XLSX.utils.encode_cell({r:firstRow-1+i,c:sheetInfo.startCol+col})];
  if(cell?.w&&/^\d+$/.test(cell.w))copy[col]=cell.w;
 }
 return copy;
});source=WalyahExperience.employeeSource(input,mapping,{firstRow,date1904,identityMode:rh?'matricule-rh':undefined});report=WalyahExperience.analyzeEmployeeSync(source,state.employees);reviewScreen();}catch(e){errorIn(ev.currentTarget,e.message);}};}
 function reviewScreen(){step=3;
 const statuses={create:'Nouveau passeport',update:'Dossier à actualiser',unchanged:'Inchangé',review:'À examiner'};
 modal('Vérifier la mise à jour',steps()+`<div class="import-counts">${stat('Nouveaux',report.creates,'Création automatique','users')}${stat('À actualiser',report.updates,'Dossiers conservés','clipboard')}${stat('Inchangés',report.unchanged,'Sans doublon','check')}${stat('À examiner',report.review,'Identités ou données à vérifier','shield')}</div>
 <p class="help-content">Les lignes fiables seront intégrées immédiatement. ${rh?'Le matricule fait foi. Une date de fin vide pour un CDI efface une ancienne date de fin ; une date de fin de CDD manquante est signalée.':'Les cellules vides ne suppriment aucune donnée existante.'} Les formations, signatures, compétences, photos et évaluations restent attachées aux passeports. Les anomalies seront enregistrées dans « À examiner ». Aucun compte de connexion n’est créé.</p>
 <div class="import-preview table-wrap"><table><thead><tr><th>Ligne</th><th>Salarié / matricule</th><th>Département / poste</th><th>Contrôle</th></tr></thead><tbody>${report.entries.slice(0,200).map(e=>`<tr><td>${e.row}</td><td><strong>${esc(e.employee.prenom+' '+e.employee.nom)}</strong><span class="cell-sub">${esc(e.employee.matricule)}</span></td><td>${esc(e.employee.department||e.employee.service||"")}<span class="cell-sub">${esc(e.employee.poste)}</span></td><td>${pill(statuses[e.status],e.status==='review'?'amber':e.status==='create'||e.status==='update'?'green':'')}<span class="cell-sub">${esc([...e.errors.map(x=>x.message),...e.warnings].join(' · '))}</span>${e.status==='update'?`<small>${esc(Object.keys(e.patch).map(k=>WalyahExperience.employeeFields.find(f=>f.key===k)?.label||k).join(', '))}</small>`:''}</td></tr>`).join('')}</tbody></table></div>
 <form id="import-confirm-form"><div class="form-actions"><button type="button" class="btn" id="import-back-map">Colonnes</button><button type="button" class="btn" id="import-report">Rapport Excel</button><button type="submit" class="btn primary" ${!report.entries.length?'disabled':''}>Synchroniser les salariés</button></div></form>`,'MISE À JOUR DES PASSEPORTS');
 $('#import-back-map').onclick=mapScreen;
 $('#import-report').onclick=()=>{const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(report.entries.map(e=>({ligne:e.row,...e.employee,statut:statuses[e.status],champs_actualisés:Object.keys(e.patch).join(', '),anomalies:e.errors.map(x=>x.message).join(' · '),avertissements:e.warnings.join(' · ')}))),'Contrôles');XLSX.writeFile(wb,'Synchronisation_salaries_'+today()+'.xlsx');};
 $('#import-confirm-form').onsubmit=async ev=>{
  ev.preventDefault();const submit=$('button[type=submit]',ev.currentTarget);submit.disabled=true;
  if(await save(()=>{},'Synchronisation du fichier salariés',{importReview:{action:'sync-employees',name:fileName.slice(0,180)||'Salariés',source}})){
   close();filters.employees='';filters.service='';filters.unassignedService=false;
   if(report.review){importReviewTab='À examiner';go('imports');}else go('employees');
   render();savedNotice(report.creates+' créé(s), '+report.updates+' actualisé(s), '+report.unchanged+' inchangé(s), '+report.review+' à examiner.',report.review?'Passeports individuels et Imports à examiner':'Passeports individuels → Liste actualisée',report.review?'#imports':'#employees');
  }else if(submit.isConnected)submit.disabled=false;
 };
 }

 fileScreen();
}
function messagesView(){
 const me=authUser?.id||'demo',received=(state.messages||[]).filter(m=>m.senderId!==me),sent=(state.messages||[]).filter(m=>m.senderId===me),list=inboxTab==='received'?received:sent;
 return heading('Messages internes','Un canal interne pour échanger avec la DCH, l’Académie, la direction et les personnes de votre périmètre.',btn(icon('plus')+' Nouveau message','message-new','primary'),'MESSAGERIE INTERNE')+`<div class="tabs"><button data-action="inbox-tab" data-tab="received" class="${inboxTab==='received'?'active':''}">Reçus (${received.length})</button><button data-action="inbox-tab" data-tab="sent" class="${inboxTab==='sent'?'active':''}">Envoyés (${sent.length})</button></div><section class="panel">${list.length?[...list].reverse().map(m=>`<button class="message-row ${!m.readBy.includes(me)&&m.senderId!==me?'unread':''}" data-action="message-open" data-id="${m.id}"><span class="message-avatar">${icon('message')}</span><span><strong>${esc(m.subject)}</strong><small>${esc(m.senderName)} · ${esc(ROLE_LABELS[m.senderRole]||m.senderRole)} → ${esc(messageAudience(m))}</small><span class="message-excerpt">${esc(m.body.slice(0,110))}</span></span><time>${esc(new Date(m.createdAt).toLocaleDateString('fr-FR'))}</time>${icon('chevron')}</button>`).join(''):empty(inboxTab==='received'?'Votre boîte de réception est à jour.':'Commencez un échange.','Les messages sont visibles uniquement par leur auteur et leurs destinataires.','message-new','Écrire un message')}</section>`;
}
function messageAudience(m){return [...m.audience.roles.map(r=>ROLE_LABELS[r]||r),...m.audience.emails].join(', ');}
function messageForm(recipient='',subject=''){
 const recipients=[['role:dch','DCH'],['role:academie','Walyah Académie'],['role:direction','Direction']];
 const seen=new Set();for(const e of state.employees){for(const [email,name] of [[e.managerEmail,e.manager],[e.email,fullName(e)]])if(email&&!seen.has(norm(email))){seen.add(norm(email));recipients.push(['email:'+email,(name||email)+' · '+email]);}}
 for(const m of state.messages||[])if(m.senderEmail&&!seen.has(norm(m.senderEmail))){seen.add(norm(m.senderEmail));recipients.push(['email:'+m.senderEmail,m.senderName+' · '+m.senderEmail]);}
 modal('Nouveau message',`<p class="help-content">Ce message restera dans l’application. Une notification sera ajoutée pour son destinataire.</p><form id="message-form"><div class="form-grid">${selectField('Destinataire','recipient',recipients,recipient,true,'Choisir un destinataire')}${field('Objet','subject',subject.slice(0,160),'text',true,'maxlength="160"')}${textfield('Votre message','body','',true)}</div>${actionsForm('Envoyer le message')}</form>`,'MESSAGERIE INTERNE');$('[name=body]',$('#message-form')).maxLength=4000;
 $('#message-form').onsubmit=async ev=>{ev.preventDefault();const f=ev.currentTarget,v=Object.fromEntries(new FormData(f));if(!v.body.trim()||!v.subject.trim())return errorIn(f,'Renseignez un objet et un message.',!v.subject.trim()?'subject':'body');const [type,...rest]=v.recipient.split(':'),value=rest.join(':'),audience={roles:type==='role'?[value]:[],emails:type==='email'?[value]:[]};if(await save(st=>{const m={id:uid('msg'),subject:v.subject.trim(),body:v.body.trim(),audience,senderId:authUser?.id||'demo',senderName:currentActor()||'Aperçu local',senderEmail:authUser?.email||'',senderRole:authUser?.role||'admin',createdAt:new Date().toISOString(),readBy:[authUser?.id||'demo']};st.messages.push(m);},'Message interne envoyé')){close();inboxTab='sent';go('messages');render();savedNotice('Message envoyé dans le canal interne.','Messages → Envoyés',()=>{inboxTab='sent';go('messages');render();});}};
}
async function openMessage(id){const m=state.messages.find(x=>x.id===id);if(!m)return;const me=authUser?.id||'demo';if(!m.readBy.includes(me)){await readChannelReceipt('messages',[id]);render();}modal(m.subject,`<div class="message-meta"><strong>${esc(m.senderName)}</strong><span>${esc(ROLE_LABELS[m.senderRole]||m.senderRole)} · ${esc(new Date(m.createdAt).toLocaleString('fr-FR'))}</span><span>À : ${esc(messageAudience(m))}</span></div><div class="message-body">${esc(m.body)}</div><div class="form-actions">${btn('Fermer','close')}${m.senderId!==me?btn('Répondre','message-reply','primary',`data-id="${m.id}"`):''}</div>`,'MESSAGERIE INTERNE');}
let noticeFilter='all',noticeTheme='all';
const selectedNotificationIds=new Set();
function notificationTheme(n){
 if(n.category)return n.category;
 if(n.view==='messages')return 'Messages';
 if(n.view==='pms')return 'PMS';
 if(n.view==='imports')return 'Imports à examiner';
 if(n.view==='academy')return 'Réunions et émargement';
 if(n.view==='evaluations'||/évaluation|J\+30/i.test(n.title))return 'Évaluations et J+30';
 if(n.view==='planning'||/planning|présence|session/i.test(n.title))return 'Planning et présence';
 if(n.view==='records'||/formation|demande/i.test(n.title))return 'Demandes et formations';
 return 'Salariés et dossiers';
}
function notificationsView(){
 const me=authUser?.id||'demo',all=[...(state.notifications||[])].sort((a,b)=>b.createdAt.localeCompare(a.createdAt)),unread=n=>!n.readBy.includes(me);
 const themes=[...new Set(all.map(notificationTheme))];
 if(noticeTheme!=='all'&&!themes.includes(noticeTheme))noticeTheme='all';
 const filtered=all.filter(n=>(noticeFilter==='all'||(noticeFilter==='unread'?unread(n):!unread(n)))&&(noticeTheme==='all'||notificationTheme(n)===noticeTheme));
 const shown=new Set(filtered.map(n=>n.id));for(const id of selectedNotificationIds)if(!shown.has(id))selectedNotificationIds.delete(id);
 const groups=[...new Set(filtered.map(notificationTheme))],count=selectedNotificationIds.size;
 return heading('Notifications','Retrouvez les alertes de votre périmètre, classées par sujet.',(unreadNotifications()?btn('Tout marquer comme lu','notification-read-all'):'')+(all.length?btn('Tout effacer','notification-delete-all','danger'):'') ,'CENTRE DE NOTIFICATIONS')+
 `<div class="notice-toolbar"><div class="tabs">${[['all','Toutes',all.length],['unread','Non lues',all.filter(unread).length],['read','Lues',all.filter(n=>!unread(n)).length]].map(([k,l,c])=>`<button data-action="notice-filter" data-filter="${k}" class="${noticeFilter===k?'active':''}" aria-pressed="${noticeFilter===k}">${l} (${c})</button>`).join('')}</div><label>Thématique <select class="control" id="notice-theme"><option value="all">Toutes les thématiques</option>${themes.map(t=>`<option value="${esc(t)}" ${noticeTheme===t?'selected':''}>${esc(t)} (${all.filter(n=>notificationTheme(n)===t&&unread(n)).length} non lue(s))</option>`).join('')}</select></label></div>`+
 (filtered.length?`<div class="notice-selection"><label><input type="checkbox" id="notice-select-all" ${count===filtered.length?'checked':''}> Tout sélectionner (affichées)</label><span id="notice-selected-count" role="status">${count} sélectionnée(s)</span><button type="button" class="btn small danger" data-action="notification-delete-selected" ${count?'':'disabled'}>Effacer la sélection</button><small>Effacement personnel : les messages et dossiers d’origine restent disponibles.</small></div>`:'')+
 (groups.map(theme=>`<section class="panel notice-group"><div class="panel-head"><h2>${esc(theme)}</h2>${pill(filtered.filter(n=>notificationTheme(n)===theme&&unread(n)).length+' non lue(s)',filtered.some(n=>notificationTheme(n)===theme&&unread(n))?'red':'green')}</div>${filtered.filter(n=>notificationTheme(n)===theme).map(n=>`<div class="notice-row"><input type="checkbox" class="notice-check" data-notice-select="${esc(n.id)}" aria-label="${esc('Sélectionner : '+n.title+' · '+n.text)}" ${selectedNotificationIds.has(n.id)?'checked':''}><button type="button" class="message-row ${unread(n)?'unread':''}" data-action="notification-open" data-id="${esc(n.id)}"><span class="message-avatar">${icon(n.view==='messages'?'message':'bell')}</span><span><strong>${esc(n.title)}</strong><span class="message-excerpt">${esc(n.text)}</span></span><time>${esc(new Date(n.createdAt).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short',timeZone:'Africa/Libreville'}))}</time>${icon('chevron')}</button><button type="button" class="btn small notice-delete" data-action="notification-delete" data-id="${esc(n.id)}" aria-label="${esc('Effacer : '+n.title+' · '+n.text)}">Effacer</button></div>`).join('')}</section>`).join('')||`<section class="panel">${empty('Aucune notification à afficher.','Les nouvelles alertes apparaissent automatiquement dans ce centre.')}</section>`);
}
function updateNoticeSelection(){
 const boxes=$$('[data-notice-select]'),count=selectedNotificationIds.size,all=$('#notice-select-all'),number=$('#notice-selected-count'),button=$('[data-action=notification-delete-selected]');
 if(all){all.checked=!!boxes.length&&count===boxes.length;all.indeterminate=count>0&&count<boxes.length;}
 if(number)number.textContent=count+' sélectionnée(s)';
 if(button)button.disabled=!count;
}
async function dismissNotifications(ids,{bulk=false}={}){
 const visible=new Set((state.notifications||[]).map(n=>n.id)),selected=[...new Set(ids)].filter(id=>visible.has(id));
 if(!selected.length)return false;
 if(bulk&&!confirm('Effacer '+selected.length+' notification(s) de votre espace personnel ? Les messages et dossiers sources, ainsi que les notifications des autres utilisateurs, sont conservés.'))return false;
 if(saving){toast('Un enregistrement est en cours. Réessayez dans un instant.');return false;}
 if(demoMode){
  if(!saveLocal(st=>{st.notifications=st.notifications.filter(n=>!selected.includes(n.id));},'Notifications effacées'))return false;
 }else{
  saving=true;
  try{const result=await api({method:'POST',body:JSON.stringify({revision:cloudRevision,notificationReceipt:{kind:'notifications',action:'dismiss',ids:selected},description:'Effacement personnel des notifications'})});validateState(result.state);state=result.state;cloudRevision=result.revision;authUser=result.user;}
  catch(e){if(e.status===401)clearWorkspace(e.message);else toast('Effacement non enregistré : '+e.message);return false;}finally{saving=false;}
 }
 for(const id of selected)selectedNotificationIds.delete(id);
 refreshAlerts();render();toast(selected.length+' notification(s) effacée(s).');return true;
}
async function readChannelReceipt(kind,ids){
 const me=authUser?.id||'demo',unread=(state[kind]||[]).filter(n=>ids.includes(n.id)&&!n.readBy.includes(me)).map(n=>n.id);
 if(!unread.length)return true;
 if(demoMode){for(const n of state[kind])if(unread.includes(n.id))n.readBy.push(me);refreshAlerts();return true;}
 if(saving)return false;
 saving=true;
 try{const result=await api({method:'POST',body:JSON.stringify({revision:cloudRevision,notificationReceipt:{kind,ids:unread},description:'Accusé de lecture'})});validateState(result.state);state=result.state;cloudRevision=result.revision;authUser=result.user;refreshAlerts();return true;}
 catch(e){if(e.status===401)clearWorkspace(e.message);else toast('Lecture non enregistrée : '+e.message);return false;}finally{saving=false;}
}
const markNotifications=ids=>readChannelReceipt('notifications',ids);
async function openNotificationTarget(n){
 const id=n.targetId;
 if(n.view==='ops'&&authUser?.academy&&await openOperationalNotification(n))return;
 if(n.view==='messages'&&state.messages.some(m=>m.id===id)){await openMessage(id);return;}
 if(n.view==='employees'&&emp(id)){go('employees',id);render();return;}
 if(n.view==='planning'&&session(id)){openSession(id);return;}
 if(['evaluations','certificates','records'].includes(n.view)&&record(id)){
  const r=record(id);
  if(n.view==='evaluations'){openEvaluation(id,n.stage||'');return;}
  if(n.view==='certificates'){openCertificate(id);return;}
  modal('Formation · '+fullName(emp(r.employeeId)),recordCard(r)+`<div class="form-actions"><a class="btn" data-action="close-link" href="#employees/${esc(r.employeeId)}">Ouvrir le passeport</a></div>`,'DOSSIER DE FORMATION');return;
 }
 if(n.view==='pms'&&(state.pmsReviews||[]).some(r=>r.id===id)){go('pms',id);render();return;}
 if(n.view==='imports'&&(state.importReviews||[]).some(r=>r.id===id)){go('imports',id);render();return;}
 if(n.view==='academy'&&authUser?.academy&&findMeeting(id)){openMeeting(id);return;}
 toast('Ce sujet n’est plus disponible dans votre périmètre.');
}
document.addEventListener('change',ev=>{if(ev.target.id==='dashboard-role'){dashboardRole=ev.target.value;render();}if(ev.target.id==='notice-theme'){noticeTheme=ev.target.value;selectedNotificationIds.clear();render();}if(ev.target.matches?.('[data-notice-select]')){const id=ev.target.dataset.noticeSelect;if(ev.target.checked)selectedNotificationIds.add(id);else selectedNotificationIds.delete(id);updateNoticeSelection();}if(ev.target.id==='notice-select-all'){selectedNotificationIds.clear();for(const box of $$('[data-notice-select]')){box.checked=ev.target.checked;if(box.checked)selectedNotificationIds.add(box.dataset.noticeSelect);}updateNoticeSelection();}});
document.addEventListener('click',async ev=>{const t=ev.target.closest('[data-action]');if(!t)return;switch(t.dataset.action){case 'message-new':messageForm();break;case 'message-open':await openMessage(t.dataset.id);break;case 'message-reply':{const m=state.messages.find(x=>x.id===t.dataset.id);const central=['dch','academie','direction'].includes(m.senderRole);messageForm(central?'role:'+m.senderRole:'email:'+m.senderEmail,'Re : '+m.subject);break;}case 'inbox-tab':inboxTab=t.dataset.tab;render();break;case 'notice-filter':noticeFilter=t.dataset.filter;selectedNotificationIds.clear();render();break;case 'notification-delete':await dismissNotifications([t.dataset.id]);break;case 'notification-delete-selected':await dismissNotifications([...selectedNotificationIds],{bulk:true});break;case 'notification-delete-all':await dismissNotifications(state.notifications.map(n=>n.id),{bulk:true});break;case 'notification-read-all':if(await markNotifications(state.notifications.map(n=>n.id)))render();break;case 'notification-open':{const n=state.notifications.find(x=>x.id===t.dataset.id);if(!n)return;if(await markNotifications([n.id])){render();await openNotificationTarget(n);}break;}}});

function requestsDashboard(){
 if(!canPlanGlobal())return '';
 const list=state.records.filter(r=>r.decision==='Proposée').slice(-6).reverse();
 if(!list.length)return '';
 return `<section class="panel" id="demandes"><div class="panel-head"><div><div class="eyebrow">BESOINS À EXAMINER</div><h2>Dernières demandes de formation</h2></div></div>${list.map(r=>`<div class="event-line"><div><h3>${esc(course(r.courseId)?.title||r.courseId)}</h3><p>${esc(fullName(emp(r.employeeId)))} · ${esc(r.proposerRole)} · ${fmt(r.createdDate)}</p></div><div class="actions row-end"><a class="btn small" href="#employees/${r.employeeId}">Passeport</a>${['admin','dch','academie'].includes(realRole())?btn('Examiner la demande','proposal-decision','small soft',`data-id="${r.id}"`):''}</div></div>`).join('')}</section>`;
}

/* La navigation et la recherche partagent le périmètre autorisé par allowedNav. */
function workspaceGroups(){
 const can=new Set(allowedNav().map(([key])=>key));
 const academy=!!authUser?.academy;
 const list=[
  ['Accueil','dashboard',[['dashboard','Tableau de bord']]],
  ['Mes services','users',[['services','Mes services']]],
  ['Terrain','clipboard',[['observations','Observations et rondes'],['anomalies','Anomalies et actions']]],
  ['Expérience patient','message',[['experience','Expérience patient']]],
  ['Formations','book',[
   ['planning','Calendrier'],['catalogue','Catalogue'],['formations','Mini-plan'],['formations/trainers','Formateurs'],
   ['academy/register','Émargements'],['certificates','Attestations'],...(academy?[['dashboard/formation','Bilan formation']]:[])
  ]],
  ['Passeports','users',[['employees','Passeports individuels'],['evaluations','Évaluations et suivi'],...(!academy?[['pms','PMS · Performance']]:[]),['imports','Imports à examiner']]],
  ...(academy&&realRole()==='admin'?[['PMS · Performance','target',[['pms','PMS · Performance']]]]:[]),
  ['Rapports','file',[['reporting','Rapport opérationnel'],['academy/week','Rapport formation']]],
  ['Administration','settings',[['academy/users','Utilisateurs et droits'],['academy/access','Accès managers'],['academy/meetings','Réunions'],['academy/archive','Archives'],['settings','Paramètres']]]
 ];
 return list.map(([label,i,items])=>{
  const links=items.filter(([path])=>can.has(path.split('/')[0]));
  return {label:links.length===1&&links[0][0]!=='dashboard'?links[0][1]:label,i,links};
 }).filter(g=>g.links.length);
}
function isTrainingDashboard(id){return ['formation','effectifs','calendrier','impact','services','demandes'].includes(id);}
function workspacePath(view,id){
 if(view==='users')return 'academy/users';
 if(view==='academy')return 'academy/'+(['week','access','archive','users','meetings'].includes(id)?id:'register');
 if(view==='dashboard'&&isTrainingDashboard(id)&&authUser?.academy)return 'dashboard/formation';
 if(view==='formations'&&(id==='trainers'||id?.startsWith('trainer:')))return 'formations/trainers';
 return view;
}
function workspaceNavigation(view,id){
 const current=workspacePath(view,id),groups=workspaceGroups();
 const group=groups.find(g=>g.links.some(([path])=>path===current));
 const primary=groups.map(g=>{
  const path=g.links[0][0];
  return '<a href="#'+path+'"'+(group===g?' class="active" aria-current="'+(path===current?'page':'true')+'"':'')+'>'+icon(g.i)+'<span>'+esc(g.label)+'</span></a>';
 }).join('');
 let secondary='';
 if(group?.links.length>1){
  secondary='<nav class="section-links" aria-label="'+esc(group.label)+'">'+group.links.map(([path,label])=>'<a href="#'+path+'"'+(current===path?' aria-current="page"':'')+'>'+esc(label)+'</a>').join('')+'</nav>'+
   '<label class="section-picker"><span>'+esc(group.label)+'</span><select class="control" id="section-switch">'+group.links.map(([path,label])=>'<option value="'+path+'"'+(path===current?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>';
 }
 return {primary,secondary};
}
function quickResults(value){
 const words=norm(value).split(/\s+/).filter(Boolean);
 const matches=s=>{const key=norm(s);return words.every(w=>key.includes(w));};
 const can=new Set(allowedNav().map(([v])=>v)),groups=workspaceGroups();
 const shortcuts=[['observations/rondes','Rondes quotidiennes'],['observations/entretiens','Entretiens responsables'],['observations/grilles','Grilles par métier'],['anomalies/actions','Actions correctives'],['formations/micro','Microformations'],['messages','Messages'],...(canSeeNotifications()?[['notifications','Notifications']]:[])];
 if(authUser?.academy)shortcuts.push(['evaluations/j7','Suivis J+7'],['evaluations/j30','Efficacité J+30']);
 const pages=groups.flatMap(g=>g.links.map(([p,l])=>[p,l,g.label])).concat(shortcuts);
 const synonyms={planning:'planning session inscription calendrier',anomalies:'dysfonctionnements',employees:'collaborateur salarié personnel',certificates:'certificat diplôme','academy/register':'signatures registre présences','academy/meetings':'réunion émargement',settings:'sauvegardes',reporting:'reporting direction'};
 const rows=pages.filter(([path,l,g])=>can.has(path.split('/')[0])&&matches([l,g,synonyms[path]].join(' '))).map(([path,l,g])=>[l,g===l?'':g,'href="#'+path+'"']);
 const people=words.length&&can.has('employees')?state.employees.filter(e=>matches([fullName(e),e.matricule,e.service].join(' '))).slice(0,8).map(e=>[fullName(e),[e.service,e.matricule].filter(Boolean).join(' · '),'href="#employees/'+esc(e.id)+'"']):[];
 const modules=words.length&&can.has('catalogue')?courses().filter(c=>matches(c.id+' '+c.title)).slice(0,8).map(c=>[c.title,c.id,'type="button" data-find-course="'+esc(c.id)+'"']):[];
 const section=(title,items)=>items.length?'<section><h3>'+title+'</h3>'+items.map(([name,desc,attrs])=>{const tag=attrs.startsWith('href')?'a':'button';return '<'+tag+' '+attrs+' class="find-item"><span>'+esc(name)+'</span><small>'+esc(desc||'')+'</small></'+tag+'>';}).join('')+'</section>':'';
 return section('Rubriques',rows)+section('Passeports',people)+section('Catalogue',modules)||'<p class="muted" role="status">Aucun résultat. Essaie un autre mot ou un matricule.</p>';
}
function openFinder(){
 if(!authReady||$('#modal').open)return;
 const hint=allowedNav().some(([v])=>v==='employees')?'Rubrique, salarié, matricule ou formation':'Rubrique ou formation';
 modal('Rechercher','<input id="find-input" class="control" type="search" autocomplete="off" placeholder="'+hint+'" aria-label="'+hint+'"><div id="find-list"></div>','PASSEPORT CDL','#find-input');
 const input=$('#find-input'),list=$('#find-list');
 input.oninput=()=>{list.innerHTML=quickResults(input.value);};input.oninput();
 input.onkeydown=ev=>{if(ev.key==='Enter'&&!ev.isComposing){ev.preventDefault();list.querySelector('.find-item')?.click();}};
 list.onclick=ev=>{const item=ev.target.closest('.find-item');if(!item)return;
  if(item.dataset.findCourse){openCourse(item.dataset.findCourse);return;}
  if(!ev.ctrlKey&&!ev.metaKey&&!ev.shiftKey)close();
 };
}
function foldActions(label,contents){
 return '<details class="more-actions"><summary class="btn">'+esc(label)+' ▾</summary><div>'+contents+'</div></details>';
}
function setMenuOpen(open){
 $('#sidebar').classList.toggle('open',open);
 $('#menu-toggle').setAttribute('aria-expanded',String(open));
 $('#menu-toggle').setAttribute('aria-label',open?'Fermer le menu':'Ouvrir le menu');
}
document.addEventListener('change',ev=>{if(ev.target.id==='section-switch')location.hash=ev.target.value;});
document.addEventListener('keydown',ev=>{
 if(ev.key==='Escape'&&!$('#modal').open){
  const details=$('.more-actions[open]');if(details){details.open=false;details.querySelector('summary').focus();}
  else if($('#sidebar').classList.contains('open')){setMenuOpen(false);$('#menu-toggle').focus();}
 }
 if((ev.ctrlKey||ev.metaKey)&&ev.key.toLowerCase()==='k'&&authReady&&!$('#modal').open){ev.preventDefault();openFinder();}
});
document.addEventListener('click',ev=>{
 const target=ev.target;
 if(target.closest('#workspace-find'))openFinder();
 if(target.closest('#nav a')||!target.closest('#sidebar'))setMenuOpen(false);
 for(const d of $$('.more-actions[open]'))if(!d.contains(target)||target.closest('button,a'))d.open=false;
 if(target.closest('[data-reset-list]')){
  const {view}=route(),keys=workspaceFilterKeys[view]||[];
  for(const k of keys)filters[k]=k==='unassignedService'?false:'';
  if(view==='employees')go('employees');render();
  $('#main .toolbar input, #main .toolbar select')?.focus();
 }
});
const workspaceFilterKeys={catalogue:['catalogue','group','priority'],planning:['planningEmployee','planningCourse'],employees:['employees','service','unassignedService'],evaluations:['evaluations','evalService','evalCourse','evalStatus'],certificates:['certificate'],pms:['pmsService','pmsStatus','pmsStart','pmsEnd']};
function filterReset(view){
 const keys=workspaceFilterKeys[view];
 return keys?.some(k=>filters[k])?'<button type="button" class="btn small" data-reset-list>Effacer les filtres</button>':'';
}
