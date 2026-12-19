import {useEffect,useState} from 'react';
import {DIFF,WORK} from '../lib/constants.js';
import {solved,isDue,localTime,safeLink,imgSrc} from '../lib/helpers.js';
import {parseSheet} from '../lib/sheet.js';
import {GoLinks} from './common.jsx';

export function Modal({open,wide,onClose,children}){
  return(
    <div id="mod" className={open?'open':''} role="dialog" aria-modal="true" onClick={e=>{if(e.target===e.currentTarget&&onClose)onClose()}}>
      <div className={'card'+(wide?' wide':'')} id="modCard">{open&&children}</div>
    </div>
  );
}
const Close=({onClose})=><button className="x" onClick={onClose}>✕</button>;
const byStale=(a,b)=>(a.lastRev||a.solvedAt||0)-(b.lastRev||b.solvedAt||0);

export function SignIn({prompt,configured,sheetUrl,onSignIn}){
  if(!configured)return(<>
    <h2>Connect Google sign-in</h2>
    <p className="lead">This tour keeps its data in your Google Sheet. Set <code>VITE_GOOGLE_CLIENT_ID</code> (see the README, “Google sign-in”) and restart the app.</p>
  </>);
  return(<>
    <h2>Sign in to open your tour</h2>
    <p className="lead">{prompt.message||'Your problems, journals and progress are stored in your Google Sheet. Sign in with a Google account that can edit it.'}</p>
    <div className="acts">
      <button className="pri" disabled={prompt.busy} onClick={onSignIn}>{prompt.busy?'Waiting for Google…':'Sign in with Google'}</button>
      <a href={sheetUrl} target="_blank" rel="noopener noreferrer" style={{alignSelf:'center'}}>Open the sheet ↗</a>
    </div>
    {prompt.error&&<p className="adv" style={{marginTop:14}}>{prompt.error}</p>}
  </>);
}

export function ImageView({src,onClose}){
  return(<><Close onClose={onClose}/><img src={src} style={{width:'100%',borderRadius:12}} alt="Sketch"/></>);
}

export function NoDue({onRandom,onClose}){
  return(<>
    <Close onClose={onClose}/><h2>No visas expiring</h2>
    <p className="lead">Every solved problem is still fresh. Want a random check anyway?</p>
    <div className="acts"><button className="pri" onClick={onRandom}>Random check of 5</button><button onClick={onClose}>Later</button></div>
  </>);
}

export function Customs({D,t,list,title,onClose,onOpenJournal}){
  const [i,setI]=useState(0);
  const [rev,setRev]=useState(false);
  const [res,setRes]=useState({got:0,shaky:0,forgot:0});
  const done=i>=list.length;
  useEffect(()=>{if(done)t.refresh()},[done]);
  if(done)return(<>
    <Close onClose={onClose}/><h2>Customs cleared</h2>
    <p className="lead">{res.got} got it · {res.shaky} shaky · {res.forgot} forgot. Shaky and forgotten ones come back sooner.</p>
    <div className="acts"><button className="pri" onClick={onClose}>Back to the tour</button></div>
  </>);
  const p=list[i],c=D.cities[p._city],imgs=(p.imgs||[]).map(imgSrc).filter(Boolean);
  const rate=r=>{t.rate(p,r);setRes(o=>({...o,[r]:o[r]+1}));setI(n=>n+1);setRev(false)};
  return(<>
    <Close onClose={onClose}/><h2>{title}</h2>
    <p className="lead">{i+1} of {list.length}. Say the key insight out loud, then check your journal.</p>
    <div className="qc">
      <span className="tag">{c?c.n:''} · {p._lm||''}</span>
      <h3>{p.name}</h3>
      <span style={{color:DIFF[p.diff].css}}>{p.diff}</span>
      {rev?<>
        <div className="ins">{p.insight||<span className="meta">No key insight written yet. Add one after this check to seal the stamp.</span>}</div>
        {p.approach&&<pre className="ap">{p.approach}</pre>}
        {p.pitfall&&<div className="adv"><b>Pitfall</b>{p.pitfall}</div>}
        {imgs.length>0&&<div className="thumbs">{imgs.map((s,k)=><figure key={k}><img src={s} alt="Sketch"/></figure>)}</div>}
        <div className="acts">
          <button className="g1" onClick={()=>rate('got')}>Got it</button>
          <button className="g2" onClick={()=>rate('shaky')}>Shaky</button>
          <button className="g3" onClick={()=>rate('forgot')}>Forgot</button>
          <button onClick={()=>onOpenJournal(p.id)}>Open journal</button>
        </div>
      </>:<div className="acts">
        <button className="pri" onClick={()=>setRev(true)}>Reveal my journal</button>
        {safeLink(p.link)&&<a href={safeLink(p.link)} target="_blank" rel="noopener noreferrer" style={{alignSelf:'center'}}>Re-solve it ↗</a>}
      </div>}
    </div>
  </>);
}

export function Dream({D,id,onClose,onStart}){
  const d=D.dreams.find(x=>x.id===id);if(!d)return null;
  const start=()=>{
    const pool=D.due.concat(D.list.filter(p=>solved(p)&&!isDue(p)).sort(byStale));const seen=new Set(),pick=[];
    for(const p of pool){if(pick.length>=8)break;if(!seen.has(p._city)||pool.length<16){seen.add(p._city);if(!pick.includes(p))pick.push(p)}}
    onStart(pick,d.n+' retreat');
  };
  return(<>
    <Close onClose={onClose}/>
    <div className={'pc'+(d.open?'':' locked')}>
      <h4>{d.n}</h4>
      <p className="meta">{d.lm.join(' · ')} · local time {localTime(d.n)}</p>
      <GoLinks q={d.lm[0]+', '+d.n.split(' & ')[0]}/>
    </div>
    {d.open
      ?<><p className="lead" style={{marginTop:14}}>Your revision retreat. The customs check here mixes fading problems from every city you have visited.</p><div className="acts"><button className="pri" onClick={start}>Start a retreat check</button></div></>
      :<><p className="lead" style={{marginTop:14}}>Locked. {d.req}.</p><div className="pb" style={{height:8}}><i style={{width:d.a/d.b*100+'%',background:'var(--teal)'}}/></div><p className="meta">{d.a} of {d.b}</p></>}
  </>);
}

export function ImportSheet({first,onClose,onMerge}){
  const [out,setOut]=useState(null); // {state:'reading'|'ready'|'error', ...}
  const [hot,setHot]=useState(false);
  const read=async file=>{
    setOut({state:'reading',name:file.name});
    try{
      const rows=await parseSheet(file);
      if(!rows.length){setOut({state:'empty'});return}
      setOut({state:'ready',rows,topics:new Set(rows.map(r=>r.topic)).size,links:rows.filter(r=>r.link).length});
    }catch(e){setOut({state:'error'})}
  };
  return(<>
    <Close onClose={onClose}/>
    <h2>{first?'Start your tour':'Import your sheet'}</h2>
    <p className="lead">Drop your DSA sheet as .xlsx or .csv. From Google Sheets use File → Download → Microsoft Excel (.xlsx) so the “Open Problem” links come along. Each sub-topic becomes a city on your route; progress and journals you already have here are kept.</p>
    <div className={'drop'+(hot?' hot':'')} style={{padding:28}}
      onDragOver={e=>{e.preventDefault();setHot(true)}} onDragLeave={()=>setHot(false)}
      onDrop={e=>{e.preventDefault();setHot(false);if(e.dataTransfer.files[0])read(e.dataTransfer.files[0])}}>
      Drop the file here or <label style={{color:'var(--teal)',cursor:'pointer',textDecoration:'underline'}}>choose a file
      <input type="file" accept=".xlsx,.xls,.csv" hidden onChange={e=>{if(e.target.files[0])read(e.target.files[0])}}/></label>
    </div>
    <div>
      {out?.state==='reading'&&<p className="meta">Reading {out.name}…</p>}
      {out?.state==='empty'&&<p className="adv">I could not find a header row with a “Problem Name” column. Check the file and try again.</p>}
      {out?.state==='error'&&<p className="adv">Could not read that file. Try saving it as .xlsx or .csv.</p>}
      {out?.state==='ready'&&<>
        <p style={{marginTop:14}}>Found <b>{out.rows.length}</b> problems in <b>{out.topics}</b> patterns ({out.links} with links). Your route will start in {WORK[0].n}.</p>
        <div className="acts"><button className="pri" onClick={()=>onMerge(out.rows)}>Add them to my tour</button></div>
      </>}
    </div>
  </>);
}
