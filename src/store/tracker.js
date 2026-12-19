import {derive,nextCity} from '../lib/derive.js';
import {INT,CONF,CONFV} from '../lib/constants.js';
import {DAY,now,ld,slug,solved,sealed} from '../lib/helpers.js';
import * as auth from './auth.js';
import * as sheet from './sheets.js';

// Local copy keeps underscored fields except the derived ones (_lm, _city, _final).
const clean=p=>{const o={};for(const k in p)if(k[0]!=='_'||k==='_rawStatus')o[k]=p[k];return o};
const emptyMeta=()=>({days:[],passes:0,best:0,unlocked:{}});
const LOCAL='dsa-world-tour';

/**
 * Framework-free store for the tracker. React subscribes via useTracker().
 * Problem objects are mutated in place (as in the original app) and `refresh()`
 * recomputes the derived world `D` and notifies subscribers.
 * Data lives in a Google Sheet (see sheets.js); a copy is kept in localStorage
 * so the tour opens instantly and survives being offline.
 */
export function createTracker(){
  let P={},meta=emptyMeta(),loaded=false,online=false;
  const pend={},dirty=new Set();let pushT=0,pushing=false,refreshQ=0,toastT=0,editT=0,onEmptyCb=null,loadGo=null;
  let state={D:derive(P,meta),toast:'',store:'',authPrompt:null,email:auth.getEmail()};
  let burstCb=null;
  const subs=new Set();
  const set=patch=>{state={...state,...patch};subs.forEach(f=>f())};
  const subscribe=f=>{subs.add(f);return()=>subs.delete(f)};
  const getState=()=>state;

  const toast=m=>{set({toast:m});clearTimeout(toastT);toastT=setTimeout(()=>set({toast:''}),3600)};
  const setStore=m=>set({store:m});

  /* ---------- derived ---------- */
  function checkUnlocks(D){
    let ch=false;meta.unlocked=meta.unlocked||{};
    if(D.streak>(meta.best||0)){meta.best=D.streak;ch=true}
    D.dreams.forEach(d=>{if(!d.open&&d.a>=d.b&&loaded){meta.unlocked[d.id]=now();d.open=true;ch=true;toast('Unlocked '+d.n+'! It is now your revision retreat.')}});
    if(ch)saveMeta();
  }
  function refresh(){
    if(refreshQ)return;
    refreshQ=requestAnimationFrame(()=>{refreshQ=0;const D=derive(P,meta);checkUnlocks(D);set({D})});
  }

  /* ---------- persistence ---------- */
  function queue(id){clearTimeout(pend[id]);pend[id]=setTimeout(()=>flush(id),600)}
  function flush(id){delete pend[id];dirty.add(id);saveLocal();schedulePush(250)}
  const schedulePush=ms=>{clearTimeout(pushT);pushT=setTimeout(push,ms)};
  const saveMeta=()=>queue('__meta');
  function saveLocal(){try{localStorage.setItem(LOCAL,JSON.stringify({P:Object.fromEntries(Object.entries(P).map(([k,v])=>[k,clean(v)])),meta,dirty:[...dirty]}))}catch(e){}}
  function loadLocal(){try{const o=JSON.parse(localStorage.getItem(LOCAL)||'null');if(o){P=o.P||{};meta={...emptyMeta(),...(o.meta||{})};(o.dirty||[]).forEach(id=>dirty.add(id))}}catch(e){}}
  function needSignIn(message){set({authPrompt:{message:message||''}})}
  async function push(){
    if(!online||!dirty.size)return; // nothing to send, or the sheet has not been read yet
    if(pushing){schedulePush(400);return}
    const token=auth.getToken();
    if(!token){needSignIn('Your Google session expired. Sign in again to keep saving.');return}
    const ids=[...dirty];dirty.clear();pushing=true;
    try{
      await sheet.save(token,ids.filter(i=>i!=='__meta'&&P[i]).map(i=>P[i]),ids.includes('__meta')?meta:null);
      setStore('All changes saved to Google Sheets');saveLocal();
    }catch(e){
      ids.forEach(i=>dirty.add(i));saveLocal();
      if(e.status===401){auth.expireToken();needSignIn('Your Google session expired. Sign in again to keep saving.')}
      else if(e.status===403){setStore('This Google account can only view the sheet. Changes are kept on this device.')}
      else{setStore('Offline. Changes will save when you reconnect');schedulePush(8000)}
    }
    pushing=false;
  }
  const hasPending=()=>dirty.size>0||Object.keys(pend).length>0;

  /* ---------- boot ---------- */
  function init(onEmpty){
    onEmptyCb=onEmpty;
    if(!loaded){loadLocal();if(Object.keys(P).length){loaded=true;refresh()}}
    auth.loadGis().catch(e=>setStore(e.message));
    const go=async()=>{
      if(!auth.configured()){needSignIn('');return}
      const token=auth.getToken();
      if(!token){needSignIn('');return}
      setStore('Loading your sheet…');
      let got;
      try{got=await sheet.load(token)}
      catch(e){
        if(e.status===401){auth.expireToken();needSignIn('Your Google session expired. Sign in again.');return}
        if(e.status===403||(e.status===404&&/entity/i.test(e.message))){needSignIn('This Google account cannot open the tracker sheet. Use an account it is shared with.');return}
        if(!loaded){loaded=true;refresh()}
        setStore(e.status?'Could not read the sheet: '+e.message:'Offline. Showing the copy saved on this device');return;
      }
      online=true;
      if(hasPending()){schedulePush(0);return} // local edits win; they will be written first
      P=got.problems;meta={...emptyMeta(),...got.meta};loaded=true;
      got.fixups.forEach(id=>dirty.add(id));
      setStore(got.fixups.length?'Setting up the sheet…':'');saveLocal();refresh();
      if(dirty.size)schedulePush(0);
      if(!Object.keys(P).length)onEmptyCb&&onEmptyCb();
    };
    loadGo=go;
    const onVis=()=>{if(!document.hidden&&auth.getToken())go()};
    const onOnline=()=>dirty.size&&push();
    const onUnload=e=>{if(hasPending()){e.preventDefault();e.returnValue=''}};
    document.addEventListener('visibilitychange',onVis);addEventListener('online',onOnline);addEventListener('beforeunload',onUnload);
    go();
    return()=>{document.removeEventListener('visibilitychange',onVis);removeEventListener('online',onOnline);removeEventListener('beforeunload',onUnload);cancelAnimationFrame(refreshQ);refreshQ=0};
  }
  /** Called from the sign-in button's click handler. */
  async function signIn(){
    set({authPrompt:{...(state.authPrompt||{}),busy:true,error:''}});
    try{await auth.signIn()}
    catch(e){set({authPrompt:{...(state.authPrompt||{}),busy:false,error:e.message}});return}
    set({authPrompt:null,email:auth.getEmail()});
    if(online)push();else loadGo&&loadGo();
  }
  function signOut(){
    auth.signOut();
    try{localStorage.removeItem(LOCAL)}catch(e){}
    location.reload();
  }

  /* ---------- game actions ---------- */
  function logDay(){meta.days=meta.days||[];const t=ld();if(!meta.days.includes(t)){meta.days.push(t);meta.days=meta.days.slice(-400)}saveMeta()}
  function save(p){p.updated=now();p.touched=1;P[p.id]=p;queue(p.id);refresh()}
  /** Typing in the journal: persist quickly, re-derive after a pause. */
  function edit(p,k,v){p[k]=v;p.updated=now();p.touched=1;queue(p.id);clearTimeout(editT);editT=setTimeout(refresh,700)}
  function setSolved(p,on){
    const D=state.D,wasFinal=p._final&&!solved(p);
    if(on){p.status='Solved';p.finished='Yes';p.solvedAt=now();p.nextDue=now()+INT[0]*DAY;if(!p.conf)p.conf='Medium';logDay()}
    else{p.status='Not Started';p.finished='No';p.nextDue=null}
    save(p);
    if(on){
      burstCb&&burstCb(p.id);
      if(wasFinal){const c=D.cities[p._city],nx=nextCity(D,p._city);toast('Final Round cleared in '+c.n+'! Boarding pass earned'+(nx?' to '+nx.n:'')+'.')}
      else if(!sealed(p))toast(p._lm+' is lit. Write your key insight to seal the stamp.');
      else toast('Stamped: '+p._lm);
    }
  }
  function rate(p,r){
    p.revCount=(p.revCount||0)+1;p.revised='Yes';p.lastRev=now();p.hist=(p.hist||[]).concat({t:now(),r}).slice(-20);
    if(r==='got'){p.conf=CONF[Math.min(2,(CONFV[p.conf||'Low']||1))];p.nextDue=now()+INT[Math.min(4,p.revCount)]*DAY;meta.passes=(meta.passes||0)+1}
    else if(r==='shaky'){p.conf='Medium';p.nextDue=now()+3*DAY}
    else{p.conf='Low';p.nextDue=now()+DAY;p.revCount--}
    logDay();save(p);
  }

  /* ---------- import / images / backup ---------- */
  function mergeRows(rows,startCity){
    const t0=now();let n=0;const base=Object.values(P).reduce((m,p)=>Math.max(m,p.ord??0),0)+1;const seen={};
    rows.forEach((r,i)=>{
      let id=slug(r.name);if(seen[id])id+='-'+(++seen[id]);else seen[id]=1;
      const old=P[id];const p=old?{...old}:{id,ord:base+i,revCount:0,imgs:[]};
      p.name=r.name;p.topic=r.topic;if(r.sub)p.sub=r.sub;p.diff=r.diff;if(r.link)p.link=r.link;if(!old)p.ord=base+i;
      if(!old||!old.touched){p.status=r.status;p.revCount=r.rc;p.conf=r.conf||(r.status==='Solved'?'Medium':'Low');
        if(r.status==='Solved'&&!p.nextDue){p.solvedAt=t0;p.nextDue=t0+({High:7,Medium:3,Low:1}[p.conf]||3)*DAY}}
      if(r.notes&&!(p.approach||'').trim())p.approach=r.notes;
      P[id]=p;queue(id);n++;
    });
    toast(n+' problems added. Your tour starts in '+startCity+'!');refresh();
  }
  async function addImage(p,file){
    if(!p||!file||!/^image\//.test(file.type))return;
    toast('Adding sketch…');
    try{
      const bmp=await createImageBitmap(file);
      const shrink=max=>{const sc=Math.min(1,max/Math.max(bmp.width,bmp.height));const cv=document.createElement('canvas');cv.width=bmp.width*sc;cv.height=bmp.height*sc;cv.getContext('2d').drawImage(bmp,0,0,cv.width,cv.height);return cv};
      let im;
      const r=await fetch('/api/upload',{method:'POST',headers:{'content-type':'application/json',Authorization:'Bearer '+(auth.getToken()||'')},body:JSON.stringify({data:shrink(1400).toDataURL('image/jpeg',.82)})});
      let url='';try{url=(await r.json()).url||''}catch(e){}
      if(!r.ok||!url)throw new Error(r.status===401?'Sign in again to upload sketches.':'Sketch upload needs the deployed site or `vercel dev`.');
      im={url};
      p.imgs=(p.imgs||[]).concat(im);save(p);toast('Sketch added');
    }catch(e){toast('Could not add that image. '+(e.message||''))}
  }
  function removeImage(p,i){p.imgs.splice(i,1);save(p)}
  function downloadBackup(){
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({exported:new Date().toISOString(),problems:Object.values(P).map(clean),meta},null,1)],{type:'application/json'}));
    a.download='dsa-tracker-backup-'+ld()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
  }

  return{setBurstHandler:f=>{burstCb=f},subscribe,getState,init,toast,refresh,save,edit,setSolved,rate,mergeRows,addImage,removeImage,downloadBackup,signIn,signOut,sheetUrl:sheet.SHEET_URL,
    getProblem:id=>P[id],getMeta:()=>meta,problemCount:()=>Object.keys(P).length};
}
