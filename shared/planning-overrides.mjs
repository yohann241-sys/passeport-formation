// Une dérogation concerne uniquement les créneaux effectivement signalés,
// pas toutes les inscriptions futures de la personne.
export function planningCollisions(a,b){
 if(!a||!b||a.status==='Annulée'||b.status==='Annulée')return [];
 const key=(session,o,z)=>JSON.stringify([session.id,o.id,o.date,o.start,o.end,z.id,z.start,z.end]);
 return a.occurrences.flatMap(o=>b.occurrences.filter(z=>o.date===z.date&&o.start<z.end&&o.end>z.start).map(z=>({date:o.date,start:o.start,end:o.end,otherStart:z.start,otherEnd:z.end,key:key(b,o,z),otherKey:key(a,z,o)})));
}
export function unapprovedPlanningCollisions(a,b,recordA,recordB){
 const own=new Set(recordA?.planningOverrides||[]),other=new Set(recordB?.planningOverrides||[]);
 return planningCollisions(a,b).filter(c=>!own.has(c.key)&&!other.has(c.otherKey));
}
