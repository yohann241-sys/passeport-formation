import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {analyzeImportSource,validateImportSource} from '../shared/import-review.mjs';
import {emptyDocument,reviewTrainingImport,visibleDocument,applyOperations,validateDocument,official} from '../netlify/lib/domain.mjs';
import {createHandler} from '../netlify/functions/passport.mjs';
const dch={id:'dch',name:'DCH',email:'dch@example.test',role:'dch'};
function base(){const doc=emptyDocument();doc.employees=[{id:'e1',matricule:'001',nom:'TEST',prenom:'Marie',service:'Accueil',email:'one@example.test',skills:[]},{id:'e2',matricule:'002',nom:'TEST',prenom:'Marie',service:'Soins',email:'two@example.test',skills:[]}];return doc;}
const row=(extra={})=>({matricule:'001',code_formation:'F01',date_seance:'2025-01-01',heure_debut:'08:00',heure_fin:'10:00',formateur_organisme:'Académie CDL',lieu:'CDL',modalite:'Présentiel',statut:'Réalisée',presence:'Présent',justificatif:'Registre',...extra});
const source=(rows=[row(),row(),row({matricule:'',nom:'TEST',prenom:'Marie'})])=>({format:'mixed',date1904:false,tables:[{name:'Formations',rows:rows.map((values,index)=>({line:index+2,values,excluded:false}))}]});
const save=(doc=base(),data=source())=>reviewTrainingImport(doc,{action:'save',name:'Fichier à examiner.xlsx',source:data},dch);
const analyze=(doc,batch=doc.importReviews[0])=>analyzeImportSource(batch.source,doc.employees,[...official,...doc.courses],doc.sessions,doc.records);

test('examen : doublons et homonymes conservés avec les lignes sources, sans inscription automatique',()=>{
 const original=base(),saved=save(original),batch=saved.importReviews[0];assert.equal(original.importReviews.length,0);assert.equal(saved.records.length,0);assert.equal(saved.sessions.length,0);assert.equal(batch.status,'À examiner');assert.equal(batch.source.tables[0].rows.length,3);
 const report=analyze(saved);assert(report.errors.some(issue=>issue.category==='Doublon'&&issue.row===3));assert(report.errors.some(issue=>issue.category==='Identité'&&issue.row===4));
 assert.equal(batch.createdBy,'DCH');assert.equal(batch.history[0].actorId,dch.id);
 assert.throws(()=>reviewTrainingImport(saved,{action:'import',id:batch.id},dch),/anomalie/);assert.equal(saved.records.length,0);
});
test('examen : exclusion explicite du doublon, correction d’identité puis import unique et traçable',()=>{
 let doc=save(),id=doc.importReviews[0].id;
 doc=reviewTrainingImport(doc,{action:'edit',id,sheet:'Formations',line:3,values:row(),excluded:true,reason:'Doublon confirmé sur le registre.'},dch);
 doc=reviewTrainingImport(doc,{action:'edit',id,sheet:'Formations',line:4,values:row({matricule:'002',nom:'TEST',prenom:'Marie'}),excluded:false,reason:'Matricule vérifié dans le dossier RH.'},dch);
 assert.deepEqual(analyze(doc).errors,[]);assert.equal(doc.importReviews[0].source.tables[0].rows[2].originalValues.matricule,'');
 const imported=reviewTrainingImport(doc,{action:'import',id},dch);assert.equal(imported.records.length,2);assert.equal(imported.sessions.length,1);assert.equal(imported.importReviews[0].status,'Importé');assert.equal(imported.importReviews[0].sessionIds[0],imported.sessions[0].id);
 assert.equal(imported.importReviews[0].source.tables[0].rows[1].excluded,true);assert.equal(imported.importReviews[0].history.length,4);
 assert.throws(()=>reviewTrainingImport(imported,{action:'import',id},dch),/déjà traité/);assert.equal(imported.records.length,2);
});
test('examen : aucun contournement des doublons existants, classement motivé et réouverture',()=>{
 let doc=save(base(),source([row()]));doc=reviewTrainingImport(doc,{action:'import',id:doc.importReviews[0].id},dch);
 const altered=source([row({reference_session:'AUTRE-REFERENCE'})]);doc=save(doc,altered);const batch=doc.importReviews[1],report=analyze(doc,batch);
 assert(report.errors.some(issue=>issue.category==='Doublon'&&issue.message.includes('déjà inscrit')));
 assert.throws(()=>reviewTrainingImport(doc,{action:'import',id:batch.id},dch),/anomalie/);
 assert.throws(()=>reviewTrainingImport(doc,{action:'close',id:batch.id,reason:''},dch),/motif/);
 doc=reviewTrainingImport(doc,{action:'close',id:batch.id,reason:'Déjà enregistré, doublon confirmé.'},dch);assert.equal(doc.records.length,1);assert.equal(doc.importReviews[1].status,'Classé sans suite');
 doc=reviewTrainingImport(doc,{action:'reopen',id:batch.id,reason:'Vérifier un nouveau justificatif.'},dch);assert.equal(doc.importReviews[1].status,'À examiner');assert.equal(doc.importReviews[1].source.tables[0].rows.length,1);
});
test('examen : accès limité aux comptes autorisés et impossibilité de modifier la file par opération libre',()=>{
 const doc=save();for(const role of ['manager','collaborateur','direction']){const actor={...dch,role};assert.deepEqual(visibleDocument(doc,actor).importReviews,[]);assert.throws(()=>reviewTrainingImport(doc,{action:'save',name:'Test',source:source()},actor),{status:403});}
 for(const role of ['admin','academie'])assert.equal(visibleDocument(doc,{...dch,role}).importReviews.length,0);
 assert.equal(visibleDocument(doc,dch).importReviews.length,1);assert.equal(visibleDocument(doc,{...dch,role:'admin',academy:true}).importReviews.length,1);
 assert.throws(()=>applyOperations(doc,[{collection:'importReviews',id:doc.importReviews[0].id,before:doc.importReviews[0],after:null}],dch,'Effacement de la file'),/Collection non autorisée/);
});
test('examen : les anciennes sauvegardes restent valides, les sources et actions forgées sont refusées',()=>{
 const legacy=base();delete legacy.importReviews;assert.deepEqual(validateDocument(legacy).importReviews,[]);
 const invalid=source();invalid.tables[0].rows[0].values.matricule={id:'e1'};assert.throws(()=>validateImportSource(invalid),/Valeur/);
 const invalidLine=source();invalidLine.tables[0].rows[1].line=2;assert.throws(()=>validateImportSource(invalidLine),/Lignes/);
 const doc=save(),id=doc.importReviews[0].id;
 assert.throws(()=>reviewTrainingImport(doc,{action:'edit',id,sheet:'Formations',line:3,values:row(),excluded:true,reason:''},dch),/motif/);
 assert.throws(()=>reviewTrainingImport(doc,{action:'save',name:doc.importReviews[0].name,source:source()},dch),/déjà conservé/);
 assert.throws(()=>reviewTrainingImport(doc,{action:'delete',id},dch),/inconnue/);
});
test('examen : compatibilité Sessions/Participants et conservation des numéros réels de ligne Excel',()=>{
 const data={format:'group',date1904:false,tables:[{name:'Sessions',rows:[{line:9,values:{reference_session:'GROUPE',...row()},excluded:false}]},{name:'Participants',rows:[{line:20,values:{reference_session:'GROUPE',matricule:'999',presence:'Présent'},excluded:false}]}]};
 let doc=save(base(),data),id=doc.importReviews[0].id;assert(analyze(doc).errors.some(issue=>issue.sheet==='Participants'&&issue.row===20));
 doc=reviewTrainingImport(doc,{action:'edit',id,sheet:'Participants',line:20,values:{reference_session:'GROUPE',matricule:'001',presence:'Présent'},excluded:false,reason:'Matricule corrigé après vérification.'},dch);
 assert.deepEqual(analyze(doc).errors,[]);doc=reviewTrainingImport(doc,{action:'import',id},dch);assert.equal(doc.records.length,1);
});
test('API examen : file persistante, refus atomiques, corrections, droits et historique après rechargement',async()=>{
 const pg=new PGlite();try{
  await pg.exec(await readFile(new URL('../netlify/database/migrations/20261028000100_passport_v3.sql',import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release(){}};let user={id:'admin',name:'Admin',email:'admin@example.test',roles:['academie']};
  const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>client}})});
  const send=body=>handler(new Request('https://passeportcdl.netlify.app/api/passport',{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined}));
  let snapshot=await(await send()).json();snapshot=await(await send({revision:snapshot.revision,operations:[],restore:base()})).json();
  let response=await send({revision:snapshot.revision,importReview:{action:'save',name:'Import ambigu.xlsx',source:source()}});assert.equal(response.status,200,await response.clone().text());snapshot=await response.json();const id=snapshot.state.importReviews[0].id,revision=snapshot.revision;
  let reloaded=await(await send()).json();assert.equal(reloaded.state.importReviews[0].source.tables[0].rows.length,3);assert.equal(reloaded.state.records.length,0);
  response=await send({revision,importReview:{action:'import',id}});assert.equal(response.status,422);assert.equal((await(await send()).json()).revision,revision);
  user={id:'manager',email:'manager@example.test',roles:['manager']};assert.deepEqual((await(await send()).json()).state.importReviews,[]);assert.equal((await send({revision,importReview:{action:'close',id,reason:'Tentative interdite'}})).status,403);
  user={id:'dch',name:'DCH',email:'dch@example.test',roles:['dch']};
  for(const input of [{action:'edit',id,sheet:'Formations',line:3,values:row(),excluded:true,reason:'Doublon confirmé.'},{action:'edit',id,sheet:'Formations',line:4,values:row({matricule:'002'}),excluded:false,reason:'Identité vérifiée.'}]){response=await send({revision:snapshot.revision,importReview:input});assert.equal(response.status,200,await response.clone().text());snapshot=await response.json();}
  assert.equal((await send({revision,importReview:{action:'import',id}})).status,409);
  response=await send({revision:snapshot.revision,importReview:{action:'import',id}});assert.equal(response.status,200,await response.clone().text());snapshot=await response.json();reloaded=await(await send()).json();assert.equal(reloaded.state.records.length,2);assert.equal(reloaded.state.importReviews[0].status,'Importé');assert.equal(reloaded.state.importReviews[0].history.at(-1).by,'DCH');
  assert.equal((await send({revision:snapshot.revision,importReview:{action:'import',id}})).status,422);assert.equal((await(await send()).json()).state.records.length,2);
  const audit=(await pg.query('SELECT changed_ids FROM walyah_passport_v3_audit ORDER BY revision DESC LIMIT 1')).rows[0].changed_ids;assert(audit.some(item=>item.collection==='importReviews'&&item.id===id));assert(audit.some(item=>item.collection==='sessions'));
 }finally{await pg.close();}
});
