import assert from 'node:assert/strict';
import {chromium} from 'playwright';

const url='https://passeportcdl.netlify.app/';
const browser=await chromium.launch({headless:true});
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:900},serviceWorkers:'block'});
 // Aucun dossier de production n'est lu ni écrit par le navigateur.
 await ctx.route('**/api/passport**',route=>route.abort());
 await ctx.route('**/.netlify/functions/passport**',route=>route.abort());
 await ctx.route('**/config.js',route=>route.fulfill({status:200,contentType:'application/javascript',body:'window.WALYAH_CONFIG={mode:"demo"};'}));
 const page=await ctx.newPage();page.setDefaultTimeout(15000);
 page.on('pageerror',e=>console.log('Erreur JavaScript:',e.message));
 await page.goto(url+'#pms',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof window.WalyahExperience?.newPmsCycle==='function'&&typeof window.WalyahExperience?.pmsScore==='function');
 await page.waitForFunction(()=>typeof render==='function'&&typeof state==='object');
 assert.match(await page.locator('.app-footer').innerText(),/V4\.52/);
 await page.evaluate(()=>{state=blankState();state.employees=[{id:'qa-pms',matricule:'QA-FICTIF',nom:'TEST',prenom:'PMS',service:'Imagerie',skills:[]}];location.hash='#pms';render();});
 console.log('V4.52 : interface PMS chargée depuis Netlify avec jeu de données fictif.');
 await page.locator('[data-action="pms-new"]').first().click();
 const form=page.locator('#pms-form');
 await form.waitFor({state:'visible'});
 assert.equal(await form.locator('.pms-cycle-criterion').count(),6);
 await form.locator('[name=periodStart]').fill('2026-01-01');
 await form.locator('[name=periodEnd]').fill('2026-01-31');
 await form.locator('.pms-indicator [name=label]').fill('Conformité des contrôles fictifs');
 await form.locator('.pms-indicator [name=baseline]').fill('90');
 await form.locator('.pms-indicator [name=target]').fill('100');
 await form.locator('.pms-indicator [name=actual]').fill('98');
 await form.locator('.pms-indicator [name=weight]').fill('1');
 await form.locator('.pms-indicator [name=evidence]').fill('Audit sur dossiers inventés uniquement');
 await form.locator('[name=cycleKind]').selectOption('Bilan annuel');
 const criteria=form.locator('.pms-cycle-criterion');
 for(let i=0;i<6;i++){
  await criteria.nth(i).locator('[name=cycleLevel]').selectOption(i===0?'2':'3');
  await criteria.nth(i).locator('[name=cycleEvidence]').fill('Fait fictif documenté '+i);
 }
 await form.locator('[name=cycleAction]').fill('Tutorat et nouvelle observation');
 await form.locator('[name=cycleOwner]').fill('Responsable fictif');
 await form.locator('[name=cycleDue]').fill('2027-01-31');
 await form.locator('[name=cycleAspirations]').fill('Renforcer les connaissances');
 await form.locator('[name=comments]').fill('Appréciation fictive et besoins de développement.');
 await form.locator('button[type=submit]').click();
 try{await page.waitForFunction(()=>state.pmsReviews.length===1)}catch(e){console.log('Erreur formulaire :',await page.locator('#modal-body').innerText());throw e}
 const draft=await page.evaluate(()=>state.pmsReviews[0]);
 assert.equal(draft.status,'Brouillon');assert.equal(draft.performanceCycle.criteria.length,6);assert.equal(draft.performanceCycle.criteria[0].level,'2');assert.equal(draft.performanceCycle.development.owner,'Responsable fictif');
 assert.equal(draft.trainingWeight,null);assert.match(await page.locator('#main').innerText(),/Aptitudes métier et valeurs CDL/);
 console.log('OK : création du bilan, sauvegarde des six critères et plan de développement.');
 await page.locator('[data-action="pms-submit"]').click();
 await page.waitForFunction(()=>state.pmsReviews[0].status==='À valider');
 await page.locator('[data-action="pms-approve"]').click();
 const approval=page.locator('#pms-approve-form');await approval.waitFor({state:'visible'});
 await approval.locator('[name=position]').selectOption('Expert métier');
 await approval.locator('[name=reviewNote]').fill('Revue fictive');
 // Un critère prioritaire de niveau 2 doit empêcher un positionnement trop favorable.
 await approval.locator('button[type=submit]').click();
 assert.equal(await page.evaluate(()=>state.pmsReviews[0].status),'À valider');
 console.log('OK : calibration inadaptée bloquée.');
 await approval.locator('[name=position]').selectOption('Accompagnement prioritaire');
 await approval.locator('button[type=submit]').click();
 try{await page.waitForFunction(()=>state.pmsReviews[0].status==='Validé')}catch(e){console.log('Erreur validation :',await page.locator('#modal-body').innerText());throw e}
 let result=await page.evaluate(()=>{const r=state.pmsReviews[0];return {status:r.status,position:r.performanceCycle.position,snapshot:r.snapshot,history:r.history.length}});
 assert.equal(result.position,'Accompagnement prioritaire');assert.equal(result.snapshot.cycle.metier.mean,2.7);assert.equal(result.snapshot.cycle.criticalStatus,'À renforcer');assert.equal(result.snapshot.global,null);
 console.log('OK : soumission, revue et validation, aptitudes 2,7/4, alerte préservée.');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>state.pmsReviews?.[0]?.status==='Validé');
 assert.equal(await page.evaluate(()=>state.pmsReviews[0].performanceCycle.development.action),'Tutorat et nouvelle observation');
 console.log('OK : conservation du bilan après rechargement en mode démonstration.');
 await page.evaluate(()=>{authUser={id:'qa-manager',role:'manager',readOnly:true};render()});
 assert.equal(await page.locator('[data-action="pms-approve"]').count(),0);
 assert.equal(await page.locator('[data-action="pms-reopen"]').count(),0);
 console.log('OK : absence des actions de validation et réouverture pour le manager.');
 await ctx.close();
} finally{await browser.close()}
