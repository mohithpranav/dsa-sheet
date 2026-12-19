import {useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import {useTracker} from './store/useTracker.js';
import {createEngine} from './three/engine.js';
import {patternRoutes} from './lib/derive.js';
import {solved} from './lib/helpers.js';
import {configured} from './store/auth.js';
import Hud from './components/Hud.jsx';
import Side from './components/Side.jsx';
import Itinerary from './components/Itinerary.jsx';
import Dashboard from './components/Dashboard.jsx';
import Journal from './components/Journal.jsx';
import PassportPage from './components/PassportPage.jsx';
import {Modal,SignIn,ImageView,NoDue,Customs,Dream,ImportSheet} from './components/Modals.jsx';

const PAGES={'#dashboard':'dash','#tracker':'track','#passport':'pass'},HASH={dash:'#dashboard',track:'#tracker',pass:'#passport'};
const NOTE_GLOBE='Drag to spin the globe · click a city to fly in';
const byStale=(a,b)=>(a.lastRev||a.solvedAt||0)-(b.lastRev||b.solvedAt||0);

export default function App(){
  const [modal,setModal]=useState(null);
  const {t,D,toast,store,authPrompt,email}=useTracker(()=>setModal({kind:'import',first:true}));
  const [view,setView]=useState({mode:'globe',city:-1});
  const [phase,setPhase]=useState('');
  const [walking,setWalking]=useState(false);
  const [note,setNote]=useState(NOTE_GLOBE);
  const [fade,setFade]=useState(false);
  const [openId,setOpenId]=useState(null);
  const [routesOn,setRoutesOn]=useState(false);
  const [sideMin,setSideMin]=useState(false);
  const [page,setPage]=useState(()=>PAGES[location.hash]||null); // full-screen pages over the globe
  const passOpen=page==='pass';
  const [trackInit,setTrackInit]=useState({n:0}); // filters to open the tracker with
  const openTracker=f=>{setTrackInit(o=>({...f,n:o.n+1}));setPage('track')};
  const [dashTop,setDashTop]=useState(72);

  const canvasRef=useRef(),labelsRef=useRef(),joyRef=useRef(),hudRef=useRef();
  const engine=useRef(null),lastD=useRef(null);
  // Latest values for callbacks owned by the (long-lived) engine.
  const live=useRef({});
  live.current={D,view,routesOn,page,walking};

  /* ---------- actions ---------- */
  const fadeSwap=fn=>{setFade(true);setTimeout(()=>{fn();setFade(false)},360)};
  const openJournal=useCallback(id=>{if(!t.getProblem(id))return;setModal(null);setOpenId(id)},[t]);
  const openDream=useCallback(id=>{if(live.current.D.dreams.some(d=>d.id===id))setModal({kind:'dream',id})},[]);
  const enterCity=useCallback(i=>{
    const {D}=live.current,c=D.cities[i];
    if(!c.total){t.toast(c.n+' is still ahead on your route. Import more of your sheet to open it.');return}
    setModal(null);
    const go=()=>fadeSwap(()=>{
      setView({mode:'city',city:i});setPhase('');
      const e=engine.current;if(e)e.showCity(live.current.D,i);else setNote('Drag to look around · click a landmark to open its journal');
    });
    const e=engine.current;
    if(e&&live.current.view.mode==='globe')e.flyTo(c,go);else go();
  },[t]);
  const exitCity=useCallback(()=>{
    const {D,view}=live.current,c=D.cities[view.city],e=engine.current;
    if(e)e.stopWalk();setWalking(false);
    fadeSwap(()=>{setView({mode:'globe',city:-1});if(e)e.showGlobe(live.current.D,c);else setNote(NOTE_GLOBE)});
  },[]);
  const openCustoms=(list,title)=>{
    if(!list){
      list=D.due.slice();
      if(!list.length){setModal({kind:'nodue'});return}
    }
    if(!list.length){t.toast('Nothing to check yet. Solve a few problems first.');return}
    setModal({kind:'customs',list,title:title||'Customs check',key:Date.now()});
  };
  const toggleRoutes=()=>{
    const on=!routesOn;setRoutesOn(on);if(on)setPage(null); // routes are drawn on the globe
    const rs=patternRoutes(D);
    t.toast(on?(rs.length?rs.length+' pattern routes: '+rs.slice(0,4).map(r=>r.tag).join(', '):'No routes yet. Tag problems in different cities with the same pattern.'):'Pattern routes hidden');
  };
  const toggleWalk=()=>engine.current&&engine.current.setWalk(!engine.current.isWalking());
  const closeModal=()=>setModal(null);
  const closeJournal=()=>setOpenId(null);

  /* ---------- engine lifecycle ---------- */
  useEffect(()=>{
    let e=null;
    try{
      e=createEngine({canvas:canvasRef.current,labelsEl:labelsRef.current,joyEl:joyRef.current,ctx:{
        note:setNote,
        enterCity:i=>enterCityRef.current(i),
        openDream:id=>openDreamRef.current(id),
        openJournal:id=>openJournalRef.current(id),
        onWalk:on=>{setWalking(on);if(on&&innerWidth<900)setSideMin(true)},
        onPhase:setPhase,
      }});
    }catch(err){e=null;setNote('3D is unavailable on this device. Your tour still works from the panels.')}
    engine.current=e;
    t.setBurstHandler(id=>e&&e.burst(id));
    return()=>{if(e)e.dispose();engine.current=null};
  },[t]);
  const enterCityRef=useRef(enterCity),openDreamRef=useRef(openDream),openJournalRef=useRef(openJournal);
  enterCityRef.current=enterCity;openDreamRef.current=openDream;openJournalRef.current=openJournal;

  // Whenever the derived world changes, redraw the active scene.
  useEffect(()=>{
    const e=engine.current;if(!e)return;
    const v=live.current.view,sameWorld=lastD.current===D;lastD.current=D;
    if(v.mode==='city'){
      if(!D.cities[v.city]?.total){exitCity();return}
      if(sameWorld)return; // only the globe cares about the routes toggle
    }
    e.rebuild(D,v.mode,v.city,routesOn);
  },[D,routesOn,exitCity]);
  useEffect(()=>{engine.current&&engine.current.setPaused(!!page)},[page]);

  /* ---------- dashboard <-> hash ---------- */
  useEffect(()=>{
    document.body.classList.toggle('dash-open',!!page);
    const want=page?HASH[page]:'';
    if(want&&location.hash!==want)history.replaceState(null,'',want);
    else if(!want&&PAGES[location.hash])history.replaceState(null,'',location.pathname+location.search);
  },[page]);
  useEffect(()=>{const f=()=>setPage(PAGES[location.hash]||null);addEventListener('hashchange',f);return()=>removeEventListener('hashchange',f)},[]);
  useLayoutEffect(()=>{const m=()=>setDashTop(hudRef.current?.offsetHeight||72);m();addEventListener('resize',m);return()=>removeEventListener('resize',m)},[page]);

  /* ---------- keyboard ---------- */
  useEffect(()=>{
    const f=e=>{if(e.key!=='Escape')return;if(modal)setModal(null);else setOpenId(null)};
    addEventListener('keydown',f);return()=>removeEventListener('keydown',f);
  },[modal]);

  /* ---------- render ---------- */
  const p=openId?t.getProblem(openId):null;
  const modalOpen=!!authPrompt||!!modal;
  let modalBody=null,wide=false;
  if(authPrompt)modalBody=<SignIn prompt={authPrompt} configured={configured()} sheetUrl={t.sheetUrl} onSignIn={t.signIn}/>;
  else if(modal){
    switch(modal.kind){
      case 'import':modalBody=<ImportSheet first={modal.first} onClose={closeModal} onMerge={rows=>{closeModal();t.mergeRows(rows,'Hyderabad')}}/>;break;
      case 'nodue':modalBody=<NoDue onClose={closeModal} onRandom={()=>openCustoms(D.list.filter(solved).sort(byStale).slice(0,5),'Random customs check')}/>;break;
      case 'customs':modalBody=<Customs key={modal.key} D={D} t={t} list={modal.list} title={modal.title} onClose={closeModal} onOpenJournal={openJournal}/>;break;
      case 'dream':modalBody=<Dream D={D} id={modal.id} onClose={closeModal} onStart={openCustoms}/>;break;
      case 'image':modalBody=<ImageView src={modal.src} onClose={closeModal}/>;wide=true;break;
    }
  }
  return(<>
    <canvas id="gl" ref={canvasRef} aria-label="3D globe of your DSA world tour"/>
    <Hud D={D} hudRef={hudRef} page={page} routesOn={routesOn}
      onPage={setPage} onCustoms={()=>openCustoms()}
      onRoutes={toggleRoutes} onImport={()=>setModal({kind:'import',first:false})}/>
    <Side D={D} view={view} phase={phase} walking={walking} hasEngine={!!engine.current} min={sideMin}
      onToggleMin={()=>setSideMin(m=>!m)} onBack={exitCity} onWalk={toggleWalk}
      onOpenJournal={openJournal} onEnterCity={enterCity} onOpenDream={openDream}/>
    <Itinerary D={D} hidden={view.mode==='city'} onOpen={openJournal}/>
    <PassportPage D={D} t={t} email={email} open={passOpen} top={dashTop} onJournal={openJournal} onCustoms={openCustoms} onOpenDream={openDream}
      onFly={i=>{setPage(null);enterCity(i)}}/>
    <Dashboard D={D} t={t} email={email} view={page==='dash'||page==='track'?page:null} onTracker={openTracker} trackInit={trackInit} top={dashTop} onJournal={openJournal} onCustoms={()=>openCustoms()}/>
    <div id="note">{note}</div>
    <Journal p={p} D={D} t={t} open={!!p} onClose={closeJournal} onRevise={q=>openCustoms([q],'Customs check')} onImage={src=>setModal({kind:'image',src})}/>
    <Modal open={modalOpen} wide={wide} onClose={authPrompt?undefined:closeModal}>{modalBody}</Modal>
    <div id="toast" role="status" style={{display:toast?'block':'none'}}>{toast}</div>
    <div id="fade" style={{opacity:fade?1:0}}/>
    <div id="store">{store}</div>
    <div id="labels" ref={labelsRef}/>
    <div id="joy" ref={joyRef} aria-label="Walk joystick"><i/></div>
  </>);
}
