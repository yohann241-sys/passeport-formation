const lower=v=>String(v||'').trim().toLowerCase();

export function employeeDeletionSummary(doc, ids) {
  const selected=new Set(ids);
  const employees=doc.employees.filter(e=>selected.has(e.id));
  const matricules=new Set(employees.map(e=>lower(e.matricule)));
  const archiveMatches=a=>selected.has(a.employeeId)||!a.employeeId&&matricules.has(lower(a.matricule));
  const records=doc.records.filter(r=>selected.has(r.employeeId));
  const pms=(doc.pmsReviews||[]).filter(r=>selected.has(r.employeeId));
  const recordIds=new Set(records.map(r=>r.id)),pmsIds=new Set(pms.map(r=>r.id));
  const followups=(doc.academyData?.operations?.followups||[]).filter(f=>recordIds.has(f.recordId)),followupIds=new Set(followups.map(f=>f.id));
  const notificationMatches=n=>(n.view==='ops'&&n.opsCollection==='followups'&&(recordIds.has(n.targetId)||followupIds.has(n.targetId)))||n.view==='employees'&&selected.has(n.targetId)||n.view==='pms'&&pmsIds.has(n.targetId)||['records','evaluations','certificates'].includes(n.view)&&recordIds.has(n.targetId);
  return {employees,records,pms,archives:(doc.legacyArchive||[]).filter(archiveMatches),notifications:(doc.notifications||[]).filter(notificationMatches)};
}

// Les sessions et le catalogue sont partagés entre plusieurs collaborateurs.
export function removeEmployeeBatch(doc, ids) {
  const summary=employeeDeletionSummary(doc,ids);
  for(const [collection,rows] of [['employees',summary.employees],['records',summary.records],['pmsReviews',summary.pms],['legacyArchive',summary.archives],['notifications',summary.notifications]]){
    const removed=new Set(rows);
    doc[collection]=(doc[collection]||[]).filter(row=>!removed.has(row));
  }
  if(doc.academyData?.operations?.followups){const ids=new Set(summary.records.map(r=>r.id));doc.academyData.operations.followups=doc.academyData.operations.followups.filter(f=>!ids.has(f.recordId));}
  if(doc.academyData?.operations?.observations){const ids=new Set(summary.records.map(r=>r.id));for(const o of doc.academyData.operations.observations)if(ids.has(o.recordId))o.recordId='';}
  const removedIds=new Set(summary.employees.map(e=>e.id)),ops=doc.academyData?.operations;
  for(const g of doc.academyData?.managerEmployeeGrants||[])g.employeeIds=g.employeeIds.filter(id=>!removedIds.has(id));
  if(ops){for(const o of ops.observations||[]){if(removedIds.has(o.employeeId)){o.employeeId='';o.observationScope='collective';}if(Array.isArray(o.facts))o.facts=o.facts.filter(f=>!removedIds.has(f.employeeId));for(const point of o.points||[]){point.employeeIds=(point.employeeIds||[]).filter(id=>!removedIds.has(id));if(removedIds.has(point.gridEmployeeId)){point.gridEmployeeId='';point.gridScope='collective';}}}for(const r of [...(ops.feedback||[]),...(ops.anomalies||[])])if(removedIds.has(r.employeeId))r.employeeId='';}
  return summary;
}
