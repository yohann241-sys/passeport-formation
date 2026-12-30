import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {validateAssessmentGrid,assessmentScore,assessmentTestResult,assessmentExportRows} from '../shared/assessment-grid.mjs';
import {emptyDocument,applyOperations,diffDocuments,visibleDocument} from '../netlify/lib/domain.mjs';
import {createHandler} from '../netlify/functions/passport.mjs';
const admin={id:'a',name:'Administration',email:'admin@example.test',role:'admin',academy:true};
const manager={id:'m',name:'Manager',email:'manager@example.test',role:'manager'};
const criterion=(id,level,weight=1,expected=3)=>({id,category:'Prérequis du poste',label:'Critère '+id,expected,level,weight,comment:'Observation',action:'Tutorat'});
const question=(id,score,max=1)=>({id,label:'Libellé '+id,score,max,answer:'Réponse donnée et correction'});
const trial=(type='Test pratique',score=0,max=20)=>({id:'t',type,label:'Réaliser un exercice',score,max,weight:1,comment:'Observation en situation de travail',questions:[]});
const grid=()=>({version:1,criteria:[criterion('c1',3,2),criterion('c2',1),criterion('c3',null,10)],tests:[trial()]});
function base(){const doc=emptyDocument();doc.employees=[{id:'e',nom:'TEST',matricule:'001',skills:[],managerEmail:manager.email,email:'salarie@example.test'}];doc.records=[{id:'r',employeeId:'e',courseId:'F01',sessionId:null,decision:'Proposée',attendance:{},evaluations:{}}];return doc;}
const change=(doc,actor,fn)=>{const next=structuredClone(doc);fn(next);return applyOperations(doc,diffDocuments(doc,next),actor,'Grille');};
const initial=()=>({author:'Auteur',date:'2026-01-04',indicator:'Conformité',sample:0,numerator:null,periodStart:'2026-01-04',periodEnd:'2026-01-04',target:null,calculation:'Situations conformes / observées',comment:'Non mesuré',grid:grid(),protocol:{version:1,problem:'Prévention',practices:'Observations',nonconformities:'Non constatées',unitLead:'Responsable',leadFeedback:'Besoin de prévention',objectives:'Assimiler les consignes'}});
test('grille : N/O exclu, vrai zéro conservé, coefficients et niveaux attendus distincts',()=>{
 const value=grid();value.summary={competenceScore:20,testScore:20};validateAssessmentGrid(value);
 assert.deepEqual(value.summary,{competenceScore:11.67,testScore:0,criteriaObserved:2,criteriaTotal:3,expectedMet:1,belowExpected:1,testsScored:1,testsTotal:1});
 value.criteria.forEach(c=>c.level=null);value.tests[0].score=null;validateAssessmentGrid(value);assert.equal(value.summary.competenceScore,null);assert.equal(value.summary.testScore,null);
 value.criteria=[criterion('zero',0)];assert.equal(assessmentScore(value).competenceScore,0);assert.equal(assessmentScore(value).belowExpected,1);
});
test('QCM : libellés et notes par question, total automatique et épreuve incomplète exclue',()=>{
 const value={version:1,criteria:[],tests:[{...trial('QCM',20),questions:[question('q1',0,2),question('q2',3,3)]}]};
 validateAssessmentGrid(value);assert.equal(value.tests[0].score,3);assert.equal(value.tests[0].max,5);assert.equal(value.summary.testScore,12);
 value.tests[0].questions[1].score=null;validateAssessmentGrid(value);assert.equal(value.tests[0].score,null);assert.equal(value.summary.testScore,null);assert.equal(assessmentTestResult(value.tests[0]).answered,1);
});
test('grille : notes hors barème, coefficients invalides et données incohérentes refusés',()=>{
 for(const mutate of [g=>g.criteria[0].level=-1,g=>g.criteria[0].level=2.5,g=>g.criteria[0].expected=0,g=>g.criteria[0].weight=0,g=>g.criteria[0].label='',g=>g.criteria[0].category='Inconnue',g=>g.tests[0].score=21,g=>g.tests[0].max=0,g=>g.tests[0].score=NaN,g=>g.tests[0].score=0.015,g=>g.tests[0].type='Inconnu',g=>g.criteria.push({...g.criteria[0]}),g=>g.tests[0].questions=[question('q',1)],g=>{g.tests[0].type='QCM';g.tests[0].questions=[question('q',2,1)];}]){const value=grid();mutate(value);assert.throws(()=>validateAssessmentGrid(value),{status:422});}
});
test('grille d’entrée : auteurs vérifiés, versions précédentes conservées et périmètre protégé',()=>{
 let doc=change(base(),admin,n=>{n.employees[0].baselineGrid=grid();n.employees[0].baselineGridUpdatedBy='Usurpé';n.employees[0].baselineGridHistory=[{grid:grid(),author:'Inventé'}];});
 assert.equal(doc.employees[0].baselineGridUpdatedBy,admin.name);assert.deepEqual(doc.employees[0].baselineGridHistory,[]);
 const old=structuredClone(doc.employees[0].baselineGrid);
 doc=change(doc,admin,n=>{n.employees[0].baselineGrid.criteria[0].level=4;n.employees[0].baselineGridHistory=[];});
 assert.deepEqual(doc.employees[0].baselineGridHistory[0].grid,old);assert.equal(doc.employees[0].baselineGridHistory[0].author,admin.name);
 assert.throws(()=>change(doc,manager,n=>n.employees[0].baselineGrid.criteria[0].level=2),{status:403});
 assert.equal(visibleDocument(doc,{role:'direction',email:'dg@example.test'}).employees.length,0);
 assert.equal(visibleDocument(doc,{...manager,email:'autre@example.test'}).employees.length,0);
});
test('grille formation : rôle et verrouillage de chaque appréciation conservés',()=>{
 let doc=change(base(),admin,n=>n.records[0].evaluations.initial=initial());
 assert.equal(doc.records[0].evaluations.initial.author,admin.name);assert.equal(doc.records[0].evaluations.initial.grid.summary.testScore,0);
 doc=change(doc,admin,n=>n.records[0].evaluations.initial.grid.criteria[0].level=4);
 assert.equal(doc.records[0].evaluationHistory.length,1);assert.equal(doc.records[0].evaluationHistory[0].grid.criteria[0].level,3);
 assert.throws(()=>change(doc,{...manager,email:'autre@example.test'},n=>n.records[0].evaluations.initial.grid.criteria[0].level=2),{status:403});
 assert.throws(()=>change(doc,{...manager,role:'collaborateur'},n=>n.records[0].evaluations.initial.grid.criteria[0].level=2),{status:403});
});
test('export : critères, observations et questions QCM gardent leur libellé et leurs points',()=>{
 const value=grid();value.tests=[{...trial('QCM'),questions:[question('q1',0,2),question('q2',null,3)]}];validateAssessmentGrid(value);
 const rows=assessmentExportRows(value,{matricule:'001',etape:'Bilan d’entrée'});
 assert.equal(rows.length,6);assert.equal(rows[2].niveau,'N/O');assert.equal(rows[3].note,'N/O');assert.equal(rows[4].note,0);assert.equal(rows[4].bareme,2);assert.equal(rows[4].libelle,'Libellé q1');assert.equal(rows[4].matricule,'001');assert.equal(rows[5].note,'N/O');
});
test('API Postgres : grille partagée persistée, recalcul côté serveur et rejet atomique d’une note invalide',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release(){}},handler=createHandler({getUser:async()=>({id:'a',name:admin.name,email:admin.email,roles:['admin']}),getDatabase:()=>({pool:{connect:async()=>client}})});
  const request=body=>new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined});
  let snapshot=await(await handler(request())).json();
  const next=base();next.employees[0].baselineGrid=grid();next.employees[0].baselineGrid.summary={competenceScore:20,testScore:20};
  let response=await handler(request({revision:snapshot.revision,operations:diffDocuments(snapshot.state,next)}));assert.equal(response.status,200,await response.clone().text());snapshot=await response.json();assert.equal(snapshot.state.employees[0].baselineGrid.summary.competenceScore,11.67);
  const bad=structuredClone(snapshot.state);bad.employees[0].baselineGrid.tests[0].score=25;
  response=await handler(request({revision:snapshot.revision,operations:diffDocuments(snapshot.state,bad)}));assert.equal(response.status,422);
  const reloaded=await(await handler(request())).json();assert.equal(reloaded.revision,snapshot.revision);assert.equal(reloaded.state.employees[0].baselineGrid.tests[0].score,0);
 }finally{await pg.close();}
});
