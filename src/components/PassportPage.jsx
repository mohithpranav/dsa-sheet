import {useEffect,useState} from 'react';
import {RANKS,CONFV} from '../lib/constants.js';
import {solved,sealed,isDue,tagsOf,localTime,fmtDate} from '../lib/helpers.js';
import {nextCity} from '../lib/derive.js';
import {useClock} from './common.jsx';
import '../dashboard.css';
import '../passport.css';

const CODE={'New York':'NYC','San Francisco':'SFO','Hyderabad':'HYD','Singapore':'SIN','Sydney':'SYD','Seoul':'SEL','Tokyo':'TYO','Dubai':'DXB','Berlin':'BER','Stockholm':'STO','Amsterdam':'AMS','Paris':'PAR','Munich':'MUC','Dublin':'DUB','London':'LON','Zurich':'ZRH','Toronto':'YTO','Seattle':'SEA'};
const code=n=>CODE[n]||n.slice(0,3).toUpperCase();
const pad2=n=>String(n).padStart(2,'0');

/* Decorative machine-readable zone, like the bottom of a real passport. */
function mrz(name,D){
  const clean=s=>s.toUpperCase().replace(/[^A-Z0-9]+/g,'<');
  const l1=('P<DSA'+clean(name)+'<<'+clean(RANKS[D.ri][0])).padEnd(44,'<').slice(0,44);
  const l2=(pad2(D.solved)+'S'+pad2(D.total)+'<'+pad2(D.sealedN)+'STAMP<'+pad2(D.finals)+'PASS<'+pad2(D.passes)+'CUST<'+pad2(D.best)+'STRK').padEnd(44,'<').slice(0,44);
  return[l1,l2];
}

function Meter({v,of,n=20,red}){
  const lit=of?Math.round(v/of*n):0;
  return <span className="nd-meter" aria-hidden="true">{Array.from({length:n},(_,i)=><i key={i} className={i<lit?(red?'red':'on'):''}/>)}</span>;
}

function Stop({D,c,state,num,open,onToggle,onJournal,onFly,onCustoms}){
  const due=c.sorted.filter(isDue);
  return(
    <li className={'jy-stop '+state}>
      <div className="jy-rail"><i className="jy-node"/></div>
      <div className="jy-body">
        <button className="jy-head" onClick={onToggle} aria-expanded={open} disabled={!c.total}>
          <span className="jy-meta">
            <span className="nd-lb">Stop {pad2(num)} · {code(c.n)} · {localTime(c.n)}</span>
            <span className="jy-city">{c.n}</span>
            <span className="jy-topics">{c.total?c.topics.join(' · '):'Ahead on the route'}</span>
          </span>
          {c.total>0&&<span className={'jy-stamp'+(c.cleared&&c.sealed===c.total?' full':c.solved?' part':'')} title={c.sealed+' of '+c.total+' stamped'}>
            <b>{code(c.n)}</b><small>{c.sealed}/{c.total}</small>
          </span>}
        </button>
        {c.total>0&&<>
          <div className="jy-lms" aria-label={c.solved+' of '+c.total+' landmarks lit'}>
            {c.sorted.map(p=><i key={p.id} title={p._lm+' · '+p.name} className={(isDue(p)?'due':sealed(p)?'seal':solved(p)?'lit':'')+(p._final?' fin':'')}/>)}
          </div>
          <div className="jy-prog"><Meter v={c.solved} of={c.total} n={24}/><span className="nd-lb">{c.solved}/{c.total} lit · {c.sealed} stamped{c.due?' · ':''}{c.due>0&&<span className="nd-red-t">{c.due} due</span>}</span></div>
        </>}
        {open&&c.total>0&&<div className="jy-open">
          <div className="jy-acts">
            <button onClick={()=>onFly(c.i)}>Fly there ✈</button>
            {due.length>0&&<button className="nd-red" onClick={()=>onCustoms(due,c.n+' customs')}>Customs here · {due.length}</button>}
          </div>
          <div className="jy-list">
            {c.sorted.map(p=>(
              <button key={p.id} className="jy-row" onClick={()=>onJournal(p.id)}>
                <span className={'jy-g'+(solved(p)?' s':p.status==='Attempted'?' a':'')+(isDue(p)?' d':'')}/>
                <span className="jy-n"><b>{p.name}</b><small>{p._lm}{p._final?' · FINAL ROUND':''}</small></span>
                <span className={'jy-d'+(isDue(p)?' red':'')}>{!solved(p)?p.diff.toUpperCase():isDue(p)?'OVERDUE':sealed(p)?'STAMPED':'LIT'}</span>
              </button>
            ))}
          </div>
        </div>}
      </div>
    </li>
  );
}

function BoardingPass({from,to,done}){
  return(
    <li className={'jy-pass'+(done?' ok':'')}>
      <div className="jy-rail"/>
      <div className="jy-ticket">
        <span className="nd-lb">Boarding pass</span>
        <span className="jy-route"><b>{code(from.n)}</b><i>{'· · · ✈ · · ·'}</i><b>{code(to.n)}</b></span>
        <span className="nd-lb">{done?'Issued · final round cleared':'Clear the final round in '+from.n}</span>
      </div>
    </li>
  );
}

export default function PassportPage({D,t,email,open,top,onJournal,onCustoms,onOpenDream,onFly}){
  useClock();
  const cities=D.cities;
  const curIdx=(()=>{const a=cities.filter(c=>c.total);const c=a.find(c=>!c.cleared)||a[a.length-1];return c?c.i:0})();
  const [openSet,setOpenSet]=useState(()=>new Set([curIdx]));
  useEffect(()=>{if(open)setOpenSet(new Set([curIdx]))},[open]); // reopen at the current stop
  if(!open)return <main id="pass" className="ndv" style={{top}} aria-label="Passport and journey"/>;

  const r=RANKS[D.ri],nx=RANKS[D.ri+1];
  const name=(email||'Traveller').split('@')[0].replace(/[._-]+/g,' ');
  const [m1,m2]=mrz(name,D);
  const meta=t.getMeta();
  const issued=(meta.days||[]).slice().sort()[0];
  const cur=cities[curIdx],nxt=cur?nextCity(D,cur.i):null;
  const active=cities.filter(c=>c.total),stopNum=active.findIndex(c=>c.i===curIdx)+1;
  const toggle=i=>setOpenSet(s=>{const n=new Set(s);n.has(i)?n.delete(i):n.add(i);return n});

  const tag={};D.list.filter(solved).forEach(p=>{const ts=tagsOf(p);(ts.length?ts:[(p.topic||'misc')]).forEach(x=>{(tag[x]=tag[x]||[]).push(CONFV[p.conf]||1)})});
  const weak=Object.entries(tag).map(([x,a])=>[x,a.reduce((s,y)=>s+y,0)/a.length,a.length]).sort((a,b)=>a[1]-b[1]).slice(0,6);

  // Interleave stops with boarding passes between consecutive open cities.
  const items=[];
  cities.forEach((c,k)=>{
    const state=!c.total?'ahead':c.cleared?'done':c.i===curIdx?'cur':'open';
    items.push(<Stop key={'s'+c.i} D={D} c={c} num={k+1} state={state} open={openSet.has(c.i)} onToggle={()=>toggle(c.i)} onJournal={onJournal} onFly={onFly} onCustoms={onCustoms}/>);
    const nx2=c.total?nextCity(D,c.i):null;
    if(nx2&&(c.cleared||c.i===curIdx))items.push(<BoardingPass key={'b'+c.i} from={c} to={nx2} done={c.cleared}/>);
  });

  return(
    <main id="pass" className="ndv open" style={{top}} aria-label="Passport and journey">
      <div className="nd">
        <section className="jy-cover">
          <div className="jy-cover-top">
            <div>
              <span className="nd-lb">Passport · DSA World Tour</span>
              <h2 className="jy-title">PASSPORT</h2>
            </div>
            <div className="jy-chip" aria-hidden="true"><i/><i/><i/><i/></div>
          </div>
          <div className="jy-fields">
            <div><span className="nd-lb">Holder</span><b>{name}</b></div>
            <div><span className="nd-lb">Rank</span><b>{r[0]}</b></div>
            <div><span className="nd-lb">Miles</span><b>{(D.xp*10).toLocaleString()}</b></div>
            <div><span className="nd-lb">Issued</span><b>{issued?fmtDate(new Date(issued)).toUpperCase():'—'}</b></div>
          </div>
          <div className="jy-rank"><Meter v={nx?D.xp-r[1]:1} of={nx?nx[1]-r[1]:1} n={40}/><span className="nd-lb">{nx?(nx[1]-D.xp)+' xp to '+nx[0]:'Top rank reached'}</span></div>
          <div className="jy-stats">
            {[['Landmarks lit',D.solved+'/'+D.total],['Stamps sealed',D.sealedN],['Boarding passes',D.finals],['Customs passed',D.passes],['Streak · best',D.streak+' · '+D.best]].map(([l,v])=>(
              <div key={l}><span className="nd-lb">{l}</span><span className="nd-num">{v}</span></div>
            ))}
          </div>
          <div className="jy-mrz" aria-hidden="true"><span>{m1}</span><span>{m2}</span></div>
        </section>

        <div className="jy-cols">
          <section className="nd-tile jy-journey">
            <header>
              <span className="nd-lb">Journey · stop {pad2(stopNum)} of {pad2(active.length)}</span>
              <button onClick={()=>setOpenSet(s=>s.size?new Set():new Set(active.map(c=>c.i)))}>{openSet.size?'Collapse all':'Expand all'}</button>
            </header>
            <div className="jy-legend" aria-hidden="true">
              <span><i/>not visited</span><span><i className="lit"/>lit</span><span><i className="seal"/>stamped</span><span><i className="due"/>visa expired</span><span><i className="fin"/>final round</span>
            </div>
            <ol className="jy-line">{items}</ol>
          </section>

          <aside className="jy-side">
            {cur&&<section className={'nd-tile'+(cur.due?' hot':'')}>
              <header><span className="nd-lb">You are here</span><span className="nd-lb">{localTime(cur.n)}</span></header>
              <span className="nd-num" style={{fontSize:40}}>{cur.n}</span>
              <span className="nd-lb">{cur.topics.join(' · ')}</span>
              <Meter v={cur.solved} of={cur.total} n={24}/>
              <span className="nd-lb">{cur.total-cur.solved} landmarks to go{nxt?' · next: '+nxt.n:''}</span>
              <div className="jy-acts">
                <button className="nd-red" onClick={()=>onFly(cur.i)}>Fly there ✈</button>
                <button onClick={()=>{toggle(cur.i);document.querySelector('.jy-stop.cur')?.scrollIntoView({behavior:'smooth',block:'center'})}}>Show stop</button>
              </div>
            </section>}

            <section className="nd-tile">
              <header><span className="nd-lb">Postcards</span><span className="nd-lb">{D.dreams.filter(d=>d.open).length}/{D.dreams.length}</span></header>
              <div className="jy-cards">
                {D.dreams.map(d=>(
                  <button key={d.id} className={'jy-card'+(d.open?' ok':'')} onClick={()=>onOpenDream(d.id)}>
                    <span className="nd-lb">{d.open?'Collected':'Locked'}</span>
                    <b>{d.n}</b>
                    <small>{d.open?d.lm.join(' · '):d.req}</small>
                    {!d.open&&<span className="jy-pc"><Meter v={d.a} of={d.b} n={16}/><em>{d.a}/{d.b}</em></span>}
                  </button>
                ))}
              </div>
            </section>

            <section className="nd-tile">
              <header><span className="nd-lb">Weakest patterns</span></header>
              {weak.length?<div className="nd-rows">
                {weak.map(([x,v,n])=>(
                  <div className="nd-row" key={x} style={{gridTemplateColumns:'minmax(0,1fr) minmax(0,110px) auto'}}>
                    <span title={x}>{x}<small>{n}</small></span>
                    <Meter v={v} of={3} n={12} red={v<1.8}/>
                    <em>{v.toFixed(1)}</em>
                  </div>
                ))}
              </div>:<p className="nd-empty">Solve and tag a few problems to see your weak spots.</p>}
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}
