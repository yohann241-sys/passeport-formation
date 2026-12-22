import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
globalThis.window={};
await import('../src/experience.js');
const experience=globalThis.window.WalyahExperience;

// Vérification du rendu JavaScript avec un DOM minimal, sans connexion ni données réelles.
async function interfaceContext(){
 const nodes=new Map();const node=key=>{if(!nodes.has(key))nodes.set(key,{innerHTML:'',textContent:'',classList:{add(){},remove(){},toggle(){},contains(){return false;}},append(){},replaceChildren(){this.textContent="";this.innerHTML="";},style:{},dataset:{},setAttribute(){},showModal(){this.open=true;},close(){this.open=false;},addEventListener(){},querySelectorAll(){return [];},querySelector(){return null;},focus(){},remove(){},prepend(){},scrollIntoView(){}});return nodes.get(key);};
 const context={WalyahExperience:experience,console,Intl,Date,URLSearchParams,structuredClone,crypto:webcrypto,setTimeout(){},clearTimeout(){},setInterval(){},localStorage:{getItem(){return null;}},location:{hash:'#pms'},document:{createElement:tag=>node('created:'+tag),querySelector:node,querySelectorAll:()=>[],addEventListener(){},body:node('body'),getElementById:node}};
 context.window=context;context.addEventListener=()=>{};context.WALYAH_CONFIG={mode:'server'};vm.createContext(context);
 for(const path of ['web/data.js','web/ux.js','web/pms.js','web/employee-delete.js','web/training-history.js','web/group-training.js','web/import-review.js','web/employee-photo.js','web/assessment-grid.js','web/employee-assignment.js','web/employee-service.js','web/academy.js','web/permissions.js','web/meetings.js','web/training-protocol.js','web/operations.js','web/form-validation.js','web/app.js']){
  let source=await readFile(new URL('../'+path,import.meta.url),'utf8');if(path==='web/app.js')source=source.replace('\nboot();','\n// Initialisation réseau suspendue dans ce test.');vm.runInContext(source,context,{filename:path});
 }
 return context;
}

test('Interface Académie : sélection des rubriques, effectif unifié et validation sans signature',async()=>{
 const ctx=await interfaceContext();
 vm.runInContext(`state=blankState();authUser={id:'academy',role:'admin',academy:true};acDay='2025-12-15';opWeek=acDay;
 state.employees=[{id:'e',nom:'TEMOIN',prenom:'Personne',matricule:'001',service:'Lab',skills:[]}];
 state.sessions=[{id:'s',courseId:'F01',trainer:'Formateur',status:'Réalisée',occurrences:[{id:'o',date:acDay,start:'09:00',end:'10:00'}],manualParticipants:[{id:'p',nom:'MANUEL',prenom:'Participant',service:'Lab',attendance:{o:'Présent'}}]}];
 state.records=[{id:'r',employeeId:'e',courseId:'F01',sessionId:'s',decision:'Validée',attendance:{o:'Présent'},evaluations:{}}];`,ctx);
 const html=vm.runInContext('acReport()',ctx);assert.match(html,/Personnes formées/);assert.match(html,/2 personne\(s\) formée/);assert.match(html,/name="sections"/);assert.doesNotMatch(html,/TEMOIN|MANUEL/);
 const report=vm.runInContext('opReportingView()',ctx);assert.match(report,/Composer le rapport Direction/);assert.match(report,/2 personne\(s\) formée/);
 const sheet=vm.runInContext('acSheet(acSheets()[0],0)',ctx);assert.match(sheet,/Valider les présences de la session/);
 vm.runInContext("opReportSections=['counts'];",ctx);
 const selected=vm.runInContext('opReportingView()',ctx);assert.doesNotMatch(selected,/Terrain :/);
});
