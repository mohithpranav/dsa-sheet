import {normDiff,normConf,normStatus} from './helpers.js';

/** Reads an .xlsx/.xls/.csv DSA sheet and returns normalized problem rows. */
export async function parseSheet(file){
  const XLSX=await import('xlsx');
  const wb=XLSX.read(await file.arrayBuffer(),{type:'array',cellFormula:true});
    const rows=[];
    for(const sn of wb.SheetNames){
      const ws=wb.Sheets[sn];if(!ws['!ref'])continue;const rg=XLSX.utils.decode_range(ws['!ref']);
      const cell=(r,c)=>ws[XLSX.utils.encode_cell({r,c})];const txt=(r,c)=>{const x=cell(r,c);return x?String(x.w??x.v??'').trim():''};
      let hr=-1;for(let r=rg.s.r;r<=Math.min(rg.e.r,rg.s.r+20);r++){for(let c=rg.s.c;c<=rg.e.c;c++)if(/problem|question/i.test(txt(r,c))){hr=r;break}if(hr>=0)break}
      if(hr<0)continue;
      const col={};for(let c=rg.s.c;c<=rg.e.c;c++){const h=txt(hr,c).toLowerCase();if(!h)continue;
        if(/pattern/.test(h))col.pat=c;else if(/sub.?topic/.test(h))col.sub=c;else if(/^topic|category|section/.test(h))col.topic0=c;else if(/problem|question/.test(h)&&col.name==null)col.name=c;else if(/link|url/.test(h))col.link=c;else if(/diff/.test(h))col.diff=c;else if(/status/.test(h))col.status=c;else if(/finish/.test(h))col.fin=c;else if(/rev.*count|count/.test(h))col.rc=c;else if(/revised/.test(h))col.rev=c;else if(/confid/.test(h))col.conf=c;else if(/note/.test(h))col.notes=c}
      col.topic=col.pat??col.topic0??col.sub;
      const linkOf=(r,c)=>{if(c==null)return'';const x=cell(r,c);if(!x)return'';const t=x.l?.Target||(x.f&&(/HYPERLINK\(\s*"([^"]+)"/i.exec(x.f)||[])[1])||String(x.v||'');return /^https?:\/\//i.test(t)?t.replace(/^http:/i,'https:'):''};
      let last='',lastSub='';
      for(let r=hr+1;r<=rg.e.r;r++){const name=txt(r,col.name);if(!name)continue;const tp=col.topic!=null&&txt(r,col.topic)||last||sn;last=tp;const sb=col.sub!=null&&col.sub!==col.topic?(txt(r,col.sub)||lastSub):'';lastSub=sb;const fin=col.fin!=null&&/^y/i.test(txt(r,col.fin));
        rows.push({topic:tp.replace(/\s+/g,' '),sub:sb,name,link:linkOf(r,col.link)||linkOf(r,col.name),diff:normDiff(txt(r,col.diff)),status:fin?'Solved':normStatus(col.status!=null?txt(r,col.status):''),rc:parseInt(txt(r,col.rc))||0,conf:col.conf!=null&&txt(r,col.conf)?normConf(txt(r,col.conf)):'',notes:col.notes!=null?txt(r,col.notes):''})}
    }
  return rows;
}
