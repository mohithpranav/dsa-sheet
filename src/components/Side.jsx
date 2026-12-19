import {localTime} from '../lib/helpers.js';
import {nextCity} from '../lib/derive.js';
import {GoLinks,PRow,useClock} from './common.jsx';

export default function Side({D,view,phase,walking,hasEngine,min,onToggleMin,onBack,onWalk,onOpenJournal,onEnterCity,onOpenDream}){
  useClock();
  let head,body;
  if(view.mode==='city'&&D.cities[view.city]){
    const c=D.cities[view.city],nx=nextCity(D,view.city);
    head=(<>
      <div className="ctrl" style={{marginBottom:10}}>
        <button onClick={onBack}>← Back to globe</button>
        {hasEngine&&<button className={walking?'':'pri'} onClick={onWalk}>{walking?'Aerial view':'Walk the streets'}</button>}
      </div>
      <h2>{c.n}</h2>
      <p>Local time <span className="tm">{localTime(c.n)}</span>{phase?' · '+phase:''}</p>
      <p>{c.topics.join(' · ')}</p>
      <div className="pb"><i style={{width:c.prog*100+'%'}}/></div>
      <p>{c.solved} of {c.total} lit · {c.sealed} stamped{c.cleared?' · boarding pass'+(nx?' to '+nx.n:'')+' earned':''}</p>
      <GoLinks q={c.n}/>
    </>);
    body=c.sorted.map(p=><PRow key={p.id} p={p} onOpen={onOpenJournal}/>);
  }else{
    const act=D.cities.filter(c=>c.total),fut=D.cities.filter(c=>!c.total);
    const cr=c=>(
      <button key={c.i} className="row" onClick={()=>onEnterCity(c.i)}>
        <span className="dot" style={{background:c.cleared?'#ffc24b':c.solved?'#a98bff':'#2a3350'}}/>
        <span>{c.n}<small>{c.topics.join(' · ')||'Ahead on the route'}</small>{c.total>0&&<div className="pb"><i style={{width:c.prog*100+'%'}}/></div>}</span>
        <span className={'st'+(c.due?' due':'')}>{c.total?c.solved+'/'+c.total:''}</span>
      </button>
    );
    head=(<>
      <h2>Your route</h2>
      <p>{act.length} cities open · {D.finals} boarding passes · {D.sealedN} stamps</p>
    </>);
    body=(<>
      {act.map(cr)}
      <div className="sec">Dream destinations</div>
      {D.dreams.map(d=>(
        <button key={d.id} className="row" onClick={()=>onOpenDream(d.id)}>
          <span className="dot" style={{background:d.open?'#2de2c8':'#1d5a56'}}/>
          <span>{d.n}<small>{d.open?'Revision retreat, open':d.req+' · '+d.a+'/'+d.b}</small></span>
          <span/>
        </button>
      ))}
      {fut.length>0&&<><div className="sec">Ahead on the route</div>{fut.map(cr)}</>}
    </>);
  }
  return(
    <aside id="side" className={min?'min':''}>
      <button id="sideTog" aria-expanded={!min} onClick={onToggleMin}>{min?'Show panel ▴':'Hide panel ▾'}</button>
      <div className="hd" id="sideHd">{head}</div>
      <div className="bd" id="routeList">{body}</div>
    </aside>
  );
}
