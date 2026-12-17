import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,applyOperations,diffDocuments,validateDocument,visibleDocument} from '../netlify/lib/domain.mjs';
import {protocolDue,protocolProgress,validateProtocol,correctiveNeeded} from '../shared/training-protocol.mjs';
const admin={role:'admin',academy:true,id:'a',name:'Académie',email:'aca@example.test'};
const manager={id:'m',name:'Manager',role:'manager',email:'m@example.test'};
const initial=()=>({author:'a',date:'2025-11-29',periodStart:'2025-11-28',periodEnd:'2025-11-29',sample:4,numerator:2,target:80,targetAuthor:'DCH',indicator:'Conformité',calculation:'conformes / observés',comment:'Observation',protocol:{version:1,problem:'Écarts',practices:'Pratique observée',nonconformities:'Absence de contrôle',unitLead:'Chef unité',leadFeedback:'Contrôle à renforcer',objectives:'Contrôler les dossiers'}});
const j0=()=>({author:'a',date:'2025-12-02',test:'QCM et simulation',score:'14/20',result:'Satisfaisant',mastered:'Contrôle',gaps:'Vitesse',appreciation:'Autonome sur simulation',recommendation:'Tutorat',protocol:{version:1,understanding:'Acquise',practice:'Simulation de dossier',participantFeedback:'Exercice utile'}});
const terrain=()=>({author:'a',date:'2026-01-01',periodStart:'2025-12-03',periodEnd:'2026-01-01',sample:4,numerator:3,level:'3',situations:'Observations',result:'3/4',evolution:'50 à 75 %',appreciation:'Amélioration',progress:'Double contrôle',limits:'Échantillon restreint',protocol:{version:1,unit:'Accueil',unitLead:'Chef unité',resolution:'Diminué',actionOwner:'Chef unité',actionDue:'2026-01-10'}});
function base(){const doc=emptyDocument();
 doc.employees=[{id:'e',matricule:'E01',nom:'TEST',prenom:'Agent',service:'Accueil',managerEmail:manager.email,skills:[]}];
 doc.sessions=[{id:'s',courseId:'F01',trainer:'Formateur',location:'Salle',mode:'Présentiel',coordinator:'Académie',status:'Réalisée',occurrences:[{id:'o1',date:'2025-12-01',start:'08:00',end:'10:00'},{id:'o2',date:'2025-12-02',start:'08:00',end:'10:00'}]}];
 doc.records=[{id:'r',employeeId:'e',courseId:'F01',decision:'Validée',sessionId:'s',attendance:{o1:'Présent',o2:'Présent'},evaluations:{}}];return doc;}
function write(doc,stage,value,actor=admin){const next=structuredClone(doc);next.records[0].evaluations[stage]=value;return applyOperations(doc,diffDocuments(doc,next),actor,'Protocole');}
test('Protocole · champs obligatoires, diagnostic avant première séance, acquis après dernière séance et J+30',()=>{
 let d=base();const old=initial();delete old.protocol;
 assert.throws(()=>write(d,'initial',old),/Complétez la fiche/);
 assert.throws(()=>write(d,'initial',{...initial(),date:'2025-12-02'}),/début de la formation/);
 assert.throws(()=>write(d,'initial',{...initial(),protocol:{...initial().protocol,objectives:''}}),/Objectifs précis/);
 d=write(d,'initial',initial());
 assert.throws(()=>write(d,'j0',{...j0(),date:'2025-12-01'}),/fin de la session/);
 assert.throws(()=>write(d,'j0',{...j0(),protocol:{...j0().protocol,understanding:'Non évaluée'}}),/compréhension non évaluée/);
 d=write(d,'j0',j0());
 assert.equal(protocolDue(d.sessions[0]),'2026-01-01');
 assert.equal(protocolProgress(d.records[0],d.sessions[0],'2026-01-01').manager,'À réaliser aujourd’hui');
 assert.equal(protocolProgress(d.records[0],d.sessions[0],'2026-01-02').manager,'En retard');
 assert.throws(()=>write(d,'manager',{...terrain(),date:'2025-12-31',periodEnd:'2025-12-30'}),/J\+30/);
 assert.throws(()=>write(d,'manager',{...terrain(),protocol:{...terrain().protocol,actionDue:''}}),/Date de contrôle/);
 assert.throws(()=>write(d,'manager',{...terrain(),protocol:{...terrain().protocol,actionDue:'2025-12-31'}}),/postérieure/);
 assert.throws(()=>write(d,'manager',terrain(),manager),{status:403});
 d=write(d,'manager',terrain());
 assert.equal(d.records[0].evaluations.manager.author,'Académie');
 assert.equal(d.records[0].evaluations.manager.rate,75);
 assert(correctiveNeeded(d.records[0].evaluations.manager.protocol));
 assert.equal(protocolProgress(d.records[0],d.sessions[0],'2026-01-03').manager,'Renseigné');
 assert.throws(()=>write(d,'dch',{author:'a',date:'2026-01-03',status:'Suivi clôturé',appreciation:'Bilan',needs:'Tutorat',actions:'Correction'}),/action corrective/);
 const view=visibleDocument(d,manager);assert.equal(view.records[0].evaluations.manager.protocol.actionDue,'2026-01-10');
 assert(!JSON.stringify(visibleDocument(d,{role:'direction',email:'dg@example.test'})).includes('Chef unité'));
});
test('Anciennes fiches valides et distinctes des nouvelles, résultat non observé non assimilé à une résolution',()=>{
 const d=base(),v=initial();delete v.protocol;d.records[0].evaluations.initial=v;validateDocument(d);
 assert.equal(protocolProgress(d.records[0],d.sessions[0],'2026-01-03').initial,'Ancienne fiche');
 assert.equal(protocolProgress(d.records[0],d.sessions[0],'2026-01-03').manager,'En retard');
 const t=terrain();t.level='N/O';
 assert.throws(()=>validateProtocol('manager',t,d.sessions[0]),/non vérifié/);
});
