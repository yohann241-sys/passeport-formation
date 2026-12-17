import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeEmployees,suggestMapping,importDate} from '../shared/employee-import.mjs';
import {summarizeDocument} from '../shared/insights.mjs';
import {emptyDocument,actorFor,visibleDocument,applyOperations,diffDocuments} from '../netlify/lib/domain.mjs';
const headers=['Matricule','Nom','Prénom','Département','Fonction','Date d’embauche','Email','Responsable','Email du manager'];
const row=(id='001')=>[id,'TEST','Salarié','Accueil','Agent','28/10/2026','salarie@example.test','Responsable','manager@example.test'];
const mapping=suggestMapping(headers);
const manager={id:'mgr',email:'manager@example.test',name:'Manager vérifié',role:'manager'};
const dch={id:'dch',email:'dch@example.test',name:'DCH vérifiée',role:'dch'};
const direction={id:'dg',email:'direction@example.test',name:'Direction',role:'direction'};
const editor={id:'admin',role:'admin',name:'Service formation',email:'admin@example.test'};
const other={...manager,id:'other',email:'other@example.test'};
const change=(doc,actor,fn)=>{const next=structuredClone(doc);fn(next);return applyOperations(doc,diffDocuments(doc,next),actor,'Contrôle');};
function fixture(){const d=emptyDocument();d.employees=[{id:'e1',nom:'IDENTITE_PRIVEE',prenom:'Test',matricule:'001',service:'Accueil',email:'salarie@example.test',managerEmail:manager.email,skills:[]}];return d;}
const msg=(to='dch')=>({id:'m1',subject:'Besoin de formation',body:'Pouvez-vous examiner ce besoin ?',audience:{roles:[to],emails:[]},readBy:[],senderId:'usurpé',senderName:'Nom usurpé',senderEmail:'fake@example.test',senderRole:'admin',createdAt:'2000-01-01'});
test('import : correspondance des en-têtes et dates françaises / Excel, zéros initiaux conservés',()=>{
 assert.equal(mapping.hireDate,'5');assert.equal(mapping.managerEmail,'8');assert.equal(mapping.prenom,'2');
 assert.equal(importDate('29/02/2024'),'2024-02-29');assert.equal(importDate('29/02/2025'),'');assert.equal(importDate(60),'');assert.equal(importDate(61),'1900-03-01');assert.equal(importDate(0,true),'1904-01-01');
 const r=analyzeEmployees([row()],mapping);assert.equal(r.ready,1);assert.equal(r.candidates[0].matricule,'001');assert.equal(r.candidates[0].hireDate,'2026-10-28');
});
test('import : erreurs détaillées, doublons existants et internes, emails et lignes vides',()=>{
 const invalid=row('003');invalid[5]='31/02/2026';invalid[6]='mauvais email';
 const unassigned=row('004');unassigned[8]='';
 const r=analyzeEmployees([row('001'),row('002'),row('002'),invalid,unassigned,[]],mapping,[{matricule:'001'}]);
 assert.equal(r.ready,2);assert.equal(r.duplicates,1);assert.equal(r.errors,2);assert.equal(r.warnings,1);assert.equal(r.entries[3].row,5);assert.equal(r.entries[3].errors.length,2);
 assert.throws(()=>analyzeEmployees([row()],{...mapping,nom:''}),/obligatoires/);assert.throws(()=>analyzeEmployees([row()],{...mapping,nom:mapping.prenom}),/seul champ/);
 assert.throws(()=>analyzeEmployees(Array(2001).fill(row()),mapping),/2 000/);
});
test('direction : rôle reconnu, indicateurs consolidés sans dossiers nominatifs, écritures refusées',()=>{
 const d=fixture();d.audit=[{text:'IDENTITE_PRIVEE'}];
 assert.equal(actorFor({id:'dg',email:direction.email,appMetadata:{roles:['direction']}}).role,'direction');
 const v=visibleDocument(d,direction);assert.equal(v.analytics.employees,1);assert.equal(v.analytics.services[0].employees,1);assert.deepEqual(v.employees,[]);assert.deepEqual(v.records,[]);assert(!JSON.stringify(v).includes('IDENTITE_PRIVEE'));assert(!JSON.stringify(v).includes(manager.email));
 assert.throws(()=>change(d,direction,n=>n.employees[0].nom='AUTRE'),{status:403});assert.throws(()=>change(d,direction,n=>n.settings.city='Autre'),{status:403});
});
test('indicateurs : dossiers N/O exclus et dénominateurs cohérents',()=>{
 const d=fixture();d.sessions=[{id:'s',status:'Réalisée',occurrences:[{id:'o',date:'2026-01-01',start:'08:00',end:'10:00'}]}];
 d.records=[{id:'r1',employeeId:'e1',sessionId:'s',decision:'Validée',attendance:{o:'Présent'},evaluations:{j0:{result:'Satisfaisant'},manager:{date:'2026-02-03',level:'3'}}},{id:'r2',employeeId:'e1',sessionId:'s',decision:'Validée',attendance:{o:'Présent'},evaluations:{j0:{result:'Satisfaisant'},manager:{date:'2026-02-03',level:'N/O'}}}];
 const a=summarizeDocument(d,'2026-03-01');assert.equal(a.observed,1);assert.equal(a.transferred,1);assert.equal(a.expected,2);assert.equal(a.onTime,2);assert.equal(a.hours,4);assert.equal(a.withPlan,1);
});
test('messagerie : auteur vérifié, destinataires filtrés et notification réservée aux destinataires',()=>{
 const d=change(fixture(),editor,n=>n.messages.push(msg()));const m=d.messages[0];assert.equal(m.senderId,editor.id);assert.equal(m.senderName,editor.name);assert.equal(m.senderRole,'admin');assert.equal(d.notifications.length,1);
 assert.equal(visibleDocument(d,dch).messages.length,1);assert.equal(visibleDocument(d,dch).notifications.length,1);assert.equal(visibleDocument(d,other).messages.length,0);assert.equal(visibleDocument(d,other).notifications.length,0);assert.equal(visibleDocument(d,editor).messages.length,1);assert.equal(visibleDocument(d,manager).notifications.length,0);
});
test('messagerie : consultation par destinataire, falsification et lecture d’autrui refusées',()=>{
 let d=change(fixture(),editor,n=>n.messages.push(msg()));
 d=change(d,dch,n=>n.messages[0].readBy.push(dch.id));assert(d.messages[0].readBy.includes(dch.id));
 assert.throws(()=>change(d,dch,n=>n.messages[0].body='Changé'),{status:403});assert.throws(()=>change(d,other,n=>n.messages[0].readBy.push(other.id)),{status:403});assert.throws(()=>change(d,dch,n=>n.messages[0].readBy.push('autre-id')),{status:403});
 const n=d.notifications[0];d=change(d,dch,x=>x.notifications[0].readBy.push(dch.id));assert(d.notifications[0].readBy.includes(dch.id));assert.throws(()=>change(d,other,x=>x.notifications[0].readBy.push(other.id)),{status:403});assert.throws(()=>change(d,dch,x=>x.notifications[0].title='Faux'),{status:403});assert.equal(d.notifications[0].title,n.title);
});
test('messagerie : réception par la direction en lecture seule sans ouvrir les passeports',()=>{
 let d=change(fixture(),editor,n=>n.messages.push(msg('direction')));
 const response={...msg(),id:'m2',audience:{roles:[],emails:[manager.email]}};
 assert.throws(()=>change(d,direction,n=>n.messages.push(response)),{status:403});assert.equal(visibleDocument(d,direction).messages.length,1);assert.equal(visibleDocument(d,manager).messages.length,0);assert.deepEqual(visibleDocument(d,direction).employees,[]);
 assert.throws(()=>change(d,other,n=>n.messages.push({...msg(),id:'m3',audience:{roles:[],emails:['salarie@example.test']}})),{status:403});
 assert.throws(()=>change(d,manager,n=>n.notifications.push({id:'forged',audience:{roles:['dch'],emails:[]},readBy:[]})),{status:403});
});
test('demandes et décisions : notifications automatiques sans fuite vers une autre équipe',()=>{
 let d=change(fixture(),editor,n=>n.records.push({id:'r',employeeId:'e1',courseId:'F01',decision:'Proposée',sessionId:null,evaluations:{},attendance:{}}));
 assert.equal(visibleDocument(d,dch).notifications[0].title,'Nouvelle demande de formation');assert.equal(visibleDocument(d,other).notifications.length,0);
 d=change(d,dch,n=>n.records[0].decision='Validée');assert.equal(visibleDocument(d,manager).notifications.at(-1).title,'Décision sur une formation');
});
test('documents V3 : collections de messages ajoutées sans changer les dossiers existants',()=>{
 const old=fixture();delete old.messages;delete old.notifications;const before=structuredClone(old.employees);
 const d=change(old,editor,n=>{n.messages=[msg()];n.notifications=[];});assert.deepEqual(d.employees,before);assert.equal(d.messages.length,1);
});
