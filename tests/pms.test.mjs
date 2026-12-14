import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {emptyDocument,applyOperations,diffDocuments,visibleDocument,validateDocument} from '../netlify/lib/domain.mjs';
import {pmsScore,validatePms,summarizePms} from '../shared/pms.mjs';
import {createHandler} from '../netlify/functions/passport.mjs';
const manager={id:'mgr',email:'manager@example.test',name:'Manager vérifié',role:'manager'};
const dch={id:'dch',email:'dch@example.test',name:'DCH vérifiée',role:'dch'};
const direction={id:'dg',email:'dg@example.test',name:'Direction',role:'direction'};
const employee={id:'emp',email:'employee@example.test',name:'Salarié',role:'collaborateur'};
const academy={id:'aca',email:'aca@example.test',name:'Académie',role:'academie'};
const change=(doc,actor,fn)=>{const next=structuredClone(doc);fn(next);return applyOperations(doc,diffDocuments(doc,next),actor,'Suivi PMS');};
function fixture(){const d=emptyDocument();d.employees=[{id:'e1',matricule:'001',nom:'CONFIDENTIEL',prenom:'Test',service:'Accueil',email:employee.email,managerEmail:manager.email,skills:[]},{id:'e2',matricule:'002',nom:'AUTRE',service:'Soins',managerEmail:'other@example.test',skills:[]}];return d;}
function review(){return {id:'p1',employeeId:'e1',periodStart:'2026-01-01',periodEnd:'2026-01-31',status:'Brouillon',trainingWeight:0,comments:'Résultats observés sur les dossiers.',reviewNote:'',metrics:[{id:'m1',category:'Qualité',label:'Dossiers conformes',baseline:60,target:80,actual:60,weight:1,evidence:'Registre de contrôle, 30 dossiers sur 50.',action:'Contrôle croisé',dueDate:'2026-02-28',recordId:''}]};}
const created=()=>change(fixture(),manager,d=>d.pmsReviews.push(review()));
function approved(){let d=created();d=change(d,manager,n=>n.pmsReviews[0].status='À valider');return change(d,dch,n=>{n.pmsReviews[0].status='Validé';n.pmsReviews[0].reviewNote='Consolider le contrôle croisé.';});}

test('PMS : cibles pondérées, absence distincte de zéro et composantes manquantes',()=>{
 const r=review(),d=fixture();r.metrics.push({...r.metrics[0],id:'m2',actual:0,weight:3});
 assert.equal(pmsScore(r,d).performance,18.8);
 r.metrics[1].actual=null;assert.equal(pmsScore(r,d).performance,75);assert.equal(pmsScore(r,d).measured,1);
 r.trainingWeight=null;assert.equal(pmsScore(r,d).global,null);r.trainingWeight=20;assert.equal(pmsScore(r,d).global,null);
 r.metrics.forEach(m=>m.actual=null);r.trainingWeight=0;assert.equal(pmsScore(r,d).global,null);
});
test('PMS : indice formation limité à la période, N/O exclus et score global explicite',()=>{
 const d=fixture(),r=review();r.trainingWeight=20;
 d.sessions=[{id:'s',status:'Réalisée',occurrences:[{id:'o'}]}];
 const rec=(id,level,date='2026-01-20')=>({id,employeeId:'e1',sessionId:'s',decision:'Validée',attendance:{o:'Présent'},evaluations:{manager:{level,date}}});
 d.records=[rec('r1','3'),rec('r2','2'),rec('r3','N/O'),rec('r4','4','2026-02-01'),{...rec('r5','4'),employeeId:'e2'}];
 const s=pmsScore(r,d);assert.equal(s.observed,2);assert.equal(s.training,50);assert.equal(s.global,70);
 r.trainingWeight=100;assert.equal(pmsScore(r,d).global,50);
});
test('PMS : mesures, preuves, dates, doublons et liens de formation contrôlés',()=>{
 const d=created();d.pmsReviews.push({...review(),id:'duplicate'});assert.throws(()=>validateDocument(d),/existe déjà/);
 for(const [key,value] of [['actual',101],['target',0],['weight',0],['evidence',''],['recordId','autre']]){const n=created();n.pmsReviews[0].metrics[0][key]=value;assert.throws(()=>validateDocument(n),{status:422});}
 const n=created();n.pmsReviews[0].periodEnd='2026-02-30';assert.throws(()=>validateDocument(n),/période/);
 const future=fixture();future.pmsReviews=[{...review(),periodStart:'2099-01-01',periodEnd:'2099-01-31'}];assert.throws(()=>validatePms(future,'2026-12-14'),/future/);
});
test('PMS : isolation des équipes, consultation salariée et droits de saisie',()=>{
 const d=created();assert.equal(visibleDocument(d,manager).pmsReviews.length,1);assert.equal(visibleDocument(d,{...manager,email:'other@example.test'}).pmsReviews.length,0);
 assert.equal(visibleDocument(d,employee).pmsReviews.length,0);assert.equal(visibleDocument(d,academy).pmsReviews.length,0);
 for(const actor of [employee,direction,academy,{...manager,email:'other@example.test'}])assert.throws(()=>change(d,actor,n=>n.pmsReviews[0].comments='Autre avis'),{status:403});
 assert.throws(()=>change(d,manager,n=>n.pmsReviews[0].reviewNote='Faux avis DCH'),{status:403});
 assert.throws(()=>change(d,manager,n=>n.pmsReviews[0].employeeId='e2'),{status:403});
});
test('PMS : soumission complète et validation DCH distincte de la saisie manager',()=>{
 const incomplete=created();incomplete.pmsReviews[0].metrics[0].actual=null;assert.throws(()=>change(incomplete,manager,n=>n.pmsReviews[0].status='À valider'),/complet/);
 let d=created();assert.equal(d.pmsReviews[0].updatedBy,manager.name);
 assert.throws(()=>change(d,manager,n=>{n.pmsReviews[0].status='Validé';n.pmsReviews[0].reviewNote='Faux';}),{status:403});
 d=change(d,manager,n=>n.pmsReviews[0].status='À valider');assert.throws(()=>change(d,manager,n=>n.pmsReviews[0].comments='Retouche'),{status:403});
 assert.throws(()=>change(d,dch,n=>{n.pmsReviews[0].status='Validé';n.pmsReviews[0].reviewNote='Avis';n.pmsReviews[0].metrics[0].actual=100;}),{status:403});
});
test('PMS : scores validés figés, historique vérifié, réouverture DCH et notification',()=>{
 let d=approved(),r=d.pmsReviews[0];assert.equal(r.validatedBy,dch.name);assert.equal(r.snapshot.global,75);assert.equal(r.history.length,2);
 assert.equal(visibleDocument(d,employee).pmsReviews.length,1);assert(visibleDocument(d,employee).notifications.some(n=>n.title==='Bilan PMS validé'));
 assert.throws(()=>change(d,manager,n=>n.pmsReviews[0].metrics[0].actual=90),{status:403});
 assert.throws(()=>change(d,dch,n=>n.pmsReviews.splice(0,1)),{status:403});
 r.metrics[0].actual=100;assert.equal(pmsScore(r,d).performance,75);r.metrics[0].actual=60;
 d=change(d,dch,n=>n.pmsReviews[0].status='Brouillon');r=d.pmsReviews[0];assert.equal(r.snapshot,undefined);assert.equal(r.history.length,3);assert.equal(r.history[2].snapshot.global,75);assert.equal(visibleDocument(d,employee).pmsReviews.length,0);
});
test('PMS : direction limitée aux agrégats validés et sauvegardes anciennes compatibles',()=>{
 const d=approved(),view=visibleDocument(d,direction);assert.deepEqual(view.pmsReviews,[]);assert.equal(view.analytics.pms.reviews,1);assert.equal(view.analytics.pms.performance,75);assert.equal(view.analytics.pms.periods.length,1);
 assert(!JSON.stringify(view).includes('CONFIDENTIEL'));assert(!JSON.stringify(view).includes('Registre de contrôle'));assert(!JSON.stringify(view).includes('Consolider le contrôle'));
 const old=fixture();delete old.pmsReviews;validateDocument(old);assert.deepEqual(old.pmsReviews,[]);assert.equal(summarizePms(old).performance,null);
 const saved=change(old,manager,n=>n.pmsReviews.push(review()));assert.equal(saved.employees.length,2);
});
test('API PMS : cycle complet et conflit de révision persistés dans Postgres',async()=>{
 const pg=new PGlite();try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...a)=>pg.query(...a),release(){}};let identity={...dch,roles:['admin']};
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>client}})});
  const request=body=>new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined});
  const load=async()=>(await handler(request())).json();
  const update=async(s,fn)=>{const after=structuredClone(s.state);fn(after);const result=await handler(request({revision:s.revision,operations:diffDocuments(s.state,after)}));assert.equal(result.status,200,await result.clone().text());return result.json();};
  let s=await load();s=await update(s,n=>n.employees=fixture().employees);
  identity={...manager,roles:['manager']};s=await load();s=await update(s,n=>n.pmsReviews.push(review()));const stale=structuredClone(s);
  s=await update(s,n=>n.pmsReviews[0].status='À valider');
  const conflict=await handler(request({revision:stale.revision,operations:[]}));assert.equal(conflict.status,409);
  identity={...dch,roles:['dch']};s=await load();s=await update(s,n=>{n.pmsReviews[0].status='Validé';n.pmsReviews[0].reviewNote='Validé après contrôle.';});
  assert.equal(s.state.pmsReviews[0].snapshot.global,75);
  identity={...direction,roles:['direction']};s=await load();assert.equal(s.state.analytics.pms.reviews,1);assert.deepEqual(s.state.pmsReviews,[]);
  const stored=await pg.query('SELECT document FROM walyah_passport_v3 WHERE id=$1',['cdl']);assert.equal(stored.rows[0].document.pmsReviews[0].history.length,2);
 }finally{await pg.close();}
});
