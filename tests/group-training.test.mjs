import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';
import {PDFDocument} from 'pdf-lib';
import {analyzeGroupWorkbook,sessionExportRows,importTime} from '../shared/group-training.mjs';
import {zipOriginalFiles} from '../shared/file-bundles.mjs';
import {combineExternalCertificates} from '../src/certificate-pdf.js';
import {emptyDocument,importGroupTrainings,visibleDocument,applyOperations,diffDocuments} from '../netlify/lib/domain.mjs';
const dch={id:'dch',name:'DCH',email:'dch@example.test',role:'dch'};
const manager={id:'manager',name:'Manager',email:'manager@example.test',role:'manager'};
function base(){const d=emptyDocument();d.employees=[{id:'e1',matricule:'001',nom:'PREMIER',prenom:'Test',service:'Accueil',managerEmail:manager.email,skills:[]},{id:'e2',matricule:'002',nom:'DEUXIEME',prenom:'Test',service:'Soins',managerEmail:'other@example.test',skills:[]}];return d;}
const group=(overrides={})=>({ref:'EXT-2025-001',courseId:'F01',title:'',trainer:'Organisme formateur',location:'CDL',mode:'Présentiel',status:'Réalisée',externalTraining:true,provider:'Organisme externe',evidence:'Registre signé',requestDate:'2025-01-01',notes:'',occurrences:[{date:'2025-02-01',start:'08:00',end:'10:00'}],participants:[{employeeId:'e1',presence:'Présent',certificateFile:'001.pdf'},{employeeId:'e2',presence:'Absent',certificateFile:''}],...overrides});
const sessionRows=()=>[{reference_session:'EXT-2025-001',code_formation:'F01',intitule_formation:'',date_seance:'01/02/2025',heure_debut:'08:00',heure_fin:'10:00',formateur_organisme:'Organisme formateur',lieu:'CDL',modalite:'Présentiel',statut:'Réalisée',formation_externe:'Oui',organisme_externe:'Organisme externe',justificatif:'Registre signé',date_demande:'01/01/2025',notes:''}];
const participants=()=>[{reference_session:'EXT-2025-001',matricule:'001',presence:'Présent',certificat_fichier:'001.pdf'},{reference_session:'EXT-2025-001',matricule:'002',presence:'Absent',certificat_fichier:''}];

test('import groupé : références, matricules texte, dates et horaires Excel normalisés',()=>{
 const report=analyzeGroupWorkbook(sessionRows(),participants(),base().employees,[{id:'F01'}]);assert.deepEqual(report.errors,[]);assert.equal(report.sessionCount,1);assert.equal(report.participantCount,2);assert.equal(report.groups[0].occurrences[0].date,'2025-02-01');assert.equal(report.groups[0].participants[0].employeeId,'e1');assert.equal(report.groups[0].participants[0].certificateFile,'001.pdf');assert.equal(importTime(8/24),'08:00');assert.equal(importTime('9h30'),'09:30');assert.equal(importTime('24:00'),'');
});
test('import groupé : erreurs détaillées et numéros réels des lignes Excel',()=>{
 const rows=sessionRows();rows[0].__rowNum__=9;rows[0].heure_fin='07:00';const people=participants();people.push({...people[0]});people[1].matricule='inconnu';
 const r=analyzeGroupWorkbook(rows,people,base().employees,[{id:'F01'}]);assert(r.errors.some(e=>e.row===10&&e.message.includes('horaires')));assert(r.errors.some(e=>e.message.includes('introuvable')));assert(r.errors.some(e=>e.message.includes('répété')));
 const invalid=sessionRows();invalid[0].formation_externe='Oui';invalid[0].organisme_externe='';invalid[0].date_seance='2099-01-01';const future=analyzeGroupWorkbook(invalid,participants(),base().employees,[{id:'F01'}]);assert(future.errors.some(e=>e.message.includes('externe')));assert(future.errors.some(e=>e.message.includes('future')));
});
test('import collectif réalisé : session unique, présences distinctes et certificat référencé',()=>{
 const current=base(),d=importGroupTrainings(current,{groups:[group()]},dch);assert.equal(current.sessions.length,0);assert.equal(d.sessions.length,1);assert.equal(d.records.length,2);assert.equal(d.sessions[0].externalTraining,true);assert.equal(d.sessions[0].provider,'Organisme externe');assert.equal(d.sessions[0].importRef,'EXT-2025-001');assert.equal(d.records[0].certificateFileHint,'001.pdf');assert.equal(Object.values(d.records[0].attendance)[0],'Présent');assert.equal(Object.values(d.records[1].attendance)[0],'Absent');assert.deepEqual(d.records[0].evaluations,{});
 const report=sessionExportRows(d,d.sessions[0].id,[{id:'F01',title:'Formation test'}]);assert.equal(report.participants.length,2);assert.equal(report.participants[0].heures_presentes,2);assert.equal(report.participants[1].heures_presentes,0);assert.equal(report.sessions[0].formation_externe,'Oui');
});
test('sessions à venir : demandes existantes rattachées et présences prématurées refusées',()=>{
 const d=base();d.records=[{id:'request',employeeId:'e1',courseId:'F01',createdDate:'2025-01-01',decision:'Proposée',sessionId:null,evaluations:{},attendance:{}}];
 const g=group({status:'Planifiée',ref:'PLAN-2099',occurrences:[{date:'2099-01-01',start:'08:00',end:'10:00'}],participants:[{employeeId:'e1',presence:'À renseigner',certificateFile:''}]});
 const next=importGroupTrainings(d,{groups:[g]},dch);assert.equal(next.records.length,1);assert.equal(next.records[0].id,'request');assert.equal(next.records[0].decision,'Validée');assert.equal(next.records[0].createdDate,'2025-01-01');assert.equal(next.sessions[0].status,'Planifiée');
 assert.throws(()=>importGroupTrainings(d,{groups:[{...g,participants:[{employeeId:'e1',presence:'Présent'}]}]},dch),/non réalisée/);
});
test('import atomique : doublons, conflits et droits ne laissent pas de sessions partielles',()=>{
 const d=base();assert.throws(()=>importGroupTrainings(d,{groups:[group(),group()]},dch),/déjà importée/);assert.equal(d.records.length,0);
 const next=importGroupTrainings(d,{groups:[group()]},dch);assert.throws(()=>importGroupTrainings(next,{groups:[group()]},dch),/déjà importée/);
 const conflict=group({ref:'AUTRE',courseId:'F02'});assert.throws(()=>importGroupTrainings(next,{groups:[conflict]},dch),/Conflit de planning/);
 for(const role of ['manager','collaborateur','direction'])assert.throws(()=>importGroupTrainings(d,{groups:[group()]},{...manager,role}),{status:403});
});
test('export collectif : le périmètre manager exclut les autres participants',()=>{
 const d=importGroupTrainings(base(),{groups:[group()]},dch),view=visibleDocument(d,manager),rows=sessionExportRows(view,d.sessions[0].id,[{id:'F01'}]);assert.equal(rows.participants.length,1);assert.equal(rows.participants[0].matricule,'001');assert(!JSON.stringify(rows).includes('DEUXIEME'));
});
test('export multiséances : les présences variables restent explicites',()=>{
 const d=importGroupTrainings(base(),{groups:[group({occurrences:[{date:'2025-02-01',start:'08:00',end:'10:00'},{date:'2025-02-02',start:'08:00',end:'10:00'}]})]},dch);d.records[0].attendance[d.sessions[0].occurrences[1].id]='Absent';
 const rows=sessionExportRows(d,d.sessions[0].id,[{id:'F01'}]);assert.equal(rows.participants[0].presence,'À renseigner');assert.match(rows.participants[0].note_presence,/différentes/);assert.equal(rows.attendance.length,4);assert.equal(rows.attendance.filter(r=>r.matricule==='001'&&r.presence==='Présent').length,1);
});
test('modèle XLSX livré : feuilles, exemples et matricules interprétés par le vrai lecteur de l’application',async()=>{
 const context={};vm.createContext(context);vm.runInContext(await readFile(new URL('../web/assets/xlsx.full.min.js',import.meta.url),'utf8'),context);const XLSX=context.XLSX;
 const bytes=await readFile(new URL('../web/documents/Modele_import_formations_groupees_CDL.xlsx',import.meta.url)),wb=XLSX.read(bytes.toString('base64'),{type:'base64',cellDates:false});
 for(const name of ['Sessions','Participants','Aide','Exemple Sessions','Exemple Participants'])assert(wb.Sheets[name],name);
 const report=analyzeGroupWorkbook(XLSX.utils.sheet_to_json(wb.Sheets['Exemple Sessions'],{defval:''}),XLSX.utils.sheet_to_json(wb.Sheets['Exemple Participants'],{defval:''}),base().employees,[]);assert.deepEqual(report.errors,[]);assert.equal(report.groups[0].participants.length,2);assert.equal(report.groups[0].externalTraining,true);
 assert.equal(XLSX.utils.sheet_to_json(wb.Sheets.Sessions).length,0);
});
test('certificats PDF groupés : originaux assemblés et fichiers invalides signalés sans export partiel',async()=>{
 const make=async()=>{const pdf=await PDFDocument.create();pdf.addPage();return pdf.save();};
 const bytes=await combineExternalCertificates([{name:'001.pdf',mime:'application/pdf',bytes:await make()},{name:'002.pdf',mime:'application/pdf',bytes:await make()}]);assert.equal((await PDFDocument.load(bytes)).getPageCount(),2);
 await assert.rejects(combineExternalCertificates([{name:'invalide.pdf',mime:'application/pdf',bytes:new Uint8Array([1,2,3])}]),/invalide.pdf/);
});
test('archive ZIP des originaux : lecture indépendante, noms accentués et octets identiques',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'cdl-certificates-'));try{const zip=zipOriginalFiles([{name:'001_certificat_école.pdf',bytes:new Uint8Array([0,1,2,255])},{name:'002.pdf',bytes:new TextEncoder().encode('%PDF-test')}]);const path=join(directory,'originaux.zip');await writeFile(path,zip);const output=execFileSync('python3',['-c',"import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None; assert z.read('001_certificat_école.pdf')==bytes([0,1,2,255]); assert z.read('002.pdf')==b'%PDF-test'; print('ok')",path],{encoding:'utf8'});assert.equal(output.trim(),'ok');}finally{await rm(directory,{recursive:true,force:true});}
});
test('certificats joints : les métadonnées ne peuvent pas être injectées par une opération libre',()=>{
 const d=importGroupTrainings(base(),{groups:[group()]},dch),next=structuredClone(d);next.records[0].externalCertificate={id:'faux',name:'faux.pdf'};assert.throws(()=>applyOperations(d,diffDocuments(d,next),dch,'Fausse pièce jointe'),{status:403});
});
