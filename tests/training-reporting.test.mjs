import {test} from 'node:test';
import assert from 'node:assert/strict';
import {trainingSummary,reportText,validateSessionPresence,validatePlanPresence} from '../shared/academy.mjs';
import {operationalSummary,reportBody,applyOperationalCommand,planAttendance} from '../shared/operations.mjs';
const day='2025-12-15',stamp={id:'v',at:day,by:'admin'},actor={id:'admin',academy:true,role:'admin'};
const fixture=()=>({
 employees:[{id:'e',nom:'NGOMA',prenom:'Ana',matricule:'100',service:'Lab'},{id:'a',nom:'ABSENT',prenom:'Employé',matricule:'200',service:'Lab'}],
 courses:[{id:'c',title:'Culture qualité'},{id:'d',title:'Hygiène'}],
 sessions:[{id:'s',courseId:'c',status:'Confirmée',trainer:'Formateur',occurrences:[{id:'o',date:day,start:'09:00',end:'10:00'}],manualParticipants:[{id:'g1',nom:'DUPONT',prenom:'Jean',service:'Lab',attendance:{o:'À renseigner'}},{id:'dupe',nom:'Ngoma',prenom:'Ana',service:'Lab',matricule:'100',attendance:{o:'Présent'}}]},
 {id:'t',courseId:'d',status:'Réalisée',trainer:'Formateur',occurrences:[{id:'p',date:day,start:'11:00',end:'12:00'}],manualParticipants:[{id:'g2',nom:'DUPONT',prenom:'Jean',service:'LAB',attendance:{p:'Présent'}},{id:'pending',nom:'PENDING',prenom:'Paul',service:'Lab',attendance:{p:'À renseigner'}}]}],
 records:[{id:'r',employeeId:'e',decision:'Validée',courseId:'c',sessionId:'s',attendance:{o:'À renseigner'},evaluations:{j0:{result:'Satisfaisant'}}},{id:'a',employeeId:'a',decision:'Validée',courseId:'c',sessionId:'s',attendance:{o:'Absent'},evaluations:{}}],
 academyData:{operations:{plans:[]}},audit:[]});
test('Validation sans signature, absences préservées, personnes hors passeport et dédoublonnage',()=>{
 const d=fixture();
 assert.equal(validateSessionPresence(d,{sessionId:'s',confirmed:true},day),2);
 assert.equal(d.sessions[0].status,'Réalisée');assert.equal(d.records[1].attendance.o,'Absent');
 const w=trainingSummary(d,[],day);
 assert.equal(w.people,2);assert.equal(w.modules.length,2);assert.equal(w.participations,3);assert.equal(w.personMinutes,180);assert.equal(w.minutes,120);assert.equal(w.signatures,0);assert.equal(w.pending,1);assert.equal(w.passed,1);
 assert.equal(operationalSummary(d,day,day).trainees,w.people);
 const text=reportText(w,{issues:'NON COMMUNIQUÉ'},['counts','modules','performance']);
 assert.match(text,/2 personne/);assert.match(text,/100 %/);assert.match(text,/Culture qualité/);assert(!/signature|émargement|NGOMA|DUPONT|NON COMMUNIQUÉ/i.test(text));
});
test('Validation permet de décocher les absences, refuse une date future ou une session annulée',()=>{
 const d=fixture();validateSessionPresence(d,{sessionId:'s',confirmed:true,absent:[{recordId:'guest:s:g1',occurrenceId:'o'}]},day);
 assert.equal(d.sessions[0].manualParticipants[0].attendance.o,'Absent');
 const future=fixture();assert.throws(()=>validateSessionPresence(future,{sessionId:'s',confirmed:true},'2025-12-14'),{status:422});
 future.sessions[0].status='Annulée';assert.throws(()=>validateSessionPresence(future,{sessionId:'s',confirmed:true},day),{status:422});
});
test('Activité indépendante validée, même sans signature, et activité liée sans double comptage',()=>{
 const d=fixture();validateSessionPresence(d,{sessionId:'s',confirmed:true},day);
 const p={id:'q',title:'Microformation',status:'Planifiée',date:day,minutes:30,attendanceParticipants:[{id:'g',name:'Nouveau Participant',service:'Lab'},{id:'b',name:'Absent B',service:'Lab',absent:true}]};
 d.academyData.operations.plans.push(p);assert.equal(planAttendance(d,p).pending,1);validatePlanPresence(p,true,day,stamp);assert.equal(planAttendance(d,p).complete,true);
 d.academyData.operations.plans.push({id:'linked',title:'Liée',status:'Réalisée',date:day,minutes:60,modules:[{courseId:'c',sessionId:'s'}],attendanceParticipants:[{id:'e1',employeeId:'e',name:'NGOMA Ana',service:'Lab',validated:stamp},{id:'z',name:'Autre Personne',service:'Lab',validated:stamp}]});
 const w=trainingSummary(d,[],day);assert.equal(w.people,4);assert.equal(w.sessions,3);assert.equal(w.modules.length,3);assert.equal(w.minutes,150);assert.equal(w.personMinutes,270);
});
test('Activité réalisée avec présence directe mais session liée encore non validée',()=>{
 const d=fixture();const p={id:'q',title:'Activité',status:'Planifiée',date:day,minutes:60,modules:[{courseId:'c',sessionId:'s'}],attendanceParticipants:[{id:'u',name:'Participant manuel',service:'Lab'}]};d.academyData.operations.plans.push(p);validatePlanPresence(p,true,day,stamp);const w=trainingSummary(d,[],day);assert.equal(w.people,2);assert.equal(w.modules.length,2);assert.equal(w.minutes,120);
});
test('Rapports Direction sélectionnés, absence de signature dans la synthèse, sélection vide refusée',()=>{
 const d=fixture();validateSessionPresence(d,{sessionId:'s',confirmed:true},day);
 const m=operationalSummary(d,day,day),body=reportBody(m,'SECRET',['counts']);
 assert.match(body,/2 personne/);assert(!/SECRET|signature|émargement|Terrain|Culture qualité/i.test(body));
 assert.throws(()=>applyOperationalCommand(d,{action:'ops-report',day,notes:'',sections:[]},actor,day,stamp),{status:422});
 const r=applyOperationalCommand(d,{action:'ops-report',day,notes:'',sections:['counts','modules']},actor,day,stamp);
 assert.match(r.report.body,/Culture qualité/);assert.deepEqual(d.academyData.operations.reports[0].sections,['counts','modules']);
});

test('Commande serveur Académie : autorisation, validation et rapport sans signature',async()=>{
 const {academyCommand}=await import('../netlify/lib/academy.mjs');
 const {emptyDocument,actorFor}=await import('../netlify/lib/domain.mjs');
 const d=emptyDocument();
 d.employees=[{id:'e0',nom:'TEMOIN0',prenom:'Exemple',service:'Accueil',matricule:'M0',skills:[],managerEmail:'ancien@example.test'}];
 d.sessions=[{id:'s',courseId:'F01',trainer:'Intervenant',mode:'Présentiel',location:'Salle',coordinator:'CDL',status:'Confirmée',occurrences:[{id:'o',date:day,start:'08:00',end:'09:30'}],manualParticipants:[{id:'m',nom:'Externe',prenom:'Participant',service:'Accueil',matricule:'',attendance:{o:'À renseigner'}}]}];
 d.records=[{id:'r0',employeeId:'e0',sessionId:'s',courseId:'F01',decision:'Validée',attendance:{o:'À renseigner'},evaluations:{}}];
 const admin=actorFor({roles:['Académie'],email:'academy@example.test',id:'academy',name:'Académie'});
 await assert.rejects(academyCommand(null,d,{action:'session-validate',sessionId:'s',confirmed:true},{...admin,academy:false}),{status:403});
 const validated=await academyCommand(null,d,{action:'session-validate',sessionId:'s',confirmed:true},admin);
 assert.equal(validated.records[0].attendance.o,'Présent');assert.equal(validated.sessions[0].manualParticipants[0].attendance.o,'Présent');assert.equal(validated.academyData.signatures?.length||0,0);
 const sent=await academyCommand(null,validated,{action:'send',day,notes:{issues:'NE PAS AFFICHER'},sections:['counts']},admin);
 assert.match(sent.messages[0].body,/2 personne/);assert(!sent.messages[0].body.includes('NE PAS AFFICHER'));assert(!sent.messages[0].body.includes('Émargements'));
});
