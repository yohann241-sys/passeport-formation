import {inScope} from './scope.mjs';
import {createHash,randomUUID} from 'node:crypto';
export const MAX_CERTIFICATE_BYTES=3*1024*1024;
const fail=(message,status=422)=>{throw Object.assign(Error(message),{status});};
const lower=v=>String(v||'').trim().toLowerCase();

export async function attachExternalCertificate(client,current,input,actor){
 if(!['admin','dch','academie'].includes(actor.role))fail('L’ajout de certificats est réservé à la DCH, à l’Académie et à l’administration.',403);
 const r=current.records.find(r=>r.id===input?.recordId);if(!r)fail('Parcours introuvable.',404);
 const s=current.sessions.find(s=>s.id===r.sessionId);if(!s?.externalTraining)fail('Identifiez d’abord la formation comme externe.');
 const types={'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg'};
 if(!Object.hasOwn(types,input.mime)||typeof input.name!=='string'||!input.name.trim()||typeof input.base64!=='string'||input.base64.length>Math.ceil(MAX_CERTIFICATE_BYTES/3)*4||!input.base64.length||input.base64.length%4||!/^[A-Za-z0-9+/]*={0,2}$/.test(input.base64))fail('Certificat invalide. Formats : PDF, PNG ou JPEG, 3 Mo maximum.');
 const bytes=Buffer.from(input.base64,'base64');
 if(!bytes.length||bytes.length>MAX_CERTIFICATE_BYTES||bytes.toString('base64')!==input.base64)fail('Certificat invalide ou trop volumineux.');
 const valid=input.mime==='application/pdf'?bytes.subarray(0,5).toString()==='%PDF-':input.mime==='image/png'?bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
 if(!valid)fail('Le contenu du fichier ne correspond pas au format annoncé.');
 const safeName=input.name.replace(/[\\/<>:"|?*\x00-\x1f]/g,'_').slice(0,150),extension=types[input.mime],name=(input.mime==='image/jpeg'?/\.jpe?g$/i:/\.(pdf|png)$/i).test(safeName)?safeName:safeName+extension,id=randomUUID(),hash=createHash('sha256').update(bytes).digest('hex'),at=new Date().toISOString();
 await client.query('INSERT INTO walyah_passport_v3_certificates (id,record_id,file_name,mime_type,byte_size,sha256,file_bytes,uploaded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)',[id,r.id,name,input.mime,bytes.length,hash,bytes,actor.id]);
 const next=structuredClone(current),target=next.records.find(x=>x.id===r.id);
 target.certificateHistory=structuredClone(r.certificateHistory||[]);if(r.externalCertificate)target.certificateHistory.push(r.externalCertificate);
 target.externalCertificate={id,name,mime:input.mime,size:bytes.length,sha256:hash,uploadedAt:at,uploadedBy:actor.name};
 next.audit=[...current.audit,{id:randomUUID(),at,actorId:actor.id,text:'Certificat externe joint au parcours '+r.id+' · '+actor.name}].slice(-500);
 return next;
}

export async function externalCertificateResponse(client,doc,actor,id){
 const matches=r=>r.externalCertificate?.id===id||r.certificateHistory?.some(c=>c.id===id);
 const r=doc.records.find(matches)||(actor.academy?doc.academyData?.cancelledTrainings?.map(x=>x.record).find(matches):null),employee=doc.employees.find(e=>e.id===r?.employeeId);
 const allowed=r&&employee&&(['admin','dch','academie'].includes(actor.role)||inScope(doc,actor,employee));
 if(!allowed)fail('Certificat introuvable ou inaccessible.',404);
 const {rows:[file]}=await client.query('SELECT record_id,file_name,mime_type,file_bytes FROM walyah_passport_v3_certificates WHERE id=$1',[id]);
 if(!file||file.record_id!==r.id)fail('Certificat introuvable.',404);
 const ascii=file.file_name.replace(/[^\x20-\x7e]/g,'_'),encoded=encodeURIComponent(file.file_name).replace(/[!'()*]/g,c=>'%'+c.charCodeAt(0).toString(16));
 return new Response(new Uint8Array(file.file_bytes),{headers:{'Content-Type':file.mime_type,'Content-Disposition':`attachment; filename="${ascii}"; filename*=UTF-8''${encoded}`,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
}
