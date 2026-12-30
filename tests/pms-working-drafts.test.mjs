import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PGlite} from '@electric-sql/pglite';
import {readFile} from 'node:fs/promises';
import {createHandler} from '../netlify/functions/passport.mjs';
import {emptyDocument} from '../netlify/lib/domain.mjs';
import {newPmsCycle} from '../shared/pms-cycle.mjs';

test('Saisie PMS : brouillon partiel durable, personnel, hors bilan, contrôle du périmètre et conflit',async()=>{
 const pg=new PGlite();
 try{
  for(const f of ['20261028000100_passport_v3.sql','20261230000100_pms_working_drafts.sql'])await pg.exec(await readFile(new URL('../netlify/database/migrations/'+f,import.meta.url),'utf8'));
  const doc=emptyDocument();const employee={id:'e',matricule:'001',nom:'TEST',service:'Accueil',managerEmail:'m@test.example',skills:[]};
  doc.employees=[employee,{id:'other',matricule:'002',nom:'AUTRE',skills:[],managerEmail:'other@test.example'}];
  const review={id:'r',employeeId:'e',periodStart:'2026-12-01',periodEnd:'2026-12-30',status:'Brouillon',performanceCycle:newPmsCycle(employee),metrics:[],comments:'',reviewNote:'',trainingWeight:null,updatedAt:'2026-12-29T00:00:00Z'};
  doc.pmsReviews=[review];
  await pg.query('INSERT INTO walyah_passport_v3(id,document,updated_by) VALUES ($1,$2::jsonb,$3)',['cdl',JSON.stringify(doc),'admin']);
  let identity={id:'m',email:'m@test.example',name:'Manager',roles:['manager']};
  const client={query:(...args)=>pg.query(...args),release(){}};
  const handler=createHandler({getUser:async()=>identity,getDatabase:()=>({pool:{connect:async()=>client}})});
  const origin='https://passeportcdl.netlify.app';
  const get=(employeeId='e',reviewId='')=>handler(new Request(origin+'/api/passport?pmsWorkingDraft=1&ownerId='+identity.id+'&employeeId='+employeeId+'&reviewId='+reviewId));
  const payload={fields:{comments:'Saisie inachevée',periodStart:'',cycleAction:'À compléter'},criteria:[{id:'critere',level:'3',evidence:'',notAssigned:false}],metrics:[{id:'metric',category:'Qualité',label:'',baseline:'',target:'',actual:'',weight:'1',evidence:'',action:'',dueDate:'',recordId:''}]};
  const post=(options={})=>handler(new Request(origin+'/api/passport',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({pmsWorkingDraft:{action:'save',ownerId:identity.id,employeeId:'e',reviewId:'',expectedVersion:0,baseUpdatedAt:'',payload,...options}})}));
  const saved=await post();assert.equal(saved.status,200,await saved.clone().text());assert.equal((await saved.json()).draft.version,1);
  const restored=await(await get()).json();assert.deepEqual(restored.draft.payload,payload);
  const update=await post({expectedVersion:1,payload:{...payload,fields:{comments:'Nouvelle saisie'}}});assert.equal(update.status,200);
  assert.equal((await post({expectedVersion:1})).status,409);
  assert.equal((await post({employeeId:'other'})).status,403);
  assert.equal((await get('other')).status,403);
  const regular=await(await handler(new Request(origin+'/api/passport'))).json();assert.equal(regular.revision,0);assert.equal(regular.state.pmsReviews[0].comments,'');assert.equal(regular.state.pmsWorkingDrafts,undefined);
  identity={id:'m2',email:'m@test.example',name:'Autre compte',roles:['manager']};
  assert.equal((await(await get()).json()).draft,null);
  assert.equal((await post({ownerId:'m'})).status,403);
  identity={id:'m',email:'m@test.example',name:'Manager',roles:['manager']};
  assert.equal((await post({reviewId:'r',baseUpdatedAt:review.updatedAt})).status,200);
  doc.pmsReviews[0].updatedAt='2026-12-30T12:00:00Z';
  await pg.query('UPDATE walyah_passport_v3 SET document=$1::jsonb WHERE id=$2',[JSON.stringify(doc),'cdl']);
  assert.equal((await(await get('e','r')).json()).draft.stale,true);
  assert.equal((await post({reviewId:'r',expectedVersion:1,baseUpdatedAt:review.updatedAt})).status,409);
  assert.equal((await post({action:'clear',expectedVersion:2})).status,200);
  assert.equal((await(await get()).json()).draft,null);
  identity={id:'dir',email:'dir@test.example',roles:['direction']};assert.equal((await get()).status,403);
 }finally{await pg.close();}
});
