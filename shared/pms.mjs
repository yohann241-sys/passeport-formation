import {pmsCycleAssessment,validatePmsCycle} from './pms-cycle.mjs';
export const PMS_CATEGORIES = ['Assiduité','Qualité','Productivité','Parcours patient','Conformité','Objectifs'];
const round = n => Math.round(n * 10) / 10;
const rate = v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100;
const date = v => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v+'T12:00:00Z').toISOString().slice(0,10) === v;
const fail = message => { throw Object.assign(Error(message), {status:422}); };

export function pmsScore(review, doc, live = false) {
  if (!live && review.status === 'Validé' && review.snapshot) return structuredClone(review.snapshot);
  const measured = review.metrics.filter(m => rate(m.actual));
  const weights = measured.reduce((s,m) => s+m.weight, 0);
  const performance = weights ? round(measured.reduce((s,m) => s+Math.min(100,m.actual/m.target*100)*m.weight,0)/weights) : null;
  const observed = doc.records.filter(r => r.employeeId===review.employeeId && r.decision!=='Refusée' && r.evaluations.manager?.date >= review.periodStart && r.evaluations.manager.date <= review.periodEnd && ['1','2','3','4'].includes(String(r.evaluations.manager.level)));
  const transferred = observed.filter(r => {const s=doc.sessions.find(s=>s.id===r.sessionId);return Number(r.evaluations.manager.level)>=3 && s?.status==='Réalisée' && s.occurrences.length>0 && s.occurrences.every(o=>r.attendance[o.id]==='Présent');}).length;
  const training = observed.length ? round(transferred/observed.length*100) : null;
  const w=review.trainingWeight;
  const global = w===0 ? performance : w===100 ? training : w!=null && performance!=null && training!=null ? round(performance*(100-w)/100+training*w/100) : null;
  const cycle=pmsCycleAssessment(review.performanceCycle);
  return {performance,training,global,...(cycle?{cycle}:{}),measured:measured.length,total:review.metrics.length,achieved:measured.filter(m=>m.actual>=m.target).length,observed:observed.length,transferred};
}

export function validatePms(doc, today, {pendingPmsApproval=false}={}) {
  for (const r of doc.pmsReviews||[]) {
    if (!doc.employees.some(e=>e.id===r.employeeId) || !date(r.periodStart) || !date(r.periodEnd) || r.periodEnd<r.periodStart) fail('Salarié ou période PMS invalide.');
    if (!['Brouillon','À valider','Validé'].includes(r.status) || r.trainingWeight!==null && !rate(r.trainingWeight)) fail('Statut ou pondération PMS invalide.');
    for(const k of ['comments','reviewNote']) if(typeof r[k]!=='string'||r[k].length>4000) fail('Commentaire PMS invalide.');
    if (!Array.isArray(r.metrics)||(!r.metrics.length&&r.performanceCycle?.version!==3)||r.metrics.length>30||new Set(r.metrics.map(m=>m.id)).size!==r.metrics.length) fail('Renseignez au maximum 30 indicateurs PMS distincts (facultatifs pour la fiche individuelle).');
    for (const m of r.metrics) {
      if (typeof m.id!=='string'||!m.id||m.id.length>150||!PMS_CATEGORIES.includes(m.category)||typeof m.label!=='string'||!m.label.trim()||m.label.length>300) fail('Indicateur PMS invalide.');
      if (!rate(m.target)||m.target===0||m.baseline!==null&&!rate(m.baseline)||m.actual!==null&&!rate(m.actual)||!Number.isFinite(m.weight)||m.weight<=0||m.weight>100) fail('Les taux PMS doivent être compris entre 0 et 100, avec une cible et un poids strictement positifs.');
      if (m.actual!==null && r.periodStart>today) fail('Une période future ne peut pas comporter de mesure PMS.');
      for(const k of ['evidence','action','recordId','dueDate']) if(typeof m[k]!=='string'||m[k].length>2000) fail('Action ou preuve PMS invalide.');
      if(m.actual!==null&&!m.evidence.trim()) fail('Une mesure PMS exige une source ou une preuve.');
      if(m.action.trim()&&!date(m.dueDate)||m.dueDate&&!date(m.dueDate)) fail('Renseignez une échéance valide pour chaque action PMS.');
      if(m.recordId&&!doc.records.some(x=>x.id===m.recordId&&x.employeeId===r.employeeId)) fail('La formation liée doit appartenir au même salarié.');
    }
    validatePmsCycle(r,doc,today);
    if(r.status!=='Brouillon'&&(r.periodEnd>today||r.metrics.some(m=>m.actual===null)||!r.comments.trim())) fail('Le bilan PMS doit être complet, commenté et porter sur une période terminée avant soumission.');
    if(r.status==='Validé'&&!pendingPmsApproval&&(!r.validatedBy?.trim()||!r.validatedAt||!r.reviewNote.trim()||!r.snapshot)) fail('La validation DCH et son appréciation sont obligatoires.');
  }
  const keys=(doc.pmsReviews||[]).map(r=>[r.employeeId,r.periodStart,r.periodEnd].join(':'));
  if(new Set(keys).size!==keys.length) fail('Un bilan PMS existe déjà pour ce salarié et cette période.');
}

// La direction reçoit des agrégats validés, sans identité ni appréciation libre.
export function summarizePms(doc) {
  const reviews=(doc.pmsReviews||[]).filter(r=>r.status==='Validé');
  const average=(rows,key)=>{const values=rows.map(r=>pmsScore(r,doc)[key]).filter(v=>v!==null);return values.length?round(values.reduce((a,b)=>a+b,0)/values.length):null;};
  const row=rows=>{
 const cycles=rows.map(r=>pmsScore(r,doc).cycle).filter(Boolean);
 const mean=key=>{const a=cycles.map(c=>c[key]?.mean).filter(v=>v!=null);return a.length?round(a.reduce((s,v)=>s+v,0)/a.length):null;};
 return {reviews:rows.length,performance:average(rows,'performance'),training:average(rows,'training'),global:average(rows,'global'),globalCount:rows.filter(r=>pmsScore(r,doc).global!==null).length,cycleCount:cycles.length,individualCount:cycles.filter(c=>c.individual).length,individual:mean('individual'),aptitudes:mean('metier'),values:mean('valeurs'),critical:cycles.filter(c=>c.criticalStatus==='À renforcer').length};
 };
  return {...row(reviews),services:[...new Set(doc.employees.map(e=>e.service||'Non renseigné'))].sort().map(service=>{const ids=new Set(doc.employees.filter(e=>(e.service||'Non renseigné')===service).map(e=>e.id));return {service,...row(reviews.filter(r=>ids.has(r.employeeId)))};}),periods:[...new Set(reviews.map(r=>r.periodStart+' → '+r.periodEnd))].sort().map(period=>({period,...row(reviews.filter(r=>r.periodStart+' → '+r.periodEnd===period))}))};
}
