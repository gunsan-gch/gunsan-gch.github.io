import {all,one,child,attr,relId,txt,norm,has,match,ratio,message,rubric,enabled,val,chartValues} from './cbt-core.js?v=2';

const kinds=['sp','pic','cxnSp','graphicFrame'];
const num=(n,k)=>Number(attr(n,k));
const unit=36000; // DrawingML units per millimetre
function objects(tree,transform={x:0,y:0,sx:1,sy:1},level=0){
  const result=[];
  if(!tree || level>16)return result;
  for(const el of tree.children){
    const kind=el.localName,group=kind==='grpSp';
    if(!group&&!kinds.includes(kind))continue;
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
  if(ids.length>40||!ids.length||!w||!h)message('슬라이드가 1~40장인 실습 파일을 선택해 주세요.');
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
    const palette=one(await z.xml(theme||'ppt/theme/theme1.xml'),'clrScheme');
    const colors={};
    for(const c of palette?.children||[])colors[c.localName]=attr(c.firstElementChild,'lastClr')||val(c.firstElementChild);
    const mapping=one(doc,'overrideClrMapping')||one(templates[0],'overrideClrMapping')||one(templates[1],'clrMap');
    for(const a of Array.from(mapping?.attributes||[]))colors[a.name]=colors[a.value];
    for(const o of obj){
      const prop=child(o.el,'spPr');
      o.color=fill(prop,colors)||(!child(prop,'noFill')&&!child(prop,'gradFill')&&!child(prop,'blipFill')?color(one(o.el,'fillRef'),colors):'');
    }
    slides.push({doc,p,parts,obj,text:txt(doc),templates,colors});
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
const crop=n=>['l','t','r','b'].map(k=>num(one(n,'srcRect'),k));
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
    list.push({kind:tag('loTypeId'),style:tag('qsTypeId'),words});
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
  return {shapes,axes,label,crop:crop(f.slides[1].doc),smart:await diagrams(f.slides[5],z)};
}
function compare(base,s,i){
  const list=visible(s),used=new Set(),row={n:i+1,lines:[],colors:0,positions:0,extra:0};
  let shape=0,places=0,total=0;
  for(const a of base.slice().sort((a,b)=>b.text.length-a.text.length)){
    const label=(a.text||({pic:'그림',graphicFrame:'표·차트·SmartArt',cxnSp:'연결선'})[a.kind]||'도형 '+(base.indexOf(a)+1));
    const distances=b=>coords.map((k,j)=>b[k]-a.box[j]);
    const rank=b=>(a.text===norm(b.text).slice(0,35)?0:500)+(a.preset===b.preset?0:80)+
      (a.box&&b.located?Math.min(200,Math.hypot(...distances(b))):0);
    const candidates=list.filter(b=>!used.has(b)&&b.kind===a.kind&&!!a.text===!!b.text).sort((x,y)=>rank(x)-rank(y));
    const b=candidates[0];
    if(a.box)total++;
    if(!b){row.lines.push(label+' · 대응하는 개체 없음');continue}
    used.add(b);
    const changes=[];
    if(a.preset===b.preset)shape++;
    else changes.push('도형 종류가 달라요');
    if(a.box&&b.located){
      row.positions++;
      const dif=distances(b).map((d,j)=>Math.abs(d)>2.0005?['가로 위치','세로 위치','너비','높이'][j]+' '+(d>0?'+':'')+d.toFixed(1)+'mm':'').filter(Boolean);
      places+=1-dif.length/4;
      if(dif.length)changes.push(dif.join(', '));
    }else if(a.box)changes.push('회전 또는 상속된 위치를 확인하세요');
    if(a.color){
      row.colors++;
      if(a.color!==b.color)changes.push('채우기 '+(b.color||'단색 미확인')+' (예시 '+a.color+')');
    }
    if(changes.length)row.lines.push(label+' · '+changes.join(' / '));
  }
  row.extra=list.length-used.size;
  row.geometry=(shape/Math.max(1,base.length)+places/Math.max(1,total))/2;
  return row;
}

// The same Windows font can be saved under its Korean or English family
// name. Keep fixed-width variants (GulimChe, DotumChe) distinct.
const aliases=new Map([['gulim','굴림'],['dotum','돋움'],['gungsuh','궁서']]);
const face=(n,font)=>['ea','latin'].some(t=>{
  const family=attr(one(n,t),'typeface').trim().toLowerCase();
  return (aliases.get(family)??family)===font;
});
const font=(n,name,size)=>face(n,name)&&(!size||+(attr(n,'sz')||1800)===size);
const transparent=n=>all(n,'clrTo').some(t=>all(t,'alpha').some(a=>val(a)==='0'));
const rounded=n=>Math.round(n*100)+'%';
const noLine=n=>!!child(one(n,'ln'),'noFill')||attr(one(n,'lnRef'),'idx')==='0';
export async function grade(z,T,bank={}){
  const f=await read(z),ref=T.model;
  const {add,check,finish}=rubric(['전체 구성','1. 표지 디자인','2. 목차','3. 텍스트와 동영상','4. 표','5. 차트','6. 도형']);
  const slides=ref.shapes.map((_,i)=>f.slides[i]||{obj:[],text:'',templates:[],parts:new Map()});
  const [a,b,c,d,e,g]=slides;
  const comparison=ref.shapes.map((base,i)=>compare(base,slides[i],i));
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
  const masters=slides.slice(1).map(s=>{
    const objs=s.templates.flatMap(l=>objects(one(l,'spTree')));
    const logo=objs.find(o=>o.kind==='pic'&&o.y>f.h*.7);
    const title=objs.find(o=>placeholder(o)==='title'&&one(o.el,'defRPr'))?.el;
    const style=one(title,'defRPr')||one(one(s.templates.at(-1),'titleStyle'),'defRPr');
    const onSlide=s.obj.find(o=>placeholder(o)==='title')?.el;
    const correct=!!onSlide&&font(style,'돋움',4000)&&fill(style,s.colors)==='#FFFFFF'&&
      attr(style?.parentNode,'algn')==='ctr'&&all(onSlide,'rPr').every(n=>(!attr(n,'sz')||num(n,'sz')===4000)&&
      (!one(n,'solidFill')||fill(n,s.colors)==='#FFFFFF')&&(!one(n,'ea')||face(n,'돋움')));
    return {logo:!!logo,clear:transparent(logo?.el),correct,
      band:objs.some(o=>o.kind==='sp'&&o.located&&o.y<f.h*.2&&o.w>f.w*.5&&noLine(o.el))};
  });
  add(0,'마스터 하단 로고와 배경 투명',10,ratio(masters,m=>m.logo)/2+ratio(masters,m=>m.clear)/2,'2~6번 레이아웃 또는 마스터 하단의 로고 배경을 투명하게 바꾸세요.');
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
  const cover=a.obj.find(o=>o.kind==='sp'&&one(o.el,'blipFill'))?.el;
  const art=a.obj.find(o=>has(o.text,T.s1.art))?.el;
  // The background picture can be earlier in the shape tree than the logo.
  const topRight=o=>o.located&&o.w>0&&o.h>0&&o.x+o.w/2>f.w*.7&&o.x+o.w/2<f.w&&
    o.y+o.h/2>0&&o.y+o.h/2<f.h*.3;
  const logos=a.obj.filter(o=>o.kind==='pic'&&topRight(o)&&!enabled(one(o.el,'cNvPr'),'hidden'));
  check(1,'표지 그림 채우기와 효과',10,[[cover,'도형에 그림 채우기'],[num(one(cover,'alphaModFix'),'amt')===50000,'투명도 50%'],[num(one(cover,'softEdge'),'rad')===63500,'부드러운 가장자리 5pt']]);
  check(1,'워드아트와 반사',10,[[attr(one(art,'prstTxWarp'),'prst')==='textChevron','갈매기형 수장 위로'],[all(art,'rPr').some(n=>face(n,'굴림')&&enabled(n,'b')),'굴림 굵게'],[one(art,'reflection'),'근접 반사']]);
  check(1,'오른쪽 위 로고',6,[[logos.length>0,'오른쪽 위에 그림 삽입'],[logos.some(o=>transparent(o.el)),'회색 배경 투명']]);
  layout(1,6);

  words(2,'목차 문구 4개',16,T.s2.items);
  const menu=T.s2.items.map(t=>b.obj.find(o=>match(o.text,t)));
  const clicked=all(b.doc,'hlinkClick');
  add(2,'마지막 목차 문구의 이동 링크',10,!!g.p&&clicked.length===1&&menu[3]?.el.contains(clicked[0])&&b.parts.get(relId(clicked[0]))===g.p,'마지막 목차 글자에만 6번 슬라이드 링크를 설정하세요.');
  const image=b.obj.find(o=>o.kind==='pic');
  add(2,'그림 자르기',8,!!image&&crop(image.el).every((v,i)=>Math.abs(v-ref.crop[i])<6000),T.s2.picName+'에서 '+T.s2.picPart+' 부분만 남기세요.');
  const stripes=visible(b).filter(o=>o.preset==='octagon'||/^[1-4]$/.test(o.text));
  check(2,'목차 도형·순서·서식',14,[
    [menu.every((o,i)=>o&&(!i||o.y>menu[i-1]?.y)),'목차를 위에서 아래로 배치'],
    [menu.every(o=>font(one(o?.el,'rPr'),'돋움',2400)),'돋움 24pt'],
    [stripes.length===8&&stripes.every(o=>noLine(o.el)),'팔각형 막대와 번호 도형 4쌍, 선 없음']]);
  layout(2,12);

  words(3,'영문 제목과 본문',12,[T.s3.enHead,...T.s3.enBody]);
  words(3,'한글 제목과 본문',12,[T.s3.koHead,...T.s3.koBody]);
  const paras=visible(c).flatMap(o=>all(o.el,'p')).filter(p=>norm(txt(p)));
  const head=p=>[T.s3.enHead,T.s3.koHead].some(t=>match(txt(p),t));
  add(3,'글머리 기호',6,ratio(paras,p=>attr(one(p,'buChar'),'char')===(head(p)?'Ø':'ü')),'제목 Ø · 본문 ü');
  add(3,'굴림 글꼴과 줄 간격',10,ratio(paras,p=>{
    const r=one(p,'rPr');
    return font(r,'굴림',head(p)?2400:2000)&&(!head(p)||enabled(r,'b'))&&val(one(p,'spcPct'))==='150000';
  }),'제목 24pt 굵게 · 본문 20pt · 모두 1.5줄');
  const movie=[...c.parts.values()].some(v=>/\.(wmv|mov|mp4|avi|m4v)$/i.test(v)&&z.has(v));
  const times=all(c.doc,'cTn');
  check(3,'동영상과 재생 설정',14,[[movie&&one(c.doc,'videoFile'),'동영상 포함'],
    [movie&&times.some(n=>attr(n,'presetClass')==='mediacall'&&['afterEffect','withEffect'].includes(attr(n,'nodeType'))&&/^play/i.test(attr(one(n,'cmd'),'cmd'))),'자동 실행'],
    [movie&&times.some(n=>attr(n,'repeatCount')==='indefinite'),'반복 재생']]);
  layout(3,6);

  const table=one(d.doc,'tbl'),rows=all(table,'tr'),pr=one(table,'tblPr');
  check(4,'표 크기와 스타일',15,[[rows.length===3&&rows.every(row=>all(row,'tc').length===2),'3행 2열 표'],
    [one(pr,'tableStyleId')?.textContent.toUpperCase()==='{08FB837D-C827-4EFA-A057-4D05807E0F7C}'&&!enabled(pr,'bandRow')&&!enabled(pr,'bandCol'),'테마 스타일 1 강조 6 · 줄무늬 해제']]);
  const cells=T.s4.rows.flatMap((r,i)=>r.slice(2).map((t,j)=>({t,node:all(rows[i],'tc')[j],pos:(i+1)+'행 '+(j+1)+'열'})));
  const bad=cells.filter(k=>!match(txt(k.node),k.t));
  add(4,'표의 셀별 내용',20,1-bad.length/cells.length,bad.map(k=>k.pos+' · '+k.t).join(' / '));
  words(4,'상단과 왼쪽 도형 문구',15,T.s4.heads.concat(T.s4.rows.map(r=>r[0]).filter(Boolean)));
  add(4,'왼쪽 도형 그라데이션',10,ratio(T.s4.rows.filter(r=>r[0]),r=>d.obj.some(o=>match(o.text,r[0])&&num(one(one(o.el,'gradFill'),'lin'),'ang')===5400000)),'왼쪽 도형은 선형 아래쪽 그라데이션을 사용하세요.');
  add(4,'표 글자 서식',10,ratio(cells,k=>font(one(k.node,'rPr'),'굴림',1800)&&attr(one(k.node,'pPr'),'algn')==='ctr'),'굴림 18pt · 가운데 정렬');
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
    [all(title,'defRPr').concat(all(title,'rPr')).some(n=>font(n,'궁서',2400)&&enabled(n,'b')),'궁서 24pt 굵게'],
    [fill(child(title,'spPr'),e.colors)==='#FFFFFF'&&one(title,'outerShdw')&&one(title,'ln'),'흰색, 외곽선, 그림자']]);
  check(5,'차트와 그림 영역 채우기',10,[[fill(child(ch?.documentElement,'spPr'),e.colors)==='#FFFF00','차트 영역 노랑'],[fill(child(plot,'spPr'),e.colors)==='#FFFFFF','그림 영역 흰색']]);
  check(5,'표식과 값 레이블',10,[[val(one(line,'symbol'))==='diamond','마름모 표식'],
    [all(ch,'dLbl').length===1&&all(ref.label==='line'?line:bar,'dLbl').some(n=>val(one(n,'idx'))==='4'&&enabled(one(n,'showVal'),'val')),T.s5.labelWho+' '+T.s5.labelVal]]);
  add(5,'범례 표지가 있는 데이터 표',10,!!one(ch,'dTable')&&val(one(ch,'showKeys'))!=='0','데이터 표에 범례 표지를 표시하세요.');
  const note=visible(e).find(o=>match(o.text,T.s5.callout));
  check(5,'차트 위 도형',10,[[note,T.s5.callout],[note&&font(one(note.el,'rPr'),'굴림',1800),'굴림 18pt'],[note&&note.color===ref.shapes[4].find(o=>o.text)?.color,'파랑 강조 1']]);
  layout(5,10);

  const smart=await diagrams(g,z);
  const matches=ref.smart.map(m=>({m,diagram:smart.find(v=>v.kind===m.kind)}));
  add(6,'SmartArt 종류와 디자인',12,ratio(matches,o=>o.diagram)/2+ratio(matches,o=>o.diagram?.style===o.m.style)/2,T.s6.smart.map(s=>s[0]+' · '+s[1]).join(' / '));
  const smartWords=matches.flatMap(({m,diagram})=>m.words.map(w=>[w,diagram?.words.includes(w)]));
  add(6,'SmartArt 문구',12,ratio(smartWords,p=>p[1]),smartWords.filter(p=>!p[1]).map(p=>p[0]).join(' / '));
  for(const [key,label] of [['left','왼쪽'],['right','오른쪽']]){
    const items=T.s6[key].flatMap(a=>a[1]);
    const wrong=items.filter(t=>!g.obj.some(o=>has(o.text,t)&&(o.x+o.w/2>=f.w/2)===(key==='right')));
    add(6,label+' 영역의 문구',12,1-wrong.length/items.length,wrong.length?'문구와 배치 확인 · '+wrong.join(', '):'');
  }
  const objectsWithText=visible(g).filter(o=>o.kind==='sp'&&o.text);
  add(6,'도형 글꼴',8,ratio(objectsWithText,o=>font(one(o.el,'rPr'),'돋움',1800)),'돋움 18pt');
  add(6,'곡선 화살표 연결선',6,all(g.doc,'cxnSp').some(n=>/^curvedConnector/.test(attr(one(n,'prstGeom'),'prst'))&&['headEnd','tailEnd'].some(k=>!['','none'].includes(attr(one(n,k),'type')))),T.s6.link);
  layout(6,20);
  const groups=all(g.doc,'grpSp').filter(n=>n.parentNode.localName==='spTree');
  const sides=[false,true].map(right=>groups.find(n=>{
    const xf=one(n,'xfrm'),x=num(one(xf,'off'),'x'),w=num(one(xf,'ext'),'cx');
    return w>0&&((x+w/2)/unit>=f.w/2)===right&&objects(n).length>=2;
  }));
  add(6,'두 영역 그룹화',8,ratio(sides,Boolean),'왼쪽과 오른쪽 도형을 각각 그룹으로 묶으세요.');
  const effects=all(g.doc,'cTn').filter(n=>['entr','emph','path'].includes(attr(n,'presetClass'))&&attr(n,'presetID'));
  const onSide=(n,i)=>sides[i]&&attr(one(n,'spTgt'),'spid')===attr(one(sides[i],'cNvPr'),'id');
  const spin=effects.findIndex(n=>onSide(n,0)&&(one(n,'animRot')||attr(n,'presetID')==='8'&&attr(n,'presetClass')==='emph'));
  const fly=effects.findIndex(n=>onSide(n,1)&&attr(n,'presetClass')==='entr'&&attr(n,'presetID')==='2'&&(attr(n,'presetSubtype')==='1'||all(n,'strVal').some(v=>/^0-#ppt_h/.test(val(v)))));
  check(6,'애니메이션 효과와 순서',10,[[spin>=0,'왼쪽 그룹 회전'],[fly>=0,'오른쪽 그룹 위에서 날아오기'],[spin>=0&&fly>spin,'회전 후 날아오기 순서']]);
  const result=finish();
  result.comparison=comparison;
  result.sizeDiff=Math.abs(275.17-f.w)>2||Math.abs(190.5-f.h)>2;
  result.unrelated=titleCount===0&&!has(a.text,T.s1.art)&&!has(b.text,T.s2.items[3])&&!has(c.text,T.s3.enHead);
  if(result.unrelated)result.detected=Object.keys(bank).find(k=>has(a.text,bank[k].s1.art)||has(b.text,bank[k].s2.items[3]));
  return result;
}
