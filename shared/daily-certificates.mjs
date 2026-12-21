// Un document par identité et par date, indépendamment du nombre de modules.
const mins=t=>{const [h,m]=t.split(':').map(Number);return h*60+m;};
const distinct=a=>[...new Set(a.filter(Boolean))];
const order=(a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end);
export function dailyCertificates(doc,date,catalogue=[],today='9999-12-31'){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>today)return [];
 const titles=new Map(catalogue.map(c=>[c.id,c.title]));
 const employees=new Map(doc.employees.map(e=>[e.id,e])),records=new Map(),people=new Map();
 for(const r of doc.records)if(r.sessionId&&r.decision!=='Refusée'){
  if(!records.has(r.sessionId))records.set(r.sessionId,[]);
  records.get(r.sessionId).push(r);
 }
 function add(person,s,occ,attendance){
  const attended=occ.filter(o=>attendance?.[o.id]==='Présent');
  if(!attended.length)return;
  if(!people.has(person.key))people.set(person.key,{...person,date,modules:new Map()});
  const p=people.get(person.key);
  // A guest is joined only on the same stable ID and matching identity, not on a similar name.
  if(person.manual&&[p.name,p.service,p.matricule].some((v,i)=>v!==[person.name,person.service,person.matricule][i]))return;
  if(!p.modules.has(s.courseId))p.modules.set(s.courseId,{courseId:s.courseId,title:titles.get(s.courseId)||s.courseId,slots:[],trainers:[],locations:[],modes:[],partial:false,multiDay:false});
  const m=p.modules.get(s.courseId);
  for(const o of attended)m.slots.push({sessionId:s.id,occurrenceId:o.id,start:o.start,end:o.end});
  m.trainers.push(s.trainer+(s.externalTraining&&s.provider&&s.provider!==s.trainer?' ('+s.provider+')':''));
  m.locations.push(s.location);m.modes.push(s.mode);
  m.partial ||= attended.length!==occ.length;
  m.multiDay ||= s.occurrences.some(o=>o.date!==date);
 }
 for(const s of doc.sessions){
  if(s.status!=='Réalisée')continue;
  const occ=s.occurrences.filter(o=>o.date===date);if(!occ.length)continue;
  for(const r of records.get(s.id)||[]){
   const e=employees.get(r.employeeId);if(!e)continue;
   add({key:'employee:'+e.id,employeeId:e.id,name:[e.prenom,e.nom].filter(Boolean).join(' '),matricule:e.matricule||'',service:e.service||'',poste:e.poste||'',manual:false},s,occ,r.attendance);
  }
  for(const g of s.manualParticipants||[]){
   add({key:'manual:'+g.id,employeeId:'',name:[g.prenom,g.nom].filter(Boolean).join(' '),matricule:g.matricule||'',service:g.service||'',poste:'',manual:true},s,occ,g.attendance);
  }
 }
 return [...people.values()].map(p=>{
  const modules=[...p.modules.values()].map(m=>({...m,slots:m.slots.sort(order),trainers:distinct(m.trainers),locations:distinct(m.locations),modes:distinct(m.modes),minutes:m.slots.reduce((sum,o)=>sum+mins(o.end)-mins(o.start),0)})).sort((a,b)=>order(a.slots[0],b.slots[0]));
  const slots=modules.flatMap(m=>m.slots).sort(order);
  // Do not certify an impossible schedule, even when a guest was added manually.
  const overlap=slots.some((o,i)=>i>0&&slots.slice(0,i).some(previous=>previous.end>o.start));
  return {...p,modules,minutes:modules.reduce((n,m)=>n+m.minutes,0),overlap};
 }).sort((a,b)=>a.name.localeCompare(b.name,'fr')||a.key.localeCompare(b.key));
}
