import {useEffect,useRef,useState} from 'react';
import {DIFF} from '../lib/constants.js';
import {mapsUrl,camUrl,solved,sealed,isDue} from '../lib/helpers.js';

/** Re-renders every `ms` so local-time labels stay current. */
export function useClock(ms=30000){
  const [,set]=useState(0);
  useEffect(()=>{const i=setInterval(()=>set(n=>n+1),ms);return()=>clearInterval(i)},[ms]);
}

export function GoLinks({q}){
  return(
    <div className="go">
      <a href={mapsUrl(q)} target="_blank" rel="noopener noreferrer">Street View on Maps ↗</a>
      <a href={camUrl(q)} target="_blank" rel="noopener noreferrer">Live cam ↗</a>
    </div>
  );
}

/** One problem row used by the side panel and today's itinerary. */
export function PRow({p,extra,onOpen}){
  const st=!solved(p)?null:isDue(p)?<span className="st due">visa expired</span>:sealed(p)?<span className="st ok">stamped</span>:<span className="st">lit</span>;
  return(
    <button className="row" onClick={()=>onOpen(p.id)}>
      <span className="dot" style={{background:solved(p)?DIFF[p.diff].css:'#2a3350'}}/>
      <span>{extra}{p.name}<small>{p._lm}{p._final?' · Final Round':''}</small></span>
      {st}
    </button>
  );
}

/**
 * Themed dropdown (the native <select> popup can't be styled).
 * Keyboard: Enter/Space/↓ opens, ↑↓ Home End move, Enter selects, Esc closes, type to jump.
 */
export function Select({value,options,onChange,label,className}){
  const [open,setOpen]=useState(false);
  const [hi,setHi]=useState(0);
  const root=useRef(),list=useRef();
  const idx=Math.max(0,options.findIndex(o=>o[0]===value));
  useEffect(()=>{
    if(!open)return;
    setHi(idx);
    const out=e=>{if(!root.current?.contains(e.target))setOpen(false)};
    document.addEventListener('pointerdown',out);return()=>document.removeEventListener('pointerdown',out);
  },[open]);
  useEffect(()=>{if(open)list.current?.children[hi]?.scrollIntoView({block:'nearest'})},[open,hi]);
  const pick=i=>{onChange(options[i][0]);setOpen(false)};
  const onKey=e=>{
    const k=e.key;
    if(!open){if(k==='Enter'||k===' '||k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();setOpen(true)}return}
    if(k==='Escape'){e.preventDefault();e.stopPropagation();setOpen(false)}
    else if(k==='ArrowDown'){e.preventDefault();setHi(h=>Math.min(options.length-1,h+1))}
    else if(k==='ArrowUp'){e.preventDefault();setHi(h=>Math.max(0,h-1))}
    else if(k==='Home'){e.preventDefault();setHi(0)}
    else if(k==='End'){e.preventDefault();setHi(options.length-1)}
    else if(k==='Enter'||k===' '){e.preventDefault();pick(hi)}
    else if(k==='Tab')setOpen(false);
    else if(k.length===1){const j=options.findIndex(o=>o[1].toLowerCase().startsWith(k.toLowerCase()));if(j>=0)setHi(j)}
  };
  return(
    <div className={'nd-dd'+(open?' open':'')+(className?' '+className:'')} ref={root}>
      <button type="button" className="nd-dd-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={()=>setOpen(o=>!o)} onKeyDown={onKey}>
        <span>{options[idx]?.[1]}</span><i aria-hidden="true"/>
      </button>
      {open&&<ul className="nd-dd-list" role="listbox" aria-label={label} ref={list}>
        {options.map(([v,l],i)=>(
          <li key={v} role="option" aria-selected={v===value} className={(i===hi?'hi':'')+(v===value?' sel':'')}
            onPointerEnter={()=>setHi(i)} onClick={()=>pick(i)}>{l}</li>
        ))}
      </ul>}
    </div>
  );
}
