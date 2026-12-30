import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {reviewTrainingImport} from '../netlify/lib/domain.mjs';

// Vérification du rendu JavaScript avec un DOM minimal, sans connexion ni données réelles.
async function interfaceContext(){
 const nodes=new Map();const node=key=>{if(!nodes.has(key))nodes.set(key,{innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){},contains(){return false;}},append(){},replaceChildren(){this.textContent="";this.innerHTML="";},style:{},dataset:{},setAttribute(){},showModal(){this.open=true;},close(){this.open=false;},addEventListener(){},querySelectorAll(){return [];},querySelector(){return null;},focus(){},remove(){},prepend(){},scrollIntoView(){}});return nodes.get(key);};
 const context={console,Intl,Date,URLSearchParams,structuredClone,crypto:webcrypto,setTimeout(){},clearTimeout(){},setInterval(){},localStorage:{getItem(){return null;}},location:{hash:'#pms'},document:{createElement:tag=>node('created:'+tag),querySelector:node,querySelectorAll:()=>[],addEventListener(){},body:node('body'),getElementById:node}};
 context.window=context;context.addEventListener=()=>{};context.WALYAH_CONFIG={mode:'server'};vm.createContext(context);
 for(const path of ['web/data.js','dist/assets/experience.js','web/ux.js','web/pms.js','web/employee-delete.js','web/training-history.js','web/group-training.js','web/import-review.js','web/employee-photo.js','web/assessment-grid.js','web/employee-assignment.js','web/employee-service.js','web/academy.js','web/permissions.js','web/meetings.js','web/training-protocol.js','web/operations.js','web/form-validation.js','web/app.js']){
  let source=await readFile(new URL('../'+path,import.meta.url),'utf8');if(path==='web/app.js')source=source.replace('\nboot();','\n// Initialisation réseau suspendue dans ce test.');vm.runInContext(source,context,{filename:path});
 }
 return context;
}

test('service : lien direct, caractères réservés, noms filtrés et recherche réinitialisée à la navigation',async()=>{
 const ctx=await interfaceContext();
 vm.runInContext(`authUser={role:'dch'};state=blankState();state.employees=[
  {id:'e1',nom:'ZOLA',prenom:'Zoé',matricule:'01',service:'Imagerie / Écho & radio',skills:[]},
  {id:'e2',nom:'ABESSOLO',prenom:'Ana',matricule:'02',service:'imagerie / echo & radio',skills:[]},
  {id:'e3',nom:'AUTRE',prenom:'Service',matricule:'03',service:'Accueil',skills:[]}
 ];filters.employees='recherche antérieure';location.hash=employeeServiceHref('Imagerie / Écho & radio');render();`,ctx);
 assert.equal(vm.runInContext('route().service',ctx),'Imagerie / Écho & radio');
 let html=vm.runInContext("document.querySelector('#main').innerHTML",ctx);
 assert(html.includes('ZOLA'));assert(html.includes('ABESSOLO'));assert(!html.includes('AUTRE'));
 assert(html.indexOf('ABESSOLO')<html.indexOf('ZOLA'));assert.equal(vm.runInContext('filters.employees',ctx),'');
 vm.runInContext("filters.employees='Zola';render()",ctx);
 html=vm.runInContext("document.querySelector('#main').innerHTML",ctx);assert(html.includes('ZOLA'));assert(!html.includes('ABESSOLO'));
 vm.runInContext("location.hash=employeeServiceHref('Service supprimé');render()",ctx);
 html=vm.runInContext("document.querySelector('#main').innerHTML",ctx);assert(html.includes('Aucun résultat'));assert(!html.includes('ZOLA'));assert(!html.includes('AUTRE'));
 vm.runInContext("location.hash='#employees';render()",ctx);
 html=vm.runInContext("document.querySelector('#main').innerHTML",ctx);assert(html.includes('AUTRE'));assert(html.includes('ZOLA'));
});

test('service : indicateurs cohérents avec les variantes de libellés, dossiers sans service et droits conservés',async()=>{
 const ctx=await interfaceContext();
 vm.runInContext(`authUser={role:'manager'};state=blankState();state.employees=[
  {id:'e1',nom:'ABESSOLO',matricule:'01',service:'Accueil',skills:[]},
  {id:'e2',nom:'ZOLA',matricule:'02',service:' accueil ',skills:[]},
  {id:'e3',nom:'SANS_SERVICE',matricule:'03',service:'',skills:[]}
 ];`,ctx);
 const services=vm.runInContext('WalyahExperience.summarizeDocument(state,today()).services',ctx);
 assert.equal(services.length,2);assert.equal(services.find(s=>!s.unassigned).employees,2);
 assert.equal(services.find(s=>s.unassigned).employees,1);
 let html=vm.runInContext('serviceDashboard(WalyahExperience.summarizeDocument(state,today()))',ctx);assert(html.includes('#employees?service=Accueil'));
 vm.runInContext("location.hash=employeeServiceHref('',true);render()",ctx);
 html=vm.runInContext("document.querySelector('#main').innerHTML",ctx);assert(html.includes('SANS_SERVICE'));assert(!html.includes('ABESSOLO'));
 vm.runInContext("authUser.role='direction'",ctx);
 html=vm.runInContext('serviceDashboard(WalyahExperience.summarizeDocument(state,today()))',ctx);assert(!html.includes('#employees'));
 assert.equal(vm.runInContext('route().view',ctx),'dashboard');
});
test('interface PMS : navigation, rendu des bilans, échappement et périmètres de rôles',async()=>{
 const ctx=await interfaceContext();vm.runInContext(`state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',service:'Accueil',skills:[]}];authUser={id:'m',role:'manager'};state.pmsReviews=[{id:'p1',employeeId:'e1',periodStart:'2026-01-01',periodEnd:'2026-01-31',status:'Brouillon',trainingWeight:0,comments:'<script>test</script>',reviewNote:'',metrics:[{id:'m1',category:'Qualité',label:'Conformité',baseline:60,target:80,actual:60,weight:1,evidence:'Contrôle',action:'',dueDate:'',recordId:''}]}];`,ctx);
 assert(vm.runInContext('allowedNav().some(n=>n[0]===\'pms\')',ctx));
 const list=vm.runInContext('pmsView()',ctx);assert.doesNotMatch(list,/Nouveau bilan PMS/);assert.match(list,/75 %/);
 const detail=vm.runInContext('pmsView(\'p1\')',ctx);assert.doesNotMatch(detail,/Soumettre à la DCH/);assert.match(detail,/&lt;script&gt;test&lt;\/script&gt;/);assert(!detail.includes('<script>test'));
 vm.runInContext("authUser.role='academie'",ctx);assert(!vm.runInContext('allowedNav().some(n=>n[0]===\'pms\')',ctx));
 vm.runInContext("authUser.role='direction'",ctx);const summary=vm.runInContext('pmsView()',ctx);assert.match(summary,/Performance par service/);assert(!summary.includes('Exemple TEST'));assert(!summary.includes('Nouveau bilan'));
});
test('interface PMS : rendu principal et raccourci depuis le passeport',async()=>{
 const ctx=await interfaceContext();vm.runInContext("authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',matricule:'001',skills:[],service:'Accueil'}];render();",ctx);
 assert.match(vm.runInContext("document.querySelector('#main').innerHTML",ctx),/Pilotage de la performance/);
 assert.match(vm.runInContext("employeeView('e1')",ctx),/#pms\/employee:e1/);
 vm.runInContext("authUser.role='academie'",ctx);assert(!vm.runInContext("employeeView('e1')",ctx).includes('#pms/employee:'));
});

test('interface suppression : boutons réservés à la DCH et à l’admin, sélection limitée aux résultats filtrés',async()=>{
 const ctx=await interfaceContext();vm.runInContext("authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Un',matricule:'001',skills:[],service:'Accueil'},{id:'e2',nom:'TEST',prenom:'Deux',matricule:'002',skills:[],service:'Soins'}];",ctx);
 const list=vm.runInContext('employeesView()',ctx);assert.match(list,/Supprimer la sélection/);assert.match(list,/data-employee-select="e1"/);assert.match(vm.runInContext("employeeView('e1')",ctx),/Supprimer l’employé/);
 vm.runInContext("selectedEmployeeIds=new Set(['e1','e2']);filters.service='Accueil';employeesView();",ctx);assert.equal(vm.runInContext('selectedEmployeeIds.size',ctx),1);assert(vm.runInContext("selectedEmployeeIds.has('e1')",ctx));
 for(const role of ['manager','academie','collaborateur']){vm.runInContext(`authUser.role='${role}'`,ctx);assert(!vm.runInContext('employeesView()',ctx).includes('employee-delete-selected'));assert(!vm.runInContext("employeeView('e1')",ctx).includes('Supprimer l’employé'));}
});

test('interface historique : accès depuis le passeport, demande datable et séances sans horaires préremplis',async()=>{
 const ctx=await interfaceContext();vm.runInContext("authUser={id:'dch',name:'DCH',role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',matricule:'001',skills:[],service:'Accueil'}];",ctx);
 assert.match(vm.runInContext("employeeView('e1')",ctx),/Ajouter une formation réalisée/);
 vm.runInContext("proposalForm('e1','F01')",ctx);const demand=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);assert.match(demand,/Date réelle de la demande/);assert.match(demand,/date réelle d’enregistrement reste conservée/);
 vm.runInContext("historicalTrainingForm('e1')",ctx);const historical=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);assert.match(historical,/Ajouter cette formation réalisée/);assert.match(historical,/Source \/ justificatif/);assert.match(historical,/name="occStart" type="time" value=""/);
});
test('interface historique : actions de correction et de modification limitées aux rôles autorisés',async()=>{
 const ctx=await interfaceContext();vm.runInContext("authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',matricule:'001',service:'Accueil',skills:[]}];state.sessions=[{id:'s1',courseId:'F01',status:'Réalisée',occurrences:[{id:'o',date:'2025-01-01',start:'08:00',end:'10:00'}]}];state.records=[{id:'r',employeeId:'e1',courseId:'F01',sessionId:'s1',decision:'Validée',createdDate:'2024-12-01',priority:'P1',targetDate:'',evaluations:{},attendance:{o:'Présent'}}];",ctx);
 assert.match(vm.runInContext('recordCard(state.records[0])',ctx),/Corriger les dates/);
 vm.runInContext("authUser.role='manager'",ctx);assert.equal(vm.runInContext('canEditTrainingRequest(state.records[0])',ctx),false);assert(!vm.runInContext('recordCard(state.records[0])',ctx).includes('session-dates-correct'));
 vm.runInContext("state.records[0].decision='Proposée';state.records[0].sessionId=null",ctx);assert.equal(vm.runInContext('canEditTrainingRequest(state.records[0])',ctx),false);
});

test('interface groupe : export Excel, attestations internes et certificats originaux séparés',async()=>{
 const ctx=await interfaceContext();vm.runInContext("authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',matricule:'001',service:'Accueil',skills:[]}];state.sessions=[{id:'s1',courseId:'F01',status:'Réalisée',externalTraining:false,occurrences:[{id:'o',date:'2025-01-01',start:'08:00',end:'10:00'}]}];state.records=[{id:'r',employeeId:'e1',courseId:'F01',sessionId:'s1',decision:'Validée',evaluations:{},attendance:{o:'Présent'}}];",ctx);
 const internal=vm.runInContext('groupSessionActions(state.sessions[0],state.records)',ctx);assert.match(internal,/Bilan Excel du groupe/);assert.match(internal,/Attestations PDF groupées/);
 vm.runInContext("state.sessions[0].externalTraining=true;state.sessions[0].provider='Organisme';state.records[0].externalCertificate={id:'cert',name:'original.pdf'}",ctx);
 const external=vm.runInContext('groupSessionActions(state.sessions[0],state.records)',ctx);assert(!external.includes('Attestations PDF groupées'));assert.match(external,/Certificats originaux · PDF groupé/);assert.match(external,/Joindre les certificats du groupe/);assert.match(vm.runInContext('externalCertificateActions(state.records[0])',ctx),/Télécharger le certificat original/);
 vm.runInContext("authUser.role='manager'",ctx);assert(!vm.runInContext('externalCertificateActions(state.records[0])',ctx).includes('external-cert-upload'));
});
test('interface import groupé : modèle Excel directement accessible et format annoncé',async()=>{
 const ctx=await interfaceContext();vm.runInContext("authUser={role:'dch'};state=blankState();groupImportForm();",ctx);const html=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);assert.match(html,/Sessions et Participants/);assert.match(html,/Télécharger le modèle Excel/);assert.match(html,/accept=".xlsx"/);
});
test('interface multiformations : choix du format, associations visibles et absence d’import implicite des exemples',async()=>{
 const ctx=await interfaceContext();vm.runInContext(await readFile(new URL('../web/assets/xlsx.full.min.js',import.meta.url),'utf8'),ctx);
 vm.runInContext("authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',matricule:'001',nom:'PREMIER',prenom:'Test',service:'Accueil',skills:[]},{id:'e2',matricule:'002',nom:'DEUXIEME',prenom:'Test',service:'Soins',skills:[]}];",ctx);
 ctx.modelBytes=(await readFile(new URL('../web/documents/Modele_import_multiformations_CDL.xlsx',import.meta.url))).toString('base64');
 vm.runInContext("mixedWorkbook=XLSX.read(modelBytes,{type:'base64'});",ctx);
 assert.throws(()=>vm.runInContext('groupWorkbookReport(mixedWorkbook)',ctx),/Aucune ligne à importer/);
 vm.runInContext("mixedWorkbook.Sheets.Formations=mixedWorkbook.Sheets.Exemples;mixedReport=groupWorkbookReport(mixedWorkbook);groupImportPreview(mixedReport);",ctx);
 assert.equal(vm.runInContext('mixedReport.participantCount',ctx),4);const html=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);assert.match(html,/Vérifier les associations salarié/);assert.match(html,/PREMIER Test/);assert.match(html,/3 formation\(s\) distincte/);assert.match(html,/Enregistrer dans les passeports/);
 vm.runInContext("mixedWorkbook.Sheets.Sessions=mixedWorkbook.Sheets.Exemples;mixedWorkbook.Sheets.Participants=mixedWorkbook.Sheets.Exemples;",ctx);assert.throws(()=>vm.runInContext('groupWorkbookReport(mixedWorkbook)',ctx),/Plusieurs formats/);
});
test('interface examen : onglet réservé, détails échappés et lignes écartées conservées dans l’export',async()=>{
 const ctx=await interfaceContext();vm.runInContext(await readFile(new URL('../web/assets/xlsx.full.min.js',import.meta.url),'utf8'),ctx);
 ctx.reviewFromNode=(json,input)=>JSON.stringify(reviewTrainingImport(JSON.parse(json),input,{id:'dch',name:'DCH',role:'dch',email:'dch@example.test'}));
 vm.runInContext(`authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Marie',matricule:'001',skills:[]}];reviewRow={matricule:'001',code_formation:'F01',date_seance:'2025-01-01',heure_debut:'08:00',heure_fin:'10:00',formateur_organisme:'Académie',lieu:'CDL',modalite:'Présentiel',statut:'Réalisée',presence:'Présent',justificatif:'Registre'};reviewSource={format:'mixed',date1904:false,tables:[{name:'Formations',rows:[{line:2,values:reviewRow,excluded:false},{line:3,values:reviewRow,excluded:false}]}]};state=JSON.parse(reviewFromNode(JSON.stringify(state),{action:'save',name:'<script>test</script>.xlsx',source:reviewSource}));`,ctx);
 for(const role of ['manager','direction','collaborateur']){vm.runInContext(`authUser.role='${role}'`,ctx);assert(!vm.runInContext("allowedNav().some(item=>item[0]==='imports')",ctx));assert(!vm.runInContext('importReviewsView()',ctx).includes('test</script>'));}
 vm.runInContext("authUser.role='dch';reviewId=state.importReviews[0].id",ctx);const html=vm.runInContext('importReviewsView(reviewId)',ctx);assert.match(html,/&lt;script&gt;test&lt;\/script&gt;/);assert(!html.includes('<script>test'));assert.match(html,/Doublons/);assert.match(html,/Identités/);assert.match(html,/Examiner la ligne/);
 vm.runInContext("state=JSON.parse(reviewFromNode(JSON.stringify(state),{action:'edit',id:reviewId,sheet:'Formations',line:3,values:reviewRow,excluded:true,reason:'Doublon confirmé'}));XLSX.writeFile=(book,name)=>{exportedReview=book;};exportImportReview(reviewId);",ctx);
 assert.equal(vm.runInContext("XLSX.utils.sheet_to_json(exportedReview.Sheets.Formations).length",ctx),1);assert.equal(vm.runInContext("XLSX.utils.sheet_to_json(exportedReview.Sheets['À examiner']).length",ctx),2);assert(vm.runInContext("XLSX.utils.sheet_to_json(exportedReview.Sheets['À examiner']).some(row=>row.ecartee==='Oui')",ctx));
});
test('interface examen : un fichier avec doublon est automatiquement conservé, sans créer de parcours',async()=>{
 const ctx=await interfaceContext();vm.runInContext(await readFile(new URL('../web/assets/xlsx.full.min.js',import.meta.url),'utf8'),ctx);
 ctx.reviewFromNode=(json,input)=>JSON.stringify(reviewTrainingImport(JSON.parse(json),input,{id:'dch',name:'DCH',role:'dch',email:'dch@example.test'}));
 vm.runInContext(`authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Marie',matricule:'001',skills:[]}];save=async(change,description,command)=>{state=JSON.parse(reviewFromNode(JSON.stringify(state),command.importReview));return true;};queueRow={matricule:'001',code_formation:'F01',date_seance:44000,heure_debut:8/24,heure_fin:10/24,formateur_organisme:'Académie',lieu:'CDL',modalite:'Présentiel',statut:'Réalisée',presence:'Présent',justificatif:'Registre'};queueBook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(queueBook,XLSX.utils.json_to_sheet([queueRow,queueRow]),'Formations');queueBytes=XLSX.write(queueBook,{type:'array',bookType:'xlsx'});groupImportForm();document.querySelector('#group-import-file').files=[{name:'Doublons.xlsx',size:queueBytes.byteLength,arrayBuffer:async()=>queueBytes}];`,ctx);
 await vm.runInContext("document.querySelector('#group-import-form').onsubmit({preventDefault(){}})",ctx);
 assert.equal(vm.runInContext("document.querySelector('created:div').textContent",ctx),'');assert.equal(vm.runInContext('state.importReviews.length',ctx),1);assert.equal(vm.runInContext('state.importReviews[0].source.tables[0].rows.length',ctx),2);assert.equal(vm.runInContext('state.importReviews[0].source.tables[0].rows[0].values.date_seance',ctx),44000);assert.equal(vm.runInContext('state.records.length',ctx),0);assert.match(vm.runInContext('location.hash',ctx),/^imports\//);
});

test('interface import : un matricule non confirmé ouvre le relevé Analyse manuelle',async()=>{
 const ctx=await interfaceContext();vm.runInContext(await readFile(new URL('../web/assets/xlsx.full.min.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(`authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',matricule:'001',nom:'PREMIER SECOND',prenom:'Test',service:'Accueil',skills:[]}];
   reviewBook=XLSX.utils.book_new();XLSX.utils.book_append_sheet(reviewBook,XLSX.utils.json_to_sheet([{matricule:'001',nom:'PREMIER',code_formation:'F01'}]),'Formations');
   reviewReport=groupWorkbookReport(reviewBook);groupImportPreview(reviewReport,reviewBook);`,ctx);
 const html=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);
 assert.match(html,/Télécharger l’onglet Analyse manuelle/);
 assert.match(html,/id="group-import-confirm"[^>]+disabled/);
 const review=vm.runInContext('groupImportReviewRows(reviewReport.errors,reviewBook)[0]',ctx);
 assert.equal(review.ligne,2);assert.equal(review.matricule,'001');assert.equal(review.nom,'PREMIER');
 assert.match(review.motif,/Nom tronqué non confirmé/);
});
test('interface photos : portraits visibles dans la liste et le passeport, initiales conservées en repli',async()=>{
 const ctx=await interfaceContext();vm.runInContext(`authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',matricule:'001',skills:[],service:'Accueil',photo:{id:'portrait-1',name:'portrait.jpg',mime:'image/jpeg',size:100,width:100,height:100,sha256:'a'.repeat(64),uploadedAt:'2026-12-14T12:00:00Z',uploadedBy:'DCH'}},{id:'e2',nom:'SANS PHOTO',prenom:'Test',matricule:'002',skills:[],service:'Soins'}];`,ctx);
 const list=vm.runInContext('employeesView()',ctx);assert.match(list,/src="\/api\/passport\?photo=portrait-1"/);assert.match(list,/loading="lazy"/);assert.match(list,/data-action="employee-photo-open"/);
 const profile=vm.runInContext("employeeView('e1')",ctx);assert.match(profile,/employee-avatar-profile/);assert.match(profile,/Modifier la photo/);assert.match(profile,/Photo de Exemple TEST/);
 const fallback=vm.runInContext('employeeAvatar(state.employees[1])',ctx);assert(!fallback.includes('<img'));assert.match(fallback,/TS/);
});
test('interface photos : aperçu et gestion réservés aux rôles de gestion des salariés',async()=>{
 const ctx=await interfaceContext();vm.runInContext("authUser={role:'dch'};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',matricule:'001',skills:[],service:'Accueil'}];employeePhotoForm('e1');",ctx);
 const form=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);assert.match(form,/employee-photo-preview/);assert.match(form,/image\/jpeg,image\/png,image\/webp/);assert.match(form,/3 Mo maximum/);assert.match(form,/Enregistrer la photo/);assert.match(form,/type="submit"[^>]+disabled/);
 for(const role of ['manager','direction','collaborateur']){vm.runInContext(`authUser.role='${role}';document.querySelector('#modal-body').innerHTML='non ouvert';employeePhotoForm('e1');`,ctx);assert.equal(vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx),'non ouvert');assert.equal(vm.runInContext('employeePhotoActions(state.employees[0])',ctx),'');}
});


test('interface grille : bilan et évaluation affichent les menus, le détail QCM et les synthèses échappées',async()=>{
 const ctx=await interfaceContext();
 vm.runInContext(`authUser={id:'dch',name:'DCH',role:'dch'};state=blankState();
   testGrid={version:1,criteria:[{id:'c',category:'Prérequis du poste',label:'<script>Critère</script>',expected:3,level:2,weight:1,comment:'Observation',action:'Tutorat'}],tests:[{id:'t',type:'QCM',label:'Connaissances',score:0,max:1,weight:1,comment:'Version A',questions:[{id:'q',label:'Que faut-il vérifier ?',score:0,max:1,answer:'Réponse donnée'}]}]};
   state.employees=[{id:'e',nom:'TEST',prenom:'Exemple',matricule:'001',service:'Accueil',skills:[],baselineGrid:testGrid}];
   state.records=[{id:'r',employeeId:'e',courseId:'F01',decision:'Proposée',evaluations:{},attendance:{}}];employeeForm('e',true);`,ctx);
 const form=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);
 assert.match(form,/Ajouter une trame de critères/);assert.match(form,/Niveau attendu au poste/);assert.match(form,/Niveau observé/);assert.match(form,/Mise en situation réelle/);assert.match(form,/Que faut-il vérifier/);assert.match(form,/Points obtenus/);assert.match(form,/N\/O · Non évalué/);assert(!form.includes('<script>Critère</script>'));
 const report=vm.runInContext("assessmentReportHTML(testGrid)",ctx);assert.match(report,/10 \/ 20/);assert.match(report,/0 \/ 20/);assert.match(report,/À développer/);assert.match(report,/Réponse donnée/);assert(!report.includes('<script>Critère</script>'));
 vm.runInContext("openEvaluation('r','initial')",ctx);assert.match(vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx),/Grille d’évaluation individuelle/);
 vm.runInContext("authUser.role='collaborateur';openEvaluation('r','initial')",ctx);assert.match(vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx),/<fieldset disabled/);
});
test('interface export : les grilles du bilan et des formations figurent dans une feuille Excel dédiée',async()=>{
 const ctx=await interfaceContext();vm.runInContext(await readFile(new URL('../web/assets/xlsx.full.min.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(`state=blankState();state.employees=[{id:'e',matricule:'001',nom:'TEST',prenom:'Exemple',service:'Accueil',skills:[],baselineGrid:{version:1,criteria:[{id:'c',category:'Prérequis du poste',label:'Critère initial',expected:3,level:null,weight:1,comment:'Pas encore observé',action:''}],tests:[]}}];XLSX.writeFile=(book,name)=>{exportedAssessment=book;};evaluationExport();`,ctx);
 assert.equal(vm.runInContext("XLSX.utils.sheet_to_json(exportedAssessment.Sheets['Grilles individuelles'])[0].libelle",ctx),'Critère initial');
 assert.equal(vm.runInContext("XLSX.utils.sheet_to_json(exportedAssessment.Sheets['Grilles individuelles'])[0].niveau",ctx),'N/O');
});
test('Accès au pilotage et espace manager selon le compte connecté',async()=>{
 const ctx=await interfaceContext();
 const run=source=>vm.runInContext(source,ctx);
 run("state=blankState();state.employees=[{id:'e1',nom:'EXEMPLE',prenom:'Anne',service:'Accueil',matricule:'1',skills:[]}];authUser={role:'admin',academy:true};location.hash='#academy';");
 assert.equal(run("route().view"),'academy');
 assert.match(run('dashboardView()'),/Pilotage et reporting/);
 assert.match(run("academyView('access')"),/Accueil/);
 assert.match(run("academyView('week')"),/Actions correctives engagées/);
 assert.match(run("academyView('archive')"),/Historique des transmissions/);
 for(const role of ['manager','direction','dch','admin','academie','collaborateur']){
  run("authUser={role:'"+role+"'};dashboardRole='academie';location.hash='#academy/week'");
  assert.equal(run("route().view"),'dashboard');assert.equal(run("academyView('week')"),'');
  run("location.hash='#services'");assert.equal(run('route().view'),role==='manager'?'services':'dashboard');
  if(role==='manager'){assert.match(run('managerServices()'),/EXEMPLE/);assert.match(run('managerServices()'),/#employees\?service=Accueil/);}
 }
});
test('Utilisateurs et droits · visibilité et autorisation individuelle de suppression',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run("state=blankState();authUser={id:'a',role:'admin',academy:true};location.hash='#users'");
 assert.equal(run('route().view'),'users');assert.match(run("academyView('users')"),/Utilisateurs et droits/);
 for(const role of ['admin','dch','manager','direction','academie','collaborateur']){
  run("authUser={id:'u',role:'"+role+"',canDelete:false}");
  assert.equal(run('route().view'),'dashboard');assert.equal(run('rightsView()'),'');assert.equal(run('canDeleteEmployees()'),false);
 }
 run("authUser={role:'dch',canDelete:true}");assert.equal(run('canDeleteEmployees()'),true);
});
test('Réunions · registre réservé, feuille imprimable et contrôle des libellés',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run("authUser={role:'admin',academy:true};state=blankState();state.academyData={meetings:[{id:'1',theme:'Réunion <test>',start:'08:00',end:'09:30',date:'2025-01-02',minutes:90,participants:[{id:'p',lead:true,name:'Test <invité>',service:'CDL'}]}]}");
 assert.match(run("academyView('meetings')"),/Réunion &lt;test&gt;/);
 assert.match(run("meetingSheet(findMeeting('1'))"),/Signer/);
 const paper=run("meetingSheet(findMeeting('1'),true)");
 assert.match(paper,/1 h 30/);assert.match(paper,/Test &lt;invité&gt;/);assert.doesNotMatch(paper,/<button/);
 run('authUser={role:"manager"}');assert.equal(run("academyView('meetings')"),'');
});
test('Protocole · trois fiches cliquables, dates et accès en consultation',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run("authUser={role:'admin',academy:true};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Anne',matricule:'001',service:'Accueil',skills:[]}];state.records=[{id:'r1',employeeId:'e1',courseId:'F01',decision:'Validée',sessionId:null,evaluations:{},attendance:{}}]");
 assert.match(run("recordCard(state.records[0])"),/Avant · Diagnostic initial/);assert.match(run("recordCard(state.records[0])"),/J\+30 · Évaluation de l’efficacité/);
 assert.match(run("evaluationsView()"),/Suivis J\+30 à finaliser/);
 assert.match(run("protocolFields('initial',{})"),/Dysfonctionnement identifié/);
 assert.match(run("protocolFields('j0',{})"),/Appréciation du participant/);
 assert.match(run("protocolFields('manager',{})"),/Date de contrôle de l’action corrective/);
});
test('Notifications · groupes, filtres, échappement et ouverture directe du dossier ou de la fiche',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run("authUser={id:'a',role:'admin',academy:true};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Anne',matricule:'001',service:'Accueil',skills:[]}];state.records=[{id:'r1',employeeId:'e1',courseId:'F01',decision:'Validée',sessionId:null,evaluations:{},attendance:{}}];state.notifications=[{id:'n1',title:'Nouveau passeport',text:'<test>',view:'employees',targetId:'e1',category:'Salariés et dossiers',createdAt:'2026-12-17T10:00:00Z',readBy:[]},{id:'n2',title:'Évaluation mise à jour',text:'Diagnostic initial',view:'evaluations',targetId:'r1',stage:'initial',createdAt:'2026-12-17T09:00:00Z',readBy:['a']}]");
 let html=run('notificationsView()');assert.match(html,/Salariés et dossiers/);assert.match(html,/Évaluations et J\+30/);assert.match(html,/&lt;test&gt;/);assert.match(html,/Non lues \(1\)/);assert.match(html,/Tout effacer/);assert.match(html,/Effacer la sélection/);assert.match(html,/data-notice-select="n1"/);assert.match(html,/data-action="notification-delete" data-id="n2"/);
 run("selectedNotificationIds.add('n1');selectedNotificationIds.add('n2');noticeFilter='unread'");html=run('notificationsView()');assert.match(html,/Nouveau passeport/);assert.doesNotMatch(html,/Évaluation mise à jour/);assert.equal(run('selectedNotificationIds.size'),1);assert.match(html,/1 sélectionnée/);
 await run("openNotificationTarget(state.notifications[0])");assert.match(run("location.hash"),/employees\/e1/);
 await run("openNotificationTarget(state.notifications[1])");assert.equal(run('selectedEval'),'initial');assert.match(run("document.querySelector('#modal-body').innerHTML"),/Dysfonctionnement identifié/);
});
test('Pilotage opérationnel · accueil, organisation des rubriques et droits',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run("authUser={id:'a',role:'admin',academy:true};state=blankState();location.hash='#dashboard';render();");
 let html=run("document.querySelector('#main').innerHTML");
 assert.match(html,/Tableau de bord général/);assert.match(html,/Ronde rapide/);assert.match(html,/Importer les salariés/);
 assert.match(run("observationsView('grilles')"),/Socle commun/);assert.match(run("observationsView('grilles')"),/Critères techniques · Laboratoire/);run("opFilters.grids={grid:'legacy'}");assert.match(run("observationsView('grilles')"),/Ronde quotidienne/);run("delete opFilters.grids");assert.match(run("anomaliesView('actions')"),/Actions correctives/);
 assert.match(run("experienceView('google')"),/Google Business/);assert.match(run("formationsOpsView('micro')"),/Microformations/);
 assert.match(run("opEvaluationsView('j7')"),/Suivi J\+7/);assert.match(run("opReportingView()"),/transmettre/i);
 run("authUser={role:'manager'};location.hash='#observations';");
 assert.equal(run("route().view"),'dashboard');assert.equal(run("observationsView('grilles')"),'');
});
test('Pilotage V4.26 · onglet nominatif privé et bascule mot de passe saisi',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run("authUser={id:'a',role:'admin',academy:true};state=blankState();state.employees=[{id:'e1',nom:'MENGUE',prenom:'Test',matricule:'001',service:'Accueil',poste:'Agent',skills:[]}];state.academyData={operations:{observations:[{id:'o',date:'2025-12-15',service:'Accueil',facts:[{employeeId:'e1',kind:'Retard',time:'08:10',details:'Constat <test>'}]}],feedback:[{id:'f',date:'2025-12-15',employeeId:'e1',theme:'Accueil',sentiment:'Réclamation',summary:'Retour',service:'Accueil',status:'À examiner'}]}};location.hash='#employees/e1?tab=terrain';render()");
 let html=run("document.querySelector('#main').innerHTML");assert.match(html,/Observations et retours terrain/);assert.match(html,/Retard/);assert.match(html,/&lt;test&gt;/);assert.match(html,/experienc[e]\/f/);
 run("authUser={id:'m',role:'manager'};state.academyData=undefined;render()");
 html=run("document.querySelector('#main').innerHTML");assert.doesNotMatch(html,/Observations et retours terrain/);assert.doesNotMatch(html,/Constat &lt;test&gt;/);
 assert.match(run("field('Mot de passe','password','','password')"),/data-password-toggle/);
 assert.doesNotMatch(run("field('Nom','nom','','text')"),/data-password-toggle/);
});
test('Expérience patient : saisie libre, réouverture, recherche et affichage des prestataires',async()=>{
 const ctx=await interfaceContext(),run=source=>vm.runInContext(source,ctx);
 run(`authUser={id:'a',role:'admin',academy:true};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Agent',matricule:'01',service:'Accueil',skills:[]}];state.academyData={operations:{feedback:[{id:'f1',date:'2025-12-15',channel:'WhatsApp',service:'Accueil',theme:'Autre',sentiment:'Réclamation',status:'À examiner',severity:'Modérée',summary:'Retour anonyme',manualPersonName:'Exemple <Prestataire>',manualPersonRole:'Technicien',manualPersonOrganization:'Société ABC',updatedAt:'2025-12-15T09:00:00Z'}]}};`);
 const blank=run("opFeedbackPersonField({})");
 assert.match(blank,/Saisie manuelle – prestataire \/ autre/);assert.match(blank,/data-feedback-manual hidden/);assert.match(blank,/name="manualPersonName"[^>]*disabled/);
 const saved=run("opFeedbackPersonField(opItems('feedback')[0])");
 assert.match(saved,/data-feedback-employee hidden/);assert.match(saved,/name="manualPersonName"[^>]*value="Exemple &lt;Prestataire&gt;"[^>]*required/);assert.match(saved,/Société ABC/);
 assert.match(run("opDetails('feedback','f1')"),/Exemple &lt;Prestataire&gt;/);assert.match(run("opDetails('feedback','f1')"),/Société ABC/);
 run("opFilters.feedback={q:'societe abc'}");assert.match(run("experienceView()"),/Exemple &lt;Prestataire&gt;/);
 run("opFilters.feedback={q:'introuvable'}");assert.doesNotMatch(run("experienceView()"),/Exemple &lt;Prestataire&gt;/);
 run("authUser={role:'manager'}");assert.equal(run("experienceView()"),'');
});
test('Activités de formation : affichage multi-modules et rattachement sans écrasement',async()=>{
 const ctx=await interfaceContext(),run=source=>vm.runInContext(source,ctx);
 run(`authUser={id:'a',role:'admin',academy:true};state=blankState();state.sessions=[{id:'s',courseId:'F01',status:'Réalisée',occurrences:[{id:'o',date:'2025-12-15',start:'08:00',end:'09:00'}],trainer:'Test'},{id:'s2',courseId:'F02',status:'Planifiée',occurrences:[{id:'o2',date:'2025-12-16',start:'09:00',end:'10:00'}],trainer:'Test'}];state.academyData={operations:{plans:[{id:'p',date:'2025-12-15',service:'Accueil',title:'Atelier combiné',type:'Formation',minutes:90,objective:'Pratique',status:'Planifiée',modules:[{courseId:'F01',sessionId:'s'},{courseId:'F02',sessionId:''},{manualTitle:'Module local <test>'}],updatedAt:'2025-12-15T09:00:00Z'}]}};`);
 const form=run("opPlanModuleField(opItems('plans')[0])");
 assert.match(form,/Ajouter un module/);assert.match(form,/Autre module – saisie manuelle/);assert.match(form,/Créer dans le catalogue/);assert.match(form,/Module local &lt;test&gt;/);
 assert.equal((form.match(/data-plan-module>/g)||[]).length,3);
 const detail=run("opDetails('plans','p')");assert.match(detail,/Modules de formation \(3\)/);assert.match(detail,/Planifier ce module/);assert.match(detail,/Ouvrir la session/);
 let v=run("opPlanSessionValue(opItems('plans')[0],'F02','s2','Planifiée','Test','2025-12-16')");
 assert.equal(v.modules.length,3);assert.equal(v.modules[0].sessionId,'s');assert.equal(v.modules[1].sessionId,'s2');assert.equal(v.modules[2].manualTitle,'Module local <test>');assert.equal(v.status,'Planifiée');assert.equal(v.date,'2025-12-15');
});
test('Activité : public et objectifs distincts, feuille d’émargement individuelle',async()=>{
 const ctx=await interfaceContext(),run=source=>vm.runInContext(source,ctx);
 run(`authUser={id:'a',role:'admin',academy:true};state=blankState();state.employees=[{id:'e',nom:'Test',prenom:'Exemple',poste:'Technicien laboratoire',service:'Laboratoire',matricule:'001'}];state.academyData={operations:{plans:[{id:'p',date:'2025-12-15',service:'Laboratoire',title:'Qualité',trainer:'Formateur test',type:'Formation',minutes:90,objective:'Rigueur',audience:'Techniciens laboratoire',specificObjectives:'Suivre la procédure',behavioralObjectives:'Signaler les erreurs',status:'Planifiée',modules:[],attendanceParticipants:[{id:'r',name:'Exemple Test',employeeId:'e',service:'Laboratoire'}],updatedAt:'2025-12-15T09:00:00Z'}]}};`);
 const form=run("trainingObjectiveFields(opItems('plans')[0])");
 assert.match(form,/Public cible/);assert.match(form,/Objectif général/);assert.match(form,/Objectifs pédagogiques spécifiques/);assert.match(form,/Objectifs comportementaux/);assert.match(form,/Suivre la procédure/);
 const detail=run("opDetails('plans','p')");assert.match(detail,/Signaler les erreurs/);assert.match(detail,/Ouvrir la feuille d’émargement/);
 let sheet=run("opPlanAttendanceSheet(opItems('plans')[0])");assert.match(sheet,/Exemple Test/);assert.match(sheet,/Signer/);assert.match(sheet,/Ajouter des participants/);assert.match(sheet,/1 en attente/);
 run("opItems('plans')[0].attendanceParticipants[0].signature={id:'sig-test',at:'2025-12-15T09:00:00Z'}");
 sheet=run("opPlanAttendanceSheet(opItems('plans')[0])");assert.match(sheet,/signature=sig-test/);assert.match(sheet,/Présences validées/);assert.match(sheet,/1 présence\(s\) validée\(s\)/);assert.doesNotMatch(sheet,/>Signer<\/button>/);
});

test('Interface invitations · bouton visible uniquement à l’Académie, sélection du salarié et profils',async()=>{
 const ctx=await interfaceContext();const run=source=>vm.runInContext(source,ctx);
 run("authUser={role:'admin',academy:true};state=blankState();state.employees=[{id:'e1',nom:'NOM',prenom:'Prénom',matricule:'M001',email:'agent@example.test',service:'Accueil',skills:[]}];");
 assert.match(run('rightsView()'),/Nouvel utilisateur/);assert.match(run('rightsView()'),/Invités · en attente/);
 run(`document.querySelector('#rights-form').elements={profile:{value:''},scope:{value:'employees'},employeeId:{value:'',innerHTML:''},fullName:{value:''},email:{value:''},superAccess:{},remove:{}};inviteRights();`);
 const html=run("document.querySelector('#modal-body').innerHTML");
 assert.match(html,/Envoyer l’invitation/);assert.match(html,/M001/);assert.match(html,/Direction/);assert.match(html,/Manager/);assert.match(html,/Accueil/);assert.doesNotMatch(html,/name="password"/);
 run("document.querySelector('#rights-form').elements.employeeId.value='e1';document.querySelector('#rights-form').elements.employeeId.onchange();");
 assert.equal(run("document.querySelector('#rights-form').elements.email.value"),'agent@example.test');
 assert.equal(run("document.querySelector('#rights-form').elements.fullName.value"),'Prénom NOM');
 run("document.querySelector('#rights-form').elements.profile.value='manager';document.querySelector('#rights-form').elements.profile.onchange();");
 assert.equal(run("document.querySelector('#rights-manager').hidden"),false);
 run("authUser={role:'dch',academy:false};");assert.equal(run('rightsView()'),'');
});

test('Formateurs : référentiels de spécialités et services, sélection existante et option libre',async()=>{
 const ctx=await interfaceContext();
 vm.runInContext(`authUser={role:'admin',academy:true};state=blankState();state.employees=[{id:'e',nom:'TEST',prenom:'Agent',service:'Radiologie spécialisée',poste:'Technicien radiologie',skills:[]}];`,ctx);
 const specialties=vm.runInContext("opTrainerField('specialty','Expertise / spécialité','Expertise historique',true)",ctx);
 assert.match(specialties,/<select name="specialtyChoice" required>/);
 assert.match(specialties,/Technicien radiologie/);assert.match(specialties,/Expertise historique" selected/);assert.match(specialties,/Autre · saisir manuellement/);assert.match(specialties,/name="specialty"[^>]*disabled/);
 const units=vm.runInContext("opTrainerField('organization','Service / organisme','Organisme externe XYZ')",ctx);
 assert.match(units,/<select name="organizationChoice"/);assert.match(units,/Radiologie spécialisée/);assert.match(units,/Organisme externe XYZ" selected/);assert.match(units,/data-trainer-manual="organization" hidden/);
});

test('Calendrier : les dates ouvrent le programme et une attestation quotidienne contient plusieurs modules',async()=>{
 const ctx=await interfaceContext(),run=s=>vm.runInContext(s,ctx);
 run(`authUser={role:'admin',academy:true};state=blankState();
 state.employees=[{id:'e',prenom:'Exemple',nom:'TEST',service:'Accueil',matricule:'001',skills:[]}];
 calendarMonth='2026-01';calendarMode='month';for(const [i,courseId] of ['F01','F02'].entries()){
 const id='s'+i,o='o'+i;state.sessions.push({id,courseId,trainer:'Formateur',location:'Salle',status:'Réalisée',mode:'Présentiel',occurrences:[{id:o,date:'2026-01-05',start:i?'10:00':'08:00',end:i?'11:00':'10:00'}]});
 state.records.push({id:'r'+i,employeeId:'e',courseId,sessionId:id,decision:'Validée',attendance:{[o]:'Présent'},evaluations:{}});
 }`);
 const calendar=run('planningView()');
 assert.match(calendar,/data-action="calendar-day" data-date="2026-01-05"/);
 assert.match(calendar,/Ouvrir le programme du/);
 run("openPlanningDay('2026-01-05')");
 const html=run("document.querySelector('#modal-body').innerHTML");
 assert.match(html,/F01/);assert.match(html,/F02/);assert.match(html,/Ajouter une formation ce jour/);assert.match(html,/Attestations de la journée/);
 const cert=run("dailyCertificateHTML(dayCertificates('2026-01-05')[0])");
 assert.match(cert,/Exemple TEST/);assert.match(cert,/F01/);assert.match(cert,/F02/);assert.match(cert,/3 h 00/);assert.match(cert,/Durée totale attestée/);
 assert.equal((cert.match(/class="cert-preview daily-cert"/g)||[]).length,1);
});

test('Émargement : corrections dans la feuille, retrait réversible et impression sans commandes',async()=>{
 const ctx=await interfaceContext();
 vm.runInContext(`authUser={role:'academie'};state=blankState();sheet={theme:'Qualité',date:'2026-01-01',start:'08:00',end:'10:00',minutes:120,status:'Réalisée',trainer:'Académie',provider:'',services:['Laboratoire'],signed:0,present:1,rows:[{name:'Test Exemple',service:'Laboratoire',attendance:'Présent'}],removedRows:[]};`,ctx);
 let html=vm.runInContext('acSheet(sheet,0)',ctx);
 assert.match(html,/Modifier<\/button>/);assert.match(html,/Retirer<\/button>/);assert.match(html,/Réinitialiser la feuille/);assert.match(html,/Retirer la feuille/);
 vm.runInContext("sheet.removedRows=sheet.rows;sheet.rows=[];sheet.present=0;",ctx);
 html=vm.runInContext('acSheet(sheet,0)',ctx);assert.match(html,/Participants retirés/);assert.match(html,/Réintégrer/);
 html=vm.runInContext('acSheet(sheet,0,true)',ctx);assert.doesNotMatch(html,/Réintégrer|Retirer la feuille|Réinitialiser la feuille/);
});

test('Planification : autres inscriptions signalées sans bloquer le même jour, dérogation explicite pour le chevauchement',async()=>{
 const ctx=await interfaceContext(),run=s=>vm.runInContext(s,ctx);
 run(`authUser={role:'admin',academy:true};state=blankState();
 state.employees=[{id:'e',prenom:'Exemple',nom:'TEST',service:'Accueil',matricule:'001',skills:[]}];
 state.sessions=[{id:'s',courseId:'F01',status:'Confirmée',occurrences:[{id:'o',date:'2026-01-05',start:'08:00',end:'10:00'}]}];
 state.records=[{id:'r',employeeId:'e',courseId:'F01',sessionId:'s',decision:'Validée',attendance:{o:'À renseigner'},evaluations:{}}];
 mods=[{courseId:'F02',occ:[{id:'new',date:'2026-01-05',start:'10:00',end:'11:00'}]}];`);
 let issues=run("sessionRegistrationIssues(mods,['e'],'','Planifiée')");
 assert.equal(issues.length,1);assert.equal(issues[0].collisions.length,0);assert.equal(issues[0].repeated,false);
 assert.match(run("sessionRegistrationNotice(sessionRegistrationIssues(mods,['e'],'','Planifiée'))"),/Plusieurs formations le même jour sont autorisées/);
 run("mods[0].occ[0].start='09:00'");
 issues=run("sessionRegistrationIssues(mods,['e'],'','Planifiée')");assert.equal(issues[0].collisions.length,1);
 assert.match(run("sessionRegistrationNotice(sessionRegistrationIssues(mods,['e'],'','Planifiée'))"),/chevauchement/);
 run("mods[0].occ[0].start='10:00';mods[0].courseId='F01'");
 assert.equal(run("sessionRegistrationIssues(mods,['e'],'','Planifiée')[0].repeated"),true);
});
test('Attestations : participants manuels sans matricule, PDF individuel et groupé, présence complète requise',async()=>{
 const ctx=await interfaceContext(),run=s=>vm.runInContext(s,ctx);
 run(`authUser={role:'admin',academy:true};state=blankState();state.sessions=[{id:'s1',courseId:'F01',trainer:'Formateur',location:'Salle',mode:'Présentiel',status:'Réalisée',occurrences:[{id:'o1',date:'2026-01-05',start:'08:00',end:'10:00'}],manualParticipants:[
 {id:'guest1',prenom:'Tom',nom:'INVITE',service:'Prestataire',matricule:'',attendance:{o1:'Présent'}},
 {id:'guest2',prenom:'Ana',nom:'ABSENTE',service:'Externe',matricule:'',attendance:{o1:'Absent'}},
 {id:'guest3',prenom:'Sam',nom:'RETIRÉ',service:'Externe',matricule:'',attendance:{o1:'Retiré'}}]}];`);
 assert.equal(run('state.employees.length'),0);assert.equal(run('groupCertificateEntries(state.sessions[0]).length'),1);
 const html=run('certificatesView()');assert.match(html,/Tom INVITE/);assert.match(html,/Hors passeport/);assert.match(html,/data-action="manual-certificate-open"/);assert.doesNotMatch(html,/Ana ABSENTE|Sam RETIRÉ/);
 const cert=run('certificateEntryHTML(groupCertificateEntries(state.sessions[0])[0])');assert.match(cert,/Tom INVITE/);assert.match(cert,/Prestataire/);assert.match(cert,/WA-M-/);assert.doesNotMatch(cert,/Matricule <strong>|figure dans le passeport individuel/);
 assert.doesNotMatch(run("groupSessionActions(state.sessions[0],[])"),/data-action="group-internal-pdf"[^>]*disabled/);
 run("filters.certificate='Invité'");assert.match(run('certificatesView()'),/Tom INVITE/);
 run("state.sessions[0].externalTraining=true;state.sessions[0].provider='Organisme'");assert.match(run("groupSessionActions(state.sessions[0],[])"),/Attestations des participants hors passeport/);
 assert.equal(run("sessionGuestChoices(['2026-01-05'],'')[0].id"),'guest2');
 assert.match(run("sessionManualRow(sessionGuestChoices(['2026-01-05'],'').find(p=>p.id==='guest1'),true)"),/data-person-id="guest1"/);
 run("state.sessions[0].status='Confirmée'");assert.equal(run('groupCertificateEntries(state.sessions[0]).length'),0);
});

test('Planification : option de module hors catalogue sur chaque ligne, titre obligatoire et réutilisation',async()=>{
 const ctx=await interfaceContext(),run=s=>vm.runInContext(s,ctx);
 run("authUser={role:'admin',academy:true};state=blankState();occ=[{id:'o',date:'2026-01-05',start:'08:00',end:'09:00'}];");
 let html=run("sessionModuleRow('F01',occ)");
 assert.match(html,/Autre module \/ formation — saisie manuelle/);
 assert.match(html,/data-session-manual-course hidden/);
 assert.match(html,/name="manualCourseTitle"[^>]*disabled/);
 html=run("sessionModuleRow(SESSION_MANUAL_COURSE,occ,true,courses(),{title:'Module <libre>',audience:'Laboratoire'})");
 assert.match(html,/name="manualCourseTitle"[^>]*value="Module &lt;libre&gt;" required/);
 assert.match(html,/Public cible et objectifs/);assert.match(html,/name="manualCourseAudience"[^>]*value="Laboratoire"/);
 run("freeCourse=WalyahExperience.planningCourse('HC-1234567890ABCDEF',{title:'Module local'});state.courses.push(freeCourse);");
 html=run("sessionModuleRow(freeCourse.id,occ)");assert.match(html,/Hors catalogue · HC-1234567890ABCDEF · Module local/);
 assert.match(html,/value="HC-1234567890ABCDEF" selected/);
 assert.match(run("catalogueView()"),/Hors catalogue · référentiel à compléter/);
 run("state.sessions=[{id:'sfree',courseId:freeCourse.id,status:'Confirmée',occurrences:occ}];plan={modules:[{courseId:'F01',sessionId:'',manualTitle:''},{courseId:'',sessionId:'',manualTitle:'Module local'}]};");
 const value=run("opPlanSessionValue(plan,freeCourse.id,'sfree','Confirmée','Formateur','2026-01-05')");
 assert.equal(value.modules.length,2);assert.equal(value.modules[1].courseId,'HC-1234567890ABCDEF');assert.equal(value.modules[1].sessionId,'sfree');assert.equal(value.modules[1].manualTitle,'');
});

test('module individuel : annulation réservée à l’Académie, motif et archive dans le passeport',async()=>{
 const ctx=await interfaceContext();
 vm.runInContext(`authUser={role:'admin',academy:true};state=blankState();
 state.employees=[{id:'e',nom:'TEST',prenom:'Agent',matricule:'M1',service:'Accueil',skills:[]}];
 state.records=[{id:'r',employeeId:'e',courseId:'F01',decision:'Proposée',attendance:{},evaluations:{},createdDate:'2025-01-02'}];
 `,ctx);
 assert.match(vm.runInContext('recordCard(state.records[0])',ctx),/Annuler le module/);
 vm.runInContext("openRecordCancellation('r')",ctx);
 const modal=vm.runInContext("document.querySelector('#modal-body').innerHTML",ctx);assert.match(modal,/Motif de l’annulation/);assert.match(modal,/required/);assert.match(modal,/Confirmer l’annulation/);
 vm.runInContext(`state.academyData={cancelledTrainings:[{employeeId:'e',courseTitle:'Module test',reason:'<erreur>',at:'2026-12-21T10:00:00Z',actorName:'Académie',record:state.records[0]}]};employeeTab='history';`,ctx);
 assert.match(vm.runInContext("employeeView('e')",ctx),/Modules annulés · 1/);assert.match(vm.runInContext("employeeView('e')",ctx),/&lt;erreur&gt;/);
 vm.runInContext("authUser={role:'manager',academy:false}",ctx);assert.doesNotMatch(vm.runInContext('recordCard(state.records[0])',ctx),/Annuler le module/);assert.equal(vm.runInContext("cancelledTrainingHistory('e')",ctx),'');
});

test('navigation : rubriques et recherche limitées aux droits du profil',async()=>{
 const ctx=await interfaceContext(),run=s=>vm.runInContext(s,ctx);
 run("state=blankState();state.employees=[{id:'e1',matricule:'T-7',nom:'DUPONT',prenom:'Adèle',service:'Accueil',skills:[]}];");
 for(const role of ['admin','dch','academie','manager','direction','collaborateur','super']){
  run("authUser="+JSON.stringify({role:role==='super'?'admin':role,academy:role==='super'})+";");
  const paths=run("workspaceGroups().flatMap(g=>g.links.map(([p])=>p))"),allowed=run('allowedNav().map(n=>n[0])');
  assert.equal(new Set(paths).size,paths.length);
  for(const p of paths)assert(allowed.includes(p.split('/')[0]),role+' : '+p);
  for(const p of allowed.filter(p=>!['messages','notifications','users'].includes(p)))assert(paths.some(path=>path.split('/')[0]===p),role+' : '+p);
  assert.equal(run("quickResults('adele dupont').includes('#employees/e1')"),role!=='direction');
  assert.equal(run("quickResults('utilisateurs').includes('#academy/users')"),role==='super');
  assert.equal(run("quickResults('examiner').includes('#imports')"),allowed.includes('imports'));
  assert(!run("workspaceNavigation('dashboard').primary").includes('#notifications'));
  assert(run("quickResults('F01')").includes('data-find-course="F01"'));
 }
 assert.equal(run("workspaceGroups().length"),8);
 assert.match(run("workspaceNavigation('dashboard').primary"),/href="#pms"/);
 assert.match(run("workspaceNavigation('pms').primary"),/href="#pms" class="active"/);
 assert.equal(run("workspacePath('academy','register')"),'academy/register');
 assert.equal(run("workspacePath('dashboard','services')"),'dashboard/formation');
 assert.match(run("workspaceNavigation('academy','register').secondary"),/href="#academy\/register" aria-current="page"/);
 assert.match(run("workspaceNavigation('formations','trainer:42').secondary"),/href="#formations\/trainers" aria-current="page"/);
 assert.match(run("opQuick()"),/data-action="session-new"/);
 assert(!run("opQuick()").includes('data-k="plans"'));
 assert(!run("academyView('access')").includes('data-action="session-new"'));
 assert(run("academyView('register')").includes('data-action="session-new"'));
 run("openCourse('F01')");assert.match(run("document.querySelector('#modal-body').innerHTML"),/data-action="session-new" data-course="F01"/);
 run("filters.planningCourse='F01'");assert.match(run('planningView()'),/data-reset-list/);
 run("filters.planningCourse=''");assert(!run('planningView()').includes('data-reset-list'));
});


test('rapport déjà transmis : réédition des actions effectuées, ancienne version conservée et export courant',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run(`authUser={id:'a',role:'admin',academy:true};state=blankState();state.academyData={operations:{actions:[],reports:[]}};opWeek='2025-12-15';
 const originalModel=opModel().operationalSummary(state,today(),opWeek,courses());const originalBody=opModel().reportBody(originalModel,'Note sauvegardée',['anomalies','notes']);
 state.academyData.operations.reports.push({id:'r',start:'2025-12-15',end:'2025-12-21',createdAt:'2025-12-16T12:00:00Z',body:originalBody,sections:['anomalies','notes'],notes:'Note sauvegardée'});
 state.academyData.operations.actions.push({id:'a',service:'Laboratoire',type:'Formation',status:'Réalisée',completedDate:'2025-12-16',title:'Détail privé',owner:'Personne privée',evidence:'Preuve privée'});`);
 const view=run("opReportingView('report:r')");assert.match(view,/Rapport opérationnel actualisé/);assert.match(view,/Actions effectuées : 1/);assert.match(view,/Laboratoire · Formation \(1\)/);assert.match(view,/Version initialement transmise/);assert.match(view,/Actions effectuées : 0/);assert.match(view,/Note sauvegardée/);assert(!view.includes('Personne privée'));
 run("printHTML=(html)=>{globalThis.printedReport=html};opPrintReport('r')");assert.match(run('printedReport'),/Actions effectuées : 1/);assert.doesNotMatch(run('printedReport'),/Actions effectuées : 0/);
 assert.equal(run("state.academyData.operations.reports[0].body===originalBody"),true);
});


test('Nouveau cycle : grille par service, formulaire du manager, synthèse et protection de l’ancien PMS',async()=>{
 const ctx=await interfaceContext(),run=x=>vm.runInContext(x,ctx);
 run("authUser={id:'m',role:'manager',readOnly:true};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',matricule:'001',skills:[],service:'Imagerie'}];");
 assert.match(run("pmsView()"),/Nouvelle évaluation de performance/);
 assert.match(run("pmsView()"),/Couverture du cycle/);
 let html=run("pmsCycleForm(WalyahExperience.newPmsCycle('Imagerie'),'e1')");
 assert.match(html,/Aptitudes métier/);assert.match(html,/Transparence/);assert.match(html,/Excellence clinique/);assert.match(html,/Parcours patient/);
 assert.equal((html.match(/data-criterion=/g)||[]).length,42);
 assert.match(html,/N\/O/);assert.match(html,/Plan individuel de développement/);
 assert.equal(run("pmsCanWrite({metrics:[]})"),false);
 assert.equal(run("pmsCanWrite({performanceCycle:WalyahExperience.newPmsCycle('Imagerie')})"),true);
 assert.equal(run("pmsCanValidate()"),false);
});

test('V4.53 : grille détaillée et besoins de formation réservés au périmètre Académie',async()=>{
 const ctx=await interfaceContext(),run=code=>vm.runInContext(code,ctx);
 run(`authUser={id:'a',role:'admin',academy:true};state=blankState();opWeek='2026-12-23';state.academyData={operations:{observations:[{id:'obs1',date:'2026-12-23',type:'Diagnostic initial',service:'Laboratoire',title:'Observation fictive',gridId:'preset-service-laboratoire',checks:[{label:'Contrôle la concordance identité, prescription et identifiants du prélèvement',result:'Non conforme',comment:'Fictif'}]}]}};`);
 const cards=run("observationsView('grilles')");
 assert.match(cards,/40 critères/);assert.match(cards,/Imprimer \/ PDF/);
 const html=run("observationsView('besoins')");
 assert.match(html,/Vigilance prioritaire/);assert.match(html,/Dernier constat/);assert.match(html,/obs1/);assert.match(html,/Préparer une formation/);
 run("opFilters.needs={service:'Accueil'}");assert.match(run("observationsView('besoins')"),/Aucun écart enregistré/);
 run("authUser={role:'manager'}");assert.equal(run("observationsView('besoins')"),'');
});

test('Habilitations : calendrier global, notifications, actions et identité par profil',async()=>{
 const ctx=await interfaceContext(),run=s=>vm.runInContext(s,ctx);
 for(const role of ['manager','admin','academie']){
  run(`authUser={id:'x',name:'Test',email:'test@example.test',role:'${role}',academy:false};state=blankState();location.hash='#planning';`);
  assert.equal(run('route().view'),'dashboard');
  assert(!run('allowedNav().some(n=>n[0]==="notifications")'));
  const html=run('dashboardView()');assert(!html.includes('Voir le calendrier'));assert(!html.includes('Prochaines séances'));assert(!html.includes('Demandes de formation'));
  run('showWorkspace()');assert(!run("document.querySelector('.top-actions').innerHTML").includes('aria-label="Notifications"'));
 }
 run("authUser={id:'d',role:'direction'};state=blankState();state.analytics={calendar:[{date:'2026-12-30',start:'09:00',end:'10:00',courseId:'F01',title:'Formation A',status:'Planifiée',participants:2}]};calendarMonth='2026-12';location.hash='#planning';");
 assert.equal(run('route().view'),'planning');const direction=run('planningView()');assert(direction.includes('Formation A'));assert(!direction.includes('Nouvelle session'));assert(!direction.includes('Filtrer le planning par salarié'));
 for(const role of ['dch','admin','academie']){
  run(`authUser={id:'x',name:'Test',email:'test@example.test',role:'${role}',academy:false};state=blankState();`);
  const html=run('settingsView()');assert(html.includes('fieldset disabled'));assert(!html.includes('Journal des modifications'));assert(!html.includes('Enregistrer les paramètres'));
 }
 run("authUser={id:'a',role:'admin',academy:true};state=blankState();");
 const settings=run('settingsView()');assert(settings.includes('Journal des modifications'));assert(settings.includes('Enregistrer les paramètres'));
 assert(run('allowedNav().some(n=>n[0]==="planning")'));assert(run('allowedNav().some(n=>n[0]==="notifications")'));
});

test('Fiches G1/G3 : critères métier distincts, preuve, calcul, plan et choix du pôle',async()=>{
 const ctx=await interfaceContext(),run=x=>vm.runInContext(x,ctx);
 run("authUser={id:'m',role:'manager',readOnly:true};state=blankState();state.employees=[{id:'e1',nom:'TEST',prenom:'Exemple',matricule:'001',skills:[],service:'G3',poste:'Agent accueil et facturation'},{id:'e2',nom:'EXEMPLE',prenom:'Test',matricule:'002',skills:[],service:'G1',poste:'Agent accueil et facturation'}];");
 const g3=run("pmsCycleForm(WalyahExperience.newPmsCycle(emp('e1')),'e1',true)");
 const g1=run("pmsCycleForm(WalyahExperience.newPmsCycle(emp('e2')),'e2',true)");
 assert.match(g3,/Bons de laboratoire/);assert.doesNotMatch(g3,/Planning des spécialistes/);
 assert.match(g1,/Planning des spécialistes/);assert.doesNotMatch(g1,/Bons de laboratoire/);
 assert.equal((g3.match(/data-criterion=/g)||[]).length,30);assert.equal((g1.match(/data-criterion=/g)||[]).length,31);
 assert.match(g3,/Résultat global de la fiche/);assert.match(g3,/Tâche non confiée/);assert.match(g3,/Points forts/);assert.match(g3,/Prochain point/);assert.match(g3,/Commentaire du collaborateur/);
 assert.equal(run("pmsCanValidate()"),false);
});

test('PMS : tous les salariés d’un service y compris ceux qui n’ont pas encore de bilan',async()=>{
 const ctx=await interfaceContext(),run=x=>vm.runInContext(x,ctx);
 run(`authUser={id:'m',role:'manager',readOnly:true};state=blankState();
 state.employees=[{id:'a',nom:'ALPHA',prenom:'Test',matricule:'001',service:'G3',poste:'Agent accueil',skills:[]},{id:'b',nom:'BETA',prenom:'Test',matricule:'002',service:' g3 ',poste:'Agent accueil',skills:[]},{id:'c',nom:'GAMMA',prenom:'Test',matricule:'003',service:'G1',skills:[]},{id:'d',nom:'DELTA',prenom:'Test',matricule:'004',service:'',skills:[]}];
 state.pmsReviews=[{id:'r1',employeeId:'a',periodStart:'2026-12-01',periodEnd:'2026-12-20',status:'Brouillon',trainingWeight:null,metrics:[],comments:'',reviewNote:'',performanceCycle:WalyahExperience.newPmsCycle(state.employees[0])}];`);
 let html=run('pmsView()');assert.match(html,/Collaborateurs par service/);assert.match(html,/ALPHA/);assert.match(html,/BETA/);assert.match(html,/GAMMA/);assert.match(html,/DELTA/);
 run("filters.pmsService='G3';filters.pmsStatus='Validé';");
 html=run('pmsView()');assert.match(html,/ALPHA/);assert.match(html,/BETA/);assert.doesNotMatch(html,/GAMMA|DELTA/);assert.match(html,/Reprendre le brouillon/);assert.match(html,/Aucun bilan/);assert.match(html,/data-employee="b"/);assert.match(html,/#pms\/employee:a/);assert.equal(run('pmsRows().length'),0);
 html=run("pmsView('employee:a')");assert.match(html,/ALPHA/);assert.match(html,/#pms\/r1/);assert.doesNotMatch(html,/BETA|GAMMA/);
 assert.match(run("pmsView('employee:absent')"),/ne fait pas partie de votre périmètre/);
 run("filters.pmsService='__pms_unassigned__'");html=run('pmsView()');assert.match(html,/DELTA/);assert.doesNotMatch(html,/ALPHA|BETA|GAMMA/);
 run("authUser={role:'admin',academy:false};state.pmsEmployeeIds=['a'];filters.pmsService='';filters.pmsStatus='';");
 html=run('pmsView()');assert.match(html,/ALPHA/);assert.doesNotMatch(html,/BETA|GAMMA|DELTA/);assert.match(run("pmsView('employee:b')"),/ne fait pas partie de votre périmètre/);
 run("authUser={role:'direction'};");assert.doesNotMatch(run('pmsView()'),/ALPHA|BETA|GAMMA|DELTA|Collaborateurs par service/);
});
