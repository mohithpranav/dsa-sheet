import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {EffectComposer} from 'three/examples/jsm/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/examples/jsm/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import {esc,localTime,sunLL,solved,sealed,isDue,tagsOf} from '../lib/helpers.js';
import {patternRoutes,nextCity} from '../lib/derive.js';
import {LM,mkM,H,generic,WATER,setWinTex} from './landmarks.js';

/*
 * Imperative Three.js engine (globe + city scenes). React owns all UI state;
 * this module only draws, and reports user intent back through `ctx`:
 *   ctx.note(text) ctx.enterCity(i) ctx.openDream(id) ctx.openJournal(id)
 *   ctx.onWalk(bool) ctx.onPhase(text)
 */
export function createEngine({canvas,labelsEl,joyEl,ctx}){
const LITE=innerWidth<900||matchMedia('(pointer:coarse)').matches;
let D=null,routesOn=false,paused=false,disposed=false,rafId=0,sunTimer=0;
const view={mode:'globe',city:-1};
let R,cam,ctl,G,C,composer,rp,bloom,earthMat,cloudMat,clouds,moon,sunSprite,sunLight,sunDir=new THREE.Vector3(),skyMat,cityLights,starPts,pinGroup,arcGroup,cityGroup,planeSprite,arcCurves=[],hitG=[],hitC=[],dotTex,winTex,starsGeo,anim=[],tween=null;
const cleanups=[];
const listen=(t,e,f,o)=>{t.addEventListener(e,f,o);cleanups.push(()=>t.removeEventListener(e,f,o))};
const ll=(lat,lon,r=1)=>{const ph=(90-lat)*Math.PI/180,th=(lon+180)*Math.PI/180;return new THREE.Vector3(-r*Math.sin(ph)*Math.cos(th),r*Math.cos(ph),r*Math.sin(ph)*Math.sin(th))};
function init3D(){
  R=new THREE.WebGLRenderer({canvas,antialias:!LITE});R.setPixelRatio(Math.min(LITE?1.4:2,devicePixelRatio));
  cam=new THREE.PerspectiveCamera(45,1,0.01,400);cam.position.copy(ll(17,78,3.1));
  ctl=new OrbitControls(cam,R.domElement);ctl.enableDamping=true;ctl.enablePan=false;ctl.rotateSpeed=.5;ctl.zoomSpeed=.7;
  G=new THREE.Scene();C=new THREE.Scene();
  composer=new EffectComposer(R);rp=new RenderPass(G,cam);composer.addPass(rp);
  bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.75,.45,.55);composer.addPass(bloom);
  const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d');const gr=x.createRadialGradient(32,32,0,32,32,32);gr.addColorStop(0,'#fff');gr.addColorStop(.35,'rgba(255,255,255,.9)');gr.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=gr;x.fillRect(0,0,64,64);dotTex=new THREE.CanvasTexture(cv);
  const wc=document.createElement('canvas');wc.width=32;wc.height=64;const w=wc.getContext('2d');w.fillStyle='#000';w.fillRect(0,0,32,64);
  for(let yy=2;yy<62;yy+=5)for(let xx=2;xx<30;xx+=5){if(Math.random()<.68){const b=150+Math.random()*105|0;w.fillStyle=`rgb(${b},${b},${b})`;w.fillRect(xx,yy,3,3)}}
  winTex=new THREE.CanvasTexture(wc);winTex.magFilter=THREE.NearestFilter;setWinTex(winTex);
  const sp=[];for(let i=0;i<2200;i++){const v=new THREE.Vector3().randomDirection().multiplyScalar(60+Math.random()*60);if(v.y<-5)v.y*=-1;sp.push(v.x,v.y,v.z)}
  starsGeo=new THREE.BufferGeometry();starsGeo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  // textures
  const sfx=LITE?'-lite':'',maxA=R.capabilities.getMaxAnisotropy();let left=6;
  ctx.note('Loading the planet… 0 of 6');
  const ld=new THREE.TextureLoader();
  const tex=(f,cb)=>ld.load('tex/'+f,t=>{t.anisotropy=Math.min(8,maxA);cb&&cb(t);left--;ctx.note(left?'Loading the planet… '+(6-left)+' of 6':'Drag to spin the globe · click a city to fly in')},undefined,()=>{left--;if(!left)ctx.note('Some textures did not load. The tour still works.')});
  // star sky
  const sky=new THREE.Mesh(new THREE.SphereGeometry(180,48,24),new THREE.MeshBasicMaterial({color:0x8a8a8a,side:THREE.BackSide,depthWrite:false}));G.add(sky);
  tex('stars'+sfx+'.jpg',t=>{sky.material.map=t;sky.material.needsUpdate=true});
  // earth
  earthMat=new THREE.ShaderMaterial({uniforms:{day:{value:null},night:{value:null},spec:{value:null},sun:{value:sunDir},ready:{value:0}},
    vertexShader:'varying vec2 vUv;varying vec3 vN;varying vec3 vP;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader:'uniform sampler2D day,night,spec;uniform vec3 sun;uniform float ready;varying vec2 vUv;varying vec3 vN;varying vec3 vP;void main(){vec3 N=normalize(vN);float d=dot(N,sun);float k=smoothstep(-.12,.18,d);vec3 dc=mix(vec3(.04,.08,.18),texture2D(day,vUv).rgb,ready);vec3 col=dc*(.06+1.05*clamp(d+.08,0.,1.));vec3 nl=texture2D(night,vUv).rgb;col=mix(col+nl*vec3(1.,.82,.55)*1.25*ready,col,k);vec3 V=normalize(cameraPosition-vP);vec3 H=normalize(sun+V);float s=pow(max(dot(N,H),0.),90.)*texture2D(spec,vUv).r*ready;col+=vec3(1.,.93,.78)*s*.32*k;float f=pow(1.-max(dot(N,V),0.),2.5);col+=vec3(.28,.52,1.)*f*(.12+.7*k);gl_FragColor=vec4(col,1.);}'});
  G.add(new THREE.Mesh(new THREE.SphereGeometry(1,LITE?96:160,LITE?48:80),earthMat));
  let got=0;const rdy=()=>{if(++got>=3)earthMat.uniforms.ready.value=1};
  tex('day'+sfx+'.jpg',t=>{earthMat.uniforms.day.value=t;rdy()});tex('night'+sfx+'.jpg',t=>{earthMat.uniforms.night.value=t;rdy()});tex('water.jpg',t=>{earthMat.uniforms.spec.value=t;rdy()});
  cloudMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{map:{value:null},sun:{value:sunDir},on:{value:0}},
    vertexShader:'varying vec2 vUv;varying vec3 vN;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D map;uniform vec3 sun;uniform float on;varying vec2 vUv;varying vec3 vN;void main(){float a=texture2D(map,vUv).r;float d=dot(normalize(vN),sun);float l=.04+.96*smoothstep(-.15,.25,d);gl_FragColor=vec4(vec3(l),a*.8*on);}'});
  clouds=new THREE.Mesh(new THREE.SphereGeometry(1.009,LITE?64:120,LITE?32:60),cloudMat);G.add(clouds);
  tex('clouds'+sfx+'.jpg',t=>{cloudMat.uniforms.map.value=t;cloudMat.uniforms.on.value=1});
  const atm=new THREE.Mesh(new THREE.SphereGeometry(1.14,64,64),new THREE.ShaderMaterial({side:THREE.BackSide,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,uniforms:{sun:{value:sunDir}},
    vertexShader:'varying vec3 n;varying vec3 wn;void main(){n=normalize(normalMatrix*normal);wn=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 sun;varying vec3 n;varying vec3 wn;void main(){float i=pow(.68-dot(n,vec3(0,0,1.)),3.);float l=.25+.75*smoothstep(-.3,.4,dot(-wn,sun));gl_FragColor=vec4(.3,.58,1.,1.)*i*l;}'}));G.add(atm);
  // sun, moon
  sunLight=new THREE.DirectionalLight(0xffffff,1.2);G.add(sunLight);G.add(new THREE.AmbientLight(0x223355,.25));
  sunSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xfff2d6,transparent:true,depthWrite:false}));sunSprite.scale.setScalar(9);G.add(sunSprite);
  moon=new THREE.Mesh(new THREE.SphereGeometry(.17,48,48),new THREE.MeshLambertMaterial({color:0xbbbbbb}));G.add(moon);
  tex('moon.jpg',t=>{moon.material.map=t;moon.material.color.set(0xffffff);moon.material.needsUpdate=true});
  updateSun();sunTimer=setInterval(updateSun,60000);
  pinGroup=new THREE.Group();arcGroup=new THREE.Group();G.add(pinGroup,arcGroup);
  planeSprite=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffffff,transparent:true,depthWrite:false}));planeSprite.scale.setScalar(.03);planeSprite.visible=false;G.add(planeSprite);
  // city scene sky
  skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color()},hor:{value:new THREE.Color()}},
    vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top,hor;varying vec3 p;void main(){gl_FragColor=vec4(mix(hor,top,pow(clamp(p.y,0.,1.),.55)),1.);}'});
  C.add(new THREE.Mesh(new THREE.SphereGeometry(150,32,16),skyMat));
  starPts=new THREE.Points(starsGeo,new THREE.PointsMaterial({size:.5,map:dotTex,transparent:true,depthWrite:false,color:0xcfd8ff,fog:false}));C.add(starPts);
  setGlobeControls();resize();listen(window,'resize',resize);
  let down=null;
  R.domElement.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY];WK.last=[e.clientX,e.clientY];ctl.autoRotate=false});
  R.domElement.addEventListener('pointerup',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<6)pick(e,true);down=null});
  R.domElement.addEventListener('pointermove',e=>{if(!down){pick(e,false);return}if(WK.on){WK.yaw-=(e.clientX-WK.last[0])*.005;WK.pitch=Math.max(-1.2,Math.min(1.2,WK.pitch-(e.clientY-WK.last[1])*.004));WK.last=[e.clientX,e.clientY]}});
  loop();
}
function updateSun(){const[la,lo]=sunLL();sunDir.copy(ll(la,lo)).normalize();if(sunSprite){sunSprite.position.copy(sunDir).multiplyScalar(120);sunLight.position.copy(sunDir).multiplyScalar(10)}}
function setGlobeControls(){ctl.minDistance=1.25;ctl.maxDistance=7;ctl.minPolarAngle=0;ctl.maxPolarAngle=Math.PI;ctl.target.set(0,0,0);ctl.autoRotate=!matchMedia('(prefers-reduced-motion:reduce)').matches;ctl.autoRotateSpeed=.25}
function resize(){if(!R)return;const w=innerWidth,h=innerHeight;R.setSize(w,h,false);composer.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
const ray=new THREE.Raycaster(),mv=new THREE.Vector2();
function pick(e,click){
  mv.set(e.clientX/innerWidth*2-1,-(e.clientY/innerHeight)*2+1);ray.setFromCamera(mv,cam);
  const hs=ray.intersectObjects(view.mode==='globe'?hitG:hitC,false);
  R.domElement.style.cursor=hs.length?'pointer':'grab';
  if(!click||!hs.length)return;
  const u=hs[0].object.userData;
  if(u.city!=null)ctx.enterCity(u.city);else if(u.dream)ctx.openDream(u.dream);else if(u.pid)ctx.openJournal(u.pid);
}
function disposeGroup(g){g.traverse(o=>{if(o.geometry&&o.geometry!==starsGeo)o.geometry.dispose();if(o.material&&!o.userData.keepMat)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose())});g.clear()}
function arc(a,b,color,op){
  const ang=a.angleTo(b),mid=a.clone().add(b).normalize().multiplyScalar(1+.08+ang*.22);
  const cur=new THREE.QuadraticBezierCurve3(a.clone().multiplyScalar(1.005),mid,b.clone().multiplyScalar(1.005));
  const l=new THREE.Line(new THREE.BufferGeometry().setFromPoints(cur.getPoints(64)),new THREE.LineBasicMaterial({color,transparent:true,opacity:op}));
  arcGroup.add(l);return cur;
}
function buildGlobe(){
  if(!R)return;
  disposeGroup(pinGroup);disposeGroup(arcGroup);hitG=[];arcCurves=[];
  const up=new THREE.Vector3(0,1,0);
  const pin=(v,color,h,ud,size)=>{
    const g=new THREE.Group();const n=v.clone().normalize();
    const head=new THREE.Mesh(new THREE.SphereGeometry(size,16,16),new THREE.MeshBasicMaterial({color}));head.position.copy(n.clone().multiplyScalar(1+h));g.add(head);
    if(h>0.002){const b=new THREE.Mesh(new THREE.CylinderGeometry(.0022,.0022,h,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.75}));b.position.copy(n.clone().multiplyScalar(1+h/2));b.quaternion.setFromUnitVectors(up,n);g.add(b)}
    const hit=new THREE.Mesh(new THREE.SphereGeometry(.045,8,8),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hit.position.copy(head.position);hit.userData=ud;g.add(hit);hitG.push(hit);
    pinGroup.add(g);
  };
  D.cities.forEach(c=>{
    const v=ll(c.lat,c.lon);
    if(!c.total)pin(v,0x3a4766,0,{city:c.i},.007);
    else{const col=new THREE.Color(0x7a5a20).lerp(new THREE.Color(0xffc24b),.35+.65*c.prog);pin(v,col,.03+.17*c.prog,{city:c.i},c.cleared?.016:.012)}
  });
  D.dreams.forEach(d=>pin(ll(d.lat,d.lon),d.open?0x2de2c8:0x1d5a56,d.open?.08:0,{dream:d.id},d.open?.014:.008));
  D.cities.forEach((c,i)=>{const nx=nextCity(D,i);if(c.cleared&&nx)arcCurves.push(arc(ll(c.lat,c.lon),ll(nx.lat,nx.lon),0xffc24b,.9))});
  D.dreams.filter(d=>d.open).forEach(d=>{const dv=ll(d.lat,d.lon);let best=D.cities[0],bd=9;D.cities.filter(c=>c.total).forEach(c=>{const a=ll(c.lat,c.lon).angleTo(dv);if(a<bd){bd=a;best=c}});arcCurves.push(arc(ll(best.lat,best.lon),dv,0x2de2c8,.85))});
  if(routesOn)patternRoutes(D).forEach(r=>r.cities.forEach((ci,k)=>{if(k)arc(ll(D.cities[r.cities[k-1]].lat,D.cities[r.cities[k-1]].lon),ll(D.cities[ci].lat,D.cities[ci].lon),0xff5c8a,.65)}));
  planeSprite.visible=arcCurves.length>0;
  D.cities.filter(c=>c.solved).forEach(c=>{const g=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffc24b,transparent:true,depthWrite:false,opacity:.35+.35*c.prog}));g.position.copy(ll(c.lat,c.lon,1.012));g.scale.setScalar(.035+.05*c.prog);pinGroup.add(g)});
  D.dreams.filter(d=>d.open).forEach(d=>{const g=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0x2de2c8,transparent:true,depthWrite:false,opacity:.8}));g.position.copy(ll(d.lat,d.lon,1.012));g.scale.setScalar(.05);pinGroup.add(g)});
  buildGlobeLabels();
}
let gLabels=[],cLabels=[];
function buildGlobeLabels(){
  const box=labelsEl;box.querySelectorAll('.lb').forEach(e=>e.remove());gLabels=[];
  D.cities.forEach(c=>{const e=document.createElement('div');e.className='lb'+(c.total?' on':' fut');e.innerHTML='<b>'+esc(c.n)+'</b>'+(c.total?'<span>'+c.solved+'/'+c.total+(c.due?' · '+c.due+' due':'')+'</span>':'')+'<span class="tm" data-tz="'+esc(c.n)+'">'+esc(localTime(c.n))+'</span>';e.onclick=()=>ctx.enterCity(c.i);box.appendChild(e);gLabels.push({e,v:ll(c.lat,c.lon,1.02),fut:!c.total,pr:c.total?1+c.prog+(c.due?1:0):0})});
  gLabels.sort((a,b)=>b.pr-a.pr);D.dreams.forEach(d=>{const e=document.createElement('div');e.className='lb dr'+(d.open?'':' lock');e.innerHTML='<b>'+esc(d.n)+'</b><span>'+(d.open?'retreat':'locked')+'</span><span class="tm" data-tz="'+esc(d.n)+'">'+esc(localTime(d.n))+'</span>';e.onclick=()=>ctx.openDream(d.id);box.appendChild(e);gLabels.push({e,v:ll(d.lat,d.lon,1.02),fut:!d.open,pr:.5})});gLabels.sort((a,b)=>b.pr-a.pr);
}
const WK={on:false,yaw:0,pitch:0,keys:{},joy:[0,0],t:0};
function buildCity(ci){
  if(!R)return;
  if(cityGroup){disposeGroup(cityGroup);C.remove(cityGroup)}
  cityGroup=new THREE.Group();C.add(cityGroup);hitC=[];anim=[];view.obst=[];
  const c=D.cities[ci],alt=sunDir.dot(ll(c.lat,c.lon).normalize()),cl=v=>Math.min(1,Math.max(0,v));
  const dayF=cl((alt-.02)/.25),duskF=cl(1-Math.abs(alt)/.18),nightF=cl((-alt-.04)/.2),nightK=.35+.65*(1-dayF);
  const top=new THREE.Color(0x03050c).lerp(new THREE.Color(0x2a2c5e),duskF).lerp(new THREE.Color(0x3f78c9),dayF),hor=new THREE.Color(0x0b1430).lerp(new THREE.Color(0xf08a5d),duskF*.9).lerp(new THREE.Color(0xa9cdf0),dayF);
  skyMat.uniforms.top.value.copy(top);skyMat.uniforms.hor.value.copy(hor);C.fog=new THREE.FogExp2(hor.clone().multiplyScalar(.85),.02);
  starPts.material.opacity=nightF;starPts.visible=nightF>.02;
  view.phase=dayF>.5?'daytime':duskF>.4?'golden hour':'night';ctx.onPhase(view.phase);
  cityGroup.add(new THREE.HemisphereLight(dayF>.3?0xcfe2ff:0x6b7cff,0x10131c,.45+.3*dayF));const dl=new THREE.DirectionalLight(dayF>.3?0xfff1dc:duskF>.4?0xffa36b:0xbfd0ff,.5+.55*dayF+.3*duskF);dl.position.set(8,14,6);cityGroup.add(dl);if(bloom){bloom.threshold=.82+.12*dayF;bloom.strength=.6-.35*dayF}
  const models=LM[c.n],list=c.sorted,others=list.filter(p=>!p._final),fin=list.find(p=>p._final);
  const R0=models?8:3.4,step=models?4.2:1.7,per=models?7:10;
  const place=[];if(fin)place.push([fin,0,0]);
  others.forEach((p,k)=>{const ring=Math.floor(k/per),inR=Math.min(per,others.length-ring*per),a=(k%per)/inR*Math.PI*2+ring*.3+Math.PI/2,r=R0+ring*step;place.push([p,Math.cos(a)*r,Math.sin(a)*r])});
  const rad=(others.length?R0+(Math.ceil(others.length/per)-1)*step:2)+3.5;view.rad=rad;
  const box=labelsEl;box.querySelectorAll('.bl').forEach(e=>e.remove());cLabels=[];
  place.forEach(([p,x,z])=>{
    const g=new THREE.Group();g.position.set(x,0,z);if(x||z)g.rotation.y=Math.atan2(-x,-z);
    const st={solved:solved(p),sealed:sealed(p),nightK},{M,mats}=mkM(st),s=H(g);
    const idx=c.lm.indexOf(p._lm),fn=models&&idx>=0?models[idx]:null;
    const info=fn?fn(s,M,g):generic(s,M,p);
    for(let r=0;r<Math.min(5,p.revCount||0);r++){const t=new THREE.Mesh(new THREE.TorusGeometry(info.r+.25+.2*r,.03,8,64),new THREE.MeshBasicMaterial({color:0xffc24b}));t.rotation.x=Math.PI/2;t.position.y=.06;g.add(t)}
    if(p._final){const halo=new THREE.Mesh(new THREE.RingGeometry(info.r+.15,info.r+.3,64),new THREE.MeshBasicMaterial({color:solved(p)?0xffc24b:0x2a3350,side:THREE.DoubleSide,transparent:true,opacity:.8}));halo.rotation.x=-Math.PI/2;halo.position.y=.03;g.add(halo)}
    if(solved(p)){
      if(p.conf==='Low'||p.conf==='Medium'){const low=p.conf==='Low',cg=new THREE.Group(),cm=new THREE.MeshStandardMaterial({color:low?0x3b4356:0x8a93a6,transparent:true,opacity:low?.92:.55,roughness:1});
        [[0,0,0,.45],[.42,.05,.1,.35],[-.4,0,-.05,.38],[.1,.2,-.25,.3]].slice(0,low?4:3).forEach(([a,b,c2,r])=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,12,12),cm);m.position.set(a,b,c2);cg.add(m)});
        cg.position.y=info.h+1;g.add(cg);anim.push({o:cg,k:'bob',y:info.h+1,ph:Math.random()*6});
        if(low){const pl=new THREE.PointLight(0x9fb8ff,0,6);pl.position.y=info.h+.7;g.add(pl);anim.push({o:pl,k:'flash'})}}
      else{const sp=[];for(let i=0;i<18;i++){const a=i/18*Math.PI*2;sp.push(Math.cos(a)*.8,Math.random()*.4,Math.sin(a)*.8)}const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
        const pts=new THREE.Points(geo,new THREE.PointsMaterial({size:.14,map:dotTex,color:0xfff1c4,transparent:true,depthWrite:false}));pts.position.y=info.h+.4;g.add(pts);anim.push({o:pts,k:'spin'})}
    }
    if(info.spin)[].concat(info.spin).forEach(o=>anim.push({o,k:'wheel'}));
    if(isDue(p))mats.forEach(m=>anim.push({o:m,k:'pulse',b:m.userData.base||.3}));
    if(view.burst===p.id){mats.forEach(m=>anim.push({o:m,k:'burst',t:0,b:m.userData.base}));view.burst=null}
    g.userData={pid:p.id};g.traverse(o=>{if(o.isMesh){o.userData.pid=p.id;hitC.push(o)}});
    cityGroup.add(g);view.obst.push([x,z,info.r*.85]);
    const e=document.createElement('div');e.className='bl'+(p._final?' fin':'')+(isDue(p)?' due':'');
    e.innerHTML='<b>'+esc(p._lm)+'</b><i>'+esc(p.name)+'</i>';e.onclick=()=>ctx.openJournal(p.id);box.appendChild(e);
    cLabels.push({e,v:new THREE.Vector3(x,info.h+.5,z),pid:p.id});
  });
  // surroundings
  const groundC=new THREE.Color(0x0a1022).lerp(new THREE.Color(0x4a5466),dayF);
  const gnd=new THREE.Mesh(new THREE.CircleGeometry(rad+34,64),new THREE.MeshStandardMaterial({color:groundC,roughness:1}));gnd.rotation.x=-Math.PI/2;cityGroup.add(gnd);
  const wet=WATER.has(c.n),wz=-(rad+2);
  if(wet){const w=new THREE.Mesh(new THREE.PlaneGeometry(rad*2+80,34),new THREE.MeshStandardMaterial({color:new THREE.Color(0x0b2440).lerp(new THREE.Color(0x2f6fa8),dayF),metalness:.6,roughness:.18,emissive:0x0a1a33,emissiveIntensity:.3*nightK}));w.rotation.x=-Math.PI/2;w.position.set(0,.02,wz-17);cityGroup.add(w)}
  const road=new THREE.MeshStandardMaterial({color:0x23262e,roughness:.9});
  const rr=models?4.9:2.6,rg=new THREE.Mesh(new THREE.RingGeometry(rr-.45,rr+.45,72),road);rg.rotation.x=-Math.PI/2;rg.position.y=.015;cityGroup.add(rg);
  place.slice(1).forEach(([,x,z])=>{const len=Math.hypot(x,z)-rr,a=Math.atan2(x,z),m=new THREE.Mesh(new THREE.PlaneGeometry(.7,len),road);m.rotation.set(-Math.PI/2,0,a);m.position.set(Math.sin(a)*(rr+len/2),.016,Math.cos(a)*(rr+len/2));cityGroup.add(m)});
  const lampOn=nightK>.6,bulb=new THREE.MeshBasicMaterial({color:lampOn?0xffd27a:0x8a8470}),pole=new THREE.MeshStandardMaterial({color:0x3a3f4a});
  for(let i=0;i<16;i++){const a=i/16*Math.PI*2,x=Math.cos(a)*(rr+.6),z=Math.sin(a)*(rr+.6);const p1=new THREE.Mesh(new THREE.CylinderGeometry(.025,.03,1.1,5),pole);p1.position.set(x,.55,z);cityGroup.add(p1);const b=new THREE.Mesh(new THREE.SphereGeometry(.08,8,6),bulb);b.position.set(x,1.13,z);cityGroup.add(b);if(lampOn){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:dotTex,color:0xffc27a,transparent:true,opacity:.5,depthWrite:false}));sp.scale.setScalar(.7);sp.position.set(x,1.13,z);cityGroup.add(sp)}}
  const N=LITE?70:150,fm=new THREE.MeshStandardMaterial({color:new THREE.Color(0x161c2b).lerp(new THREE.Color(0x8d96a6),dayF),emissive:0xffd9a0,emissiveMap:winTex,emissiveIntensity:.9*nightK*nightK,roughness:.8}),fill=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),fm,N),mx=new THREE.Matrix4(),q=new THREE.Quaternion();
  let n=0;for(let i=0;i<N*3&&n<N;i++){const a=Math.random()*Math.PI*2,r=rad+3+Math.random()*22,x=Math.cos(a)*r,z=Math.sin(a)*r;if(wet&&z<wz+1)continue;const h=1.2+Math.random()*(2+r*.25),w=.8+Math.random()*1.4;q.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.random()*3);mx.compose(new THREE.Vector3(x,h/2,z),q,new THREE.Vector3(w,h,w*(.7+Math.random()*.6)));fill.setMatrixAt(n++,mx)}
  fill.count=n;cityGroup.add(fill);
  const T=LITE?40:90,tm=new THREE.InstancedMesh(new THREE.ConeGeometry(.35,1,7),new THREE.MeshStandardMaterial({color:new THREE.Color(0x14301f).lerp(new THREE.Color(0x2f6b3a),dayF),roughness:1}),T);
  n=0;for(let i=0;i<T*4&&n<T;i++){const a=Math.random()*Math.PI*2,r=1.5+Math.random()*(rad+2),x=Math.cos(a)*r,z=Math.sin(a)*r;if(Math.abs(Math.hypot(x,z)-rr)<.8)continue;if(wet&&z<wz+.5)continue;if(view.obst.some(([ox,oz,or])=>Math.hypot(x-ox,z-oz)<or+.5))continue;const h=.7+Math.random()*.7;mx.compose(new THREE.Vector3(x,h/2+.15,z),q.identity(),new THREE.Vector3(h,h,h));tm.setMatrixAt(n++,mx)}
  tm.count=n;cityGroup.add(tm);
}
function burst(id){view.burst=id}
function loop(){
  if(disposed)return;rafId=requestAnimationFrame(loop);if(document.hidden||paused)return;
  const t=performance.now()/1000;
  if(tween){const k=Math.min(1,(performance.now()-tween.t0)/tween.ms),e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2;cam.position.lerpVectors(tween.a,tween.b,e);if(k>=1){const f=tween.done;tween=null;f&&f()}}
  else if(!WK.on)ctl.update();
  if(view.mode==='globe'){
    if(clouds)clouds.rotation.y=t*.004;if(moon){const a=t*.02;moon.position.set(Math.cos(a)*4.2,Math.sin(a*.7)*.6,Math.sin(a)*4.2);moon.rotation.y=-a}
    if(arcCurves.length){const c=arcCurves[Math.floor(t/4)%arcCurves.length];planeSprite.position.copy(c.getPoint((t%4)/4))}
    const cd=cam.position.clone().normalize(),dist=cam.position.length();
    const placed=[];gLabels.forEach(L=>{const vis=L.v.clone().normalize().dot(cd)>.25&&!(L.fut&&dist>2.4);if(!vis){L.e.style.display='none';return}const p=L.v.clone().project(cam),x=(p.x+1)/2*innerWidth,y=(1-p.y)/2*innerHeight;if(!L.w){L.e.style.display='block';L.w=L.e.offsetWidth||90}const bx=[x-L.w/2,y-34,x+L.w/2,y-8];if(placed.some(q=>bx[0]<q[2]&&bx[2]>q[0]&&bx[1]<q[3]&&bx[3]>q[1])){L.e.style.display='none';return}placed.push(bx);L.e.style.display='block';L.e.style.left=x+'px';L.e.style.top=y+'px'});
  }else{
    if(WK.on)walkStep(t);
    anim.forEach(a=>{if(a.k==='wheel')a.o.rotation.z=t*.25;else if(a.k==='bob')a.o.position.y=a.y+Math.sin(t*1.2+a.ph)*.08;else if(a.k==='spin')a.o.rotation.y=t*.6;else if(a.k==='flash')a.o.intensity=Math.random()<.015?6:a.o.intensity*.85;else if(a.k==='pulse')a.o.emissiveIntensity=a.b*(.25+.75*(.5+.5*Math.sin(t*3)));else if(a.k==='burst'){a.t+=.016;a.o.emissiveIntensity=Math.max(a.b,a.b*5+2-a.t*3)}});
    cLabels.forEach(L=>{const p=L.v.clone().project(cam);const on=p.z<1&&(!WK.on||L.v.distanceTo(cam.position)<26);L.e.style.display=on?'block':'none';L.e.style.left=((p.x+1)/2*innerWidth)+'px';L.e.style.top=((1-p.y)/2*innerHeight)+'px'});
  }
  composer.render();
}
function walkStep(t){
  const dt=Math.min(.05,t-(WK.t||t));WK.t=t;const k=WK.keys;
  const f=((k.w||k.arrowup)?1:0)-((k.s||k.arrowdown)?1:0)-WK.joy[1],st=((k.d||k.arrowright)?1:0)-((k.a||k.arrowleft)?1:0)+WK.joy[0],sp=(k.shift?8:4)*dt,y=WK.yaw;
  const p=cam.position;p.x+=(-Math.sin(y)*f+Math.cos(y)*st)*sp;p.z+=(-Math.cos(y)*f-Math.sin(y)*st)*sp;
  for(const[ox,oz,or]of view.obst||[]){const dx=p.x-ox,dz=p.z-oz,d=Math.hypot(dx,dz);if(d<or+.25&&d>0){p.x=ox+dx/d*(or+.25);p.z=oz+dz/d*(or+.25)}}
  const lim=(view.rad||8)+18,d=Math.hypot(p.x,p.z);if(d>lim){p.x*=lim/d;p.z*=lim/d}
  p.y=.8;cam.rotation.set(WK.pitch,WK.yaw,0,'YXZ');
}
function setWalk(on){
  if(!R)return;WK.on=on&&view.mode==='city';ctl.enabled=!WK.on;WK.keys={};WK.joy=[0,0];WK.t=0;
  const coarse=matchMedia('(pointer:coarse)').matches;joyEl.style.display=WK.on&&coarse?'block':'none';
  if(WK.on){cam.position.set(0,.8,(view.rad||8)+5);WK.yaw=0;WK.pitch=.14;ctx.note(coarse?'Use the joystick to walk · drag to look · tap a landmark':'W A S D or arrows to walk · Shift to run · drag to look · click a landmark')}
  else if(view.mode==='city'){const r=view.rad;cam.position.set(0,r*.75+5,r*1.15+7);ctl.target.set(0,1.6,0);ctl.update();ctx.note('Drag to look around · click a landmark to open its journal')}
  ctx.onWalk(WK.on);
}
listen(window,'keydown',e=>{if(!WK.on||/INPUT|TEXTAREA/.test(e.target.tagName))return;const k=e.key.toLowerCase();if(/^(w|a|s|d|shift|arrow(up|down|left|right))$/.test(k)){WK.keys[k]=true;e.preventDefault()}});
listen(window,'keyup',e=>{WK.keys[e.key.toLowerCase()]=false});
listen(window,'blur',()=>{WK.keys={}});
{const j=joyEl,kn=j.querySelector('i');let id=null;const mv=e=>{const r=j.getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/45,y=(e.clientY-r.top-r.height/2)/45;const m=Math.hypot(x,y);if(m>1){x/=m;y/=m}WK.joy=[x,y];kn.style.transform=`translate(${x*36}px,${y*36}px)`};
 j.addEventListener('pointerdown',e=>{id=e.pointerId;j.setPointerCapture(id);mv(e)});j.addEventListener('pointermove',e=>{if(e.pointerId===id)mv(e)});
 const end=()=>{id=null;WK.joy=[0,0];kn.style.transform=''};j.addEventListener('pointerup',end);j.addEventListener('pointercancel',end)}

/* ---------- public API (called from React) ---------- */
function globeLabelsHidden(on){labelsEl.querySelectorAll('.lb').forEach(e=>{if(on)e.style.display='none'})}
function showCity(d,i){
  D=d;view.mode='city';view.city=i;buildCity(i);rp.scene=C;globeLabelsHidden(true);
  const r=view.rad;cam.position.set(0,r*.75+5,r*1.15+7);ctl.target.set(0,1.6,0);ctl.minDistance=5;ctl.maxDistance=r*3+12;ctl.maxPolarAngle=1.38;ctl.autoRotate=false;
  ctx.note('Drag to look around · click a landmark to open its journal');
}
function showGlobe(d,c){
  D=d;view.mode='globe';view.city=-1;
  labelsEl.querySelectorAll('.bl').forEach(e=>e.remove());cLabels=[];rp.scene=G;bloom.threshold=.55;bloom.strength=.75;setGlobeControls();ctl.autoRotate=false;
  if(c)cam.position.copy(ll(c.lat,c.lon,2.4));buildGlobe();
  ctx.note('Drag to spin the globe · click a city to fly in');
}
function stopWalk(){if(WK.on)setWalk(false);WK.on=false;ctl.enabled=true;joyEl.style.display='none'}
function rebuild(d,mode,city,routes){
  D=d;routesOn=routes;
  if(mode==='globe')buildGlobe();else if(d.cities[city]?.total)buildCity(city);
}
function flyTo(c,done){ctl.autoRotate=false;tween={a:cam.position.clone(),b:ll(c.lat,c.lon,1.13),t0:performance.now(),ms:1300,done}}
function dispose(){
  disposed=true;cancelAnimationFrame(rafId);clearInterval(sunTimer);cleanups.forEach(f=>f());
  try{if(pinGroup)disposeGroup(pinGroup);if(arcGroup)disposeGroup(arcGroup);if(cityGroup)disposeGroup(cityGroup)}catch(e){}
  try{ctl&&ctl.dispose();composer&&composer.dispose&&composer.dispose();R&&R.dispose()}catch(e){}
}
const clk=setInterval(()=>labelsEl.querySelectorAll('[data-tz]').forEach(e=>{e.textContent=localTime(e.dataset.tz)}),30000);cleanups.push(()=>clearInterval(clk));
init3D();
return{
  view,rebuild,showCity,showGlobe,flyTo,stopWalk,dispose,
  setWalk,burst,
  setPaused:v=>{paused=v},
  isWalking:()=>WK.on,
};
}
