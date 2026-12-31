'use strict';
// Run via firebase emulators:exec --project demo-okey-furkan --only auth,database "node functions/rules.test.cjs".
const assert=require('node:assert/strict');
const project=process.env.GCLOUD_PROJECT||'demo-okey-furkan';
const auth='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key';
async function user(){const r=await fetch(auth,{method:'POST',headers:{'content-type':'application/json'},body:'{"returnSecureToken":true}'});assert.ok(r.ok,await r.clone().text());return r.json();}
const root='okeyRooms/123456';
async function req(token,p,method='GET',data){
 const url='http://127.0.0.1:9000/'+p+'.json?ns='+project+'-default-rtdb'+(token&&token!=='owner'?'&auth='+encodeURIComponent(token):'');
 return fetch(url,{method,headers:{'content-type':'application/json',...(token==='owner'?{authorization:'Bearer owner'}:{})},...(data===undefined?{}:{body:JSON.stringify(data)})});
}
(async()=>{
 const [a,b]=await Promise.all([user(),user()]);
 const fixture={state:'private',views:{[a.localId]:'A',[b.localId]:'B'}};
 const write=await req('owner',root,'PUT',fixture);assert.ok(write.ok,await write.clone().text());
 const read=await req(a.idToken,root+'/views/'+a.localId);assert.ok(read.ok,await read.clone().text());assert.equal(await read.json(),'A');
 for(const p of [root,root+'/state',root+'/views/'+b.localId])assert.equal((await req(a.idToken,p)).ok,false,p);
 assert.equal((await req('',root+'/views/'+a.localId)).ok,false);
 assert.equal((await req(a.idToken,root+'/views/'+a.localId,'PUT','forged')).ok,false);
 console.log('PASS Firebase Auth + Realtime Database emulator: only own projection readable; all client writes and other players’ private data denied.');
})().catch(e=>{console.error(e);process.exit(1)});
