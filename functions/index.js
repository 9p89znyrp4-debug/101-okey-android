'use strict';
const {onCall,HttpsError}=require('firebase-functions/v2/https');
const {initializeApp}=require('firebase-admin/app');
const {getDatabase}=require('firebase-admin/database');
const crypto=require('node:crypto'), R=require('./room');
initializeApp();
const db=getDatabase();
exports.okeyRoom=onCall({region:'europe-west1',timeoutSeconds:30,maxInstances:10},async req=>{
 if(!req.auth)throw new HttpsError('unauthenticated','Önce anonim giriş yap.');
 const uid=req.auth.uid,d=req.data;
 if(!d||typeof d!=='object'||Array.isArray(d)||JSON.stringify(d).length>6000)
  throw new HttpsError('invalid-argument','Geçersiz istek.');
 const now=Date.now(), seed=crypto.randomBytes(32);
 try{
  if(d.op==='create'){
   for(let attempt=0;attempt<8;attempt++){
    const code=String(crypto.randomInt(100000,1000000));
    const ref=db.ref('okeyRooms/'+code);
    const txn=await ref.transaction(value=>value?undefined:R.record(R.create(uid,d,code,now),now));
    if(txn.committed)return {view:R.project(JSON.parse(txn.snapshot.val().state),uid,Date.now())};
   }
   throw new HttpsError('resource-exhausted','Oda kodu üretilemedi. Tekrar dene.');
  }
  if(typeof d.code!=='string'||!/^\d{6}$/.test(d.code))throw new HttpsError('invalid-argument','Oda kodu 6 haneli olmalı.');
  const ref=db.ref('okeyRooms/'+d.code);
  // Load once before transaction (RTDB may otherwise initially call with a missing cached value).
  if(!(await ref.get()).exists())throw new HttpsError('not-found','Oda bulunamadı.');
  let failure;
  const tx=await ref.transaction(value=>{
   failure=null;
   if(!value?.state){failure=new HttpsError('not-found','Oda bulunamadı.');return null;}
   try{
    const r=JSON.parse(value.state);
    const changed=R.change(r,uid,d,now,R.rng(seed));
    if(!changed)return value; // Compare-and-swap unchanged data, so stale caches cannot return stale state.
    if(!r.players.length)return null;
    return R.record(r,now);
   }catch(e){failure=e;return value;}
  },undefined,false);
  if(failure){const codes=['failed-precondition','permission-denied','invalid-argument','aborted','not-found'];throw new HttpsError(codes.includes(failure.code)?failure.code:'internal',codes.includes(failure.code)?failure.message:'Hamle tamamlanamadı.');}
  if(d.op==='leave')return {left:true};
  const v=(tx.committed?tx.snapshot:await ref.get()).val();
  if(!v?.state)throw new HttpsError('not-found','Oda bulunamadı.');
  return {view:R.project(JSON.parse(v.state),uid,Date.now())};
 }catch(e){if(e instanceof HttpsError)throw e;console.error('room failure',e.code||e.name);throw new HttpsError('internal','Sunucuya ulaşılamadı. Firebase ayarlarını kontrol et.');}
});
