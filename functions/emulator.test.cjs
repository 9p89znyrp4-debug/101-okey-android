'use strict';
// Run with Firebase Auth, RTDB and Functions emulators for demo-okey-furkan.
const assert=require('node:assert/strict');
const project=process.env.GCLOUD_PROJECT||'demo-okey-furkan';
const auth='http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake-api-key';
const fn='http://127.0.0.1:5001/'+project+'/europe-west1/okeyRoom';
const db='http://127.0.0.1:9000';
let serial=0;
// Direct handler mode keeps actual Firebase Admin transactions/rules, without the Functions HTTP transport.
if(process.env.DIRECT_HANDLER==='1'&&!process.env.FIREBASE_CONFIG)process.env.FIREBASE_CONFIG=JSON.stringify({projectId:project,databaseURL:'https://'+project+'-default-rtdb.firebaseio.com'});
const direct=process.env.DIRECT_HANDLER==='1'?require('./index').okeyRoom.run:null;
async function user(){const r=await fetch(auth,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({returnSecureToken:true})});assert.equal(r.ok,true,await r.clone().text());return r.json();}
async function call(u,op,extra={},expectOK=true){
 if(direct){
  let value;
  try{value=await direct({auth:{uid:u.localId},data:{op,id:'test-id-'+(++serial),...extra}});}
  catch(error){if(expectOK)throw error;assert.ok(error.code);return error;}
  assert.ok(expectOK,'Expected rejected call');return value;
 }
 const r=await fetch(fn,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+u.idToken},body:JSON.stringify({data:{op,id:'test-id-'+(++serial),...extra}})});
 const body=await r.json();
 if(expectOK){assert.ok(r.ok,JSON.stringify(body));return body.result;}
 assert.ok(!r.ok,JSON.stringify(body));return body.error;
}
async function read(u,path,method='GET',data){
 const url=db+'/'+path+'.json?ns='+project+'-default-rtdb&auth='+encodeURIComponent(u.idToken);
 return fetch(url,{method,headers:{'content-type':'application/json'},...(data===undefined?{}:{body:JSON.stringify(data)})});
}
(async()=>{
 const [a,b,c]=await Promise.all([user(),user(),user()]);
 let v=(await call(a,'create',{name:'Furkan',cfg:{fold:true,seconds:30}})).view,code=v.code;
 let w=(await call(b,'join',{code,name:'Arkadaş'})).view;
 await call(a,'start',{code,version:w.version},false);
 w=(await call(b,'ready',{code,version:w.version,ready:true})).view;
 v=(await call(a,'start',{code,version:w.version})).view;
 w=(await call(b,'join',{code})).view;
 assert.equal(v.version,w.version);assert.equal(w.game.turn,3);assert.ok(w.game.players[3].hand.every(t=>t===null));
 const root='okeyRooms/'+code;
 const own=await read(a,root+'/views/'+a.localId);
 assert.ok(own.ok,await own.clone().text());const live=JSON.parse(await own.json());assert.deepEqual(live.game.players[0].hand,v.game.players[0].hand);
 assert.equal((await read(b,root+'/views/'+a.localId)).ok,false);
 assert.equal((await read(a,root+'/state')).ok,false);
 assert.equal((await read(c,root+'/views/'+b.localId)).ok,false);
 assert.equal((await read(a,root+'/views/'+a.localId,'PUT','forged')).ok,false);
 assert.equal((await read(a,root)).ok,false);
 const tile=v.game.players[0].hand.find(t=>t%52!==v.game.ok);
 const discard=await call(a,'discard',{code,version:v.version,tile,confirm:true});
 assert.equal(discard.view.game.turn,1);
 const fresh=(await call(b,'join',{code})).view;
 assert.equal(fresh.game.turn,0);
 const draws=await Promise.allSettled([call(b,'draw',{code,version:fresh.version}),call(b,'draw',{code,version:fresh.version})]);
 assert.equal(draws.filter(x=>x.status==='fulfilled').length,1);
 const current=(await call(b,'join',{code})).view;
 assert.equal(current.game.players[0].hand.length,22);
 const again=(await call(b,'join',{code})).view;assert.equal(again.version,current.version);assert.deepEqual(again.game.players[0].hand,current.game.players[0].hand);
 console.log('PASS Firebase emulators: anonymous accounts, '+(direct?'direct server handler':'callable HTTP')+', RTDB transactions and access rules, atomic concurrent draws and reconnect.');
})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1);});
