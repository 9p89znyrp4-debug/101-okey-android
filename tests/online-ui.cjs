const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path');
const R=require('../functions/room');
const rooms=new Map(),watchers=new Map();
const random=R.rng(Buffer.alloc(32,2));
let code='123456',now=Date.now();
async function call(page,uid,token,input){
 let response={},error='';
 try{
 const d=JSON.parse(input);let r=rooms.get(d.code);
 if(d.op==='create'){r=R.create(uid,d,code,now);rooms.set(code,r);}
 else{if(!r)throw Error('Oda bulunamadı');R.change(r,uid,d,Date.now(),random);}
 response=d.op==='leave'?{left:true}:{view:R.project(r,uid,Date.now())};
 for(const [p,w] of watchers){if(w.code!==r.code)continue;try{await p.evaluate(([tag,json])=>onlineUpdate(tag,json),[w.tag,JSON.stringify(R.project(r,w.uid,Date.now()))]);}catch{}}
 }catch(e){error=e.message;}
 await page.evaluate(([t,j,e])=>onlineReply(t,j,e),[token,JSON.stringify(response),error]);
}
(async()=>{
const b=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const make=async(uid,viewport)=>{
 const p=await b.newPage({viewport,hasTouch:true,isMobile:true});
 p.on('pageerror',e=>{console.error('PAGE',uid,e);process.exitCode=1;});
 await p.exposeFunction('netReq',(token,input)=>call(p,uid,token,input));
 await p.exposeFunction('netWatch',(code,tag)=>{watchers.set(p,{uid,code,tag});});
 await p.exposeFunction('netUnwatch',()=>watchers.delete(p));
 await p.addInitScript(()=>{window.OkeyOnline={versionName:()=>'1.3.1',request:(...v)=>netReq(...v),watch:(...v)=>netWatch(...v),unwatch:()=>netUnwatch(),share:()=>{}};});
 await p.route('https://appassets.androidplatform.net/**',r=>r.fulfill({path:path.resolve(__dirname,'../app/src/main/assets',path.basename(new URL(r.request().url()).pathname))}));
 await p.goto('https://appassets.androidplatform.net/index.html?build=5');
 await p.evaluate(()=>document.fonts.ready);
 assert.equal(await p.locator('.app-version').textContent(),'Sürüm 1.3.1');
 return p;
};
let a=await make('a',{width:852,height:393}),c=await make('b',{width:393,height:852});
const tap=async(p,k)=>{await p.locator('[data-act="'+k+'"]').first().tap();await p.waitForTimeout(120);};
const capture = async name => {
  if (process.env.CAPTURE) await a.screenshot({path:path.resolve(__dirname,'../docs/'+name+'.png'),animations:'disabled'});
};
await capture('home');
await tap(a,'rooms');await tap(a,'netCreate');await a.waitForSelector('.room-title');
await tap(c,'rooms');await c.locator('#room-code').fill(code);await tap(c,'netJoin');await c.waitForSelector('.room-title');
await tap(c,'netReady');await a.waitForFunction(()=>online.view.players.every(p=>p.ready));

await tap(a,'netStart');await c.waitForSelector('.rack');await a.waitForSelector('.rack');
const get=(p)=>p.evaluate(()=>({game,rack,view:online.view}));
let sa=await get(a),sb=await get(c);assert.equal(sa.game.turn,0);assert.equal(sb.game.turn,3);
assert.ok(sb.game.players[3].hand.every(x=>x===null));assert.ok(sa.game.deck.every(x=>x===null));
await tap(a,'series');await capture('table');
const slot=await a.evaluate(()=>rack.findIndex(t=>t!=null&&!E.wild(t,game.ok)));
await a.locator('[data-slot="'+slot+'"]').tap();await tap(a,'discard');
await c.waitForFunction(()=>game.turn===0&&game.phase==='draw');
await tap(c,'draw');await c.waitForFunction(()=>game.phase==='play'&&!online.busy);
assert.equal((await get(c)).game.players[0].hand.length,22);

const last=(await get(c)).game.players[0].hand.slice();
await tap(c,'pause');await tap(c,'home');await tap(c,'rooms');await tap(c,'netJoin');
await c.waitForSelector('.rack');
assert.deepEqual((await get(c)).game.players[0].hand,last);
await c.evaluate(()=>closeOnline());
await tap(c,'new');await c.waitForSelector('.rack');
assert.equal(await c.evaluate(()=>online),null);
assert.equal(await c.evaluate(()=>rack.filter(x=>x!=null).length),22);
await tap(c,'series');
console.log('PASS two independent clients, room readiness, live turns, private data, reconnect and offline regression');
await b.close();
})().catch(e=>{console.error(e);process.exit(1)});
