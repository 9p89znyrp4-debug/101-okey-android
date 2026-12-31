'use strict';
const E=Okey;
const $=sel=>document.querySelector(sel);
const root=$('#root'),overlay=$('#overlay');
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths={
  trophy:'M8 3h8v6a4 4 0 0 1-8 0zM8 5H4v2q0 4 5 4M16 5h4v2q0 4-5 4M12 13v5m-5 3h10m-7-3h4',
  help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14M12 17h.01',
  tune:'M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12',
  mute:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6',
  play:'M7 4l13 8-13 8z',arrow:'M9 5l7 7-7 7',close:'M6 6l12 12M6 18 18 6',
  pause:'M7 5h3v14H7zM15 5h3v14h-3z',expand:'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
  series:'M3 7h5v12H3zM10 5h5v12h-5zM17 3h5v12h-5z',
  pair:'M3 5h8v14H3zM14 5h7v14h-7zM7 11v2m10.5-2v2',
  color:'M4 5h3v14H4zm7 0h3v14h-3zm7 0h3v14h-3z',undo:'M3 10h12a5 5 0 0 1 0 10h-3M8 5l-5 5 5 5',
  plus:'M12 4v16M4 12h16',out:'M5 12h14m-6-6 6 6-6 6',list:'M4 6h2m4 0h10M4 12h2m4 0h10M4 18h2m4 0h10',
  home:'M3 10l9-8 9 8v11h-7v-7h-4v7H3z',down:'M5 9l7 7 7-7',check:'M4 12l5 5L20 6',
  reset:'M4 10h6M4 4v6a9 9 0 1 1-.2 6',sort:'M8 3v18l-4-4M16 21V3l4 4'
};
function ico(k){return `<svg class="ico" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="${['play','pause'].includes(k)?'currentColor':'none'}" aria-hidden="true"><path d="${paths[k]}"/></svg>`;}
const btn=(key,title,icon='',css='',disabled=false,attr='')=>`<button data-act="${key}" class="${css}" ${disabled?'disabled':''} ${attr}>${icon?ico(icon):''}${title}</button>`;
const ib=(key,label,icon,css='')=>btn(key,'',icon,'icon '+css,false,`aria-label="${label}" title="${label}"`);
const avatar=n=>`<i class="avatar a${n}"></i>`;
const topBar=()=>`<div class="flex">${ib('stats','İstatistikler','trophy')}${ib('help','Nasıl oynanır?','help')}${ib('sound','Ses',cfg.sound?'sound':'mute')}${ib('style','Görünüm','tune')}</div>`;
function read(k,d){try{return JSON.parse(localStorage.getItem('okf1.'+k))||d;}catch(e){return d;}}
let storageError=false;
function write(k,v){try{localStorage.setItem('okf1.'+k,JSON.stringify(v));}catch(e){storageError=true;}}
let cfg={...E.defaults,...read('settings',{})};
let online=null;
let game=null,rack=[],picked=[],undo=[],seconds=0,saved=read('save',null),modal='',confirmation=null;
let botTimer=null,moveTimer=null,toastTimer=null,drag=null,ctx=null,botDelay=640;
const stats=read('stats',{hands:0,wins:0,matches:0,best:0,recent:[]});
const levels=['Kolay','Orta','Zor'];
const appVersion=typeof OkeyOnline!=='undefined'&&typeof OkeyOnline.versionName==='function'?OkeyOnline.versionName():'';
const cols=()=>matchMedia('(orientation:portrait)').matches?8:16;
const my=()=>game.players[0];
const mine=()=>game.turn===0 && game.phase!=='over' && !(online&&online.busy);
const play=()=>mine() && game.phase==='play';

function save(){
  if(!game)return;
  if(online){saveOnlineRack();return;}
  saved={game,rack,seconds,undo};
  write('save',saved);
}
function preferences(){
  document.body.dataset.table=cfg.table;
  document.body.dataset.wood=cfg.wood;
  document.body.classList.toggle('still',!cfg.motion);
  write('settings',cfg);
}
function audio(){
  if(!cfg.sound)return;
  try{
    if(!ctx)ctx=new (window.AudioContext||window.webkitAudioContext)();
    if(ctx.state==='suspended')ctx.resume();
  }catch(e){}
}
function clack(count=1,win=false){
  if(!ctx || !cfg.sound)return;
  for(let j=0;j<count;j++){
    const t=ctx.currentTime+(win?.105:.052)*j,g=ctx.createGain(),o=ctx.createOscillator();
    o.type=win?'sine':'triangle';
    const f=win?[392,494,587,784][j%4]:610+Math.random()*215;
    o.frequency.setValueAtTime(f,t);
    if(!win)o.frequency.exponentialRampToValueAtTime(265,t+.035);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.12,t+.002);
    g.gain.exponentialRampToValueAtTime(.0001,t+(win?.35:.07));o.connect(g);g.connect(ctx.destination);o.start(t);o.stop(t+.4);
    if(!win){
      const noise=ctx.createBuffer(1,Math.floor(ctx.sampleRate*.018),ctx.sampleRate);
      const a=noise.getChannelData(0);
      for(let k=0;k<a.length;k++)a[k]=(Math.random()-.5)*Math.exp(-6*k/a.length);
      const src=ctx.createBufferSource();src.buffer=noise;src.connect(g);src.start(t);
    }
  }
}
function clearNotice(){clearTimeout(toastTimer);$('#toast').classList.remove('up');}
function notify(text){
  const el=$('#toast');el.textContent=text;el.classList.add('up');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('up'),2500);
}
function tile(id,represented=null,ok=game&&game.ok){
  if(id==null)return '';
  const f=represented!=null?represented:E.face(id,ok);
  const joker=E.wild(id,ok),n=E.rank(f);
  const desc=E.describe(id,ok)+(represented!=null && joker?' · '+E.label(f):'');
  return `<span class="tile c${E.color(f)} ${joker?'joker':id>=104?'false':''}" title="${desc}"><b class="${n>=10?'two':''}">${n}</b><i></i></span>`;
}
function field(key,title,options){
  return `<div class="field"><span>${title}</span><div class="seg">${options.map(([val,name])=>btn('set:'+key+':'+String(val),name,'',cfg[key]===val?'on':'',false,'aria-pressed="'+(cfg[key]===val)+'"')).join('')}</div></div>`;
}
function lobby(){
  game=null;stop();preferences();
  const resume=saved && (saved.game.phase!=='over'||saved.game.round<saved.game.cfg.hands);
  root.innerHTML=`<div class="lobby">
    <header class="between">
    ${btn('profile',avatar(cfg.avatar)+'<div><b>'+esc(cfg.name)+'</b><small><i class="online"></i>Çevrimdışı</small></div>','','profile')}
    ${topBar()}</header>
    <div class="welcome">
     <section class="hero"><div class="logotiles" aria-label="101">${[1,0,1].map((n,i)=>'<span class="tile c'+(i===1?2:0)+'"><b>'+n+'</b><i></i></span>').join('')}<span class="shine"></span></div>
       <h1>OKEY <i>Furkan</i></h1><div class="ribbon">101 OKEY</div>
       ${typeof OkeyOnline!=='undefined'?btn('rooms','Arkadaş odaları','arrow','roomlink'):''}
       ${appVersion?'<small class="app-version">Sürüm '+esc(appVersion)+'</small>':''}
     </section>
     <section class="panel">
      <div class="between"><h2>Masa kur</h2>
        <div class="flex"><div class="players">${[1,2,3].map(avatar).join('')}</div><small>3 bot</small></div></div>
      ${field('level','Bot zorluğu',levels.map((x,i)=>[i,x]))}
      ${field('fold','Açma kuralı',[[false,'Katlamasız'],[true,'Katlamalı']])}
      ${btn('options','<strong>Masa ayarları</strong><span class="fill"></span><span>'+cfg.hands+' el · '+(cfg.teams?'Eşli':'Tekli')+'</span>'+ico('arrow'),'tune','advanced')}
      <div class="resumebar">${resume?btn('new','Yeni oyun','plus')+btn('resume','Devam et · '+saved.game.round+'. el','play','gold start'):btn('new','Oyuna başla','play','gold start')}</div>
     </section>
    </div>
   </div>`;
}
function showSheet(key,title,html,wide=false){
  stop();clearNotice();modal=key;overlay.hidden=false;
  overlay.innerHTML=`<section class="sheet ${wide?'wide':''}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header class="between"><h2>${title}</h2>${key==='end'?'':ib('close','Kapat','close')}</header><div class="body">${html}</div></section>`;
}
function dismiss(){
  if(modal==='room'&&online){closeOnline();return;}
  if(modal==='end')return;
  overlay.hidden=true;overlay.innerHTML='';modal='';confirmation=null;
  if(game)tick();
}
function ask(title,text,yes,fn){
  confirmation=fn;
  showSheet('ask',title,`<p>${text}</p><div class="buttons">${btn('close','Vazgeç')}${btn('confirm',yes,'','gold')}</div>`);
}
function options(){
  const toggle=(k,t)=>field(k,t,[[true,'Açık'],[false,'Kapalı']]);
  showSheet('options','Masa ayarları',`<div class="fields">
    ${field('teams','Oyuncular',[[false,'Tekli'],[true,'Eşli']])}
    ${field('hands','El sayısı',[1,3,5,7,11,21].map(x=>[x,x]))}
    ${field('seconds','Hamle süresi',[[0,'Süresiz'],[15,'15 sn'],[30,'30 sn'],[60,'60 sn']])}
    ${toggle('pairs','Çift açma')}
    ${toggle('penalty','Cezalı oyun')}
    ${toggle('indicator','Gösterge bonusu')}
   </div><p class="hint">Eşli masada Kemal takım arkadaşın. Yeni ayarlar sonraki oyunda geçerli.</p><div class="buttons">${btn('close','Tamam','check','gold')}</div>`,true);
}
function style(){
  showSheet('style','Görünüm ve ses',`<div class="stack">
  ${field('table','Masa',[[0,'Zümrüt'],[1,'Lacivert'],[2,'Bordo']])}
  ${field('wood','Istaka',[[0,'Kiraz'],[1,'Ceviz'],[2,'Meşe']])}
  ${field('sound','Taş sesleri',[[true,'Açık'],[false,'Kapalı']])}
  ${field('motion','Animasyonlar',[[true,'Açık'],[false,'Kapalı']])}
  </div><div class="buttons">${btn('close','Tamam','check','gold')}</div>`);
}
function profile(){
  showSheet('profile','Oyuncu profili',`<div class="center portraits">${[0,1,2,3].map(i=>btn('avatar:'+i,avatar(i),'','bare '+(cfg.avatar===i?'chosen':''),false,'aria-label="Portre '+(i+1)+'"')).join('')}</div><label>Oyuncu adı<input id="name" maxlength="12" value="${esc(cfg.name)}"></label><div class="buttons">${btn('saveprofile','Kaydet','check','gold')}</div>`);
}
function help(){
  showSheet('help','Nasıl oynanır?',`<div class="guide">
  <h3>1 · Taş çek ve at</h3><p>İlk oyuncu 22 taşla başlar ve çekmeden bir taş atar. Sonra ortadan çek veya soldakini al. Elin kapalıysa soldan aldığın taşı o tur açılışta kullanmalısın. Uymuyorsa “Geri ver” ile iade et.</p>
  <h3>2 · Istakayı düzenle</h3><p>Taşı boş bir yuvaya sürükle veya dokunup boşluğa dokun. Dolu yuvaya sürüklemek iki taşı değiştirir. Birden çok taşa dokunarak per seç. Ardından boş bir yuvaya dokunup grubu oraya taşıyabilir veya açma düğmesine basabilirsin. Seçimi kaldırmak için aynı taşa tekrar dokun. Tek taşı sağdaki alana sürükleyerek de atabilirsin.</p>
  <h3>3 · Seri veya çift aç</h3>
  <div class="example">${[6,7,8].map(i=>tile(i,null,-1)).join('')}<small>Aynı renk, ardışık</small></div>
  <div class="example">${[9,22,35].map(i=>tile(i,null,-1)).join('')}<small>Aynı sayı, farklı renk</small></div>
  <p>En az 3 taş gerekir. 13’ten sonra 1 gelmez. Seri sınırı 101, çift sınırı 5 özdeş çifttir. Katlamalı masada açılan değer ilgili sınırı bir fazlasına yükseltir. Elden tüm taşları seriyle bitirirken 101 aranmaz.</p>
  <p>Gösterilen puan, boşluklardan bağımsız olarak elindeki en yüksek seri toplamıdır. Çift sayısı ayrı hesaplanır. Seçim yoksa oyun uygun perleri bulur ve atılacak bir taş bırakır. İstersen sadece seçtiğin perleri açabilirsin.</p>
  <h3>4 · İşle ve okey al</h3><p>Göstergeyle aynı renkte bir sonraki sayı okeydir (13 → 1). ★ joker, ◆ sahte okeydir. Sahte taş sadece okeyin yazılı değerini temsil eder. Açık perlerde ★ taşın temsil ettiği değeri gösterir. Birebir karşılığını seçip pere dokunarak okeyi al.</p>
  <p>El açtıktan sonra bir taş seçip uygun pere dokun veya İşle ile uygun taşları ekle. Otomatik işleme elindeki okeyi saklar. Çift açan yeni seri açamaz. Seri açan, masada çift açıldıysa çift ekleyebilir.</p>
  <h3>5 · Skor</h3><p>En düşük ceza kazanır. Biten −101, açmayan 202, açan elindeki toplamı alır. Elde kalan okey 101’dir. Çift açanın kalan taşları iki kat yazılır. Elden, çiftten ve okeyle bitişlerin her biri el puanlarını ikiye katlar. Bitenin eşine 0 yazılır. Deste biterse son oyuncu taşını atar ve kalan eller sayılır.</p>
  <p>Cezalı oyunda işlek taş, okey atma veya onaylanan hatalı açma +101’dir. İlk turda göstergeyi gösterme seçeneği açıksa −101 kazanırsın. Bu ek puanlar katlanmaz. Süre dolunca oyun gerekirse çeker ve otomatik taş atar.</p>
  </div>`,true);
}
function statistics(){
  showSheet('stats','İstatistikler',`<div class="numbers">${[[stats.hands,'Oynanan el'],[stats.wins,'Bittiğin el'],[stats.matches,'Tamamlanan maç'],[stats.best,'En yüksek açılış']].map(([v,k])=>'<div><b>'+v+'</b><small>'+k+'</small></div>').join('')}</div><h3>Son maçlar</h3>${stats.recent.map(m=>`<div class="line"><span>${m.date} · ${m.hands} el</span><em>${m.score} puan · ${m.place}. sıra</em></div>`).join('')||'<p class="hint">İlk maçın tamamlandığında burada görünecek.</p>'}`);
}

function seat(i){
  const p=game.players[i],id=p.discards[p.discards.length-1];
  return btn('score',avatar(i)+`<div><strong>${esc(p.name)}</strong><small>${p.open==='pair'?'Çift':p.open?'Seri':p.hand.length+' taş'} · ${p.total}</small></div>${tile(id)}${game.cfg.teams&&i===2?'<span class="team">Eş</span>':''}`,'','seat '+(game.turn===i?'playing':''));
}
function melds(){
  return `<div class="melds">${game.board.map((g,i)=>{
    const good=play() && my().open && picked.length===1 && E.fit(g,picked[0],game.ok);
    const label=game.players[g.owner].name+' · '+(g.type==='pair'?'Çift':g.points+' puan');
    return btn('per:'+i,g.ids.map((id,j)=>tile(id,g.faces[j])).join(''),'','per '+(good?'good':''),false,'aria-label="'+esc(label)+'" title="'+esc(label)+'"');
  }).join('')}</div>`;
}
function pile(key,label,body,ready,css='',disable=false){
  return btn(key,`<span class="well ${ready?'inplay':''}">${body}</span><small>${label}</small>`,'','pile '+css,disable);
}
function rackHTML(){
  const width=cols();
  return `<div class="rack wood">${E.range(32/width).map(r=>`<div class="row">${rack.slice(r*width,(r+1)*width).map((id,j)=>{
    const i=r*width+j;
    const desc=id==null?'Boş yuva':E.describe(id,game.ok);
    return `<button class="slot ${picked.includes(id)?'picked':''} ${id!=null&&play()&&game.fresh===id?'fresh':''}" style="--i:${i}" data-slot="${i}" aria-label="${desc} · ${i+1}" aria-pressed="${picked.includes(id)}">${tile(id)}</button>`;
  }).join('')}</div>`).join('')}</div>`;
}
function message(){
  if(game.phase==='over')return 'El bitti';
  if(online&&online.busy)return 'Hamle gönderiliyor…';
  if(online&&online.status)return online.status;
  if(!mine())return esc(E.active(game).name)+(game.phase==='play'?' taşı seçiyor…':' çekiyor…');
  if(E.locked(game))return 'Aldığın taşla aç veya geri ver';
  if(picked.length>1){
    const p=E.plans(picked,game.ok),d=E.plans(picked,game.ok,'pair');
    return picked.length+' taş · '+p.points+' puan'+(game.cfg.pairs?' · '+d.groups.length+' çift':'');
  }
  if(game.phase==='draw')return 'Sıra sende · Taş çek';
  if(picked.length===1)return E.describe(picked[0],game.ok)+' seçildi';
  return my().hand.length===1?'Son taşını at':game.fresh==null && !game.changes?'Sıra sende · İlk taşı at':'Sıra sende · Taş at';
}
function render(anim=''){
  const s=game,p=my(),draw=mine()&&game.phase==='draw',d=E.top(s);
  const {series,pair}=s.limits;
  const pts=E.plans(p.hand,s.ok).points,pairs=E.plans(p.hand,s.ok,'pair').groups.length;
  const limit=series+' puan'+(s.cfg.pairs?' &nbsp;·&nbsp; '+pair+' çift':'');
  const at=p.discards[p.discards.length-1];
  const status=p.open?(p.open==='pair'?'Çift açtın':'Seri açtın'):p.hand.length+' taş';
  const old=$('.board .melds'),scroll=old?old.scrollTop:0;
  const canShow=mine() && s.cfg.indicator && p.first && !p.shown && p.hand.includes((s.indicator+52)%104);
  const extra=play()&&s.taken!=null&&!s.changes?btn('give','Geri ver','undo','notice'):canShow?btn('show','Göster','','notice'):picked.length>1?btn('clear','Temizle','','notice'):'';
  root.innerHTML=`<section class="game ${anim}">
   <header class="bar">
    ${ib('pause','Duraklat','pause')}
    <div class="match"><strong>El ${s.round} / ${s.cfg.hands}</strong><small>${s.cfg.fold?'Katlamalı':'Katlamasız'}${online?' · '+online.view.code:''}</small></div>
    <div class="opponents">${[3,2,1].map(seat).join('')}</div>
    <div class="flex">${ib('score','Skor tablosu','trophy')}</div>
   </header>
   <div class="fieldarea">
    <div class="wing">
     ${pile('side','Soldan al',tile(d)||ico('down'),draw&&d!=null,'',!draw||d==null)}
     ${pile('draw','Taş çek','<span class="tile back"></span><span class="count">'+s.deck.length+'</span>',draw,'',!draw)}
    </div>
    <div class="board">
     ${s.board.length?melds():`<div class="empty"><small>AÇMA SINIRI</small><div class="limits">${limit}</div><p>${levels[s.cfg.level]} · ${s.cfg.teams?'Eşli':'Tekli'}</p></div>`}
     ${ib('board','Açık perleri büyüt','expand','expand')}
    </div>
    <div class="wing">
     ${pile('indicator','Gösterge',tile(s.indicator),false,'ind')}
     ${pile('discard','Taş at',tile(at)||ico('out'),play(),'throw',!play())}
    </div>
   </div>
   <div class="readout">
    <div class="self ${mine()?'playing':''}">${avatar(cfg.avatar)}<span>${esc(p.name)}<small>${status} · ${p.total}</small></span></div>
    <div class="info"><span class="turn">${message()} ${mine()&&s.cfg.seconds?'<em id="timer">'+seconds+' sn</em>':''}</span>${extra}</div>
    <button class="total" data-act="points"><span class="${pts>=series?'ready':''}">Seri <b>${pts}</b><small>/ ${series}</small></span>${s.cfg.pairs?`<span class="${pairs>=pair?'ready':''}">Çift <b>${pairs}</b><small>/ ${pair}</small></span>`:''}</button>
   </div>
   ${rackHTML()}
   <footer class="tools">
    ${btn('series','Seri diz','series')}
    ${btn('pair','Çift diz','pair')}
    ${btn('color','Renk','color')}
    ${btn('undo','Geri','undo','',!undo.length)}
    <div class="sep"></div>
    ${btn('openSeries',p.open==='series'?'Per ekle':'Seri aç','','bright '+(pts>=series?'ready':''),!play()||!E.canKind(s,'series',p))}
    ${btn('openPair',p.open?'Çift ekle':'Çift aç','','bright '+(pairs>=pair?'ready':''),!play()||!E.canKind(s,'pair',p))}
    ${btn('process','İşle','plus','bright',!play()||!p.open)}
    ${btn('discard','Taş at','out','gold',!play())}
   </footer>
  </section>`;
  if($('.board .melds'))$('.board .melds').scrollTop=scroll;
  if(anim==='freshdraw'&&$('.slot.fresh'))$('.slot.fresh').classList.add('arrive');
}
function points(){
  const groupList=kind=>{
    const r=E.plans(my().hand,game.ok,kind);
    if(!r.count)return '<p class="hint">Geçerli per yok.</p>';
    return `<div class="melds">${r.groups.map(g=>`<div class="per">${g.ids.map((t,j)=>tile(t,g.faces[j])).join('')}</div>`).join('')}</div>`;
  };
  showSheet('points','Istaka hesabı',`<h3>Seri · ${E.plans(my().hand,game.ok).points} puan</h3>${groupList('series')}${game.cfg.pairs?'<hr><h3>Çift · '+E.plans(my().hand,game.ok,'pair').groups.length+'</h3>'+groupList('pair'):''}<p class="hint">Her hesapta bir taş bir kez kullanılır. Seri ve çift ayrı seçeneklerdir. Açarken atman için bir taş ayrılır.</p>`,true);
}
function board(){
  showSheet('board','Masa · '+game.limits.series+' puan'+(game.cfg.pairs?' / '+game.limits.pair+' çift':''),game.board.length?melds()+'<p class="hint">Taş işlemek için ıstakada bir taş seçip ilgili pere dokun.</p>':'<p>Henüz kimse açmadı.</p>',true);
}
function scoreboard(end=false){
  const s=game,result=s.ended,finished=end && s.round===s.cfg.hands;
  const totals=E.totals(s);
  const teamNames=[s.players[0].name+' ve '+s.players[2].name,s.players[1].name+' ve '+s.players[3].name];
  const winners=totals.map((x,i)=>x===Math.min(...totals)?(s.cfg.teams?teamNames[i]:s.players[i].name):null).filter(Boolean);
  let title=end?(finished?'Maç bitti':'El bitti'):'Skor tablosu';
  let head='';
  if(end){
    const who=result.winner;
    const label=who==null?'Deste bitti':who===0?'Eli bitirdin!':esc(s.players[who].name)+' bitirdi';
    const why=[result.out?'Elden':'',result.pair?'Çiftten':'',result.joker?'Okeyle':''].filter(Boolean).join(' · ');
    head=`<div class="result">${ico('trophy')}<h2>${label}</h2>${why?why+' ×'+result.factor:''}${finished?'<p>Maç birincisi · '+winners.map(esc).join(', ')+'</p>':''}</div>`;
  }
  const rows=s.players.map((p,i)=>`<tr class="${end&&result.winner===i?'winner':''}"><td>${esc(p.name)}</td><td>${p.open==='series'?'Seri':p.open==='pair'?'Çift':'Kapalı'}</td><td>${p.penalty}</td><td>${end?result.scores[i]:'–'}</td><td><b>${p.total}</b></td></tr>`).join('');
  const log=s.history.length?`<details><summary>El geçmişi</summary><table><tr><th>El</th>${s.players.map(p=>'<th>'+esc(p.name)+'</th>').join('')}</tr>${s.history.map((h,i)=>`<tr><td>${i+1}</td>${h.scores.map(n=>'<td>'+n+'</td>').join('')}</tr>`).join('')}</table></details>`:'';
  const handlog=`<details><summary>Son hamleler</summary><div class="log">${s.log.map(esc).join('<br>')||'İlk hamle bekleniyor.'}</div></details>`;
  const actions=end?`<div class="buttons">${btn('home','Ana menü','home')}${(online&&!online.view.host?'<span class="small">Oda sahibinin başlaması bekleniyor.</span>':btn(finished?'again':'next',finished?'Tekrar oyna':'Sonraki el','play','gold',!!(online&&online.busy)))}</div>`:'';
  showSheet(end?'end':'score',title,`${head}<table><tr><th>Oyuncu</th><th>Açılış</th><th>Ek</th><th>El</th><th>Toplam</th></tr>${rows}</table>${s.cfg.teams?'<p class="hint">'+esc(teamNames[0])+' · '+totals[0]+' &nbsp; '+esc(teamNames[1])+' · '+totals[1]+'</p>':''}<p class="hint">En düşük toplam kazanır. Ek puanlar el sonucuna dahildir.</p>${log}${handlog}${actions}`,true);
}
function pauseGame(){
  if(!game||modal||game.phase==='over')return;
  cancelDrag();save();
  showSheet('pause',online?'Çevrimiçi masa':'Oyun durdu',`<div class="stack">
  ${online?'<p class="hint">Çevrimiçi oyunda masa ve süre işlemeye devam eder.</p>':''}
  <p>El ${game.round} / ${game.cfg.hands} · ${levels[game.cfg.level]} · ${game.cfg.fold?'Katlamalı':'Katlamasız'}</p>
  ${btn('close','Devam et','play','gold')}
  <div class="flex">${btn('help','Kurallar','help','fill')}${btn('style','Ayarlar','tune','fill')}</div>
  ${btn('home',online?'Ana menüye dön':storageError?'Ana menüye dön':'Kaydet ve çık','home')}
  </div>`);
}
function backGame(){
  if(online&&!game){closeOnline();return true;}
  if(modal==='end'){home();return true;}
  if(modal){dismiss();return true;}
  if(game){pauseGame();return true;}
  return false;
}
window.pauseGame=pauseGame;window.backGame=backGame;

function stop(){
  clearTimeout(botTimer);clearInterval(moveTimer);botTimer=moveTimer=null;
}
function tick(){
  stop();
  if(online)return;
  if(!game||modal||document.hidden||game.phase==='over')return;
  if(mine()){
    if(game.cfg.seconds)moveTimer=setInterval(()=>{
      seconds--;
      if($('#timer'))$('#timer').textContent=seconds+' sn';
      if(seconds<=0){
        cancelDrag();const err=E.timeout(game);
        if(err)notify(err);
        else notify('Süre doldu · Taş otomatik atıldı');
        afterTurn();
      }else if(seconds%5===0) save();
    },1000);
  }else{
    botTimer=setTimeout(()=>{
      if(drag){tick();return;}
      if(game.phase==='draw'){
        E.botDraw(game);clack();render();save();tick();
      }else{
        const error=E.botPlay(game);
        if(error){notify(error);return;}
        afterTurn();
      }
    },cfg.motion?botDelay:230);
  }
}
function home(){if(online)return closeOnline();save();modal='';overlay.hidden=true;overlay.innerHTML='';lobby();}
function start(previous=null,config=cfg){
  stop();overlay.hidden=true;modal='';picked=[];undo=[];
  game=E.deal(config,previous);
  seconds=game.cfg.seconds;
  rack=E.layout(my().hand,game.ok,'color',cols());
  clack(4);render('deal');save();tick();
  if(storageError)notify('Bu ortamda kalıcı kayda izin verilmiyor.');
}
function resume(){
  ({game,rack,seconds,undo}=saved);
  picked=[];render();
  if(game.phase==='over')scoreboard(true);
  else tick();
}
function afterTurn(){
  stop();sync();picked=[];undo=[];seconds=game.cfg.seconds;clack();
  if(game.phase==='over'){
    stats.best=Math.max(stats.best,my().openingPoints||0);
    stats.hands++;
    if(game.ended.winner===0)stats.wins++;
    if(game.round===game.cfg.hands){
      stats.matches++;
      const totals=E.totals(game);
      stats.recent.unshift({score:totals[0],place:1+totals.filter(n=>n<totals[0]).length,
        hands:game.cfg.hands,date:new Date().toLocaleDateString('tr-TR')});
      stats.recent.length=Math.min(10,stats.recent.length);
    }
    write('stats',stats);
    save();render();scoreboard(true);if(game.ended.winner===0){clack(4,true);celebrate();}
    return;
  }
  save();render();tick();
}
function celebrate(){
  if(!cfg.motion || !overlay.animate)return;
  for(let i=0;i<36;i++){
    const el=document.createElement('i');
    el.className='confetti';
    el.style.left=(i%2?12:88)+'%';
    el.style.backgroundColor=['#ffe49b','#ef6e4d','#fff2c9','#50e8cf'][i%4];
    overlay.appendChild(el);
    const dx=(i%2?1:-1)*(Math.random()*72-9);
    const anim=el.animate([{transform:'translate(0,0)',opacity:1},
      {transform:'translate('+dx*.4+'vw,-'+(17+Math.random()*35)+'vh) rotate(280deg)',offset:.36,opacity:1},
      {transform:'translate('+dx+'vw,60vh) rotate(760deg)',opacity:0}],
      {duration:1100+Math.random()*600,easing:'ease-out',delay:i*8});
    anim.onfinish=()=>el.remove();
  }
}
function sync(){
  const h=my().hand;
  rack=rack.map(t=>h.includes(t)?t:null);
  for(const t of h)if(!rack.includes(t))rack[rack.indexOf(null)]=t;
  picked=picked.filter(t=>h.includes(t));
}
function snapshot(withState=false){
  return {rack:rack.slice(),game:withState?E.copy(game):null};
}
function remember(prev){undo.push(prev);if(undo.length>12)undo.shift();}
function apply(fn,msg,withState=true){
  if(online)return notify('Bu hamle sunucu tarafından yönetiliyor.');
  const prev=snapshot(withState),err=fn();
  if(err){notify(err);return false;}
  remember(prev);sync();picked=[];clack(2);render();save();
  if(msg)notify(msg);return true;
}
function tryOpen(kind){
  if(!play())return;
  if(online){const ids=picked.slice(),o=E.offer(game,kind,ids);if(o.error&&game.cfg.penalty&&!my().open&&ids.length>=2&&!E.locked(game)){const v=online.view.version;return ask('Geçersiz açılış',esc(o.error)+' · +101 ceza almak istiyor musun?','Cezayı kabul et',()=>{if(online&&online.view.version===v)netMove('badOpen',{kind,ids});});}return netMove('open',{kind,ids});}
  const o=E.offer(game,kind,picked);
  if(o.error){
    if(game.cfg.penalty && !my().open && picked.length>=2 && !E.locked(game)){
      ask('Geçersiz açılış',esc(o.error)+' Bu şekilde açmayı denersen 101 ceza alırsın.','Cezayı kabul et',()=>{
        my().penalty+=101;undo=[];picked=[];game.log.unshift(my().name+' hatalı açtı (+101).');save();render();notify('+101 ceza');
      });
    }else notify(o.error);
    return;
  }
  apply(()=>E.open(game,kind,picked),kind==='pair'?o.value+' çift açıldı':o.value+' puan açıldı');
}
function toss(id){
  if(!play())return notify('Taş atmak için önce çekmelisin.');
  if(id==null)return notify('Atmak için tek bir taş seç.');
  const version=online?.view.version;
  function doIt(){
    if(online){if(online.view.version!==version)return notify('Masa güncellendi.');return netMove('discard',{tile:id,confirm:true});}
    const err=E.discard(game,id);
    if(err)notify(err);else afterTurn();
  }
  if(E.locked(game))return notify('Soldan aldığın taşı açılışta kullan veya geri ver.');
  const why=E.risk(game,id);
  if(why)ask(why+' atıyorsun','Bu taş +101 ceza getirir. Yine de atılsın mı?','Taşı at',doIt);
  else doIt();
}
function moveGroup(dest){
  const group=rack.filter(t=>picked.includes(t));
  if(dest%cols()+group.length>cols()) return notify('Grup bu sıraya sığmıyor.');
  const next=rack.map(t=>group.includes(t)?null:t);
  if(next.slice(dest,dest+group.length).some(t=>t!=null))
    return notify('Grup için yan yana boş yuvalar seç.');
  const pos=positions();
  remember(snapshot());
  next.splice(dest,group.length,...group);
  rack=next;picked=[];render();animateFrom(pos);clack(2);save();
}
function move(a,b){
  if(a===b||rack[a]==null)return;
  remember(snapshot());[rack[a],rack[b]]=[rack[b],rack[a]];
  picked=[];clack();render();save();
}
function pick(i){
  const t=rack[i];
  if(t==null){
    if(picked.length===1)return move(rack.indexOf(picked[0]),i);
    if(picked.length>1)return moveGroup(i);
    return;
  }
  if(picked.includes(t))picked=picked.filter(x=>x!==t);
  else picked.push(t);
  clack();render();
}
function change(key,val){
  cfg[key]=JSON.parse(val);
  preferences();
  if(modal==='options'||modal==='style'){
    const el=$('.sheet .body'),scroll=el.scrollTop;
    if(modal==='options')options();else style();
    $('.sheet').style.animation='none';$('.sheet .body').scrollTop=scroll;
    if(!game)lobby();
  }else lobby();
  if(key==='sound'&&cfg.sound){audio();clack();}
}
function action(code){
  clearNotice();
  if(handleOnlineAction(code))return;
  const [act,arg,v]=code.split(':');
  switch(act){
    case 'set':return change(arg,v);
    case 'sound':cfg.sound=!cfg.sound;preferences();audio();clack();return lobby();
    case 'close':return dismiss();
    case 'confirm':{const cb=confirmation;dismiss();if(cb)cb();return;}
    case 'rooms':return onlineEntry();
    case 'profile':return profile();
    case 'avatar':
      document.querySelectorAll('.portraits button').forEach((b,i)=>b.classList.toggle('chosen',i===+arg));return;
    case 'saveprofile':
      cfg.name=$('#name').value.trim().slice(0,12)||'Furkan';
      cfg.avatar=+$('.portraits .chosen').dataset.act.split(':')[1];
      preferences();dismiss();lobby();return;
    case 'options':return options();
    case 'style':return style();
    case 'help':return help();
    case 'stats':return statistics();
    case 'new':
      if(saved && (saved.game.phase!=='over'||saved.game.round<saved.game.cfg.hands))
        return ask('Yeni oyun','Devam eden masanın kaydı silinecek.','Yeni oyun',()=>start());
      return start();
    case 'resume':return resume();
    case 'next':return start(game,game.cfg);
    case 'again':return start(null,game.cfg);
    case 'pause':return pauseGame();
    case 'home':return home();
    case 'score':return scoreboard();
    case 'board':return board();
    case 'points':return points();
    case 'indicator':return notify('Okey · '+E.label(game.ok)+' ★  —  ◆ bu değeri taşır.');
    case 'show':{
      const err=E.show(game);
      if(!err){undo=[];save();render();}
      return notify(err||'Gösterge · −101');
    }
    case 'draw':
    case 'side':{
      if(!mine())return;
      const err=E.draw(game,act==='side');
      if(err)return notify(err);
      undo=[];picked=[];sync();clack();render('freshdraw');save();
      return;
    }
    case 'give':{
      const err=E.putBack(game);if(err)return notify(err);
      undo=[];picked=[];sync();clack();render();save();return;
    }
    case 'series':case 'pair':case 'color':{
      const old=snapshot(),pos=positions();
      rack=E.layout(my().hand,game.ok,act,cols());picked=[];
      remember(old);render();animateFrom(pos);save();clack(3);return;
    }
    case 'clear':picked=[];render();return;
    case 'undo':{
      const prev=undo.pop();if(!prev)return;
      const pos=positions();rack=prev.rack;
      if(prev.game)game=prev.game;
      sync();picked=[];clack();render();animateFrom(pos);save();return;
    }
    case 'openSeries':return tryOpen('series');
    case 'openPair':return tryOpen('pair');
    case 'per':{
      const g=game.board[+arg];
      if(picked.length!==1 || !play() || !my().open)return notify(game.players[g.owner].name+' · '+(g.type==='pair'?'Çift':g.points+' puan'));
      if(modal)dismiss();
      return apply(()=>E.attach(game,picked[0],+arg),'Taş işlendi');
    }
    case 'process':return apply(()=>E.process(game,picked,picked.length>0),'Uygun taşlar işlendi');
    case 'discard':return toss(picked.length===1?picked[0]:my().hand.length===1?my().hand[0]:null);
  }
}
function positions(){
  const map=new Map();
  if(cfg.motion)document.querySelectorAll('.slot .tile').forEach(el=>map.set(rack[+el.parentNode.dataset.slot],el.getBoundingClientRect()));
  return map;
}
function animateFrom(pos){
  if(!cfg.motion)return;
  document.querySelectorAll('.slot .tile').forEach(el=>{
    const last=pos.get(rack[+el.parentNode.dataset.slot]);
    if(!last||!el.animate)return;
    const now=el.getBoundingClientRect();
    el.animate([{transform:`translate(${last.x-now.x}px,${last.y-now.y}px)`},{transform:'none'}],{duration:290,easing:'cubic-bezier(.22,.88,.3,1)'});
  });
}
document.addEventListener('click',e=>{
  audio();
  if(e.target===overlay){dismiss();return;}
  const b=e.target.closest('[data-act]');
  if(b&&!b.disabled)action(b.dataset.act);
  const slot=e.target.closest('[data-slot]');
  if(slot && e.detail===0)pick(+slot.dataset.slot);
});
root.addEventListener('pointerdown',e=>{
  const el=e.target.closest('.slot');
  if(!el||!game||drag||modal||e.button!==0)return;
  e.preventDefault();audio();
  const i=+el.dataset.slot;
  drag={x:e.clientX,y:e.clientY,el,i,id:rack[i],pointer:e.pointerId};
  if(root.setPointerCapture)root.setPointerCapture(e.pointerId);
});
function targetAt(e){
  const el=document.elementFromPoint(e.clientX,e.clientY);
  return el&&el.closest('.slot,.throw,.per,[data-act="discard"]');
}
document.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer||drag.id==null)return;
  const d=drag;
  if(!d.ghost && Math.hypot(e.clientX-d.x,e.clientY-d.y)>6){
    const el=d.el.firstElementChild;
    d.ghost=el.cloneNode(true);d.ghost.id='ghost';d.ghost.style.fontSize=parseFloat(getComputedStyle(el).fontSize)*1.2+'px';
    document.body.appendChild(d.ghost);d.el.classList.add('dragging');
  }
  if(!d.ghost)return;
  d.ghost.style.left=e.clientX+'px';d.ghost.style.top=e.clientY+'px';
  if(d.hover)d.hover.classList.remove('drop');
  d.hover=targetAt(e);if(d.hover)d.hover.classList.add('drop');
});
function cancelDrag(){
  if(!drag)return;
  if(drag.ghost)drag.ghost.remove();
  if(drag.hover)drag.hover.classList.remove('drop');
  drag.el.classList.remove('dragging');drag=null;
}
document.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  const d=drag,dest=targetAt(e);cancelDrag();
  if(!d.ghost){pick(d.i);return;}
  if(!dest)return;
  if(dest.dataset.slot!=null){
    const target=+dest.dataset.slot;
    if(picked.length>1&&picked.includes(d.id)&&rack[target]==null)moveGroup(target);
    else move(d.i,target);
  }
  else if(dest.dataset.act==='discard')toss(d.id);
  else if(dest.classList.contains('per')&&play()){if(online)netMove('attach',{tile:d.id,index:+dest.dataset.act.split(':')[1]});else apply(()=>E.attach(game,d.id,+dest.dataset.act.split(':')[1]),'Taş işlendi');}
});
document.addEventListener('pointercancel',cancelDrag);
document.addEventListener('keydown',e=>{if(e.key==='Escape')backGame();});
document.addEventListener('visibilitychange',()=>{if(document.hidden)pauseGame();else if(game&&!modal)tick();});
window.addEventListener('pagehide',save);
window.addEventListener('resize',()=>{if(game){cancelDrag();render();}});
lobby();
if(storageError)notify('Bu ortamda kalıcı kayda izin verilmiyor.');

