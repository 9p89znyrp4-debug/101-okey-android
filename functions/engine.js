'use strict';
// Physical IDs 0..103 encode two copies of 52 faces. IDs 104 and 105 are false jokers.
const Okey = (() => {
  const range = n => Array.from({length:n}, (_,i) => i);
  const sum = xs => xs.reduce((a,b)=>a+b,0);
  const rank = face => face%13+1;
  const color = face => Math.floor(face/13);
  const next = face => 13*color(face)+rank(face)%13;
  const wild = (id,ok) => id<104 && id%52===ok;
  const face = (id,ok) => id>=104 ? ok : id%52;
  const cost = (id,ok) => wild(id,ok) ? 101 : rank(face(id,ok));
  const cmp = (a,b) => a-b;
  const copy = v => JSON.parse(JSON.stringify(v));
  const idsOf = groups => groups.reduce((a,g)=>a.concat(g.ids),[]);
  const suits=['Kırmızı','Mavi','Siyah','Sarı'];
  const label = f => suits[color(f)]+' '+rank(f);
  const describe = (id,ok)=> id>=104?'Sahte okey':wild(id,ok)?'Okey':label(id%52);
  const templates = {series:[],pair:[]};
  function add(type,faces) {
    templates[type==='pair'?'pair':'series'].push({type,faces,points:sum(faces.map(rank))});
  }
  for(let c=0;c<4;c++) {
    for(let start=0;start<13;start++) {
      const f=13*c+start;
      add('pair',[f,f]);
      for(let len=3;len<=13-start;len++) add('run', range(len).map(j=>f+j));
    }
  }
  for(let n=0;n<13;n++) {
    const all = range(4).map(c=>13*c+n);
    add('set',all);
    for(const f of all) add('set',all.filter(x=>x!==f));
  }

  // Build feasible per patterns. Copies with the same value are interchangeable.
  // Encode each joker as slot 52 and fix its represented face once placed.
  function plans(hand,ok,kind='series',opts={}) {
    const {required=null,reserve=false,exact=false,preferCount=false}=opts;
    const key = t => wild(t,ok)?52:face(t,ok);
    const cards = hand.slice().sort((a,b)=>key(a)-key(b)||(a===required?-1:b===required?1:a-b));
    if (required!=null && !cards.includes(required)) return null;
    const buckets=range(53).map(()=>0), patterns=range(53).map(()=>[]);
    cards.forEach((t,i)=>buckets[key(t)]|=1<<i);
    const jokerCount=cards.filter(t=>wild(t,ok)).length;
    if(kind==='pair' && jokerCount===2) {
      patterns[52].push({type:'pair',faces:[ok,ok],need:[52,52],points:rank(ok)*2});
    }
    for(const model of templates[kind]) {
      const {faces,type,points}=model;
      if(faces.length>hand.length-(reserve?1:0)) continue;
      if(type==='pair') {
        const f=faces[0], mask=buckets[f];
        if(mask&(mask-1)) patterns[f].push({...model,need:faces});
        if(mask && jokerCount) patterns[f].push({...model,need:[f,52]});
        continue;
      }
      let missing=0;
      for(const f of faces) if(!buckets[f] && ++missing>jokerCount) break;
      if(missing>jokerCount) continue;
      const need=faces.map(f=>buckets[f]?f:52);
      function record(from,left){
        const source=Math.min(...need);
        patterns[source].push({type,faces,points,need:need.slice()});
        if(left>0) for(let j=from;j<need.length;j++) {
          if(need[j]===52) continue;
          need[j]=52; record(j+1,left-1); need[j]=faces[j];
        }
      }
      record(0,jokerCount-missing);
    }
    const memo=new Map(), target=required==null?0:1<<cards.indexOf(required);
    const empty={score:0,points:0,count:0,groups:[]};
    function search(mask,spare) {
      if(!mask) return spare?null:empty;
      const cacheKey=mask*2+Number(spare);
      if(memo.has(cacheKey)) return memo.get(cacheKey);
      const first=mask&-mask;
      let best=(first===target||exact)?null:search(mask^first,false);
      const source=key(cards[31-Math.clz32(first)]);
      for(const p of patterns[source]){
        let remain=mask;
        for(const f of p.need) {
          const avail=buckets[f]&remain;
          if(!avail){remain=-1;break;}
          remain^=avail&-avail;
        }
        if(remain<0 || (!remain && spare)) continue;
        const rest=search(remain,spare);
        if(!rest) continue;
        const points=p.points+rest.points, count=rest.count+p.need.length;
        const score=(kind==='pair'||preferCount)?count*1000+points:points*32+count;
        if(!best || score>best.score) {
          let m=mask;
          const ids=p.need.map(f=>{
            const avail=buckets[f]&m, bit=avail&-avail;
            m^=bit;
            return cards[31-Math.clz32(bit)];
          });
          best={points,count,score,groups:[{ids,faces:p.faces.slice(),type:p.type,points:p.points},...rest.groups]};
        }
      }
      memo.set(cacheKey,best);
      return best;
    }
    return search((1<<cards.length)-1,reserve);
  }

  const defaults = {level:1,fold:false,teams:false,hands:3,seconds:0,pairs:true,
    penalty:true,indicator:false,sound:true,table:0,wood:0,motion:true,avatar:0,name:'Furkan'};
  function shuffled(random=Math.random) {
    const deck=range(106);
    for(let i=105;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [deck[i],deck[j]]=[deck[j],deck[i]];
    }
    return deck;
  }
  function deal(settings={},previous=null,random=Math.random){
    const cfg={...defaults,...settings};
    const deck=shuffled(random), indicator=deck.splice(deck.findIndex(t=>t<104),1)[0];
    const round=previous?previous.round+1:1, turn=(round-1)%4;
    const players=[cfg.name,'Derya','Kemal','Ece'].map((name,i)=>({
      name,hand:deck.splice(0,i===turn?22:21),open:null,discards:[],penalty:0,
      total:previous?previous.players[i].total:0,shown:false,first:true
    }));
    return {cfg,round,deck,indicator,ok:next(indicator%52),players,turn,phase:'play',
      limits:{series:101,pair:5},board:[],history:previous?previous.history:[],log:[],
      taken:null,fresh:null,wasOpen:false,ended:null,changes:0};
  }
  const active=s=>s.players[s.turn];
  const left=s=>s.players[(s.turn+3)%4].discards;
  const top=s=>left(s)[left(s).length-1];
  const locked=s=>!s.wasOpen && s.taken!=null && active(s).hand.includes(s.taken);
  const note=(s,msg)=>{s.log.unshift(active(s).name+' '+msg);s.log.length=Math.min(s.log.length,40);};
  const remove=(p,ts)=>{p.hand=p.hand.filter(t=>!ts.includes(t));};
  function canKind(s,kind,p=active(s)){
    if(kind==='series') return p.open!=='pair';
    return s.cfg.pairs && (p.open!=='series'||s.players.some(x=>x.open==='pair'));
  }
  function draw(s,side=false) {
    if(s.phase!=='draw') return 'Zaten taş çektin.';
    if(side && top(s)==null) return 'Solda taş yok.';
    if(!side && !s.deck.length) return 'Ortada taş kalmadı.';
    const id=side?left(s).pop():s.deck.pop();
    s.fresh=id;
    s.taken=side?id:null;
    active(s).hand.push(id);
    s.phase='play';
    note(s,side?'soldan '+describe(id,s.ok)+' aldı.':'ortadan çekti.');
    return '';
  }
  function putBack(s) {
    if(s.phase!=='play'||s.taken==null||s.changes) return 'Önce bu turdaki işlemleri geri al.';
    remove(active(s),[s.taken]); left(s).push(s.taken);
    s.taken=null; s.fresh=null;s.phase='draw';
    note(s,'taşı geri verdi.');return '';
  }
  function show(s){
    const p=active(s);
    if(!s.cfg.indicator || !p.first || p.shown || !p.hand.includes((s.indicator+52)%104))
      return 'İlk turunda göstergenin eşini gösterebilirsin.';
    p.shown=true;p.penalty-=101;note(s,'gösterge yaptı (−101).');return '';
  }
  // A selection must be completely covered. With no selection, optimize the whole rack.
  function offer(s,kind,selected=[],who=s.turn){
    const p=s.players[who];
    if(!canKind(s,kind,p)) return {error:kind==='series'?'Çift açan yeni seri açamaz.':'Bu durumda çift açılamaz.'};
    const manual=selected.length>0, required=who===s.turn && locked(s)?s.taken:null;
    if(manual && (new Set(selected).size!==selected.length || !selected.every(t=>p.hand.includes(t))))
      return {error:'Seçim geçersiz.'};
    if(manual && selected.length>=p.hand.length) return {error:'Atmak için bir taş bırak.'};
    if(manual && required!=null && !selected.includes(required))
      return {error:'Soldan aldığın taşı da seç.'};
    const result=plans(manual?selected:p.hand,s.ok,kind,{
      required,reserve:!manual && (who===s.turn && s.phase==='play'),exact:manual,preferCount:!!p.open
    });
    if(!result||!result.count) return {error:required!=null?'Soldan alınan taş açılışta kullanılmalı.':manual?'Seçilen taşların tümü geçerli per oluşturmalı.':'Uygun per bulunamadı.'};
    const value=kind==='pair'?result.groups.length:result.points;
    const need=p.open?1:s.limits[kind];
    const allOut=!p.open && result.count===p.hand.length-1 && s.phase==='play' && kind==='series';
    const error=value<need && !allOut ? value+' / '+need+(kind==='pair'?' çift':' puan')+' · Sınırı geçemedin.':'';
    return {...result,value,need,error};
  }
  function open(s,kind,selected=[]){
    if(s.phase!=='play') return 'Önce taş çek.';
    const p=active(s),o=offer(s,kind,selected);
    if(o.error) return o.error;
    if(!p.open){
      p.open=kind;
      if(kind==='series')p.openingPoints=o.value;
      if(s.cfg.fold) s.limits[kind]=Math.max(s.limits[kind],o.value+1);
      note(s,o.value+(kind==='pair'?' çift':' puan')+' açtı.');
    }else note(s,o.groups.length+' per ekledi.');
    remove(p,idsOf(o.groups));
    s.board.push(...o.groups.map(g=>({...g,owner:s.turn})));
    s.changes++;
    return '';
  }

  // Every exposed joker remembers which face it represents. Swaps preserve the meld.
  function fit(group,id,ok,swap=true) {
    const joker=wild(id,ok),f=face(id,ok),a=group.faces,b=a[a.length-1];
    if(!joker && swap){
      const j=group.ids.findIndex((t,i)=>wild(t,ok)&&a[i]===f);
      if(j!==-1) return {swap:j};
    }
    if(group.type==='run') {
      if(rank(b)<13 && (joker||f===b+1)) return {at:a.length,face:b+1};
      if(rank(a[0])>1 && (joker||f===a[0]-1)) return {at:0,face:a[0]-1};
    }else if(group.type==='set'&&a.length<4){
      const x=range(4).map(c=>13*c+rank(b)-1).find(v=>!a.includes(v)&&(joker||f===v));
      if(x!=null) return {at:a.length,face:x};
    }
    return null;
  }
  function attach(s,id,index){
    const p=active(s),g=s.board[index];
    if(s.phase!=='play')return 'Önce taş çek.';
    if(!p.open) return 'Önce el açmalısın.';
    if(!g||!p.hand.includes(id)) return 'Önce taşı, ardından peri seç.';
    const action=fit(g,id,s.ok);
    if(!action)return 'Taş bu pere uymuyor.';
    if(action.swap!=null){
      p.hand[p.hand.indexOf(id)]=g.ids[action.swap];
      g.ids[action.swap]=id;
      note(s,'masadan okey aldı.');
    }else {
      if(p.hand.length<2) return 'Son taşı atarak bitmelisin.';
      remove(p,[id]);g.faces.splice(action.at,0,action.face);g.ids.splice(action.at,0,id);
      g.points+=rank(action.face);note(s,'taş işledi.');
    }
    s.changes++;
    return '';
  }
  function process(s,choices=null,includeJokers=false){
    const p=active(s);
    if(s.phase!=='play'||!p.open)return 'Önce el açmalısın.';
    let done=0,changed=true;
    const allowed=choices&&choices.length?choices:null;
    while(changed){
      changed=false;
      for(const id of p.hand.slice().sort((a,b)=>cost(b,s.ok)-cost(a,s.ok))){
        if((allowed&&!allowed.includes(id))||(!includeJokers && wild(id,s.ok))) continue;
        const i=s.board.findIndex(g=>{
          const op=fit(g,id,s.ok);
          return op&&(p.hand.length>1||op.swap!=null);
        });
        if(i!==-1 && !attach(s,id,i)){changed=true;done++;}
      }
    }
    return done?'':'Bu taşlar açık perlere uymuyor.';
  }
  function finish(s,winner,stone){
    const wp=winner==null?null:s.players[winner];
    const out=!!wp&&!s.wasOpen, joker=!!wp&&wild(stone,s.ok), pair=!!wp&&wp.open==='pair';
    const factor=(out?2:1)*(joker?2:1)*(pair?2:1);
    const scores=s.players.map((p,i)=>{
      const partner=s.cfg.teams && wp && (winner+2)%4===i;
      let base=i===winner?-101:partner?0:!p.open?202:sum(p.hand.map(t=>cost(t,s.ok)))*(p.open==='pair'?2:1);
      const score=base*factor+p.penalty;
      p.total+=score;return score;
    });
    s.ended={winner,scores,out,joker,pair,factor,penalties:s.players.map(p=>p.penalty)};
    s.history.push(copy(s.ended));
    s.phase='over';
  }
  function risk(s,id) {
    if(!s.cfg.penalty || active(s).hand.length===1)return '';
    if(wild(id,s.ok))return 'Okey';
    return s.board.some(g=>fit(g,id,s.ok))?'İşlek taş':'';
  }
  function discard(s,id) {
    const p=active(s);
    if(s.phase!=='play')return 'Önce bir taş çek.';
    if(!p.hand.includes(id))return 'Atmak için bir taş seç.';
    if(locked(s)) return 'Soldan aldığın taşı açılışta kullan ya da geri ver.';
    if(s.taken===id && !s.changes) return 'Aldığın taşı geri verebilirsin.';
    const penalty=risk(s,id);
    if(penalty){p.penalty+=101;note(s,penalty+' attı (+101).');}
    remove(p,[id]);p.discards.push(id);p.first=false;
    note(s,describe(id,s.ok)+' attı.');
    if(!p.hand.length){finish(s,s.turn,id);return '';}
    if(!s.deck.length){finish(s,null,null);return '';}
    s.turn=(s.turn+1)%4;s.phase='draw';s.wasOpen=!!active(s).open;
    s.taken=null;s.fresh=null;s.changes=0;
    return '';
  }
  function totals(s){
    const v=s.players.map(p=>p.total);
    return s.cfg.teams?[v[0]+v[2],v[1]+v[3]]:v;
  }

  // Strategies receive no stock order and no opponent hands.
  function view(s){
    const p=active(s);
    return {hand:p.hand.slice(),ok:s.ok,board:copy(s.board),limits:{...s.limits},side:top(s),
      level:s.cfg.level,open:p.open,pairs:canKind(s,'pair'),turn:s.turn,
      penalty:s.cfg.penalty,opponents:s.players.map(x=>({discards:x.discards.slice(),open:x.open,size:x.hand.length}))};
  }
  function chooseMeld(v,hand,required=null){
    const options={required,reserve:true,preferCount:!!v.open};
    let a=v.open==='pair'?null:plans(hand,v.ok,'series',options);
    let b=v.pairs?plans(hand,v.ok,'pair',options):null;
    if(!a || !a.count || (!v.open && a.points<v.limits.series && a.count!==hand.length-1))a=null;
    if(!b || !b.count || (!v.open && b.groups.length<v.limits.pair))b=null;
    if(b && (!a || (v.open && b.count>a.count)))return {kind:'pair',plan:b};
    return a?{kind:'series',plan:a}:null;
  }
  function takeSide(v,random){
    if(v.side==null|| (v.level===0 && random()<0.8))return false;
    if(v.open && v.board.some(g=>fit(g,v.side,v.ok)))return true;
    if(v.open && wild(v.side,v.ok))return true;
    return !!chooseMeld(v,[v.side,...v.hand],v.side);
  }
  function chooseDiscard(v,random=Math.random) {
    const {hand,ok,level}=v;
    if(hand.length===1) return hand[0];
    const natural=hand.filter(t=>!wild(t,ok));
    if(level===0 && random()<0.49 && natural.length) return natural[Math.floor(random()*natural.length)];
    const a=plans(hand,ok), b=v.pairs?plans(hand,ok,'pair'):null;
    const favorPairs=v.open==='pair'||(!v.open && b && b.groups.length>=3 &&
       b.groups.length/v.limits.pair > a.points/v.limits.series);
    const used=new Set(idsOf((favorPairs?b:a).groups));
    const right=v.opponents[(v.turn+1)%4];
    function keep(id){
      if(wild(id,ok))return 1000;
      const f=face(id,ok),n=rank(f);
      let value=(used.has(id)?42:0)-n*(v.open?1:0.22)+random()*(level===2?0.4:3);
      for(const t of hand){
        if(id===t||wild(t,ok))continue;
        const other=face(t,ok),d=Math.abs(rank(other)-n);
        if(other===f)value+=favorPairs?14:-1;
        else if(d===0 || (color(f)===color(other)&&d<=2))value+=favorPairs?0.5:d===2?2:5;
      }
      if(level>0 && v.penalty && v.board.some(g=>fit(g,id,ok))) value+=90;
      if(level===2) {
        for(const p of v.opponents){
          for(const t of p.discards){
            const x=face(t,ok);
            if(x===f)value-=p===right?5:2;
            else if(color(x)===color(f)&&Math.abs(rank(x)-n)===1)value-=1;
          }
        }
        for(const g of v.board)if(g.owner===(v.turn+1)%4 && fit(g,id,ok))value+=14;
        if(right.open==='pair' && !right.discards.some(t=>face(t,ok)===f))value+=2;
      }
      return value;
    }
    return hand.map(id=>({id,k:keep(id)})).sort((a,b)=>a.k-b.k)[0].id;
  }
  function botDraw(s,random=Math.random){
    if(s.phase!=='draw')return;
    const v=view(s);
    if(s.cfg.indicator && (v.level>0||random()<0.45))show(s);
    draw(s,takeSide(v,random));
  }
  function botPlay(s,random=Math.random){
    if(s.phase!=='play')return;
    const p=active(s);
    if(s.cfg.indicator && p.first && s.cfg.level>0)show(s);
    if(s.cfg.level>0 || locked(s) || random()>0.26){
      for(let i=0;i<4 && p.hand.length>1;i++){
        const prev=p.hand.length;
        if(p.open && s.cfg.level===2)process(s);
        const move=chooseMeld(view(s),p.hand,locked(s)?s.taken:null);
        if(move)open(s,move.kind,idsOf(move.plan.groups));
        if(p.open && (s.cfg.level>0 || random()>0.5)) process(s);
        if(prev===p.hand.length)break;
      }
    }
    if(locked(s) || (s.taken!=null && !s.changes && p.hand.length===1)){
      putBack(s);draw(s);
    }
    let id=chooseDiscard(view(s),random);
    if(s.taken===id && !s.changes) id=p.hand.find(t=>t!==id);
    return discard(s,id);
  }
  function timeout(s){
    if(s.phase==='over')return;
    if(locked(s))putBack(s);
    if(s.phase==='draw')draw(s);
    const id=chooseDiscard(view(s));
    return discard(s,id===s.taken&&!s.changes?active(s).hand.find(t=>t!==id):id);
  }
  // A fixed slot array preserves empty space on both touch and desktop.
  function layout(hand,ok,kind,cols=16){
    const slots=Array(32).fill(null);
    const result=kind==='color'?null:plans(hand,ok,kind);
    const groups=result?result.groups.slice().sort((a,b)=>b.ids.length-a.ids.length||a.faces[0]-b.faces[0]):[];
    const used=new Set(idsOf(groups));
    const rest=hand.filter(t=>!used.has(t)).sort((a,b)=>face(a,ok)-face(b,ok));
    const ends=range(32/cols).map(()=>0);
    for(const group of groups){
      const ids=group.ids;
      const row=ends.findIndex(x=>x+ids.length<=cols);
      if(row===-1){rest.push(...ids);continue;}
      ids.forEach((t,j)=>slots[row*cols+ends[row]+j]=t);
      ends[row]+=ids.length+1;
    }
    const gaps=[];
    for(let i=0;i<slots.length;i++) if(slots[i]==null){
      if(i%cols!==0 && slots[i-1]!=null && result) gaps.push(i);
    }
    for(let i=0;i<slots.length && rest.length;i++)
      if(slots[i]==null && !gaps.includes(i)) slots[i]=rest.shift();
    for(const i of gaps) if(rest.length) slots[i]=rest.shift();
    return slots;
  }
  return {rank,color,face,wild,next,describe,range,idsOf,plans,defaults,deal,draw,putBack,show,offer,
    open,fit,attach,process,risk,discard,totals,view,chooseDiscard,botDraw,botPlay,timeout,layout,
    active,top,locked,canKind,copy,cost,label,finish};
})();
if(typeof module!=='undefined')module.exports=Okey;
