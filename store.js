'use strict';
// Data model, persistence, adaptive pre-exam SRS, grading engine, and exam builder.
const EXAM_AT=Date.parse('2027-01-05T10:20:00+08:00');
const chapters={1:'绪论与测量原理',2:'静态特性与标定',3:'弹性敏感元件',5:'应变式传感器',6:'压阻式传感器',7:'热电式传感器',8:'电容式传感器',9:'变磁路式传感器',11:'谐振式传感器'};
const qs=[...BANK,...drawings].sort((a,b)=>a.ch-b.ch), by=new Map(qs.map(q=>[q.id,q]));
const realTypes=['单选','判断','填空','计算','简答','识图'];
const majorTypes=['计算','简答','识图'];
const types=['全部','大题',...realTypes];
const scopes=['全部题目','核心考点','尚未练习','待重练','到期复习','我的收藏'];
const navs=['练习','背诵','错题','学情'], key='sensor-room-v1', themeKey='sensor-room-theme', letters='ABCD';
const normalWait=[1,2,4,7], sprintHours=[4,24,48,72];

function esc(s){return String(s??'').replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]))}
const rich=s=>prettyMath(s);
const fmtUnit=q=>q.unit&&q.unit!=='无量纲'?' '+q.unit:'';
function formatStem(q){
 if(q.type==='计算'&&q.q.length>=65&&!q.q.includes('\n')){
  const parts=q.q.split(/(?<=。)(?=[^（(])/);
  if(parts.length>=2){
   const ask=parts.pop();
   return `<span class="stemGiven">${prettyMath(parts.join(''))}</span><span class="stemAsk">${prettyMath(ask)}</span>`
  }
 }
 return prettyMath(q.q)
}
function splitPoints(q){
 if(!['简答','识图'].includes(q.type)||q.id.startsWith('F'))return null;
 const pts=q.a.split(/[。；\n]+/).map(s=>s.trim()).filter(Boolean);
 return pts.length>=2?pts:null
}

const fresh=()=>({v:1,log:[],stars:{},round:null});
const defaults=()=>({ch:0,scope:scopes[0],type:'全部',n:10,random:true,word:''});
let state=fresh(), stats={}, f=defaults(), screen='练习', mode='练习', pool=[], stale=false, saveTimer;

function save(){
 clearTimeout(saveTimer);saveTimer=null;
 if(stale)return;
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{if(typeof warn==='function')warn('浏览器无法写入存档，刷新前请先导出。')}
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
function loadState(){
 try{
  let saved=JSON.parse(localStorage.getItem(key));
  if(saved){if(!valid(saved))throw Error();state=saved}
 }catch{
  if(typeof warn==='function')warn('无法载入已有存档，请检查浏览器存储设置。当前练习仅在本页保留，可手动导出。');
  stale=true
 }
}

function isSprint(now=Date.now()){
 const rem=EXAM_AT-now;
 return rem>0&&rem<=6*86400000
}
function daysToExam(now=Date.now()){
 const rem=EXAM_AT-now;
 return rem>0?Math.ceil(rem/86400000):0
}
function indexLog(now=Date.now()){
 stats={};
 const sprint=isSprint(now);
 for(const x of state.log){
  const prev=stats[x.id],level=x.ok?Math.min(4,(prev?.level||0)+1):0;
  const gap=x.ok?(sprint?sprintHours[level-1]*3600000:normalWait[level-1]*86400000):600000;
  stats[x.id]={...x,level,n:(prev?.n||0)+1,due:x.time+gap}
 }
}
function typeMatches(q,t){
 if(t==='全部')return true;
 if(t==='大题')return majorTypes.includes(q.type);
 return q.type===t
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

function shuffled(a){
 let b=a.slice();
 for(let i=b.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[b[i],b[j]]=[b[j],b[i]]}
 return b
}
function sample(arr,n,random=true){
 if(!random)return arr.slice(0,n);
 // Draw from each real question type before repeating a type.
 let groups=shuffled(realTypes).map(t=>shuffled(arr.filter(q=>q.type===t)));
 let order=[];
 while(order.length<Math.min(n,arr.length)){
  for(let group of groups)if(group.length&&order.length<n)order.push(group.pop())
 }
 return order
}
function buildExam(kind){
 const subj=qs.filter(q=>majorTypes.includes(q.type));
 if(kind==='small'){
  const buckets=[
   qs.filter(q=>q.ch===2&&q.type==='计算'),
   qs.filter(q=>q.ch===5&&majorTypes.includes(q.type)),
   qs.filter(q=>[3,11].includes(q.ch)&&majorTypes.includes(q.type)),
   qs.filter(q=>q.ch===7&&majorTypes.includes(q.type)),
   qs.filter(q=>[6,8,9].includes(q.ch)&&majorTypes.includes(q.type)),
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
 return [q.a,...(q.accept||[])].some(x=>normalize(x)===val)
}
function roundBreakdown(r){
 const byType={}, byCh={};
 for(const id of r.ids){
  const q=by.get(id),ok=!!r.work[id].ok;
  (byType[q.type]??={ok:0,n:0});byType[q.type].n++;if(ok)byType[q.type].ok++;
  (byCh[q.ch]??={ok:0,n:0});byCh[q.ch].n++;if(ok)byCh[q.ch].ok++;
 }
 return {byType,byCh}
}
