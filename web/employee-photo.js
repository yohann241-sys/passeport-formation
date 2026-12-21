'use strict';
const canManageEmployeePhotos=()=>['admin','dch','academie'].includes(realRole());
function employeeAvatar(employee,kind='list'){
 const photo=employee?.photo,url=photo?'/api/passport?photo='+encodeURIComponent(photo.id):'';
 return `<span class="avatar employee-avatar employee-avatar-${kind}"><span aria-hidden="true">${esc(initial(employee))}</span>${photo?`<img src="${esc(url)}" alt="Photo de ${esc(fullName(employee))}" data-employee-photo loading="${kind==='list'?'lazy':'eager'}" decoding="async" referrerpolicy="same-origin">`:''}</span>`;
}
function employeePhotoActions(employee){return canManageEmployeePhotos()?btn(employee.photo?'Modifier la photo':'Ajouter une photo','employee-photo-open','',`data-id="${esc(employee.id)}"`):'';}
async function readEmployeePhoto(file,employeeId){
 const allowed={'image/jpeg':true,'image/png':true,'image/webp':true},extension=String(file?.name||'').split('.').at(-1).toLowerCase(),mime=file?.type||({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'}[extension]);
 if(!file||!Object.hasOwn(allowed,mime)||!file.size||file.size>3*1024*1024)throw Error('Choisissez une photo JPG, PNG ou WebP de 3 Mo maximum.');
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]||'');reader.onerror=()=>reject(Error('La photo ne peut pas être lue.'));reader.readAsDataURL(file);});
 const url='data:'+mime+';base64,'+base64;
 await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>image.naturalWidth*image.naturalHeight<=40_000_000?resolve():reject(Error('Choisissez une photo de 40 mégapixels maximum.'));image.onerror=()=>reject(Error('Cette photo est illisible. Choisissez une autre image.'));image.src=url;});
 return {payload:{action:'upload',employeeId,name:file.name,mime,base64},url};
}
function employeePhotoForm(id){
 const employee=emp(id);if(!employee||!canManageEmployeePhotos())return;
 modal(employee.photo?'Modifier la photo du salarié':'Ajouter une photo du salarié',`<div class="employee-photo-editor"><div id="employee-photo-preview">${employeeAvatar(employee,'preview')}</div><div><h3>${esc(fullName(employee))}</h3><p class="tiny muted">${esc(employee.matricule)} · ${esc(employee.service)}</p><p>Choisissez un portrait où le visage est bien visible. Vérifiez l’aperçu avant d’enregistrer.</p></div></div><form id="employee-photo-form"><label class="field"><span>Photo JPG, PNG ou WebP · 3 Mo maximum</span><input id="employee-photo-file" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" required></label><p id="employee-photo-message" class="tiny muted" role="status">La photo sera adaptée pour l’affichage dans le passeport.</p><div class="form-actions">${employee.photo?btn('Retirer la photo','employee-photo-remove','danger',`data-id="${esc(id)}"`):''}${btn('Annuler','close')}<button type="submit" class="btn primary" disabled>Enregistrer la photo</button></div></form>`,'PHOTO DU SALARIÉ');
 const form=$('#employee-photo-form'),input=$('#employee-photo-file'),submit=$('button[type=submit]',form),message=$('#employee-photo-message');let selected=null,selection=0;
 input.onchange=async()=>{const turn=++selection;selected=null;submit.disabled=true;message.textContent='Lecture de la photo…';try{
  const result=await readEmployeePhoto(input.files[0],id);if(turn!==selection||!form.isConnected)return;selected=result.payload;
  $('#employee-photo-preview').innerHTML=`<span class="avatar employee-avatar employee-avatar-preview"><img src="${esc(result.url)}" alt="Aperçu de la photo de ${esc(fullName(employee))}"></span>`;message.textContent='Vérifiez que cette photo correspond au salarié.';submit.disabled=false;
 }catch(error){if(turn===selection){message.textContent=error.message;$('#employee-photo-preview').innerHTML=employeeAvatar(employee,'preview');}}};
 form.onsubmit=async event=>{event.preventDefault();if(!selected)return;submit.disabled=true;input.disabled=true;try{
  if(await save(()=>{},'Photo du salarié enregistrée',{employeePhoto:selected})){selected=null;close();render();savedNotice('Photo enregistrée sur le passeport.','Passeports individuels → Fiche du collaborateur','#employees/'+id);}
 }finally{submit.disabled=false;input.disabled=false;}};
}
function employeePhotoRemoval(id){
 const employee=emp(id);if(!employee?.photo||!canManageEmployeePhotos())return;
 modal('Retirer la photo du salarié',`<div class="employee-photo-editor">${employeeAvatar(employee,'preview')}<div><h3>${esc(fullName(employee))}</h3><p>La photo sera retirée de son passeport. Les initiales seront affichées à sa place.</p></div></div><form id="employee-photo-remove-form">${actionsForm('Retirer la photo')}</form>`,'PHOTO DU SALARIÉ');
 $('#employee-photo-remove-form').onsubmit=async event=>{event.preventDefault();const button=$('button[type=submit]',event.currentTarget);button.disabled=true;try{if(await save(()=>{},'Photo du salarié retirée',{employeePhoto:{action:'remove',employeeId:id}})){close();render();savedNotice('Photo retirée du passeport.','Passeports individuels → Fiche du collaborateur','#employees/'+id);}}finally{button.disabled=false;}};
}
document.addEventListener('error',event=>{const image=event.target;if(image?.matches?.('img[data-employee-photo]'))image.hidden=true;},true);
document.addEventListener('click',event=>{const target=event.target.closest('[data-action]');if(!target)return;if(target.dataset.action==='employee-photo-open')employeePhotoForm(target.dataset.id);if(target.dataset.action==='employee-photo-remove')employeePhotoRemoval(target.dataset.id);});
