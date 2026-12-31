'use strict';
const pending=new Map();
let netSerial=0, entering=false, onlineTimer=null;
function requestId(){return Date.now().toString(36)+'-'+(++netSerial).toString(36)+'-'+Math.random().toString(36).slice(2,10);}
function rpc(data){
  return new Promise((resolve,reject)=>{
    if(typeof OkeyOnline==='undefined')return reject(new Error('Arkadaş odaları Android uygulamasında çalışır.'));
    const token=requestId();
    const timer=setTimeout(()=>{pending.delete(token);reject(new Error('Bağlantı zaman aşımı. Masa durumunu kontrol et.'));},35000);
    pending.set(token,{resolve,reject,timer});
    try{OkeyOnline.request(token,JSON.stringify(data));}
    catch(e){clearTimeout(timer);pending.delete(token);reject(e);}
  });
}
window.onlineReply=(token,payload,error)=>{
  const p=pending.get(token);if(!p)return;
  clearTimeout(p.timer);pending.delete(token);
  if(error)p.reject(new Error(error));else try{p.resolve(JSON.parse(payload));}catch(e){p.reject(e);}
};
window.onlineUpdate=(tag,payload)=>{
  if(!online||online.tag!==tag)return;
  try{acceptView(JSON.parse(payload));}catch(e){notify('Masa verisi okunamadı.');}
};
window.onlineStatus=(tag,msg)=>{
  if(!online||online.tag!==tag)return;
  online.status=msg;
  if(game&&!drag)render();else if(!game)roomPanel();
};
function onlineEntry(){
  if(entering)return notify('Bağlanılıyor…');
  const last=read('onlineCode','');
  showSheet('onlineEntry','Arkadaş odaları',`<div class="stack">
    <p>2–4 gerçek oyuncu aynı masada. Boş koltuklar botlarla tamamlanır.</p>
    <div class="online-settings"><span>Seçili masa</span><strong>${cfg.fold?'Katlamalı':'Katlamasız'} · ${cfg.hands} el · ${cfg.teams?'Eşli':'Tekli'}</strong><small>${cfg.seconds?cfg.seconds+' sn':'Süresiz'}</small></div>
    ${btn('netCreate','Yeni oda oluştur','plus','gold')}
    <label>Altı haneli oda kodu<input id="room-code" inputmode="numeric" maxlength="6" placeholder="123456" value="${esc(last)}"></label>
    ${btn('netJoin',last?'Odaya katıl / devam et':'Odaya katıl','arrow','bright')}
    <small id="online-error">Odayı oluşturmadan önce ana menüden masa ayarlarını değiştirebilirsin.</small>
  </div>`);
}
async function enterRoom(create){
  if(entering)return;
  const code=($('#room-code')?.value||'').trim();
  if(!create&&!/^\d{6}$/.test(code))return notify('6 haneli oda kodu yaz.');
  entering=true;
  const el=$('#online-error');if(el)el.textContent='Bağlantı kuruluyor…';
  try{
    const res=await rpc({op:create?'create':'join',name:cfg.name,cfg,code});
    if(modal!=='onlineEntry')return;
    online={view:null,tag:requestId(),busy:false,status:'',offset:0,lastSync:0,clock:false};
    online.offset=res.view.serverNow-Date.now();
    write('onlineCode',res.view.code);
    acceptView(res.view,true);
    OkeyOnline.watch(res.view.code,online.tag);
    onlineTimer=setInterval(onlineClock,500);
  }catch(e){notify(e.message);if($('#online-error'))$('#online-error').textContent=e.message;}
  finally{entering=false;}
}
function roomPanel(){
  if(!online||!online.view||game)return;
  const v=online.view;
  const members=v.players.map((p,i)=>`<div class="between online-seat">${avatar(i)}<strong class="fill">${esc(p.name)}${p.you?' (Sen)':''}</strong><span class="small">${p.host?'👑 Oda sahibi':p.ready?'✓ Hazır':'Bekliyor'}</span></div>`).join('');
  const empty=E.range(4-v.players.length).map(()=>'<div class="online-seat open-seat">Boş koltuk · Bot</div>').join('');
  showSheet('room','Arkadaş masası',`
    <div class="room-title"><div><small>ODA KODU</small><h2>${v.code}</h2></div>${btn('netShare','Davet et','arrow','bright')}</div>
    <div class="online-settings"><strong>${v.cfg.fold?'Katlamalı':'Katlamasız'} · ${v.cfg.hands} el · ${v.cfg.teams?'Eşli':'Tekli'}</strong><small>${v.cfg.seconds?v.cfg.seconds+' sn':'Süresiz'} · ${levels[v.cfg.level]} bot</small></div>
    <div class="room-players">${members}${empty}</div>
    <p class="hint">${online.status?esc(online.status):online.busy?'İşlem bekleniyor…':v.host?'En az iki oyuncu hazır olduğunda başlayabilirsin.':'Hazır ol ve oda sahibinin başlatmasını bekle.'}</p>
    <div class="buttons">${btn('netLeave','Odadan ayrıl','','',online.busy)}${v.host?btn('netStart','Oyunu başlat','play','gold',online.busy||v.players.length<2||!v.players.every(p=>p.ready)):btn('netReady',v.ready?'Hazırı kaldır':'Hazırım','check','gold',online.busy)}</div>`,true);
}
function acceptView(v,initial=false){
  if(!online||!v||!Array.isArray(v.players)||!Number.isInteger(v.version))return;
  if(online.view&&v.version<=online.view.version&&!initial)return;
  const previous=online.view, was=game;
  if(previous&&v.code!==previous.code)return;
  online.view=v;online.status='';
  if(!v.game){roomPanel();return;}
  cancelDrag();
  const reset=!was||was.round!==v.game.round||(was.phase==='over'&&v.game.phase!=='over');
  game=v.game;
  seconds=remaining(v);
  if(reset){
    const stored=read('onlineRack',null);
    rack=!was&&stored?.code===v.code&&stored.round===game.round&&Array.isArray(stored.rack)&&stored.rack.length===32?stored.rack.slice():E.layout(my().hand,game.ok,'color',cols());
    // Only restore exact own physical ids; unique occupied slots.
    const seen=new Set();rack=rack.map(t=>my().hand.includes(t)&&!seen.has(t)?(seen.add(t),t):null);sync();picked=[];undo=[];
    modal='';overlay.hidden=true;overlay.innerHTML='';
  }else{sync();undo=[];}
  if(modal==='ask'){modal='';overlay.hidden=true;confirmation=null;}
  render(reset?'deal':'');
  if(game.phase==='over'){if(!was||was.phase!=='over'||modal==='end')scoreboard(true);}
  else if(modal==='score')scoreboard();
  else if(modal==='board')board();
  saveOnlineRack();
}
function saveOnlineRack(){
  if(online?.view&&game)write('onlineRack',{code:online.view.code,round:game.round,rack});
}
function remaining(v){return v?.deadline?Math.max(0,Math.ceil((v.deadline-Date.now()-(online?.offset||0))/1000)):0;}
function onlineClock(){
  const n=online;if(!n?.view?.game)return;
  seconds=remaining(n.view);
  if($('#timer'))$('#timer').textContent=seconds+' sn';
  if(n.view.deadline&&seconds===0&&!n.busy&&Date.now()-n.lastSync>2500){
    n.lastSync=Date.now();netMove('sync',{},true);
  }
}
async function netMove(op,extra={},silent=false){
  const n=online;if(!n?.view||n.busy)return;
  n.busy=true;
  if(!silent){if(game){render();if(modal==='end')scoreboard(true);}else roomPanel();}
  try{
    const r=await rpc({op,code:n.view.code,version:n.view.version,id:requestId(),...extra});
    if(online!==n)return;
    if(r.left){closeOnline();write('onlineCode','');return;}
    if(r.view){n.offset=r.view.serverNow-Date.now();acceptView(r.view);if(!silent)picked=[];}
  }catch(e){if(online===n&&!silent){if(!game)n.status=e.message;notify(e.message);}}
  finally{
    if(online===n){n.busy=false;if(game){render();if(modal==='end')scoreboard(true);}else roomPanel();}
  }
}
function closeOnline(){
  saveOnlineRack();if(online)write('onlineCode',online.view.code);
  clearInterval(onlineTimer);onlineTimer=null;
  try{OkeyOnline.unwatch();}catch(e){}
  online=null;game=null;picked=[];undo=[];modal='';overlay.hidden=true;overlay.innerHTML='';lobby();
}
function handleOnlineAction(code){
  const [act,arg]=code.split(':');
  if(act==='netCreate'||act==='netJoin'){enterRoom(act==='netCreate');return true;}
  if(!online)return false;
  switch(act){
    case 'netShare':OkeyOnline.share(online.view.code);return true;
    case 'netReady':netMove('ready',{ready:!online.view.ready});return true;
    case 'netStart':netMove('start');return true;
    case 'netLeave':netMove('leave');return true;
    case 'close':if(modal==='room'){closeOnline();return true;}return false;
    case 'draw':case 'side':case 'give':case 'show':if(mine())netMove(act);return true;
    case 'next':case 'again':if(online.view.host)netMove(act);return true;
    case 'process':if(play()&&my().open)netMove('process',{ids:picked.slice()});return true;
    case 'per':if(play()&&my().open&&picked.length===1){if(modal)dismiss();netMove('attach',{tile:picked[0],index:+arg});return true;}return false;
    // Local rack operations and visual settings use the original UI.
    default:return false;
  }
}
