import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import sharp from 'sharp';
import {PGlite} from '@electric-sql/pglite';
import {prepareEmployeePhoto,MAX_PHOTO_INPUT_BYTES} from '../netlify/lib/employee-photos.mjs';
import {validateEmployeePhotos} from '../shared/employee-photo.mjs';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument,applyOperations,validateDocument,visibleDocument} from '../netlify/lib/domain.mjs';

const actor={id:'admin',name:'Administration',email:'admin@example.test',role:'admin'};
const make=(format='png',background='#a3202b')=>sharp({create:{width:1200,height:800,channels:3,background}})[format]().toBuffer();
const payload=(bytes,mime='image/png')=>({action:'upload',employeeId:'e1',name:'Portrait test.png',mime,base64:bytes.toString('base64')});
function base(){const doc=emptyDocument();doc.employees=[{id:'e1',matricule:'001',nom:'TEST',prenom:'Un',email:'one@example.test',managerEmail:'manager@example.test',skills:[]},{id:'e2',matricule:'002',nom:'AUTRE',prenom:'Deux',email:'two@example.test',managerEmail:'other@example.test',skills:[]}];return doc;}

test('photos : JPEG/PNG/WebP décodés et réduits en JPEG, proportions conservées',async()=>{
 for(const [format,mime] of [['png','image/png'],['jpeg','image/jpeg'],['webp','image/webp']]){
  const photo=await prepareEmployeePhoto(payload(await make(format),mime)),metadata=await sharp(photo.bytes).metadata();
  assert.equal(metadata.format,'jpeg');assert.equal(metadata.width,640);assert.equal(metadata.height,427);assert.equal(photo.mime,'image/jpeg');assert.match(photo.name,/\.jpg$/);assert(photo.size<524288);assert.equal(photo.size,photo.bytes.length);assert.match(photo.sha256,/^[a-f0-9]{64}$/);
 }
});
test('photos : orientation corrigée et métadonnées de la source retirées',async()=>{
 const original=await sharp(await make('jpeg')).withMetadata({orientation:6}).toBuffer(),photo=await prepareEmployeePhoto(payload(original,'image/jpeg')),metadata=await sharp(photo.bytes).metadata();
 assert.equal(metadata.width,427);assert.equal(metadata.height,640);assert.equal(metadata.orientation,undefined);assert.equal(metadata.exif,undefined);assert.equal(metadata.xmp,undefined);
});
test('photos : fichiers corrompus, types incohérents et fichiers trop volumineux refusés',async()=>{
 const png=await make();
 for(const input of [payload(png,'image/jpeg'),payload(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),'image/svg+xml'),payload(Buffer.from([137,80,78,71,13,10,26,10])),{...payload(png),base64:'@@@='},payload(Buffer.alloc(MAX_PHOTO_INPUT_BYTES+1))])await assert.rejects(prepareEmployeePhoto(input),{status:422});
 const oversized=Buffer.from(await make('jpeg'));const position=oversized.findIndex((byte,index)=>byte===255&&[192,194].includes(oversized[index+1]));assert(position>0);oversized.writeUInt16BE(65000,position+5);oversized.writeUInt16BE(65000,position+7);await assert.rejects(prepareEmployeePhoto(payload(oversized,'image/jpeg')),{status:422});
});
test('photos : métadonnées protégées et anciens dossiers sans photo compatibles',async()=>{
 const doc=base();assert.doesNotThrow(()=>validateDocument(doc));assert.doesNotThrow(()=>validateEmployeePhotos(doc));
 assert.throws(()=>applyOperations(doc,[{collection:'employees',id:'e1',before:doc.employees[0],after:{...doc.employees[0],photo:{id:'faux'}}}],actor,'Photo injectée'),{status:403});
 const invalid=base();invalid.employees[0].photo={id:'faux',base64:'photo'};assert.throws(()=>validateEmployeePhotos(invalid),{status:422});
});
test('API photos : migration, persistance, affichage privé, remplacement, retrait et restauration',async()=>{
 const pg=new PGlite();try{
  for(const migration of ['20261028000100_passport_v3.sql','20261214000200_employee_photos.sql'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+migration,import.meta.url),'utf8'));
  const client={query:(...args)=>pg.query(...args),release(){}};let user={id:'admin',name:'Administration',email:'admin@example.test',roles:['academie']};
  const handler=createHandler({getUser:async()=>user,getDatabase:()=>({pool:{connect:async()=>client}})});
  const send=(body,photoId='')=>handler(new Request('https://passeportcdl.netlify.app/api/passport'+(photoId?'?photo='+encodeURIComponent(photoId):''),{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json',Origin:'https://passeportcdl.netlify.app'}:{},body:body?JSON.stringify(body):undefined}));
  let snapshot=await(await send()).json();let response=await send({revision:snapshot.revision,operations:[],restore:base()});assert.equal(response.status,200);snapshot=await response.json();
  const source=await make(),upload=payload(source),revision=snapshot.revision;
  for(const role of ['manager','collaborateur','direction']){user={id:role,email:'manager@example.test',roles:[role]};assert.equal((await send({revision,employeePhoto:upload})).status,403);}
  user={id:'dch',name:'DCH',email:'dch@example.test',roles:['dch']};response=await send({revision,employeePhoto:upload});assert.equal(response.status,200,await response.clone().text());snapshot=await response.json();const first=snapshot.state.employees[0].photo,backup=snapshot.state;
  assert.equal(first.width,640);assert.equal(first.height,427);assert.equal(first.uploadedBy,'DCH');assert(!JSON.stringify(snapshot.state).includes(upload.base64));assert.equal(snapshot.state.records.length,0);
  const reloaded=await(await send()).json();assert.equal(reloaded.state.employees[0].photo.id,first.id);
  response=await send(null,first.id);assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/jpeg');assert.match(response.headers.get('content-disposition'),/^inline/);assert.match(response.headers.get('cache-control'),/no-store/);assert.equal((await sharp(Buffer.from(await response.arrayBuffer())).metadata()).width,640);
  for(const account of [{id:'manager',email:'manager@example.test',roles:['manager']},{id:'e1',email:'one@example.test',roles:['collaborateur']}]){user=account;assert.equal((await send(null,first.id)).status,account.roles.includes('collaborateur')?403:200);}
  for(const account of [{id:'other',email:'other@example.test',roles:['manager']},{id:'e2',email:'two@example.test',roles:['collaborateur']},{id:'direction',email:'direction@example.test',roles:['direction']}]){user=account;assert.equal((await send(null,first.id)).status,account.roles.includes('collaborateur')?403:404);}
  user=null;assert.equal((await send(null,first.id)).status,401);
  user={id:'dch',name:'DCH',email:'dch@example.test',roles:['dch']};
  assert.equal((await send({revision,employeePhoto:upload})).status,409);assert.equal((await pg.query('SELECT count(*) AS count FROM walyah_passport_v3_employee_photos')).rows[0].count,1);
  response=await send({revision:snapshot.revision,employeePhoto:payload(await make('webp','#234b87'),'image/webp')});assert.equal(response.status,200);snapshot=await response.json();const replacement=snapshot.state.employees[0].photo;assert.notEqual(replacement.id,first.id);assert.equal((await send(null,first.id)).status,404);assert.equal((await send(null,replacement.id)).status,200);
  response=await send({revision:snapshot.revision,employeePhoto:{action:'remove',employeeId:'e1'}});assert.equal(response.status,200);snapshot=await response.json();assert.equal(snapshot.state.employees[0].photo,undefined);assert.equal((await send(null,replacement.id)).status,404);
  user={id:'admin',name:'Administration',email:'admin@example.test',roles:['academie']};response=await send({revision:snapshot.revision,operations:[],restore:backup});assert.equal(response.status,200);snapshot=await response.json();assert.equal((await send(null,first.id)).status,200);
  response=await send({revision:snapshot.revision,deleteEmployeeIds:['e1']});assert.equal(response.status,200);snapshot=await response.json();assert.equal((await send(null,first.id)).status,404);
  const manager=visibleDocument(backup,{...actor,role:'manager',email:'other@example.test'});assert(!manager.employees.some(employee=>employee.photo?.id===first.id));assert.equal(visibleDocument(backup,{...actor,role:'direction'}).employees.length,0);
  assert.equal((await pg.query('SELECT count(*) AS count FROM walyah_passport_v3_employee_photos')).rows[0].count,2);
 }finally{await pg.close();}
});
