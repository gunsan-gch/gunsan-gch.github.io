import {all,one,child,attr,relId,txt,norm,has,match,ratio,message,rubric,enabled,val,chartValues} from './cbt-core.js?v=2';

import {mediaReader,imagePath,moviePath} from './cbt-ppt-media.js?v=1';
const kinds=['sp','pic','cxnSp','graphicFrame'];
const num=(n,k)=>Number(attr(n,k));
const unit=36000; // DrawingML units per millimetre
function objects(tree,transform={x:0,y:0,sx:1,sy:1},level=0){
  const result=[];
  if(!tree || level>16)return result;
  for(const el of tree.children){
    const kind=el.localName,group=kind==='grpSp';
    if(!group&&!kinds.includes(kind))continue;
    if(enabled(one(el,'cNvPr'),'hidden'))continue;
    const prop=child(el,group?'grpSpPr':'spPr');
    const xf=child(prop,'xfrm')||child(el,'xfrm');
    const pos=child(xf,'off'),size=child(xf,'ext');
    const x=transform.x+num(pos,'x')*transform.sx,y=transform.y+num(pos,'y')*transform.sy;
    const w=num(size,'cx')*transform.sx,h=num(size,'cy')*transform.sy;
    if(group){
      const off=child(xf,'chOff'),ext=child(xf,'chExt');
      const sx=num(ext,'cx')?w/num(ext,'cx'):transform.sx,sy=num(ext,'cy')?h/num(ext,'cy'):transform.sy;
      const skew=transform.skew||num(xf,'rot')||['flipH','flipV'].some(k=>/^(1|true)$/.test(attr(xf,k)));
      result.push(...objects(el,{x:x-num(off,'x')*sx,y:y-num(off,'y')*sy,sx,sy,skew},level+1));
    }else{
      result.push({el,kind,text:txt(el),preset:attr(child(prop,'prstGeom'),'prst'),x:x/unit,y:y/unit,w:w/unit,h:h/unit,
        located:!!pos&&!!size&&!transform.skew});
    }
  }
  return result;
}
async function read(z){
  const path='ppt/presentation.xml',d=await z.xml(path);
  if(!d)message('파워포인트에서 저장한 PPTX 문서를 선택하세요.');
  const dims=one(d,'sldSz'),w=num(dims,'cx')/unit,h=num(dims,'cy')/unit;
  const links=await z.rels(path),ids=all(one(d,'sldIdLst'),'sldId');
  if(ids.length>40||!ids.length||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)message('슬라이드가 1~40장인 실습 파일을 선택해 주세요.');
  const slides=[];
  for(const id of ids.slice(0,6)){
    const p=links.get(relId(id)),doc=await z.xml(p);
    if(!doc)message('슬라이드 정보를 읽지 못했어요. 다시 저장해 보세요.');
    const parts=await z.rels(p),obj=objects(one(doc,'spTree'));
    if(obj.length>450)message('슬라이드당 개체가 450개 이하인 실습 파일을 선택하세요.');
    const locate=async (paths,prefix)=>[...paths.values()].find(x=>x.startsWith('ppt/'+prefix+'/'));
    const layout=await locate(parts,'slideLayouts');
    const master=layout&&await locate(await z.rels(layout),'slideMasters');
    const theme=master&&await locate(await z.rels(master),'theme');
    const templates=await Promise.all([layout,master].filter(Boolean).map(z.xml));
    const themeDoc=await z.xml(theme||'ppt/theme/theme1.xml');
    const palette=one(themeDoc,'clrScheme');
    const colors={};
    for(const c of palette?.children||[])colors[c.localName]=attr(c.firstElementChild,'lastClr')||val(c.firstElementChild);
    const mapping=one(doc,'overrideClrMapping')||one(templates[0],'overrideClrMapping')||one(templates[1],'clrMap');
    for(const a of Array.from(mapping?.attributes||[]))colors[a.name]=colors[a.value];
    for(const o of obj){
      const prop=child(o.el,'spPr');
      o.color=fill(prop,colors)||(!child(prop,'noFill')&&!child(prop,'gradFill')&&!child(prop,'blipFill')?color(one(o.el,'fillRef'),colors):'');
    }
    // Resolve the position of placeholders without a local transform.
    const cascade=templates.map(t=>objects(one(t,'spTree')));
    for(const o of obj)if(!o.located&&one(o.el,'ph')&&!one(o.el,'xfrm')){
      const ph=one(o.el,'ph');
      const from=cascade.flat().find(v=>v.located&&one(v.el,'ph')&&
        (attr(one(v.el,'ph'),'idx')||'0')===(attr(ph,'idx')||'0'));
      if(from){for(const k of coords)o[k]=from[k];o.located=true}
    }
    slides.push({doc,p,parts,obj,text:obj.map(o=>o.text).join(''),templates,colors,cascade,
      sources:[layout,master].filter(Boolean),theme:themeDoc,defaults:one(d,'defaultTextStyle')});
  }
  return {w,h,count:ids.length,slides};
}

// Resolve theme swatches, including the standard light/dark variants.
function color(node,palette){
  const rgb=child(node,'srgbClr'),c=rgb||child(node,'schemeClr');
  const raw=rgb?val(c):palette?.[val(c)];
  if(!/^[0-9a-f]{6}$/i.test(raw))return '';
  let channels=raw.match(/../g).map(h=>parseInt(h,16)/255);
  const clip=v=>Math.max(0,Math.min(1,v));
  let lo=Math.min(...channels),hi=Math.max(...channels),l=(lo+hi)/2,lum=l;
  for(const op of c.children){
    const n=Number(val(op))/100000;
    if(op.localName==='lumMod')lum=clip(lum*n);
    else if(op.localName==='lumOff')lum=clip(lum+n);
    else if(op.localName==='tint')channels=channels.map(v=>1-(1-v)*n);
    else if(op.localName==='shade')channels=channels.map(v=>v*n);
    else if(op.localName!=='alpha')return '';
  }
  if(l!==lum)channels=channels.map(v=>lum+(v-l)*Math.min(lum,1-lum)/(Math.min(l,1-l)||1));
  return '#'+channels.map(v=>Math.round(clip(v)*255).toString(16).padStart(2,'0')).join('').toUpperCase();
}
const fill=(n,c)=>color(child(n,'solidFill'),c);
const crop=n=>['l','t','r','b'].map(k=>{
  const v=attr(one(n,'srcRect'),k);return v.endsWith('%')?Number(v.slice(0,-1))*1000:Number(v);
});
const placeholder=o=>attr(one(o.el,'ph'),'type');
const visible=s=>s.obj.filter(o=>!['title','ctrTitle','sldNum','dt','ftr'].includes(placeholder(o)));
const coords=['x','y','w','h'];
async function diagrams(s,z){
  const list=[];
  for(const ref of all(s.doc,'relIds').slice(0,10)){
    const id=Array.from(ref.attributes).find(a=>a.localName==='dm')?.value;
    const data=await z.xml(s.parts.get(id));
    if(!data)continue;
    const root=all(data,'prSet').find(p=>attr(p,'loTypeId'));
    const tag=k=>attr(root,k).split('/').pop();
    const words=all(data,'pt').map(n=>norm(txt(one(n,'t')))).filter(Boolean);
    const frame=s.obj.find(o=>o.el.contains(ref));
    if(frame)list.push({kind:tag('loTypeId'),style:tag('qsTypeId'),words,frame});
  }
  return list;
}
// The registered reference contains geometry, fill colours and grading keys only.
export async function snapshot(z){
  const f=await read(z);
  const shapes=f.slides.map(s=>visible(s).map(o=>({
    kind:o.kind,preset:o.preset,text:norm(o.text).slice(0,35),color:o.color,
    box:o.located?coords.map(k=>+o[k].toFixed(3)):null
  })));
  const chart=await z.xml(f.slides[4].parts.get(relId(one(f.slides[4].doc,'chart'))));
  const axes=all(chart,'valAx').map(n=>['axPos','max','majorUnit'].map(t=>val(one(n,t))));
  const label=['bar','line'].find(k=>one(one(chart,k+'Chart'),'dLbl'));
  return {shapes,axes,label,crop:crop(f.slides[1].doc),smart:(await diagrams(f.slides[5],z)).map(({kind,style,words})=>({kind,style,words}))};
}
// The model stores millimetres to three decimals. Round the delta first so
// a value at an inclusive boundary is stable after the EMU conversion.
export function locationCredit(mm){
  const d=Math.round(Math.abs(mm)*1000)/1000;
  if(d<=3)return 1;
  if(d<=5)return .9;
  if(d<=10)return .7;
  if(d<=15)return .4;
  return 0;
}
const hexClose=(a,b,tolerance=3)=>/^#[A-F0-9]{6}$/i.test(a)&&/^#[A-F0-9]{6}$/i.test(b)&&
  [1,3,5].every(k=>Math.abs(parseInt(a.slice(k,k+2),16)-parseInt(b.slice(k,k+2),16))<=tolerance);
const idOf=o=>attr(one(o?.el,'cNvPr'),'id');
const drawable=o=>o.located&&[o.x,o.y,o.w,o.h].every(Number.isFinite)&&o.w>=0&&o.h>=0;
function envelope(nodes){
  const x=Math.min(...nodes.map(o=>o.x)),y=Math.min(...nodes.map(o=>o.y));
  return {x,y,w:Math.max(...nodes.map(o=>o.x+o.w))-x,h:Math.max(...nodes.map(o=>o.y+o.h))-y,
    located:nodes.every(drawable)};
}
function replaceBlock(list,items,shape){
  for(const o of items)list.splice(list.indexOf(o),1);
  list.push({...shape,...envelope(items)});
}
// Compare text in a diagram independently of the PowerPoint feature used.
// Exact normalized labels are consumed once, including duplicates in type B.
function diagramContent(g,ref,smart){
  const targets=ref.shapes[5].filter(a=>a.kind==='graphicFrame');
  const pool=visible(g).filter(o=>o.kind==='sp'&&norm(o.text)&&drawable(o));
  const used=new Set(),blocks=[],missing=[];
  let count=0;
  for(const [i,m] of ref.smart.entries()){
    const frame=targets[i],box=frame.box;
    const nearby=o=>o.x+o.w/2>=box[0]-10&&o.x+o.w/2<=box[0]+box[2]+10&&
      o.y+o.h/2>=box[1]-10&&o.y+o.h/2<=box[1]+box[3]+10;
    const candidates=smart.filter(v=>!used.has(v)&&v.frame);
    const native=candidates.find(v=>v.kind===m.kind)||candidates.find(v=>nearby(v.frame));
    if(native)used.add(native);
    const labels=(native?.words||[]).slice(),shapes=[];
    for(const word of m.words){
      count++;
      const pos=labels.indexOf(word);
      if(pos!==-1){labels.splice(pos,1);continue}
      const o=pool.find(o=>!used.has(o)&&nearby(o)&&match(o.text,word));
      if(o){used.add(o);shapes.push(o)}
      else missing.push(word);
    }
    if(!native&&shapes.length>=Math.max(2,Math.ceil(m.words.length*.6)))blocks.push({frame,shapes});
  }
  return {fraction:count?1-missing.length/count:0,missing,blocks};
}
function layoutObjects(s,i,T,content){
  const list=visible(s);
  if(i===0){
    for(const o of list.filter(o=>o.kind==='pic'&&o.x<75&&o.w>80&&o.h>85)){
      // Picture cropped to shape and shape filled with a picture have the
      // same visual footprint. The feature itself has a separate rubric.
      list[list.indexOf(o)]={...o,kind:'sp'};
    }
  }
  if(i===2){
    for(const lang of ['en','ko']){
      const phrases=[T.s3[lang+'Head'],...T.s3[lang+'Body']].map(norm);
      const group=list.filter(o=>o.kind==='sp'&&norm(o.text)&&phrases.join('').includes(norm(o.text)));
      if(group.length>1&&norm(group.slice().sort((a,b)=>a.y-b.y).map(o=>o.text).join(''))===phrases.join('')){
        replaceBlock(list,group,{kind:'sp',text:phrases.join(''),preset:'rect',color:''});
      }
    }
    const movie=list.find(o=>one(o.el,'videoFile'));
    if(movie)for(const o of list.slice())if(o!==movie&&o.kind==='pic'&&coords.every(k=>Math.abs(o[k]-movie[k])<1))list.splice(list.indexOf(o),1);
  }
  if(i===4){
    const plot=list.find(o=>one(o.el,'chart')),table=list.find(o=>one(o.el,'tbl'));
    if(plot&&table&&Math.abs(table.x-plot.x)<5&&Math.abs(table.w-plot.w)<10&&Math.abs(table.y-plot.y-plot.h)<6)
      replaceBlock(list,[plot,table],plot);
  }
  if(i===5)for(const {shapes} of content.blocks)
    replaceBlock(list,shapes,{kind:'graphicFrame',text:'',preset:'',color:''});
  return list;
}
// Lightweight, local layout render. This measures overlap of object footprints,
// not the visual similarity of type or an exported PowerPoint screenshot.
const plan=(box,preset,color)=>({box,preset,color});
function outline(ctx,shape,w,h){
  const poly=points=>{
    points.forEach(([x,y],i)=>i?ctx.lineTo(x*w,y*h):ctx.moveTo(x*w,y*h));
    ctx.closePath();
  };
  const cut=Math.min(w,h)*.22,x=cut/w,y=cut/h;
  ctx.beginPath();
  switch(shape){
    case 'octagon':poly([[x,0],[1-x,0],[1,y],[1,1-y],[1-x,1],[x,1],[0,1-y],[0,y]]);break;
    case 'snip1Rect':poly([[0,0],[1-x,0],[1,y],[1,1],[0,1]]);break;
    case 'hexagon':poly([[x,0],[1-x,0],[1,.5],[1-x,1],[x,1],[0,.5]]);break;
    case 'parallelogram':poly([[x,0],[1,0],[1-x,1],[0,1]]);break;
    case 'trapezoid':poly([[0,0],[1,0],[1-x,1],[x,1]]);break;
    case 'rightArrow':poly([[0,.25],[.78,.25],[.78,0],[1,.5],[.78,1],[.78,.75],[0,.75]]);break;
    case 'homePlate':poly([[0,0],[.7,0],[1,.5],[.7,1],[0,1]]);break;
    case 'pentagon':poly([[.5,0],[1,.38],[.8,1],[.2,1],[0,.38]]);break;
    case 'ellipse':ctx.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2);break;
    case 'star8':poly(Array.from({length:16},(_,i)=>{
      const a=i*Math.PI/8,r=i%2?.34:.5;
      return [.5+Math.cos(a)*r,.5+Math.sin(a)*r];
    }));break;
    default:ctx.rect(0,0,w,h);
  }
}
function drawPlan(items,dims,canvas,stroke){
  const ctx=canvas.getContext('2d'),mask=document.createElement('canvas');
  mask.width=288;mask.height=200;
  const raster=mask.getContext('2d');
  for(const target of [ctx,raster]){
    const kx=target.canvas.width/dims[0],ky=target.canvas.height/dims[1];
    const ink=target===raster;
    for(const {box,preset,color} of items){
      const [x,y,w,h]=box;
      if(!box.every(Number.isFinite)||w<0||h<0||w===0&&h===0||w*kx>1e5||h*ky>1e5)continue;
      target.save();target.translate(x*kx,y*ky);
      outline(target,preset,Math.max(1,w*kx),Math.max(1,h*ky));
      if(ink){
        target.globalCompositeOperation='lighter';
        target.fillStyle='rgba(0,0,0,.12)';target.fill();
      }else{
        target.globalAlpha=color?.length===7 ? .56 : .15;
        target.fillStyle=color||stroke;target.fill();target.globalAlpha=.95;
        target.strokeStyle=stroke;target.lineWidth=1.8;target.stroke();
      }
      target.restore();
    }
  }
  return raster.getImageData(0,0,mask.width,mask.height).data;
}
function drawComparison(row,dimensions,first,second){
  const a=drawPlan(row.expected,[275.17,190.5],first,'#204cc5');
  const b=drawPlan(row.actual,dimensions,second,'#04745a');
  let common=0,union=0;
  for(let i=3;i<a.length;i+=4){
    common+=Math.min(a[i],b[i]);union+=Math.max(a[i],b[i]);
  }
  return union?Math.round(100*common/union):0;
}

function compare(base,s,i,T,content){
  const list=layoutObjects(s,i,T,content),used=new Set(),row={n:i+1,lines:[],colors:0,positions:0,extra:0};
  row.expected=base.filter(a=>a.box).map(a=>plan(a.box,a.preset,a.color));
  row.actual=list.filter(drawable).map(o=>plan(coords.map(k=>o[k]),o.preset,o.color));
  let shape=0,places=0,total=0;
  for(const a of base.slice().sort((a,b)=>b.text.length-a.text.length)){
    const label=(a.text||({pic:'그림',graphicFrame:'표·차트·SmartArt',cxnSp:'연결선'})[a.kind]||'도형 '+(base.indexOf(a)+1));
    const distances=b=>coords.map((k,j)=>+(b[k]-a.box[j]).toFixed(3));
    const sameShape=b=>a.preset===b.preset||(a.text&&['','rect','textbox'].includes(a.preset)&&['','rect','textbox'].includes(b.preset));
    const rank=b=>(a.text===norm(b.text).slice(0,35)?0:500)+(sameShape(b)?0:18)+
      (a.box&&drawable(b)?Math.min(200,Math.hypot(...distances(b))):200);
    const candidates=list.filter(b=>!used.has(b)&&b.kind===a.kind&&!!a.text===!!norm(b.text)).sort((x,y)=>rank(x)-rank(y));
    const b=candidates[0];
    if(a.box)total++;
    if(!b){row.lines.push(label+' · 대응하는 개체 없음');continue}
    used.add(b);
    const changes=[];
    if(sameShape(b))shape++;
    else changes.push('도형 종류가 달라요');
    if(a.box&&drawable(b)){
      row.positions++;
      const delta=distances(b);
      const score=[Math.max(...delta.slice(0,2).map(Math.abs)),Math.max(...delta.slice(2).map(Math.abs))].map(locationCredit);
      places+=(score[0]+score[1])/2;
      const dif=delta.map((d,j)=>Math.abs(d)>3?['가로 위치','세로 위치','너비','높이'][j]+' '+(d>0?'+':'')+d.toFixed(1)+'mm':'').filter(Boolean);
      if(dif.length)changes.push(dif.join(', ')+' (위치 '+rounded(score[0])+' · 크기 '+rounded(score[1])+')');
    }else if(a.box)changes.push('회전 또는 상속된 위치를 확인하세요');
    if(a.color){
      row.colors++;
      if(!hexClose(a.color,b.color))changes.push('채우기 '+(b.color||'단색 미확인')+' (예시 '+a.color+')');
    }
    if(changes.length)row.lines.push(label+' · '+changes.join(' / '));
  }
  row.extra=list.length-used.size;
  row.geometry=(shape/Math.max(1,base.length)+2*places/Math.max(1,total))/3;
  return row;
}

// A run can inherit from the paragraph, list level, placeholders, slide
// master or presentation. Keep Korean font variants distinct (e.g. 굴림체).
const aliases=new Map([['gulim','굴림'],['dotum','돋움'],['gungsuh','궁서']]);
function family(v,s,script){
  let name=v.trim().toLowerCase();
  if(/^\+(mj|mn)-/.test(name)){
    const entry=one(s.theme,name.startsWith('+mj')?'majorFont':'minorFont');
    const korea=all(entry,'font').find(o=>attr(o,'script')==='Hang');
    name=(attr(child(entry,script),'typeface')||(script==='ea'?attr(korea,'typeface'):'')).trim().toLowerCase();
  }
  return aliases.get(name)??name;
}
function ancestor(n,name){
  for(let t=n;t;t=t.parentElement)if(t.localName===name)return t;
}
function placeholders(s,el){
  const ph=one(el,'ph');
  if(!ph)return [];
  const type=attr(ph,'type'),idx=attr(ph,'idx')||'0';
  return s.templates.map((doc,i)=>{
    const list=all(doc,'sp').filter(e=>one(e,'ph'));
    return (!i&&list.find(e=>(attr(one(e,'ph'),'idx')||'0')===idx))||
      list.find(e=>attr(one(e,'ph'),'type')===type);
  }).filter(Boolean);
}
function inherited(s,p){
  const shape=ancestor(p,'sp'),ph=one(shape,'ph'),level=Math.min(9,Math.max(1,1+num(child(p,'pPr'),'lvl')||1));
  const pars=[child(p,'pPr')];
  const levelOf=root=>child(root,'lvl'+level+'pPr')||child(root,'defPPr');
  const append=el=>{
    const body=child(el,'txBody');
    pars.push(levelOf(child(body,'lstStyle')));
  };
  append(p.parentElement.parentElement);
  for(const v of placeholders(s,shape)){
    append(v);
    const first=one(v,'p');
    pars.push(child(first,'pPr'));
  }
  const style=['title','ctrTitle'].includes(attr(ph,'type'))?'titleStyle':ph?'bodyStyle':'otherStyle';
  pars.push(levelOf(one(s.templates.at(-1),style)),levelOf(s.defaults));
  return pars.filter(Boolean);
}
const pick=(items,key)=>items.map(o=>attr(o,key)).find(Boolean)||'';
function runStyle(s,r,pars){
  const nodes=[child(r,'rPr'),...pars.map(p=>child(p,'defRPr'))].filter(Boolean);
  const t=txt(r);
  const script=/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(t)?'ea':'latin';
  const face=nodes.map(n=>attr(child(n,script),'typeface')||attr(child(n,script==='ea'?'latin':'ea'),'typeface')).find(Boolean)||'';
  return {family:family(face,s,script),size:Number(pick(nodes,'sz')||1800),
    bold:/^(1|true|on)$/.test(pick(nodes,'b')),color:fill(nodes.find(n=>child(n,'solidFill')),s.colors)};
}
function paragraphScore(s,p,name,pt,bold=false,align='',clr=''){
  const pars=inherited(s,p);
  if(align&&pick(pars,'algn')!==align)return 0;
  const runs=all(p,'r').filter(r=>norm(txt(r)));
  let right=0,total=0;
  for(const r of runs){
    const style=runStyle(s,r,pars),count=norm(txt(r)).length;
    total+=count;
    if(style.family===name&&(!pt||style.size===pt*100)&&(!bold||style.bold)&&(!clr||style.color===clr))right+=count;
  }
  return total?right/total:0;
}
const mean=list=>list.length?list.reduce((a,b)=>a+b,0)/list.length:0;
const textScore=(s,el,...params)=>mean(all(el,'p').filter(p=>norm(txt(p))).map(p=>paragraphScore(s,p,...params)));
const transparent=n=>all(n,'clrTo').some(t=>all(t,'alpha').some(a=>val(a)==='0'));
const rounded=n=>(n<1?Math.min(99,Math.round(n*100)):100)+'%';
const noLine=n=>!!child(one(n,'ln'),'noFill')||attr(one(n,'lnRef'),'idx')==='0';
const bestMedia=async(nodes,read,parts,key,edges)=>{
  let best={score:0,issue:'그림을 삽입해 주세요.'};
  for(const o of nodes.slice(0,12)){
    const item=await read(imagePath(o,parts),key,edges?crop(o.el):null,edges);
    if(!best.node||item.score>best.score||(!best.score&&item.score===null))best={...item,node:o};
    if(best.score===1)break;
  }
  return best;
};

export async function grade(z,T,bank={}){
  const f=await read(z),ref=T.model;
  const {add,check,finish}=rubric(['전체 구성','1. 표지 디자인','2. 목차','3. 텍스트와 동영상','4. 표','5. 차트','6. 도형']);
  const slides=ref.shapes.map((_,i)=>f.slides[i]||{obj:[],text:'',templates:[],parts:new Map()});
  const [a,b,c,d,e,g]=slides;
  const readImage=mediaReader(z),smart=await diagrams(g,z),content=diagramContent(g,ref,smart);
  const comparison=ref.shapes.map((base,i)=>compare(base,slides[i],i,T,content));
  const layout=(i,points)=>{
    const r=comparison[i-1];
    add(i,'개체 모양·위치·크기',points,r.geometry,'도형 종류와 위치·크기 일치도 '+rounded(r.geometry)+' · 위 도형 비교에서 자세히 볼 수 있어요.');
  };
  const words=(i,label,max,items)=>{
    const miss=items.filter(x=>!has(slides[i-1].text,x));
    add(i,label,max,1-miss.length/items.length,miss.length?'확인할 문구 · '+miss.join(' / '):'');
  };
  const titleCount=[c,d,e,g].filter((s,j)=>has(s.text,T['s'+(j+3)].title)).length;
  add(0,'슬라이드 수와 순서',15,(Number(f.count===6)+titleCount)/5,'현재 '+f.count+'장 · 3~6번 제목 '+titleCount+'개 일치');
  add(0,'가로형 A4 크기',5,[[275.2,190.5],[297,210]].some(([w,h])=>Math.abs(w-f.w)<2&&Math.abs(h-f.h)<2),
    '현재 '+f.w.toFixed(1)+' × '+f.h.toFixed(1)+'mm · 디자인에서 A4 용지를 선택해요.');
  const masters=[];
  for(const s of slides.slice(1)){
    const cascade=s.cascade||[];
    const objs=cascade.flat();
    let logo=0,clear=0;
    if(!/^(0|false|off)$/.test(attr(s.doc?.documentElement,'showMasterSp'))){
      for(const [i,layer] of cascade.entries()){
        if(i&&/^(0|false|off)$/.test(attr(s.templates[0]?.documentElement,'showMasterSp')))continue;
        const pics=layer.filter(o=>o.kind==='pic'&&o.y>f.h*.7&&o.y<f.h&&o.x<f.w&&o.x+o.w>0);
        if(!pics.length)continue;
        const img=await bestMedia(pics,readImage,await z.rels(s.sources[i]),'logo1.jpg');
        if(img.score===1){logo=1;clear=+transparent(img.node.el);break}
        if(img.score===null)logo=null;
      }
    }
    const title=objs.find(o=>placeholder(o)==='title'&&one(o.el,'defRPr'))?.el;
    const onSlide=s.obj.find(o=>placeholder(o)==='title')?.el;
    const correct=!!title&&!!onSlide&&textScore(s,onSlide,'돋움',40,false,'ctr','#FFFFFF')===1;
    masters.push({logo,clear,correct,
      band:objs.some(o=>o.kind==='sp'&&!one(o.el,'ph')&&o.located&&o.y<f.h*.2&&o.w>f.w*.5&&noLine(o.el))});
  }
  add(0,'마스터 하단 로고와 배경 투명',10,masters.some(m=>m.logo==null)?null:mean(masters.map(m=>(m.logo+m.clear)/2)),
    '2~6번 레이아웃 또는 마스터 하단에 로고1.jpg를 넣고 회색 배경을 투명하게 바꾸세요.');
  add(0,'마스터 제목과 도형',20,ratio(masters,m=>m.correct)*.75+ratio(masters,m=>m.band)*.25,'제목은 돋움 40pt 흰색, 가운데 정렬, 배경 도형은 선 없음으로 지정하세요.');
  // A slide-number field may be drawn by the assigned layout. A stock
  // footer placeholder in a template is not evidence of an enabled footer.
  const numbered=s=>{
    const hasNumber=el=>all(el,'fld').some(n=>attr(n,'type').toLowerCase()==='slidenum');
    const visibleField=o=>o.kind==='sp'&&!enabled(one(o.el,'cNvPr'),'hidden')&&hasNumber(o.el);
    if(s.obj.some(visibleField))return true;
    const hidesMaster=d=>/^(0|false|off)$/i.test(attr(d?.documentElement,'showMasterSp'));
    if(hidesMaster(s.doc))return false;
    return s.templates.some((doc,i)=>{
      if(i>0&&hidesMaster(s.templates[0]))return false;
      return objects(one(doc,'spTree')).some(o=>visibleField(o)&&!one(o.el,'ph')&&
        o.located&&o.w>0&&o.h>0&&o.x+o.w>0&&o.y+o.h>0&&o.x<f.w&&o.y<f.h);
    });
  };
  add(0,'슬라이드 번호',10,(!numbered(a)?1:0)/6+slides.slice(1).filter(numbered).length/6,'첫 장을 제외하고 2~6번에 슬라이드 번호 필드를 넣으세요.');

  words(1,'표지 제목',8,[T.s1.art]);
  const isPicture=o=>one(o.el,'blipFill')&&!one(o.el,'videoFile')&&
    (!drawable(o)||o.w>0&&o.h>0&&o.x+o.w>0&&o.y+o.h>0&&o.x<f.w&&o.y<f.h);
  const pictures=a.obj.filter(isPicture);
  const cover=await bestMedia(pictures,readImage,a.parts,'pic1.jpg');
  const art=a.obj.find(o=>has(o.text,T.s1.art))?.el;
  const topRight=o=>o.located&&o.w>0&&o.h>0&&o.x+o.w/2>f.w*.7&&o.x+o.w/2<f.w&&
    o.y+o.h/2>0&&o.y+o.h/2<f.h*.3;
  const logo=await bestMedia(pictures.filter(topRight),readImage,a.parts,'logo1.jpg');
  const shape=cover.node,fx=shape?.el;
  const filled=shape?.kind==='sp'&&!!child(child(fx,'spPr'),'blipFill');
  const opacity=num(one(fx,'alphaModFix'),'amt')===50000;
  const soft=num(one(fx,'softEdge'),'rad')===63500;
  const missing=[!filled&&'도형에 그림 채우기',!opacity&&'투명도 50%',!soft&&'부드러운 가장자리 5pt'].filter(Boolean);
  add(1,'표지 그림 채우기와 효과',10,cover.score==null?null:cover.score*(3+3*filled+2*opacity+2*soft)/10,
    cover.score?'확인할 부분 · '+missing.join(' / '):'그림1.jpg · '+cover.issue);
  check(1,'워드아트와 반사',10,[[attr(one(art,'prstTxWarp'),'prst')==='textChevron','갈매기형 수장 위로'],[textScore(a,art,'굴림',0,true)===1,'굴림 굵게'],[one(art,'reflection'),'근접 반사']]);
  add(1,'오른쪽 위 로고',6,logo.score==null?null:logo.score*(transparent(logo.node?.el)?1:.5),
    logo.score?'회색 배경을 투명하게 설정하세요.':'오른쪽 위에 로고1.jpg를 넣으세요. '+logo.issue);
  layout(1,6);

  words(2,'목차 문구 4개',16,T.s2.items);
  const menu=T.s2.items.map(t=>b.obj.find(o=>match(o.text,t)));
  const clicked=all(b.doc,'hlinkClick');
  add(2,'마지막 목차 문구의 이동 링크',10,!!g.p&&clicked.length===1&&menu[3]?.el.contains(clicked[0])&&b.parts.get(relId(clicked[0]))===g.p,'마지막 목차 글자에만 6번 슬라이드 링크를 설정하세요.');
  const image=await bestMedia(visible(b).filter(isPicture),readImage,b.parts,T.s2.picFile,ref.crop);
  add(2,'그림 자르기',8,image.score,(image.issue||'')+' '+T.s2.picName+'에서 '+T.s2.picPart+' 부분만 남기세요.');
  const stripes=visible(b).filter(o=>o.preset==='octagon'||/^[1-4]$/.test(o.text));
  check(2,'목차 도형·순서·서식',14,[
    [menu.every((o,i)=>o&&(!i||o.y>menu[i-1]?.y)),'목차를 위에서 아래로 배치'],
    [menu.every(o=>textScore(b,o?.el,'돋움',24)===1),'돋움 24pt'],
    [stripes.length===8&&stripes.every(o=>noLine(o.el)),'팔각형 막대와 번호 도형 4쌍, 선 없음']]);
  layout(2,12);

  words(3,'영문 제목과 본문',12,[T.s3.enHead,...T.s3.enBody]);
  words(3,'한글 제목과 본문',12,[T.s3.koHead,...T.s3.koBody]);
  const paras=visible(c).flatMap(o=>all(o.el,'p')).filter(p=>norm(txt(p)));
  const head=p=>[T.s3.enHead,T.s3.koHead].some(t=>match(txt(p),t));
  const paragraphPart=(p,key)=>inherited(c,p).map(n=>child(n,key)).find(Boolean);
  add(3,'글머리 기호',6,ratio(paras,p=>attr(paragraphPart(p,'buChar'),'char')===(head(p)?'Ø':'ü')),'제목 Ø · 본문 ü');
  add(3,'굴림 글꼴과 줄 간격',10,mean(paras.map(p=>{
    const typography=paragraphScore(c,p,'굴림',head(p)?24:20,head(p));
    const spacing=val(one(paragraphPart(p,'lnSpc'),'spcPct'));
    return typography*.7+(['150000','150%'].includes(spacing) ? .3 : 0);
  })),'제목 24pt 굵게 · 본문 20pt · 모두 1.5줄');
  const movies=visible(c).filter(o=>{
    const path=moviePath(o,c.parts);
    return path&&/\.(wmv|mov|mp4|avi|m4v)$/i.test(path)&&z.has(path);
  });
  const times=all(c.doc,'cTn');
  const play=movies.map(o=>{
    const targeted=n=>all(n,'spTgt').some(v=>attr(v,'spid')===idOf(o));
    return {autostart:times.some(n=>attr(n,'presetClass')==='mediacall'&&['afterEffect','withEffect'].includes(attr(n,'nodeType'))&&
      all(n,'cmd').some(cmd=>/^play/i.test(attr(cmd,'cmd'))&&targeted(cmd))),
      loop:times.some(n=>attr(n,'repeatCount')==='indefinite'&&targeted(ancestor(n,'cMediaNode')||n))};
  }).sort((a,b)=>b.autostart+b.loop-a.autostart-a.loop)[0];
  check(3,'동영상과 재생 설정',14,[[movies.length>0,'동영상 포함'],[play?.autostart,'자동 실행'],[play?.loop,'반복 재생']]);
  layout(3,6);

  const table=one(d.doc,'tbl'),rows=all(table,'tr'),pr=one(table,'tblPr');
  check(4,'표 크기와 스타일',15,[[rows.length===3&&rows.every(row=>all(row,'tc').length===2),'3행 2열 표'],
    [one(pr,'tableStyleId')?.textContent.toUpperCase()==='{08FB837D-C827-4EFA-A057-4D05807E0F7C}'&&!enabled(pr,'bandRow')&&!enabled(pr,'bandCol'),'테마 스타일 1 강조 6 · 줄무늬 해제']]);
  const cells=T.s4.rows.flatMap((r,i)=>r.slice(2).map((t,j)=>({t,node:all(rows[i],'tc')[j],pos:(i+1)+'행 '+(j+1)+'열'})));
  const bad=cells.filter(k=>!match(txt(k.node),k.t));
  add(4,'표의 셀별 내용',20,1-bad.length/cells.length,bad.map(k=>k.pos+' · '+k.t).join(' / '));
  words(4,'상단과 왼쪽 도형 문구',15,T.s4.heads.concat(T.s4.rows.map(r=>r[0]).filter(Boolean)));
  add(4,'왼쪽 도형 그라데이션',10,ratio(T.s4.rows.filter(r=>r[0]),r=>d.obj.some(o=>match(o.text,r[0])&&num(one(one(o.el,'gradFill'),'lin'),'ang')===5400000)),'왼쪽 도형은 선형 아래쪽 그라데이션을 사용하세요.');
  add(4,'표 글자 서식',10,mean(cells.map(k=>textScore(d,k.node,'굴림',18,false,'ctr'))),'굴림 18pt · 가운데 정렬');
  layout(4,10);

  const ch=await z.xml(e.parts.get(relId(one(e.doc,'chart'))));
  const plot=one(ch,'plotArea'),bar=one(ch,'barChart'),line=one(ch,'lineChart'),title=one(ch,'title');
  const axis=all(ch,'valAx').find(ax=>val(one(ax,'axPos'))==='r');
  const limits=ref.axes.find(a=>a[0]==='r');
  check(5,'혼합 차트와 보조축',15,[[val(one(bar,'barDir'))==='col'&&val(one(bar,'grouping'))==='clustered','묶은 세로 막대'],
    [axis&&all(line,'axId').some(n=>val(n)===val(one(axis,'axId'))),'보조축 꺾은선'],
    [axis&&(!limits[1]||+val(one(axis,'max'))===+limits[1])&&+val(one(axis,'majorUnit'))===+limits[2],'보조축 간격 '+limits[2]+(limits[1]?' · 최댓값 '+limits[1]:'')]]);
  const data=[[bar,T.s5.bar],[line,T.s5.line]].flatMap(([node,expected])=>{
    const ser=one(node,'ser'),cat=chartValues(one(ser,'cat')),v=chartValues(one(ser,'val'));
    return [match(one(one(ser,'tx'),'v')?.textContent,expected[0])&&cat.length===5&&v.length===5,
      ...T.s5.cats.map((c,i)=>match(cat[i],c)&&Math.abs(Number(v[i])-expected[i+1])<.0001)];
  });
  add(5,'항목과 두 계열의 값',20,ch&&!all(ch,'pt').length?null:ratio(data,Boolean),T.s5.bar[0]+'와 '+T.s5.line[0]+'의 항목과 수치를 확인하세요.');
  check(5,'제목과 글꼴·효과',15,[[has(txt(title),T.s5.chartTitle),T.s5.chartTitle],
    [textScore(e,title,'궁서',24,true)===1||(!all(title,'rPr').length&&all(title,'defRPr').some(n=>family(attr(one(n,'ea'),'typeface')||attr(one(n,'latin'),'typeface'),e,'ea')==='궁서'&&num(n,'sz')===2400&&enabled(n,'b'))),'궁서 24pt 굵게'],
    [fill(child(title,'spPr'),e.colors)==='#FFFFFF'&&one(title,'outerShdw')&&one(title,'ln'),'흰색, 외곽선, 그림자']]);
  check(5,'차트와 그림 영역 채우기',10,[[fill(child(ch?.documentElement,'spPr'),e.colors)==='#FFFF00','차트 영역 노랑'],[fill(child(plot,'spPr'),e.colors)==='#FFFFFF','그림 영역 흰색']]);
  check(5,'표식과 값 레이블',10,[[val(one(line,'symbol'))==='diamond','마름모 표식'],
    [all(ch,'dLbl').length===1&&all(ref.label==='line'?line:bar,'dLbl').some(n=>val(one(n,'idx'))==='4'&&enabled(one(n,'showVal'),'val')),T.s5.labelWho+' '+T.s5.labelVal]]);
  const dataTable=one(ch,'dTable'),separate=visible(e).find(o=>one(o.el,'tbl'));
  const rows5=all(separate?.el,'tr').map(tr=>all(tr,'tc').map(cell=>norm(txt(cell))));
  const tabFit=mean([T.s5.bar,T.s5.line].map(values=>{
    const row=rows5.find(r=>match(r[0],values[0]));
    return row&&row.length===values.length?ratio(values.slice(1),(v,i)=>row[i+1]!==''&&Number(row[i+1])===v):0;
  }));
  add(5,'범례 표지가 있는 데이터 표',10,dataTable?(enabled(one(dataTable,'showKeys'),'val')?1:.7):ch?tabFit*.6:0,
    (tabFit&&!dataTable?'별도 표의 수치에 부분 점수를 줬어요. ':'')+'차트의 데이터 표에서 범례 표지를 켜세요.');
  const note=visible(e).find(o=>match(o.text,T.s5.callout));
  const target=ref.shapes[4].find(o=>o.text)?.color;
  check(5,'차트 위 도형',10,[[note,T.s5.callout],[textScore(e,note?.el,'굴림',18)===1,'굴림 18pt'],[hexClose(note?.color,target),'파랑 강조 1']]);
  layout(5,10);

  const matches=ref.smart.map(m=>({m,diagram:smart.find(v=>v.kind===m.kind)}));
  add(6,'SmartArt 종류와 디자인',12,ratio(matches,o=>o.diagram)/2+ratio(matches,o=>o.diagram?.style===o.m.style)/2,T.s6.smart.map(s=>s[0]+' · '+s[1]).join(' / '));
  add(6,'도식 문구와 배치',12,content.fraction,'왼쪽 도식의 문구와 위치 확인 · '+content.missing.join(' / '));
  for(const [key,label] of [['left','왼쪽'],['right','오른쪽']]){
    const items=T.s6[key].flatMap(a=>a[1]);
    const wrong=items.filter(t=>!g.obj.some(o=>has(o.text,t)&&(o.x+o.w/2>=f.w/2)===(key==='right')));
    add(6,label+' 영역의 문구',12,1-wrong.length/items.length,wrong.length?'문구와 배치 확인 · '+wrong.join(', '):'');
  }
  const objectsWithText=visible(g).filter(o=>o.kind==='sp'&&o.text);
  add(6,'도형 글꼴',8,mean(objectsWithText.map(o=>textScore(g,o.el,'돋움',18))),'돋움 18pt');
  add(6,'곡선 화살표 연결선',6,all(g.doc,'cxnSp').some(n=>/^curvedConnector/.test(attr(one(n,'prstGeom'),'prst'))&&['headEnd','tailEnd'].some(k=>!['','none'].includes(attr(one(n,k),'type')))),T.s6.link);
  layout(6,20);
  const groups=all(g.doc,'grpSp').filter(n=>n.parentNode.localName==='spTree'&&!enabled(one(n,'cNvPr'),'hidden'));
  const sides=[false,true].map(right=>{
    const members=visible(g).filter(o=>drawable(o)&&(o.x+o.w/2>=f.w/2)===right);
    const main=groups.map(node=>({node,count:members.filter(o=>node.contains(o.el)).length}))
      .sort((a,b)=>b.count-a.count)[0];
    return main&&main.count>=2&&main.count>=members.length*.7?main.node:null;
  });
  // A single group covering both sides cannot be animated independently.
  if(sides[0]&&sides[0]===sides[1])sides.fill(null);
  add(6,'두 영역 그룹화',8,ratio(sides,Boolean),'왼쪽과 오른쪽 도형을 각각 그룹으로 묶으세요.');
  const effects=all(g.doc,'cTn').filter(n=>['entr','emph','path'].includes(attr(n,'presetClass'))&&attr(n,'presetID'));
  const onSide=(n,i)=>sides[i]&&all(n,'spTgt').some(target=>attr(target,'spid')===attr(one(sides[i],'cNvPr'),'id'));
  const spin=effects.findIndex(n=>onSide(n,0)&&attr(n,'presetClass')==='emph'&&
    (attr(n,'presetID')==='8'||one(n,'animRot')));
  const fly=effects.findIndex(n=>onSide(n,1)&&attr(n,'presetClass')==='entr'&&attr(n,'presetID')==='2'&&(attr(n,'presetSubtype')==='1'||(!attr(n,'presetSubtype')&&all(n,'strVal').some(v=>/^0-#ppt_h/.test(val(v))))));
  check(6,'애니메이션 효과와 순서',10,[[spin>=0,'왼쪽 그룹 회전'],[fly>=0,'오른쪽 그룹 위에서 날아오기'],[spin>=0&&fly>spin,'회전 후 날아오기 순서']]);
  const result=finish();
  result.comparison=comparison;
  result.dimensions=[f.w,f.h];
  result.drawComparison=drawComparison;
  result.sizeDiff=Math.abs(275.17-f.w)>2||Math.abs(190.5-f.h)>2;
  result.unrelated=titleCount===0&&!has(a.text,T.s1.art)&&!has(b.text,T.s2.items[3])&&!has(c.text,T.s3.enHead);
  if(result.unrelated)result.detected=Object.keys(bank).find(k=>has(a.text,bank[k].s1.art)||has(b.text,bank[k].s2.items[3]));
  return result;
}
