import {workingDraft} from '../lib/pms-working-drafts.mjs';
import {createNotifications,extraNotificationOps,readChannel} from '../lib/notifications.mjs';
import {academyCommand,signatureResponse,archiveChangedSignatures} from '../lib/academy.mjs';
import {attachExternalCertificate,externalCertificateResponse} from '../lib/certificates.mjs';
import {changeEmployeePhoto,employeePhotoResponse} from '../lib/employee-photos.mjs';
import { getDatabase } from '@netlify/database';
import {effectiveActor,listAccounts,changeAccess,inviteAccount,inviteIdentityUser} from '../lib/permissions.mjs';
import { getUser,admin } from '@netlify/identity';
import { emptyDocument,visibleDocument,globalPlanning,applyOperations,diffDocuments,validateDocument,deleteEmployeeBatch,registerHistoricalTraining,correctSessionDates,importGroupTrainings,reviewTrainingImport } from '../lib/domain.mjs';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export function createHandler({getUser:getIdentity=getUser,getDatabase:getDB=getDatabase,directory={...admin,inviteUser:inviteIdentityUser}}={}){return async function handler(req){let client;try{
 const user=await getIdentity();if(!user)return json({error:'Connectez-vous pour accéder au passeport.'},401);let actor;
 if(!['GET','POST'].includes(req.method))return json({error:'Méthode non autorisée.'},405);

 if(req.method==='POST'){const origin=req.headers.get('origin');if(!origin||origin!==new URL(req.url).origin)return json({error:'Origine de la requête non autorisée.'},403);if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'JSON requis.'},415)}
 const db=getDB();client=await db.pool.connect();
 // Vérifier le profil avant toute initialisation de la base.
 const {rows:[stored]}=await client.query('SELECT revision,document FROM walyah_passport_v3 WHERE id=$1',['cdl']);
 actor=effectiveActor(stored?.document||{},user);
 if(!stored)await client.query('INSERT INTO walyah_passport_v3 (id, document, updated_by) VALUES ($1,$2::jsonb,$3) ON CONFLICT (id) DO NOTHING',['cdl',JSON.stringify(emptyDocument()),actor.id]);
 if(req.method==='GET'){
  const row=stored||(await client.query('SELECT revision,document FROM walyah_passport_v3 WHERE id=$1',['cdl'])).rows[0];
  actor=effectiveActor(row.document,user);
  if(new URL(req.url).searchParams.has('users'))return json({revision:row.revision,accounts:await listAccounts(directory,row.document,actor)});
  const params=new URL(req.url).searchParams;if(params.has('pmsWorkingDraft'))return json(await workingDraft(client,row.document,actor,{action:'get',ownerId:params.get('ownerId'),employeeId:params.get('employeeId'),reviewId:params.get('reviewId')||''}));const photoId=params.get('photo'),certificateId=params.get('certificate');if(params.has("signature"))return await signatureResponse(client,row.document,actor,params.get("signature"));if(photoId)return await employeePhotoResponse(client,row.document,actor,photoId);if(certificateId)return await externalCertificateResponse(client,row.document,actor,certificateId);return json({revision:row.revision,state:visibleDocument(row.document,actor),user:actor})}
 const raw=await req.text();if(Buffer.byteLength(raw)>8*1024*1024)return json({error:'La requête dépasse 8 Mo.'},413);let body;try{body=JSON.parse(raw)}catch{return json({error:'JSON invalide.'},400)}if(body.pmsWorkingDraft!==undefined){
  if(Object.keys(body).length!==1)return json({error:'Commande de saisie isolée requise.'},422);
  await client.query('BEGIN');
  const {rows:[locked]}=await client.query('SELECT revision,document FROM walyah_passport_v3 WHERE id=$1 FOR UPDATE',['cdl']);
  actor=effectiveActor(locked.document,user);
  const result=await workingDraft(client,locked.document,actor,body.pmsWorkingDraft);
  await client.query('COMMIT');return json(result);
 }
 if(!Number.isInteger(body.revision)||body.revision<0)return json({error:'Version de document requise.'},422);
 await client.query('BEGIN');const {rows:[row]}=await client.query('SELECT revision,document FROM walyah_passport_v3 WHERE id=$1 FOR UPDATE',['cdl']);
 actor=effectiveActor(row.document,user);

 if(row.revision!==body.revision&&body.notificationReceipt===undefined){await client.query('ROLLBACK');return json({error:'Une autre personne a enregistré des modifications. Rechargez les dossiers avant de réessayer.',revision:row.revision,state:visibleDocument(row.document,actor)},409)}
 const description=body.accessCommand?'Administration des droits du Passeport':typeof body.description==='string'?body.description.slice(0,300):'Modification du passeport';
 const commands=['deleteEmployeeIds','historicalTraining','sessionDateCorrection','groupImport','certificateUpload','importReview','employeePhoto','academyCommand','accessCommand','notificationReceipt'].filter(key=>body[key]!==undefined);
 if(actor.readOnly&&body.notificationReceipt===undefined&&!(actor.role==='manager'&&body.academyCommand?.action==='manager-observation-save')&&!(actor.role==='manager'&&!commands.length&&!body.restore&&Array.isArray(body.operations)&&body.operations.length>0&&body.operations.every(op=>op?.collection==='pmsReviews')))throw Object.assign(Error('Votre accès est limité à la consultation hors PMS de votre équipe.'),{status:403});
 if(!globalPlanning(actor)&&['historicalTraining','sessionDateCorrection','groupImport','importReview'].some(k=>body[k]!==undefined))throw Object.assign(Error('Cette opération globale est réservée à la DCH et aux super administrateurs.'),{status:403});
 if(commands.length>1||commands.length&&(body.restore||body.operations!=null&&(!Array.isArray(body.operations)||body.operations.length)))throw Object.assign(Error('Enregistrez une seule opération dédiée à la fois.'),{status:422});
 let next;
 if(body.notificationReceipt!==undefined)next=readChannel(row.document,visibleDocument(row.document,actor),actor,body.notificationReceipt);
 else if(body.accessCommand!==undefined)next=body.accessCommand?.action==='invite'?await inviteAccount(directory,row.document,actor,body.accessCommand):await changeAccess(directory,row.document,actor,body.accessCommand);
 else if(body.academyCommand!==undefined)next=await academyCommand(client,row.document,body.academyCommand,actor);
 else if(body.deleteEmployeeIds!==undefined)next=deleteEmployeeBatch(row.document,body.deleteEmployeeIds,actor);
 else if(body.historicalTraining!==undefined)next=registerHistoricalTraining(row.document,body.historicalTraining,actor);
 else if(body.sessionDateCorrection!==undefined)next=correctSessionDates(row.document,body.sessionDateCorrection,actor);
 else if(body.groupImport!==undefined)next=importGroupTrainings(row.document,body.groupImport,actor);
 else if(body.importReview!==undefined)next=reviewTrainingImport(row.document,body.importReview,actor);
 else if(body.employeePhoto!==undefined){next=await changeEmployeePhoto(client,row.document,body.employeePhoto,actor);validateDocument(next);}
 else if(body.certificateUpload!==undefined){next=await attachExternalCertificate(client,row.document,body.certificateUpload,actor);validateDocument(next);}
 else if(body.restore){
  if(!actor.academy||actor.canDelete===false){await client.query('ROLLBACK');return json({error:'La restauration complète est réservée à un super administrateur.'},403)}
  next=validateDocument(body.restore);
  delete next.academyData;
  if(row.document.academyData)next.academyData=row.document.academyData;
  next.messages=row.document.messages||[];
  next.notifications=row.document.notifications||[];
  next.notificationReads=row.document.notificationReads||[];
  next.notificationDismissals=row.document.notificationDismissals||[];
  next.audit=[...row.document.audit,{id:crypto.randomUUID(),at:new Date().toISOString(),text:'Restauration de sauvegarde · '+actor.name,actorId:actor.id}].slice(-500);
 }else next=applyOperations(row.document,body.operations,actor,description);
 if(commands.length&&body.notificationReceipt===undefined){createNotifications(row.document,next,[...diffDocuments(row.document,next),...extraNotificationOps(row.document,next)],actor);validateDocument(next);}
 if(!body.academyCommand&&body.notificationReceipt===undefined)archiveChangedSignatures(next);
 const revision=row.revision+1;
 const changedIds=body.notificationReceipt?[{collection:body.notificationReceipt.kind,operation:body.notificationReceipt.action==='dismiss'?'dismiss':'read',ids:body.notificationReceipt.ids}]:body.accessCommand?[{collection:'permissions',id:body.accessCommand.id||next.academyData?.permissions?.at(-1)?.id,operation:body.accessCommand.action}]:body.academyCommand?[{collection:'academy',operation:body.academyCommand.action,...(body.academyCommand.action==='session-delete'?{sessionId:body.academyCommand.sessionId,recordIds:row.document.records.filter(r=>r.sessionId===body.academyCommand.sessionId).map(r=>r.id)}:{})}]:body.employeePhoto!==undefined?[{collection:'employees',id:body.employeePhoto.employeeId,operation:'photo-'+body.employeePhoto.action}]:body.importReview!==undefined?[{collection:'importReviews',id:body.importReview.id||next.importReviews.at(-1)?.id,operation:body.importReview.action},...next.sessions.filter(s=>!row.document.sessions.some(old=>old.id===s.id)).map(s=>({collection:'sessions',id:s.id,operation:'review-import'}))]:body.certificateUpload!==undefined?[{collection:'records',id:body.certificateUpload.recordId,operation:'certificate-upload'}]:body.groupImport!==undefined?next.sessions.filter(s=>!row.document.sessions.some(old=>old.id===s.id)).map(s=>({collection:'sessions',id:s.id,operation:'group-import'})):body.deleteEmployeeIds!==undefined?body.deleteEmployeeIds.map(id=>({collection:'employees',id,operation:'delete'})):body.historicalTraining!==undefined?next.records.filter(r=>!row.document.records.some(old=>old.id===r.id)).map(r=>({collection:'records',id:r.id,operation:'historical'})):body.sessionDateCorrection!==undefined?[{collection:'sessions',id:body.sessionDateCorrection.sessionId,operation:'date-correction'}]:(body.operations||[]).map(o=>({collection:o.collection,id:o.id||null}));
 await client.query('INSERT INTO walyah_passport_v3_versions (revision,document,archived_by) VALUES ($1,$2::jsonb,$3) ON CONFLICT (revision) DO NOTHING',[row.revision,JSON.stringify(row.document),actor.id]);
 await client.query('UPDATE walyah_passport_v3 SET document=$1::jsonb,revision=$2,updated_at=now(),updated_by=$3 WHERE id=$4',[JSON.stringify(next),revision,actor.id,'cdl']);
 await client.query('INSERT INTO walyah_passport_v3_audit (revision,actor_id,actor_email,actor_role,description,changed_ids) VALUES ($1,$2,$3,$4,$5,$6::jsonb)',[revision,actor.id,actor.email,actor.role,description,JSON.stringify(changedIds)]);await client.query('COMMIT');
 return json({revision,state:visibleDocument(next,actor),user:actor});
 }catch(error){if(client)try{await client.query('ROLLBACK')}catch{}if(error.status)return json({error:error.message},error.status);console.error('passport backend error',error.code||error.name);return json({error:'Le service partagé est indisponible. Vérifiez la base et les migrations Netlify. Aucune modification locale ne remplace la base.'},503)}finally{client?.release()}}}
export default createHandler();
