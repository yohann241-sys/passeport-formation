import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {DEFAULT_EMPLOYEE_SERVICES} from '../shared/employee-service.mjs';
import {MAX_OBSERVATION_CRITERIA,COMMON_OBSERVATION_CRITERIA,SERVICE_OBSERVATION_GRIDS,recommendedObservationGrid,orderObservationGrids} from '../shared/observation-grids.mjs';
import {gridList,GRID_PRESETS,GRID_RESULTS,applyOperationalCommand,opsData,operationalSummary,observationTrainingNeeds,observationCriterionRows} from '../shared/operations.mjs';
import {emptyDocument,official} from '../netlify/lib/domain.mjs';
const day='2026-12-23',actor={id:'a',role:'admin',academy:true,name:'Academy',email:'a@example.test'},stamp={id:'test-grid',at:day};
const save=(doc,value,id='')=>applyOperationalCommand(doc,{action:'ops-save',collection:'observations',value,id},actor,day,stamp,official);
test('37 service grids share the exact common prefix and distinct technical criteria',()=>{
 assert.equal(SERVICE_OBSERVATION_GRIDS.length,38);assert.equal(COMMON_OBSERVATION_CRITERIA.length,21);
 assert.equal(new Set(SERVICE_OBSERVATION_GRIDS.map(g=>g.id)).size,38);
 const sets=new Set();
 for(const g of SERVICE_OBSERVATION_GRIDS){
  assert.deepEqual(g.criteria.slice(0,g.commonCount),COMMON_OBSERVATION_CRITERIA);
  assert.equal(new Set(g.criteria).size,g.criteria.length);
  assert.ok(g.criteria.length<=MAX_OBSERVATION_CRITERIA&&g.criteria.every(c=>c.length<=180));
  assert.equal(g.details.length,g.criteria.length);assert.ok(g.details.every((c,i)=>c.label===g.criteria[i]&&c.group));
  if(g.service){assert.ok(g.criteria.length-g.commonCount>=18);const key=JSON.stringify(g.criteria.slice(g.commonCount));assert.ok(!sets.has(key));sets.add(key);}
 }
 for(const s of DEFAULT_EMPLOYEE_SERVICES)assert.equal(SERVICE_OBSERVATION_GRIDS.find(g=>g.id===recommendedObservationGrid(s)).service,s);
 assert.equal(recommendedObservationGrid('labo'),'preset-service-laboratoire');
 assert.equal(recommendedObservationGrid('Moyens généraux'),'preset-service-services-generaux');
 assert.equal(recommendedObservationGrid('Nouveau métier'),'preset-service-common');
 assert.equal(recommendedObservationGrid(''),'');
 assert.equal(orderObservationGrids(gridList(emptyDocument()),'Imagerie')[0].id,'preset-service-imagerie');
 assert.equal(gridList(emptyDocument()).filter(g=>g.legacy).length,GRID_PRESETS.length);
});
test('rounds and standalone observations persist exact service criteria and preserve historical labels',()=>{
 const d=emptyDocument(),grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.service==='Laboratoire');
 const checks=grid.criteria.map((label,i)=>({label,result:i===0?'Conforme':i===1?'Partiel':'Non observé',comment:''}));
 const v={date:day,type:'Diagnostic initial',service:'Laboratoire',title:'Test',notes:'Constat fictif',gridId:grid.id,checks};
 assert.throws(()=>save(d,{...v,checks:checks.slice(1)}),/correspondre/);
 save(d,v);assert.deepEqual(opsData(d).observations[0].checks,checks);const summary=operationalSummary(d,day,day);assert.equal(summary.checked,2);assert.equal(summary.conform,1);
 const saved=opsData(d).observations[0];save(d,{...saved,notes:'Modifié'},saved.id);assert.deepEqual(saved.checks,checks);
 const round={date:day,type:'Ronde quotidienne',title:'Test ronde',roundStatus:'Clôturée',points:[{id:'p1',service:'Laboratoire',kind:'Contrôle / grille métier',status:'À suivre',gridId:grid.id,checks}]};
 const other=emptyDocument();assert.throws(()=>save(other,{...round,points:[{...round.points[0],checks:[{label:'Invalide',result:'Conforme',comment:''}]}]}),/correspondre/);
 save(other,round);assert.deepEqual(opsData(other).observations[0].points[0].checks,checks);
 const old=emptyDocument(),legacy={...v,gridId:'preset-tech',checks:[{label:'Ancien critère',result:'Conforme',comment:'Historique'}]};
 save(old,legacy);assert.deepEqual(opsData(old).observations[0].checks,legacy.checks);
});
test('browser bundle shows common and technical groups with stable names and keeps legacy snapshot',()=>{
 const ctx={window:{},document:{addEventListener(){}},state:emptyDocument(),esc:s=>String(s),opHidden:(n,v)=>'<input name="'+n+'" value="'+v+'">',field:()=>'',uid:()=> 'x'};
 vm.createContext(ctx);
 vm.runInContext(readFileSync('dist/assets/experience.js','utf8'),ctx);
 const ops=ctx.window.WalyahExperience.operations;
 const source=readFileSync('web/operations.js','utf8');
 const start=source.indexOf('function opGridChoices('),end=source.indexOf('function opInterviewAnswerFields',start);
 vm.runInContext('const opModel=()=>window.WalyahExperience.operations; const opSelect=(a,b,c,d)=>d;'+source.slice(start,end),ctx);
 const grid=ops.SERVICE_OBSERVATION_GRIDS.find(g=>g.service==='Imagerie');ctx.grid=grid;
 const html=vm.runInContext('opRenderChecks(grid.id,null)',ctx);
 assert.ok(html.includes('Socle commun · tous services'));assert.ok(html.includes('Critères techniques · Imagerie'));
 for(const label of grid.criteria)assert.ok(html.includes(label),label);
 ctx.prior={gridId:'preset-tech',checks:[{label:'Ancien critère fictif',result:'Partiel',comment:''}]};
 const archived=vm.runInContext('opRenderChecks(prior.gridId,prior)',ctx);
 assert.ok(archived.includes('Ancien critère fictif')&&archived.includes('Partiel'));assert.ok(!archived.includes('Critères techniques'));
});

test('V4.51 observation with same preset ID retains its historical criteria on editing',()=>{
 const d=emptyDocument(),grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.service==='Accueil');
 const checks=[{label:'Ponctualité, présence au poste et disponibilité',result:'Partiel',comment:'Ancien constat'}];
 const stored={id:'old-observation',date:day,service:'Accueil',title:'Historique',type:'Diagnostic initial',gridId:grid.id,checks,notes:'Historique',facts:[],recordId:''};
 d.academyData??={};d.academyData.operations={observations:[stored]};
 save(d,{...stored,notes:'Complément'},stored.id);
 assert.deepEqual(opsData(d).observations[0].checks,checks);
 assert.equal(observationCriterionRows(d)[0].group,'Historique / grille personnalisée');
});
test('training needs exclude unobserved and drafts, count evidence without treating every gap as training',()=>{
 const d=emptyDocument(),grid=SERVICE_OBSERVATION_GRIDS.find(g=>g.service==='Laboratoire');
 const critical=grid.details.find(x=>x.critical),other=grid.details.find(x=>!x.critical);
 const checks=Object.fromEntries([[critical.label,'Non conforme'],[other.label,'Partiel']]);
 const make=(results)=>grid.criteria.map(label=>({label,result:results[label]||'Non observé',comment:''}));
 const row=(checks,id)=>({id,date:day,service:grid.service,type:'Diagnostic initial',gridId:grid.id,checks,title:'Fictif'});
 d.academyData??={};d.academyData.operations={observations:[
  row(make(checks),'a'),row(make({[other.label]:'Partiel',[critical.label]:'Conforme'}),'b'),
  {id:'draft',date:day,type:'Ronde quotidienne',roundStatus:'En cours',points:[{id:'p',service:grid.service,gridId:grid.id,checks:make(checks)}]},
  {...row(make(checks),'old'),date:'2026-12-01'}
 ]};
 const rows=observationTrainingNeeds(d,day,day);assert.equal(rows.length,2);
 assert.equal(rows[0].label,critical.label);assert.equal(rows[0].priority,'Vigilance prioritaire');assert.equal(rows[0].conform,1);assert.equal(rows[0].observed,2);assert.equal(rows[0].gaps,1);
 assert.equal(rows[1].label,other.label);assert.equal(rows[1].priority,'Récurrent');assert.equal(rows[1].observations,2);
 assert.equal(observationCriterionRows(d,day,day).length,grid.criteria.length*2);
});
