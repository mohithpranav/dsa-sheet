import {DIFF,TZ} from './constants.js';
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const DAY=864e5,now=()=>Date.now();
export const localTime=n=>{try{return new Intl.DateTimeFormat([],{hour:'2-digit',minute:'2-digit',timeZone:TZ[n]}).format(new Date())}catch(e){return''}};
export const mapsUrl=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
export const camUrl=q=>'https://www.youtube.com/results?search_query='+encodeURIComponent(q+' live cam');
export function sunLL(d=new Date()){const n=d/864e5+2440587.5-2451545,L=(280.46+.9856474*n)%360,g=(357.528+.9856003*n)*Math.PI/180,lam=(L+1.915*Math.sin(g)+.02*Math.sin(2*g))*Math.PI/180,eps=23.439*Math.PI/180;const dec=Math.asin(Math.sin(eps)*Math.sin(lam)),ra=Math.atan2(Math.cos(eps)*Math.sin(lam),Math.cos(lam)),gmst=(280.46061837+360.98564736629*n)%360;let lon=((ra*180/Math.PI-gmst)%360+540)%360-180;return[dec*180/Math.PI,lon]}
export const ld=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const slug=s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80)||('p'+now());
export const normDiff=s=>/hard/i.test(s)?'Hard':/med/i.test(s)?'Medium':'Easy';
export const normConf=s=>/high/i.test(s)?'High':/med/i.test(s)?'Medium':'Low';
export const normStatus=s=>/solved|done|complete|yes/i.test(s)?'Solved':/progress|attempt|revis|stuck/i.test(s)?'Attempted':'Not Started';
export const solved=p=>p.status==='Solved';
export const sealed=p=>solved(p)&&!!(p.insight||'').trim();
export const isDue=p=>solved(p)&&p.nextDue&&now()>p.nextDue;
export const tagsOf=p=>(p.tags||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
export const fmtDate=t=>new Date(t).toLocaleDateString(undefined,{day:'numeric',month:'short'});
export const safeLink=u=>/^https:\/\//i.test(u||'')?u:'';
export const imgSrc=im=>im&&(/^\/_blob\//.test(im.url||'')||/^https:\/\//.test(im.url||''))?im.url:(im&&/^data:image\//.test(im.data||'')?im.data:'');
