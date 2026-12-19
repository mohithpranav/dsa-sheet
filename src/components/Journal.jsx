import {useReducer,useState} from 'react';
import {CONF,CONFV} from '../lib/constants.js';
import {DAY,now,solved,sealed,isDue,tagsOf,fmtDate,safeLink,imgSrc,mapsUrl,camUrl} from '../lib/helpers.js';
import '../journal.css';

const STATUS=[['Not Started','To do',''],['Attempted','Attempted','a'],['Solved','Solved','s']];
const DIFF_N={Easy:1,Medium:2,Hard:3};
const days=t=>Math.round((t-now())/DAY);
const rel=t=>{const d=days(t);return d===0?'today':d>0?`in ${d} day${d===1?'':'s'}`:`${-d} day${d===-1?'':'s'} overdue`};

export default function Journal({p,D,t,open,onClose,onRevise,onImage}){
  const [,force]=useReducer(n=>n+1,0);
  const [hot,setHot]=useState(false);
  const c=p?D.cities[p._city]:null;
  const link=p?safeLink(p.link):'';
  const tags=[...new Set(D.list.flatMap(tagsOf))];

  const edit=k=>e=>{t.edit(p,k,e.target.value);force()};
  const addFiles=files=>[...files].forEach(f=>t.addImage(p,f));
  const onPaste=e=>{const it=[...(e.clipboardData?.items||[])].find(i=>i.type.startsWith('image/'));if(it){e.preventDefault();t.addImage(p,it.getAsFile())}};

  const setStatus=v=>{
    if(v==='Solved'){if(!solved(p))t.setSolved(p,true)}
    else{if(solved(p))t.setSolved(p,false);if(p.status!==v){p.status=v;t.save(p)}}
    force();
  };
  const setConf=v=>{p.conf=v;t.save(p);force()};
  const logRevision=r=>{
    t.rate(p,r);
    t.toast(({got:'Got it',shaky:'Shaky',forgot:'Forgot'})[r]+' · next revision '+fmtDate(p.nextDue)+' ('+rel(p.nextDue)+')');
    force();
  };

  let body=null;
  if(p){
    const due=isDue(p),st=solved(p)?'Solved':p.status==='Attempted'?'Attempted':'Not Started';
    const showAdv=(p.pitfall||'').trim()&&(due||!solved(p)||p.conf==='Low');
    const hist=(p.hist||[]).slice(-12);
    body=(
      <div className="jb">
        {showAdv&&<div className="adv"><b>Travel advisory</b>{p.pitfall}</div>}

        <section className="card" aria-label="Status">
          <header><span className="jl">Status</span>{p._final&&<span className="jl red">Final round</span>}</header>
          <div className="stat3" role="radiogroup" aria-label="Status">
            {STATUS.map(([v,l,g])=>(
              <button key={v} role="radio" aria-checked={st===v} className={(st===v?'on':'')+(v==='Solved'?' solved':'')} onClick={()=>setStatus(v)}>
                <span className={'g '+g}/>{l}
              </button>
            ))}
          </div>
        </section>

        <section className="card" aria-label="Confidence">
          <header><span className="jl">How well do you know it?</span></header>
          <div className="conf" role="radiogroup" aria-label="Confidence">
            {CONF.map(v=>{const on=(p.conf||'Low')===v,n=CONFV[v];return(
              <button key={v} role="radio" aria-checked={on} className={(on?'on':'')+(v==='Low'?' low':'')} onClick={()=>setConf(v)}>
                <span>{[1,2,3].map(i=><i key={i} className={i<=n?'on':''}/>)}</span>{v}
              </button>
            )})}
          </div>
        </section>

        {solved(p)&&<section className="card" aria-label="Revision">
          <header>
            <span className={'jl'+(due?' red':'')}>{due?'Visa expired':'Next revision'}</span>
            <span className="hist" title={hist.length?'Last revisions':'No revisions yet'}>
              {hist.map((h,i)=><i key={i} className={h.r} title={h.r+' · '+fmtDate(h.t)}/>)}
            </span>
          </header>
          <div className="visa">
            <div>
              <div className={'num'+(due?' red':'')}>{p.nextDue?fmtDate(p.nextDue).toUpperCase():'—'}</div>
              <span className="jl">{p.nextDue?rel(p.nextDue):''} · {p.revCount||0} revision{(p.revCount||0)===1?'':'s'}</span>
            </div>
            {due&&<button onClick={()=>onRevise(p)}>Customs</button>}
          </div>
          <span className="jl">Revised it just now? Log how it went</span>
          <div className="rate">
            <button className="got" onClick={()=>logRevision('got')}>Got it</button>
            <button onClick={()=>logRevision('shaky')}>Shaky</button>
            <button className="forgot" onClick={()=>logRevision('forgot')}>Forgot</button>
          </div>
        </section>}

        <div className={'jstamp'+(sealed(p)?' ok':'')}>
          <span className="seal">{sealed(p)?'✓':''}</span>
          <span><b>{sealed(p)?'Stamp sealed':solved(p)?'Lit, not sealed':'Not visited'}</b>
            {sealed(p)?'This landmark glows at full brightness.':solved(p)?'Write the key insight below to seal it.':'Solve it, then write the key insight to earn the stamp.'}</span>
        </div>

        <label className={'fld key'+(solved(p)&&!sealed(p)?' need':'')}>
          <span><span className="jl">Key insight</span><em>customs asks for this</em></span>
          <input type="text" value={p.insight||''} onChange={edit('insight')} placeholder="e.g. prefix sum + hashmap of (sum − k)"/>
        </label>
        <label className="fld">
          <span><span className="jl">Approach</span><em>brute → better → optimal</em></span>
          <textarea value={p.approach||''} onChange={edit('approach')} placeholder={'Brute: … O(n²)\nBetter: …\nOptimal: … O(n) time, O(n) space'}/>
        </label>
        <label className="fld">
          <span><span className="jl">Pitfall</span><em>shown before you re-solve</em></span>
          <textarea style={{minHeight:64}} value={p.pitfall||''} onChange={edit('pitfall')} placeholder="e.g. forgot to seed map with {0:1}"/>
        </label>
        <label className="fld">
          <span><span className="jl">Pattern tags</span><em>comma separated</em></span>
          <input type="text" list="tagList" value={p.tags||''} onChange={edit('tags')} placeholder="prefix-sum, hashmap"/>
        </label>
        <datalist id="tagList">{tags.map(x=><option key={x} value={x}/>)}</datalist>

        <div className="fld">
          <span><span className="jl">Sketches</span></span>
          <div className={'drop'+(hot?' hot':'')}
            onDragOver={e=>{e.preventDefault();setHot(true)}} onDragLeave={()=>setHot(false)}
            onDrop={e=>{e.preventDefault();setHot(false);addFiles(e.dataTransfer.files)}}>
            Paste (Ctrl+V), drop, or <label>choose an image<input type="file" accept="image/*" hidden onChange={e=>{addFiles(e.target.files);e.target.value=''}}/></label>
          </div>
          <div className="thumbs">
            {(p.imgs||[]).map((im,i)=>{const s=imgSrc(im);return s?(
              <figure key={s+i}><img src={s} alt={'Sketch '+(i+1)} onClick={()=>onImage(s)}/><button aria-label="Remove sketch" onClick={()=>t.removeImage(p,i)}>✕</button></figure>
            ):null})}
          </div>
        </div>
        <span className="saved">Saves to your Google Sheet automatically</span>
      </div>
    );
  }

  return(
    <aside id="jr" className={open&&p?'open':''} aria-label="Travel journal" onPaste={p?onPaste:undefined}>
      <div className="jh">
        <span className="jl">{p&&[c?.n,p.topic,p.sub].filter(Boolean).join(' · ')}</span>
        <h2>{p?.name}</h2>
        {p&&<div className="sub">
          <span className="dm">{[1,2,3].map(i=><i key={i} className={i<=DIFF_N[p.diff]?'on':''}/>)}</span>
          <span>{p.diff}</span><span>·</span><span>{p._lm}</span>
        </div>}
        {p&&<div className="links">
          {link&&<a className="pri" href={link} target="_blank" rel="noopener noreferrer">Solve ↗</a>}
          <a href={mapsUrl((p._lm||'')+', '+(c?c.n:''))} target="_blank" rel="noopener noreferrer">Street view ↗</a>
          <a href={camUrl((p._lm||'')+', '+(c?c.n:''))} target="_blank" rel="noopener noreferrer">Live cam ↗</a>
        </div>}
        <button className="x" aria-label="Close journal" onClick={onClose}>✕</button>
      </div>
      {body}
    </aside>
  );
}
