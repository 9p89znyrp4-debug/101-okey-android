'use strict';
const crypto=require('node:crypto'), E=require('./engine');
const fail=(message,code='failed-precondition')=>{const err=new Error(message);err.code=code;throw err;};
const cleanName=v=>String(v??'').trim().slice(0,12)||'Oyuncu';
const choose=(x,opts,f)=>opts.includes(x)?x:f;
function config(c={}){
 return { ...E.defaults, name:'Oyuncu', level:choose(c.level,[0,1,2],1),
 fold:c.fold===true, teams:c.teams===true, hands:choose(c.hands,[1,3,5,7,11,21],3),
 seconds:choose(c.seconds,[0,15,30,60],60), pairs:c.pairs!==false,
 penalty:c.penalty!==false,indicator:c.indicator===true };
}
function create(uid,data,code,now){
 return {code,host:uid,version:1,created:now,updated:now,players:[{uid,name:cleanName(data.name),ready:true}],
 cfg:config(data.cfg), game:null, deadline:0, last:{}};
}
function rotateIndex(i,seat){return i==null?null:(i-seat+4)%4;}
function rotate(a,seat){return a.slice(seat).concat(a.slice(0,seat));}
function outcome(o,seat){return o?{...o,winner:rotateIndex(o.winner,seat),scores:rotate(o.scores,seat),penalties:rotate(o.penalties,seat)}:null;}
function project(r,uid,now){
 const seat=r.players.findIndex(p=>p.uid===uid);
 if(seat<0)fail('Bu odanın üyesi değilsin.','permission-denied');
 const info={code:r.code,version:r.version,host:r.host===uid,ready:r.players[seat].ready,
  cfg:r.cfg,players:r.players.map(p=>({name:p.name,ready:p.ready,you:p.uid===uid,host:p.uid===r.host})),
  deadline:r.deadline,serverNow:now,game:null};
 const s=r.game;
 if(!s)return info;
 // Project only public facts and the requesting player's actual tiles.
 // JSON arrays of nulls carry counts, never tile identities.
 const players=rotate(s.players,seat).map((p,i)=>({
   name:p.name,hand:i===0?p.hand.slice():Array(p.hand.length).fill(null),open:p.open,discards:p.discards.slice(),
   penalty:p.penalty,total:p.total,shown:p.shown,first:i===0?p.first:false,openingPoints:i===0?p.openingPoints||0:0}));
 const own=s.turn===seat;
 info.game={cfg:s.cfg,round:s.round,deck:Array(s.deck.length).fill(null),indicator:s.indicator,ok:s.ok,
  players,turn:rotateIndex(s.turn,seat),phase:s.phase,limits:s.limits,
  board:s.board.map(g=>({...g,owner:rotateIndex(g.owner,seat)})),
  history:s.history.map(h=>outcome(h,seat)),log:s.log.slice(),ended:outcome(s.ended,seat),
  taken:own?s.taken:null,fresh:own?s.fresh:null,wasOpen:own?s.wasOpen:false,changes:own?s.changes:0};
 return info;
}
// Each transaction gets a deterministic random stream derived from fresh server-only entropy,
// so RTDB retries do not depend on client randomness.
function rng(seed){
 let i=0;return ()=>crypto.createHash('sha256').update(seed).update(String(i++)).digest().readUInt32BE(0)/2**32;
}
function advance(r,now,random){
 const s=r.game;
 for(let i=0;i<4&&s.phase!=='over'&&s.turn>=r.players.length;i++){
  E.botDraw(s,random);const error=E.botPlay(s,random);
  if(error)fail('Bot hamlesi tamamlanamadı.');
 }
 r.deadline=s.phase==='over'||!s.cfg.seconds?0:now+s.cfg.seconds*1000;
}
function newHand(r,now,random,previous=null){
 r.game=E.deal(r.cfg,previous,random);
 r.game.players.forEach((p,i)=>p.name=r.players[i]?.name||['Deniz','Derya','Kemal','Ece'][i]+' (Bot)');
 advance(r,now,random);
}
function isTile(x){return Number.isInteger(x)&&x>=0&&x<106;}
function tiles(s,ids){
 if(!Array.isArray(ids)||ids.length>22||new Set(ids).size!==ids.length||!ids.every(id=>isTile(id)&&E.active(s).hand.includes(id)))fail('Geçersiz taş seçimi.','invalid-argument');
 return ids;
}
function change(r,uid,d,now,random){
 const oldVersion=r.version, op=d.op;
 let i=r.players.findIndex(p=>p.uid===uid);
 if(op==='join'){
  if(i>=0)return false;
  if(r.game)fail('Oyun başladı. Yalnızca önceki üyeler dönebilir.');
  if(r.players.length>=4)fail('Oda dolu.');
  r.players.push({uid,name:cleanName(d.name),ready:false});i=r.players.length-1;
 }else {
  if(i<0)fail('Bu oda sana ait değil.','permission-denied');
  if(op==='sync'){
   // An online client can request a timeout. The server decides if the actual deadline passed.
   if(!r.game||!r.deadline||now<r.deadline||r.game.phase==='over')return false;
   const err=E.timeout(r.game);if(err)fail(err);advance(r,now,random);
  }else {
   if(typeof d.id!=='string'||!/^[a-z0-9-]{8,80}$/i.test(d.id))fail('Geçersiz hamle kimliği.','invalid-argument');
   if(r.last[uid]===d.id)return false;
   if(d.version!==oldVersion)fail('Masa güncellendi. Hamleni tekrar seç.','aborted');
   if(op==='ready'){
    if(r.game)fail('Oyun başladı.');if(uid===r.host)fail('Oda sahibi zaten hazır.');
    if(typeof d.ready!=='boolean')fail('Geçersiz hazır durumu.');r.players[i].ready=d.ready;
   }else if(op==='leave'){
    if(r.game)fail('Oyuna tekrar katılmak için kodunu sakla.');
    r.players.splice(i,1);delete r.last[uid];
    if(r.host===uid&&r.players.length){r.host=r.players[0].uid;r.players[0].ready=true;}
   }else if(op==='start'){
    if(uid!==r.host||r.game||r.players.length<2||!r.players.every(p=>p.ready))fail('Oda sahibi ve en az iki hazır oyuncu gerekiyor.');
    newHand(r,now,random);
   }else if(op==='next'||op==='again'){
    if(uid!==r.host||!r.game||r.game.phase!=='over')fail('Sonraki eli oda sahibi başlatır.');
    const done=r.game.round>=r.cfg.hands;
    if((op==='again')!==done)fail('Geçersiz el seçimi.');
    newHand(r,now,random,done?null:r.game);
   }else{
    const s=r.game;
    if(!s||s.phase==='over'||s.turn!==i)fail('Sıra sende değil.');
    if(r.deadline&&now>=r.deadline)fail('Süre doldu. Masa güncelleniyor.','aborted');
    let err;
    switch(op){
      case 'draw':err=E.draw(s,false);break;
      case 'side':err=E.draw(s,true);break;
      case 'give':err=E.putBack(s);break;
      case 'show':err=E.show(s);break;
      case 'open':if(!['series','pair'].includes(d.kind))fail('Geçersiz per türü.');err=E.open(s,d.kind,tiles(s,d.ids));break;
      case 'badOpen':{
        const ids=tiles(s,d.ids);
        if(!['series','pair'].includes(d.kind)||!s.cfg.penalty||s.phase!=='play'||E.active(s).open||ids.length<2||E.locked(s)||!E.offer(s,d.kind,ids).error)fail('Geçersiz ceza isteği.');
        E.active(s).penalty+=101;s.log.unshift(E.active(s).name+' hatalı açtı (+101).');s.log=s.log.slice(0,40);err='';break;
      }
      case 'attach':
        if(!isTile(d.tile)||!Number.isInteger(d.index)||d.index<0||d.index>=s.board.length)fail('Geçersiz per veya taş.');
        err=E.attach(s,d.tile,d.index);break;
      case 'process':{const ids=tiles(s,d.ids);err=E.process(s,ids,ids.length>0);break;}
      case 'discard':
        if(!isTile(d.tile))fail('Geçersiz taş.');
        if(E.risk(s,d.tile)&&d.confirm!==true)fail('Cezalı taş için onay gerekli.');
        err=E.discard(s,d.tile);break;
      default:fail('Bilinmeyen işlem.','invalid-argument');
    }
    if(err)fail(err);
    if(s.turn!==i||s.phase==='over')advance(r,now,random);
   }
   if(op!=='leave')r.last[uid]=d.id;
  }
 }
 r.updated=now;r.version++;return true;
}
function record(r,now){
 const views={};
 for(const p of r.players)views[p.uid]=JSON.stringify(project(r,p.uid,now));
 return {state:JSON.stringify(r),views};
}
module.exports={create,change,project,record,rng,config};
