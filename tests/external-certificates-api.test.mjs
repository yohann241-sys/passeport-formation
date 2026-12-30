import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PGlite} from '@electric-sql/pglite';
import {PDFDocument} from 'pdf-lib';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument} from '../netlify/lib/domain.mjs';

test('API certificats externes : migration, stockage privé, droits, versions, remplacement et suppression de salarié',async()=>{
 const pg=new PGlite();try{
  for(const file of ['20261028000100_passport_v3.sql','20261214000100_external_certificates.sql'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+file,import.meta.url),'utf8'));
  const client={query:(...a)=>pg.query(...a),release(){}};let user={id:'admin',name:'Administration',email:'admin@example.test',roles:['academie']};
  const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>client}})});
  const send=(body,id='')=>handler(new Request('https://passeportcdl.netlify.app/api/passport'+(id?'?certificate='+encodeURIComponent(id):''),{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined}));
  let snap=await(await send()).json();const doc=emptyDocument();doc.employees=[{id:'e1',nom:'PREMIER',matricule:'001',service:'Accueil',email:'employee@example.test',managerEmail:'manager@example.test',skills:[]},{id:'e2',nom:'AUTRE',matricule:'002',managerEmail:'other@example.test',skills:[]}];
  let response=await send({revision:snap.revision,operations:[],restore:doc});assert.equal(response.status,200);snap=await response.json();
  const group={ref:'EXT',courseId:'F01',title:'',trainer:'Organisme',location:'CDL',mode:'Présentiel',status:'Réalisée',externalTraining:true,provider:'Organisme',evidence:'Registre',requestDate:'',notes:'',occurrences:[{date:'2025-01-01',start:'08:00',end:'10:00'}],participants:[{employeeId:'e1',presence:'Présent',certificateFile:''}]};
  response=await send({revision:snap.revision,operations:[],groupImport:{groups:[group]}});assert.equal(response.status,200);snap=await response.json();
  const recordId=snap.state.records[0].id,pdf=await PDFDocument.create();pdf.addPage();const bytes=await pdf.save(),base64=Buffer.from(bytes).toString('base64');
  const upload={recordId,name:'Certificat école.pdf',mime:'application/pdf',base64};
  user={id:'m',name:'Manager',email:'manager@example.test',roles:['manager']};assert.equal((await send({revision:snap.revision,certificateUpload:upload})).status,403);
  user={id:'d',name:'DCH',email:'dch@example.test',roles:['dch']};assert.equal((await send({revision:snap.revision,certificateUpload:{...upload,mime:'image/png'}})).status,422);
  response=await send({revision:snap.revision,operations:[],certificateUpload:upload});assert.equal(response.status,200,await response.clone().text());snap=await response.json();const metadata=snap.state.records[0].externalCertificate,id=metadata.id;
  assert.equal(metadata.size,bytes.length);assert.equal(metadata.uploadedBy,'DCH');assert(!JSON.stringify(snap.state).includes(base64));assert.equal(metadata.name,'Certificat école.pdf');
  response=await send(null,id);assert.equal(response.status,200);assert.match(response.headers.get('content-disposition'),/attachment/);assert.equal(response.headers.get('cache-control'),'no-store');assert.deepEqual(new Uint8Array(await response.arrayBuffer()),bytes);
  for(const account of [{id:'other',email:'other@example.test',roles:['manager']},{id:'dg',email:'dg@example.test',roles:['direction']}]){user=account;assert.equal((await send(null,id)).status,404);}
  user={id:'employee',email:'employee@example.test',roles:['collaborateur']};assert.equal((await send(null,id)).status,403);
  user={id:'d',name:'DCH',email:'dch@example.test',roles:['dch']};response=await send({revision:snap.revision,certificateUpload:{...upload,name:'Nouvelle version.pdf'}});assert.equal(response.status,200);snap=await response.json();assert.equal(snap.state.records[0].certificateHistory.length,1);assert.equal((await send(null,id)).status,200);
  const backup=snap.state;response=await send({revision:snap.revision,operations:[],deleteEmployeeIds:['e1']});assert.equal(response.status,200);snap=await response.json();assert.equal((await send(null,id)).status,404);
  user={id:'admin',name:'Admin',email:'admin@example.test',roles:['academie']};response=await send({revision:snap.revision,operations:[],restore:backup});assert.equal(response.status,200);assert.equal((await send(null,id)).status,200);
 }finally{await pg.close();}
});
