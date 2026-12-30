import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('Manifeste installable, icônes dimensionnées, démarrage sans lien privé', async()=>{
 const manifest=JSON.parse(await readFile('web/manifest.webmanifest','utf8'));
 assert.equal(manifest.start_url,'/');
 assert.equal(manifest.scope,'/');
 assert.equal(manifest.display,'standalone');
 for(const size of [192,512]) {
  const icon=manifest.icons.find(i=>i.sizes===size+'x'+size&&i.purpose==='any');
  assert.ok(icon);
  const data=await readFile('web'+icon.src);
  assert.equal(data.readUInt32BE(16),size);assert.equal(data.readUInt32BE(20),size);
 }
 const apple=await readFile('web/assets/pwa-icon-180.png');
 assert.equal(apple.readUInt32BE(16),180);assert.equal(apple.readUInt32BE(20),180);
 const html=await readFile('web/index.html','utf8');
 assert.match(html,/rel="manifest" href="\/manifest.webmanifest"/);
 assert.match(html,/rel="apple-touch-icon"/);
});
test('Service worker : navigation réseau uniquement, sans cache privé ni API interceptée',async()=>{
 const listeners={}; const origin='https://passeport.example';
 const ctx={self:{location:{origin},addEventListener:(type,cb)=>listeners[type]=cb,skipWaiting(){},clients:{claim(){}}},URL,Response,fetch:async()=>{throw Error('hors ligne')}};
 vm.runInNewContext(await readFile('web/sw.js','utf8'),ctx);
 function request(path,method='GET',mode='navigate'){
  let response; listeners.fetch({request:{url:origin+path,method,mode},respondWith:r=>response=r});return response;
 }
 assert.equal(request('/api/passport'),undefined);
 assert.equal(request('/.netlify/identity/token','POST','cors'),undefined);
 assert.equal(request('/.netlify/identity/user'),undefined);
 assert.equal(request('/assets/identity.js','GET','cors'),undefined);
 assert.equal(request('/','POST'),undefined);
 assert.equal(request('/documents/private.pdf'),undefined);
 const offline=await request('/');
 assert.equal(offline.status,503);
 assert.equal(offline.headers.get('Cache-Control'),'no-store');
 assert.match(await offline.text(),/Connexion Internet nécessaire/);
});
test('Installation : proposition native Android et guide Safari iPhone/iPad, bouton absent en mode installé',async()=>{
 const source=await readFile('web/pwa.js','utf8');
 for (const device of [
  {userAgent:'Android',platform:'Linux',maxTouchPoints:5},
  {userAgent:'iPhone',platform:'iPhone',maxTouchPoints:5},
  {userAgent:'Macintosh',platform:'MacIntel',maxTouchPoints:5}
 ]) {
  const listeners={}, docListeners={}, button={hidden:true}, steps={textContent:''};
  let dialog=null, prompted=false, registration;
  const mq={matches:false,addEventListener(){}};
  const win={matchMedia:()=>mq,addEventListener:(name,callback)=>listeners[name]=callback,isSecureContext:true};
  const doc={querySelectorAll:()=>[button],querySelector:()=>null,getElementById:()=>dialog,
   createElement:()=>({setAttribute(){},querySelector:()=>steps,showModal(){this.open=true}}),
   body:{append(el){dialog=el}},addEventListener:(name,callback)=>docListeners[name]=callback};
  const nav={...device,serviceWorker:{register:(path,opts)=>{registration={path,opts};return Promise.resolve()}}};
  vm.runInNewContext(source,{window:win,navigator:nav,document:doc,MutationObserver:class{observe(){}}});
  assert.equal(button.hidden,false);
  assert.equal(registration.path,'/sw.js');
  if(device.userAgent==='Android'){
   listeners.beforeinstallprompt({preventDefault(){},prompt:async()=>{prompted=true},userChoice:Promise.resolve({outcome:'accepted'})});
   await docListeners.click({target:{closest:()=>button}});
   assert.equal(prompted,true);assert.equal(button.hidden,true);
  }else{
   await docListeners.click({target:{closest:()=>button}});
   assert.ok(dialog.open);assert.match(steps.textContent,/Safari.*Partager.*écran d’accueil/);
   listeners.appinstalled();assert.equal(button.hidden,true);
  }
 }
});
