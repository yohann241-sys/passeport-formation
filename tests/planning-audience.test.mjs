import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../web/app.js',import.meta.url),'utf8');
const prefix=source.slice(0,source.indexOf('const groups='));
const modules=source.slice(source.indexOf('function occurrenceRow('),source.indexOf('function sessionManualRow('));
function fixture(extraEmployees=[]){
 let seq=0;
 const ctx=vm.createContext({crypto:{randomUUID:()=>String(++seq).padStart(16,'0')},state:{employees:[...extraEmployees,{poste:'Technicien de laboratoire',service:'Laboratoire'},{poste:'Infirmier',service:'Laboratoire'},{poste:'',service:'Accueil'}]},courses:()=>[{id:'F01',title:'Test',audience:'Tous les salariés'},{id:'HC-X',title:'Libre',audience:'Public cible à renseigner.'}]});
 vm.runInContext(prefix+modules+'\nthis.fields={trainingObjectiveFields,sessionModuleRow,sessionReadModule,sessionToggleManualModule,SESSION_MANUAL_COURSE};',ctx);
 return ctx.fields;
}
const audienceInput=html=>html.match(/<input name="manualCourseAudience"[^>]+>/)?.[0]||'';
const listOf=input=>input.match(/\blist="([^"]+)"/)?.[1];
const occurrences=[{id:'occ',date:'2026-01-02',start:'08:00',end:'09:00'}];

test('le public cible hors catalogue est visible et propose les mêmes métiers, services et publics que le catalogue',()=>{
 const {trainingObjectiveFields,sessionModuleRow,SESSION_MANUAL_COURSE}=fixture();
 const html=sessionModuleRow(SESSION_MANUAL_COURSE,occurrences);
 const input=audienceInput(html),id=listOf(input);
 assert(id);assert.match(html,new RegExp('<datalist id="'+id+'">'));
 assert(html.indexOf(input)<html.indexOf('<details'));
 assert(!input.includes('disabled'));
 assert(!input.includes('required'));
 const other=trainingObjectiveFields();
 for(const value of ['Technicien d’imagerie','Technicien de laboratoire','Infirmier','Laboratoire','Accueil','Tous les salariés']){
  assert(html.includes('<option value="'+value+'">'));
  assert(other.includes('<option value="'+value+'">'));
 }
 assert.equal((html.match(/<option value="Laboratoire">/g)||[]).length,1);
 assert(!html.includes('<option value="Public cible à renseigner.">'));
});
test('chaque module a sa propre liste, accepte une saisie libre et reste désactivé pour un module catalogue',()=>{
 const {sessionModuleRow,SESSION_MANUAL_COURSE}=fixture();
 const a=audienceInput(sessionModuleRow(SESSION_MANUAL_COURSE,occurrences,false,[],{audience:'Intervenants & invités'}));
 const b=audienceInput(sessionModuleRow(SESSION_MANUAL_COURSE,occurrences,true,[]));
 assert.notEqual(listOf(a),listOf(b));
 assert.match(a,/value="Intervenants &amp; invités"/);
 assert.match(a,/type="text"/);
 const html=sessionModuleRow('F01',occurrences);
 assert.match(audienceInput(html),/disabled/);
 assert.match(html,/data-session-manual-course hidden/);
});
test('le passage hors catalogue active le champ et conserve la valeur sélectionnée ou saisie',()=>{
 const {sessionReadModule,sessionToggleManualModule,SESSION_MANUAL_COURSE}=fixture();
 const choice={value:'F01'},audience={name:'manualCourseAudience',value:'Équipe extérieure',disabled:true,required:false},title={name:'manualCourseTitle',value:'Formation libre',disabled:true,required:false};
 const panel={hidden:true,querySelectorAll:()=>[audience,title]};
 const row={dataset:{manualId:'HC-0123456789ABCDEF'},querySelector:s=>({'[name=courseId]':choice,'[data-session-manual-course]':panel,'[name=manualCourseAudience]':audience,'[name=manualCourseTitle]':title})[s],querySelectorAll:()=>[]};
 choice.value=SESSION_MANUAL_COURSE;sessionToggleManualModule(row);
 assert.equal(panel.hidden,false);assert.equal(audience.disabled,false);assert.equal(title.required,true);
 assert.equal(sessionReadModule(row).manualInput.audience,'Équipe extérieure');
 choice.value='F01';sessionToggleManualModule(row);
 assert.equal(panel.hidden,true);assert.equal(audience.disabled,true);
});

test('imagerie : suggestion unique, publics composés et saisie existante préservés',()=>{
 const postes=["Technicien d'imagerie",' TECHNICIEN D’IMAGERIE ','Techniciens en imagerie','Technicien imagerie','Technicien d’imagerie et infirmiers'];
 const {trainingObjectiveFields,sessionModuleRow,SESSION_MANUAL_COURSE}=fixture(postes.map(poste=>({poste})));
 for(const html of [trainingObjectiveFields({audience:postes[0]}),sessionModuleRow(SESSION_MANUAL_COURSE,occurrences,false,[],{audience:postes[0]})]){
  const values=Array.from(html.matchAll(/<option value="([^"]*)"><\/option>/g),m=>m[1]);
  assert.equal(values.filter(v=>v==='Technicien d’imagerie').length,1);
  assert(!postes.slice(0,4).some(poste=>values.includes(poste.trim().replace("'","&#39;"))));
  assert(values.includes(postes[4]));
  assert(html.includes('value="Technicien d&#39;imagerie"'));
 }
});
