import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument} from '../netlify/lib/domain.mjs';
import {applyOperationalCommand,currentOperationalReport,operationalSummary,reportBody} from '../shared/operations.mjs';
import {trainingSummary,reportText,currentTrainingReport} from '../shared/academy.mjs';

const today='2026-12-23', earlier='2026-12-15';
const actor={id:'test',name:'Test',role:'admin',academy:true};
function scenario(){
 const doc=emptyDocument();doc.academyData={operations:{anomalies:[{id:'a',service:'Laboratoire',title:'Exemple',status:'Ouverte',date:earlier,severity:'Modérée'}]}};
 let n=0;
 const run=(input)=>applyOperationalCommand(doc,input,actor,today,{id:'test'+(++n),at:today+'T10:00:00Z'});
 const save=(overrides={},id)=>{run({action:'ops-save',collection:'actions',id,value:{anomalyId:'a',title:'Exemple privé',owner:'Personne confidentielle',type:'Formation',due:today,status:'Réalisée',evidence:'Preuve privée',...overrides}});return doc.academyData.operations.actions.at(-1);};
 return {doc,run,save};
}
test('un rapport déjà transmis est réédité sur la période, en conservant la transmission et les rubriques',()=>{
 const {doc,run,save}=scenario();
 const result=run({action:'ops-report',day:earlier,sections:['anomalies','notes'],notes:'Priorité validée'});
 const saved=doc.academyData.operations.reports[0],snapshot=structuredClone(saved);
 assert.match(saved.body,/Actions effectuées : 0/);
 const a=save({completedDate:earlier});
 save({completedDate:today}); // autre semaine
 save({status:'En cours',completedDate:earlier}); // non réalisée
 const current=currentOperationalReport(doc,saved,today);
 assert(current.changed);assert.match(current.body,/Actions effectuées : 1/);assert.match(current.body,/Laboratoire · Formation \(1\)/);assert.match(current.body,/Priorité validée/);
 assert(!current.body.includes('Personne confidentielle'));assert(!current.body.includes('Preuve privée'));assert(!current.body.includes('Modules dispensés'));
 assert.deepEqual(saved,snapshot);assert.equal(result.report.body,snapshot.body);
 assert.equal(doc.academyData.operations.reports.length,1);assert.equal(doc.messages.length,0);
 save({status:'Vérifiée',evidence:'Vérifiée'},a.id); // pas de double comptage ni de déplacement
 assert.match(currentOperationalReport(doc,saved,today).body,/Actions effectuées : 1/);
 assert.equal(doc.academyData.operations.actions[0].completedDate,earlier);
});
test('rapport formation : les actions rétroactives enrichissent la version actuelle et préservent les notes',()=>{
 const {doc,save}=scenario(),notes={actions:'Rappel manuel'},sections=['actions'];
 const body=reportText(trainingSummary(doc,[],earlier),notes,sections),saved={start:'2026-12-14',body,notes,sections};
 save({completedDate:earlier});save({completedDate:earlier,type:'Audit / contrôle'});
 const current=currentTrainingReport(doc,saved);
 assert(current.changed);assert.match(current.body,/Rappel manuel/);assert.match(current.body,/Actions effectuées : 2/);assert.match(current.body,/Audit \/ contrôle \(1\)/);assert.equal(saved.body,body);
 const omitted={...saved,sections:['counts'],body:reportText(trainingSummary(doc,[],earlier),notes,['counts'])};
 assert(!currentTrainingReport(doc,omitted).body.includes('Actions effectuées'));
});
test('date de réalisation limitée à aujourd’hui ; données anciennes sans date explicite restent distinguées',()=>{
 const {doc,save}=scenario();assert.throws(()=>save({completedDate:'2026-12-24'}),/Date invalide/);
 save();assert.equal(doc.academyData.operations.actions[0].completedDate,today);
 doc.academyData.operations.actions.push({id:'legacy',service:'Accueil',type:'Communication',status:'Vérifiée',verifiedDate:earlier});
 const m=operationalSummary(doc,today,earlier);assert.equal(m.completedActions.total,1);assert.match(reportBody(m,'',['anomalies']),/1 date\(s\) de référence/);
});
test('les anciens rapports opérationnels récupèrent les notes de la transmission sans invention',()=>{
 const {doc,save}=scenario();const sections=['anomalies','notes'];
 const saved={start:'2026-12-14',sections,body:reportBody(operationalSummary(doc,today,earlier),'Note originale',sections)};
 save({completedDate:earlier});assert.match(currentOperationalReport(doc,saved,today).body,/Note originale/);
});
