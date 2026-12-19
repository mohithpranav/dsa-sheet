import {CONFV} from '../lib/constants.js';
import {DAY,now,solved,isDue} from '../lib/helpers.js';
import {PRow} from './common.jsx';

function itinerary(D){
  const order=D.cities.flatMap(c=>c.sorted),out=[];
  const nw=order.find(p=>!solved(p));if(nw)out.push(['new','New stop',nw]);
  const ex=D.due[0]||order.filter(p=>solved(p)&&p.nextDue&&p.nextDue-now()<2*DAY).sort((a,b)=>a.nextDue-b.nextDue)[0];
  const weak=order.filter(p=>solved(p)&&p!==ex&&p.conf!=='High').sort((a,b)=>(CONFV[a.conf]||1)-(CONFV[b.conf]||1)||(a.lastRev||a.solvedAt||0)-(b.lastRev||b.solvedAt||0))[0];
  if(weak)out.push(['weak','Weak spot',weak]);
  if(ex)out.push(['exp',isDue(ex)?'Visa expired':'Visa expiring',ex]);
  if(out.length<3){order.filter(p=>!solved(p)&&!out.some(o=>o[2]===p)).slice(0,3-out.length).forEach(p=>out.push(['new','New stop',p]))}
  return out;
}

export default function Itinerary({D,hidden,onOpen}){
  const it=itinerary(D);
  return(
    <section id="itin" style={{display:hidden?'none':''}}>
      <h3>Today's itinerary</h3>
      <div id="itinList">
        {it.length
          ?it.map(([k,l,p])=><PRow key={k+p.id} p={p} onOpen={onOpen} extra={<><span className={'kind k-'+k}>{l}</span> </>}/>)
          :<p className="meta">Import your sheet to plan today's stops.</p>}
      </div>
    </section>
  );
}
