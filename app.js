'use strict';
const $=s=>document.querySelector(s), root=$('#main'), dialog=$('#modal');
const chapters={1:'绪论与测量原理',2:'静态特性与标定',3:'弹性敏感元件',5:'应变式传感器',6:'压阻式传感器',7:'热电式传感器',8:'电容式传感器',9:'变磁路式传感器',11:'谐振式传感器'};
const qs=[...BANK,...drawings].sort((a,b)=>a.ch-b.ch), by=new Map(qs.map(q=>[q.id,q]));
const types=['全部','单选','判断','填空','计算','简答','识图'];
const scopes=['全部题目','核心考点','尚未练习','待重练','到期复习','我的收藏'];
const navs=['练习','背诵','错题','学情'], key='sensor-room-v1', themeKey='sensor-room-theme', letters='ABCD', wait=[1,2,4,7];
function esc(s){return String(s??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))}
const rich=s=>esc(s).replace(/\n/g,'<br>');
const fmtAns=q=>q.id.startsWith('F')?prettyMath(q.a):rich(q.a);
function button(action,label,cls='',extra=''){return `<button data-go="${esc(action)}" class="${cls}" ${extra}>${label}</button>`}
const go=(a,t,cls='primary')=>button(a,t+icon('arrow'),cls);
const fresh=()=>({v:1,log:[],stars:{},round:null});
const defaults=()=>({ch:0,scope:scopes[0],type:'全部',n:10,random:true,word:''});
let state=fresh(), stats={}, f=defaults(), screen='练习',mode='练习',pool=[],stale=false, timer, saveTimer, examTick;
function toast(s){
 const msg=$('#notice');msg.textContent=s;msg.hidden=false;
 clearTimeout(timer);timer=setTimeout(()=>msg.hidden=true,2600)
}
function warn(s){$('#warn').textContent=s;$('#warn').hidden=false}
function isDark(){return document.documentElement.dataset.theme==='dark'}
function paintThemeBtn(){
 const btn=$('#themeBtn');if(!btn)return;
 const dark=isDark();
 btn.innerHTML=icon(dark?'sun':'moon',18);
 btn.setAttribute('aria-label',dark?'切换到浅色主题':'切换到深色主题');
 btn.title=dark?'切换到浅色主题':'切换到深色主题';
 const meta=$('#themeColor');if(meta)meta.content=dark?'#121c19':'#f7f7f1';
}
function toggleTheme(){
 const next=isDark()?'light':'dark';
 if(next==='dark')document.documentElement.dataset.theme='dark';
 else delete document.documentElement.dataset.theme;
 try{localStorage.setItem(themeKey,next)}catch{}
 paintThemeBtn()
}
function save(){
 clearTimeout(saveTimer);saveTimer=null;
 if(stale)return;
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{warn('浏览器无法写入存档，刷新前请先导出。')}
}
function saveSoon(){
 if(stale)return;
 clearTimeout(saveTimer);
 saveTimer=setTimeout(save,300)
}
function valid(s){
 if(!s||s.v!==1||!Array.isArray(s.log)||!s.stars||typeof s.stars!=='object'||Array.isArray(s.stars))return false;
 if(!s.log.every(x=>x&&by.has(x.id)&&typeof x.ok==='boolean'&&Number.isSafeInteger(x.time)&&x.time>0&&x.time<1e14&&typeof x.user==='string'&&['背诵','练习','模考'].includes(x.mode)))return false;
 if(!Object.entries(s.stars).every(([id,v])=>by.has(id)&&typeof v==='boolean'))return false;
 let r=s.round;if(r===null)return true;
 if(!r||!Array.isArray(r.ids)||!r.ids.length||new Set(r.ids).size!==r.ids.length||!Number.isInteger(r.i)||r.i<0||r.i>=r.ids.length||!['练习','背诵','模考'].includes(r.mode)||!r.work||typeof r.work!=='object'||Array.isArray(r.work))return false;
 if(r.limit!==undefined&&(!Number.isInteger(r.limit)||r.limit<0||r.limit>600))return false;
 if(r.startedAt!==undefined&&(!Number.isSafeInteger(r.startedAt)||r.startedAt<=0))return false;
 if(r.finishedAt!==undefined&&(!Number.isSafeInteger(r.finishedAt)||r.finishedAt<=0))return false;
 if(r.elapsedMs!==undefined&&(!Number.isSafeInteger(r.elapsedMs)||r.elapsedMs<0))return false;
 if(r.resumedAt!==undefined&&(!Number.isSafeInteger(r.resumedAt)||r.resumedAt<=0))return false;
 if(r.submitted!==undefined&&typeof r.submitted!=='boolean')return false;
 return r.ids.every(id=>{
  const q=by.get(id),w=r.work[id];
  if(typeof id!=='string'||!q||!w||!!q.options!==!!w.order||typeof w.user!=='string'||(w.ok!==undefined&&typeof w.ok!=='boolean')||(w.open!==undefined&&typeof w.open!=='boolean')||(w.figOpen!==undefined&&typeof w.figOpen!=='boolean')||(w.time!==undefined&&(!Number.isSafeInteger(w.time)||w.time<=0)))return false;
  if(w.order&&(!q.options||!Array.isArray(w.order)||w.order.length!==q.options.length||new Set(w.order).size!==q.options.length||!w.order.every(v=>q.options.includes(v))))return false;
  return true
 })
}
try{
 let saved=JSON.parse(localStorage.getItem(key));if(saved){if(!valid(saved))throw Error();state=saved}
}catch{warn('无法载入已有存档，请检查浏览器存储设置。当前练习仅在本页保留，可手动导出。');stale=true}
window.addEventListener('storage',e=>{
 if(e.key===key&&e.newValue!==JSON.stringify(state)){
  stale=true;warn('另一个标签页更改了进度。本页暂停写入，请刷新后继续。')
 }
});
function indexLog(){
 stats={};
 for(const x of state.log){
  const prev=stats[x.id],level=x.ok?Math.min(4,(prev?.level||0)+1):0;
  stats[x.id]={...x,level,n:(prev?.n||0)+1,due:x.time+(x.ok?86400000*wait[level-1]:600000)}
 }
}
function matches(q,scope){
 const rec=stats[q.id];
 switch(scope){
 case '核心考点':return q.core;
 case '尚未练习':return !rec;
 case '待重练':return rec?.ok===false;
 case '到期复习':return rec&&rec.due<=Date.now();
 case '我的收藏':return state.stars[q.id];
 default:return true
 }
}
const count=s=>qs.filter(q=>matches(q,s)).length;
const nowQ=()=>by.get(state.round.ids[state.round.i]);
const work=()=>state.round.work[nowQ().id];
const done=r=>r.ids.filter(id=>r.work[id].ok!==undefined).length;
const filled=r=>r.ids.filter(id=>r.work[id].user.trim()!=='').length;
const isExamLive=r=>!!(r&&r.mode==='模考'&&!r.submitted);
const isRoundFinished=r=>!!(r&&done(r)===r.ids.length&&(r.mode!=='模考'||r.submitted));
function fmtClock(ms){
 const neg=ms<0,sec=Math.floor(Math.abs(ms)/1000),m=Math.floor(sec/60),s=sec%60;
 return (neg?'+':'')+String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')
}
function examElapsed(r){
 if(!r)return 0;
 if(r.elapsedMs!==undefined)return r.elapsedMs+(r.resumedAt?Math.max(0,Date.now()-r.resumedAt):0);
 return r.startedAt?Math.max(0,(r.finishedAt||Date.now())-r.startedAt):0
}
function pauseExamTimer(r){
 if(isExamLive(r)&&r.resumedAt){r.elapsedMs=examElapsed(r);delete r.resumedAt}
}
function resumeExamTimer(r){
 if(isExamLive(r)&&!r.resumedAt){
  if(r.elapsedMs===undefined)r.elapsedMs=r.startedAt?Math.max(0,Date.now()-r.startedAt):0;
  r.resumedAt=Date.now()
 }
}
function stopExamTick(){if(examTick){clearInterval(examTick);examTick=null}}
function syncExamClock(){
 const r=state.round,el=$('#examClock');
 if(!isExamLive(r)||!el)return stopExamTick();
 const elapsed=examElapsed(r);
 if(r.limit){
  const rem=r.limit*60000-elapsed;
  el.textContent=rem>=0?'剩余 '+fmtClock(rem):'已超时 '+fmtClock(-rem);
  el.closest('.examBar')?.classList.toggle('over',rem<0)
 }else el.textContent='已用 '+fmtClock(elapsed)
}
function shuffled(a){
 let b=a.slice();
 for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}
 return b
}
function modal(title,body,wide=false){
 $('#inside').innerHTML=`<div class="between modalHead"><h2 id="dTitle">${title}</h2>${button('close',icon('x',21),'square','aria-label="关闭"')}</div><div class="modalBody">${body}</div>`;
 dialog.classList.toggle('wide',wide);if(!dialog.open)dialog.showModal();
 dialog.scrollTop=0
}
function render(tab,html,narrow=false,inRound=false){
 stopExamTick();
 screen=tab;root.className=narrow?'small':'';
 document.body.classList.toggle('in-round',inRound);
 $('#tabs').innerHTML=navs.map(t=>button(t,t,tab===t?'on':'',tab===t?'aria-current="page"':'')).join('');
 root.innerHTML=html;window.scrollTo(0,0);
 if(inRound&&isExamLive(state.round)){syncExamClock();examTick=setInterval(syncExamClock,1000)}
}
const fmtUnit=q=>q.unit&&q.unit!=='无量纲'?' '+q.unit:'';
function syncHash(h){
 const next=h?'#'+h:'',url=location.pathname+location.search+next;
 if(location.hash!==next){try{history.replaceState(null,'',url)}catch{}}
}
function homeHash(tab){
 if(tab==='背诵')return 'cards';
 if(tab==='错题')return 'mistakes';
 if(tab==='学情')return 'stats';
 if(f.scope==='全部题目'&&!f.word){
  if(f.ch===0&&f.type==='识图')return 'figures';
  if(f.ch===2&&f.type==='计算')return 'calibration';
 }
 return ''
}
function openHome(tab='练习',reset=true){
 if(isExamLive(state.round)&&state.round.resumedAt){pauseExamTimer(state.round);save()}
 if(reset)f=defaults();
 if(tab==='学情'){syncHash('stats');return report()}
 if(tab==='错题')f.scope='待重练';
 mode=tab==='背诵'?'背诵':'练习';
 if(tab==='背诵'&&reset)f.scope='核心考点';
 syncHash(homeHash(tab));
 const r=state.round, wrong=count('待重练'),due=count('到期复习'),n=Object.keys(stats).length;
 const recite=mode==='背诵',mistake=tab==='错题';
 const special=[
 ['clock','闭卷模考','定时不看解析，交卷统一复盘','exam'],
 ['calc','标定计算','参考直线、误差与重复性','standard'],
 ['layers','结构识图','看图辨部件，讲转换过程','drawing'],
 ['book','公式速查','按章节回顾公式和适用条件','formula'],
 ['bookmark','我的收藏',count('我的收藏')+' 题已收藏','stars']
 ];
 const headline=mistake?'错题重练':recite?'闭卷背诵':'期末练习';
 const note=mistake?'独立答对后，题目自动移出错题本。':recite?'先口述，再翻卡核对。给自己的回忆打个分。':'';
 const hasCarry=!!(r&&!isRoundFinished(r));
 const sameCarry=hasCarry&&!mistake&&(r.mode===mode||(r.mode==='模考'&&tab==='练习'));
 const carryProg=r?(isExamLive(r)?filled(r):done(r))+' / '+r.ids.length:'';
 const carry=hasCarry?button('resume',icon('start',16)+'继续'+r.mode+' · '+carryProg,sameCarry?'primary':'outline'):'';
 const quick=mistake?(wrong?go('quick','重练 '+Math.min(5,wrong)+' 题'):''):go('quick',recite?'背 5 张核心卡':'快速练 5 题');
 const heroBtns=sameCarry?carry+button('new','新开一轮','link'):
  hasCarry?(quick?quick+carry:carry+(mistake?button('练习','返回练习','outline'):'')):
  quick+(mistake?button('练习','返回练习','outline'):recite?button('due','复习到期卡','outline'):button('背诵',icon('card')+'翻卡背诵','outline'));
 render(tab,`<section class="hero">
 <div class="intro"><div class="kicker">${icon('signal',20)}传感器技术及应用 A</div>
 <h1>${headline}</h1>
 ${note?`<p class="lead">${note}</p>`:`<div class="counts">
 ${button('all',`<strong>${n}<small> / ${qs.length}</small></strong>已练习`)}
 ${button('错题',`<strong>${wrong}</strong>待重练`)}
 ${button('due',`<strong>${due}</strong>到期复习`)}</div>`}
 <div class="row">${heroBtns}</div></div>
 ${instrument()}</section>
 <div class="columns"><section class="panel config" id="filter">
 <div class="between"><h2>${mistake?'筛选错题':recite?'选择背诵卡':'自选练习'}</h2>${button('clear','重置筛选','link muted')}</div>
 <div class="kind" id="kind"></div>
 <div class="options">
 ${selectBox('ch','章节',[[0,'全部章节'],...Object.entries(chapters).map(([i,c])=>[i,`第${i}章 · ${c}`])])}
 ${selectBox('scope','范围',(mistake?['待重练']:scopes).map(s=>[s,s]))}
 ${selectBox('n','每轮题量',[1,3,5,10,20,30,999].map(n=>[n,n===999?'全部':n+' 题']))}
 </div>
 <div class="searchRow"><label class="search">${icon('search')}<input type="search" id="word" placeholder="搜题号、题干或知识点" aria-label="搜索题库" maxlength="80" value="${esc(f.word)}"></label>
 <label class="check"><input type="checkbox" id="random" ${f.random?'checked':''}>随机题序</label></div>
 <div id="match"></div></section>
 <section class="panel specials"><h2>专项复习</h2>${special.map(([i,title,desc,a])=>button(a,`<i class="badge">${icon(i,21)}</i><span><b>${title}</b><small>${desc}</small></span>${icon('arrow')}`,'shortcut')).join('')}</section></div>
 <div class="foot"><span>${qs.length} 道自编题 · 9 个章节</span>${button('info',icon('info',16)+'题目来源与复习规则','link muted')}</div>`);
 update()
}
function selectBox(id,label,a){
 return `<label>${label}<div class="select"><select id="${id}">${a.map(([v,t])=>`<option value="${v}" ${v==f[id]?'selected':''}>${t}</option>`).join('')}</select>${icon('down',14)}</div></label>`
}
function update(){
 $('#kind').innerHTML=types.map(t=>button('type:'+t,t,'',`aria-pressed="${f.type===t}"`)).join('');
 pool=qs.filter(q=>(!f.ch||f.ch===q.ch)&&matches(q,f.scope)&&(f.type==='全部'||q.type===f.type)&&
 [q.id,q.q,q.tag,chapters[q.ch]].join(' ').toLowerCase().includes(f.word.trim().toLowerCase()));
 let n=pool.length;
 $('#match').innerHTML=n?`<div class="between run">${go('start',`开始${mode} · ${Math.min(n,f.n)} 题`)}${button('list',icon('list')+`浏览 ${n} 题`,'link')}</div>`:
 `<div class="empty">${screen==='错题'&&!count('待重练')?'暂无错题。答错或直接看答案的题会留在这里。':f.scope==='到期复习'&&!count(f.scope)?'暂时没有到期题目。可以先练几道新题。':f.scope==='我的收藏'&&!count(f.scope)?'还没有收藏。在题卡右上角点书签就能收藏。':'没有符合条件的题目，试试其他筛选。'} ${button('练习','查看全部','link')}</div>`;
}
function filterTo(opts){
 f={...defaults(),...opts};openHome(mode,false);$('#filter').scrollIntoView({block:'start'})
}
function listBank(){
 modal('题目列表 · '+pool.length,`<div class="banklist">${pool.map(q=>button('one:'+q.id,`<small>${q.id}　${q.type} · ${esc(q.tag)}　${state.stars[q.id]?'★ ':''}${stats[q.id]?(stats[q.id].ok?'通过':'待重练'):'未练'}</small><span>${esc(q.q)}</span>`)).join('')}</div>`)
}
function sample(arr,n,random=true){
 if(!random)return arr.slice(0,n);
 // Draw from each question type before repeating a type.
 let groups=shuffled(types.slice(1)).map(t=>shuffled(arr.filter(q=>q.type===t)));
 let order=[];
 while(order.length<Math.min(n,arr.length)){
  for(let group of groups)if(group.length&&order.length<n)order.push(group.pop())
 }
 return order
}
let planned;
function start(arr,kind=mode,opts={}){
 if(!arr.length)return;
 planned={kind,ids:arr.map(q=>q.id),limit:opts.limit};
 let r=state.round;
 if(r&&!isRoundFinished(r))return modal('新开一轮？',`<p>上一轮${r.mode}已${isExamLive(r)?'填写 '+filled(r):'答 '+done(r)} / ${r.ids.length} 题。新开后保留已提交的记录，未提交的草稿和题序会清除。</p><div class="row">${button('resume','接着上轮','outline')}${button('launch','开始新一轮','primary')}</div>`);
 launch()
}
function launch(){
 const {ids,kind,limit}=planned;
 state.round={ids,i:0,mode:kind,work:Object.fromEntries(ids.map(id=>{
  let q=by.get(id);return [id,{user:'',order:q.options?shuffled(q.options):undefined}]
 }))};
 if(kind==='模考'){const now=Date.now();state.round.startedAt=now;state.round.elapsedMs=0;state.round.resumedAt=now;state.round.submitted=false;if(limit)state.round.limit=limit}
 resume()
}
function buildExam(kind){
 const subj=qs.filter(q=>['计算','简答','识图'].includes(q.type));
 if(kind==='small'){
  const buckets=[
   qs.filter(q=>q.ch===2&&q.type==='计算'),
   qs.filter(q=>q.ch===5&&['计算','简答','识图'].includes(q.type)),
   qs.filter(q=>[3,11].includes(q.ch)&&['计算','简答','识图'].includes(q.type)),
   qs.filter(q=>q.ch===7&&['计算','简答','识图'].includes(q.type)),
   qs.filter(q=>[6,8,9].includes(q.ch)&&['计算','简答','识图'].includes(q.type)),
   qs.filter(q=>q.type==='识图')
  ];
  const chosen=[];
  for(const b of buckets){
   const cand=b.filter(q=>!chosen.includes(q));
   const coreC=cand.filter(q=>q.core);
   const pick=shuffled(coreC.length?coreC:cand)[0];
   if(pick)chosen.push(pick)
  }
  const rest=shuffled(subj.filter(q=>q.core&&!chosen.includes(q)));
  while(chosen.length<7&&rest.length)chosen.push(rest.pop());
  return {arr:chosen,limit:30}
 }
 if(kind==='full'){
  const pool15=qs.filter(q=>['计算','简答','识图','填空'].includes(q.type));
  const core15=pool15.filter(q=>q.core);
  const chosen=sample(core15,12,true);
  const rest=sample(pool15.filter(q=>!chosen.includes(q)),15-chosen.length,true);
  return {arr:[...chosen,...rest].sort((a,b)=>a.ch-b.ch),limit:60}
 }
 const arr=sample(pool,Math.min(pool.length,f.n),f.random);
 return {arr,limit:Math.max(10,Math.min(120,arr.length*3))}
}
function examSetup(){
 const poolCount=Math.min(pool.length,f.n);
 modal('闭卷模考',`<p>答题期间不显示解析、不即时判分，交卷后统一核对客观题并逐题自评简答与识图，错题自动归入错题本。</p>
 <div class="examPresets">
 ${button('examStart:small',`<span><b>7 题闭卷小卷 · 30 分钟</b><small>仿期末闭卷大题，覆盖标定、电桥、热电、谐振与识图，不含选择题</small></span>${icon('arrow')}`,'examPreset')}
 ${button('examStart:full',`<span><b>15 题综合闭卷 · 60 分钟</b><small>覆盖全部 9 章核心计算、填空、简答与识图，按章节排序</small></span>${icon('arrow')}`,'examPreset')}
 ${poolCount?button('examStart:pool',`<span><b>按当前筛选组卷 · ${poolCount} 题</b><small>使用左侧筛选结果开考，建议时长 ${Math.max(10,Math.min(120,poolCount*3))} 分钟</small></span>${icon('arrow')}`,'examPreset'):''}
 </div>`)
}
function handinPrompt(){
 const r=state.round,fN=filled(r),total=r.ids.length;
 modal('确认交卷？',`<p>当前已填写 ${fN} / ${total} 题${fN<total?`，还有 ${total-fN} 题留空`:''}。交卷后客观题自动判分，简答和识图进入逐题对照自评。</p>
 <div class="row">${button('close','继续检查','outline')}${button('confirmHandin','确认交卷','primary')}</div>`)
}
function submitExam(){
 const r=state.round;
 if(!isExamLive(r))return;
 pauseExamTimer(r);
 r.submitted=true;r.finishedAt=Date.now();
 const now=Date.now();
 let firstPending=-1;
 r.ids.forEach((id,idx)=>{
  const q=by.get(id),w=r.work[id];
  const subjective=['简答','识图'].includes(q.type);
  if(subjective){
   w.open=true;delete w.figOpen;
   if(firstPending===-1)firstPending=idx
  }else{
   const ok=q.options||q.type==='判断'?w.user===q.a:judge(q,w.user);
   w.ok=ok;w.time=now;
   state.log.push({id:q.id,mode:'模考',user:w.user,time:now,ok})
  }
 });
 indexLog();save();
 if(firstPending!==-1){r.i=firstPending;resume();toast('客观题已批改，请对照自评主观题')}
 else summary()
}

function favor(){
 let on=!!state.stars[nowQ().id];
 return button('star',icon('bookmark',19)+(on?'已收藏':'收藏'),'link star',`aria-pressed="${on}"`)
}
function resume(){
 let r=state.round,q=nowQ(),w=work(),card=r.mode==='背诵',examLive=isExamLive(r),examPost=r.mode==='模考'&&r.submitted,
 graded=w.ok!==undefined,open=!examLive&&(graded||w.open),
 self=card||['简答','识图'].includes(q.type),total=r.ids.length,
 figShown=!examLive&&(w.figOpen??open);
 if(examLive)resumeExamTimer(r);
 mode=r.mode==='背诵'?'背诵':'练习';
 const opts=w.order||(q.type==='判断'?['正确','错误']:null);
 let body='';
 if(examLive){
  if(opts)body=`<div class="answers ${opts.length===2?'binary':''}">${opts.map((v,i)=>button('examPick:'+i,`<b>${letters[i]}</b><span>${esc(v)}</span>`,w.user===v?'examPicked':'')).join('')}</div>`;
  else if(self)body=`<textarea id="entry" rows="4" maxlength="2800" aria-label="闭卷作答" placeholder="写下闭卷要点，交卷后逐项对照自评…">${esc(w.user)}</textarea>`;
  else body=`<div class="entry"><input id="entry" aria-label="填写答案" value="${esc(w.user)}" maxlength="120" autocomplete="off" placeholder="${q.type==='计算'?'只填数值，注意正负号':'输入答案'}"><b>${esc(q.unit||'')}</b></div>`;
 }else if(!card){
  if(opts)body=`<div class="answers ${opts.length===2?'binary':''}">${opts.map((v,i)=>{
   let hit=q.a===v,picked=w.user===v;
   return button('pick:'+i,`<b>${letters[i]}</b><span>${esc(v)}</span>${graded&&hit?icon('tick'):graded&&picked?icon('x'):''}`,
    graded?(hit?'right':picked?'bad':''):'',graded?'disabled':'')
  }).join('')}</div>`;
  else if(graded||open)body=w.user?`<p class="mine"><small>我的作答</small>${rich(w.user)}</p>`:'';
  else if(self)body=`<textarea id="entry" rows="3" maxlength="2800" aria-label="作答草稿" placeholder="写下要点，也可以先口述，再对照答案自评…">${esc(w.user)}</textarea>`;
  else body=`<div class="entry"><input id="entry" aria-label="填写答案" value="${esc(w.user)}" maxlength="120" autocomplete="off" placeholder="${q.type==='计算'?'只填数值，注意正负号':'输入答案'}"><b>${esc(q.unit||'')}</b>${button('submit','提交','primary')}</div>`;
 }else if(opts&&!open)body=`<div class="memoryOpts">${opts.map((x,i)=>`<p>${letters[i]}.　${esc(x)}</p>`).join('')}</div>`;
 const status=!graded?'对照答案':w.ok?(self?'已记住':'回答正确'):'待重练';
 const unit=fmtUnit(q);
 if(open){
  body+=`<section id="solution" class="explain ${graded&&!w.ok?'review':''}">
   <div class="between"><b>${icon(!graded?'book':w.ok?'tick':'reload')}${status}</b>
   ${!graded&&!examPost?button('hide',icon('flip',15)+'再背一次','link'):!w.ok&&q.type==='填空'&&w.user.trim()?button('accept','同义答案，算对','link'):''}</div>
   <div class="answer">${opts?letters[opts.indexOf(q.a)]+'.　':''}${fmtAns(q)}${esc(unit)}</div>
   <p>${rich(q.why)}</p>
   <small>${icon('book',15)}${esc(q.src)}</small></section>`;
 }
 let actions=examLive?`<span class="sub">闭卷答题中，交卷后统一核对解析</span><div class="row">${r.i<total-1?go('forward','下一题','outline'):''}${button('handin',icon('tick',16)+'交卷核对','primary')}</div>`:
  graded?`<span class="sub">${w.ok?'已安排间隔复习':'10 分钟后进入到期复习'}</span>${button('next',(done(r)===total?'查看本轮结果':r.i===total-1?'继续未答题':'下一题')+icon('arrow'),'primary','title="快捷键 Enter"')}`:
  open?button('miss',icon('reload')+'还需复习','outline','title="快捷键 1"')+button('remember',icon('tick')+'记住了','primary','title="快捷键 2"'):
  self?`<span class="sub">先独立回忆，再核对要点</span>${button('reveal',icon('flip')+(card?'翻看答案':'对照答案'),'primary','title="快捷键 空格"')}`:
  `<span class="sub">${opts?'选择后立即判分':'按回车也可提交'}</span>${button('skip',icon('eye')+'看解析并重练','link muted')}`;
 const examHeader=examLive?`<div class="examBar"><span class="row">${icon('clock',17)}<b id="examClock">计时中</b><span>已填 ${filled(r)} / ${total}</span></span>${button('handin','交卷核对','outline compact')}</div>`:
  examPost?`<div class="examBar"><span class="row">${icon('tick',17)}<b>已交卷复盘</b><span>用时 ${fmtClock(examElapsed(r))} · 待自评 ${total-done(r)} 题</span></span>${done(r)===total?button('summary','查看总评','primary compact'):button('blank','跳到待自评','outline compact')}</div>`:'';
 const figHtml=q.fig?`<div class="figWrap"><div class="figTools">${!examLive&&q.hasMask?button('mask',icon(figShown?'eyeOff':'eye',14)+(figShown?'遮标注':'显标注'),'','title="切换示意图答案标注"'):''}${button('expand',icon('expand',14)+'放大')}</div>${button('expand',figure(q,figShown),'diagram','aria-label="放大示意图"')}</div>`:'';
 const pct=(examLive?filled(r):done(r))*100/total;
 render(r.mode==='背诵'?'背诵':'练习',`<div class="roundNav between">${button('back',icon('prev')+'暂停返回','link')}
 <div class="row"><span class="sub">${r.i+1} / ${total}</span>${!examLive?button('formula',icon('book',15)+'公式','outline compact','title="查看闭卷公式速查"'):''}${button('sheet',icon('menu')+'答题卡','outline compact')}</div></div>
 ${examHeader}
 <div class="bar"><i style="width:${pct}%"></i></div>
 <section class="question panel">
 <div class="between"><div class="tags"><strong>${q.type}</strong><span>第${q.ch}章 · ${esc(chapters[q.ch])}</span></div><span id="fav">${favor()}</span></div>
 <h2>${rich(q.q)}</h2>
 ${figHtml}
 ${body}
 <div class="actions between" id="actions">${actions}</div></section>
 <div class="between moves">${button('prev',icon('prev')+'上一题','link',r.i===0?'disabled':'')}<span class="sub">${q.id} · ${examLive?'已填 '+filled(r):'已答 '+done(r)}/${total}</span>${button('forward','下一题'+icon('arrow'),'link',r.i===total-1?'disabled':'')}</div>
 <div class="tip">${total>1?'左右滑动或按方向键切题，跳题保留草稿。':'本轮只练这一题。'}</div>`,true,true);
 save()
}
function showAnswer(){
 const el=$('#solution');
 if(el&&$('#actions').getBoundingClientRect().bottom>innerHeight-14)el.scrollIntoView({block:'start',behavior:'smooth'})
}
function commit(ok){
 if(work().ok!==undefined)return;
 const r=state.round,q=nowQ(),w=work();
 w.ok=ok;w.time=Date.now();delete w.figOpen;
 state.log.push({id:q.id,mode:r.mode,user:w.user,time:w.time,ok});
 indexLog();resume();showAnswer()
}
function normalize(v){return String(v).normalize('NFKC').toLowerCase().replace(/[−﹣–]/g,'-').replace(/\s+/g,'').replace(/[。.]$/,'')}
function unitVariants(u){
 if(!u||u==='无量纲')return [];
 const rules=[
  [/[μµ]/g,'u'],
  [/με/g,'uε'],
  [/με/g,'ue'],
  [/°c/g,'c'],
  [/[ωΩ]/g,'ohm'],
  [/[ωΩ]/g,'欧'],
  [/m\/s2/g,'m/s^2'],
  [/10-11/g,'10^-11'],
  [/pa-1/g,'pa^-1'],
  [/n·mm/g,'n*mm'],
  [/n·mm/g,'nmm']
 ];
 const set=new Set([normalize(u)]);
 let changed=true;
 while(changed){
  changed=false;
  for(const s of [...set]){
   for(const [re,rep] of rules){
    const next=s.replace(re,rep);
    if(next!==s&&!set.has(next)){set.add(next);changed=true}
   }
  }
 }
 return [...set].filter(Boolean).sort((a,b)=>b.length-a.length)
}
function judge(q,s){
 let val=normalize(s);if(!val)return false;
 if(q.type==='计算'){
  for(const suffix of unitVariants(q.unit)){
   if(val.endsWith(suffix)){val=val.slice(0,-suffix.length);break}
  }
  if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/.test(val))return false;
  return Math.abs(Number(val)-Number(q.a))<=q.tol+1e-10
 }
 return [q.a,...(q.accept||[])].some(s=>normalize(s)===val)
}
function submit(){
 let v=$('#entry')?.value;
 if(!v?.trim()){toast('请先填写答案');return}
 work().user=v;commit(judge(nowQ(),v))
}
function sheet(){
 const r=state.round,live=isExamLive(r);
 modal('答题卡',`<p class="sub">${live?`已填 ${filled(r)} / ${r.ids.length}　·　蓝底表示已填写，橙框标出当前题`:`已答 ${done(r)} / ${r.ids.length}　·　绿底表示通过，红底待重练，橙框当前题`}</p>
 <div class="numbers">${r.ids.map((id,i)=>{
  const w=r.work[id];
  const cls=(i===r.i?'here ':'')+(live?(w.user.trim()?'filled':''):(w.ok===true?'answered':w.ok===false?'wrong':''));
  const mark=live?(w.user.trim()?' •':''):(w.ok===true?' ✓':w.ok===false?' ✕':'');
  return button('jump:'+i,(i+1)+mark,cls)
 }).join('')}</div>
 <div class="row lower">${live?button('handin','交卷核对','primary'):done(r)===r.ids.length?go('summary','查看本轮结果'):button('blank',r.mode==='模考'?'跳到待自评':'跳到未答题','outline')}</div>`)
}
function jump(i){
 const r=state.round;
 if(i<0||i>=r.ids.length)return;
 const dir=i-r.i;r.i=i;resume();
 if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&dir) $('.question').animate?.([{opacity:.6,transform:'translateX('+(dir>0?15:-15)+'px)'},{opacity:1,transform:'none'}],{duration:155})
}
function next(blank=false){
 let r=state.round;
 if(done(r)===r.ids.length)return summary();
 if(!blank&&r.i<r.ids.length-1)return jump(r.i+1);
 for(let j=1;j<=r.ids.length;j++){
  let i=(r.i+j)%r.ids.length;
  if(r.work[r.ids[i]].ok===undefined)return jump(i)
 }
}
function summary(){
 let r=state.round,miss=r.ids.filter(id=>!r.work[id].ok);
 const timeNote=r.mode==='模考'&&r.startedAt?`<p class="sub">闭卷用时 ${fmtClock(examElapsed(r))} · 客观题自动批改，主观题已计入自评</p>`:'';
 render(r.mode==='背诵'?'背诵':'练习',`<div class="between head">${button('finish',icon('prev')+'结束本轮','link')}${button('sheet',icon('menu')+'答题卡','outline compact')}</div>
 <section class="panel recap"><div class="kicker">${icon('tick')}本轮完成</div>
 <h1>${r.mode==='背诵'?'记住':'通过'} ${r.ids.length-miss.length} / ${r.ids.length} 题</h1>
 ${timeNote}
 <div class="row">${miss.length?go('retry','重练 '+miss.length+' 题'):''}${button('finish','再选一组',miss.length?'outline':'primary')}</div>
 <div class="banklist">${r.ids.map((id,i)=>recordButton(by.get(id),r.work[id].ok,'jump:'+i)).join('')}</div></section>`,true)
}
function recordButton(q,ok,action){
 return button(action,`<small class="${ok?'green':'rust'}">${ok?'✓ 通过':'待重练'}　${q.id} · ${esc(q.tag)}</small><span>${esc(q.q)}</span>`)
}
function report(){
 let n=Object.keys(stats).length,m=state.log.length,ok=state.log.filter(x=>x.ok).length;
 const passed=qs.filter(q=>stats[q.id]?.ok).length,wrong=count('待重练'),due=count('到期复习');
 const coreAll=qs.filter(q=>q.core).length,coreOk=qs.filter(q=>q.core&&stats[q.id]?.ok).length;
 const latest=[...state.log].reverse().slice(0,60);
 render('学情',`<div class="between head"><h1>我的学情</h1><div class="row">${due?button('due','复习到期 '+due+' 题','primary compact'):''}${button('存档',icon('download')+'存档管理','outline compact')}</div></div>
 <div class="kpiGrid">
  <div class="kpiCard"><strong>${coreOk}<small> / ${coreAll}</small></strong><span>核心考点已掌握</span></div>
  <div class="kpiCard"><strong>${passed}<small> / ${qs.length}</small></strong><span>全库当前通过</span></div>
  <div class="kpiCard ${wrong?'accent':''}"><strong>${wrong}</strong><span>当前待重练</span></div>
  <div class="kpiCard"><strong>${due}</strong><span>当前到期复习</span></div>
 </div>
 <div class="report"><section class="panel"><h2>章节掌握情况</h2>
 <p class="sub">已练 ${n} / ${qs.length} 题，点击任意章节可按章强化。</p>
 <div class="legend"><span><i class="l-ok"></i>已通过</span><span><i class="l-miss"></i>待重练</span><span><i class="l-todo"></i>未练习</span></div>
 ${Object.entries(chapters).map(([ch,name])=>{
 let group=qs.filter(q=>q.ch==ch),okN=group.filter(q=>stats[q.id]?.ok).length,missN=group.filter(q=>stats[q.id]?.ok===false).length;
 return button('chapter:'+ch,`<b>${ch}. ${name}</b><div class="bar"><i class="ok" style="width:${okN/group.length*100}%"></i><i class="miss" style="width:${missN/group.length*100}%"></i></div><small>${okN}/${group.length}${missN?' · 错'+missN:''}</small>`,'chapter')
 }).join('')}</section>
 <section class="panel"><h2>练习记录</h2>
 <div class="counts"><div><strong>${m}</strong>作答次数</div><div><strong>${ok}</strong>通过次数</div><div><strong>${m?Math.round(ok*100/m)+'%':'—'}</strong>累计通过率</div></div>
 <p class="sub">含练习、背诵和闭卷模考记录。最近 60 次可点开回看。</p>
 <div class="banklist history">${latest.map((x,i)=>recordButton(by.get(x.id),x.ok,'record:'+(m-1-i))).join('')||'<p>完成第一题后，这里会显示记录。</p>'}</div></section></div>`)
}
function record(i){
 const x=state.log[i],q=by.get(x.id);
 modal('作答回顾',`<small>${new Date(x.time).toLocaleString('zh-CN')} · ${x.mode} · ${x.ok?'通过':'待重练'}</small><h3>${rich(q.q)}</h3>
 ${q.fig?figure(q,true):''}<p>我的作答　${rich(x.user)||'未填写'}</p>
 <div class="explain"><b>${fmtAns(q)}${esc(fmtUnit(q))}</b><p>${rich(q.why)}</p><small>${esc(q.src)}</small></div>${button('one:'+q.id,'再练一遍','primary')}`)
}

function storage(){
 modal('本机存档',`<p>练习记录、收藏和当前题序只保存在这个浏览器。更换设备或清理缓存前，请先导出。</p>
 <p class="sub">已记录 ${state.log.length} 次作答 · 已收藏 ${count('我的收藏')} 题。导出文件含作答和草稿，请妥善保管。导入将替换本机存档。</p>
 <div class="row">${button('export',icon('download')+'导出存档','primary')+button('import',icon('upload')+'导入存档','outline')}</div>`)
}
let pending;
$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 e.target.value='';
 try{
  if(file.size>20*1024*1024)throw Error();
  const s=JSON.parse(await file.text());
  if(!valid(s))throw Error();
  pending=s;
  modal('确认导入',`<p>文件中有 ${s.log.length} 次作答。导入后将替换当前 ${state.log.length} 次作答、收藏和未完成练习。</p>
  <div class="row">${button('export','先导出本机存档','outline')+button('replace','确认替换','primary')}</div>`)
 }catch{modal('无法读取存档','<p>请使用传感器自习室导出的有效 JSON 文件。本机数据未改动。</p>')}
};
function exportFile(){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([JSON.stringify(state)],{type:'application/json'}));
 a.download='传感器自习室-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function info(){
 modal('题目来源与复习规则',`<p>依据《传感器技术及应用 A》本学期课件、章节知识点和课程复习笔记编写。题目和示意图为自编练习，未收录原卷。第 9 章按周四版，第 11 章按周三版作补充复习。第 4、10 章不单独设题，绪论仍含电位器实例。</p><p>核心题是复习建议。第二章迟滞误差采用最大正反行程均值差的一半除以满量程输出。公式中 FS 表示满量程输出。</p>
 <p>练习模式下，单选、判断、填空和计算自动核对。填空可自行确认同义答案。简答和识图请先作答，再逐项核对要点并自评。背诵模式下所有题目都可先口述再翻卡。</p>
 <p>答错、未记住或直接看解析的题进入待重练，10 分钟后也会列为到期。连续通过按 1、2、4、7 天安排复习。已练数按题号去重，学情次数包含重复练习和自评。</p>`)
}
function closeDialog(){
 if(dialog.open)dialog.close();
 if(location.hash==='#formulas'||location.hash==='#exam')syncHash(homeHash(screen))
}
function dispatchAction(action){
 const [a,p]=action.split(':');
 if(dialog.open&&!['export','import'].includes(a))closeDialog();
 if(a==='theme')return toggleTheme();
 if(navs.includes(a)){
  if(state.round&&isRoundFinished(state.round)){state.round=null;save()}
  return openHome(a)
 }
 const r=state.round;
 switch(a){
 case 'clear':openHome(screen);$('#filter').scrollIntoView();break;
 case 'quick':{
  const base=screen==='错题'?'待重练':'核心考点';
  const arr=qs.filter(q=>matches(q,base));
  const due=arr.filter(q=>matches(q,'到期复习')),todo=arr.filter(q=>!stats[q.id]);
  const pick=sample(due,5).concat(sample(todo,5)).slice(0,5);
  start([...pick,...sample(arr.filter(q=>!pick.includes(q)),5-pick.length)]);break
 }
 case 'exam':examSetup();break;
 case 'examStart':{const {arr,limit}=buildExam(p);start(arr,'模考',{limit});break}
 case 'handin':handinPrompt();break;
 case 'confirmHandin':submitExam();break;
 case 'examPick':work().user=(work().order||['正确','错误'])[+p];resume();break;
 case 'all':filterTo({});break;
 case 'new':$('#filter').scrollIntoView();break;
 case 'due':filterTo({scope:'到期复习'});break;
 case 'stars':filterTo({scope:'我的收藏'});break;
 case 'standard':filterTo({ch:2,type:'计算'});break;
 case 'drawing':filterTo({type:'识图'});break;
 case 'chapter':mode='练习';filterTo({ch:+p});break;
 case 'type':f.type=p;update();break;
 case 'list':listBank();break;
 case 'start':start(sample(pool,f.n,f.random));break;
 case 'one':start([by.get(p)],screen==='学情'?'练习':mode);break;
 case 'launch':launch();break;
 case 'resume':resume();break;
 case 'back':openHome(r.mode==='背诵'?'背诵':'练习',false);break;
 case 'finish':state.round=null;save();openHome(r.mode==='背诵'?'背诵':'练习');break;
 case 'sheet':sheet();break;
 case 'jump':jump(+p);break;
 case 'prev':jump(r.i-1);break;
 case 'forward':jump(r.i+1);break;
 case 'blank':next(true);break;
 case 'next':next();break;
 case 'summary':summary();break;
 case 'retry':start(r.ids.filter(id=>!r.work[id].ok).map(id=>by.get(id)),r.mode==='模考'?'练习':r.mode);break;
 case 'star':{
  const id=nowQ().id;state.stars[id]=!state.stars[id];save();$('#fav').innerHTML=favor();break
 }
 case 'mask':{
  const w=work();w.figOpen=!(w.figOpen??(w.ok!==undefined||!!w.open));resume();break
 }
 case 'pick':work().user=(work().order||['正确','错误'])[+p];commit(work().user===nowQ().a);break;
 case 'submit':submit();break;
 case 'skip':commit(false);break;
 case 'reveal':work().open=true;delete work().figOpen;resume();showAnswer();break;
 case 'hide':work().open=false;delete work().figOpen;resume();break;
 case 'remember':commit(true);break;
 case 'miss':commit(false);break;
 case 'accept':{
  const w=work();let x;
  for(let i=state.log.length-1;i>=0;i--)if(state.log[i].id===nowQ().id&&state.log[i].time===w.time){x=state.log[i];break}
  if(x){x.ok=w.ok=true;indexLog();resume();showAnswer()}break
 }
 case 'expand':{
  const q=nowQ(),w=work(),shown=!isExamLive(r)&&(w.figOpen??(w.ok!==undefined||!!w.open));
  modal('结构示意图',figure(q,shown)+`<p>${rich(q.q)}</p>`,true);break
 }
 case 'formula':modal('闭卷公式速查',formulaBook(),true);break;
 case 'record':record(+p);break;
 case 'info':info();break;
 case '存档':storage();break;
 case 'export':exportFile();break;
 case 'import':$('#file').click();break;
 case 'replace':state=pending;stale=false;$('#warn').hidden=true;save();indexLog();openHome();toast('已载入存档');break
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-go]');if(b&&!b.disabled)dispatchAction(b.dataset.go);
 if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDialog()}
});
root.addEventListener('change',e=>{
 const t=e.target;
 if(['ch','n','scope','random'].includes(t.id)){
  f[t.id]=t.id==='random'?t.checked:t.id==='scope'?t.value:+t.value;update()
 }
});
root.addEventListener('input',e=>{
 const t=e.target;
 if(t.id==='word'){f.word=t.value;update()}
 if(t.id==='entry'){work().user=t.value;saveSoon()}
});
window.addEventListener('pagehide',()=>{
 if(isExamLive(state.round)&&state.round.resumedAt){pauseExamTimer(state.round);save()}
 else if(saveTimer)save()
});
document.addEventListener('visibilitychange',()=>{
 if(document.visibilityState==='hidden'){
  if(isExamLive(state.round)&&state.round.resumedAt){pauseExamTimer(state.round);save()}
  else if(saveTimer)save()
 }else if(document.body.classList.contains('in-round')&&isExamLive(state.round)){
  resumeExamTimer(state.round);syncExamClock();save()
 }
});
document.addEventListener('keydown',e=>{
 if(dialog.open||!$('.question')||e.ctrlKey||e.metaKey||e.altKey||e.isComposing||e.repeat)return;
 if(e.target.matches?.('input, textarea')){
  if(e.target.tagName==='INPUT'&&e.key==='Enter'&&!isExamLive(state.round))submit();return
 }
 if(e.key==='ArrowRight')dispatchAction('forward');
 if(e.key==='ArrowLeft')dispatchAction('prev');
 if(/^[1-4]$/.test(e.key)){
  const pick=$(`[data-go="pick:${+e.key-1}"]`)||$(`[data-go="examPick:${+e.key-1}"]`);
  if(pick)pick.click();
  else if(e.key==='1')$('[data-go="miss"]')?.click();
  else if(e.key==='2')$('[data-go="remember"]')?.click();
 }
 if(e.key==='Enter'&&!e.target.matches?.('button'))$('[data-go="next"]')?.click();
 if(e.key===' '&&!e.target.matches?.('button')){const b=$('[data-go="reveal"]');if(b){e.preventDefault();b.click()}}
});
let swipe;
root.addEventListener('touchstart',e=>{
 swipe=null;
 if(!e.target.closest('.question')||e.target.closest('textarea,input,select')||e.touches.length!==1)return;
 const t=e.touches[0];if(t.clientX<25||t.clientX>innerWidth-25)return;
 swipe=[t.clientX,t.clientY,Date.now()]
},{passive:true});
root.addEventListener('touchcancel',()=>swipe=null);
root.addEventListener('touchend',e=>{
 if(!swipe||!e.changedTouches.length)return;
 const [x,y,start]=swipe;swipe=null;
 const dx=e.changedTouches[0].clientX-x,dy=e.changedTouches[0].clientY-y;
 if(Math.abs(dx)>62&&Math.abs(dx)>Math.abs(dy)*1.8&&Date.now()-start<850&&!getSelection()?.toString()){
  if(e.cancelable)e.preventDefault();
  dispatchAction(dx<0?'forward':'prev')
 }
},{passive:false});
dialog.addEventListener('close',()=>{
 if(location.hash==='#formulas'||location.hash==='#exam')syncHash(homeHash(screen))
});
function landing(){
 if(dialog.open)dialog.close();
 if(state.round&&isRoundFinished(state.round)){state.round=null;save()}
 const section=location.hash.slice(1);
 if(section==='figures'){f={...defaults(),type:'识图'};openHome('练习',false);$('#filter').scrollIntoView({block:'start'});return}
 if(section==='calibration'){f={...defaults(),ch:2,type:'计算'};openHome('练习',false);$('#filter').scrollIntoView({block:'start'});return}
 openHome(({cards:'背诵',mistakes:'错题',stats:'学情'})[section]||'练习');
 if(section==='formulas'){dispatchAction('formula');syncHash('formulas')}
 if(section==='exam'){dispatchAction('exam');syncHash('exam')}
}
paintThemeBtn();indexLog();landing();
window.addEventListener('hashchange',landing);
if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol)){
 navigator.serviceWorker.register('./sw.js').catch(()=>{})
}
