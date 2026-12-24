import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newPmsCycle,pmsCycleAssessment} from '../shared/pms-cycle.mjs';
import {pmsScore,validatePms,summarizePms} from '../shared/pms.mjs';
import {emptyDocument,applyOperations,diffDocuments,visibleDocument,validateDocument} from '../netlify/lib/domain.mjs';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
const manager={id:'m',email:'manager@example.test',name:'Manager',role:'manager'};
const dch={id:'d',email:'dch@example.test',name:'DCH',role:'dch'};
const direction={id:'g',role:'direction',email:'direction@example.test',name:'Direction'};
const other={...manager,id:'o',email:'other@example.test'};
const employee={id:'e',email:'employee@example.test',name:'Collaborateur',role:'collaborateur'};
const fixture=()=>{const d=emptyDocument();d.employees=[{id:'e1',matricule:'001',nom:'TEST',prenom:'Un',service:'Imagerie',email:employee.email,managerEmail:manager.email,skills:[]},{id:'e2',matricule:'002',nom:'Autre',service:'Laboratoire',managerEmail:other.email,skills:[]}];return d;};
const review=(id='r1',employeeId='e1',service='Imagerie')=>({id,employeeId,periodStart:'2026-01-01',periodEnd:'2026-01-31',status:'Brouillon',trainingWeight:null,comments:'Contrôles documentés.',reviewNote:'',metrics:[{id:'m1',category:'Qualité',label:'Conformité',baseline:90,target:100,actual:98,weight:1,evidence:'Audit fictif',action:'',dueDate:'',recordId:''}],performanceCycle:newPmsCycle(service)});
const change=(doc,actor,fn)=>{const n=structuredClone(doc);fn(n);return applyOperations(doc,diffDocuments(doc,n),actor,'Cycle PMS');};
const complete=r=>{r.performanceCycle.criteria.forEach(c=>{c.level='3';c.evidence='Fait observé documenté.'});return r};

test('Cycle PMS : référentiel par service, trois valeurs CDL, N/O distinct et absence de note globale',()=>{
 const doc=fixture(),r=review();doc.pmsReviews.push(r);
 assert.equal(r.performanceCycle.gridId,'preset-service-imagerie');
 assert.deepEqual(r.performanceCycle.criteria.map(c=>c.axis),['metier','metier','metier','valeurs','valeurs','valeurs']);
 assert(r.performanceCycle.criteria[0].critical);
 validatePms(doc,'2026-12-24'); assert.equal(pmsCycleAssessment(r.performanceCycle).metier.mean,null);
 complete(r);r.performanceCycle.criteria[1].level='N/O';r.performanceCycle.criteria[1].evidence='Pas de situation observable.';
 const s=pmsScore(r,doc);assert.equal(s.cycle.metier.observed,2);assert.equal(s.cycle.metier.mean,3);assert.equal(s.global,null);
 assert.equal(s.performance,98);
 r.status='À valider';validatePms(doc,'2026-12-24');
 r.performanceCycle.criteria[1].evidence='';assert.throws(()=>validatePms(doc,'2026-12-24'),/preuve ou un motif/);
});

test('Cycle PMS : les managers renseignent uniquement les cycles de leur périmètre',()=>{
 let d=fixture();
 assert.throws(()=>change(d,manager,x=>x.employees[0].nom='Autre'),{status:403});
 assert.throws(()=>change(d,manager,x=>x.pmsReviews.push(review('r2','e2','Laboratoire'))),{status:403});
 assert.throws(()=>change(d,manager,x=>x.pmsReviews.push(review('r1','e1','Laboratoire'))),{status:403});
 d=change(d,manager,x=>x.pmsReviews.push(complete(review())));
 assert.equal(visibleDocument(d,manager).pmsReviews.length,1);
 assert.equal(visibleDocument(d,other).pmsReviews.length,0);
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].reviewNote='Faux avis'),{status:403});
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].performanceCycle.position='Expert métier'),{status:403});
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].status='Validé'),{status:403});
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].performanceCycle.criteria[0].label='Autre'),{status:422});
 d=change(d,manager,x=>x.pmsReviews[0].status='À valider');
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].comments='Modifier après soumission'),{status:403});
 d=change(d,dch,x=>{const r=x.pmsReviews[0];r.status='Validé';r.reviewNote='Revue documentée';r.performanceCycle.position='Autonome et fiable';});
 assert.equal(d.pmsReviews[0].snapshot.cycle.metier.mean,3);
 assert.equal(visibleDocument(d,employee).pmsReviews.length,1);
 const view=visibleDocument(d,direction);assert.deepEqual(view.pmsReviews,[]);assert.equal(view.analytics.pms.aptitudes,3);assert(!JSON.stringify(view).includes('Fait observé documenté.'));
 d=change(d,dch,x=>x.pmsReviews[0].status='Brouillon');
 assert.equal(d.pmsReviews[0].performanceCycle.position,'');
 assert.equal(d.pmsReviews[0].history.at(-1).performanceCycle.position,'Autonome et fiable');
});

test('Cycle PMS : une aptitude critique insuffisante impose un plan et une calibration adaptée',()=>{
 let d=change(fixture(),manager,x=>{let r=complete(review());r.performanceCycle.criteria[0].level='2';x.pmsReviews.push(r)});
 d=change(d,manager,x=>x.pmsReviews[0].status='À valider');
 const approve=(p)=>change(d,dch,x=>{let r=x.pmsReviews[0];r.status='Validé';r.reviewNote='Revue';r.performanceCycle.position=p});
 assert.throws(()=>approve('Expert métier'),/plan de développement/);
 assert.throws(()=>approve('Accompagnement prioritaire'),/plan de développement/);
 d=change(d,dch,x=>x.pmsReviews[0].status='Brouillon');
 d=change(d,manager,x=>x.pmsReviews[0].performanceCycle.development={action:'Tutorat',owner:'Responsable',dueDate:'2027-01-31',recordId:''});
 d=change(d,manager,x=>x.pmsReviews[0].status='À valider');
 d=approve('Accompagnement prioritaire');
 assert.equal(d.pmsReviews[0].snapshot.cycle.criticalStatus,'À renforcer');
 assert.equal(summarizePms(d).critical,1);
 validateDocument(d);
});

test('API PMS : création et soumission manager sans ouvrir les autres écritures',async()=>{
 const pg=new PGlite();try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...a)=>pg.query(...a),release(){}};let identity={...dch,roles:['dch']};
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>client}})});
  const request=body=>new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined});
  const load=async()=>(await handler(request())).json();
  const post=async(s,fn)=>{let n=structuredClone(s.state);fn(n);return handler(request({revision:s.revision,operations:diffDocuments(s.state,n)}));};
  let s=await load();let res=await post(s,n=>n.employees=fixture().employees);assert.equal(res.status,200,await res.clone().text());
  identity={...manager,roles:['manager']};s=await load();
  assert.equal(s.state.employees.length,1);assert.equal(s.user.readOnly,true);
  res=await post(s,n=>n.employees[0].nom='Tentative');assert.equal(res.status,403);
  res=await post(s,n=>n.pmsReviews.push(complete(review())));assert.equal(res.status,200,await res.clone().text());s=await res.json();
  res=await post(s,n=>n.pmsReviews[0].status='À valider');assert.equal(res.status,200,await res.clone().text());
  identity={...other,roles:['manager']};s=await load();assert.equal(s.state.pmsReviews.length,0);
 }finally{await pg.close()}
});
