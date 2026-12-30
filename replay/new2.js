(()=>{
if(window.ScuttleLineup&&window.ScuttleLineup.stop)window.ScuttleLineup.stop();
const LEAGUE="1371745555679543296",KEY="scuttle_lineup_cfg";
const DEF={live:false,swapEdge:.10,blowMargin:20,blowCut:.6,adjCap:3,q4MinGames:8,checkLead:3,lockMargin:.5,futureDisc:.9,bankMin:30,bankOver:5,bankTol:3,horizonMin:60,swapMin:.3,fbHorizonMin:300,fbLeadMin:45,lockFloor:.5,lockMin:26,lockMinDays:2,formBlend:.7,settleH:10,rpOn:false,rpMax:30,rpDays:3,rpN:40,rpEdge:0,rpBoth:false,rpNear:5,hill:false};
const cfg=()=>{try{return Object.assign({},DEF,JSON.parse(localStorage.getItem(KEY)||"{}"))}catch(e){return{...DEF}}};
const ELIG={PG:["PG"],SG:["SG"],SF:["SF"],PF:["PF"],C:["C"],G:["PG","SG"],F:["SF","PF"],UTIL:["PG","SG","SF","PF","C"]};
const STATUS={Out:0,IR:0,Sus:0,Suspended:0,NA:0,DNR:0,Doubtful:.35,Questionable:.85,GTD:.85,DTD:.85};
const ESPN={GSW:"GS",NYK:"NY",SAS:"SA",NOP:"NO",UTA:"UTAH",WAS:"WSH"};
const logs=[];const log=m=>{logs.push(`[${new Date().toLocaleString()}] ${m}`);if(logs.length>300)logs.shift()};
const AP=()=>window.__scAllP||{};
const nm=p=>{const x=AP()[p];return x?x.first_name+" "+x.last_name:p};
const pos=p=>(AP()[p]||{}).fantasy_positions||[];
const ok=(p,slot)=>(ELIG[slot]||[]).some(x=>pos(p).includes(x));
const real=p=>!!p&&p!=="0";
const sf=p=>{const s=(AP()[p]||{}).injury_status;return s&&STATUS[s]!=null?STATUS[s]:1};
const GAP=99e5;
const SEAS=(()=>{let c=null,t=0;return()=>{if(!c||Date.now()-t>6e5){try{c=JSON.parse(localStorage.getItem("scuttle_season")||"{}").players||{}}catch(e){c={}}t=Date.now()}return c}})();
function dist(pl,g){const h=(pl.hist||[]).slice(-20).filter(x=>x>0);const l10=(SEAS()[pl.pid]||{}).l10,proj0=g&&g.proj||0,fb=cfg().formBlend,proj=l10&&proj0?(1-fb)*proj0+fb*l10:proj0;if(h.length<5)return Array.from({length:15},(_,i)=>proj*(.55+i*.065));const m=h.reduce((a,b)=>a+b,0)/h.length;return h.map(x=>x*(proj/m||1))}
const pGE=(d,T)=>d.filter(x=>x>=T).length/d.length;
const mean=d=>d.reduce((a,b)=>a+b,0)/d.length;
const Emax=(d,w)=>mean(d.map(x=>Math.max(x,w)));
function q4share(p){try{const db=JSON.parse(localStorage.getItem("scuttle_q4db")||"{}"),n=nm(p).normalize("NFD").replace(/[̀-ͯ]/g,""),g=db[n]||[];if(g.length<cfg().q4MinGames)return null;let t=0,q=0;g.forEach(x=>{t+=x.q.reduce((a,b)=>a+b,0);q+=x.q[3]+(x.q[4]||0)});return t?q/t:null}catch(e){return null}}
async function liveMargins(){try{const d=new Date().toLocaleDateString("en-CA",{timeZone:"America/New_York"}).replace(/-/g,"");const j=await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates="+d).then(r=>r.json());const M={};(j.events||[]).forEach(e=>{const c=e.competitions[0],t=c.competitors,per=(e.status||{}).period||0;const mg=Math.abs((+t[0].score||0)-(+t[1].score||0));t.forEach(x=>{M[x.team.abbreviation]={margin:mg,period:per,state:e.status.type.state}})});return M}catch(e){return{}}}
function seqValue(ds){let w=0;for(let i=ds.length-1;i>=0;i--)w=i===ds.length-1?mean(ds[i]):Emax(ds[i],w);return w}
function erf(x){const t=1/(1+.3275911*Math.abs(x)),y=1-(((((1.061405429*t-1.453152027)*t)+1.421413741)*t-.284496736)*t+.254829592)*t*Math.exp(-x*x);return x>=0?y:-y}
const DF=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}),etDay=t=>DF.format(t);
const fmtT=(t,o,q)=>q?"":new Date(t).toLocaleString([],o);
async function plan(ov){
 if(Object.keys(AP()).length<1000){try{const x=await fetch("https://api.sleeper.app/v1/players/nba").then(r=>r.json());window.__scAllP=x;window.__scAllPAt=Date.now()}catch(e){}if(Object.keys(AP()).length<1000){log("player list not loaded: skipping this check");return null}}
 const C=Object.assign(cfg(),ov||{}),roll=!!(ov&&ov.snap),s=roll?ov.snap:await window.SleeperBot.snapshot(),now=roll?ov.now:Date.now();if(!s)return null;
 const P=s.players,ids=s.ids,slots=s.slots,st=[...s.starters],sg={...s.sg};
 const M=roll?{}:await liveMargins();
 const G=p=>((P[p]||{}).games||[]);
 const upcoming=p=>G(p).filter(g=>g.status==="pre_game"&&g.start>now);
 const live=p=>real(p)&&G(p).find(g=>g.status!=="complete"&&(g.status!=="pre_game"||g.start<=now));
 const last=p=>{const c=G(p).filter(g=>g.status==="complete");return c[c.length-1]};
 const locked=p=>real(p)&&!!sg[p];
 const cur=p=>{if(!real(p))return 0;if(sg[p]){const g=G(p).find(x=>x.gid===sg[p]);return g&&g.actual||0}const l=live(p);if(l)return l.actual||0;const c=last(p);return c&&c.actual||0};
 const TODAY=etDay(now);const dsOf=sq=>sq.map(x=>dist(P[x.p],x.g).map(v=>v*sf(x.p)*(x.g.date>TODAY?C.futureDisc:1)));
 const free=ids.filter(p=>!locked(p)&&sf(p)>0&&upcoming(p).length);
 const scarOf=(fr,k)=>fr.filter(p=>ok(p,slots[k])).reduce((a,p)=>a+upcoming(p).length,0);
 const scarcity=k=>scarOf(free,k);
 function build(exP,exK,ordIn){const fr=free.filter(p=>!exP.has(p)),used={},sq={};const ord=ordIn?ordIn.filter(k=>!locked(st[k])&&!exK.has(k)):slots.map((_,k)=>k).filter(k=>!locked(st[k])&&!exK.has(k)).sort((a,b)=>(slots[a]==="UTIL")-(slots[b]==="UTIL")||scarOf(fr,a)-scarOf(fr,b));for(const k of ord){const cands=[];for(const p of fr)if(ok(p,slots[k]))for(const g of upcoming(p)){if(used[p+"|"+g.date])continue;cands.push({p,g,v:g.proj*sf(p)})}cands.sort((x,y)=>x.g.start-y.g.start);const out=[];let i=0,minStart=0;while(i<cands.length){while(i<cands.length&&cands[i].g.start<minStart)i++;if(i>=cands.length)break;const ws=cands[i].g.start;let best=null;while(i<cands.length&&cands[i].g.start<ws+GAP){const c=cands[i];if(!used[c.p+"|"+c.g.date]&&(!best||c.v>best.v))best=c;i++}if(best){out.push(best);used[best.p+"|"+best.g.date]=1;minStart=best.g.start+GAP}}sq[k]=out}return sq}
 const val=sq=>{const w={};for(const k in sq)w[k]=seqValue(dsOf(sq[k]));return w};
 const sum=w=>Object.values(w).reduce((a,b)=>a+b,0);
 const ORD=(()=>{const nu=slots.map((_,k)=>k).filter(k=>slots[k]!=="UTIL"&&!locked(st[k])),ut=slots.map((_,k)=>k).filter(k=>slots[k]==="UTIL");const out=[];const perm=(a,c)=>{if(!a.length){out.push([...c,...ut]);return}a.forEach((x,i)=>perm(a.filter((_,j)=>j!==i),[...c,x]))};perm(nu,[]);return out})();
 // a finished player's unlocked score stays until someone replaces him, so it counts as the slot's floor
 const kept=(stt,k)=>{const p=stt[k];return real(p)&&!locked(p)&&!live(p)&&last(p)&&!upcoming(p).length?cur(p):0};
 const totOf=(sq,stt)=>{const w=val(sq);let t=0;for(const k in w)t+=Math.max(w[k],kept(stt,k));return t};
 const bestBuild=(exP,exK,stt=st)=>{let bs=null,bv=-1;for(const o of ORD){const sq=build(exP,exK,o),v=totOf(sq,stt);if(v>bv){bv=v;bs=sq}}return C.hill?spread(bs,stt):bs};
 // the first slots grab every game when building, which can leave UTIL empty and make locks look free: move games between slots while the total goes up
 const DC=new Map,ds1=x=>{const k=x.p+"|"+x.g.gid;let d=DC.get(k);if(!d){d=dsOf([x])[0];DC.set(k,d)}return d};
 const spread=(sq,stt)=>{const K=Object.keys(sq).map(Number),fl={},v={};const sv=(k,q)=>Math.max(q.length?seqValue(q.map(ds1)):0,fl[k]);for(const k of K){fl[k]=kept(stt,k);v[k]=sv(k,sq[k])}
  for(let pass=0;pass<6;pass++){let moved=false;for(const a of K)for(let i=0;i<sq[a].length;i++){const x=sq[a][i],qa=sq[a].filter((_,j)=>j!==i),va=sv(a,qa);let bst=null;
   for(const b of K){if(b===a||!ok(x.p,slots[b]))continue;const hit=sq[b].filter(y=>Math.abs(y.g.start-x.g.start)<GAP);if(hit.length>1)continue;const y=hit[0],qb=sq[b].filter(z=>z!==y).concat(x).sort((m,n)=>m.g.start-n.g.start);let qa2=qa,va2=va;
    if(y&&ok(y.p,slots[a])&&!qa.some(z=>Math.abs(z.g.start-y.g.start)<GAP)){qa2=qa.concat(y).sort((m,n)=>m.g.start-n.g.start);va2=sv(a,qa2)}
    const vb=sv(b,qb),dl=va2+vb-v[a]-v[b];if(dl>.05&&(!bst||dl>bst.dl))bst={dl,b,qa2,va2,qb,vb}}
   if(bst){sq[a]=bst.qa2;v[a]=bst.va2;sq[bst.b]=bst.qb;v[bst.b]=bst.vb;moved=true;i=-1}}if(!moved)break}return sq};
 const seq=bestBuild(new Set,new Set),Wm=val(seq),W=k=>Wm[k]||0;
 const myProj=slots.reduce((a,_,k)=>a+(locked(st[k])?cur(st[k]):Math.max(cur(st[k]),W(k))),0);
 const oppProj=s.opp?s.opp.starters.reduce((a,p)=>{if(!real(p)||!P[p])return a;const c=(()=>{if(s.opp.sg[p]){const g=G(p).find(x=>x.gid===s.opp.sg[p]);return g&&g.actual||0}const c2=G(p).filter(g=>g.status!=="pre_game");return c2.length?c2[c2.length-1].actual||0:0})();const up=upcoming(p).map(g=>dist(P[p],g));return a+(s.opp.sg[p]?c:Math.max(c,up.length?seqValue(up):0))},0):null;
 const gap=oppProj==null?0:myProj-oppProj,adj=Math.max(0,Math.min(C.adjCap,-gap/10));
 const lines=[`Week ${s.round}: projected you ~${Math.round(myProj)} vs opponent ~${oppProj==null?"?":Math.round(oppProj)}${adj>0.5?` (behind: aiming ${adj.toFixed(1)} higher)`:adj<-0.5?` (ahead: locking ${(-adj).toFixed(1)} sooner)`:""}`];
 const actions=[];
 // RULE: judge each held score against every slot it could be locked in (whole-lineup cost)
 const STAR=q=>{const l=(SEAS()[q]||{}).l10||0,g=upcoming(q)[0];const bp=g?(1-C.formBlend)*g.proj+C.formBlend*(l||g.proj):0;return Math.max(l,bp)};
 const strands=(p,k2,c)=>ids.some(q=>{if(q===p||locked(q)||sf(q)<=0||!upcoming(q).length)return false;const need=STAR(q);if(need<30||c>=need)return false;return !slots.some((sl,kk)=>kk!==k2&&!locked(st[kk])&&ok(q,sl))});
 const BAN=ov&&ov.ban,BAD=roll?new Set(BAN||[]):new Set((()=>{try{return JSON.parse(localStorage.getItem("scuttle_lock_bad")||"[]")}catch(e){return[]}})());
 const dueToLock=(p,k)=>now-last(p).start>=C.settleH*36e5||[upcoming(p)[0],((seq[k]||[])[0]||{}).g].some(g=>g&&g.start-now<90*6e4);
 const base=totOf(seq,st);let best=null;
 slots.forEach((_,k)=>{const p=st[k];if(!real(p)||locked(p)||live(p)||!last(p)||BAD.has(p+"|"+last(p).gid)||!upcoming(p).length)return;if(!dueToLock(p,k))return;const c=cur(p);
  for(let k2=0;k2<slots.length;k2++){const o=st[k2];if(locked(o)||!ok(p,slots[k2]))continue;if(k2!==k&&real(o)&&(!ok(o,slots[k])||live(o)))continue;if(strands(p,k2,c))continue;
   const stt=[...st];stt[k2]=p;if(k2!==k)stt[k]=real(o)?o:"0";const ex=new Set([k2]),cost=Math.max(0,base-totOf(bestBuild(new Set([p]),ex,stt),stt)),gain=c-cost,pref=(slots[k2]==="UTIL"?1e3:0)+scarcity(k2);if(!best||gain>best.gain+1||(gain>best.gain-1&&pref<best.pref))best={p,k,k2,c,cost,gain,pref}}});
 if(best&&slots[best.k2]==="UTIL"){const p=best.p,k=best.k;const cand=slots.map((_,k3)=>k3).filter(k3=>slots[k3]!=="UTIL"&&!locked(st[k3])&&ok(p,slots[k3])&&(k3===k||!real(st[k3])||(ok(st[k3],slots[k])&&!live(st[k3])))).sort((x,y)=>(x===k?-1:0)-(y===k?-1:0)||scarcity(x)-scarcity(y));if(cand.length)best={...best,k2:cand[0]}}
 const bar=Math.max(C.lockFloor,C.lockMargin+adj);const daysLeft=new Set(ids.flatMap(p=>upcoming(p).map(g=>g.date))).size,floorOK=c=>daysLeft<C.lockMinDays||c>=C.lockMin;
 const bank=b=>b.c>=C.bankMin&&b.c>=((SEAS()[b.p]||{}).l10||0)+C.bankOver&&b.gain>=-C.bankTol;let want=!!(best&&(best.gain>=bar||bank(best))&&floorOK(best.c));
 if(C.rpOn&&!roll&&best&&floorOK(best.c)&&daysLeft>=C.rpDays&&(best.c<C.rpMax)&&(want||(C.rpBoth&&best.gain>-C.rpNear))){const r=await replay(s,now,best,last(best.p).gid,C);if(r){want=r.d>C.rpEdge;lines.push(`Replayed the week ${r.n}x: locking ${nm(best.p)} ${best.c} is ${r.d>=0?"+":""}${r.d.toFixed(1)} vs holding -> ${want?"lock":"hold"}`)}}
 if(want){actions.push({type:"lock",p:best.p,gid:last(best.p).gid,slot:best.k2,why:`${best.c} beats the ~${best.cost.toFixed(1)} the lineup gives up by locking him at ${slots[best.k2]}`});lines.push(`LOCK ${nm(best.p)} ${best.c} at ${slots[best.k2]}${best.k2!==best.k?` (moving from ${slots[best.k]})`:""}: costs ~${best.cost.toFixed(1)} of future value, +${best.gain.toFixed(1)}`)}
 else if(best)lines.push(`Best lock option: ${nm(best.p)} ${best.c} at ${slots[best.k2]} (+${best.gain.toFixed(1)}, needs +${bar.toFixed(1)}) -> hold${floorOK(best.c)?"":` (under the ${C.lockMin} minimum with ${daysLeft} game days left)`}`);
 const quiet=actions.length>0;
 // RULE: when someone new comes in, bench the smallest held score (shuffle if needed), and only if playing beats holding
 function chooseIn(k,next){const inP=next.p,p=st[k],today=next.g.date,Wk=W(k),Wsk=seqValue(dsOf((seq[k]||[]).slice(1))),cp=cur(p);
  const playsToday=x=>real(x)&&(!!live(x)||upcoming(x).some(g=>g.date===today));
  if(locked(inP)||live(inP))return null;let leaves=false;if(real(p)&&playsToday(p)){if(live(p)||locked(p))return null;if(Object.entries(seq).some(([kk,q])=>+kk!==k&&q.some(x=>x.p===p&&x.g.date===today)))leaves=true}if(real(p)&&playsToday(p)&&!leaves){const hg=upcoming(p).find(g=>g.date===today);if(!hg)return null;const holdV=seqValue(dsOf([{p,g:hg}].concat((seq[k]||[]).slice(1))));return{lost:cp,delta:Wk-holdV,set:[[k,inP]],why:`start ${nm(inP)} instead of letting ${nm(p)} play tonight in this slot (his ${cp} is replaced either way)`}}
  const j=st.indexOf(inP);
  if(j>=0){if(real(p)&&(leaves||!ok(p,slots[j]))){const ci=cur(inP);return{lost:ci+(leaves?0:cp),fill:j,delta:Wk-(leaves?Wsk:Math.max(cp,Wsk))+W(j)-Math.max(ci,W(j)),set:[[k,inP],[j,"0"]],why:`move ${nm(inP)} from ${slots[j]} to ${slots[k]}`+(real(p)?(leaves?`; ${nm(p)} moves to his own slot`:`; bench ${nm(p)} (${cp})`):"")}}const ci=cur(inP);return{lost:ci,delta:Wk+Math.max(cp,W(j))-Math.max(cp,Wsk)-Math.max(ci,W(j)),set:[[k,inP],[j,real(p)?p:"0"]],why:`move ${nm(inP)} from ${slots[j]} to ${slots[k]}${real(p)?`, ${nm(p)} (${cp}) to ${slots[j]}`:""} (gives up ${nm(inP)}'s ${ci})`}}
  if(leaves)return{lost:0,delta:Wk-Wsk,set:[[k,inP]],why:`start ${nm(inP)}; ${nm(p)} moves to his own slot`};const opts=[{lost:cp,delta:Wk-Math.max(cp,Wsk),set:[[k,inP]],why:real(p)?`bench ${nm(p)} (${cp})`:"empty slot"}];
  if(real(p))for(let kb=0;kb<slots.length;kb++){if(kb===k)continue;const h=st[kb];if(locked(h)||playsToday(h)||!ok(p,slots[kb]))continue;const ch=cur(h);opts.push({lost:ch,delta:Wk+Math.max(cp,W(kb))-Math.max(cp,Wsk)-Math.max(ch,W(kb)),set:[[k,inP],[kb,p]],why:`move ${nm(p)} (${cp}) to ${slots[kb]}, ${real(h)?`bench ${nm(h)} (${ch})`:"empty slot"}`})}
  opts.sort((a,b)=>Math.abs(b.delta-a.delta)>.05?b.delta-a.delta:a.lost-b.lost);return opts[0]}
 slots.forEach((sl,k)=>{const p=st[k];const tag=`${sl.padEnd(4)} ${real(p)?nm(p):"(empty)"}`;
  if(locked(p)){lines.push(`${tag}: locked at ${cur(p)}`);return}
  const T=W(k)+adj,next=(seq[k]||[])[0],lg=live(p);
  if(lg){const f=lg.frac||0,team=(P[p].team||""),mm=M[ESPN[team]||team]||{},blow=mm.margin>=C.blowMargin&&mm.period>=3?C.blowCut:1,q4=q4share(p);
   let rem=(lg.proj||0)*(1-f)*blow;if(q4!=null&&f>=.7)rem=(lg.proj||0)*q4/0.25*(1-f)*blow;
   const sd=Math.max(2,.45*(lg.proj||20)*Math.sqrt(Math.max(.05,1-f))),z=(T-(lg.actual||0)-rem)/sd,stay=1-0.5*(1+erf(z/Math.SQRT2));
   const alt=next&&next.p!==p&&next.g.start-now<C.checkLead*6e4*3?pGE(dist(P[next.p],next.g).map(v=>v*sf(next.p)),T):null;
   lines.push(`${tag}: live ${lg.actual} at ${Math.round(f*100)}%${blow<1?` (blowout: margin ${mm.margin})`:""}; chance to finish ≥${T.toFixed(1)}: ${Math.round(stay*100)}%${alt!=null?` vs ${nm(next.p)} fresh ${Math.round(alt*100)}%`:""}`);
   if(quiet||lg.status==="pre_game")return;
   if(f>=.6&&(lg.actual||0)>=T&&blow<1&&floorOK(lg.actual||0))actions.push({type:"lock",p,gid:lg.gid,slot:k,why:`${lg.actual} already beats the ~${T.toFixed(1)} target and his team is in a blowout`});
   else if(alt!=null&&alt-stay>=C.swapEdge&&ok(next.p,sl)&&!live(next.p)&&!locked(next.p)){const j=st.indexOf(next.p);if(j<0||ok(p,slots[j]))actions.push({type:"swap",live:true,slot:k,in:next.p,set:j<0?[[k,next.p]]:[[k,next.p],[j,p]],why:`${nm(next.p)} has a ${Math.round(alt*100)}% chance at ${T.toFixed(1)}+ vs ${Math.round(stay*100)}% for ${nm(p)} finishing there`})}
   return}
  const c=cur(p);
  if(next&&next.p!==p&&next.g.start-now<Math.max(C.horizonMin,C.fbHorizonMin)*6e4){const soon=next.g.start-now<C.horizonMin*6e4;const r=chooseIn(k,next),when=fmtT(next.g.start,{weekday:"short",hour:"numeric",minute:"2-digit"},roll);
   if(r&&r.delta>C.swapMin){lines.push(`${tag}: ${c} so far; start ${nm(next.p)} (${when}, proj ${next.g.proj.toFixed(1)}): ${r.why} [+${r.delta.toFixed(1)}]`);if(!quiet)actions.push({type:"swap",slot:k,in:next.p,set:r.set,fill:r.fill,d:r.delta,tip:next.g.start,soon,why:`start ${nm(next.p)} at ${sl}: ${r.why}`})}
   else lines.push(`${tag}: ${c} so far; NOT starting ${nm(next.p)} (${when}): ${r?`holding is worth more [${r.delta.toFixed(1)}]`:"holder also plays tonight or he is unavailable"}`);return}
  lines.push(`${tag}: ${c} so far, slot target ~${T.toFixed(1)}${next?`; next: ${nm(next.p)} ${fmtT(next.g.start,{weekday:"short",hour:"numeric"},roll)}`:""}`)});
 {const sw=actions.filter(a=>a.type==="swap"&&!a.live).sort((x,y)=>x.tip-y.tip);const groups=[];for(const a of sw){const g=groups[groups.length-1];if(g&&a.tip-g[0].tip<GAP)g.push(a);else groups.push([a])}
 for(const g of groups){if(g.length<2&&g[0].fill==null)continue;{const own={};let clash=false;for(const a of g)for(const [kk,pp] of a.set)if(real(pp)){if(own[kk]&&own[kk]!==pp)clash=true;own[kk]=pp}const keep=g.filter(a=>a.fill==null).sort((x,y)=>y.d-x.d)[0];if(clash&&keep){g.forEach(a=>{const i=actions.indexOf(a);if(a!==keep&&i>=0)actions.splice(i,1)});continue}}const s2=[...st],touched=new Set;for(const a of g)for(const [kk,pp] of a.set){if(pp==="0"&&touched.has(kk))continue;s2[kk]=pp;touched.add(kk)}
  const benched=st.filter(x=>real(x)&&!s2.includes(x));for(let kk=0;kk<s2.length;kk++)if(s2[kk]==="0"&&real(st[kk])){const f=benched.find(x=>ok(x,slots[kk])&&!locked(x));if(f){s2[kk]=f;benched.splice(benched.indexOf(f),1)}}
  const r=s2.filter(real),okm=new Set(r).size===r.length&&s2.every((x,kk)=>!real(x)||ok(x,slots[kk]));
  g.forEach(a=>{const i=actions.indexOf(a);if(i>=0)actions.splice(i,1)});
  if(!okm){const a0=g.find(a=>a.fill==null);if(a0)actions.push(a0);continue}
  const set=s2.map((x,kk)=>[kk,x]).filter(([kk,x])=>x!==st[kk]);if(!set.length)continue;
  actions.push({type:"swap",slot:g[0].slot,in:g[0].in,set,tip:g[0].tip,soon:g.some(a=>a.soon),why:g.map(a=>a.why).join(" + ")})}}
 const ahead=actions.filter(a=>a.type==="swap"&&!a.live),act=actions.filter(a=>!(a.type==="swap"&&!a.live&&!a.soon));
 return{snap:s,lines,actions:act,ahead,myProj,oppProj,adj,best,seq:Object.fromEntries(Object.entries(seq).map(([k,v])=>[slots[k],v.map(x=>nm(x.p)+" "+x.g.date+" "+x.g.proj.toFixed(1))])),W:Object.fromEntries(slots.map((s2,k)=>[s2,+W(k).toFixed(1)])),scar:Object.fromEntries(slots.map((s2,k)=>[s2,scarcity(k)]))}}
// RULE: before an early lock, play out the rest of the week many times both ways (same random scores) and keep the better choice
const RPC=new Map();
function rng(a){return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
async function rollOut(s,now,best,gid,lock,draw){const P={},slots=s.slots,st=[...s.starters],sg={...s.sg};
 for(const p in s.players){const o=s.players[p];P[p]={...o,games:(o.games||[]).map(g=>({...g,_f:g.status==="complete"?g.actual||0:draw[g.gid]}))}}
 const okS=(p,k)=>!real(p)||ok(p,slots[k]);const ban=new Set;
 if(lock){const i=st.indexOf(best.p);if(best.k2!==i){const o=st[best.k2];st[i]=real(o)?o:"0";st[best.k2]=best.p}sg[best.p]=gid}else ban.add(best.p+"|"+gid);
 const all=Object.values(P).flatMap(x=>x.games).filter(g=>g.status!=="complete");
 const T=[...new Set(all.map(g=>g.start-3e5).filter(t=>t>now))].sort((a,b)=>a-b);
 const lv=p=>real(p)&&P[p].games.some(g=>g.status==="in_game");
 for(const n of T){for(const g of all){if(g.start+9e6<=n){g.status="complete";g.actual=g._f;g.frac=1}else if(g.start<=n){g.status="in_game";g.frac=(n-g.start)/9e6;g.actual=Math.round(g._f*g.frac)}}
  for(let it=0;it<4;it++){const pl=await plan({snap:{...s,starters:[...st],sg:{...sg},players:P,opp:null},now:n,ban,rpOn:false});if(!pl)break;let ap=false;
   for(const x of pl.actions){if(x.type==="lock"){const i=st.indexOf(x.p);if(i<0||sg[x.p])continue;if(x.slot!=null&&x.slot!==i){const o=st[x.slot];if(!sg[o]&&okS(o,i)&&!lv(o)&&!lv(x.p)&&okS(x.p,x.slot)){st[i]=o;st[x.slot]=x.p}}sg[x.p]=x.gid;ap=true;break}
    const gi=P[x.in]&&P[x.in].games.find(g=>g.status==="pre_game"),tp=x.tip||(gi&&gi.start);if(!tp||tp-n>36e4||lv(x.in)||sg[x.in])continue;const bk=[...st];
    let bad=x.set.some(([k,p])=>(real(st[k])&&sg[st[k]])||(lv(st[k])&&!x.live&&st[k]!==p)||!okS(p,k)||(lv(p)&&st.indexOf(p)!==k));if(!bad){for(const [k,p] of x.set)st[k]=p;const r=st.filter(real);bad=new Set(r).size!==r.length}if(bad){st.splice(0,st.length,...bk);continue}ap=true}
   if(!ap)break}}
 return st.reduce((a,p)=>{if(!real(p)||!P[p])return a;const gs=P[p].games;if(sg[p]){const g=gs.find(g=>g.gid===sg[p]);return a+(g?g._f:0)}return a+(gs.length?gs[gs.length-1]._f:0)},0)}
async function replay(s,now,best,gid,C){const key=[best.p,gid,best.c,best.k2,etDay(now),s.starters.join(),Object.keys(s.sg||{}).sort().join()].join("|");if(RPC.has(key))return RPC.get(key);
 try{let seed=7;for(const ch of key)seed=(seed*31+ch.charCodeAt(0))|0;const R=rng(seed);let n=0,a=0,b=0;
 while(n<C.rpN){const draw={};for(const p in s.players)for(const g of s.players[p].games||[]){if(g.status==="complete")continue;const d=dist(s.players[p],g),v=d[Math.floor(R()*d.length)]||0,f=g.frac||0,w=R();draw[g.gid]=g.status!=="pre_game"&&f>0?(g.actual||0)+v*(1-f):w<sf(p)?v:0}
  const x=await rollOut(s,now,best,gid,true,draw)-await rollOut(s,now,best,gid,false,draw);n++;a+=x;b+=x*x;if(n%4===0)await new Promise(r=>setTimeout(r,0));if(n>=16&&n%8===0){const m=a/n,se=Math.sqrt(Math.max(.01,b/n-m*m)/n);if(Math.abs(m-C.rpEdge)>2.5*se)break}}
 const r={d:a/n,n,c:best.c,gain:best.gain};RPC.set(key,r);if(RPC.size>200)RPC.delete(RPC.keys().next().value);window.__rpLog&&window.__rpLog.push(r);return r}catch(e){log("replay check failed: "+e.message);return null}}
async function apply(pl){const C=cfg();if(C.live&&await ghActive()){if(pl.actions.length)log("GitHub runner is in charge of the lineup; browser not changing anything");return{deferred:true}}if(!C.live){if(pl.actions.length)log("practice mode: "+pl.actions.map(a=>a.type+" "+nm(a.p||a.in)).join(", "));return{practice:true}}
 const s=pl.snap,st=[...s.starters],sg={...s.sg},now=Date.now();
 const G=p=>((s.players[p]||{}).games||[]),isLive=p=>real(p)&&!!G(p).find(g=>g.status!=="complete"&&(g.status!=="pre_game"||g.start<=now));
 const okS=(p,k)=>!real(p)||ok(p,s.slots[k]);let n=0;
 for(const a of pl.actions){
  if(a.type==="lock"){const i=st.indexOf(a.p);if(i<0||sg[a.p])continue;if(a.slot!=null&&a.slot!==i){const o=st[a.slot];if(!sg[o]&&okS(o,i)&&!isLive(o)&&!isLive(a.p)&&ok(a.p,s.slots[a.slot])){st[i]=real(o)?o:"0";st[a.slot]=a.p}}sg[a.p]=a.gid;n++}
  else if(a.type==="swap"){if(isLive(a.in)||sg[a.in])continue;const gi=G(a.in).find(g=>g.status==="pre_game");const tip=a.tip||(gi&&gi.start);if(!tip||tip-now>C.checkLead*2*6e4)continue;
   const bak=[...st];let bad=false;for(const [k,p] of a.set){const h=st[k];if(sg[h]||(isLive(h)&&!a.live&&h!==p)||!okS(p,k)||(real(p)&&isLive(p)&&st.indexOf(p)!==k)){bad=true;break}}
   if(!bad){for(const [k,p] of a.set)st[k]=p;const r=st.filter(real);if(new Set(r).size!==r.length)bad=true}
   if(bad){st.splice(0,st.length,...bak);log("skipped unsafe swap: "+a.why);continue}n++}}
 if(!n)return null;
 const q="mutation update_matchup_leg($round:Int!,$leg:Int!,$league_id:Snowflake!,$roster_id:Int!,$starters:[String],$starters_games:Map){update_matchup_leg(round:$round,leg:$leg,league_id:$league_id,roster_id:$roster_id,starters:$starters,starters_games:$starters_games){starters starters_games}}";
 const r=await fetch("https://sleeper.com/graphql",{method:"POST",headers:{"content-type":"application/json",authorization:localStorage.token},body:JSON.stringify({query:q,variables:{round:s.round,leg:s.leg,league_id:LEAGUE,roster_id:s.rosterId,starters:st,starters_games:JSON.stringify(sg)}})}).then(r=>r.json());log("applied: "+JSON.stringify(r).slice(0,200));return r}
let ghChk=0,ghOn=false;async function ghActive(){if(window.__ghRunner)return false;if(Date.now()-ghChk<12e4)return ghOn;ghChk=Date.now();try{const c=JSON.parse(localStorage.getItem("scuttle_sync_cfg")||"{}");if(!c.token)return ghOn=false;const R=c.repo||"qlrtl/Z-4jpPnp-mDX2e";const j=await fetch(`https://api.github.com/repos/${R}/actions/workflows/lineup-runner.yml/runs?status=in_progress&per_page=1`,{headers:{authorization:"token "+c.token,accept:"application/vnd.github+json"}}).then(r=>r.json());ghOn=(j.total_count||0)>0}catch(e){}return ghOn}
let timer=null,busy=false,lastPlanJs=null,lastHb=0,pubBlock=0;const pub={};
function buildFallback(pl){const s=pl.snap;let cur=[...s.starters];const sg={...s.sg},steps=[];const C=cfg();
 for(const a of (pl.ahead||[]).slice().sort((x,y)=>x.tip-y.tip)){const nx=[...cur];let bad=false;for(const [k,p] of a.set){if(real(nx[k])&&sg[nx[k]]&&nx[k]!==p){bad=true;break}if(real(p)&&!ok(p,s.slots[k])){bad=true;break}nx[k]=p}const r=nx.filter(real);if(bad||new Set(r).size!==r.length||nx.join()===cur.join())continue;
  steps.push({tip:a.tip,notBefore:Math.max(a.tip-C.fbLeadMin*6e4,steps.length?steps[steps.length-1].tip+108e5:0),notAfter:a.tip-60e3,from:cur,to:nx,in:a.in,why:a.why});cur=nx}
 return{v:1,at:Date.now(),live:!!C.live&&!localStorage.getItem("scuttle_swaps_paused"),league:LEAGUE,round:s.round,leg:s.leg,roster:s.rosterId,sg,steps}}
async function setVar(name,value){const c=JSON.parse(localStorage.getItem("scuttle_sync_cfg")||"{}");if(!c.token)return 0;const R=c.repo||"qlrtl/Z-4jpPnp-mDX2e",H={authorization:"token "+c.token,accept:"application/vnd.github+json","content-type":"application/json"};let r=await fetch(`https://api.github.com/repos/${R}/actions/variables/${name}`,{method:"PATCH",headers:H,body:JSON.stringify({name,value})});if(r.status===404)r=await fetch(`https://api.github.com/repos/${R}/actions/variables`,{method:"POST",headers:H,body:JSON.stringify({name,value})});return r.status}
async function publish(pl){const now=Date.now();if(now<pubBlock)return;try{if(pl){const js=JSON.stringify(buildFallback(pl));if(js.replace(/"at":\d+,/,"")!==(lastPlanJs||"").replace(/"at":\d+,/,"")||now-lastHb>36e5){const st=await setVar("LINEUP_PLAN",js);pub.plan=st;pub.planAt=now;if(st===403){pubBlock=now+18e5;return}if(st<300)lastPlanJs=js}}
 if(now-lastHb>3*6e4){const st=await setVar("LINEUP_HB",String(now));pub.hb=st;if(st<300)lastHb=now}}catch(e){pub.err=e.message}}
async function retire(){try{await setVar("LINEUP_PLAN",JSON.stringify({v:1,at:Date.now(),live:false,steps:[]}))}catch(e){}}
async function tick(){if(busy)return;busy=true;try{const pl=await plan();if(!pl)return;log(pl.lines.join(" | "));if(pl.actions.length){const r=await apply(pl);if(r&&r.errors&&/illegal/i.test(JSON.stringify(r.errors))){const today=new Date().toLocaleDateString("en-CA",{timeZone:"America/New_York"});const lk=pl.actions.filter(x=>x.type==="lock"&&(((pl.snap.players[x.p]||{}).games||[]).find(g=>g.gid===x.gid)||{}).date<today);if(lk.length){let b=[];try{b=JSON.parse(localStorage.getItem("scuttle_lock_bad")||"[]")}catch(e){}lk.forEach(x=>b.push(x.p+"|"+x.gid));localStorage.setItem("scuttle_lock_bad",JSON.stringify(b.slice(-50)));log("Sleeper rejected locking an earlier game for "+lk.map(x=>nm(x.p)).join(", ")+"; not retrying it");const pl3=await plan();if(pl3&&pl3.actions.length)await apply(pl3)}}if(r&&r.data&&pl.actions.some(x=>x.type==="lock")){const pl2=await plan();if(pl2){log("re-planned after lock | "+pl2.lines.join(" | "));if(pl2.actions.length)await apply(pl2)}}}try{localStorage.setItem("scuttle_lineup_last",JSON.stringify({at:Date.now(),lines:pl.lines,actions:pl.actions.map(a=>({...a})),practice:!cfg().live}))}catch(e){}}catch(e){log("error: "+e.message)}finally{busy=false}}
async function collectQ4(){const sl=ms=>new Promise(r=>setTimeout(r,ms));const y=new Date(Date.now()-864e5).toLocaleDateString("en-CA",{timeZone:"America/New_York"}).replace(/-/g,"");const db=JSON.parse(localStorage.getItem("scuttle_q4db")||"{}");if((db.__days||[]).includes(y))return;const j=await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates="+y).then(r=>r.json()).catch(()=>null);for(const e of (j&&j.events)||[]){await sl(4000);const k=await fetch("https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event="+e.id).then(r=>r.ok?r.json():null).catch(()=>null);if(!k||!k.plays)continue;const idn={};(k.boxscore&&k.boxscore.players||[]).forEach(t=>(t.statistics||[]).forEach(s=>(s.athletes||[]).forEach(a=>{idn[a.athlete.id]=a.athlete.displayName})));const byName={};for(const i in idn)byName[idn[i]]=i;const F={},add=(pid,q,v)=>{if(!pid)return;(F[pid]=F[pid]||[0,0,0,0,0])[Math.min(q,5)-1]+=v};let m3=null;for(const p of k.plays){const q=(p.period&&p.period.number)||1,tx=p.text||"",ty=(p.type&&p.type.text)||"",par=(p.participants||[]).map(x=>x.athlete&&x.athlete.id);if(q===4&&m3==null)m3=Math.abs((p.awayScore||0)-(p.homeScore||0));if(p.scoringPlay&&par[0]){add(par[0],q,.5*(p.scoreValue||0)+(p.scoreValue===3?.5:0));const m=tx.match(/\((.+?) assists\)/);if(m)add(byName[m[1]]||par[1],q,1)}else if(/Rebound/i.test(ty)&&par[0])add(par[0],q,1);else{const b=tx.match(/^(.+?) blocks /);if(b)add(byName[b[1]],q,2);const s2=tx.match(/\((.+?) steals\)/);if(s2)add(byName[s2[1]],q,2);if(/Turnover|Bad Pass|Lost Ball|Traveling|Offensive Charge|Offensive Foul|Out of Bounds|3-Second|Double Dribble|Shot Clock/i.test(ty)&&par[0])add(par[0],q,-1)}}for(const pid in F){const n=idn[pid];if(!n)continue;(db[n]=db[n]||[]).push({d:y,q:F[pid].map(v=>Math.round(v*10)/10),m3});if(db[n].length>40)db[n].shift()}}db.__days=[...(db.__days||[]).slice(-60),y];try{localStorage.setItem("scuttle_q4db",JSON.stringify(db))}catch(e){}log("collected quarter splits for "+y)}
let qtimer=null;
function start(){stop();tick();timer=setInterval(tick,90*1000);const qt=()=>{const h=+new Date().toLocaleString("en-US",{timeZone:"America/New_York",hour:"numeric",hour12:false});if(h>=4&&h<=9)collectQ4().catch(()=>{})};qt();qtimer=setInterval(qt,60*6e4);log(`started (${cfg().live?"LIVE":"practice mode: logs only"})`)}
function stop(){timer&&clearInterval(timer);qtimer&&clearInterval(qtimer);timer=qtimer=null}
window.ScuttleLineup={replay,plan,tick,start,stop,collectQ4,cfg,logs,running:()=>!!timer,buildFallback,pub,retire};
})();