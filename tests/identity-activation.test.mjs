import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../web/app.js',import.meta.url),'utf8');
const activate=runInNewContext(src.slice(src.indexOf('async function activatePassword('),src.indexOf('function passwordScreen('))+'\nactivatePassword');
test('une invitation établit une nouvelle session explicite après validation',async()=>{
 const calls=[],account={id:'nouveau',email:'manager@example.test'};
 const result=await activate({type:'invite',token:'fictif'},'mot de passe fictif',{
  acceptInvite:async()=>{calls.push('invite');return account},
  login:async(email)=>{calls.push('login');assert.equal(email,account.email);return account}
 });
 assert.deepEqual(calls,['invite','login']);assert.equal(result.user.id,account.id);
});
test('une réinitialisation réauthentifie après changement du mot de passe',async()=>{
 const account={id:'manager',email:'manager@example.test'};let updated=false;
 const result=await activate({type:'recovery'},'mot de passe fictif',{updateUser:async()=>{updated=true;return account},login:async()=>{assert.equal(updated,true);return account}});
 assert.equal(result.user.id,account.id);
});
test('un échec de session ne répète pas l’acceptation et aucun autre compte ne s’ouvre',async()=>{
 const account={id:'nouveau',email:'manager@example.test'};let accepted=0;
 for(const login of [async()=>{throw Error('400')},async()=>({id:'autre'})]){
  const result=await activate({type:'invite',token:'fictif'},'mot de passe fictif',{acceptInvite:async()=>{accepted++;return account},login});
  assert.equal(result.user,null);
 }
 assert.equal(accepted,2);
});
test('sans session reconnue, le démarrage n’appelle pas l’API',()=>{
 assert.match(src,/const user=await WalyahIdentity\.getUser\(\);if\(!user\)\{showLogin\(\);return\}await loadCloud\(false,user\)/);
 assert.match(src,/expected\?\.id&&result\.user\?\.id!==expected\.id/);
});
