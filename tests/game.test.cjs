const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../app/src/main/assets/engine.js');
const ordered = a => a.slice().sort((a,b)=>a-b);
let seed=5354;
function random(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;}
function table(hand,settings={}){
 const s=E.deal(settings,null,random);s.ok=51;s.players[0].hand=hand;return s;
}
function valid(s){
 const all=[s.indicator,...s.deck,...E.idsOf(s.board)];
 for(const p of s.players)all.push(...p.hand,...p.discards);
 assert.deepEqual(ordered(all),E.range(106));
 for(const g of s.board){
   const f=g.faces;
   assert.equal(f.length,g.ids.length);
   g.ids.forEach((id,i)=>assert.ok(E.wild(id,s.ok)||E.face(id,s.ok)===f[i]));
   assert.equal(g.points,f.reduce((a,b)=>a+E.rank(b),0));
   if(g.type==='run')assert.ok(f.length>=3&&f.every((x,i)=>x===f[0]+i&&E.color(x)===E.color(f[0])));
   else if(g.type==='set')assert.ok(new Set(f).size===f.length&&[3,4].includes(f.length)&&f.every(x=>E.rank(x)===E.rank(f[0])));
   else assert.ok(f.length===2&&f[0]===f[1]);
 }
}
test('106 fiziksel taş, doğru dağıtım ve gösterge',()=>{
 const s=E.deal({},null,random);valid(s);
 assert.equal(s.deck.length,20);assert.ok(s.indicator<104);
 assert.deepEqual(s.players.map(p=>p.hand.length),[22,21,21,21]);
 assert.equal(E.next(12),0);assert.equal(E.next(25),13);
 assert.equal(E.face(104,24),24);assert.equal(E.wild(104,24),false);
 assert.ok(E.wild(24,24)&&E.wild(76,24));
});
test('Per, seri, 13 sınırı, sahte okey, zorunlu taş',()=>{
 assert.equal(E.plans([11,12,0],51).count,0);
 assert.equal(E.plans([8,60,21],51).count,0);
 assert.equal(E.plans([8,21,34,47],51).points,36);
 assert.equal(E.plans([8,51,10],51).points,30);
 assert.equal(E.plans([49,50,104],51).points,36);
 assert.equal(E.plans([4,104,6],51).count,0);
 assert.equal(E.plans([2,3,4,5],51,'series',{reserve:true}).points,15);
 assert.equal(E.plans([2,3,4,5],51,'series',{reserve:true,required:2}).points,12);
 assert.equal(E.plans([1,2,3,16,29],51).points,12);
 assert.equal(E.plans([1,2,3,55,16,29],51).points,21);
 assert.equal(E.plans([51,103],51,'pair').count,2);
 assert.equal(E.plans([7,20],51,'pair').count,0);
});
test('Katlamalı 115 → 116, çift sınırı bağımsız',()=>{
 const hand=[9,10,11,22,23,24,35,36,37,3,4,5,6,0,2]; // 33*3 + 22
 const s=table(hand,{fold:true});
 const a=[9,10,11,22,23,24,35,36,37,3,4,5,6];
 assert.equal(E.open(s,'series',a),'');assert.equal(s.limits.series,122);assert.equal(s.limits.pair,5);
 const exact=[9,10,11,22,23,24,35,36,37,3,16,29,42]; // 99 + 16
 for(const fold of [false,true]){
   const x=table([...exact,48,50],{fold});assert.equal(E.open(x,'series',exact),'');
   assert.equal(x.limits.series,fold?116:101);
 }
});
test('Çift sınırı 5 → 6, kapalı masa ve ek per kuralı',()=>{
 const ids=[0,52,3,55,6,58,8,60,10,62,13,14,15,16];
 const s=table(ids,{fold:true});
 assert.equal(E.open(s,'pair'),'');assert.equal(s.limits.pair,6);assert.equal(s.limits.series,101);
 assert.ok(E.open(s,'series'));assert.ok(E.open(table(ids,{pairs:false}),'pair'));
 const x=table(ids);x.limits.pair=6;assert.ok(E.open(x,'pair'));
});
test('Soldan taş alma, geri verme ve zorunlu kullanım',()=>{
 const s=table([0,1,2,5]);s.phase='draw';s.players[3].discards=[27];
 assert.equal(E.draw(s,true),'');assert.equal(s.taken,27);assert.ok(E.discard(s,2));
 assert.ok(E.open(s,'series',[0,1,2]));assert.equal(E.putBack(s),'');assert.equal(E.top(s),27);
 assert.equal(E.draw(s),'');assert.equal(E.discard(s,2),'');assert.equal(s.turn,1);
});
test('Taş işleme, okeyi geri alma, işlek taş cezası',()=>{
 const s=table([8,10,51,9,11,12,1]);s.players[0].open='series';
 assert.equal(E.open(s,'series',[8,10,51]),'');
 assert.equal(E.attach(s,9,0),'');assert.ok(s.players[0].hand.includes(51));
 assert.equal(E.attach(s,11,0),'');assert.equal(E.discard(s,12),'');assert.equal(s.players[0].penalty,101);
});
test('Elden okeyli bitiş, eşli ve gösterge',()=>{
 const s=table([5,6,7,51],{teams:true,indicator:true});
 s.indicator=57;assert.equal(E.show(s),'');assert.ok(E.show(s));
 assert.equal(E.open(s,'series',[5,6,7]),'');assert.equal(E.discard(s,51),'');
 assert.deepEqual(s.ended.scores,[-505,808,0,808]);assert.equal(s.ended.factor,4);
 const x=E.deal(s.cfg,s,random);assert.equal(x.turn,1);assert.equal(x.round,2);assert.deepEqual(E.totals(x),[-505,1616]);
});
test('Süre dolması soldan alınan geçersiz taşı geri verir',()=>{
 const s=table([2,4,6,8]);s.phase='draw';s.players[3].discards=[12];
 E.draw(s,true);assert.equal(E.timeout(s),'');assert.equal(s.turn,1);assert.deepEqual(s.players[3].discards,[12]);
});
test('32 yuvada sıralama ve botların sınırlı bilgiyle oynaması',()=>{
 for(let i=0;i<75;i++){
   const s=E.deal({},null,random);
   assert.ok(E.view(s).opponents.every(p=>!('hand' in p)));assert.ok(!('deck' in E.view(s)));
   for(const cols of [8,16])for(const k of ['pair','series','color']){
     const r=E.layout(E.active(s).hand,s.ok,k,cols);assert.equal(r.length,32);
     assert.deepEqual(ordered(r.filter(x=>x!=null)),ordered(E.active(s).hand));
   }
 }
});
test('300 el boyunca taş kaybı ve geçersiz per kontrolü',()=>{
 for(let j=0;j<300;j++){
  const s=E.deal({level:j%3,fold:!!(j%2),pairs:!!(j%4),teams:j%5===0,indicator:j%7===0},null,random);
  for(let k=0;k<150&&s.phase!=='over';k++){
    E.botDraw(s,random);valid(s);assert.equal(E.botPlay(s,random),'');valid(s);
  }
  assert.equal(s.phase,'over');assert.equal(s.history.length,1);
 }
});
