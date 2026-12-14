import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {emptyDocument,applyOperations,diffDocuments,registerHistoricalTraining,correctSessionDates,hasFullAttendance,validateDocument,visibleDocument} from '../netlify/lib/domain.mjs';
import {summarizeDocument} from '../shared/insights.mjs';
import {createHandler} from '../netlify/functions/passport.mjs';
const admin={id:'admin',role:'admin',name:'Administration vérifiée',email:'admin@example.test'};
const dch={id:'dch',role:'dch',name:'DCH vérifiée',email:'dch@example.test'};
const academy={id:'academy',role:'academie',name:'Académie vérifiée',email:'academy@example.test'};
const manager={id:'manager',role:'manager',name:'Manager vérifié',email:'manager@example.test'};
const change=(doc,actor,fn)=>{const next=structuredClone(doc);fn(next);return applyOperations(doc,diffDocuments(doc,next),actor,'Mise à jour de formation');};
function base(){const d=emptyDocument();d.employees=[{id:'e1',nom:'TEST',matricule:'001',service:'Accueil',email:'employee@example.test',managerEmail:manager.email,skills:[],hireDate:'2026-01-01'},{id:'e2',nom:'AUTRE',matricule:'002',service:'Soins',managerEmail:'other@example.test',skills:[]}];return d;}
const pending=()=>({id:'r1',employeeId:'e1',courseId:'F01',createdDate:'2025-05-01',targetDate:'2025-06-01',decision:'Proposée',sessionId:null,evaluations:{},attendance:{},reason:'Besoin identifié avant le passeport.',priority:'P1',skillLabel:''});
const history=(overrides={})=>({courseId:'F01',title:'',trainer:'Formateur identifié',location:'CDL',mode:'Présentiel',evidence:'Liste de présence conservée, référence FOR-2025-001.',requestDate:'2025-05-01',employeeIds:['e1'],attendanceConfirmed:true,occurrences:[{date:'2025-06-01',start:'08:00',end:'10:00'}],notes:'Reprise du registre.',...overrides});
function evaluated(){
 const d=registerHistoricalTraining(base(),history({requestDate:'2025-12-01',occurrences:[{date:'2026-01-01',start:'08:00',end:'10:00'}]}),dch),r=d.records[0];
 r.evaluations={initial:{author:'DCH',date:'2025-12-31',indicator:'Conformité',sample:10,numerator:6,periodStart:'2025-12-01',periodEnd:'2025-12-31',target:80,targetAuthor:'DCH',calculation:'Conformes / observés',comment:'Situation initiale documentée.'},j0:{author:'Académie',date:'2026-01-02',test:'QCM',score:'16/20',result:'Satisfaisant',mastered:'Acquis',gaps:'Aucun',appreciation:'Satisfaisant',recommendation:'Pratique'},manager:{author:'Manager',date:'2026-02-04',periodStart:'2026-01-03',periodEnd:'2026-02-03',sample:10,numerator:9,level:'3',situations:'Dossiers observés',result:'9/10',evolution:'Progression',appreciation:'Maîtrise',progress:'Maintenir',limits:'10 dossiers'},dch:{author:'DCH',date:'2026-02-05',appreciation:'Acquis',needs:'Aucun',actions:'Suivi',status:'Suivi clôturé'}};
 return validateDocument(d);
}

test('demandes rétroactives : date réelle conservée et date de saisie serveur distincte',()=>{
 const d=change(base(),manager,n=>n.records.push(pending())),r=d.records[0];
 assert.equal(r.createdDate,'2025-05-01');assert.equal(r.targetDate,'2025-06-01');assert.equal(r.proposer,manager.name);assert.equal(new Date(r.registeredAt).getUTCFullYear(),new Date().getUTCFullYear());assert.deepEqual(r.requestDateCorrections,[]);
 assert.throws(()=>change(base(),manager,n=>n.records.push({...pending(),createdDate:'2099-01-01'})),/date de demande/);
 assert.throws(()=>change(base(),manager,n=>n.records.push({...pending(),createdDate:'2025-02-30'})),/date de demande/);
});
test('modification de demande : dates passées, motif exigé et historique non falsifiable',()=>{
 let d=change(base(),manager,n=>n.records.push(pending())),at=d.records[0].registeredAt;
 assert.throws(()=>change(d,manager,n=>n.records[0].createdDate='2025-04-01'),/motif/);
 d=change(d,manager,n=>Object.assign(n.records[0],{createdDate:'2025-04-01',targetDate:'2025-07-01',dateChangeReason:'Correction selon le formulaire papier.',registeredAt:'2000-01-01',requestDateCorrections:[{author:'Usurpé'}]}));
 const r=d.records[0];assert.equal(r.registeredAt,at);assert.equal(r.requestDateCorrections.length,1);assert.equal(r.requestDateCorrections[0].author,manager.name);assert.equal(r.requestDateCorrections[0].before.createdDate,'2025-05-01');assert.equal(r.dateChangeReason,undefined);
 const validated=change(d,dch,n=>n.records[0].decision='Validée');assert.throws(()=>change(validated,manager,n=>n.records[0].reason='Autre'),{status:403});
 assert.throws(()=>change(d,{...manager,email:'other@example.test'},n=>n.records[0].reason='Autre'),{status:403});
});
test('formation réalisée : dates antérieures au passeport, groupe, présence et indicateurs sans évaluation inventée',()=>{
 const current=base(),d=registerHistoricalTraining(current,history({employeeIds:['e1','e2']}),academy);
 assert.equal(current.records.length,0);assert.equal(d.sessions.length,1);assert.equal(d.sessions[0].status,'Réalisée');assert.equal(d.sessions[0].occurrences[0].date,'2025-06-01');assert.equal(d.records.length,2);
 for(const r of d.records){assert.equal(r.origin,'historical');assert.equal(r.historical.recordedBy,academy.name);assert.deepEqual(r.evaluations,{});assert(hasFullAttendance(r,d));assert.equal(r.createdDate,'2025-05-01');}
 const m=summarizeDocument(d,'2026-12-14');assert.equal(m.completed,2);assert.equal(m.hours,4);assert.equal(m.historical,2);assert.equal(m.j0Pending,0);assert.equal(m.observed,0);assert.equal(m.transferred,0);
 assert.equal(visibleDocument(d,manager).records.length,1);assert.equal(visibleDocument(d,{role:'collaborateur',email:'employee@example.test'}).records.length,1);
});
test('formation historique : présence non attestée exclue des réalisations et des heures',()=>{
 const d=registerHistoricalTraining(base(),history({attendanceConfirmed:false,requestDate:''}),dch),r=d.records[0];
 assert.equal(r.historical.requestDate,'');assert.equal(hasFullAttendance(r,d),false);assert.equal(summarizeDocument(d,'2026-12-14').hours,0);assert.equal(summarizeDocument(d,'2026-12-14').completed,0);
});
test('hors catalogue : module créé, doublons refusés et nouvelle session passée autorisée',()=>{
 const input=history({courseId:'',title:'Formation extincteurs 2025'}),d=registerHistoricalTraining(base(),input,dch);
 assert.equal(d.courses.length,1);assert.equal(d.courses[0].title,input.title);assert.equal(d.courses[0].hours,2);assert.match(d.courses[0].objective,/non documenté/);
 assert.throws(()=>registerHistoricalTraining(d,{...input,title:'formation extincteurs 2025'},dch),/déjà inscrite/);
 const next=registerHistoricalTraining(d,{...input,occurrences:[{date:'2025-07-01',start:'08:00',end:'10:00'}]},dch);assert.equal(next.courses.length,1);assert.equal(next.records.length,2);
});
test('reprise historique : dates futures, preuve absente, participants invalides et chevauchements refusés',()=>{
 for(const input of [history({occurrences:[{date:'2099-01-01',start:'08:00',end:'10:00'}]}),history({evidence:''}),history({employeeIds:['absent']}),history({employeeIds:['e1','e1']}),history({occurrences:[null]}),history({notes:123}),history({occurrences:[{date:'2025-06-01',start:'08:00',end:'10:00'},{date:'2025-06-01',start:'09:00',end:'11:00'}]})])assert.throws(()=>registerHistoricalTraining(base(),input,dch),{status:422});
 const d=registerHistoricalTraining(base(),history(),dch);assert.throws(()=>registerHistoricalTraining(d,history(),dch),/déjà inscrite/);
});
test('correction de session évaluée : dates ajustées, horaires et avis conservés, motif tracé',()=>{
 const d=evaluated(),s=d.sessions[0],original=structuredClone(d.records[0].evaluations);
 const next=correctSessionDates(d,{sessionId:s.id,dates:[{id:s.occurrences[0].id,date:'2026-01-02',start:'00:00'}],reason:'Correction selon l’émargement original.'},dch);
 assert.equal(d.sessions[0].occurrences[0].date,'2026-01-01');assert.equal(next.sessions[0].occurrences[0].date,'2026-01-02');assert.equal(next.sessions[0].occurrences[0].start,'08:00');assert.equal(next.sessions[0].dateCorrections[0].author,dch.name);assert.equal(next.sessions[0].dateCorrections[0].before[0].date,'2026-01-01');
 assert.equal(next.records[0].evaluations.j0.author,original.j0.author);assert.equal(next.records[0].evaluations.j0.score,original.j0.score);assert.equal(next.records[0].evaluations.manager.level,original.manager.level);assert.equal(next.records[0].evaluations.dch.status,original.dch.status);
});
test('corrections : incohérence avec J0, motif absent et conflits de planning bloqués',()=>{
 const d=evaluated(),s=d.sessions[0],input={sessionId:s.id,dates:[{id:s.occurrences[0].id,date:'2026-01-04'}],reason:'Correction'};
 assert.throws(()=>correctSessionDates(d,input,dch),/Dates incompatibles/);assert.throws(()=>correctSessionDates(d,{...input,reason:''},dch),/motif/);assert.throws(()=>correctSessionDates(d,{...input,dates:[null]},dch),{status:422});
 const other=registerHistoricalTraining(d,history({courseId:'F02',occurrences:[{date:'2026-01-02',start:'08:00',end:'10:00'}]}),dch);
 assert.throws(()=>correctSessionDates(other,{...input,dates:[{id:s.occurrences[0].id,date:'2026-01-02'}]},dch),/Conflit de planning/);
});
test('droits : reprise et correction réservées aux rôles habilités, origine historique protégée',()=>{
 const d=registerHistoricalTraining(base(),history(),dch),s=d.sessions[0];
 for(const role of ['manager','direction','collaborateur']){
  assert.throws(()=>registerHistoricalTraining(base(),history(),{...manager,role}),{status:403});
  assert.throws(()=>correctSessionDates(d,{sessionId:s.id,dates:[{id:s.occurrences[0].id,date:'2025-06-02'}],reason:'Correction'}, {...manager,role}),{status:403});
 }
 assert.throws(()=>change(base(),admin,n=>n.records.push({...pending(),origin:'historical'})),{status:403});
 assert.throws(()=>change(d,admin,n=>delete n.records[0].origin),{status:403});
 assert.throws(()=>change(d,admin,n=>n.sessions[0].dateCorrections=[{author:'Usurpé'}]),{status:403});
});
test('API : demande antérieure, reprise de groupe et correction de dates atomiques dans Postgres',async()=>{
 const pg=new PGlite();try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...a)=>pg.query(...a),release(){}};let identity={...admin,roles:['admin']};
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>client}})});
  const request=body=>new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined});
  const send=body=>handler(request(body));let response=await send();let snap=await response.json();
  response=await send({revision:snap.revision,operations:[],restore:base()});assert.equal(response.status,200);snap=await response.json();
  identity={...manager,roles:['manager']};const next=structuredClone(snap.state);next.records.push(pending());response=await send({revision:snap.revision,operations:diffDocuments(snap.state,next)});assert.equal(response.status,200);snap=await response.json();assert.equal(snap.state.records[0].createdDate,'2025-05-01');
  assert.equal((await send({revision:snap.revision,historicalTraining:history()})).status,403);
  identity={...dch,roles:['dch']};const previous=snap.revision;response=await send({revision:previous,operations:[],historicalTraining:history({employeeIds:['e1','e2']})});assert.equal(response.status,200,await response.clone().text());snap=await response.json();assert.equal(snap.state.records.length,3);assert.equal(snap.state.sessions.length,1);
  assert.equal((await send({revision:previous,historicalTraining:history()})).status,409);
  const s=snap.state.sessions[0];response=await send({revision:snap.revision,operations:[],sessionDateCorrection:{sessionId:s.id,dates:[{id:s.occurrences[0].id,date:'2025-06-02'}],reason:'Date vérifiée sur le registre.'}});assert.equal(response.status,200);snap=await response.json();assert.equal(snap.state.sessions[0].dateCorrections.length,1);
  const mixed=await send({revision:snap.revision,historicalTraining:history(),deleteEmployeeIds:['e1']});assert.equal(mixed.status,422);
  const stored=await pg.query('SELECT document FROM walyah_passport_v3 WHERE id=$1',['cdl']);assert.equal(stored.rows[0].document.sessions[0].occurrences[0].date,'2025-06-02');assert.equal(stored.rows[0].document.records.length,3);
 }finally{await pg.close();}
});
