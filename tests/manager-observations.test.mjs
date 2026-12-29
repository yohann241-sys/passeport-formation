import {test} from 'node:test';
import assert from 'node:assert/strict';
import {emptyDocument,visibleDocument} from '../netlify/lib/domain.mjs';
import {effectiveActor,changeAccess,listAccounts} from '../netlify/lib/permissions.mjs';
import {academyCommand} from '../netlify/lib/academy.mjs';
import {employeeOperationalHistory,employeeObservationSummary,observationTrainingNeeds,SERVICE_OBSERVATION_GRIDS,applyOperationalCommand} from '../shared/operations.mjs';
const root={id:'root',email:'root@example.test',role:'admin',academy:true,name:'Académie'};
const manager={id:'manager',email:'manager@example.test',role:'manager',name:'Manager'};
const date='2025-12-10',stamp={id:'ob1',at:date+'T10:00:00Z',by:'root'};
const grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.id==='preset-service-common');
const checks=grid.criteria.map((label,i)=>({label,result:i===0?'Partiel':'Non observé',comment:''}));
const setup=()=>{const doc=emptyDocument();doc.employees=['e1','e2','e3'].map((id,i)=>({id,nom:'TEST'+i,prenom:'Exemple',matricule:'M'+i,service:'Accueil',poste:'Agent',managerEmail:manager.email,skills:[]}));return doc;};
test('Grille nominative : résultat individuel, pas attribué aux intervenants, et analyse filtrée',()=>{
 const doc=setup(),value={date,type:'Grille métier',service:'Accueil',job:'Agent',title:'Test',gridId:grid.id,checks,employeeId:'e1',observationScope:'individual',facts:[],recordId:''};
 applyOperationalCommand(doc,{action:'ops-save',collection:'observations',value},root,date,stamp);
 assert.equal(employeeObservationSummary(doc,'e1').partial,1);assert.equal(employeeOperationalHistory(doc,'e2').length,0);
 assert.deepEqual(observationTrainingNeeds(doc,date,date,'e1')[0].employeeIds,['e1']);assert.equal(observationTrainingNeeds(doc,date,date,'e2').length,0);
 assert.throws(()=>applyOperationalCommand(doc,{action:'ops-save',collection:'observations',value:{...value,employeeId:''}},root,date,{...stamp,id:'bad'}),{status:422});
 assert.throws(()=>applyOperationalCommand(doc,{action:'ops-save',collection:'observations',value:{...value,observationScope:'collective'}},root,date,{...stamp,id:'bad'}),{status:422});
});
test('Affectation nominative remplace les services et anciens rattachements ; révocation immédiate',async()=>{
 let doc=setup();const u={id:manager.id,email:manager.email,roles:['manager']},dir={listUsers:async({page})=>page===1?[u]:[],getUser:async()=>u};
 const info=(await listAccounts(dir,doc,root))[0];
 doc=await changeAccess(dir,doc,root,{action:'save',id:info.id,email:info.email,previous:'manager',wasSuspended:false,profile:'manager',services:null,employeeIds:['e1']});
 assert.deepEqual(visibleDocument(doc,manager).employees.map(e=>e.id),['e1']);
 doc.employees[0].service='Soins';assert.deepEqual(visibleDocument(doc,manager).employees.map(e=>e.id),['e1']);
 const current=(await listAccounts(dir,doc,root))[0];assert.deepEqual(current.employeeIds,['e1']);assert.equal(current.scopeMode,'employees');
 doc=await changeAccess(dir,doc,root,{action:'save',id:info.id,email:info.email,previous:'manager',wasSuspended:false,profile:'manager',services:['Accueil'],employeeIds:null});
 assert.deepEqual(visibleDocument(doc,manager).employees.map(e=>e.id),['e2','e3']);
 assert.throws(()=>effectiveActor(doc,{id:'e1',email:'emp@example.test',roles:['collaborateur']}),{status:403});
});
test('Manager : écrit uniquement dans son périmètre, projection sans données des autres ni registre Académie',async()=>{
 let doc=setup();doc.academyData={managedEmails:[manager.email],managerEmployeeGrants:[{email:manager.email,employeeIds:['e1']}]};
 const cmd={action:'manager-observation-save',employeeId:'e1',value:{date,gridId:grid.id,checks,notes:'Un constat'}};
 await assert.rejects(academyCommand(null,doc,{...cmd,employeeId:'e2'},manager),{status:403});
 await assert.rejects(academyCommand(null,doc,{action:'ops-save',collection:'observations',value:cmd.value},manager),{status:403});
 doc=await academyCommand(null,doc,cmd,manager);const o=doc.academyData.operations.observations[0];assert.equal(o.employeeId,'e1');assert.equal(o.createdBy,manager.id);
 const view=visibleDocument(doc,manager);assert.equal(view.academyData,undefined);assert.equal(view.managerObservations.length,1);assert.equal(view.managerObservations[0].editable,true);
 // A round can mention different people. Only its explicit subject receives grades.
 doc.academyData.operations.observations.push({id:'round',type:'Ronde quotidienne',roundStatus:'Clôturée',date,points:[{id:'p',service:'Accueil',gridEmployeeId:'e2',employeeIds:['e1'],checks}]});
 assert.equal(visibleDocument(doc,manager).managerObservations.length,1);
 assert.equal(employeeObservationSummary(doc,'e1').grids,1);assert.equal(employeeObservationSummary(doc,'e2').grids,1);
 doc=await academyCommand(null,doc,{...cmd,id:o.id},manager);
 const other={...manager,id:'other',email:'other@example.test'};doc.academyData.managerEmployeeGrants.push({email:other.email,employeeIds:['e1']});
 assert.equal(visibleDocument(doc,other).managerObservations[0].editable,false);
 await assert.rejects(academyCommand(null,doc,{...cmd,id:o.id},other),{status:403});
 doc.academyData.managerEmployeeGrants[0].employeeIds=[];assert.equal(visibleDocument(doc,manager).managerObservations.length,0);
 await assert.rejects(academyCommand(null,doc,cmd,manager),{status:403});
});
