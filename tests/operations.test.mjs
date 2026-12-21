import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument,visibleDocument,actorFor,official} from '../netlify/lib/domain.mjs';
import {applyOperationalCommand,operationalSummary,analyzeFeedback,trainingFollowups,opsData,planModules} from '../shared/operations.mjs';
const day='2025-12-15',academy={id:'a',role:'admin',academy:true,name:'Academy',email:'a@example.test'};
const model=(doc,collection,value,id='')=>applyOperationalCommand(doc,{action:'ops-save',collection,value,id},academy,day,{id:'id'+Math.random(),at:'2025-12-15T09:00:00Z'},official);
const obs={date:day,type:'Ronde quotidienne',service:'Accueil',job:'Accueil',title:'Contrôle des consignes',notes:'Constat non nominatif',gridId:'preset-round',checks:[{label:'Posture',result:'Non conforme',comment:'À revoir'}]};
const anomaly={date:day,service:'Accueil',theme:'Communication et posture',title:'Posture',description:'Écart constaté',severity:'Critique',owner:'Chef unité',status:'Ouverte',causeMethod:'5 pourquoi',cause:'Consignes non rappelées'};
const feedback={date:day,channel:'Google Business',service:'Accueil',theme:'Délais et rendez-vous',sentiment:'Réclamation',summary:'Attente signalée',severity:'Modérée',status:'À examiner'};
function training(doc){
 doc.employees=[{id:'e',nom:'TEST',prenom:'Agent',matricule:'1',service:'Accueil',skills:[]}];
 doc.sessions=[{id:'s',courseId:'F01',trainer:'Intervenant',mode:'Présentiel',location:'Salle',coordinator:'CDL',status:'Réalisée',occurrences:[{id:'o',date:'2025-12-08',start:'08:00',end:'09:00'}]}];
 doc.records=[{id:'r',employeeId:'e',sessionId:'s',courseId:'F01',decision:'Validée',attendance:{o:'Présent'},evaluations:{}}];
}
test('Socle : observation, origine, analyse causale, action, contrôle, clôture sans destruction',()=>{
 const d=emptyDocument();model(d,'grids',{name:'Grille spécifique',job:'Accueil',criteria:['Posture','Écoute']});assert.equal(opsData(d).grids.length,1);
 model(d,'observations',obs);const o=opsData(d).observations[0];
 assert.equal(o.checks[0].result,'Non conforme');assert.equal(o.createdBy,academy.id);
 model(d,'anomalies',{...anomaly,sourceKind:'observations',sourceId:o.id});const a=opsData(d).anomalies[0];assert.equal(a.sourceId,o.id);
 assert.throws(()=>model(d,'anomalies',{...a,status:'Clôturée',closure:'Contrôle'},a.id),/actions vérifiées/);
 model(d,'actions',{anomalyId:a.id,title:'Rappel posture',owner:'Référent',type:'Formation',due:day,status:'À faire'});
 const action=opsData(d).actions[0];
 assert.throws(()=>model(d,'actions',{...action,status:'Vérifiée'},action.id),/preuve/);
 model(d,'actions',{...action,status:'Vérifiée',evidence:'Contrôle effectué'},action.id);
 model(d,'anomalies',{...a,status:'Clôturée',closure:'Contrôle réalisé'},a.id);
 assert.equal(a.status,'Clôturée');assert.equal(opsData(d).actions[0].verifiedDate,day);
 assert.throws(()=>model(d,'actions',{...action,status:'En cours'},action.id),/Rouvrez/);
 const summary=operationalSummary(d,day,day);assert.equal(summary.observations,1);assert.equal(summary.anomalies,1);assert.equal(summary.open,0);assert.equal(summary.verified,1);assert.equal(summary.checked,1);assert.equal(summary.conform,0);
});
test('Expérience patient : validation, doublons, import atomique et rapports de période',()=>{
 const d=emptyDocument();model(d,'feedback',feedback);assert.throws(()=>model(d,'feedback',feedback),/déjà/);
 const next={...feedback,channel:'WhatsApp'},result=analyzeFeedback([feedback,next,next,{...next,date:'2025-02-31'}],opsData(d).feedback,day);
 assert.deepEqual(result.map(x=>x.status),['Doublon','Prêt','Doublon','À corriger']);
 const input={action:'ops-import-feedback',rows:[feedback,next,next]};applyOperationalCommand(d,input,academy,day,{id:'batch',at:day},official);
 assert.equal(opsData(d).feedback.length,2);
 const m=operationalSummary(d,day,day);assert.equal(m.feedback,2);assert.equal(m.complaints,2);assert.equal(m.byChannel.length,2);
 assert.throws(()=>applyOperationalCommand(d,input,{...academy,academy:false},day,{id:'bad',at:day},official),{status:403});
});
test('Retour patient : saisie manuelle, identité unique, modifications, aucune création de salarié',()=>{
 const d=emptyDocument();d.employees=[{id:'e1',nom:'TEST',prenom:'Agent',matricule:'01',service:'Accueil',skills:[]}];
 const external={...feedback,personMode:'manual',manualPersonName:'  Exemple Intervenant  ',manualPersonRole:'Technicien',manualPersonOrganization:'Prestataire ABC'};
 assert.throws(()=>model(d,'feedback',{...external,manualPersonName:'   '}),/nom et prénom/);
 assert.throws(()=>model(d,'feedback',{...external,employeeId:'e1'}),/une seule identité/);
 assert.throws(()=>model(d,'feedback',{...external,manualPersonName:'X'.repeat(151)}),/nom et prénom/);
 model(d,'feedback',external);
 const row=opsData(d).feedback[0];
 assert.equal(row.manualPersonName,'Exemple Intervenant');assert.equal(row.manualPersonRole,'Technicien');assert.equal(row.manualPersonOrganization,'Prestataire ABC');assert.equal(row.employeeId,'');assert.equal(d.employees.length,1);
 assert.equal(employeeOperationalHistory(d,'e1').length,0);
 assert(!JSON.stringify(operationalSummary(d,day,day)).includes('Exemple Intervenant'));
 model(d,'feedback',{...feedback,status:'Traité'},row.id);
 assert.equal(row.manualPersonName,'Exemple Intervenant');
 model(d,'feedback',{...feedback,personMode:'employee',employeeId:'e1',manualPersonName:'',manualPersonRole:'',manualPersonOrganization:''},row.id);
 assert.equal(row.manualPersonName,'');assert.equal(row.employeeId,'e1');assert.equal(employeeOperationalHistory(d,'e1').length,1);
 model(d,'feedback',{...external,employeeId:''},row.id);
 assert.equal(row.employeeId,'');assert.equal(row.manualPersonName,'Exemple Intervenant');assert.equal(d.employees.length,1);
});
test('Mini-plan, rattachement réel et J+7 distinct de J0/J+30',()=>{
 const d=emptyDocument();training(d);
 model(d,'plans',{date:day,service:'Accueil',title:'Rappel',type:'Microformation',minutes:15,objective:'Mise en situation',status:'Planifiée',courseId:'F01',sessionId:'s'});
 assert.equal(opsData(d).plans[0].sessionId,'s');
 assert.throws(()=>model(d,'plans',{date:day,service:'Accueil',title:'Rappel',type:'Microformation',minutes:15,objective:'Mise en situation',status:'Planifiée',courseId:'F02',sessionId:'s'}),/correspondre/);
 const j=trainingFollowups(d,day)[0];assert.equal(j.due,day);assert.equal(j.status,'À faire aujourd’hui');
 assert.throws(()=>model(d,'followups',{recordId:'r',date:'2025-12-01',result:'Acquis appliqués',notes:'Contrôle'}),/Date invalide/);
 model(d,'followups',{recordId:'r',date:day,result:'Application partielle',notes:'Observation',nextAction:'Tutorat'});
 assert.equal(trainingFollowups(d,day)[0].status,'Renseigné');assert.deepEqual(d.records[0].evaluations,{});
 assert.throws(()=>model(d,'followups',{recordId:'r',date:day,result:'Acquis appliqués',notes:'Contrôle'}),/existe déjà/);
});
test('Activité multi-modules : catalogue, saisie libre, sessions distinctes et compatibilité',()=>{
 const d=emptyDocument();training(d);
 d.sessions.push({...d.sessions[0],id:'s2',courseId:'F02',status:'Planifiée'});
 const plan={date:day,service:'Accueil',title:'Atelier combiné',type:'Formation',minutes:90,objective:'Mettre en pratique',status:'Planifiée'};
 const modules=[{courseId:'F01',sessionId:'s'},{courseId:'F02',sessionId:'s2'},{manualTitle:'Procédure locale'}];
 model(d,'plans',{...plan,modules});const row=opsData(d).plans[0];
 assert.equal(planModules(row).length,3);assert.equal(row.modules[2].manualTitle,'Procédure locale');assert.equal(row.modules[1].sessionId,'s2');
 assert.equal(operationalSummary(d,day,day).plans,1);
 assert.throws(()=>model(d,'plans',{...plan,modules:[{courseId:'F01'},{courseId:'F01'}]}),/déjà ajouté/);
 assert.throws(()=>model(d,'plans',{...plan,modules:[{manualTitle:'  Test '},{manualTitle:'test'}]}),/déjà ajouté/);
 assert.throws(()=>model(d,'plans',{...plan,modules:[{courseId:'F01',sessionId:'s2'}]}),/correspondre/);
 assert.throws(()=>model(d,'plans',{...plan,modules:[{courseId:'inexistant'}]}),/introuvable/);
 assert.throws(()=>model(d,'plans',{...plan,modules:[{courseId:'F01',manualTitle:'Autre'}]}),/ou un intitulé/);
 assert.throws(()=>model(d,'plans',{...plan,modules,status:'Réalisée',notes:'Fait'}),/session associée doit être réalisée/);
 d.sessions[1].status='Réalisée';
 assert.throws(()=>model(d,'plans',{...plan,modules,status:'Réalisée'}),/résultat/);
 assert.throws(()=>model(d,'plans',{...plan,modules,status:'Réalisée',notes:'Procédure locale traitée'},row.id),/émargement/);
 row.attendanceParticipants=[{id:'p',name:'Participant fictif',signature:{id:'mock-signature',at:day}}];
 model(d,'plans',{...plan,modules,status:'Réalisée',notes:'Procédure locale traitée'},row.id);
 assert.equal(row.status,'Réalisée');assert.equal(row.modules.length,3);
 model(d,'plans',{...plan,courseId:'F01',sessionId:'s'},row.id);assert.equal(row.modules.length,3);
 assert.throws(()=>model(d,'plans',{...plan,courseId:'F02',sessionId:'s2'},row.id),/Actualisez/);
 assert.deepEqual(planModules({courseId:'F01',sessionId:'s'}),[{courseId:'F01',sessionId:'s',manualTitle:''}]);
 model(d,'plans',{...plan,courseId:'F01',sessionId:'s'});assert.equal(opsData(d).plans[1].modules.length,1);
});
test('Objectifs de formation : public, objectifs distincts et conservation des anciennes valeurs',()=>{
 const d=emptyDocument(),plan={date:day,service:'Laboratoire',title:'Rigueur',type:'Formation',minutes:90,objective:'Renforcer la qualité',status:'Planifiée',audience:'Techniciens de laboratoire',specificObjectives:'Appliquer la procédure\nTracer la non-conformité',behavioralObjectives:'Signaler sans dissimulation'};
 model(d,'plans',plan);const row=opsData(d).plans[0];
 assert.equal(row.audience,plan.audience);assert.equal(row.specificObjectives,plan.specificObjectives);assert.equal(row.behavioralObjectives,plan.behavioralObjectives);
 const {audience,specificObjectives,behavioralObjectives,...legacy}=plan;model(d,'plans',{...legacy,objective:'Améliorer la qualité'},row.id);
 assert.equal(row.audience,audience);assert.equal(row.specificObjectives,specificObjectives);assert.equal(row.behavioralObjectives,behavioralObjectives);
 assert.throws(()=>model(d,'plans',{...plan,specificObjectives:'x'.repeat(2501)}),/objectifs pédagogiques spécifiques/);
});
test('API : pilotage persistant, notifications privées, contrôles côté serveur, Direction destinataire du seul rapport',async()=>{
 const pg=new PGlite();
 try{
  for(const migration of ['20261028000100_passport_v3','20261217000100_attendance'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+migration+'.sql',import.meta.url),'utf8'));
  let user={id:'a',roles:['academie'],email:'a@example.test',name:'Académie'};
  const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>({query:(...args)=>pg.query(...args),release(){}})}})});
  const origin='https://passeportcdl.netlify.app';let revision=0;
  const api=async(body,status=200)=>{const r=await handler(new Request(origin+'/api/passport',body?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({revision,...body})}:{}));assert.equal(r.status,status,await r.clone().text());const data=await r.json();if(r.ok)revision=data.revision;return data.state;};
  await api();const write=(collection,value,id)=>api({academyCommand:{action:'ops-save',collection,value,id}});
  let s=await write('observations',obs);const observation=s.academyData.operations.observations[0];
  s=await write('anomalies',{...anomaly,sourceKind:'observations',sourceId:observation.id});const a=s.academyData.operations.anomalies[0];
  assert(s.notifications.some(n=>n.view==='ops'&&n.targetId===a.id&&n.category==='Dysfonctionnements'));
  s=await write('actions',{anomalyId:a.id,title:'Contrôle',owner:'Chef',type:'Audit / contrôle',due:'2025-12-16',status:'À faire'});
  const action=s.academyData.operations.actions[0];assert(s.notifications.some(n=>n.targetId===action.id&&n.id.startsWith('ops-reminder:')));
  s=await write('feedback',{...feedback,personMode:'manual',manualPersonName:'Intervenant externe fictif',manualPersonRole:'Prestataire',manualPersonOrganization:'Société test'});
  assert.equal(s.academyData.operations.feedback[0].manualPersonName,'Intervenant externe fictif');assert.equal(s.employees.length,0);
  s=await write('plans',{date:day,service:'Accueil',title:'Atelier combiné',type:'Formation',minutes:90,trainer:'Formateur test',audience:'Agents accueil',objective:'Appliquer les consignes',specificObjectives:'Expliquer',behavioralObjectives:'Écouter',status:'Planifiée',modules:[{courseId:'F01'},{courseId:'F02'},{manualTitle:'Module spécifique'}]});
  assert.equal(s.academyData.operations.plans[0].modules.length,3);
  const plan=s.academyData.operations.plans[0],planId=plan.id;
  await api({academyCommand:{action:'ops-save',collection:'plans',id:planId,value:{...plan,status:'Réalisée',notes:'Terminé'}}},422);
  s=await api({academyCommand:{action:'plan-attendance-add',planId,people:[{name:'Participant test',service:'Organisme test'},{name:'Absent test',service:'Organisme test'}]}});
  const roster=s.academyData.operations.plans[0].attendanceParticipants,mark={action:'plan-attendance-sign',planId,personId:roster[0].id,ink:[[[10,10],[40,90],[60,80],[70,30]]]};
  await api({academyCommand:{...mark,ink:[]}},422);
  s=await api({academyCommand:mark});const sig=s.academyData.operations.plans[0].attendanceParticipants[0].signature;
  assert(sig.id);assert(!JSON.stringify(s).includes('[[10,10]'));
  await api({academyCommand:mark},422);
  await api({academyCommand:{action:'ops-save',collection:'plans',id:planId,value:{...plan,date:'2025-12-14'}}},422);
  await api({academyCommand:{action:'ops-save',collection:'plans',id:planId,value:{...plan,status:'Réalisée',notes:'Terminé'}}},422);
  s=await api({academyCommand:{action:'plan-attendance-absence',planId,personId:roster[1].id,absent:true}});
  s=await write('plans',{...s.academyData.operations.plans[0],status:'Réalisée',notes:'Terminé'},planId);
  assert.equal(s.academyData.operations.plans[0].status,'Réalisée');assert.equal(s.academyData.operations.plans[0].specificObjectives,'Expliquer');
  const sigRequest=()=>handler(new Request(origin+'/api/passport?signature='+sig.id));
  assert.match(await (await sigRequest()).text(),/<path/);
  s=await api({academyCommand:{action:'ops-report',day,notes:'Synthèse non nominative'}});assert.equal(s.academyData.operations.reports.length,1);
  user={id:'m',roles:['manager'],email:'manager@example.test',name:'Manager'};s=await api();assert.equal(s.academyData,undefined);assert(!s.notifications.some(n=>n.view==='ops'));assert.equal((await sigRequest()).status,403);await api({academyCommand:mark},403);await api({academyCommand:{action:'ops-save',collection:'observations',value:obs}},403);
  user={id:'d',roles:['direction'],email:'direction@example.test',name:'Direction'};s=await api();assert.equal(s.academyData,undefined);assert.equal(s.messages.length,1);assert.match(s.messages[0].subject,/Pilotage opérationnel/);assert(!s.messages[0].body.includes(obs.notes));assert(!JSON.stringify(s).includes('Intervenant externe fictif'));assert(s.notifications.some(n=>n.view==='messages'));await api({academyCommand:{action:'ops-save',collection:'observations',value:obs}},403);
  user={id:'rh',roles:['dch'],email:'rh@example.test',name:'DCH'};s=await api();assert.equal(s.academyData,undefined);assert.equal(s.messages.length,0);await api({academyCommand:{action:'ops-save',collection:'observations',value:obs}},403);
  user={id:'a',roles:['academie'],email:'a@example.test',name:'Académie'};s=await api();assert.equal(s.academyData.operations.observations[0].id,observation.id);assert.equal(s.academyData.operations.reports.length,1);assert.equal(s.academyData.operations.feedback[0].manualPersonOrganization,'Société test');assert.equal(s.academyData.operations.plans[0].modules[2].manualTitle,'Module spécifique');
 }finally{await pg.close();}
});

import {operationalEmployeeSearch,operationalJobs,employeeOperationalHistory} from '../shared/operations.mjs';
import {removeEmployeeBatch} from '../shared/employee-delete.mjs';
test('Recherche intelligente : accents, inversion des noms, matricule, faute simple et service/métier',()=>{
 const employees=[
  {id:'1',nom:'MÉNGUE',prenom:'Judicaël',matricule:'CDL-007',service:'Accueil',poste:'Agent accueil'},
  {id:'2',nom:'MENGUE',prenom:'Audrey',matricule:'CDL-008',service:'Laboratoire',poste:'Technicienne'},
  {id:'3',nom:'MBO',prenom:'Jean',matricule:'CDL-009',service:'Accueil',poste:'Facturation'}
 ];
 assert.equal(operationalEmployeeSearch(employees,'judicael mengue')[0].id,'1');
 assert.equal(operationalEmployeeSearch(employees,'mengue judicael')[0].id,'1');
 assert.equal(operationalEmployeeSearch(employees,'CDL007')[0].id,'1');
 assert.equal(operationalEmployeeSearch(employees,'judicale')[0].id,'1');
 assert.deepEqual(operationalEmployeeSearch(employees,'mengue',{service:'laboratoire'}).map(e=>e.id),['2']);
 assert.deepEqual(operationalEmployeeSearch(employees,'',{service:'Accueil',job:'Facturation'}).map(e=>e.id),['3']);
 assert.deepEqual(operationalJobs(employees,'Accueil'),['Agent accueil','Facturation']);
 assert.equal(operationalEmployeeSearch(employees,'inconnu').length,0);
});
test('Faits individuels : lien explicite, plusieurs salariés, validation, retour patient et suppression',()=>{
 const d=emptyDocument();d.employees=[{id:'e1',nom:'A',prenom:'Test',matricule:'1',service:'Accueil',skills:[]},{id:'e2',nom:'B',prenom:'Test',matricule:'2',service:'Accueil',skills:[]}];
 const facts=[{employeeId:'e1',kind:'Retard',details:'Arrivée après heure prévue',time:'08:15'},{employeeId:'e2',kind:'Bonne pratique remarquée',details:'Orientation du patient conforme',time:''}];
 model(d,'observations',{...obs,notes:'',checks:[],facts});
 assert.equal(opsData(d).observations[0].facts.length,2);
 assert.throws(()=>model(d,'observations',{...obs,facts:[{...facts[0],employeeId:'inexistant'}]}),/Référence introuvable/);
 assert.throws(()=>model(d,'observations',{...obs,facts:[{...facts[0],time:'25:01'}]}),/Heure/);
 assert.throws(()=>model(d,'feedback',{...feedback,employeeId:'inexistant'}),/Référence introuvable/);
 model(d,'feedback',{...feedback,employeeId:'e1'});
 const history=employeeOperationalHistory(d,'e1');assert.equal(history.length,2);assert(history.some(r=>r.title==='Retard'));
 assert.equal(employeeOperationalHistory(d,'e2').length,1);
 const plain=visibleDocument(d,{id:'m',email:'m@example.test',role:'manager'});assert.equal(plain.academyData,undefined);assert.equal(employeeOperationalHistory(plain,'e1').length,0);
 const body=operationalSummary(d,day,day);assert.equal(body.feedback,1);assert(!JSON.stringify(body).includes('Arrivée après heure prévue'));
 removeEmployeeBatch(d,['e1']);assert.equal(opsData(d).observations[0].facts.length,1);assert.equal(opsData(d).feedback[0].employeeId,'');assert.equal(employeeOperationalHistory(d,'e1').length,0);
});

import {operationalResponsibleChoices,CHANNELS} from '../shared/operations.mjs';
test('Anomalie : rattachement facultatif, responsables de service et saisie manuelle, historique et suppression',()=>{
 const d=emptyDocument();d.employees=[
  {id:'e1',nom:'AGENT',prenom:'Test',service:'Accueil',matricule:'1',manager:'Référente A',managerEmail:'a@example.test',skills:[]},
  {id:'e2',nom:'AGENT',prenom:'Autre',service:'Accueil',matricule:'2',manager:'Référent B',managerEmail:'b@example.test',skills:[]},
  {id:'e3',nom:'LABO',prenom:'Test',service:'Laboratoire',matricule:'3',manager:'Référent C',managerEmail:'c@example.test',skills:[]}
 ];
 d.academyData={grants:[{key:'accueil',service:'Accueil',emails:['a@example.test','b@example.test'],includeIndividual:false}]};
 const choices=operationalResponsibleChoices(d,'Accueil');
 assert(choices.some(c=>c.id==='service:accueil'));assert(choices.some(c=>c.id==='service:laboratoire'));
 assert(choices.some(c=>c.owner==='Référente A'));assert(choices.some(c=>c.owner==='Référent B'));assert(!choices.some(c=>c.owner==='Référent C'));
 model(d,'anomalies',{...anomaly,employeeId:'e1',ownerChoice:'manager:a@example.test',owner:'incorrect'});
 const a=opsData(d).anomalies[0];assert.equal(a.employeeId,'e1');assert.equal(a.owner,'Référente A');assert.equal(a.ownerService,'Accueil');
 assert.equal(employeeOperationalHistory(d,'e1')[0].collection,'anomalies');
 assert.throws(()=>model(d,'anomalies',{...a,employeeId:'absent'},a.id),/Référence introuvable/);
 assert.throws(()=>model(d,'anomalies',{...a,ownerChoice:'manager:c@example.test'},a.id),/Responsable introuvable/);
 model(d,'anomalies',{...a,ownerChoice:'service:laboratoire'},a.id);assert.equal(a.owner,'Laboratoire');assert.equal(a.ownerService,'Laboratoire');
 model(d,'anomalies',{...a,ownerChoice:'__manual__',owner:'Référent externe'},a.id);assert.equal(a.owner,'Référent externe');assert.equal(a.ownerService,'');
 assert.throws(()=>model(d,'anomalies',{...a,ownerChoice:'__manual__',owner:''},a.id),/responsable/);
 assert.equal(visibleDocument(d,{id:'m',role:'manager',email:'a@example.test'}).academyData,undefined);
 assert(!JSON.stringify(operationalSummary(d,day,day)).includes('Référent externe'));
 removeEmployeeBatch(d,['e1']);assert.equal(a.employeeId,'');assert.equal(employeeOperationalHistory(d,'e1').length,0);
 model(d,'anomalies',{...anomaly,ownerChoice:''});assert.equal(opsData(d).anomalies.at(-1).employeeId,'');assert.equal(opsData(d).anomalies.at(-1).owner,'');
});
test('IRL : saisie, import des variantes, dédoublonnage, indicateurs',()=>{
 const d=emptyDocument();assert(CHANNELS.includes('IRL (en présentiel)'));
 model(d,'feedback',{...feedback,channel:'IRL'});const r=opsData(d).feedback[0];assert.equal(r.channel,'IRL (en présentiel)');
 const rows=analyzeFeedback([{...feedback,channel:'In real life'},{...feedback,channel:'présentiel',summary:'Autre retour'}],opsData(d).feedback,day);
 assert.deepEqual(rows.map(r=>r.status),['Doublon','Prêt']);
 assert(operationalSummary(d,day,day).byChannel.some(r=>r.label==='IRL (en présentiel)'&&r.count===1));
});

import {INTERVIEW_QUESTIONS,interviewCoverage,reportBody} from '../shared/operations.mjs';
import {appendReminders,createNotifications,extraNotificationOps} from '../netlify/lib/notifications.mjs';
test('Entretiens : huit questions standardisées, couverture hebdomadaire unique, enregistrement partiel, rappels privés et reporting agrégé',()=>{
 const d=emptyDocument();
 model(d,'observations',obs);model(d,'observations',{...obs,service:' ACCUEIL '});model(d,'observations',{...obs,service:'Laboratoire'});model(d,'observations',{...obs,service:'Tous services'});
 model(d,'observations',{...obs,service:'Imagerie',date:'2025-12-12'});
 assert.equal(INTERVIEW_QUESTIONS.length,8);
 let c=interviewCoverage(d,day);assert.equal(c.observed,2);assert.equal(c.pending,2);
 const base={date:day,service:'Accueil',responsible:'Responsable fictif',minutes:25,decisions:'Décision confidentielle',answers:{difficulties:'Constat confidentiel'}};
 assert.throws(()=>model(d,'interviews',{...base,service:'Tous services'}),/service ou une unité/);
 assert.throws(()=>model(d,'interviews',{...base,date:'2025-12-16'}),/Date invalide/);
 assert.throws(()=>model(d,'interviews',{...base,responsible:''}),/responsable/);
 const before=structuredClone(d);model(d,'interviews',base);const i=opsData(d).interviews[0];
 assert.equal(i.status,'À compléter');assert.equal(i.answers.skills,'');assert.equal(interviewCoverage(d,day).pending,2);
 createNotifications(before,d,extraNotificationOps(before,d),academy);
 assert(d.notifications.some(n=>n.opsCollection==='interviews'&&n.targetId===i.id&&n.academyOnly));
 const reminders=appendReminders({sessions:[],employees:[],records:[],notifications:[]},d,academy,day).notifications;
 assert(reminders.some(n=>n.opsCollection==='interviews'&&n.targetId==='week:'+day&&n.text.includes('2 service')));
 assert(!appendReminders({sessions:[],employees:[],records:[],notifications:[]},d,{role:'manager'},day).notifications.length);
 const answers=Object.fromEntries(INTERVIEW_QUESTIONS.map(q=>[q.id,base.answers[q.id]||'RAS']));
 model(d,'interviews',{...i,answers},i.id);assert.equal(i.status,'Renseigné');
 model(d,'interviews',{...base,responsible:'Second responsable',answers});
 c=interviewCoverage(d,day);assert.equal(c.completed,2);assert.equal(c.covered,1);assert.equal(c.pending,1);
 assert.equal(interviewCoverage(d,'2025-12-08').observed,1);
 const m=operationalSummary(d,day,day);assert.equal(m.interviews,2);assert.equal(m.interviewServicesCovered,1);
 const body=reportBody(m,'Synthèse générale');assert.match(body,/2 renseignés/);assert(!body.includes(base.responsible));assert(!body.includes(base.answers.difficulties));assert(!body.includes(base.decisions));
 assert.equal(visibleDocument(d,{role:'manager',email:'manager@example.test',id:'m'}).academyData,undefined);
 assert.throws(()=>applyOperationalCommand(d,{action:'ops-save',collection:'interviews',value:base},{role:'manager'},day,{id:'x',at:day}),{status:403});
});
test('Entretiens : créations de suites avec provenance durable et références vérifiées',()=>{
 const d=emptyDocument();
 model(d,'interviews',{date:day,service:'Accueil',responsible:'Référente',answers:{skills:'Tutorat',difficulties:'Attente',trainers:'Expert',complaints:'Retour reçu'}});
 const i=opsData(d).interviews[0];
 model(d,'anomalies',{...anomaly,sourceKind:'interviews',sourceId:i.id,sourceQuestion:'difficulties'});
 assert.equal(opsData(d).anomalies[0].sourceQuestion,'difficulties');
 const plan={date:day,service:'Accueil',title:'Accompagnement',type:'Microformation',minutes:15,objective:'Exercice',status:'À préparer',interviewId:i.id,interviewQuestion:'skills'};
 model(d,'plans',plan);const p=opsData(d).plans[0];assert.equal(p.interviewId,i.id);assert.equal(p.interviewQuestion,'skills');
 assert.throws(()=>model(d,'plans',{...plan,interviewId:'absent'}),/Référence introuvable/);
 assert.throws(()=>model(d,'plans',{...plan,interviewQuestion:'inconnue'}),/question de l’entretien/);
 model(d,'trainers',{name:'Formateur fictif',type:'Interne',specialty:'Expertise',organization:'Accueil',interviewId:i.id,interviewQuestion:'trainers'});
 assert.equal(opsData(d).trainers[0].interviewId,i.id);
 model(d,'feedback',{...feedback,interviewId:i.id,interviewQuestion:'complaints'});
 assert.equal(opsData(d).feedback[0].interviewId,i.id);
});

import {observationServices,isMultiRound} from '../shared/operations.mjs';
test('Ronde multiservice : brouillon unique, plusieurs acteurs et services, rapport clôturé, nouvelle ronde même jour',()=>{
 const d=emptyDocument();
 d.employees=[{id:'a1',nom:'A',prenom:'Test',matricule:'1',service:'Accueil',skills:[]},{id:'a2',nom:'B',prenom:'Test',matricule:'2',service:'Laboratoire',skills:[]},{id:'a3',nom:'C',prenom:'Test',matricule:'3',service:'Accueil',skills:[]}];
 const p1={id:'p1',service:'Accueil',job:'Agent accueil',kind:'Retard',time:'08:10',details:'Retard fictif',action:'Rappel fait',status:'Traité sur place',employeeIds:['a1','a3'],otherActors:'Responsable fictif'};
 const p2={id:'p2',service:'Laboratoire',kind:'Contrôle / grille métier',details:'Contrôle fictif',action:'Vérifier la procédure',owner:'Responsable labo',due:day,status:'À suivre',employeeIds:['a2'],gridId:'preset-tech',checks:[{label:'Procédure',result:'Non conforme',comment:'À revoir'}]};
 const value={date:day,type:'Ronde quotidienne',title:'Ronde matin',start:'08:00',end:'10:00',roundStatus:'En cours',notes:'Synthèse fictive',points:[p1,p2]};
 model(d,'observations',value);const o=opsData(d).observations[0];assert(isMultiRound(o));assert.equal(o.service,'Tous services');assert.deepEqual(observationServices(o),['Accueil','Laboratoire']);
 assert.equal(employeeOperationalHistory(d,'a1').length,0);assert.equal(operationalSummary(d,day,day).rounds,0);assert.equal(operationalSummary(d,day,day).roundsInProgress,1);
 assert(appendReminders({notifications:[],sessions:[],records:[],employees:[]},d,academy,day).notifications.some(n=>n.targetId===o.id&&n.category==='Rondes quotidiennes'));
 assert.throws(()=>model(d,'observations',{...value,roundStatus:'Clôturée',points:[{...p1,employeeIds:['absent']}]},o.id),/Référence introuvable/);
 assert.throws(()=>model(d,'observations',{...value,roundStatus:'Clôturée',points:[{...p1,service:''}]},o.id),/service/);
 assert.throws(()=>model(d,'observations',{...value,roundStatus:'Clôturée',points:[]},o.id),/au moins un point/);
 model(d,'observations',{...value,roundStatus:'Clôturée'},o.id);assert.equal(opsData(d).observations.length,1);assert.equal(o.roundStatus,'Clôturée');
 assert.equal(employeeOperationalHistory(d,'a2')[0].service,'Laboratoire');assert.equal(employeeOperationalHistory(d,'a3')[0].id,o.id);
 let m=operationalSummary(d,day,day);assert.equal(m.rounds,1);assert.equal(m.roundPoints,2);assert.equal(m.roundActionsOnSite,1);assert.equal(m.roundPointsToFollow,1);assert.equal(m.checked,1);assert.equal(interviewCoverage(d,day).observed,2);
 model(d,'observations',{...value,title:'Ronde après-midi',start:'13:00',end:'14:00',roundStatus:'Clôturée',points:[{...p1,id:'p3'}]});assert.equal(opsData(d).observations.length,2);assert.equal(operationalSummary(d,day,day).rounds,2);
 model(d,'anomalies',{...anomaly,service:'Laboratoire',sourceKind:'observations',sourceId:o.id,sourcePointId:p2.id,employeeId:'a2'});
 assert.equal(opsData(d).anomalies[0].sourcePointId,p2.id);
 assert.throws(()=>model(d,'observations',{...value,roundStatus:'Clôturée',points:[p1]},o.id),/lié à une anomalie/);
 removeEmployeeBatch(d,['a1']);assert.deepEqual(o.points[0].employeeIds,['a3']);assert.equal(o.points.length,2);
 const body=reportBody(operationalSummary(d,day,day),'');assert(!body.includes(p1.details));assert(!body.includes(p1.otherActors));assert.match(body,/rondes clôturées/);
});
