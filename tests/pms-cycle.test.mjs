import {test} from 'node:test';
import assert from 'node:assert/strict';
import {newPmsCycle,newLegacyPmsCycle,pmsGridChoices,pmsCycleAssessment} from '../shared/pms-cycle.mjs';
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
 assert.equal(r.performanceCycle.criteria.filter(c=>c.axis==='metier').length,39);assert.equal(r.performanceCycle.criteria.filter(c=>c.axis==='valeurs').length,3);
 assert(r.performanceCycle.criteria.some(c=>c.critical));
 validatePms(doc,'2026-12-24'); assert.equal(pmsCycleAssessment(r.performanceCycle).metier.mean,null);
 complete(r);r.performanceCycle.criteria[1].level='N/O';r.performanceCycle.criteria[1].evidence='Pas de situation observable.';
 const s=pmsScore(r,doc);assert.equal(s.cycle.metier.observed,38);assert.equal(s.cycle.individual.observed,38);assert.equal(s.cycle.metier.mean,3);assert.equal(s.global,null);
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
 let d=change(fixture(),manager,x=>{let r=complete(review());r.performanceCycle.criteria.find(c=>c.critical).level='2';x.pmsReviews.push(r)});
 d=change(d,manager,x=>x.pmsReviews[0].status='À valider');
 const approve=(p)=>change(d,dch,x=>{let r=x.pmsReviews[0];r.status='Validé';r.reviewNote='Revue';r.performanceCycle.position=p});
 assert.throws(()=>approve('Expert métier'),/plan de développement/);
 assert.throws(()=>approve('Accompagnement prioritaire'),/plan de développement/);
 d=change(d,dch,x=>x.pmsReviews[0].status='Brouillon');
 d=change(d,manager,x=>x.pmsReviews[0].performanceCycle.development={...x.pmsReviews[0].performanceCycle.development,action:'Tutorat',owner:'Responsable',dueDate:'2027-01-31',recordId:''});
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
  res=await post(s,n=>n.pmsReviews.push(complete({...review(),metrics:[]})));assert.equal(res.status,200,await res.clone().text());s=await res.json();
  res=await post(s,n=>n.pmsReviews[0].status='À valider');assert.equal(res.status,200,await res.clone().text());
  identity={...other,roles:['manager']};s=await load();assert.equal(s.state.pmsReviews.length,0);
  identity={...dch,roles:['dch']};s=await load();res=await post(s,n=>{n.pmsReviews[0].status='Validé';n.pmsReviews[0].reviewNote='Bilan fictif';n.pmsReviews[0].performanceCycle.position='Autonome et fiable';});assert.equal(res.status,200,await res.clone().text());s=await res.json();assert.equal(s.state.pmsReviews[0].snapshot.cycle.individual.mean,3);
 }finally{await pg.close()}
});

test('Fiches G1 et G3 : mêmes 20 critères communs, 8 et 7 critères spécifiques, choix sûr du métier',()=>{
 const g1=newPmsCycle({service:'G1',poste:'Agent accueil et facturation'}),g3=newPmsCycle({service:'G3',poste:'Agent accueil et facturation'});
 assert.equal(g1.gridId,'pms-front-g1');assert.equal(g3.gridId,'pms-front-g3');
 assert.equal(newPmsCycle({service:'G3',poste:'Agent accueil médecine générale'}).gridId,'pms-front-g3');
 assert.equal(g1.criteria.filter(c=>c.axis==='metier').length,28);assert.equal(g3.criteria.filter(c=>c.axis==='metier').length,27);
 assert.deepEqual(g1.criteria.slice(0,20),g3.criteria.slice(0,20));
 for(const name of ['Sourire et accueil','Ponctualité','Facturation','Confidentialité'])assert(g1.criteria.some(c=>c.label===name));
 assert(g1.criteria.some(c=>c.label==='Prise de rendez-vous'));assert(!g3.criteria.some(c=>c.label==='Prise de rendez-vous'));
 assert(g3.criteria.some(c=>c.label==='Bons de laboratoire'));assert(!g1.criteria.some(c=>c.label==='Bons de laboratoire'));
 assert.equal(newPmsCycle({service:'G3',poste:'Infirmière'}).gridId,'preset-service-soins');
 assert.equal(newPmsCycle({service:'Laboratoire',poste:'Technicien laboratoire'}).gridId,'preset-service-laboratoire');
 assert.equal(newPmsCycle({service:'G1',poste:'Agent call center'}).gridId,'preset-service-call-center');
 assert.equal(newPmsCycle({service:'Sécurité et accueil',poste:'Agent de sécurité et accueil'}).gridId,'preset-service-securite');
 assert.equal(pmsGridChoices({service:'Accueil et facturation'}).length,3);
 assert.equal(newPmsCycle({service:'Accueil et facturation'},'pms-front-g3').gridId,'pms-front-g3');
 assert.notEqual(newPmsCycle({service:'Laboratoire',poste:'Technicien laboratoire'},'pms-front-g3').gridId,'pms-front-g3');
});
test('Notation /4 : moyenne simple, détail des domaines, N/O non assimilé à zéro et valeurs distinctes',()=>{
 const c=newPmsCycle({service:'G3',poste:'Agent accueil et facturation'});
 for(const row of c.criteria){row.level='N/O';row.evidence='Tâche non confiée';row.notAssigned=true;}
 c.criteria[0]={...c.criteria[0],level:'4',evidence:'Fait fictif A',notAssigned:false};
 c.criteria[1]={...c.criteria[1],level:'2',evidence:'Fait fictif B',notAssigned:false};
 c.criteria[10]={...c.criteria[10],level:'3',evidence:'Fait fictif C',notAssigned:false};
 const a=pmsCycleAssessment(c);
 assert.equal(a.individual.mean,3);assert.equal(a.individual.sum,9);assert.equal(a.individual.observed,3);assert.equal(a.individual.total,27);assert.deepEqual(a.individual.groups.map(g=>[g.observed,g.mean]),[[2,3],[1,3],[0,null]]);assert.equal(a.criticalStatus,'Maîtrisé');
 c.criteria[9].notAssigned=false;assert.equal(pmsCycleAssessment(c).criticalStatus,'Non observé');
 c.criteria[9].level='1';assert.equal(pmsCycleAssessment(c).criticalStatus,'À renforcer');
});
test('Fiche seule sans KPI : manager nominatif, contrôle de référentiel, brouillon, soumission, validation figée',()=>{
 let d=fixture();d.employees[0].service='G3';d.employees[0].poste='Agent accueil et facturation';
 const r=review();r.performanceCycle=newPmsCycle(d.employees[0]);r.metrics=[];r.performanceCycle.individual.status='Stagiaire';
 assert.throws(()=>change(d,other,x=>x.pmsReviews.push(r)),{status:403});
 assert.throws(()=>change(d,manager,x=>x.pmsReviews.push({...r,performanceCycle:newPmsCycle({service:'G1',poste:'Agent accueil et facturation'})})),{status:403});
 d=change(d,manager,x=>x.pmsReviews.push(r));assert.equal(d.pmsReviews[0].performanceCycle.criteria.length,30);assert.equal(pmsScore(d.pmsReviews[0],d).performance,null);
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].status='À valider'),/preuve ou un motif/);
 d=change(d,manager,x=>{const c=x.pmsReviews[0].performanceCycle;for(const row of c.criteria){row.level='3';row.evidence='Fait fictif'};const fact=c.criteria.find(row=>row.label==='Facturation');fact.level='N/O';fact.notAssigned=true;fact.evidence='Tâche non confiée'});
 d=change(d,manager,x=>x.pmsReviews[0].status='À valider');
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].status='Validé'),{status:403});
 d=change(d,dch,x=>{const p=x.pmsReviews[0];p.status='Validé';p.reviewNote='Revue documentée';p.performanceCycle.position='Autonome et fiable'});
 assert.equal(d.pmsReviews[0].snapshot.cycle.individual.mean,3);assert.equal(d.pmsReviews[0].snapshot.cycle.individual.observed,26);
 assert.equal(visibleDocument(d,other).pmsReviews.length,0);
 const dir=visibleDocument(d,direction);assert.deepEqual(dir.pmsReviews,[]);assert(!JSON.stringify(dir).includes('Fait fictif'));
});
test('Préservation des bilans v2 : grille historique et résultats inchangés',()=>{
 const d=fixture(),r=review();r.performanceCycle=newLegacyPmsCycle('Imagerie');d.pmsReviews=[r];
 validatePms(d,'2026-12-24');assert.equal(r.performanceCycle.version,2);assert.equal(r.performanceCycle.criteria.length,6);assert(!pmsCycleAssessment(r.performanceCycle).individual);
 const edited=change(d,manager,x=>{x.pmsReviews[0].performanceCycle.criteria[0].level='3';x.pmsReviews[0].performanceCycle.criteria[0].evidence='Fait historique';});
 assert.equal(edited.pmsReviews[0].performanceCycle.version,2);
 assert.throws(()=>change(d,manager,x=>x.pmsReviews[0].performanceCycle=newPmsCycle('Imagerie')),{status:403});
});

test('Tous les référentiels existants sont disponibles en notation individuelle, sans perte de critères techniques',async()=>{
 const {SERVICE_OBSERVATION_GRIDS}=await import('../shared/observation-grids.mjs');
 const {individualPmsTemplate}=await import('../shared/pms-individual.mjs');
 assert.equal(SERVICE_OBSERVATION_GRIDS.length,38);
 for(const grid of SERVICE_OBSERVATION_GRIDS){
  const rows=individualPmsTemplate(grid.id);
  assert.equal(rows.filter(r=>r.axis==='metier').length,grid.criteria.length);
  assert.equal(rows.filter(r=>r.axis==='valeurs').length,3);
  assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
  assert.equal(rows.filter(r=>r.critical).length,grid.details.filter(r=>r.critical).length);
 }
});

test('Caisse principale : collecte et rapprochement des recettes de tous les agents, sans grille de guichet',()=>{
 for(const e of [{service:'Caisse'},{service:'Finance',poste:'Caissière principale'},{service:'Finance',poste:'Caissière'},{service:'Caisse centrale'}]){
  const c=newPmsCycle(e);assert.equal(c.gridId,'pms-caisse-principale');
  const métier=c.criteria.filter(row=>row.axis==='metier');
  assert.equal(métier.length,41);
  assert(métier.some(row=>row.label==='Réception des recettes'&&row.detail.includes('chaque agent d’accueil et de facturation')&&row.critical));
  assert(métier.some(row=>row.label==='Rapprochement global de la journée'));
  assert(métier.some(row=>row.label==='État de clôture quotidienne'));
  assert(!métier.some(row=>row.label==='Prise de rendez-vous'||row.label==='Orientation au G3'));
 }
 assert.equal(newPmsCycle({service:'G3',poste:'Agent accueil et facturation'}).gridId,'pms-front-g3');
 let d=fixture();d.employees[0].service='Caisse';d.employees[0].poste='Caissière principale';
 const r={...review(),metrics:[],performanceCycle:newPmsCycle(d.employees[0])};
 d=change(d,manager,x=>x.pmsReviews.push(r));assert.equal(d.pmsReviews[0].performanceCycle.gridId,'pms-caisse-principale');
 assert.throws(()=>change(d,manager,x=>{x.pmsReviews[0].performanceCycle=newPmsCycle('Accueil');}),{status:403});
});
