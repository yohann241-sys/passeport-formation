import {test} from 'node:test';
import assert from 'node:assert/strict';
import {employeeSource,analyzeEmployeeSync} from '../shared/employee-sync.mjs';
import {emptyDocument,reviewTrainingImport,visibleDocument,diffDocuments} from '../netlify/lib/domain.mjs';
import {createNotifications,extraNotificationOps,appendReminders,readChannel} from '../netlify/lib/notifications.mjs';
import {processImportReview} from '../shared/import-review.mjs';
const admin={id:'admin',email:'academy@test.example',name:'Académie',role:'admin',academy:true};
const manager={id:'manager',email:'manager@test.example',name:'Manager',role:'manager',readOnly:true};
const other={id:'other',email:'other@test.example',name:'Autre',role:'manager',readOnly:true};
const dch={id:'dch',email:'dch@test.example',name:'DCH',role:'dch'};
const mapping={matricule:0,nom:1,prenom:2,service:3,poste:4,email:5,managerEmail:6};
const existing={id:'existing',matricule:'001',nom:'DUPONT',prenom:'Jean',service:'Accueil',poste:'Agent',email:'jean@test.example',managerEmail:manager.email,skills:[],baselineNotes:'Garder le bilan'};
const rows=[['001','Dupont','Jean','Laboratoire','','',''],['002','Mba','Alice','Accueil','Agent','alice@test.example',manager.email],['003','Dupont','Jean','Accueil','','',''],['004','Nom','X','Accueil','','',''],['004','Nom','X','Accueil','','',''],['005','Autre','Y','Accueil','','invalide','']];
test('Synchronisation : créations, mises à jour, cellules vides conservées, doublons et identités ambiguës isolés',()=>{
 const source=employeeSource(rows,mapping);
 const d=emptyDocument();d.employees=[structuredClone(existing)];
 const report=analyzeEmployeeSync(source,d.employees);
 // Le nom répété dans le fichier est ambigu même sur un matricule existant.
 assert.equal(report.creates,1);assert.equal(report.updates,0);assert.equal(report.review,5);
 const result=processImportReview(d,{action:'sync-employees',name:'RH.xlsx',source},admin,'2026-12-17');
 assert.equal(result.stats.creates,1);assert.equal(d.employees.length,2);assert.equal(d.importReviews[0].source.tables[0].rows.length,5);
 const newEmployee=d.employees[1];assert.equal(newEmployee.matricule,'002');assert.equal(newEmployee.baselineStatus,'À compléter');
 assert.equal(visibleDocument(d,manager).employees.length,2);assert.equal(visibleDocument(d,other).employees.length,0);
 const partial=employeeSource([['001','Laboratoire']],{matricule:0,service:1});
 processImportReview(d,{action:'sync-employees',name:'RH-update.xlsx',source:partial},admin,'2026-12-17');
 assert.equal(d.employees[0].service,'Laboratoire');assert.equal(d.employees[0].poste,'Agent');assert.equal(d.employees[0].baselineNotes,'Garder le bilan');assert.equal(d.employees[0].id,'existing');
 const retry=processImportReview(d,{action:'sync-employees',name:'RH-update.xlsx',source:partial},admin,'2026-12-17');assert.equal(retry.stats.unchanged,1);assert.equal(d.employees.length,2);
});
test('Import salarié : réanalyse serveur, anomalies conservées et import corrigé sans supprimer les dossiers',()=>{
 const d=emptyDocument();d.employees=[structuredClone(existing)];const source=employeeSource([['002','Mba','Alice'],['003','Dupont','Jean']],mapping);
 const next=reviewTrainingImport(d,{action:'sync-employees',name:'RH.xlsx',source},admin);
 assert.equal(next.employees.length,2);assert.equal(next.importReviews.length,1);assert.equal(d.employees.length,1);
 const id=next.importReviews[0].id;
 assert.throws(()=>reviewTrainingImport(d,{action:'sync-employees',name:'RH.xlsx',source},manager),{status:403});
 const corrected=reviewTrainingImport(next,{action:'edit',id,sheet:'Salariés',line:3,values:{matricule:'003',nom:'MINKO',prenom:'Emilie'},excluded:false,reason:'Identité vérifiée'},admin);
 const done=reviewTrainingImport(corrected,{action:'import',id},admin);
 assert.equal(done.importReviews[0].status,'Importé');assert.equal(done.employees.length,3);assert.equal(done.employees[0].id,existing.id);
 createNotifications(d,next,[...diffDocuments(d,next),...extraNotificationOps(d,next)],admin);
 assert(visibleDocument(next,admin).notifications.some(n=>n.view==='imports'&&n.targetId===id));
 assert(visibleDocument(next,dch).notifications.some(n=>n.view==='employees'&&n.targetId===next.employees[1].id));
 assert(!visibleDocument(next,other).notifications.length);assert(!visibleDocument(next,manager).notifications.some(n=>n.view==='imports'));
});
test('Rappels à échéance : stables, ciblés, reçus persistants, pas de rappel après clôture',()=>{
 const d=emptyDocument();d.employees=[structuredClone(existing)];d.sessions=[{id:'s',status:'Réalisée',occurrences:[{date:'2026-10-01'}]}];d.records=[{id:'r',employeeId:'existing',sessionId:'s',courseId:'F01',decision:'Validée',evaluations:{j0:{}}}];
 const before=appendReminders({...d,notifications:[]},d,admin,'2026-10-30');assert.equal(before.notifications.length,0);
 assert.equal(appendReminders({...d,notifications:[]},d,manager,'2026-10-31').notifications.length,0);
 const visible=appendReminders({...d,notifications:[]},d,dch,'2026-10-31');assert.equal(visible.notifications.length,1);assert.equal(visible.notifications[0].stage,'manager');
 const id=visible.notifications[0].id,read=readChannel(d,visible,dch,{kind:'notifications',ids:[id]});
 const again=appendReminders({...read,notifications:[]},read,dch,'2026-11-02');assert.equal(again.notifications[0].id,id);assert.deepEqual(again.notifications[0].readBy,[dch.id]);
 assert.throws(()=>readChannel(d,{notifications:[]},other,{kind:'notifications',ids:[id]}),{status:403});
 const dismissed=readChannel(read,again,dch,{kind:'notifications',ids:[id],action:'dismiss'});
 assert.equal(appendReminders({...dismissed,notifications:[]},dismissed,dch,'2026-11-03').notifications.length,0);
 assert.equal(appendReminders({...dismissed,notifications:[]},dismissed,admin,'2026-11-03').notifications.length,1);
 assert.throws(()=>readChannel(d,{notifications:[]},other,{kind:'notifications',ids:[id],action:'dismiss'}),{status:403});
 assert.deepEqual(readChannel(dismissed,{notifications:[]},dch,{kind:'notifications',ids:[id],action:'dismiss'}).notificationDismissals,dismissed.notificationDismissals);

 d.records[0].evaluations.dch={status:'Suivi clôturé'};
 assert.equal(appendReminders({...d,notifications:[]},d,admin,'2026-11-02').notifications.length,0);
});

test('Norme RH : en-tête réel après titre, total ignoré, dates et 10 colonnes seulement',async()=>{
 const {employeeHeaderIndex,isOfficialHRHeader,suggestMapping}=await import('../shared/employee-import.mjs');
 const headers=['Matr.','Nom(s)','Prénom(S)','Civilité','Nationalité','Date Naiss.','Type de contrat','Date Entrée','Date de fin','No CNSS','No CNAMGS','Nb Enf.','Situation','Code d’Affectation','Poste','Département/Service'];
 assert.equal(employeeHeaderIndex([['Titre'],[],['Année'],headers]),3);
 assert.equal(isOfficialHRHeader(headers),true);
 const m=suggestMapping(headers,{rh:true});
 const row=id=>[id,'FICTIF','Ada','F','NON IMPORTÉ','12/02/1990','CDI',45000,'','NON IMPORTÉ','NON IMPORTÉ','','','','Agent','Opérations'];
 const source=employeeSource([row('X001'),['TOTAUX',1]],m,{firstRow:5,identityMode:'matricule-rh'});
 assert.equal(source.tables[0].rows.length,1);assert.equal(source.tables[0].rows[0].line,5);
 assert.equal(Object.keys(source.tables[0].rows[0].values).length,10);
 assert(!JSON.stringify(source).includes('NON IMPORTÉ'));
 const check=analyzeEmployeeSync(source,[]);
 assert.equal(check.creates,1);assert.equal(check.entries[0].employee.birthDate,'1990-02-12');assert.equal(check.entries[0].employee.hireDate,'2023-03-15');
});

test('Norme RH : matricule unique fait foi, unité et historique conservés ; anomalies isolées',()=>{
 const map={matricule:0,nom:1,prenom:2,civilite:3,birthDate:4,contractType:5,hireDate:6,endDate:7,poste:8,department:9};
 const row=(mat,nom,prenom,end='',type='CDI')=>[mat,nom,prenom,'F','1990-02-02',type,'2024-01-01',end,'Agent','Opérations'];
 const source=employeeSource([row('001','Nom rectifié','Élodie'),row('X002','NOUVEAU','Ada'),row('X003','FICTIF','Bob','31/04/2027','CDD'),row('X004','FICTIF','Cam','2023-01-01','CDD')],map,{identityMode:'matricule-rh'});
 const doc=emptyDocument();doc.employees=[{...existing,endDate:'2027-01-01',photo:{ref:'stable'},baselineNotes:'Garder le bilan'}];
 const result=processImportReview(doc,{action:'sync-employees',name:'RH-officiel.xlsx',source},admin,'2026-12-18');
 assert.deepEqual(result.stats,{creates:1,updates:1,unchanged:0,review:2});
 assert.equal(doc.employees[0].id,'existing');assert.equal(doc.employees[0].nom,'NOM RECTIFIÉ');assert.equal(doc.employees[0].prenom,'Élodie');
 assert.equal(doc.employees[0].department,'Opérations');assert.equal(doc.employees[0].service,'Accueil');assert.equal(doc.employees[0].endDate,'');assert.equal(doc.employees[0].email,existing.email);
 assert.equal(doc.employees[0].photo.ref,'stable');assert.equal(doc.employees[0].baselineNotes,'Garder le bilan');
 assert.equal(doc.employees[1].service,'Opérations');assert.equal(doc.employees[1].baselineStatus,'À compléter');assert.equal(doc.importReviews[0].source.identityMode,'matricule-rh');
 const retry=processImportReview(doc,{action:'sync-employees',name:'RH-officiel.xlsx',source},admin,'2026-12-18');
 assert.equal(retry.stats.unchanged,2);assert.equal(doc.importReviews.length,1);assert.equal(doc.employees.length,2);
 assert.equal(visibleDocument(doc,manager).employees[0].birthDate,undefined);assert.equal(visibleDocument(doc,admin).employees[0].birthDate,'1990-02-02');
});
