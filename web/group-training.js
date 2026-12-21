'use strict';
const fileSafe=v=>String(v||'formation').replace(/[\\/<>:"|?*\x00-\x1f]/g,'_').slice(0,100);
function saveBytes(name,bytes,type){const url=URL.createObjectURL(new Blob([bytes],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function groupImportTemplate(){const a=document.createElement('a');a.href='documents/Modele_import_formations_groupees_CDL.xlsx';a.download='Modele_import_formations_groupees_CDL.xlsx';a.click();}
function mixedImportTemplate(){const a=document.createElement('a');a.href='documents/Modele_import_multiformations_CDL.xlsx';a.download='Modele_import_multiformations_CDL.xlsx';a.click();}
function groupSessionActions(s,records){
 const originals=records.filter(r=>r.externalCertificate).length,guests=manualCertificateEntries(s).length,eligible=records.filter(completed).length+guests;
 return `<section class="group-session-actions"><div><h3>Export de la formation et de ses participants</h3><p class="tiny muted">${records.length+(s.manualParticipants||[]).length} participant(s) dans votre périmètre${s.externalTraining?' · Formation externe : '+esc(s.provider):''} · ${originals} certificat(s) original(aux) joint(s).</p></div><div class="actions">${btn('Bilan Excel du groupe','group-excel','',`data-id="${esc(s.id)}"`)}${!s.externalTraining?btn('Attestations PDF groupées','group-internal-pdf','',`data-id="${esc(s.id)}" ${eligible?'':'disabled'}`):guests?btn('Attestations des participants hors passeport','group-internal-pdf','',`data-id="${esc(s.id)}"`):''}${btn('Certificats originaux · PDF groupé','group-original-pdf','',`data-id="${esc(s.id)}" ${originals?'':'disabled'}`)}${btn('Certificats originaux · ZIP','group-original-zip','',`data-id="${esc(s.id)}" ${originals?'':'disabled'}`)}${s.externalTraining&&historyCanWrite()?btn('Joindre les certificats du groupe','group-certificates-upload','soft',`data-id="${esc(s.id)}"`):''}</div>${s.externalTraining?`<p class="tiny muted">${records.length-originals} participant(s) sans certificat joint. Les exports de certificats contiennent les originaux disponibles ; le bilan Excel reprend tous les participants.</p>`:''}</section>`;
}
function externalCertificateActions(r){
 const s=session(r.sessionId);if(!s?.externalTraining&&!r.externalCertificate)return '';
 return `${s?.externalTraining?pill('Formation externe · '+s.provider,'purple'):''}${r.externalCertificate?btn('Télécharger le certificat original','external-cert-download','small',`data-id="${esc(r.externalCertificate.id)}" data-name="${esc(r.externalCertificate.name)}"`):pill('Certificat externe à joindre')}${s?.externalTraining&&historyCanWrite()?btn(r.externalCertificate?'Remplacer le certificat joint':'Joindre le certificat externe','external-cert-upload','small',`data-id="${esc(r.id)}"`):''}`;
}
function groupExportChooser(){
 const sessions=state.sessions.filter(s=>state.records.some(r=>r.sessionId===s.id)||s.manualParticipants?.length);
 if(!sessions.length){toast('Aucune session avec participants dans votre périmètre.');return;}
 modal('Exporter une formation en groupe',`<form id="group-export-chooser">${selectField('Formation / session','sessionId',sessions.slice().sort((a,b)=>endDate(b).localeCompare(endDate(a))).map(s=>[s.id,(course(s.courseId)?.title||s.courseId)+' · '+fmt(startDate(s))+' · '+s.status]),sessions[0].id,true)}${actionsForm('Ouvrir les exports de la session')}</form>`,'EXPORT GROUPÉ');
 $('#group-export-chooser').onsubmit=ev=>{ev.preventDefault();openSession(new FormData(ev.currentTarget).get('sessionId'));};
}
function groupExcel(id){
 const rows=WalyahExperience.sessionExportRows(state,id,courses()),s=session(id),wb=XLSX.utils.book_new();
 for(const [name,data] of [['Sessions',rows.sessions],['Participants',rows.participants],['Présences',rows.attendance]]){const ws=XLSX.utils.json_to_sheet(data);ws['!cols']=Object.keys(data[0]||{}).map(k=>({wch:k.includes('formation')||k.includes('justificatif')?45:24}));XLSX.utils.book_append_sheet(wb,ws,name);}
 if(s.manualParticipants?.length){
  const guests=s.manualParticipants.flatMap(p=>s.occurrences.map(o=>({'Nom':p.nom,'Prénom':p.prenom,'Service / organisme':p.service,'Matricule':p.matricule,'Date':o.date,'Début':o.start,'Fin':o.end,'Présence':p.attendance[o.id]||'À renseigner'})));
  XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(guests),'Participants manuels');
 }
 XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([['Utilisation'],['Le bilan porte sur les participants accessibles à votre compte.'],['Les feuilles Sessions et Participants reprennent le format du modèle d’import.'],['Si les présences diffèrent selon les séances, consulter Présences ; le champ uniforme reste À renseigner.'],['Les certificats originaux se téléchargent séparément en PDF groupé ou ZIP.'],['Les participants hors passeport figurent dans une feuille distincte, non destinée à l’import RH.']]),'Aide');
 XLSX.writeFile(wb,'Bilan_groupe_'+fileSafe(s.importRef||s.courseId)+'_'+today()+'.xlsx');
}
function groupCertificateEntries(s){
 const registered=s.externalTraining?[]:state.records.filter(r=>r.sessionId===s.id&&completed(r)).map(r=>({s,p:emp(r.employeeId),r,key:'record:'+r.id,manual:false}));
 return [...registered,...manualCertificateEntries(s)];
}
function groupInternalPDF(id){
 const s=session(id);if(!s)return;const eligible=groupCertificateEntries(s),total=(s.externalTraining?0:state.records.filter(r=>r.sessionId===id).length)+(s.manualParticipants||[]).length;if(!eligible.length){toast('Aucune présence complète confirmée.');return;}
 modal('Attestations de la formation · PDF groupé',`<p class="help-content">${eligible.length} attestation(s) disponibles, dont ${eligible.filter(e=>e.manual).length} participant(s) hors passeport. ${total-eligible.length} inscription(s) sans présence complète restent exclues.</p><form id="group-internal-pdf-form"><div class="form-grid">${field('Date d’émission','date',today(),'date',true,`min="${esc(endDate(s))}"`)}${field('Signataire','signer',state.settings.signer||currentActor(),'text',true)}${field('Fonction du signataire','signerTitle',state.settings.signerTitle,'text',true)}</div><div class="check-grid">${eligible.map(e=>`<label class="check-option"><input type="checkbox" name="records" value="${esc(e.key)}" checked><span>${esc(fullName(e.p))} ${e.manual?'· Hors passeport · '+esc(e.p.service):'· '+esc(e.p.matricule)}</span></label>`).join('')}</div>${actionsForm('Imprimer / enregistrer le PDF groupé')}</form>`,'ATTESTATIONS GROUPÉES');
 const form=$('#group-internal-pdf-form');form.onsubmit=ev=>{ev.preventDefault();const fd=new FormData(form),ids=new Set(fd.getAll('records')),values=Object.fromEntries(fd),selected=eligible.filter(e=>ids.has(e.key));if(!selected.length)return errorIn(form,'Sélectionnez au moins un participant.');printHTML(selected.map(e=>certificateEntryHTML(e,values)).join(''),'Attestations_groupe_'+fileSafe(s.courseId)+'_'+today());};
}
async function certificateFile(id){
 const request=()=>fetch('/api/passport?certificate='+encodeURIComponent(id),{credentials:'same-origin',cache:'no-store'});let response=await request();if(response.status===401&&window.WalyahIdentity){await WalyahIdentity.refreshSession();response=await request();}
 if(!response.ok){let message='Certificat indisponible.';try{message=(await response.json()).error||message;}catch{}throw Error(message);}return{bytes:new Uint8Array(await response.arrayBuffer()),mime:response.headers.get('content-type')||'application/octet-stream'};
}
async function groupOriginals(id,format){
 const s=session(id),records=state.records.filter(r=>r.sessionId===id&&r.externalCertificate);if(!records.length)return;
 const unique=new Map(records.map(r=>[r.externalCertificate.sha256,r.externalCertificate]));if([...unique.values()].reduce((n,f)=>n+f.size,0)>100*1024*1024)throw Error('Limitez chaque export à 100 Mo.');
 toast('Préparation des certificats originaux…');const files=[],seen=new Set();
 for(const r of records){const meta=r.externalCertificate;if(seen.has(meta.sha256))continue;seen.add(meta.sha256);const data=await certificateFile(meta.id);files.push({name:fileSafe(emp(r.employeeId)?.matricule)+'_'+meta.name,...data});}
 if(format==='pdf')saveBytes('Certificats_externes_'+fileSafe(s.importRef||s.courseId)+'.pdf',await WalyahCertificateFiles.combineExternalCertificates(files),'application/pdf');
 else saveBytes('Certificats_originaux_'+fileSafe(s.importRef||s.courseId)+'.zip',WalyahCertificateFiles.zipOriginalFiles(files),'application/zip');
 toast(files.length+' document(s) original(aux) exporté(s).');
}
async function fileUploadPayload(recordId,file){
 if(demoMode)throw Error('L’ajout de certificats nécessite la version connectée au serveur.');
 if(!file||!file.size||file.size>3*1024*1024)throw Error('Choisissez un PDF, PNG ou JPEG de 3 Mo maximum.');
 const mime=file.type||(/\.pdf$/i.test(file.name)?'application/pdf':/\.png$/i.test(file.name)?'image/png':/\.jpe?g$/i.test(file.name)?'image/jpeg':'');if(!['application/pdf','image/png','image/jpeg'].includes(mime))throw Error('Format accepté : PDF, PNG ou JPEG.');
 const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Lecture du fichier impossible.'));reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(file);});
 return{recordId,name:file.name,mime,base64};
}
function externalCertificateUpload(id){
 if(!historyCanWrite())return;const r=record(id);if(!r)return;
 modal('Joindre le certificat de l’organisme externe',`<p class="help-content">${esc(fullName(emp(r.employeeId)))} · ${esc(course(r.courseId)?.title)}. Le document original sera conservé séparément des données du passeport. Les versions précédentes restent conservées lors d’un remplacement.</p><form id="external-certificate-form"><label class="field"><span>Certificat original · PDF, PNG ou JPEG · 3 Mo maximum</span><input type="file" id="external-certificate-file" accept=".pdf,.png,.jpg,.jpeg" required></label>${actionsForm('Enregistrer le certificat')}</form>`,'CERTIFICAT EXTERNE');
 const form=$('#external-certificate-form');form.onsubmit=async ev=>{ev.preventDefault();const submit=$('button[type=submit]',form);submit.disabled=true;try{const input=await fileUploadPayload(id,$('#external-certificate-file').files[0]);if(await save(()=>{},'Certificat externe ajouté',{certificateUpload:input})){close();render();savedNotice('Certificat original enregistré.','Formations → Calendrier → Session → Certificats originaux',()=>openSession(record(id)?.sessionId));}}catch(error){errorIn(form,error.message);}finally{submit.disabled=false;}};
}
function groupCertificatesUpload(id){
 if(!historyCanWrite())return;const records=state.records.filter(r=>r.sessionId===id);let matches=[];
 modal('Joindre les certificats du groupe',`<p class="help-content">Choisissez plusieurs fichiers. Chaque fichier doit porter le nom indiqué dans la colonne certificat_fichier du modèle, ou le matricule du salarié suivi de .pdf, .png ou .jpg. Un même certificat collectif peut être référencé par plusieurs participants.</p><form id="group-certificates-form"><label class="field"><span>Certificats PDF, PNG ou JPEG · 3 Mo maximum par fichier</span><input id="group-certificates-files" type="file" multiple accept=".pdf,.png,.jpg,.jpeg" required></label><div id="certificate-matches"></div><div id="certificate-upload-results"></div>${actionsForm('Enregistrer les certificats correspondants')}</form>`,'CERTIFICATS ORIGINAUX DU GROUPE');
 const form=$('#group-certificates-form');$('#group-certificates-files').onchange=()=>{
  const files=[...$('#group-certificates-files').files],key=v=>String(v||'').trim().toLocaleLowerCase('fr');matches=[];const errors=[];
  for(const r of records){const e=emp(r.employeeId),expected=r.certificateFileHint;const candidates=files.filter(f=>expected?key(f.name)===key(expected):['.pdf','.png','.jpg','.jpeg'].some(ext=>key(f.name)===key(e.matricule+ext)));if(candidates.length>1)errors.push('Plusieurs fichiers correspondent à '+e.matricule);else if(candidates.length===1)matches.push({r,file:candidates[0]});}
  $('#certificate-matches').innerHTML=`<p>${matches.length} certificat(s) associé(s) à ${records.length} participants.</p>${errors.map(e=>`<p class="error">${esc(e)}</p>`).join('')}<ul>${matches.map(m=>`<li>${esc(fullName(emp(m.r.employeeId)))} → ${esc(m.file.name)}</li>`).join('')}</ul>`;if(errors.length)matches=[];
 };
 form.onsubmit=async ev=>{ev.preventDefault();if(!matches.length)return errorIn(form,'Aucun fichier ne correspond de façon unique aux participants.');const submit=$('button[type=submit]',form);submit.disabled=true;const results=[];try{
  for(const match of matches){try{const payload=await fileUploadPayload(match.r.id,match.file),saved=await save(()=>{},'Certificat externe ajouté au groupe',{certificateUpload:payload});results.push({name:fullName(emp(match.r.employeeId)),ok:saved});if(!saved)break;}catch(error){results.push({name:fullName(emp(match.r.employeeId)),ok:false,error:error.message});}}
  $('#certificate-upload-results').innerHTML=results.map(r=>`<p class="${r.ok?'note neutral':'error'}">${esc(r.name)} : ${r.ok?'certificat enregistré':esc(r.error||'enregistrement refusé ; rechargez avant de réessayer')}</p>`).join('');if(results.every(r=>r.ok)&&results.length===matches.length){close();render();savedNotice(results.length+' certificats enregistrés.','Formations → Calendrier → Session et certificats',()=>openSession(id));}else{render();savedInline('Import partiel : vérifiez le résultat de chaque fichier.','Formations → Calendrier → Session et certificats','#planning');}
 }finally{submit.disabled=false;}};
}

function groupImportForm(){
 if(!historyCanWrite())return;
 modal('Importer plusieurs salariés et plusieurs formations',`<div class="note neutral"><strong>Format simple recommandé : une feuille Formations.</strong> Une ligne associe un salarié à une séance de formation. Mélangez plusieurs salariés, plusieurs formations et des dates différentes dans le même fichier. Un salarié peut avoir plusieurs formations. Les salariés doivent déjà exister dans le passeport. Les doublons et identités ambiguës seront conservés dans À examiner pour traitement manuel.</div><p>Indiquez le matricule, un email unique, ou les nom et prénom exacts. Un nom tronqué exige un matricule unique et un recoupement par email unique, ou par le service et l’autre champ de nom exact. Une référence de session commune est facultative pour une séance unique et nécessaire pour regrouper plusieurs journées. L’ancien format à deux feuilles Sessions et Participants reste accepté.</p><div class="actions">${btn('Télécharger le modèle Excel simple','mixed-template','primary')}${btn('Modèle à deux feuilles','group-template')}</div><form id="group-import-form"><label class="field"><span>Classeur XLSX · 10 Mo et 2 000 lignes maximum</span><input id="group-import-file" type="file" accept=".xlsx" required></label>${actionsForm('Vérifier le classeur')}</form>`,'IMPORT MULTIFORMATIONS');
 const form=$('#group-import-form');form.onsubmit=async ev=>{ev.preventDefault();try{
  const file=$('#group-import-file').files[0];if(!file||file.size>10*1024*1024)throw Error('Choisissez un classeur XLSX de 10 Mo maximum.');
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellDates:false,sheetRows:2002}),report=groupWorkbookReport(wb);report.fileName=file.name;groupImportPreview(report,wb);
  if(report.errors.length&&report.source)await retainImportReview(report.source,file.name);
 }catch(error){errorIn(form,error.message);}};
}
function groupWorkbookReport(wb){
 const rows=name=>XLSX.utils.sheet_to_json(wb.Sheets[name],{raw:true,defval:''}),simple=['Formations','Import'].filter(name=>wb.Sheets[name]),advanced=!!(wb.Sheets.Sessions&&wb.Sheets.Participants);
 if(!simple.length&&!advanced)throw Error('Utilisez une feuille Formations (format simple), ou les feuilles Sessions et Participants.');
 for(const name of [...simple,...(advanced?['Sessions','Participants']:[])]){const range=XLSX.utils.decode_range(wb.Sheets[name]['!fullref']||wb.Sheets[name]['!ref']||'A1');if(range.e.r>2000||range.e.c>50)throw Error('La feuille '+name+' dépasse 2 000 lignes ou 51 colonnes.');}
 const populated=simple.filter(name=>rows(name).length);if(populated.length>1||populated.length&&advanced&&(rows('Sessions').length||rows('Participants').length))throw Error('Plusieurs formats sont remplis dans ce classeur. Gardez uniquement la feuille Formations ou les deux feuilles Sessions et Participants pour éviter un import ambigu.');
 const name=populated[0]||(!advanced?simple[0]:'');
 const options={date1904:!!wb.Workbook?.WBProps?.date1904};
 const tableNames=name?[name]:['Sessions','Participants'],source={format:name?'mixed':'group',date1904:options.date1904,tables:tableNames.map(name=>({name,rows:rows(name).map((values,index)=>({line:Number.isInteger(values.__rowNum__)?values.__rowNum__+1:index+2,values:Object.fromEntries(Object.entries(values).filter(([key])=>key!=='__rowNum__')),excluded:false}))}))};
 const report={...reviewAnalysis(source),source};
 if(!report.groups.length&&!report.errors.length)throw Error('Aucune ligne à importer. Remplissez la feuille Formations ; les exemples ne sont pas importés automatiquement.');
 return report;
}
function groupImportReviewRows(errors,wb){
 const fields=['matricule','nom','prenom','email','service','reference_session','code_formation','intitule_formation'];
 const canonical=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
 const indices=new Map();
 return errors.map(e=>{
  const ws=wb?.Sheets[e.sheet];
  if(ws&&!indices.has(e.sheet)){
   const range=XLSX.utils.decode_range(ws['!ref']||'A1'),headers=new Map();
   for(let c=range.s.c;c<=range.e.c;c++)headers.set(canonical(ws[XLSX.utils.encode_cell({r:range.s.r,c})]?.v),c);
   indices.set(e.sheet,headers);
  }
  const headers=indices.get(e.sheet);
  const values=Object.fromEntries(fields.map(field=>{
   const c=headers?.get(canonical(field));
   return [field,c===undefined?'':String(ws[XLSX.utils.encode_cell({r:e.row-1,c})]?.v??'')];
  }));
  return {feuille:e.sheet,ligne:e.row,motif:e.message,...values};
 });
}
function groupImportPreview(report,wb){
 const review=groupImportReviewRows(report.errors,wb);
 if(report.source)pendingImportReview={source:structuredClone(report.source),name:report.fileName||'Import de formations.xlsx'};
 const details=report.entries?`<section class="panel"><h3>Vérifier les associations salarié / formation</h3><p>${report.employeeCount} salarié(s), ${report.courseCount} formation(s) distincte(s), ${report.lineCount} ligne(s) de séance. ${report.entries.length>200?'Les 200 premières lignes sont affichées ; toutes les lignes sont contrôlées.':''}</p><div class="table-wrap"><table><thead><tr><th>Ligne</th><th>Salarié</th><th>Formation</th><th>Séance</th><th>Présence</th></tr></thead><tbody>${report.entries.slice(0,200).map(entry=>`<tr><td>${entry.row}</td><td>${esc(entry.name)}<span class="cell-sub">${esc(entry.matricule)}${entry.matchedTruncation?" · Nom recoupé":""}</span></td><td>${esc(entry.title||course(entry.courseId)?.title||entry.courseId)}</td><td>${esc(fmt(entry.date))} · ${esc(entry.start)}–${esc(entry.end)}</td><td>${esc(entry.presence)}</td></tr>`).join('')}</tbody></table></div></section>`:'';
 modal('Vérifier l’import de formations',`<div class="stats">${stat('Sessions',report.sessionCount,'Une référence par groupe','calendar')}${stat('Inscriptions',report.participantCount,'Salarié × formation','users')}${stat('Erreurs',report.errors.length,'À corriger avant import','clipboard')}</div><section class="panel"><div class="table-wrap"><table><thead><tr><th>Référence</th><th>Formation</th><th>Statut</th><th>Séances</th><th>Participants</th></tr></thead><tbody>${report.groups.map(g=>`<tr><td>${esc(g.ref)}</td><td>${esc(course(g.courseId)?.title||g.title)}${g.externalTraining?'<span class="cell-sub">Externe · '+esc(g.provider)+'</span>':''}</td><td>${esc(g.status)}</td><td>${g.occurrences.length}</td><td>${g.participants.length}</td></tr>`).join('')}</tbody></table></div></section>${details}${report.errors.length?`<div class="error"><strong>Ces lignes nécessitent un examen manuel.</strong><button type="button" class="btn" id="group-analysis-export">Télécharger l’onglet Analyse manuelle</button><ul>${report.errors.slice(0,100).map(e=>`<li>${esc(e.sheet)} · ligne ${e.row} : ${esc(e.message)}</li>`).join('')}</ul>${report.errors.length>100?'<p>'+report.errors.length+' erreurs au total. Corrigez les premières lignes puis vérifiez de nouveau.</p>':''}</div>`:''}<p class="tiny muted">Après confirmation, les formations sont enregistrées directement dans les passeports des salariés concernés. Si une erreur survient, aucune ligne du lot n’est enregistrée. Les certificats originaux se joignent ensuite depuis les sessions. Les dossiers existants sont conservés.</p><div class="form-actions">${report.source?btn('Conserver dans À examiner','review-retain'):''}${btn('Choisir un autre fichier','group-import')}<button id="group-import-confirm" class="btn primary" ${report.errors.length||!report.groups.length?'disabled':''}>Enregistrer dans les passeports</button></div>`,'IMPORT MULTIFORMATIONS · CONFIRMATION');
 if(review.length)$('#group-analysis-export').onclick=()=>{
  const out=XLSX.utils.book_new(),sheet=XLSX.utils.json_to_sheet(review);
  sheet['!cols']=Object.keys(review[0]).map(k=>({wch:k==='motif'?74:k==='ligne'?8:24}));
  XLSX.utils.book_append_sheet(out,sheet,'Analyse manuelle');
  XLSX.writeFile(out,'Analyse_manuelle_formations_'+today()+'.xlsx');
 };
 $('#group-import-confirm').onclick=async ev=>{const button=ev.currentTarget;button.disabled=true;try{
  if(report.source){const fresh=reviewAnalysis(report.source);if(fresh.errors.length){await retainImportReview(report.source,report.fileName||'Import de formations.xlsx');return;}}
  if(await save(st=>WalyahExperience.addGroupTrainings(st,report.groups,historyActor(),today(),WALYAH_COURSES),'Import groupé de formations',{groupImport:{groups:report.groups}})){pendingImportReview=null;close();calendarMonth=report.groups[0].occurrences[0].date.slice(0,7);go('planning');render();savedNotice(report.sessionCount+' session(s) et '+report.participantCount+' inscription(s) importées.','Formations → Calendrier → Sessions importées','#planning');}
 }finally{button.disabled=false;}};
}
document.addEventListener('click',async ev=>{const t=ev.target.closest('[data-action]');if(!t)return;try{switch(t.dataset.action){case 'group-import':groupImportForm();break;case 'group-template':groupImportTemplate();break;case 'mixed-template':mixedImportTemplate();break;case 'group-export-choose':groupExportChooser();break;case 'group-excel':groupExcel(t.dataset.id);break;case 'group-internal-pdf':groupInternalPDF(t.dataset.id);break;case 'group-original-pdf':await groupOriginals(t.dataset.id,'pdf');break;case 'group-original-zip':await groupOriginals(t.dataset.id,'zip');break;case 'external-cert-upload':externalCertificateUpload(t.dataset.id);break;case 'group-certificates-upload':groupCertificatesUpload(t.dataset.id);break;case 'external-cert-download':{const file=await certificateFile(t.dataset.id);saveBytes(t.dataset.name,file.bytes,file.mime);break;}}}catch(error){toast(error.message);}});
