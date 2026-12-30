import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {createHandler} from '../netlify/functions/passport.mjs';
import {analyzeMixedTrainingRows} from '../shared/mixed-training-import.mjs';
import {trainingOccurrenceKey,sessionExportRows} from '../shared/group-training.mjs';
import {emptyDocument,importGroupTrainings} from '../netlify/lib/domain.mjs';

const dch={id:'dch',name:'DCH',role:'dch',email:'dch@example.test'};
const courses=[{id:'F01',title:'Posture et savoir-être professionnels'},{id:'F02',title:'Gestion des réclamations et conflits'}];
function base(){const doc=emptyDocument();doc.employees=[{id:'e1',matricule:'001',nom:'PREMIER',prenom:'Test',email:'premier@example.test',service:'Accueil',skills:[]},{id:'e2',matricule:'002',nom:'DEUXIEME',prenom:'Test',email:'deuxieme@example.test',service:'Soins',skills:[]}];return doc;}
const row=(overrides={})=>({matricule:'001',code_formation:'F01',date_seance:'01/02/2025',heure_debut:'08:00',heure_fin:'10:00',formateur_organisme:'Académie CDL',lieu:'CDL',modalite:'Présentiel',statut:'Réalisée',presence:'Présent',formation_externe:'Non',justificatif:'Registre de présence',...overrides});
const analyze=(rows,doc=base(),options={})=>analyzeMixedTrainingRows(rows,doc.employees,courses,doc.sessions,options);

test('import multiformations : plusieurs salariés et formations dans une feuille, sans inscriptions croisées',()=>{
 const report=analyze([row(),row({matricule:'002'}),row({code_formation:'F02',date_seance:'02/02/2025'}),row({matricule:'002',code_formation:'',intitule_formation:'Formation externe test',date_seance:'03/02/2025',formation_externe:'Oui',organisme_externe:'Organisme test',certificat_fichier:'002_externe.pdf'})]);
 assert.deepEqual(report.errors,[]);assert.equal(report.sessionCount,3);assert.equal(report.participantCount,4);assert.equal(report.employeeCount,2);assert.equal(report.courseCount,3);
 const current=base(),next=importGroupTrainings(current,{groups:report.groups},dch);
 assert.equal(current.records.length,0);assert.equal(next.records.length,4);
 assert.deepEqual(next.records.filter(r=>r.employeeId==='e1').map(r=>r.courseId).sort(),['F01','F02']);
 assert(!next.records.some(r=>r.employeeId==='e2'&&r.courseId==='F02'));
 const external=next.sessions.find(s=>s.externalTraining);assert.equal(external.provider,'Organisme test');assert.equal(next.records.find(r=>r.sessionId===external.id).certificateFileHint,'002_externe.pdf');
});
test('identification : email unique ou nom/prénom exacts, sans rapprochement approximatif',()=>{
 assert.deepEqual(analyze([row({matricule:'',email:'PREMIER@example.test'})]).errors,[]);
 assert.deepEqual(analyze([row({matricule:'',nom:'premier',prenom:'Test'})]).errors,[]);
 for(const input of [{matricule:'999',email:'premier@example.test'},{matricule:1},{matricule:'001',nom:'DEUXIEME'},{matricule:'001',email:'deuxieme@example.test'},{matricule:'',nom:'PREMIER',prenom:'Tes'}])assert(analyze([row(input)]).errors.length,JSON.stringify(input));
 const doc=base();doc.employees.push({...doc.employees[0],id:'e3',matricule:'003',service:'Autre'});
 assert.match(analyze([row({matricule:'',nom:'PREMIER',prenom:'Test'})],doc).errors[0].message,/Plusieurs salariés/);
 assert.deepEqual(analyze([row({matricule:'',nom:'PREMIER',prenom:'Test',service:'Accueil'})],doc).errors,[]);
});
test('une référence multijournées conserve chaque présence individuelle par séance',()=>{
 const rows=[row({reference_session:'DEUX-JOURS'}),row({reference_session:'DEUX-JOURS',matricule:'002',presence:'Absent'}),row({reference_session:'DEUX-JOURS',date_seance:'02/02/2025',presence:'Excusé'}),row({reference_session:'DEUX-JOURS',date_seance:'02/02/2025',matricule:'002',presence:'Présent'})];
 const report=analyze(rows);assert.deepEqual(report.errors,[]);assert.equal(report.sessionCount,1);assert.equal(report.groups[0].occurrences.length,2);
 const doc=importGroupTrainings(base(),{groups:report.groups},dch),session=doc.sessions[0];
 assert.deepEqual(session.occurrences.map(o=>doc.records.find(r=>r.employeeId==='e1').attendance[o.id]),['Présent','Excusé']);
 assert.deepEqual(session.occurrences.map(o=>doc.records.find(r=>r.employeeId==='e2').attendance[o.id]),['Absent','Présent']);
 const exported=sessionExportRows(doc,session.id,courses);assert.equal(exported.participants[0].heures_presentes,2);assert.equal(exported.participants[1].heures_presentes,2);
 const incomplete=analyze(rows.slice(0,-1));assert(incomplete.errors.some(e=>e.message.includes('Séance manquante')));
});
test('un nom tronqué exige un matricule unique et des données concordantes',()=>{
 const doc=base();
 Object.assign(doc.employees[0],{nom:'MARIN ALBERT',prenom:'Anne Sophie'});
 const email=analyze([row({nom:'Marin',prenom:'Anne',email:'premier@example.test'})],doc);
 assert.deepEqual(email.errors,[]);assert.equal(email.entries[0].name,'MARIN ALBERT Anne Sophie');
 assert.equal(email.entries[0].matchedTruncation,true);
 assert.deepEqual(analyze([row({nom:'Marin',prenom:'Anne Sophie',service:'Accueil'})],doc).errors,[]);
 for(const input of [{nom:'Marin'},{nom:'Marin',service:'Accueil'},{nom:'Marin',prenom:'Anne Sophie',service:'Soins'},{nom:'Marin',prenom:'Anne',email:'deuxieme@example.test'},{nom:'Maru',email:'premier@example.test'},{nom:'ARIN',email:'premier@example.test'},{nom:'M',email:'premier@example.test'},{matricule:'',nom:'Marin',email:'premier@example.test'}]){
  const result=analyze([row(input)],doc);
  assert.equal(result.errors.length,1,JSON.stringify(input));assert.equal(result.entries.length,0);
 }
 doc.employees[1].email='premier@example.test';
 assert.equal(analyze([row({nom:'Marin',email:'premier@example.test'})],doc).entries.length,0);
 doc.employees[1].matricule='001';
 assert.match(analyze([row({nom:'Marin',prenom:'Anne Sophie',service:'Accueil'})],doc).errors[0].message,/Plusieurs salariés/);
});
test('références automatiques stables : ordre des lignes indifférent et réimport bloqué',()=>{
 const rows=[row(),row({matricule:'002'})],first=analyze(rows),reverse=analyze([...rows].reverse());
 assert.equal(first.groups[0].ref,reverse.groups[0].ref);
 const saved=importGroupTrainings(base(),{groups:first.groups},dch);assert(analyze(rows,saved).errors.some(e=>e.message.includes('déjà été importée')));
 assert.throws(()=>importGroupTrainings(saved,{groups:first.groups},dch),/déjà importée/);
 const distinct=analyze([row({reference_session:'ABC-1'}),row({matricule:'002',reference_session:'ABC1'})]);assert.equal(distinct.sessionCount,2);
 const outside=[row({code_formation:'',intitule_formation:'Hors catalogue'})],parsed=analyze(outside),withCourse=importGroupTrainings(base(),{groups:parsed.groups},dch);
 const repeated=analyzeMixedTrainingRows(outside,withCourse.employees,[...courses,...withCourse.courses],withCourse.sessions);assert.equal(repeated.groups[0].ref,parsed.groups[0].ref);assert(repeated.errors.some(e=>e.message.includes('déjà été importée')));
});
test('doublons et métadonnées contradictoires : erreurs aux lignes exactes du classeur',()=>{
 const repeated=row();repeated.__rowNum__=12;const report=analyze([row(),repeated]);assert(report.errors.some(e=>e.row===13&&e.message.includes('deux fois')));
 assert(analyze([row({reference_session:'COMMUN'}),row({reference_session:'COMMUN',matricule:'002',code_formation:'F02'})]).errors.some(e=>e.message.includes('diffèrent')));
 assert(analyze([row({code_formation:'F01',intitule_formation:courses[1].title})]).errors.some(e=>e.message.includes('différentes')));
 assert(analyze([row({Formation:'Autre intitulé',intitule_formation:'Un intitulé'})]).errors.some(e=>e.message.includes('Plusieurs colonnes')));
});
test('dates/heures Excel et intitulés de catalogue reconnus, dates impossibles refusées',()=>{
 const report=analyze([row({code_formation:'',intitule_formation:courses[0].title,date_seance:44227,heure_debut:8/24,heure_fin:10/24})]);assert.deepEqual(report.errors,[]);assert.equal(report.groups[0].courseId,'F01');assert.equal(report.groups[0].occurrences[0].start,'08:00');
 assert(analyze([row({date_seance:'31/02/2025'})]).errors.some(e=>e.message.includes('Date ou horaires')));
 assert(analyze([row({date_seance:'01/01/2099'})]).errors.some(e=>e.message.includes('future')));
 const excel1904=analyze([row({date_seance:44000})],base(),{date1904:true});assert.deepEqual(excel1904.errors,[]);assert(excel1904.groups[0].occurrences[0].date.startsWith('2024'));
});
test('serveur : présences par séance forgées, prématurées ou incomplètes refusées atomiquement',()=>{
 const doc=base(),planned=analyze([row({statut:'Planifiée',date_seance:'01/01/2099',presence:''})]);assert.deepEqual(planned.errors,[]);
 const valid=structuredClone(planned.groups);const saved=importGroupTrainings(doc,{groups:valid},dch);assert.equal(saved.records[0].attendance[saved.sessions[0].occurrences[0].id],'À renseigner');
 valid[0].participants[0].attendanceByOccurrence[trainingOccurrenceKey(valid[0].occurrences[0])]='Présent';assert.throws(()=>importGroupTrainings(doc,{groups:valid},dch),/non réalisée/);
 const groups=analyze([row()]).groups;groups[0].participants[0].attendanceByOccurrence={};assert.throws(()=>importGroupTrainings(doc,{groups},dch),/Présences par séance/);
 assert.equal(doc.sessions.length,0);assert.equal(doc.records.length,0);
});
test('serveur : un conflit dans un lot hétérogène refuse tout le lot et conserve les anciens dossiers',()=>{
 const doc=base(),report=analyze([row(),row({code_formation:'F02'})]);assert.deepEqual(report.errors,[]);assert.throws(()=>importGroupTrainings(doc,{groups:report.groups},dch),/Conflit de planning/);assert.equal(doc.records.length,0);
 for(const role of ['manager','direction','collaborateur'])assert.throws(()=>importGroupTrainings(doc,{groups:analyze([row()]).groups},{...dch,role}),{status:403});
});
test('une même formation hors catalogue est réutilisée entre sessions réalisées et planifiées du lot',()=>{
 const past=row({code_formation:'',intitule_formation:'Module hors catalogue'}),future=row({code_formation:'',intitule_formation:'Module hors catalogue',date_seance:'01/01/2099',statut:'Planifiée',presence:''});
 for(const rows of [[past,future],[future,past]]){const report=analyze(rows);assert.deepEqual(report.errors,[]);const doc=importGroupTrainings(base(),{groups:report.groups},dch);assert.equal(doc.courses.length,1);assert.equal(doc.sessions.length,2);assert.equal(new Set(doc.records.map(r=>r.courseId)).size,1);}
});
test('modèle simple réel : 4 associations pour 2 salariés et 3 formations, exemples séparés',async()=>{
 const context={};vm.createContext(context);vm.runInContext(await readFile(new URL('../web/assets/xlsx.full.min.js',import.meta.url),'utf8'),context);
 const XLSX=context.XLSX,bytes=await readFile(new URL('../web/documents/Modele_import_multiformations_CDL.xlsx',import.meta.url)),wb=XLSX.read(bytes.toString('base64'),{type:'base64'});
 for(const name of ['Formations','Aide','Exemples'])assert(wb.Sheets[name]);assert.equal(XLSX.utils.sheet_to_json(wb.Sheets.Formations).length,0);
 const report=analyze(XLSX.utils.sheet_to_json(wb.Sheets.Exemples,{raw:true,defval:''}));assert.deepEqual(report.errors,[]);assert.equal(report.sessionCount,3);assert.equal(report.participantCount,4);assert.equal(report.employeeCount,2);
});
test('API multiformations : écriture persistée, rechargement, conflit de révision et rejet atomique d’un lot invalide',async()=>{
 const pg=new PGlite();try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release(){}};let user={id:'admin',name:'Administration',email:'admin@example.test',roles:['academie']};
  const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>client}})});
  const send=body=>handler(new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined}));
  let snapshot=await(await send()).json();let response=await send({revision:snapshot.revision,operations:[],restore:base()});assert.equal(response.status,200);snapshot=await response.json();
  const report=analyze([row({reference_session:'JOURS'}),row({reference_session:'JOURS',date_seance:'02/02/2025',presence:'Absent'}),row({matricule:'002',code_formation:'F02',date_seance:'03/02/2025'})]);assert.deepEqual(report.errors,[]);
  const revision=snapshot.revision;response=await send({revision,groupImport:{groups:report.groups}});assert.equal(response.status,200,await response.clone().text());snapshot=await response.json();assert.equal(snapshot.revision,revision+1);
  const persisted=await(await send()).json();assert.equal(persisted.state.records.length,2);assert.equal(persisted.state.sessions.length,2);
  const record=persisted.state.records.find(r=>r.employeeId==='e1'),session=persisted.state.sessions.find(s=>s.id===record.sessionId);assert.deepEqual(session.occurrences.map(o=>record.attendance[o.id]),['Présent','Absent']);
  assert.equal((await send({revision,groupImport:{groups:report.groups}})).status,409);
  const invalid=analyze([row({date_seance:'01/05/2025'}),row({matricule:'002',code_formation:'F02',date_seance:'02/05/2025'})]);invalid.groups[1].courseId='INCONNU';
  assert.equal((await send({revision:snapshot.revision,groupImport:{groups:invalid.groups}})).status,422);
  let unchanged=await(await send()).json();assert.equal(unchanged.revision,snapshot.revision);assert.deepEqual(unchanged.state,persisted.state);
  user={id:'manager',email:'manager@example.test',roles:['manager']};assert.equal((await send({revision:snapshot.revision,groupImport:{groups:report.groups}})).status,403);
  assert.equal((await pg.query('SELECT count(*) AS count FROM walyah_passport_v3_audit')).rows[0].count,2);
 }finally{await pg.close();}
});

