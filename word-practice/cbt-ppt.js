import {all,one,child,attr,relId,txt,norm,has,match,ratio,message,rubric} from './cbt-core.js';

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
      const sx=w/num(ext,'cx')||transform.sx,sy=h/num(ext,'cy')||transform.sy;
      const skew=transform.skew||num(xf,'rot')||['flipH','flipV'].some(k=>/^(1|true)$/.test(attr(xf,k)));
      result.push(...objects(el,{x:x-num(off,'x')*sx,y:y-num(off,'y')*sy,sx,sy,skew},level+1));
    }else{
      const color=child(prop,'solidFill'),rgb=child(color,'srgbClr'),scheme=child(color,'schemeClr');
      const direct=rgb&&!rgb.children.length&&/^[a-f0-9]{6}$/i.test(attr(rgb,'val'))?'#'+attr(rgb,'val').toUpperCase():'';
      result.push({el,kind,text:txt(el),preset:attr(child(prop,'prstGeom'),'prst'),x:x/unit,y:y/unit,w:w/unit,h:h/unit,
        label:attr(one(el,'cNvPr'),'name'),color:direct,theme:attr(scheme,'val'),located:!!pos&&!!size&&!transform.skew});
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
    slides.push({doc,p,parts,obj,text:txt(doc)});
  }
  return {w,h,count:ids.length,slides};
}
function compare(base,student){
  const details=[];
  for(const [i,s] of base.slides.entries()){
    const list=student.slides[i]?.obj||[],used=new Set();
    const row={n:i+1,lines:[],colors:0,positions:0,missing:0,total:s.obj.length,extra:0};
    const ordered=s.obj.slice().sort((a,b)=>Number(!!b.text)-Number(!!a.text));
    for(const a of ordered){
      const candidates=list.filter(b=>!used.has(b)&&a.kind===b.kind&&
        (a.text?match(a.text,b.text):!b.text&&a.preset===b.preset));
      const distance=b=>Math.hypot(a.x-b.x,a.y-b.y,a.w-b.w,a.h-b.h);
      candidates.sort((b,c)=>distance(b)-distance(c));
      const b=candidates[0],label=(a.text||a.label||'개체').slice(0,38);
      if(!b){row.missing++;row.lines.push(label+' · 같은 개체를 찾지 못했어요.');continue}
      used.add(b);
      const msg=[];
      if(a.located&&b.located){
        row.positions++;
        const diff=['x','y','w','h'].map((k,j)=>{
          const v=b[k]-a[k];
          return Math.abs(v)>2?['가로 위치','세로 위치','너비','높이'][j]+' '+(v>0?'+':'')+v.toFixed(1)+'mm':'';
        }).filter(Boolean);
        if(diff.length)msg.push(diff.join(', '));
      }
      if(a.color&&b.color){
        row.colors++;
        if(a.color!==b.color)msg.push('채우기 '+b.color+' (예시 '+a.color+')');
      }
      if(a.preset&&b.preset&&a.preset!==b.preset)msg.push('다른 종류의 도형');
      if(msg.length)row.lines.push(label+' · '+msg.join(' / '));
    }
    row.extra=list.length-used.size;
    details.push(row);
  }
  return details;
}
const values=node=>all(node,'pt').sort((a,b)=>num(a,'idx')-num(b,'idx')).map(pt=>one(pt,'v')?.textContent);
function chartFill(parent,target){
  const solid=child(child(parent,'spPr'),'solidFill'),rgb=child(solid,'srgbClr');
  if(!rgb||rgb.children.length)return null;
  return attr(rgb,'val').toUpperCase()===target;
}
export async function grade(z,T,model){
  const f=await read(z);
  const {add,review,finish}=rubric(['전체 구성','1. 표지 디자인','2. 목차','3. 텍스트와 동영상','4. 표','5. 차트','6. 도형']);
  const [a,b,c,d,e,g]=Array.from({length:6},(_,i)=>f.slides[i]||{obj:[],text:'',parts:new Map()});
  const gradeText=(i,s,label,max,items)=>{
    const miss=items.filter(x=>!has(s.text,x));
    add(i,label,max,ratio(items,x=>has(s.text,x)),miss.length?'찾지 못한 문구 · '+miss.join(' / '):'');
  };
  const titleCount=[c,d,e,g].filter((s,j)=>has(s.text,T['s'+(j+3)].title)).length;
  add(0,'슬라이드 수',10,f.count===6,'현재 '+f.count+'장 / 기준 6장');
  add(0,'가로형 A4 크기',5,[[275.2,190.5],[297,210]].some(([w,h])=>Math.abs(w-f.w)<2&&Math.abs(h-f.h)<2),
    '현재 '+f.w.toFixed(1)+' × '+f.h.toFixed(1)+'mm · 디자인에서 A4 용지를 선택해요.');
  add(0,'3~6번 제목과 순서',15,titleCount/4,titleCount+'개 일치 · 각 슬라이드 번호와 제목을 확인하세요.');
  const templates=new Set();
  for(const s of f.slides.slice(1)){
    const layout=[...s.parts.values()].find(x=>x.startsWith('ppt/slideLayouts/'));
    if(layout){
      templates.add(layout);
      const map=await z.rels(layout);
      for(const target of map.values())if(target.startsWith('ppt/slideMasters/'))templates.add(target);
    }
  }
  const layouts=await Promise.all([...templates].map(z.xml));
  const footerLogo=layouts.some(l=>objects(one(l,'spTree')).some(o=>o.kind==='pic'&&o.located&&o.y>f.h*.72));
  add(0,'레이아웃·마스터 하단 그림',10,footerLogo?true:null,'2~6번에 적용한 마스터 아래쪽 로고를 확인하세요.');
  review(0,'제목 도형과 슬라이드 번호',20,'돋움 40pt 흰색, 가운데 정렬, 첫 장 번호 생략, 2~6번 하단 번호를 확인하세요.');
  gradeText(1,a,'표지 제목',10,[T.s1.art]);
  add(1,'도형에 그림 채우기',5,a.obj.some(o=>o.kind==='sp'&&one(o.el,'blipFill')),'그림을 도형의 채우기로 넣으세요.');
  const logos=a.obj.filter(o=>o.kind==='pic'&&o.located);
  add(1,'오른쪽 위 로고 위치',5,logos.some(o=>o.x+o.w/2>f.w*.7&&o.y+o.h/2<f.h*.3)?true:null,'로고 중심이 오른쪽 위 영역에 있는지 확인하세요.');
  add(1,'제목 변형 효과',5,all(a.doc,'prstTxWarp').some(x=>attr(x,'prst')!=='textNoShape')?true:null,'워드아트 변환에서 갈매기형 수장 위로를 적용하세요.');
  review(1,'그림과 워드아트 효과',15,T.s1.shape+' · 그림 투명도 50%, 가장자리 5pt, 굴림 굵게와 반사, 로고 배경 투명을 확인하세요.');
  gradeText(2,b,'목차 문구 4개',20,T.s2.items);
  const menu=T.s2.items.map(t=>b.obj.find(o=>o.located&&has(o.text,t)));
  const aligned=menu.every((o,i)=>o&&o.x+o.w/2>f.w*.33&&(!i||o.y>menu[i-1].y));
  add(2,'목차의 순서와 위치',10,aligned?true:null,'그림 오른쪽에 목차 네 줄을 위에서 아래로 배치하세요.');
  const link=all(b.doc,'hlinkClick').some(x=>g.p&&b.parts.get(relId(x))===g.p);
  add(2,'6번 슬라이드로 이동하는 링크',10,link,'마지막 목차 글자에 6번 슬라이드 링크를 걸어 보세요.');
  add(2,'그림 자르기 설정',10,all(b.doc,'srcRect').some(x=>['t','l','r','b'].some(k=>num(x,k)!==0))?true:null,T.s2.picName+'에서 '+T.s2.picPart+' 부분만 남겨요.');
  review(2,'목차 도형과 글자 서식',10,T.s2.numShape+' · 팔각형 막대, 선 없음, 돋움 24pt, 마지막 글자에만 링크가 있는지 확인하세요.');
  gradeText(3,c,'영문 제목과 본문',15,[T.s3.enHead,...T.s3.enBody]);
  gradeText(3,c,'한글 제목과 본문',15,[T.s3.koHead,...T.s3.koBody]);
  add(3,'글머리 기호',5,all(c.doc,'buChar').length>=2?true:null,'제목과 본문에 서로 다른 글머리 기호를 넣으세요.');
  add(3,'동영상 삽입',10,!!one(c.doc,'videoFile')||[...c.parts.values()].some(v=>/\.(wmv|mov|mp4|avi|m4v)$/i.test(v)),'삽입 메뉴에서 동영상을 넣어 주세요.');
  review(3,'글자 모양과 재생 설정',15,'제목 굴림 24pt 굵게, 본문 20pt, 줄 간격 1.5줄, 동영상 자동·반복 재생을 확인하세요.');
  const table=one(d.doc,'tbl'),rows=all(table,'tr');
  add(4,'표 크기',10,rows.length===3&&rows.every(row=>all(row,'tc').length===2),'3행 2열 표를 삽입해요.');
  const cells=T.s4.rows.flatMap((r,i)=>r.slice(2).map((t,j)=>({t,v:txt(all(rows[i],'tc')[j]),pos:(i+1)+'행 '+(j+1)+'열'})));
  add(4,'표의 셀별 내용',20,ratio(cells,k=>match(k.v,k.t)),cells.filter(k=>!match(k.v,k.t)).map(k=>k.pos+' · '+k.t).join(' / '));
  gradeText(4,d,'상단 도형 문구',10,T.s4.heads);
  gradeText(4,d,'왼쪽 도형 문구',10,T.s4.rows.map(r=>r[0]).filter(Boolean));
  add(4,'도형 그라데이션',10,one(d.doc,'gradFill')?true:null,'왼쪽 도형을 선형 아래쪽 그라데이션으로 설정해요.');
  review(4,'표 스타일과 도형 모양',20,'테마 스타일 1 강조 6, 줄무늬 해제, 굴림 18pt, 가운데 정렬과 '+T.s4.topFront+' 모양을 확인하세요.');
  const ch=await z.xml(e.parts.get(relId(one(e.doc,'chart'))));
  const plot=one(ch,'plotArea'),bar=one(ch,'barChart'),line=one(ch,'lineChart');
  add(5,'세로 막대·꺾은선 혼합 차트와 보조축',15,(Number(!!bar&&attr(one(bar,'barDir'),'val')==='col')+Number(!!line)+Number(all(ch,'valAx').length>=2))/3,'묶은 세로 막대와 보조축 꺾은선을 사용해요.');
  const data=[[bar,T.s5.bar],[line,T.s5.line]].flatMap(([node,expected])=>{
    const ser=one(node,'ser'),cat=values(one(ser,'cat')),v=values(one(ser,'val'));
    return T.s5.cats.map((c,i)=>match(cat[i],c)&&Math.abs(Number(v[i])-expected[i+1])<.0001);
  });
  add(5,'차트 항목과 계열 값',20,ch&&!all(ch,'pt').length?null:ratio(data,Boolean),'차트에 저장된 데이터 기준 · '+T.s5.bar[0]+'와 '+T.s5.line[0]+'의 순서와 값을 확인하세요.');
  add(5,'차트 제목',10,has(txt(one(ch,'title')),T.s5.chartTitle)?true:ch?null:false,T.s5.chartTitle);
  add(5,'데이터 표',10,!!one(ch,'dTable'),'차트 아래에 범례 표지를 포함한 데이터 표를 표시하세요.');
  add(5,'차트 영역 노랑',5,ch?chartFill(one(ch,'chart'),'FFFF00'):false,'차트 영역의 채우기를 노랑으로 지정하세요. 테마 색은 직접 확인해 주세요.');
  add(5,'그림 영역 흰색',5,ch?chartFill(plot,'FFFFFF'):false,'그림 영역의 채우기를 흰색으로 지정하세요.');
  gradeText(5,e,'차트 위 도형 문구',10,[T.s5.callout]);
  review(5,'축, 표식, 레이블과 글꼴',25,'기본축과 보조축 범위, 마름모 표식, '+T.s5.labelWho+' 값 '+T.s5.labelVal+', 제목 궁서 24pt를 확인하세요.');
  const sm=all(g.doc,'relIds').filter(x=>[...x.attributes].some(a=>a.localName==='dm'&&z.has(g.parts.get(a.value))));
  add(6,'SmartArt 2개',15,Math.min(1,sm.length/2),'현재 '+sm.length+'개 · '+T.s6.smart.map(s=>s[0]).join(' / '));
  for(const [key,label,pts] of [['left','왼쪽',15],['right','오른쪽',20]]){
    const words=T.s6[key].flatMap(a=>a[1]);
    const boxes=words.map(t=>g.obj.find(o=>has(o.text,t)));
    const miss=words.filter((w,i)=>!boxes[i]);
    const wrong=words.filter((w,i)=>boxes[i]?.located&&((boxes[i].x+boxes[i].w/2>=f.w/2)!==(key==='right')));
    add(6,label+' 도형 문구',pts-5,ratio(boxes,Boolean),miss.length?'확인할 문구 · '+miss.join(', '):'');
    add(6,label+' 영역 배치',5,boxes.every(o=>o?.located)?1-wrong.length/words.length:null,wrong.length?'반대편에서 찾은 문구 · '+wrong.join(', '):'문구를 담은 개체의 중심을 기준으로 비교해요.');
  }
  add(6,'연결선 삽입',10,one(g.doc,'cxnSp')?true:null,T.s6.link);
  add(6,'두 영역 그룹화',10,Math.min(1,all(g.doc,'grpSp').length/2),'왼쪽과 오른쪽 영역의 개체를 각각 그룹으로 묶어 주세요.');
  add(6,'애니메이션 설정',10,all(g.doc,'cTn').filter(n=>attr(n,'presetID')).length>=2?true:null,'애니메이션 창에서 효과 두 가지를 확인해요.');
  review(6,'도형 모양과 효과 순서',20,'SmartArt 스타일, 도형별 모양과 글꼴, 왼쪽 회전 후 오른쪽 위에서 날아오기를 확인하세요.');
  const result=finish();
  if(model){
    const base=await read(model);
    if(!has(base.slides[0].text,T.s1.art)&&!has(base.slides[1]?.text,T.s2.items[3]))message('모범답안 유형이 다르거나 표지와 목차가 없어요. 같은 유형을 고르거나 비교 파일을 지워 주세요.');
    result.comparison=compare(base,f);
    result.sizeDiff=Math.abs(base.w-f.w)>2||Math.abs(base.h-f.h)>2;
  }
  result.unrelated=titleCount===0&&!has(a.text,T.s1.art)&&!has(b.text,T.s2.items[3])&&!has(c.text,T.s3.enHead);
  return result;
}
