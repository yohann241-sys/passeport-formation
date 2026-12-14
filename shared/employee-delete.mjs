const lower=v=>String(v||'').trim().toLowerCase();

export function employeeDeletionSummary(doc, ids) {
  const selected=new Set(ids);
  const employees=doc.employees.filter(e=>selected.has(e.id));
  const matricules=new Set(employees.map(e=>lower(e.matricule)));
  const archiveMatches=a=>selected.has(a.employeeId)||!a.employeeId&&matricules.has(lower(a.matricule));
  const records=doc.records.filter(r=>selected.has(r.employeeId));
  const pms=(doc.pmsReviews||[]).filter(r=>selected.has(r.employeeId));
  const recordIds=new Set(records.map(r=>r.id)),pmsIds=new Set(pms.map(r=>r.id));
  const notificationMatches=n=>n.view==='employees'&&selected.has(n.targetId)||n.view==='pms'&&pmsIds.has(n.targetId)||['records','evaluations','certificates'].includes(n.view)&&recordIds.has(n.targetId);
  return {employees,records,pms,archives:(doc.legacyArchive||[]).filter(archiveMatches),notifications:(doc.notifications||[]).filter(notificationMatches)};
}

// Les sessions et le catalogue sont partagés entre plusieurs collaborateurs.
export function removeEmployeeBatch(doc, ids) {
  const summary=employeeDeletionSummary(doc,ids);
  for(const [collection,rows] of [['employees',summary.employees],['records',summary.records],['pmsReviews',summary.pms],['legacyArchive',summary.archives],['notifications',summary.notifications]]){
    const removed=new Set(rows);
    doc[collection]=(doc[collection]||[]).filter(row=>!removed.has(row));
  }
  return summary;
}
