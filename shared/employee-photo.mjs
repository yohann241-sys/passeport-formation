export function validateEmployeePhotos(doc){
 for(const employee of doc.employees){
  const photo=employee.photo;if(photo==null)continue;
  const keys=['id','name','mime','size','width','height','sha256','uploadedAt','uploadedBy'];
  if(!photo||typeof photo!=='object'||Array.isArray(photo)||Object.keys(photo).some(key=>!keys.includes(key))||typeof photo.id!=='string'||!photo.id||photo.id.length>150||typeof photo.name!=='string'||!photo.name.trim()||photo.name.length>150||photo.mime!=='image/jpeg'||!Number.isInteger(photo.size)||photo.size<=0||photo.size>524288||!Number.isInteger(photo.width)||photo.width<=0||photo.width>640||!Number.isInteger(photo.height)||photo.height<=0||photo.height>640||typeof photo.sha256!=='string'||!/^[a-f0-9]{64}$/.test(photo.sha256)||typeof photo.uploadedBy!=='string'||!photo.uploadedBy.trim()||typeof photo.uploadedAt!=='string'||Number.isNaN(Date.parse(photo.uploadedAt)))throw Object.assign(Error('Photo de salarié invalide.'),{status:422});
 }
}
