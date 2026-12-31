'use strict';
const test=require('node:test'), assert=require('node:assert/strict'), E=require('./engine'), R=require('./room');
let n=0;
const ts=1700000000000;
const random=R.rng(Buffer.alloc(32,7));
function send(r,uid,op,extra={},now=ts){
 return R.change(r,uid,{op,version:r.version,id:'request-'+(++n),...extra},now,random);
}
function setup(count=4,cfg={}){
 const r=R.create('a',{name:'Furkan',cfg},'123456',ts);
 for(const uid of ['b','c','d'].slice(0,count-1)){send(r,uid,'join',{name:uid});send(r,uid,'ready',{ready:true});}
 send(r,'a','start');return r;
}
test('Room membership, capacity, readiness, host only, reconnect',()=>{
 const r=R.create('a',{name:'Furkan'},'123456',ts);
 assert.throws(()=>send(r,'a','start'));assert.throws(()=>send(r,'x','ready',{ready:true}));
 send(r,'b','join',{name:'B'});assert.throws(()=>send(r,'a','start'));send(r,'b','ready',{ready:true});
 assert.throws(()=>send(r,'b','start'));send(r,'a','start');
 assert.equal(send(r,'b','join'),false);assert.throws(()=>send(r,'c','join'));
 assert.equal(r.game.players.length,4);assert.match(r.game.players[2].name,/Bot/);
});
test('Four views rotate correctly and never contain another hand, stock or private draw',()=>{
 const r=setup(),s=r.game;
 for(let i=0;i<4;i++){
  const p=R.project(r,r.players[i].uid,ts).game;
  assert.deepEqual(p.players[0].hand,s.players[i].hand);
  assert.equal(p.turn,(s.turn-i+4)%4);
  for(let k=1;k<4;k++){assert.equal(p.players[k].hand.length,s.players[(i+k)%4].hand.length);assert.ok(p.players[k].hand.every(x=>x===null));}
  assert.ok(p.deck.every(x=>x===null));
 }
 let id=s.players[0].hand.find(t=>!E.wild(t,s.ok));
 send(r,'a','discard',{tile:id,confirm:true});send(r,'b','draw');
 assert.ok(R.project(r,'b',ts).game.fresh!=null);assert.equal(R.project(r,'a',ts).game.fresh,null);
 assert.throws(()=>R.project(r,'outsider',ts));
 const rec=R.record(r,ts);assert.equal(Object.keys(rec.views).length,4);assert.ok(JSON.parse(rec.state).game.deck.every(Number.isInteger));
});
test('Wrong turn, expired version, duplicate action and foreign tile rejected',()=>{
 const r=setup(),s=r.game,ver=r.version;
 assert.throws(()=>send(r,'b','draw'),/Sıra/);
 const id=s.players[0].hand.find(t=>!E.wild(t,s.ok));
 assert.throws(()=>send(r,'a','discard',{tile:s.players[1].hand[0],confirm:true}));
 const req={op:'discard',tile:id,confirm:true,id:'same-id-111',version:ver};
 assert.equal(R.change(r,'a',req,ts,random),true);
 assert.equal(R.change(r,'a',req,ts,random),false);
 assert.throws(()=>send(r,'b','draw',{version:ver}),/güncellendi/);
 assert.equal(s.turn,1);send(r,'b','draw');
});
test('Timeout uses authoritative deadline, bot fills seats, each round preserves 106 tiles',()=>{
 for(let j=0;j<60;j++){
  const r=setup(2,{fold:j%2===0,teams:j%3===0,seconds:30,hands:3});
  for(let k=0;k<160&&r.game.phase!=='over';k++){
   const t=r.deadline;
   assert.equal(send(r,'b','sync',{},t-1),false);
   assert.equal(send(r,'b','sync',{},t),true);
   const s=r.game,all=[s.indicator,...s.deck,...E.idsOf(s.board),...s.players.flatMap(p=>[...p.hand,...p.discards])];
   assert.deepEqual(all.sort((a,b)=>a-b),E.range(106));
  }
  assert.equal(r.game.phase,'over');
  const a=R.project(r,'a',ts).game.ended,b=R.project(r,'b',ts).game.ended;
  assert.equal(a.scores[1],b.scores[0]);
  assert.throws(()=>send(r,'b','next'));
  send(r,'a','next');assert.equal(r.game.round,2);
 }
});
test('Fold, series opening, attachment and scoring are server operations',()=>{
 const r=setup(4,{fold:true});const s=r.game;s.ok=51;s.players[0].hand=[9,10,11,22,23,24,35,36,37,3,16,29,42,13,14,15,27,28,12,5,6,0];
 const selected=s.players[0].hand.slice(0,13);
 assert.throws(()=>send(r,'a','open',{kind:'series',ids:[...selected,s.players[1].hand[0]]}));
 send(r,'a','open',{kind:'series',ids:selected});assert.equal(s.limits.series,116);
 const view=R.project(r,'b',ts).game;
 assert.equal(view.limits.series,116);assert.equal(view.board[0].owner,3);
 const hand=s.players[0].hand.slice();
 send(r,'a','process',{ids:[]});assert.ok(s.players[0].hand.length<hand.length);
});
test('Leave transfers host and removes prior read projection',()=>{
 const r=R.create('a',{name:'F'},'123456',ts);send(r,'b','join');send(r,'a','leave');
 assert.equal(r.host,'b');assert.deepEqual(Object.keys(R.record(r,ts).views),['b']);
});
