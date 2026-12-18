'use strict';
// Validation commune à toutes les fiches, y compris les lignes ajoutées dynamiquement.
const WalyahForms=(()=>{
 let sequence=0;
 const states=new WeakMap();
 const stateFor=form=>{if(!states.has(form))states.set(form,{errors:new Map(),summary:null,general:'',pending:false});return states.get(form);};
 const normalize=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const usable=el=>el&&!el.disabled&&!el.matches(':disabled')&&el.type!=='hidden'&&!el.closest('[hidden]');
 const label=el=>{
  const wrapper=el.closest('label'),text=wrapper?.querySelector('span')?.textContent||wrapper?.textContent||el.getAttribute('aria-label')||el.name||'Ce champ';
  const point=el.closest('[data-round-point]')?.querySelector('[data-round-summary]')?.textContent;
  return (point?point+' — ':'')+text.trim().replace(/\s*\*\s*$/,'');
 };
 function focus(el){
  if(!el?.isConnected)return;
  for(let p=el.parentElement;p;p=p.parentElement)if(p.tagName==='DETAILS')p.open=true;
  el.focus({preventScroll:true});el.scrollIntoView?.({block:'center',behavior:'smooth'});
 }
 function remove(form,el){
  const s=stateFor(form),item=s.errors.get(el);if(!item)return;
  item.node.remove();el.removeAttribute('aria-invalid');
  const ids=(el.getAttribute('aria-describedby')||'').split(/\s+/).filter(id=>id&&id!==item.node.id);
  if(ids.length)el.setAttribute('aria-describedby',ids.join(' '));else el.removeAttribute('aria-describedby');
  s.errors.delete(el);
 }
 function summary(form){
  const s=stateFor(form);for(const el of s.errors.keys())if(!el.isConnected||!usable(el))remove(form,el);
  if(!s.errors.size&&!s.general){s.summary?.remove();s.summary=null;return;}
  if(!s.summary){s.summary=document.createElement('div');s.summary.className='form-error-summary';s.summary.setAttribute('role','alert');s.summary.tabIndex=-1;form.prepend(s.summary);}
  s.summary.replaceChildren();
  const title=document.createElement('strong');title.textContent=s.errors.size?'Corrigez '+s.errors.size+' champ'+(s.errors.size>1?'s':'')+' avant d’enregistrer.':'Enregistrement impossible';s.summary.append(title);
  if(s.general){const p=document.createElement('p');p.textContent=s.general;s.summary.append(p);}
  if(s.errors.size){const list=document.createElement('ul');for(const [el,item] of s.errors){const li=document.createElement('li'),b=document.createElement('button');b.type='button';b.className='form-error-link';b.textContent=label(el)+' : '+item.message;b.onclick=()=>focus(el);li.append(b);list.append(li);}s.summary.append(list);}
 }
 function mark(form,el,message,native=false){
  if(!usable(el))return false;
  const s=stateFor(form);remove(form,el);
  const node=document.createElement('span');node.id='form-field-error-'+(++sequence);node.className='form-field-error';node.textContent=message;
  const wrapper=el.closest('label.field')||el.closest('label')||el;// Keep the message in the same grid cell for label-wrapped controls.
  if(wrapper!==el)wrapper.append(node);else wrapper.after(node);
  el.setAttribute('aria-invalid','true');el.setAttribute('aria-describedby',[el.getAttribute('aria-describedby'),node.id].filter(Boolean).join(' '));
  s.errors.set(el,{node,message,native});return true;
 }
 const nativeMessage=el=>{
  const v=el.validity;
  if(v.badInput)return 'Saisissez une valeur valide.';
  if(v.valueMissing)return el.tagName==='SELECT'?'Sélectionnez une option.':el.type==='checkbox'?'Cochez cette case.':el.type==='file'?'Choisissez un fichier.':'Renseignez ce champ.';
  if(v.typeMismatch)return el.type==='email'?'Saisissez une adresse e-mail valide (ex. nom@domaine.com).':'Saisissez une adresse valide.';
  if(v.rangeUnderflow)return 'La valeur doit être supérieure ou égale à '+el.min+'.';
  if(v.rangeOverflow)return 'La valeur doit être inférieure ou égale à '+el.max+'.';
  if(v.stepMismatch)return 'Respectez le pas de saisie : '+(el.step||'1')+'.';
  if(v.tooShort)return 'Saisissez au moins '+el.minLength+' caractères.';
  if(v.tooLong)return 'Saisissez au maximum '+el.maxLength+' caractères.';
  if(v.patternMismatch)return 'Respectez le format demandé'+(el.title?' : '+el.title:'.');
  return el.validationMessage||'Vérifiez ce champ.';
 };
 function clear(form){const s=stateFor(form);for(const el of s.errors.keys())remove(form,el);s.general='';summary(form);}
 // Les erreurs de domaine de type « Champ invalide : nom » sont rattachées seulement si
 // le champ peut être identifié sans ambiguïté. Les autres restent visibles dans la fiche.
 const aliases={'nom':['name','nom','fullName'],'expertise':['specialty','specialtyChoice'],'organisme service':['organization','organizationChoice'],'email professionnel':['email'],'type':['type'],'date':['date'],'service':['service'],'salarié concerné':['employeeId'],'objet':['title','anomalyChoice'],'intitulé':['title','name'],'thématique':['theme'],'gravité':['severity'],'durée':['minutes','hours'],'statut':['status'],'responsable':['owner','ownerChoice'],'description':['description'],'cause':['cause'],'preuve':['evidence'],'observations':['notes'],'constat':['notes'],'critères':['criteria'],'métier':['job','jobChoice'],'motif':['reason'],'matricule':['matricule']};
 function infer(form,message){
  const match=message.match(/^(?:Champ invalide|Valeur invalide|Date invalide|Référence introuvable)\s*:\s*([^(.]+)|^(Email professionnel) invalide/i);if(!match)return [];
  const key=normalize(match[1]||match[2]),names=Object.entries(aliases).find(([k])=>normalize(k)===key)?.[1]||[];
  const all=Array.from(form.elements).filter(usable),exact=all.filter(el=>normalize(label(el))===key);
  if(exact.length===1)return exact;
  const found=all.filter(el=>names.includes(el.name));return found.length===1?found:[];
 }
 function show(form,message,targets){
  if(!form)return;
  const s=stateFor(form),msg=String(message?.message||message||'Vérifiez les informations saisies.');
  const raw=targets??message?.fieldTarget;
  let controls=raw==null?infer(form,msg):(Array.isArray(raw)?raw:[raw]).flatMap(t=>typeof t==='string'?[...form.elements].filter(el=>el.name===t||el.id===t):[t]);
  controls=controls.filter(usable);
  if(controls.length){s.general='';for(const el of controls)mark(form,el,msg);}
  else if(!s.errors.size)s.general=msg;
  summary(form);if(controls.length)focus(controls[0]);else if(!s.errors.size){s.summary?.focus({preventScroll:true});s.summary?.scrollIntoView?.({block:'nearest'});}
 }
 document.addEventListener('invalid',ev=>{
  const el=ev.target,form=el.form;if(!form||!usable(el))return;
  ev.preventDefault();const s=stateFor(form);
  if(!s.pending){
   clear(form);s.pending=true;
   // Chromium peut exécuter les microtâches entre les événements invalid d’un
   // même clic. Inspecter toutes les contraintes et attendre la tâche suivante.
   for(const control of form.elements)if(usable(control)&&control.willValidate&&!control.validity.valid)mark(form,control,nativeMessage(control),true);
   setTimeout(()=>{s.pending=false;summary(form);focus(s.errors.keys().next().value);},0);
  }
  if(!s.errors.has(el))mark(form,el,nativeMessage(el),true);
 },true);
 document.addEventListener('submit',ev=>{
  const form=ev.target;if(form.tagName!=='FORM')return;
  clear(form);
  // HTML required n’exclut pas les chaînes composées uniquement d’espaces.
  const whitespace=[...form.elements].filter(el=>usable(el)&&el.required&&!el.readOnly&&(el.tagName==='TEXTAREA'||['text','search','email','tel','url'].includes(el.type))&&!el.value.trim());
  for(const el of whitespace)mark(form,el,'Renseignez ce champ.');
  for(const row of form.querySelectorAll('[data-ag-question],[data-ag-test]')){
   const score=row.querySelector('[data-ag-field=score]'),max=row.querySelector('[data-ag-field=max]');
   if(usable(score)&&!score.readOnly&&score.value!==''&&max?.value!==''&&Number(score.value)>Number(max.value))mark(form,score,'La note ne peut pas dépasser le barème.');
  }
  const errors=stateFor(form).errors;if(errors.size){ev.preventDefault();ev.stopImmediatePropagation();summary(form);focus(errors.keys().next().value);}
 },true);
 function corrected(ev){
  const el=ev.target,form=el.form;if(!form||!states.has(form))return;const s=stateFor(form),item=s.errors.get(el);
  if(item&&(!item.native||el.validity.valid))remove(form,el);
  if(s.general)s.general='';summary(form);
 }
 document.addEventListener('input',corrected,true);document.addEventListener('change',corrected,true);
 return {show,clear};
})();
