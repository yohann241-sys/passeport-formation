'use strict';
const protocolModel=()=>WalyahExperience.trainingProtocol;
const protocolStages=()=>[...protocolModel().PROTOCOL_STAGES,['dch','DCH · bilan complémentaire']];
const protocolInfo=r=>protocolModel().protocolProgress(r,session(r.sessionId),today());
function protocolFields(key,v){
 const fields=protocolModel().PROTOCOL_FIELDS[key],p=v.protocol||{};
 if(!fields)return '';
 return `<section class="protocol-fields"><h3>${esc(protocolStages().find(([k])=>k===key)[1])}</h3>
 <p class="muted tiny">Documentez les éléments réellement constatés. Si une information manque, indiquez-le et précisez le motif.</p>
 <div class="form-grid">${fields.map(([name,label,type,condition])=>{
  const required=!condition||protocolModel().correctiveNeeded(p);
  const id='proto_'+name,val=p[name]||'';
  return `<div class="${type?'':'protocol-wide'}" ${condition?'data-protocol-action':''}>${Array.isArray(type)?selectField(label,id,type,val,required,'Choisir'):type==='date'?field(label,id,val,'date',required):textfield(label,id,val,required)}</div>`;
 }).join('')}</div></section>`;
}
function mountProtocolFields(form,key,blocked){
 if(key!=='manager'||blocked)return;
 const resolution=$('[name=proto_resolution]',form);
 if(!resolution)return;
 const sync=()=>{
  const needed=protocolModel().correctiveNeeded({resolution:resolution.value});
  for(const el of $$('[data-protocol-action] input,[data-protocol-action] textarea',form))el.required=needed;
 };
 resolution.addEventListener('change',sync);sync();
}
function collectProtocol(v,key,s){
 if(!protocolModel().PROTOCOL_FIELDS[key])return;
 const p={version:1};
 for(const [name] of protocolModel().PROTOCOL_FIELDS[key]){
  p[name]=String(v['proto_'+name]||'').trim();
  delete v['proto_'+name];
 }
 v.protocol=p;
 protocolModel().validateProtocol(key,v,s,{required:true});
}
function protocolStep(r,key,small=false){
 const p=protocolInfo(r),status=p[key],name=protocolModel().PROTOCOL_STAGES.find(([k])=>k===key)[1],date=r.evaluations[key]?.date;
 const tone=status==='Renseigné'?'green':status==='En retard'?'red':['À compléter','Ancienne fiche','À réaliser aujourd’hui','Non évalué','Non vérifié'].includes(status)?'amber':'';
 return `<button type="button" class="protocol-step ${small?'compact':''}" data-action="evaluation-stage" data-id="${esc(r.id)}" data-stage="${key}" aria-label="Ouvrir ${esc(name)}"><span>${small?'':esc(name)}</span>${pill(status,tone)}<small>${date?fmt(date):key==='manager'&&p.due?'Cible '+fmt(p.due):''}</small></button>`;
}
function protocolOverview(list){
 const info=list.map(protocolInfo),due=info.filter(p=>p.attended&&p.due<=today()&&p.manager!=='Renseigné').length;
 return `<div class="protocol-stats">${[['Diagnostics renseignés',info.filter(p=>p.initial==='Renseigné').length],['Évaluations des acquis',info.filter(p=>p.j0==='Renseigné').length],['Suivis J+30 à finaliser',due],['Actions correctives identifiées',info.filter(p=>p.corrective).length]].map(([title,n])=>`<div><small>${title}</small><strong>${n}</strong></div>`).join('')}</div>`;
}
function protocolPrintFields(key,v){
 const labels={
  initial:[['indicator','Indicateur'],['sample','Échantillon'],['numerator','Situations conformes'],['rate','Taux (%)'],['target','Cible (%)'],['targetAuthor','Cible validée avec / par'],['calculation','Mode de calcul'],['comment','Contexte et limites']],
  j0:[['test','Épreuve'],['score','Score'],['result','Conclusion'],['mastered','Bonnes pratiques acquises'],['gaps','Écarts'],['appreciation','Appréciation formateur'],['recommendation','Recommandations']],
  manager:[['situations','Situations et comportements observés'],['sample','Échantillon'],['numerator','Situations conformes'],['rate','Taux (%)'],['level','Niveau de compétence'],['result','Résultat observé'],['evolution','Évolution avant / après'],['appreciation','Avis du responsable d’unité'],['progress','Action corrective / maintien'],['limits','Limites']],
  dch:[['appreciation','Appréciation'],['needs','Besoins'],['actions','Actions'],['nextReview','Échéance'],['status','Statut']]
 };
 const rows=[['Auteur',v.author],['Date de l’appréciation',v.date?fmt(v.date):'']];
 if(v.periodStart)rows.push(['Période observée',fmt(v.periodStart)+' → '+fmt(v.periodEnd)]);
 for(const [k,label] of protocolModel().PROTOCOL_FIELDS[key]||[])rows.push([label,v.protocol?.[k]]);
 for(const [k,label] of labels[key])rows.push([label,v[k]]);
 return rows.filter(([,x])=>x!==undefined&&x!==null&&x!=='').map(([label,x])=>`<div class="protocol-print-row"><strong>${esc(label)}</strong><p>${esc(x)}</p></div>`).join('');
}
function printProtocol(id,key){
 const r=record(id),e=r&&emp(r.employeeId),c=r&&course(r.courseId),s=r&&session(r.sessionId);
 if(!r||!e||!c)return;
 const stages=key==='all'?protocolStages():protocolStages().filter(([k])=>key===k);
 const headings={initial:'Fiche de diagnostic initial',j0:'Fiche d’évaluation de la formation et des acquis',manager:'Fiche d’évaluation de l’efficacité à J+30',dch:'Bilan complémentaire DCH'};
 const out=stages.map(([k,l])=>{
  const v=r.evaluations[k];
  return `<article class="protocol-print"><img class="cert-logo" src="assets/logo-walyah.png" alt="Walyah Académie"><h1>${headings[k]}</h1>
  <p><strong>${esc(fullName(e))}</strong> · ${esc(e.matricule)}<br>${esc(e.service)} · ${esc(e.poste)}<br>${esc(c.id)} · ${esc(c.title)}</p>
  ${s?`<p>Session du ${fmt(startDate(s))} au ${fmt(endDate(s))} · ${esc(s.trainer)}${k==='manager'?'<br>Échéance J+30 · '+fmt(protocolModel().protocolDue(s)):''}</p>`:''}
  ${v?`${!v.protocol&&k!=='dch'?'<p>Fiche enregistrée avant la mise en place du protocole. Les compléments absents ne sont pas attestés.</p>':''}${protocolPrintFields(k,v)}${v.grid?assessmentReportHTML(v.grid):''}`:'<p>Fiche à renseigner. Aucune évaluation enregistrée.</p>'}</article>`;
 }).join('');
 printHTML(out,'Fiches de suivi · '+fullName(e));
}
function protocolExport(r){
 const p=protocolInfo(r),v=r.evaluations,cols={};
 for(const [stage,fields] of Object.entries(protocolModel().PROTOCOL_FIELDS))for(const [key] of fields)cols[stage+'_'+key]=v[stage]?.protocol?.[key]||'';
 return {diagnostic:p.initial,acquis:p.j0,efficacite:p.manager,date_cible_J30:p.due,...cols,action_corrective:v.manager?.progress||''};
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest('[data-protocol-print]');
 if(b)printProtocol(b.dataset.id,b.dataset.protocolPrint);
});
