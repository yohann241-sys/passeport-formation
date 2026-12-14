import sharp from 'sharp';
import {createHash,randomUUID} from 'node:crypto';

export const MAX_PHOTO_INPUT_BYTES=3*1024*1024;
const MAX_PIXELS=40_000_000;
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const lower=value=>String(value||'').trim().toLowerCase();
const writers=['admin','dch','academie'];

export async function prepareEmployeePhoto(input){
 const formats={'image/jpeg':'jpeg','image/png':'png','image/webp':'webp'};
 if(!input||!Object.hasOwn(formats,input.mime)||typeof input.name!=='string'||!input.name.trim()||input.name.length>255||typeof input.base64!=='string'||!input.base64.length||input.base64.length>Math.ceil(MAX_PHOTO_INPUT_BYTES/3)*4||input.base64.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(input.base64))fail('Choisissez une photo JPG, PNG ou WebP de 3 Mo maximum.');
 const original=Buffer.from(input.base64,'base64');
 if(!original.length||original.length>MAX_PHOTO_INPUT_BYTES||original.toString('base64')!==input.base64)fail('Photo invalide ou trop volumineuse (3 Mo maximum).');
 const signature=input.mime==='image/jpeg'?original[0]===255&&original[1]===216&&original[2]===255:input.mime==='image/png'?original.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):original.subarray(0,4).toString()==='RIFF'&&original.subarray(8,12).toString()==='WEBP';
 if(!signature)fail('Le contenu du fichier ne correspond pas au format de photo annoncé.');
 try{
  const image=sharp(original,{failOn:'warning',limitInputPixels:MAX_PIXELS}),metadata=await image.metadata();
  if(metadata.format!==formats[input.mime]||!metadata.width||!metadata.height||metadata.width*metadata.height>MAX_PIXELS||(metadata.pages||1)!==1)fail('Choisissez une photo fixe JPG, PNG ou WebP valide, de 40 mégapixels maximum.');
  // Réorientation EXIF, proportions conservées et suppression des métadonnées
  // par réencodage : seuls les pixels du portrait sont conservés.
  const {data,info}=await image.rotate().resize({width:640,height:640,fit:'inside',withoutEnlargement:true}).flatten({background:'#ffffff'}).jpeg({quality:82}).toBuffer({resolveWithObject:true});
  if(!data.length||data.length>512*1024)fail('La photo n’a pas pu être préparée. Choisissez une image plus petite.');
  const base=input.name.replace(/[\\/<>:"|?*\x00-\x1f]/g,'_').replace(/\.(jpe?g|png|webp)$/i,'').slice(0,120)||'portrait';
  return {bytes:data,name:base+'.jpg',mime:'image/jpeg',size:data.length,width:info.width,height:info.height,sha256:createHash('sha256').update(data).digest('hex')};
 }catch(error){if(error.status)throw error;fail('Photo illisible ou trop grande. Choisissez une image JPG, PNG ou WebP valide.');}
}

export async function changeEmployeePhoto(client,current,input,actor){
 if(!writers.includes(actor.role))fail('La gestion des photos est réservée à la DCH, à l’Académie et à l’administration.',403);
 const employee=current.employees.find(employee=>employee.id===input?.employeeId);if(!employee)fail('Salarié introuvable.',404);
 if(!['upload','remove'].includes(input.action))fail('Action photo inconnue.');
 const next=structuredClone(current),target=next.employees.find(item=>item.id===employee.id),at=new Date().toISOString();
 if(input.action==='remove'){
  if(!employee.photo)fail('Ce salarié ne possède pas de photo.');
  delete target.photo;
 }else{
  const file=await prepareEmployeePhoto(input),id=randomUUID();
  await client.query('INSERT INTO walyah_passport_v3_employee_photos (id,employee_id,file_name,mime_type,byte_size,width,height,sha256,file_bytes,uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[id,employee.id,file.name,file.mime,file.size,file.width,file.height,file.sha256,file.bytes,actor.id]);
  target.photo={id,name:file.name,mime:file.mime,size:file.size,width:file.width,height:file.height,sha256:file.sha256,uploadedAt:at,uploadedBy:actor.name};
 }
 next.audit=[...current.audit,{id:randomUUID(),at,actorId:actor.id,text:(input.action==='remove'?'Photo retirée du salarié ':'Photo enregistrée pour le salarié ')+employee.matricule+' · '+actor.name}].slice(-500);
 return next;
}

export async function employeePhotoResponse(client,doc,actor,id){
 const employee=doc.employees.find(employee=>employee.photo?.id===id);
 const allowed=employee&&(writers.includes(actor.role)||actor.role==='manager'&&lower(employee.managerEmail)===lower(actor.email)||actor.role==='collaborateur'&&lower(employee.email)===lower(actor.email));
 if(!allowed)fail('Photo introuvable ou inaccessible.',404);
 const {rows:[file]}=await client.query('SELECT employee_id,mime_type,file_bytes FROM walyah_passport_v3_employee_photos WHERE id=$1',[id]);
 if(!file||file.employee_id!==employee.id||file.mime_type!=='image/jpeg')fail('Photo introuvable.',404);
 return new Response(new Uint8Array(file.file_bytes),{headers:{'Content-Type':'image/jpeg','Content-Disposition':'inline; filename="portrait.jpg"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
}
