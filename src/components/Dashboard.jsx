import {useEffect,useMemo,useRef,useState} from 'react';
import {DIFF,CONF,CONFV,RANKS} from '../lib/constants.js';
import {ld,now,solved,sealed,isDue,fmtDate,safeLink} from '../lib/helpers.js';
import {Select} from './common.jsx';
import '../dashboard.css';

const dayKey=t=>ld(new Date(t));
const DIFF_N={Easy:1,Medium:2,Hard:3},DIFF_S={Easy:'Easy',Medium:'Med',Hard:'Hard'};

/* ---------- small visual pieces ---------- */
function Ring({pct,children}){
  const S=240,N=72,r=S/2-12,lit=Math.round(pct/100*N);
  return(
    <div className="nd-ring">
      <svg viewBox={`0 0 ${S} ${S}`} aria-hidden="true">
        {Array.from({length:N},(_,i)=>{const a=i/N*2*Math.PI-Math.PI/2,head=lit>0&&i===lit-1;
          return <circle key={i} cx={S/2+r*Math.cos(a)} cy={S/2+r*Math.sin(a)} r={head?5:3} className={head?'hd':i<lit?'on':''}/>})}
      </svg>
      <div className="nd-ringc">{children}</div>
    </div>
  );
}
function Meter({v,of,n=20,sq,red}){
  const lit=of?Math.round(v/of*n):0;
  return <span className={'nd-meter'+(sq?' sq':'')} aria-hidden="true">{Array.from({length:n},(_,i)=><i key={i} className={i<lit?(red?'red':'on'):''}/>)}</span>;
}
function Tile({span,label,hot,action,className,children}){
  return(
    <section className={'nd-tile '+span+(hot?' hot':'')+(className?' '+className:'')}>
      <header><span className="nd-lb">{label}</span>{action}</header>
      {children}
    </section>
  );
}

/* ---------- numbers for the overview ---------- */
function stats(D,meta){
  const L=D.list,sol=L.filter(solved);
  const act={};
  L.forEach(p=>{if(p.solvedAt&&p.touched)act[dayKey(p.solvedAt)]=(act[dayKey(p.solvedAt)]||0)+1;(p.hist||[]).forEach(h=>{act[dayKey(h.t)]=(act[dayKey(h.t)]||0)+1})});
  (meta.days||[]).forEach(d=>{act[d]=act[d]||1});
  const days=[];const st=new Date();st.setDate(st.getDate()-(7*17-1)-st.getDay());
  for(let i=0;i<7*18;i++){const d=new Date(st);d.setDate(st.getDate()+i);if(d>new Date())break;days.push(ld(d))}
  const week=[];for(let i=6;i>=0;i--){const d=new Date();d.setDate(d.getDate()-i);week.push([ld(d),d.toLocaleDateString(undefined,{weekday:'narrow'})])}
  const up=[];
  for(let i=0;i<14;i++){const a=new Date();a.setHours(0,0,0,0);a.setDate(a.getDate()+i);const b=new Date(a);b.setDate(a.getDate()+1);
    up.push([i?a.toLocaleDateString(undefined,{weekday:'narrow'}):'T',L.filter(p=>solved(p)&&p.nextDue&&(i?p.nextDue>=+a:true)&&p.nextDue<+b).length])}
  const byD=['Easy','Medium','Hard'].map(d=>{const a=L.filter(p=>p.diff===d);return[d,a.filter(solved).length,a.length]});
  const conf={Low:0,Medium:0,High:0};sol.forEach(p=>conf[p.conf||'Low']++);
  const topics=D.topics.map(t=>{const a=L.filter(p=>(p.topic||'Misc')===t);return{t,city:a[0]?D.cities[a[0]._city]?.n:'',n:a.length,s:a.filter(solved).length,due:a.filter(isDue).length}});
  const weak=topics.map(o=>{const a=sol.filter(p=>(p.topic||'Misc')===o.t);return{...o,c:a.length?a.reduce((x,p)=>x+(CONFV[p.conf]||1),0)/a.length:0}}).filter(o=>o.s).sort((a,b)=>a.c-b.c).slice(0,4);
  const order=D.cities.flatMap(c=>c.sorted);
  const next=order.filter(p=>!solved(p)).slice(0,4);
  const soon=D.due.length?D.due:order.filter(p=>solved(p)&&p.nextDue&&p.nextDue-now()<2*864e5).sort((a,b)=>a.nextDue-b.nextDue);
  return{L,sol,act,days,week,up,byD,conf,topics,weak,next,soon,pct:L.length?Math.round(sol.length/L.length*100):0};
}

function Overview({D,s,onJournal,onCustoms,onTracker}){
  const r=RANKS[D.ri],nx=RANKS[D.ri+1];
  const today=ld();
  return(
    <div className="nd-grid">
      <Tile span="s4" label="Sheet progress" action={<button onClick={()=>onTracker({})}>Tracker →</button>}>
        <Ring pct={s.pct}>
          <span className="nd-num">{s.pct}%</span>
          <span className="nd-lb">{s.sol.length} / {s.L.length} solved</span>
        </Ring>
        <div className="nd-trio">
          {s.byD.map(([d,a,n])=><div key={d}><span className="nd-lb">{DIFF_S[d]}</span><span className="nd-num" style={{fontSize:26}}>{a}<span style={{color:'var(--dim)'}}>/{n}</span></span></div>)}
        </div>
      </Tile>

      <Tile span="s4" label={D.due.length?'Visas expired':'Revisions soon'} hot={D.due.length>0}
        action={<button className={D.due.length?'nd-red':''} onClick={onCustoms}>{D.due.length?'Start customs':'Random check'}</button>}>
        <div style={{display:'flex',alignItems:'baseline',gap:12}}>
          <span className={'nd-num'+(D.due.length?' nd-red-t':'')} style={{fontSize:64}}>{D.due.length}</span>
          <span className="nd-lb">{D.due.length===1?'problem due':'problems due'}</span>
        </div>
        <div className="nd-list">
          {s.soon.slice(0,4).map(p=>(
            <button key={p.id} className="nd-item" onClick={()=>onJournal(p.id)}>
              <span><b>{p.name}</b><small>{p.topic} · {p._lm}</small></span>
              <span className={'nd-mono'} style={{fontSize:11,color:isDue(p)?'var(--red)':'var(--dim)'}}>{isDue(p)?'OVERDUE':fmtDate(p.nextDue).toUpperCase()}</span>
            </button>
          ))}
          {!s.soon.length&&<p className="nd-empty">Nothing due. Every visa is still valid.</p>}
          {s.soon.length>4&&<button className="nd-more" onClick={()=>onTracker({chip:'due',sort:'due'})}>See all revisions →</button>}
        </div>
      </Tile>

      <Tile span="s4" label="Up next on your route">
        <div className="nd-list">
          {s.next.map((p,i)=>(
            <button key={p.id} className="nd-item" onClick={()=>onJournal(p.id)}>
              <span><b>{i===0&&<span className="nd-red-t">● </span>}{p.name}</b><small>{p.topic} · {DIFF_S[p.diff].toUpperCase()}</small></span>
              <Meter v={DIFF_N[p.diff]} of={3} n={3} sq/>
            </button>
          ))}
          {!s.next.length&&<p className="nd-empty">Every problem on the sheet is solved.</p>}
        </div>
      </Tile>

      <Tile span="s3" label="Streak" className="nd-stat">
        <div style={{display:'flex',alignItems:'baseline',gap:10}}><span className="nd-num">{D.streak}</span><span className="nd-lb">{D.streak===1?'day':'days'} · best {D.best}</span></div>
        <div className="nd-week">{s.week.map(([d,l])=><span key={d}><i className={(s.act[d]?'on':'')+(d===today?' today':'')}/>{l}</span>)}</div>
      </Tile>
      <Tile span="s3" label="Stamps sealed" className="nd-stat">
        <span className="nd-num">{D.sealedN}</span>
        <span className="nd-lb">solved with a key insight</span>
      </Tile>
      <Tile span="s3" label="Customs passed" className="nd-stat">
        <span className="nd-num">{D.passes}</span>
        <span className="nd-lb">revisions you got right</span>
      </Tile>
      <Tile span="s3" label="Rank" className="nd-stat">
        <span className="nd-num" style={{fontSize:34}}>{r[0]}</span>
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          <Meter v={nx?D.xp-r[1]:1} of={nx?nx[1]-r[1]:1} n={16}/>
          <span className="nd-lb">{(D.xp*10).toLocaleString()} miles{nx?' · '+(nx[1]-D.xp)+' xp to '+nx[0]:''}</span>
        </div>
      </Tile>

      <Tile span="s7" label="Activity · 18 weeks">
        <div className="nd-heat">
          {s.days.map(d=>{const n=s.act[d]||0;return <i key={d} title={d+': '+n} className={d===today?'today':''} style={n?{background:`rgba(242,242,242,${Math.min(1,.35+n*.2)})`}:undefined}/>})}
        </div>
      </Tile>
      <Tile span="s5" label="Revisions · next 14 days">
        <div className="nd-cols">
          {s.up.map(([l,n],i)=>(
            <div key={i} className={i?'':'td'}>
              <span>{l}</span>
              {Array.from({length:Math.min(n,8)},(_,k)=><i key={k}/>)}
              {n===0&&<i className="ghost"/>}
              <em>{n>8?n:n||''}</em>
            </div>
          ))}
        </div>
        <span className="nd-lb" style={{fontSize:10}}>T = today, including overdue</span>
      </Tile>

      <Tile span="s5" label="Confidence on solved">
        <div className="nd-trio">
          {[['Low',s.conf.Low],['Medium',s.conf.Medium],['High',s.conf.High]].map(([k,v])=>(
            <div key={k}><span className="nd-lb">{k}</span><span className={'nd-num'+(k==='Low'&&v?' nd-red-t':'')}>{v}</span><Meter v={v} of={s.sol.length||1} n={10}/></div>
          ))}
        </div>
        <span className="nd-lb" style={{marginTop:6}}>Weakest patterns</span>
        <div className="nd-rows">
          {s.weak.map(o=>(
            <div className="nd-row nd-link" key={o.t} role="button" tabIndex={0} title={'Show '+o.t+' in the tracker'}
              onClick={()=>onTracker({topic:o.t,chip:'solved',sort:'conf'})} onKeyDown={e=>e.key==='Enter'&&onTracker({topic:o.t,chip:'solved',sort:'conf'})}>
              <span title={o.t}>{o.t}</span>
              <Meter v={o.c} of={3} n={20} red={o.c<1.8}/>
              <em>{o.c.toFixed(1)} / 3</em>
            </div>
          ))}
          {!s.weak.length&&<p className="nd-empty">Solve a few problems to see where you are shaky.</p>}
        </div>
      </Tile>
      <Tile span="s7" label="By pattern">
        <div className="nd-rows two">
          {s.topics.map(o=>(
            <div className="nd-row nd-link" key={o.t} role="button" tabIndex={0} title={'Show '+o.t+' in the tracker'}
              onClick={()=>onTracker({topic:o.t})} onKeyDown={e=>e.key==='Enter'&&onTracker({topic:o.t})}>
              <span title={o.t}>{o.t}<small>{o.city}</small></span>
              <Meter v={o.s} of={o.n} n={16}/>
              <em>{o.due?<span className="nd-red-t">{o.due}! </span>:''}{o.s}/{o.n}</em>
            </div>
          ))}
        </div>
      </Tile>
    </div>
  );
}

/* ---------- tracker ---------- */
const CHIPS=[['all','All'],['todo','To do'],['due','Due',true],['solved','Solved'],['unsealed','No insight']];
const chipTest={all:()=>true,todo:p=>!solved(p),due:p=>isDue(p),solved:p=>solved(p),unsealed:p=>solved(p)&&!sealed(p)};
const SORTS=[['route','Route order'],['due','Next revision'],['conf','Confidence'],['diff','Difficulty'],['name','Name']];

function Tracker({D,t,open,onJournal,init={}}){
  const [chip,setChip]=useState(init.chip||'all');
  const [q,setQ]=useState('');
  const [topic,setTopic]=useState(init.topic||'');
  const [sort,setSort]=useState(init.sort||'route');
  const [st,setSt]=useState({}); // explicit open/closed per pattern; unset = default
  const searchRef=useRef();

  useEffect(()=>{
    if(!open)return;
    const f=e=>{if(e.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)){e.preventDefault();searchRef.current?.focus()}};
    addEventListener('keydown',f);return()=>removeEventListener('keydown',f);
  },[open]);

  const all=useMemo(()=>D.cities.flatMap(c=>c.sorted),[D]);
  const qq=q.trim().toLowerCase();
  const base=all.filter(p=>(!topic||p.topic===topic)&&(!qq||[p.name,p.topic,p.sub,p.insight,p.approach,p.tags,p._lm].join(' ').toLowerCase().includes(qq)));
  const rows=base.filter(chipTest[chip]);
  const key={due:p=>solved(p)?(p.nextDue||9e15):9.5e15,conf:p=>solved(p)?(CONFV[p.conf]||1):9,diff:p=>DIFF[p.diff].r,name:p=>p.name.toLowerCase()}[sort];
  const sorted=sort==='route'?rows:rows.slice().sort((a,b)=>{const x=key(a),y=key(b);return x>y?1:x<y?-1:0});

  // Group by pattern in route order (only when not re-sorted).
  const groups=[];
  if(sort==='route'){const at={};sorted.forEach(p=>{const k=p.topic||'Misc';if(!(k in at)){at[k]=groups.length;groups.push({k,items:[]})}groups[at[k]].items.push(p)})}
  // Collapsed by default; open on their own while searching/filtering so matches are visible.
  const narrowed=!!(qq||topic||chip!=='all');
  useEffect(()=>setSt({}),[narrowed]);
  const isOpen=k=>k in st?st[k]:narrowed;
  const toggleGroup=k=>setSt(s=>({...s,[k]:!isOpen(k)}));
  const allClosed=groups.length>0&&groups.every(g=>!isOpen(g.k));
  const setAll=open=>setSt(Object.fromEntries(groups.map(g=>[g.k,open])));

  const toggleSolved=(p,e)=>{
    if(e.shiftKey&&!solved(p)){p.status=p.status==='Attempted'?'Not Started':'Attempted';t.save(p);return}
    t.setSolved(p,!solved(p));
  };
  const setConf=(p,c)=>{p.conf=c;t.save(p)};

  const row=p=>{
    const lk=safeLink(p.link),due=isDue(p);
    return(
      <div className="nd-tr" key={p.id}>
        <button className={'sg'+(solved(p)?' s':p.status==='Attempted'?' a':'')+(due?' d':'')}
          title={(solved(p)?'Solved':p.status)+' · click to '+(solved(p)?'undo':'mark solved')+(solved(p)?'':' · shift+click: attempted')}
          aria-label={(solved(p)?'Mark not solved: ':'Mark solved: ')+p.name} onClick={e=>toggleSolved(p,e)}/>
        <div className="nm">
          {lk?<a href={lk} target="_blank" rel="noopener noreferrer">{p.name} ↗</a>:<span className="t">{p.name}</span>}
          <small>{p.sub?p.sub+' · ':''}{D.cities[p._city]?.n} · {p._lm}</small>
          {solved(p)&&(p.insight?<p>{p.insight}</p>:<p className="none">NO KEY INSIGHT YET</p>)}
        </div>
        <div className="df"><span>{DIFF_S[p.diff].toUpperCase()}</span><Meter v={DIFF_N[p.diff]} of={3} n={3} sq/></div>
        <div className="nd-conf" role="group" aria-label={'Confidence for '+p.name}>
          {CONF.map((c,i)=><button key={c} className={i<(CONFV[p.conf||'Low']||1)?'on':''} title={'Confidence: '+c} aria-label={'Confidence '+c} aria-pressed={(p.conf||'Low')===c} onClick={()=>setConf(p,c)}/>)}
        </div>
        <div className={'due'+(due?' red':'')}>{!solved(p)?'—':due?'OVERDUE':p.nextDue?fmtDate(p.nextDue).toUpperCase():''}</div>
        <button className="open" onClick={()=>onJournal(p.id)}>Open</button>
      </div>
    );
  };

  return(
    <section className="nd-tile nd-tracker s12">
      <div className="nd-bar">
        <div className="nd-line">
          <label className="nd-search">
            <span className="nd-mono" style={{color:'var(--dim)'}}>⌕</span>
            <input ref={searchRef} type="search" placeholder="Search problems, insights, tags" value={q} onChange={e=>setQ(e.target.value)} aria-label="Search problems"/>
            <kbd>/</kbd>
          </label>
          <Select label="Pattern" value={topic} onChange={setTopic} options={[['','All patterns'],...D.topics.map(x=>[x,x])]}/>
          <Select label="Sort" value={sort} onChange={setSort} options={SORTS}/>
        </div>
        <div className="nd-line" style={{justifyContent:'space-between'}}>
          <div className="nd-chips">
            {CHIPS.map(([k,l,red])=><button key={k} className={(chip===k?'on':'')+(red?' red':'')} aria-pressed={chip===k} onClick={()=>setChip(k)}>{l}<b>{base.filter(chipTest[k]).length}</b></button>)}
          </div>
          {sort==='route'&&groups.length>1&&<button onClick={()=>setAll(allClosed)}>{allClosed?'Expand all':'Collapse all'}</button>}
        </div>
      </div>
      {!sorted.length&&<div className="nd-none">No problems match. Try another filter.</div>}
      {sort==='route'
        ?groups.map(g=>{
          const full=all.filter(p=>(p.topic||'Misc')===g.k),done=full.filter(solved).length,isClosed=!isOpen(g.k);
          return(
            <div className="nd-group" key={g.k}>
              <h4 onClick={()=>toggleGroup(g.k)} aria-expanded={!isClosed}>
                <span className="car">{isClosed?'+':'−'}</span>
                <span className="nd-lb">{g.k}<small>{D.cities[full[0]?._city]?.n}</small></span>
                <span className="gr"><Meter v={done} of={full.length} n={12}/>{done}/{full.length}</span>
              </h4>
              {!isClosed&&g.items.map(row)}
            </div>
          );
        })
        :sorted.map(row)}
    </section>
  );
}

// view: 'dash' (overview tiles) or 'track' (problem list). Both share the page shell.
export default function Dashboard({D,t,email,view,top,onJournal,onCustoms,onTracker,trackInit}){
  const open=!!view,isTrack=view==='track';
  const s=view==='dash'?stats(D,t.getMeta()):null;
  const date=new Date().toLocaleDateString(undefined,{weekday:'short',day:'numeric',month:'short'});
  const todo=D.total-D.solved;
  return(
    <main id="dash" className={'ndv'+(open?' open':'')} style={{top}} aria-label={isTrack?'Tracker':'Dashboard'}>
      {open&&<div className="nd">
        <div className="nd-top">
          <div>
            <span className="nd-lb">{date} · {isTrack?'Tracker':RANKS[D.ri][0]}</span>
            <h2>{isTrack
              ?<>{todo} to go{D.due.length?<span className="nd-red-t"> · {D.due.length} due</span>:''}</>
              :D.due.length?`${D.due.length} due today`:s.next.length?'Ready for a new stop':'All clear'}</h2>
          </div>
          <div className="nd-acts">
            <a href={t.sheetUrl} target="_blank" rel="noopener noreferrer">Sheet ↗</a>
            <button onClick={t.downloadBackup}>Backup</button>
            {email&&<button onClick={t.signOut} title={'Signed in as '+email}>Sign out</button>}
          </div>
        </div>
        {isTrack
          ?<Tracker key={trackInit.n} init={trackInit} D={D} t={t} open={open} onJournal={onJournal}/>
          :<Overview D={D} s={s} onJournal={onJournal} onCustoms={onCustoms} onTracker={onTracker}/>}
      </div>}
    </main>
  );
}
