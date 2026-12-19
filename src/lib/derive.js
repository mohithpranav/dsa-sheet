import {DIFF,WORK,DREAM,RANKS} from './constants.js';import {now,ld,solved,sealed,isDue,tagsOf} from './helpers.js';
export function derive(P,meta){
  const list=Object.values(P).sort((a,b)=>(a.ord??0)-(b.ord??0));
  const topics=[],ti={};
  list.forEach(p=>{const t=p.topic||'Misc';if(!(t in ti)){ti[t]=topics.length;topics.push(t)}});
  const per=Math.max(1,Math.ceil(topics.length/WORK.length));
  const cities=WORK.map((w,i)=>({...w,i,topics:[],probs:[]}));
  const nT=topics.length,cw=cities.length,cityOf=i=>nT<cw?(i<nT-1?i:cw-1):Math.floor(i/per);
  topics.forEach((t,i)=>cities[cityOf(i)].topics.push(t));
  list.forEach(p=>cities[cityOf(ti[p.topic||'Misc'])].probs.push(p));
  cities.forEach(c=>{
    const s=[...c.probs].sort((a,b)=>DIFF[a.diff].r-DIFF[b.diff].r||(a.ord??0)-(b.ord??0));
    const fin=s.pop();
    s.forEach((p,k)=>{p._lm=k<7?c.lm[k]:c.n+' · stop '+(k+1);p._final=false;p._city=c.i});
    if(fin){fin._lm=c.lm[7];fin._final=true;fin._city=c.i;s.push(fin)}
    c.sorted=s;c.total=s.length;c.solved=s.filter(solved).length;c.sealed=s.filter(sealed).length;c.due=s.filter(isDue).length;
    c.cleared=!!fin&&solved(fin);c.prog=c.total?c.solved/c.total:0;
  });
  const days=new Set(meta.days||[]);let st=0;const d=new Date();if(!days.has(ld(d)))d.setDate(d.getDate()-1);while(days.has(ld(d))){st++;d.setDate(d.getDate()-1)}
  const sol=list.filter(solved);
  const xp=sol.reduce((a,p)=>a+DIFF[p.diff].xp,0)+(meta.passes||0)*5;
  let ri=0;RANKS.forEach((r,i)=>{if(xp>=r[1])ri=i});
  const due=list.filter(isDue).sort((a,b)=>a.nextDue-b.nextDue);
  const s={list,cities,topics,streak:st,best:Math.max(meta.best||0,st),solved:sol.length,total:list.length,sealedN:list.filter(sealed).length,xp,ri,due,passes:meta.passes||0,finals:cities.filter(c=>c.cleared).length,hardFinals:cities.filter(c=>c.cleared&&c.sorted[c.sorted.length-1].diff==='Hard').length};
  s.dreams=DREAM.map(dr=>{const [a,b]=dr.prog(s);return{...dr,a:Math.min(a,b),b,open:!!(meta.unlocked||{})[dr.id]}});
  return s;
}
export const nextCity=(D,i)=>D.cities.slice(i+1).find(c=>c.total);
export function patternRoutes(D){
  const m={};D.list.forEach(p=>tagsOf(p).forEach(t=>{(m[t]=m[t]||[]);if(!m[t].includes(p._city))m[t].push(p._city)}));
  return Object.entries(m).filter(([,c])=>c.length>1).map(([tag,cities])=>({tag,cities:cities.sort((a,b)=>a-b)}));
}
