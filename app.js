{
const $=i=>document.getElementById(i), el=document.documentElement;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const COL={g1:'#7a4522',g2:'#ec6a1f',g3:'#1f8a4c',g4:'#8d9196',g5:'#fbfbf8',g6:'#c5162e',u1:'#c5162e',u2:'#1b5fa8',u3:'#1f7a45',w1:'#b98a1f',w2:'#8f4a24',w3:'#7b3371',w4:'#2c3f93',w5:'#2f7fb5',w6:'#6d757d',m0:'#8f1d2c',m1:'#c5162e',m2:'#e06a1f',m3:'#b9801a',m4:'#2f7a45',m5:'#1b5fa8',m6:'#7b3371',m7:'#5a4a42',m8:'#357a6b',m9:'#8a5a2b',m10:'#4a5d8f'};
const SUB={dg:{n:'电工学',file:'bank.json',unit:'章节',ty:{mc:'选择',fill:'填空'}},en:{n:'大学外语',file:'bank-en.json',unit:'单元',ty:{mc:'选择',cloze:'选词填空',fill:'填空',tr:'翻译'}},
  zy:{n:'专业外语',file:'bank-zy.json',unit:'单词',ty:{ec:'看英选中',sc:'例句选词',ce:'看中写英'}},
  my:{n:'马原',file:'bank-my.json',unit:'章',ty:{mc:'选择',tf:'判断',qa:'简答'}}};
const ty=q=>q.y||q.k, subOf=q=>q.p==='w'?'zy':q.p[0]==='e'?'en':q.p[0]==='m'?'my':'dg';
const KEY='dgx.v1', SKEY='dgx.sess.v1', CKEY='dgx.cfg.v1', RKEY='dgx.recite.v1';
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const keep=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const loadFile=async n=>window.__D?.[n]??(await fetch(n+'?t='+Date.now(),{cache:'no-store'})).json();

let Q=[],byId={},META,DATA={},FIG=null,url={}; // Q、META 是当前科目；byId 含全部科目
// 每题进度: [做过次数, 做对次数, 最近一次(1/0), 连对次数, 在错题本(1/0), 收藏(1/0), 时间戳]
let P={z:0,x:{dg:0,en:0,zy:0,my:0},q:{},ex:[]}, S=null, C={k:'',r:'',rand:0,auto:0,sub:'dg'};
let R={my:{},zy:{}}, RV={sub:'',g:'',f:'',dir:'e2c',rand:0,idx:0,items:[],show:false,key:''};
const en=()=>C.sub==='en', zy=()=>C.sub==='zy', my=()=>C.sub==='my', skey=()=>SKEY+(C.sub==='dg'?'':'.'+C.sub);
const rec=id=>P.q[id]||[0,0,0,0,0,0,0];
const GS=()=>Object.keys(META.groups);

/* ---------- 保存与同步 ---------- */
let doc=null, ready=false, busy=false, dirty=false, tmr=0;
const save=()=>{keep(KEY,P);dirty=true;clearTimeout(tmr);tmr=setTimeout(push,2500)};
const saveS=()=>keep(skey(),S);
const merge=r=>{ let ch=false; if(!r||typeof r!=='object')return false;
  if((r.z||0)>P.z){P.z=r.z;ch=true}
  for(const b in P.x)if(+r.x?.[b]>P.x[b]){P.x[b]=+r.x[b];ch=true}
  for(const[i,v]of Object.entries(r.q||{}))if(/^[\w-]{1,20}$/.test(i)&&Array.isArray(v)&&v.length===7&&v.every(Number.isFinite)&&v[6]>rec(i)[6]){P.q[i]=[...v];ch=true}
  for(const i in P.q)if(P.q[i][6]<=P.z){delete P.q[i];ch=true}
  const seen=new Set(P.ex.map(e=>e.t));
  for(const e of r.ex||[])if(e&&Number.isFinite(e.t)&&!seen.has(e.t)){P.ex.push({t:+e.t,s:+e.s||0,r:+e.r||0,n:+e.n||0,m:+e.m||0,b:e.b in SUB?e.b:'dg'});ch=true}
  P.ex=P.ex.filter(e=>e.t>Math.max(P.z,P.x[e.b||'dg'])).sort((a,b)=>b.t-a.t).slice(0,40);
  return ch};
async function push(){ if(!doc||!ready||busy||!dirty)return; busy=true;dirty=false;
  try{await doc.set(JSON.parse(JSON.stringify(P)));$('sync').textContent='进度已同步到你的账号，换设备登录也能接着刷。'}
  catch{doc=null;$('sync').textContent='进度保存在这个浏览器里。'}
  busy=false; if(dirty)tmr=setTimeout(push,1500)}
async function sync(){ try{
  const[db,user]=await Promise.all([window.claude?.use?.('db'),window.claude?.use?.('user')]);
  const id=db&&user&&await user.id(); if(!id)return;
  const d=db.doc('data/users/'+id+'/progress');
  d.onSnapshot(s=>{ if(s.metadata.fromCache||s.metadata.hasPendingWrites)return;
    const before=JSON.stringify(P), r=s.exists?s.data():null;
    if(merge(r)){keep(KEY,P);if(!$('v-home').hidden)home()}
    if(!ready){doc=d;ready=true;$('sync').textContent='进度已同步到你的账号，换设备登录也能接着刷。';
      if(Object.keys(P.q).length&&JSON.stringify(P)!==JSON.stringify(r)){dirty=true;push()}}
  },()=>{doc=null}) }catch{} }
addEventListener('visibilitychange',()=>{if(document.hidden)push()});

function record(id,ok){ const r=[...rec(id)]; r[0]++; if(ok){r[1]++;r[3]++;if(r[3]>=2)r[4]=0}else{r[3]=0;r[4]=1} r[2]=ok?1:0; r[6]=Date.now(); P.q[id]=r; save() }
function fav(id){ const r=[...rec(id)]; r[5]=r[5]?0:1; r[6]=Date.now(); P.q[id]=r; save(); return r[5] }

/* ---------- 图片 ---------- */
const src=i=>{ if(!FIG)return''; if(!url[i]){const b=atob(FIG[i]),a=new Uint8Array(b.length);for(let k=0;k<b.length;k++)a[k]=b.charCodeAt(k);url[i]=URL.createObjectURL(new Blob([a],{type:'image/webp'}))} return url[i] };
const img=(i,[w,r],alt)=>`<img data-f="${i}" width="${w}" height="${Math.round(w/r)}" style="aspect-ratio:${r}" alt="${alt}"${FIG?` src="${src(i)}"`:''}>`;
const paint=()=>document.querySelectorAll('img[data-f]:not([src])').forEach(e=>e.src=src(e.dataset.f));

/* ---------- 判分 ---------- */
const norm=s=>String(s).replace(/⁶/g,'^6').toLowerCase().replace(/[\s°º度,，。;；*·×]/g,'').replace(/[－−–—～]/g,m=>m==='～'?'~':'-').replace(/[（［]/g,'(').replace(/[）］]/g,')').replace(/＝/g,'=').replace(/＋/g,'+').replace(/ϕ|φ|phi/g,'φ').replace(/w(?=t)/g,'ω').replace(/根号|sqrt|√/g,'√').replace(/pi/g,'π').replace(/、/g,'');
const numOf=s=>{ s=norm(s).replace(/^[a-z_=]+=/,'').replace(/^\+/,''); let m=/^(-?[\d.]*)√\(?(\d+)\)?(?:\/([\d.]+))?/.exec(s); if(m)return(m[1]===''?1:m[1]==='-'?-1:+m[1])*Math.sqrt(+m[2])/(+m[3]||1);
  m=/^(-?[\d.]+)\/([\d.]+)$/.exec(s); if(m)return m[1]/m[2]; m=/^-?\d*\.?\d+/.exec(s); return m&&/^(v|a|w|ω|ohm|hz|匝|%|va|var|伏|安|欧|瓦|赫兹)*$/.test(s.slice(m[0].length))?+m[0]:NaN };
const hit=(b,v)=>{ if(!norm(v))return false; return b.k.some(k=>{ if(k[0]==='#'){const x=numOf(v),t=+k.slice(1);return Math.abs(x-t)<=Math.max(.012*Math.abs(t),1e-9)} return norm(k)===norm(v) }) };
const normE=s=>String(s).toLowerCase().replace(/[‘’`]/g,"'").replace(/[^a-z0-9']+/g,' ').trim();
const good=(q,i,v)=>q.k==='cloze'?v===q.b[i].d:en_(q)?!!normE(v)&&q.b[i].k.some(k=>normE(k)===normE(v)):hit(q.b[i],v);
const en_=q=>subOf(q)==='en'||subOf(q)==='zy'; // 英文答案：忽略大小写和标点
const mcOk=(q,v)=>v===q.a||(!!q.alt&&v===q.alt);

/* ---------- 单题 ---------- */
// m: 'ask' 作答  'done' 已判  'exam' 考试作答  'key' 直接看答案  'mask' 遮住答案
function card(q,a={},m='ask'){
  const L='ABCD', L_='ABCDEFGHIJKLMNO', show=m==='done'||m==='key', r=rec(q.id);
  const tags=[`<span>${DATA[subOf(q)].papers[q.p]} 第 ${q.n} ${subOf(q)==='zy'?'个':'题'}</span>`];
  if(q.st)tags.push(`<span class="tag" title="原卷题号前带 ${'*'.repeat(q.st)}">原卷 ${'★'.repeat(q.st)}</span>`);
  if(q.nt)tags.push('<span class="tag">缺原文</span>');
  if(q.q)tags.push('<span class="tag r">答案存疑</span>');
  if(r[4])tags.push('<span class="tag r">在错题本</span>');
  let bi=0; const long=q.k==='cloze'&&q.o.some(x=>x.length>16), word=l=>long?l:l+' '+q.o[L_.indexOf(l)], v=a.v||[];
  const st=q.s.replace(/<i class="gap"><\/i>/g,()=>show?`<i class="blank v">${q.hi||q.o['ABCD'.indexOf(q.a)]}</i>`:'<i class="gap"></i>').replace(/<i class="blank"><\/i>/g,()=>{const i=bi++,b=q.b[i];
    if(q.k==='qa')return show?`<div class="ans">${q.hi||b.d}</div>`:'<i class="blank"></i>';
    if(q.k==='cloze'){ if(m==='ask'||m==='exam')return`<select class="cz" id="f-${q.id}-${i}" data-i="${i}" aria-label="第 ${i+1} 空"><option value="">${i+1}</option>${q.o.map((_,j)=>`<option value="${L_[j]}"${v[i]===L_[j]?' selected':''}>${word(L_[j])}</option>`).join('')}</select>`;
      if(!show)return`<i class="blank">${i+1}</i>`; const no=m==='done'&&a.v&&v[i]!==b.d; return(no?`<s class="ng">${v[i]?word(v[i]):'未填'}</s>`:'')+`<i class="blank v">${word(b.d)}</i>` }
    return show?`<i class="blank v">${b.d}</i>`:`<i class="blank">${q.b.length>1?i+1:''}</i>`});
  let h=`<div class="meta">${tags.join('')}</div>${q.k==='cloze'?`<ul class="wb${long?' lg':''}">${q.o.map((x,j)=>`<li${v.includes(L_[j])&&!show?' class="u"':''} data-w="${L_[j]}"><b>${L_[j]}</b>${x}</li>`).join('')}</ul>`:''}<div class="st"${en_(q)?' lang="en"':''}>${st}</div>`;
  if(q.f)h+=`<figure class="fig">${img(q.id,q.f,'第 '+q.n+' 题电路图')}</figure>`;
  if(q.k==='mc'){
    h+=`<ul class="op${q.of?' im':''}">`+q.o.map((x,i)=>{ const l=L[i], good=show&&(l===q.a), alt=show&&q.alt===l, bad=show&&a.v===l&&!good&&!alt;
      const note=good?(a.v===l?'✓ 你选对了':q.alt?'✓ 原卷答案':'✓ 答案'):alt?(a.v===l?'✓ 你选的，也判对':'✓ 也判对'):bad?'✗ 你选的':'';
      return`<li><button type="button" data-o="${l}" class="${good||alt?'good':bad?'bad':a.v===l?'sel':''}" ${m==='ask'||m==='exam'?'':'disabled'} aria-pressed="${a.v===l}"><span class="k">${l}</span><span class="oi">${q.of?img(q.id+l,q.of[i],'选项 '+l):x}</span><small>${note}</small></button></li>`}).join('')+'</ul>';
  } else if(m==='ask'||m==='exam'){
    h+=`<form class="fi${q.k==='tr'||q.k==='qa'?' tr':''}">`+(q.k==='cloze'?'':q.b.map((b,i)=>`<label><span>${q.b.length>1?'第 '+(i+1)+' 空':q.k==='tr'?'译文':q.k==='qa'?'作答（可留空）':q.sp?'英文':'答案'}</span>${q.k==='tr'||q.k==='qa'?`<textarea id="f-${q.id}-${i}" data-i="${i}" rows="${q.k==='qa'?4:3}"${q.k==='tr'?' lang="en"':''} autocapitalize="off" spellcheck="false">${esc(v[i]||'')}</textarea>`:`<input id="f-${q.id}-${i}" data-i="${i}" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(v[i]||'')}">`}</label>`).join(''))+(m==='ask'?`<div class="ro"><button class="b p">提交</button><button type="button" class="b" data-act="reveal">直接看答案</button></div>`:'')+`</form>`;
  } else if(m==='done'&&q.k!=='cloze'&&v.some(x=>x))h+=`<p style="margin:0">你填的：${a.v.map(x=>esc(x||'（空）')).join('；')}</p>`;
  if(m==='mask')h+=`<p><button class="b" data-act="unmask" data-id="${q.id}">看答案和解析</button></p>`;
  if(show){
    h+='<div class="fb">';
    if(m==='done')h+= a.ok===1?'<h3 class="g">答对了</h3>':a.ok===0?`<h3 class="w0">${q.k==='cloze'&&a.v&&a.n!=null?`对了 ${a.n} / ${q.b.length} 空`:a.v?'答错了':'没有作答'}${q.k==='mc'?`，答案是 ${q.y==='tf'?(q.o[L.indexOf(q.a)]||q.a):q.a}${q.alt?' 或 '+q.alt:''}`:''}</h3>`
      :`<h3>对照答案，自己判一下</h3><div class="jd"><button class="b" data-act="right">我答对了</button><button class="b" data-act="wrong">我答错了</button></div>`;
    if(q.rf)h+=`<div class="rf"><b>参考译文</b><ul lang="en">${q.b[0].k.map(k=>`<li>${esc(k)}</li>`).join('')}</ul></div>`;
    h+=`<p>${q.x}</p>`; if(q.nt)h+='<p class="dq"><b>说明：</b>这道题的听力或阅读原文没有随题库提供，只能对着问题和答案记。</p>'; if(q.q)h+=`<p class="dq"><b>存疑：</b>${q.q}</p>`; if(q.note)h+=`<p class="dq"><b>说明：</b>${q.note}</p>`;
    if(m==='key'||r[4])h+=`<p><button class="lk" data-act="fav" data-id="${q.id}">${r[5]?'取消收藏':'收藏这题'}</button>${r[4]?` &nbsp; <button class="lk" data-act="unwrong" data-id="${q.id}">移出错题本</button>`:''}</p>`;
    h+='</div>';
  }
  return h }

/* ---------- 选题 ---------- */
const inRange=(q,r)=>{const x=rec(q.id);return !r||(r==='new'?!x[0]:r==='wrong'?x[4]:r==='fav'?x[5]:r==='star'?!!q.st:r==='doubt'?!!q.q:true)};
const pool=(g,k,r)=>Q.filter(q=>(!g||q.g===g)&&(!k||ty(q)===k)&&inRange(q,r));
const RN_={'':'全部',new:'没做过',wrong:'错题',fav:'收藏',star:'原卷 ★',doubt:'答案存疑'}, RN=RN_;
const ranges=()=>Object.entries(RN_).filter(([k])=>k==='star'?C.sub==='dg':k==='doubt'?!zy():true);
function setSub(b,go){ C.sub=b in SUB?b:'dg'; META=DATA[C.sub]; Q=DATA[C.sub].list; if(!(C.k in SUB[C.sub].ty))C.k=''; if(C.sub!=='dg'&&C.r==='star')C.r=''; keep(CKEY,C); el.dataset.sub=C.sub;
  document.querySelectorAll('[data-only]').forEach(x=>x.hidden=!x.dataset.only.split(' ').includes(C.sub)); document.querySelectorAll('[data-sheet]').forEach(x=>x.textContent=zy()?'单词表':'小抄');
  document.querySelectorAll('[data-sub-btn]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.subBtn===C.sub));
  $('ex-ch').innerHTML='';$('sh-b').innerHTML='';$('sh-b').className='';$('bk-g').innerHTML='';bkMode=null;
  if(go){ const s=read(skey(),null); S=s?.ids?.length&&s.ids.every(i=>byId[i])?s:null; tick(); /^#(run|report)$/.test(location.hash)?location.hash='home':route() } }

/* ---------- 首页 ---------- */
function home(){
  const v=Q.map(q=>rec(q.id)), n=v.reduce((s,r)=>s+r[0],0), ok=v.reduce((s,r)=>s+r[1],0), done=v.filter(r=>r[0]).length;
  $('s-done').innerHTML=`${done} <small>/ ${Q.length}</small>`; $('s-rate').textContent=n?Math.round(100*ok/n)+'%':'–'; $('s-wrong').textContent=v.filter(r=>r[4]).length;
  const left=S&&!S.end&&S.ids.length, cont=left&&(S.mode==='exam'||S.ids.some(i=>S.a[i]?.ok==null));
  $('go-cont').textContent=cont?(S.mode==='exam'?'继续考试':`继续上次 · 第 ${S.i+1} 题`):'开始刷题'; $('go-cont').dataset.c=cont?1:'';
  const st=GS().map(g=>{const a=Q.filter(q=>q.g===g),d=a.filter(q=>rec(q.id)[0]);const t=d.reduce((s,q)=>s+rec(q.id)[0],0),o=d.reduce((s,q)=>s+rec(q.id)[1],0);return{g,n:a.length,d:d.length,p:a.length?d.length/a.length:0,r:t?Math.round(100*o/t):null}});
  const bd=st.map(s=>`<button class="bd" data-g="${s.g}" style="--c:${COL[s.g]};${s.g==='g5'?'--t:#c3beae;':''}--h:${(s.p*100).toFixed(1)}%" aria-label="${META.groups[s.g][0]} ${META.groups[s.g][1]}，已做 ${s.d}/${s.n}"><i></i></button>`).join('');
  $('pic').className=en()?'pen':zy()?'shf':'res'; $('pic').innerHTML=zy()?`<div class="tube">${bd}</div>`:en()?`<span class="rub"></span><span class="fer"></span><div class="tube">${bd}</div><span class="wood"></span>`:`<span class="cap l"></span><div class="tube">${bd}</div><span class="cap r"></span>`; $('labels').className=en()?'lb e':zy()?'lb f':'lb';
  const tb=$('pic').querySelector('.tube'); if(tb)tb.style.gridTemplateColumns=`repeat(${st.length},1fr)`;
  $('labels').style.gridTemplateColumns=`repeat(${st.length},1fr)`; $('labels').style.fontSize=st.length>8?'12px':'';
  $('labels').innerHTML=st.map(s=>`<span><b>${META.groups[s.g][0].replace(' 章','')}</b>${s.d}/${s.n}</span>`).join('');
  const seg=(l,k,o)=>`<div class="seg"><span id="l-${k}">${l}</span><div role="group" aria-labelledby="l-${k}">${o.map(([v,t])=>`<button data-k="${k}" data-v="${v}" aria-pressed="${String(C[k])===String(v)}">${t}</button>`).join('')}</div></div>`;
  const T=SUB[C.sub].ty; $('set').innerHTML=seg('题型','k',[['','全部'],...Object.entries(T)])+seg('范围','r',ranges().filter(([k])=>k!=='doubt'))+seg('顺序','rand',[[0,'顺序'],[1,'随机']])+`<label class="ck"><input type="checkbox" id="c-auto" ${C.auto?'checked':''}>答对自动跳下一题</label>`;
  const row=(g,c,r,t,sub,s)=>{const m=pool(g,C.k,C.r).length;return`<li><span class="c" style="--c:${c}"></span><span class="r">${r}</span><span class="t">${t}<small>${sub}</small></span><span class="m">${s}</span><button class="b" data-g="${g}" ${m?'':'disabled'} aria-label="开始 ${r}">${m?`刷 ${m} 题`:'没有题'}</button></li>`};
  $('chapters').innerHTML=st.map(s=>{const a=Q.filter(q=>q.g===s.g);return row(s.g,COL[s.g],META.groups[s.g][0],META.groups[s.g][1],Object.entries(T).map(([k,t])=>[t,a.filter(q=>ty(q)===k).length]).filter(x=>x[1]).map(x=>x.join(' ')).join('，'),`已做 ${s.d}/${s.n}${s.r!=null?`，正确率 ${s.r}%`:''}<span class="pg"><i style="width:${s.p*100}%"></i></span>`)}).join('')+row('','var(--ink)','全部'+SUB[C.sub].unit,'连在一起刷',`共 ${Q.length} 题`,`已做 ${done}/${Q.length}<span class="pg"><i style="width:${100*done/Q.length}%"></i></span>`);
}
function start(ids,title,mode='drill',extra={}){ S={ids,i:0,a:{},title,mode,t:Date.now(),...extra}; saveS(); location.hash==='#run'?route():location.hash='run' }
function startPool(g,k,r,rand,lim){ let a=pool(g,k,r).map(q=>q.id); if(rand)a=shuffle(a); if(lim)a=a.slice(0,lim); if(!a.length)return; start(a,(g?META.groups[g][0]:'全部'+SUB[C.sub].unit)+(k?' '+SUB[C.sub].ty[k]:'')+(r?' · '+RN[r]:'')) }

/* ---------- 做题 ---------- */
let clock=0;
function run(focus){ if(!S||!S.ids.length){location.hash='home';return}
  const id=S.ids[S.i],q=byId[id],a=S.a[id]||{},ex=S.mode==='exam',n=S.ids.length;
  $('r-title').textContent=S.title; $('r-back').textContent=ex?'离开':'退出';
  $('r-q').innerHTML=card(q,a,ex?'exam':a.sh?'done':'ask'); $('r-line').style.width=100*(S.i+1)/n+'%';
  $('r-prev').disabled=!S.i; $('r-fav').setAttribute('aria-pressed',!!rec(id)[5]); $('r-fav').textContent=rec(id)[5]?'已收藏':'收藏'; $('r-sheet').hidden=ex;
  const last=S.i===n-1; $('r-next').textContent=ex?(last?'交卷':'下一题'):last?'完成':a.sh?'下一题':'跳过';
  grid($('r-grid')); const c=$('r-grid').querySelector('.cur'); if(c)$('r-grid').scrollTop=c.offsetTop-$('r-grid').clientHeight/2; pos(); if(focus)scrollTo(0,0) }
function pos(){ const n=S.ids.length; let t=`${S.i+1} / ${n}`; if(S.mode==='exam'){const s=Math.max(0,Math.ceil((S.endAt-Date.now())/1000));t=`${(s/60|0)}:${String(s%60).padStart(2,'0')}　`+t} $('r-pos').textContent=t }
function grid(box){ const ex=S.mode==='exam'; box.innerHTML=S.ids.map((id,i)=>{const a=S.a[id]||{},c=ex?(has(a)?'a':''):a.ok===1?'g':a.ok===0?'w0':a.sh?'a':'';return`<button data-j="${i}" class="${c}${i===S.i?' cur':''}" aria-label="第 ${i+1} 题${c==='g'?' 对':c==='w0'?' 错':''}" ${i===S.i?'aria-current="true"':''}>${i+1}</button>`}).join('')+(ex?`<button data-act="submit" style="grid-column:1/-1;border-color:var(--ink);font-family:inherit">交卷</button>`:'') }
const has=a=>Array.isArray(a.v)?a.v.some(x=>x&&x.trim()):!!a.v;
function judge(id,ok,say=true){ const a=S.a[id]||={}; a.sh=1;a.ok=ok; if(ok!=null)record(id,ok); saveS(); run(); 
  if(say&&ok!=null)$('live').textContent=ok?'答对了':'答错了，答案是 '+(byId[id].a||'见上方');
  if(ok===1&&C.auto){const at=S.i,s=S;setTimeout(()=>{if(S===s&&S.i===at&&!$('v-run').hidden)go(1)},750)} }
function go(d){ const n=S.i+d; if(n<0)return; if(n>=S.ids.length){S.mode==='exam'?ask():finish();return} S.i=n; saveS(); run(1) }
function finish(){ S.end=Date.now(); saveS(); location.hash='report' }
function ask(){ const un=S.ids.filter(i=>!has(S.a[i]||{})).length; open_('交卷',`<p style="margin-top:0">${un?`还有 ${un} 题没有作答，会按答错算。`:'全部答完了。'}现在交卷吗？</p><div class="jd"><button class="b p" data-act="doSubmit">交卷</button><button class="b" data-act="close">继续答题</button></div>`) }
function submit(){ clearInterval(clock); const any=S.ids.some(i=>has(S.a[i]||{})), record_=any?record:()=>{}; // 整场空白就不记进错题本
  for(const id of S.ids){const q=byId[id],a=S.a[id]||={};a.sh=1; if(q.k==='mc'){a.ok=mcOk(q,a.v)?1:0;record_(id,a.ok)} else if(!has(a)){delete a.v;a.ok=0;record_(id,0)} else if(q.k==='cloze'){a.v=q.b.map((_,i)=>a.v[i]||'');a.n=q.b.filter((b,i)=>good(q,i,a.v[i])).length;a.ok=a.n===q.b.length?1:0;record_(id,a.ok)} else if(q.b.every((b,i)=>good(q,i,a.v[i]||''))){a.ok=1;record_(id,1)} else if(q.sp){a.ok=0;record_(id,0)} else a.ok=null }
  S.end=Date.now(); if($('dlg').open)$('dlg').close(); saveS(); location.hash='report' }
function tick(){ clearInterval(clock); if(S?.mode==='exam'&&!S.end){clock=setInterval(()=>{if(S?.mode!=='exam'||S.end)return clearInterval(clock); if(Date.now()>=S.endAt)return submit(); if(!$('v-run').hidden)pos()},1000)} }

/* ---------- 成绩 ---------- */
function report(){ if(!S?.end){location.hash='home';return}
  const ex=S.mode==='exam', did=S.ids.filter(i=>ex||S.a[i]?.sh), ok=did.filter(i=>S.a[i].ok===1).length, wait=did.filter(i=>S.a[i].ok==null), bad=did.filter(i=>S.a[i].ok===0), n=did.length, mins=Math.max(1,Math.round((S.end-S.t)/60000)), pt=did.reduce((t,i)=>t+(S.a[i].ok===1?1:S.a[i].n?S.a[i].n/byId[i].b.length:0),0), sc=n?Math.round(100*(ex?pt:ok)/n):0;
  if(ex&&!wait.length&&!S.saved&&did.some(i=>S.a[i].v)){S.saved=1;saveS();P.ex.unshift({t:S.end,s:sc,r:ok,n,m:mins,b:C.sub});P.ex=P.ex.slice(0,40);save()}
  const g=GS().map(k=>{const a=did.filter(i=>byId[i].g===k);return[k,a.filter(i=>S.a[i].ok===1).length,a.length]}).filter(x=>x[2]);
  $('rep-b').innerHTML=`<div class="score"><strong>${ex?sc:`${ok}<span style="font-size:.5em"> / ${n}</span>`}</strong><p><b>${ex?`答对 ${ok} / ${n} 题`:`正确率 ${sc}%`}</b><br>用时 ${mins} 分钟${wait.length?`，还有 ${wait.length} 道题要你自己判`:''}${ex&&did.some(i=>S.a[i].n&&S.a[i].ok===0)?'<br>选词填空按答对的空数给分':''}</p></div>
  ${n?`<div class="bars">${g.map(([k,a,b])=>`<span>${META.groups[k][0]}</span><span class="pg"><i style="width:${100*a/b}%"></i></span><span class="n">${a}/${b}</span>`).join('')}</div>`:'<p>这次还没有做题。</p>'}
  <div class="row">${bad.length?`<button class="b p" data-act="again">重做这 ${bad.length} 道错题</button>`:''}<a class="b" style="display:inline-flex;align-items:center;text-decoration:none;color:inherit" href="#home">回首页</a></div>
  ${wait.length?`<h2 style="margin:26px 0 12px">自己判一下</h2><div class="list">${wait.map(i=>`<article class="q" data-id="${i}">${card(byId[i],S.a[i],'done')}</article>`).join('')}</div>`:''}
  ${bad.length?`<h2 style="margin:26px 0 12px">错题</h2><div class="list">${bad.map(i=>`<article class="q" data-id="${i}">${card(byId[i],S.a[i],'done')}</article>`).join('')}</div>`:''}` }

/* ---------- 考试设置 ---------- */
function examView(){ const hs=P.ex.filter(e=>(e.b||'dg')===C.sub); if(!$('ex-ch').childElementCount){ $('ex-mc').value=zy()?30:en()?20:my()?20:25; $('ex-fi').value=zy()?20:en()?8:my()?6:10; $('ex-min').value=zy()?30:60; $('ex-lg').textContent='考哪些'+SUB[C.sub].unit; $('ex-mcl').textContent=my()?'选择/判断题数':'选择题数'; $('ex-fl').textContent=zy()?'看中写英题数':en()?'填空和翻译题数':my()?'简答/论述题数':'填空题数'; const m=Q.filter(q=>q.k==='mc'&&!q.dup).length; $('ex-mc').max=m; $('ex-fi').max=Q.filter(q=>q.k!=='mc'&&!q.dup).length; $('ex-ch').innerHTML=GS().map(g=>`<label class="ck"><input type="checkbox" id="ex-${g}" value="${g}" checked>${META.groups[g][0]} ${META.groups[g][1]}</label>`).join('') }
  const run_=S?.mode==='exam'&&!S.end; $('ex-msg').innerHTML=run_?'有一场考试还没交卷，<a href="#run" style="color:var(--blue)">继续考试</a>。重新开始会作废它。':'';
  $('ex-hist').innerHTML=hs.length?`<h2 style="font-size:20px;margin:26px 0 6px">考过 ${hs.length} 次</h2><ul class="hist">${hs.map(e=>{const d=new Date(e.t);return`<li><b>${e.s}</b><span>答对 ${e.r}/${e.n}，用时 ${e.m} 分钟，${d.getMonth()+1} 月 ${d.getDate()} 日<span class="pg"><i style="width:${e.s}%"></i></span></span></li>`}).join('')}</ul>`:'' }
$('ex-form').onsubmit=e=>{ e.preventDefault(); const gs=new Set([...document.querySelectorAll('#ex-ch input:checked')].map(x=>x.value)); const used=new Set(); /* 单词：同一个词只考一次 */ const pick=(k,n)=>{ // 各章轮流抽，保证分布均匀
    const by=[...gs].map(g=>shuffle(Q.filter(q=>q.g===g&&(k==='mc')===(q.k==='mc')&&!q.dup))); const o=[]; let left=shuffle(by.filter(a=>a.length)); while(o.length<n&&left.length){for(const a of left){if(o.length>=n)break; const q=a.pop(); if(q.y){if(used.has(q.n))continue;used.add(q.n)} o.push(q)} left=left.filter(a=>a.length)} return o.sort((a,b)=>Q.indexOf(a)-Q.indexOf(b)).map(q=>q.id)};
  const lim=(i,a,b)=>Math.min(b,Math.max(a,Math.round(+$(i).value||0))); const ids=[...pick('mc',lim('ex-mc',0,215)),...pick('fill',lim('ex-fi',0,90))];
  if(!ids.length){$('ex-msg').textContent=gs.size?'题数不能都是 0。':'至少选一组。';return}
  start(ids,'模拟考试','exam',{endAt:Date.now()+lim('ex-min',5,240)*60000}); };

/* ---------- 题库 ---------- */
let shown=20, hits=[], bkMode=null;
function bank(mode){ if(mode!==bkMode||!$('bk-g').childElementCount){bkMode=mode;shown=20;
    $('bk-g').innerHTML=`<option value="">全部${SUB[C.sub].unit}</option>`+GS().map(g=>`<option value="${g}">${META.groups[g][0]}</option>`).join('');
    $('bk-k').innerHTML='<option value="">全部题型</option>'+Object.entries(SUB[C.sub].ty).map(([v,t])=>`<option value="${v}">${t}</option>`).join('');
    $('bk-s').placeholder=zy()?'搜单词，例如 torque 或 扭矩':en()?'搜题目，例如 residence':my()?'搜题目，例如 剩余价值':'搜题目，例如 稳压管';
    $('bk-r').innerHTML=ranges().map(([v,t])=>`<option value="${v}">${v?t:'全部范围'}</option>`).join('');
    $('bk-r').value=mode; $('bk-k').value='';$('bk-s').value='' }
  $('bk-t').textContent=mode==='wrong'?'错题本':mode==='doubt'?'答案存疑的题':'题库';
  $('bk-sub').textContent=mode==='wrong'?'答错的题都在这里。连续答对 2 次会自动移出，也可以手动移出。':mode==='doubt'?'这几题复核后与原答案对不上，或者不止一个选项成立。做题时两种答案都判对。':'可以搜索、筛选，直接对着答案背；勾上“先遮住答案”就能自测。';
  listBank() }
function listBank(){ const t=$('bk-s').value.trim().toLowerCase(), w=t.split(/\s+/).filter(Boolean);
  const byWord=zy()&&!$('bk-k').value&&!$('bk-r').value; // 不筛选时每个词只列一次
  hits=pool($('bk-g').value,byWord?'ec':$('bk-k').value,$('bk-r').value).filter(q=>w.every(x=>(q.tx+' '+(q.o||[]).join(' ').replace(/<[^>]+>/g,'')).toLowerCase().includes(x)));
  $('bk-n').textContent=hits.length?`共 ${hits.length} ${byWord?'个词':'题'}`:($('bk-r').value==='wrong'&&!t?'还没有错题。':$('bk-r').value==='fav'&&!t?'还没有收藏。':'没有符合条件的题。'); $('bk-go').hidden=!hits.length;
  const m=$('bk-hide').checked?'mask':'key'; $('bk-list').innerHTML=hits.slice(0,shown).map(q=>`<article class="q" data-id="${q.id}">${card(q,{},m)}</article>`).join(''); $('bk-more').hidden=hits.length<=shown }
for(const i of['bk-g','bk-k','bk-r','bk-hide'])$(i).onchange=()=>{shown=20;listBank()};
let st_=0; $('bk-s').oninput=()=>{clearTimeout(st_);st_=setTimeout(()=>{shown=20;listBank()},160)};
$('bk-more').onclick=()=>{ const m=$('bk-hide').checked?'mask':'key'; $('bk-list').insertAdjacentHTML('beforeend',hits.slice(shown,shown+20).map(q=>`<article class="q" data-id="${q.id}">${card(q,{},m)}</article>`).join('')); shown+=20; $('bk-more').hidden=hits.length<=shown };
$('bk-go').onclick=()=>start(hits.map(q=>q.id),$('bk-t').textContent+($('bk-s').value.trim()?' · '+$('bk-s').value.trim():''));

/* ---------- 小抄 ---------- */
const wlist=g=>`<div class="vl">${META.words[g].map(([w,ph,pos,z,sen,sz,tip,t])=>`<article><div><span class="wd e_">${w}</span> <button type="button" class="say" data-act="say" data-t="${esc(t)}" aria-label="朗读 ${esc(w)}">朗读</button><br><span class="phn">${ph}</span></div><div><b class="z_">${pos} ${z}</b><br><span class="tip">${tip}</span></div><div><span lang="en">${sen}</span><br><span class="tip z_">${sz}</span></div></article>`).join('')}</div>`;
const sheet=g=>zy()?wlist(g):`<dl class="sh">${META.sheets[g].map(([a,b,c])=>`<div><dt>${a}</dt><dd class="f">${b}</dd><dd class="e">${c}</dd></div>`).join('')}</dl>`;

/* ---------- 背诵模式 ---------- */
const reciteItems=sub=>{
  if(sub==='my')return DATA.my.list.filter(q=>q.k==='qa').map(q=>({id:q.id,g:q.g,group:DATA.my.groups[q.g][0],q:q.s.replace(/<br>\s*<i class="blank"><\/i>/g,'').replace(/<i class="blank"><\/i>/g,'').trim(),a:q.b[0].d,tip:q.x,kind:'my'}));
  if(sub==='zy'){ const out=[]; for(const[g,arr]of Object.entries(DATA.zy.words))arr.forEach((w,i)=>out.push({id:g+'-'+i,g,group:DATA.zy.groups[g][0],word:w[0],ph:w[1],pos:w[2],zh:w[3],sen:w[4],sz:w[5],tip:w[6],tts:w[7],kind:'zy'})); return out }
  return [];
};
function recite(){
  const sub=C.sub;
  if(sub!=='my'&&sub!=='zy'){ $('rc-title').textContent='背诵'; $('rc-sub').textContent='背诵功能支持马原和专业外语，点击下面按钮或切换顶部科目。'; $('rc-pick').hidden=false; $('rc-wrap').hidden=true; return }
  $('rc-pick').hidden=true; $('rc-wrap').hidden=false;
  const isMy=sub==='my';
  $('rc-title').textContent=isMy?'马原提纲背诵':'专业外语单词背诵';
  $('rc-sub').textContent=isMy?'提纲共 51 个要点：先自己回忆，再点“显示答案”对照；标记“记住了”后会保存在本机。':'必背单词共 109 个：看英文想中文，或切换“看中文想英文”；可朗读、看例句，记住状态保存在本机。';
  $('rc-dir').style.display=isMy?'none':'';
  if(RV.sub!==sub){ RV.sub=sub; RV.g=''; RV.f=''; RV.dir='e2c'; RV.rand=0; RV.idx=0; RV.show=false; RV.items=[]; RV.key=''; $('rc-f').value=''; $('rc-dir').value='e2c'; $('rc-rand').checked=false }
  const items=reciteItems(sub);
  const gs=Object.keys(DATA[sub].groups).filter(g=>items.some(x=>x.g===g));
  const gsel=$('rc-g'), old=RV.g;
  gsel.innerHTML='<option value="">全部分组</option>'+gs.map(g=>`<option value="${g}">${esc(DATA[sub].groups[g][0])}（${items.filter(x=>x.g===g).length}）</option>`).join('');
  gsel.value=gs.includes(old)?old:''; RV.g=gsel.value;
  const key=[sub,RV.g,RV.f,RV.rand].join('|');
  if(RV.key!==key){ RV.key=key; reciteLoad() } else reciteCard();
}
function reciteLoad(){
  const sub=C.sub; if(sub!=='my'&&sub!=='zy')return;
  let a=reciteItems(sub).filter(x=>(!RV.g||x.g===RV.g)&&(RV.f===''||(RV.f==='1'?R[sub][x.id]===1:R[sub][x.id]!==1)));
  if(RV.rand)a=shuffle(a);
  RV.items=a; RV.idx=0; RV.show=false; reciteCard();
}
function reciteCard(){
  const sub=C.sub; if(sub!=='my'&&sub!=='zy')return;
  const all=reciteItems(sub), items=RV.items||[], n=items.length;
  const knownAll=all.filter(x=>R[sub][x.id]===1).length;
  const group=RV.g?DATA[sub].groups[RV.g][0]:'全部分组';
  const ft=RV.f==='1'?'已记住':RV.f==='0'?'还没记住':'';
  $('rc-stat').innerHTML=`已记住 ${knownAll} / ${all.length}${RV.g||RV.f?`　当前筛选：${esc(group)}${ft?' · '+ft:''}，共 ${n} 张`:''}`;
  $('rc-pos').textContent=n?`${RV.idx+1} / ${n}`:'0 / 0';
  const card=$('rc-card');
  if(!n){ card.innerHTML=`<div class="rc-empty">${RV.f==='1'?'还没有标记“记住了”的卡片。':'没有符合条件的卡片。'}</div>`; for(const id of ['rc-show','rc-again','rc-known','rc-prev','rc-next'])$(id).disabled=true; return }
  for(const id of ['rc-show','rc-again','rc-known','rc-prev','rc-next'])$(id).disabled=false;
  RV.idx=Math.min(Math.max(0,RV.idx),n-1);
  const it=items[RV.idx], st=R[sub][it.id];
  $('rc-show').textContent=RV.show?'隐藏答案':'显示答案';
  $('rc-known').textContent=st===1?'✓ 已记住':'✓ 记住了';
  const knownTag=`${esc(it.group)}${st===1?' · 已记住':st===0?' · 还没记住':''}`;
  if(sub==='my'){
    card.innerHTML=`<div class="rc-tag">${knownTag}</div><div class="rc-q">${esc(it.q)}</div>`+
      (RV.show?`<div class="rc-div"></div><div class="rc-a">${esc(it.a)}</div>${it.tip?`<p class="tip">提示：${esc(it.tip)}</p>`:''}`:'<div class="rc-hint">先在心里回忆一遍，再点“显示答案”对照</div>');
  } else {
    const sayBtn=`<button type="button" class="say" data-act="say" data-t="${esc(it.tts)}">朗读</button>`;
    const ex=`<div class="rc-ex"><span lang="en">${it.sen}</span> ${sayBtn}<br><span class="tip">${esc(it.sz)}</span></div>`;
    if(RV.dir==='c2e'){
      if(!RV.show)card.innerHTML=`<div class="rc-tag">${knownTag}</div><div class="rc-mean">${esc(it.pos)} ${esc(it.zh)}</div><div class="rc-hint">想一想英文怎么说，再点“显示答案”</div>`;
      else card.innerHTML=`<div class="rc-tag">${knownTag}</div><div class="rc-mean">${esc(it.pos)} ${esc(it.zh)}</div><div class="rc-div"></div><div class="rc-word">${esc(it.word)} <span class="phn">${esc(it.ph)}</span></div><div>${sayBtn}</div>${ex}${it.tip?`<p class="tip">提示：${esc(it.tip)}</p>`:''}`;
    } else {
      if(!RV.show)card.innerHTML=`<div class="rc-tag">${knownTag}</div><div class="rc-word">${esc(it.word)}</div><div class="phn">${esc(it.ph)}</div><div>${sayBtn}</div><div class="rc-hint">想一想中文意思，再点“显示答案”</div>`;
      else card.innerHTML=`<div class="rc-tag">${knownTag}</div><div class="rc-word">${esc(it.word)} <span class="phn">${esc(it.ph)}</span></div><div><b class="rc-mean">${esc(it.pos)} ${esc(it.zh)}</b></div><div class="rc-div"></div>${ex}${it.tip?`<p class="tip">提示：${esc(it.tip)}</p>`:''}`;
    }
  }
}
function reciteGo(d){ const n=RV.items.length; if(!n)return; RV.idx=(RV.idx+d+n)%n; RV.show=false; reciteCard() }
function reciteMark(v){ const sub=C.sub, it=RV.items[RV.idx]; if(!it)return; R[sub][it.id]=v; keep(RKEY,R); reciteGo(1) }
$('rc-prev').onclick=()=>reciteGo(-1); $('rc-next').onclick=()=>reciteGo(1);
$('rc-show').onclick=()=>{RV.show=!RV.show;reciteCard()};
$('rc-known').onclick=()=>reciteMark(1); $('rc-again').onclick=()=>reciteMark(0);
$('rc-card').onclick=e=>{if(e.target.closest('button'))return; RV.show=!RV.show; reciteCard()};
$('rc-g').onchange=e=>{RV.g=e.target.value;RV.key='';recite()};
$('rc-f').onchange=e=>{RV.f=e.target.value;RV.key='';recite()};
$('rc-rand').onchange=e=>{RV.rand=e.target.checked?1:0;RV.key='';recite()};
$('rc-dir').onchange=e=>{RV.dir=e.target.value;RV.show=false;reciteCard()};
document.querySelectorAll('[data-rec-sub]').forEach(b=>b.onclick=()=>setSub(b.dataset.recSub,1));
addEventListener('keydown',e=>{ if($('v-recite').hidden||$('dlg').open||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return; if(e.key===' '){e.preventDefault();RV.show=!RV.show;reciteCard()} else if(e.key==='ArrowRight')reciteGo(1); else if(e.key==='ArrowLeft')reciteGo(-1); });
function open_(t,h){ $('dlg-t').textContent=t; $('dlg-b').innerHTML=h; if(!$('dlg').open)$('dlg').showModal(); $('dlg').scrollTop=0 }
function say(t,b){ const sy=window.speechSynthesis; if(!sy)return; sy.cancel(); const u=new SpeechSynthesisUtterance(t), v=sy.getVoices(); u.lang='en-GB'; u.rate=.9; u.voice=v.find(x=>/en[-_]GB/i.test(x.lang))||v.find(x=>/^en/i.test(x.lang))||null; u.onerror=e=>{if(!/cancel|interrupt/.test(e.error||'')){b.textContent='读不出';b.title='这台设备没有英文语音'}}; sy.speak(u) }
if(!window.speechSynthesis)el.dataset.mute='1';
$('dlg-x').onclick=()=>$('dlg').close(); $('dlg').onclick=e=>{if(e.target===$('dlg'))$('dlg').close()};

/* ---------- 事件 ---------- */
$('v-home').addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b)return;
  if(b.dataset.k){const v=b.dataset.v;C[b.dataset.k]=b.dataset.k==='rand'?+v:v;keep(CKEY,C);home();document.querySelector(`#set [data-k="${b.dataset.k}"][data-v="${v}"]`)?.focus()}
  else if('g'in b.dataset)startPool(b.dataset.g,C.k,C.r,C.rand)
  else if(b.id==='go-rand')startPool('',C.k,C.r,1,20)
  else if(b.id==='go-cont')b.dataset.c?location.hash='run':startPool('',C.k,'new',C.rand)
  else if(b.id==='reset')open_('清空进度','<p style="margin-top:0">会删掉'+SUB[C.sub].n+'的做题记录、错题本、收藏和考试成绩，不能恢复。其他科不受影响。</p><div class="jd"><button class="b p" data-act="wipe">清空</button><button class="b" data-act="close">不清了</button></div>') });
$('v-home').addEventListener('change',e=>{if(e.target.id==='c-auto'){C.auto=e.target.checked?1:0;keep(CKEY,C)}});
document.addEventListener('click',e=>{ const b=e.target.closest('[data-act],[data-j],[data-o]'); if(!b)return; const A=b.dataset.act, inRun=b.closest('#r-q'), cur=S?.ids[S.i];
  if(b.dataset.o&&inRun){ const a=S.a[cur]||={}; if(S.mode==='exam'){a.v=a.v===b.dataset.o?undefined:b.dataset.o;saveS();run();document.querySelector(`#r-q [data-o="${b.dataset.o}"]`)?.focus();return} if(a.sh)return; a.v=b.dataset.o; judge(cur,mcOk(byId[cur],a.v)?1:0); $('r-next').focus({preventScroll:true}) }
  else if(b.dataset.j){ S.i=+b.dataset.j; saveS(); if($('dlg').open)$('dlg').close(); run(1) }
  else if(A==='say')say(b.dataset.t,b);
  else if(A==='reveal'){ const a=S.a[cur]||={}; judge(cur,null) }
  else if(A==='right'||A==='wrong'){ const id=inRun?cur:b.closest('[data-id]').dataset.id, ok=A==='right'?1:0; if(inRun){judge(id,ok);$('r-next').focus({preventScroll:true})} else {S.a[id].ok=ok;record(id,ok);saveS();report()} }
  else if(A==='fav'){ fav(b.dataset.id); b.textContent=rec(b.dataset.id)[5]?'取消收藏':'收藏这题'; if(inRun)run() }
  else if(A==='unwrong'){ const r=[...rec(b.dataset.id)]; r[4]=0;r[6]=Date.now();P.q[b.dataset.id]=r;save(); if(inRun)run(); else if(!$('v-bank').hidden&&$('bk-r').value==='wrong')listBank(); else b.remove() }
  else if(A==='unmask'){ const q=byId[b.dataset.id]; b.closest('.q').innerHTML=card(q,{},'key') }
  else if(A==='submit')ask(); else if(A==='doSubmit')submit(); else if(A==='close')$('dlg').close();
  else if(A==='again')start(S.ids.filter(i=>S.a[i]?.ok===0),'重做错题');
  else if(A==='wipe'){ const t=Date.now(); P.x[C.sub]=t; Q.forEach(q=>{if(P.q[q.id])P.q[q.id]=[0,0,0,0,0,0,t]}); P.ex=P.ex.filter(e=>(e.b||'dg')!==C.sub); if(R[C.sub]){R[C.sub]={};keep(RKEY,R)} S=null; saveS(); save(); $('dlg').close(); home() } });
$('r-q').addEventListener('input',e=>{ if(e.target.dataset.i==null)return; const id=S.ids[S.i],a=S.a[id]||={}; a.v||=[]; a.v[+e.target.dataset.i]=e.target.value; saveS(); if(e.target.tagName==='SELECT')$('r-q').querySelectorAll('[data-w]').forEach(x=>x.classList.toggle('u',a.v.includes(x.dataset.w))) });
$('r-q').addEventListener('submit',e=>{ e.preventDefault(); const id=S.ids[S.i],q=byId[id],a=S.a[id]||={}; if(S.mode==='exam')return go(1); a.v=q.b.map((_,i)=>$(`f-${id}-${i}`).value); if(!has(a)){$(`f-${id}-0`).focus();return} if(q.k==='cloze'){a.n=q.b.filter((b,i)=>good(q,i,a.v[i])).length;judge(id,a.n===q.b.length?1:0)} else judge(id,q.b.every((b,i)=>good(q,i,a.v[i]))?1:q.sp?0:null); if(a.ok===1)$('r-next').focus({preventScroll:true}) });
document.querySelector('.subs').onclick=e=>{const b=e.target.closest('[data-sub-btn]');if(b&&b.dataset.subBtn!==C.sub)setSub(b.dataset.subBtn,1)};
$('export').onclick=()=>{ const d=new Date(),pad=n=>String(n).padStart(2,'0'); const blob=new Blob([JSON.stringify({...P,recite:R})],{type:'application/json'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=`刷题进度-${d.getFullYear()}${pad(d.getMonth()+1)}${pad(d.getDate())}.json`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),1000) };
$('import').onclick=()=>$('imp-file').click();
$('imp-file').onchange=e=>{ const f=e.target.files?.[0]; if(!f)return; const r=new FileReader(); r.onload=()=>{ try{ const d=JSON.parse(String(r.result)); if(!d||typeof d!=='object'||!d.q) throw 0; const ch=merge(d); if(d.recite&&typeof d.recite==='object'){ for(const sub of ['my','zy']) if(d.recite[sub]&&typeof d.recite[sub]==='object'){ R[sub]||={}; for(const [id,v] of Object.entries(d.recite[sub])) if(v===0||v===1) R[sub][id]=v } keep(RKEY,R) } keep(KEY,P); save(); home(); open_('导入完成',ch?'<p style="margin-top:0">已把导入文件里的记录合并到当前进度：同一道题保留时间更新的记录。</p>':'<p style="margin-top:0">文件读取成功，但没有比当前进度更新的记录。</p>'); }catch{ open_('导入失败','<p style="margin-top:0">请选择从本页面导出的进度 JSON 文件。</p>'); } e.target.value='' }; r.readAsText(f) };
$('sh-b').onchange=e=>{ if(!/^h[ze]$/.test(e.target.id))return; $('sh-b').classList.toggle('m'+e.target.id[1],e.target.checked); $('sh-b').querySelectorAll('.o').forEach(x=>x.classList.remove('o')) };
$('sh-b').addEventListener('click',e=>{const t=e.target.closest('.z_,.e_');if(t)t.classList.toggle('o')});
$('r-prev').onclick=()=>go(-1); $('r-next').onclick=()=>go(1);
$('r-back').onclick=()=>{ if(S.mode!=='exam'&&S.ids.some(i=>S.a[i]?.sh))finish(); else location.hash='home' };
$('r-fav').onclick=()=>{fav(S.ids[S.i]);run()};
$('r-card').onclick=()=>{open_('题号','<div class="gd" id="d-grid"></div>');grid($('d-grid'))};
$('r-sheet').onclick=()=>{const g=byId[S.ids[S.i]].g;open_(META.groups[g][0]+(zy()?' 单词表':' 小抄'),sheet(g))};
addEventListener('keydown',e=>{ if($('v-run').hidden||$('dlg').open||e.ctrlKey||e.metaKey||e.altKey||/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return; const k=e.key.toUpperCase(), o='ABCD'.includes(k)?k:'ABCD'['1234'.indexOf(k)];
  if(o&&k.length===1){document.querySelector(`#r-q [data-o="${o}"]:not(:disabled)`)?.click()} else if(k==='ARROWRIGHT')go(1); else if(k==='ARROWLEFT')go(-1); else if(k==='S')$('r-fav').click(); else if(k==='R')$('r-q').querySelector('.say')?.click(); else if(k==='ENTER'&&!/BUTTON|A/.test(e.target.tagName))go(1) });

/* ---------- 路由与启动 ---------- */
const V=['home','run','exam','report','bank','sheet','recite'];
function route(){ let h=location.hash.slice(1)||'home'; const m={wrong:'wrong',doubt:'doubt',bank:''}; let v=h in m?'bank':V.includes(h)?h:'home';
  if(v==='run'&&(!S||S.end))v='home'; if(v==='report'&&!S?.end)v='home';
  for(const x of V)$('v-'+x).hidden=x!==v;
  document.querySelectorAll('.top nav a').forEach(a=>{const t=a.hash.slice(1);(t===h||(t===(S?.mode==='exam'?'exam':'home')&&(v==='run'||v==='report'))||(t==='home'&&v==='home'))?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
  if(v==='home')home(); if(v==='run'){run();tick()} if(v==='exam')examView(); if(v==='report')report(); if(v==='bank')bank(h==='bank'?'':h);
  if(v==='recite')recite();
  if(v==='sheet'&&!$('sh-b').childElementCount)$('sh-b').innerHTML=(zy()?'<div class="row"><label class="ck"><input type="checkbox" id="hz">遮住中文</label><label class="ck"><input type="checkbox" id="he">遮住英文单词</label><span class="tip">点一下遮住的地方就能看</span></div>':'')+GS().map(g=>`<h3 class="shh">${META.groups[g][0]} ${META.groups[g][1]}</h3>${sheet(g)}`).join('');
  scrollTo(0,0) }
async function boot(d){ try{
    await Promise.all(Object.entries(SUB).map(async([k,s])=>{const b=await loadFile(s.file);DATA[k]={...b[0],list:b.slice(1)};DATA[k].list.forEach(q=>{byId[q.id]=q;if(!q.x){const e=byId[`w-${q.n}-e`];q.x=e.x;q.tx=e.tx}})}));
  }catch(e){ $('load').textContent='题库没有载入成功，请刷新页面再试。'; return }
  Object.assign(C,read(CKEY,{})); if(d?.sub)C.sub=d.sub; R=read(RKEY,{})||{}; R.my=R.my||{}; R.zy=R.zy||{}; setSub(C.sub); merge(read(KEY,null)); const s=d?.S??read(skey(),null); if(s?.ids?.length&&s.ids.every(i=>byId[i]))S=s;
  if(d?.h&&!location.hash)history.replaceState(null,'',d.h);
  $('load').hidden=true; addEventListener('hashchange',route); route(); tick();
  loadFile('figs.json').then(f=>{FIG=Object.fromEntries(f.map(x=>[x.id,x.b]));paint()}).catch(()=>{$('live').textContent='电路图没有载入成功，请刷新页面。'});
  /* 进度只保存在本机 localStorage，不做云端同步 */ }
window.claude?.hot?.snapshot?.(()=>({S,h:location.hash,sub:C.sub}));
window.claude?.hot?.ready?window.claude.hot.ready(boot):boot(window.claude?.hot?.data??{});
}
