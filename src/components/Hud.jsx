import {useEffect,useRef,useState} from 'react';
import {RANKS} from '../lib/constants.js';
import '../hud.css';

const TABS=[[null,'Globe','bGlobe'],['dash','Dashboard','bDash'],['track','Tracker','bTrack'],['pass','Passport','bPass']];

export default function Hud({D,hudRef,page,routesOn,onPage,onCustoms,onRoutes,onImport}){
  const r=RANKS[D.ri],nx=RANKS[D.ri+1];
  const [menu,setMenu]=useState(false);
  const menuRef=useRef();
  useEffect(()=>{
    if(!menu)return;
    const close=e=>{if(e.type==='keydown'?e.key==='Escape':!menuRef.current?.contains(e.target))setMenu(false)};
    addEventListener('pointerdown',close);addEventListener('keydown',close);
    return()=>{removeEventListener('pointerdown',close);removeEventListener('keydown',close)};
  },[menu]);
  const pick=f=>()=>{setMenu(false);f()};

  return(
    <header id="hud" ref={hudRef} className={menu?"menu-open":undefined}>
      <h1>DSA <em>World Tour</em></h1>
      <div className="hs">
        <div className="stat"><span>Rank</span><strong>{r[0]}</strong><div className="xp"><i style={{width:(nx?Math.min(100,(D.xp-r[1])/(nx[1]-r[1])*100):100)+'%'}}/></div></div>
        <div className="stat"><span>Miles</span><strong>{(D.xp*10).toLocaleString()}</strong></div>
        <div className="stat"><span>Streak</span><strong>{D.streak}<small>{D.streak===1?' day':' days'}</small></strong></div>
        <div className="stat"><span>Lit</span><strong>{D.solved}<small> / {D.total}</small></strong></div>
      </div>
      <div className="sp"/>
      <nav className="hn">
        <div className="tabs" role="tablist" aria-label="Pages">
          {TABS.map(([k,l,id])=>(
            <button key={id} id={id} role="tab" aria-selected={page===k} className={page===k?'on':''} onClick={()=>onPage(k)}>{l}</button>
          ))}
        </div>
        <button id="bCustoms" className={'cu'+(D.due.length?' hot':'')} onClick={onCustoms} title="Customs check: revise due problems">
          Customs{D.due.length>0&&<span className="badge">{D.due.length}</span>}
        </button>
        <div className="more" ref={menuRef}>
          <button className={'dots'+(menu?' on':'')} aria-haspopup="menu" aria-expanded={menu} aria-label="More" onClick={()=>setMenu(m=>!m)}>
            <i/><i/><i/>
          </button>
          {menu&&<div className="menu" role="menu">
            <button id="bRoutes" role="menuitemcheckbox" aria-checked={routesOn} onClick={pick(onRoutes)}>
              Pattern routes<span className={'tg'+(routesOn?' on':'')}/>
            </button>
            <button id="bImport" role="menuitem" onClick={pick(onImport)}>Import sheet</button>
          </div>}
        </div>
      </nav>
    </header>
  );
}
