import {embeddedChart} from './cbt-hwp.js?v=2';
export {isHwp,parseHwp} from './cbt-hwp.js?v=2';
import {val,enabled,seriesScore,one,all,attr,txt,norm,match,has,message,rubric,ratio} from './cbt-core.js?v=2';

const digits=x=>norm(x).replace(/(?<=\d),(?=\d)/g,'');
const size=(o,w,h)=>{
  const s=one(o,'sz');
  return Math.abs(+attr(s,'width')*25.4/7200-w)<1.5 && Math.abs(+attr(s,'height')*25.4/7200-h)<1.5;
};
export async function grade(z,T,bank={}){
  const files=z.names.filter(n=>/^Contents\/section\d+\.xml$/i.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  if(!files.length||files.length>40)message('한글에서 한글 표준 문서(.hwpx)로 저장한 답안을 선택하세요.');
  const secs=await Promise.all(files.map(z.xml)),head=await z.xml('Contents/header.xml');
  const items=n=>secs.flatMap(s=>all(s,n));
  const text=secs.map(txt).join('')+items('mainText').map(n=>n.textContent).join('');
  const references=new Map();
  function byId(type,id){
    if(!references.has(type))references.set(type,new Map(all(head,type).map(n=>[attr(n,'id'),n])));
    return references.get(type).get(id);
  }
  const color=n=>attr(one(n,'winBrush'),'faceColor').toUpperCase();
  const font=(ch,lang='hangul')=>{
    const family=all(head,'fontface').find(n=>attr(n,'lang').toLowerCase()===lang);
    return attr(all(family,'font').find(n=>attr(n,'id')===attr(one(ch,'fontRef'),lang)),'face');
  };
  const char=run=>byId('charPr',attr(run,'charPrIDRef'));
  const para=p=>byId('paraPr',attr(p,'paraPrIDRef'));
  const align=(p,value)=>attr(one(para(p),'align'),'horizontal')===value;
  const grouped=items('container').some(n=>z.legacy||one(n,'rect')||one(n,'ellipse'));
  const {add,check,finish}=rubric(['1. 스타일','2. 표와 차트','3. 수식','4. 그리기','5. 문서 작성']);
  const q=T.q2,r=T.q4,d=T.doc;
  const words=(i,label,pts,targets,source=text)=>{
    const missing=targets.filter(w=>!has(source,w));
    add(i,label,pts,ratio(targets,w=>has(source,w)),missing.length?'확인할 문구 · '+missing.map(w=>w.slice(0,40)+(w.length>40?'…':'')).join(' / '):'');
  };
  const style=all(head,'style').find(e=>match(attr(e,'name'),T.q1.name));
  add(0,'지정한 스타일 이름',10,!!style,'스타일 이름 · '+T.q1.name);
  words(0,'영문과 한글 문단',10,[T.q1.en,T.q1.ko]);
  const styled=style?items('p').filter(p=>attr(p,'styleIDRef')===attr(style,'id')).map(txt).join(''):'';
  add(0,'두 문단에 스타일 적용',10,ratio([T.q1.en,T.q1.ko],s=>has(styled,s)),'두 문단을 선택해 '+T.q1.name+' 스타일을 적용하세요.');
  const styleChar=char(style),margin=all(para(style),'margin');
  check(0,'문단과 글자 모양',20,[
    [font(styleChar)==='굴림'&&font(styleChar,'latin')==='궁서','한글 굴림 · 영문 궁서'],
    [attr(styleChar,'height')==='1000','10pt'],
    [['hangul','latin'].every(k=>attr(one(styleChar,'ratio'),k)==='95'&&attr(one(styleChar,'spacing'),k)==='5'),'장평 95%, 자간 5%'],
    [margin.some(m=>{const unit=m.parentNode.localName==='default'?2:1;return +attr(one(m,'left'),'value')===1500*unit&&+attr(one(m,'next'),'value')===1000*unit}),'왼쪽 15pt, 문단 아래 10pt']]);
  const tables=items('tbl'),table=tables.find(e=>has(txt(e),q.head[1])&&has(txt(e),q.head[2]))||tables.find(e=>attr(e,'rowCnt')==='5'&&attr(e,'colCnt')==='6');
  const cells=new Map();
  for(const tc of all(table,'tc')){
    const a=one(tc,'cellAddr');
    cells.set(attr(a,'rowAddr')+','+attr(a,'colAddr'),digits(txt(tc)));
  }
  const expected=[q.head,...q.rows].flatMap((row,i)=>row.map((v,j)=>[i,j,v]));
  const bad=expected.filter(([i,j,v])=>cells.get(i+','+j)!==digits(v));
  add(1,'표 제목 행과 원본 데이터',20,1-bad.length/expected.length,bad.length?'확인할 칸 · '+bad.slice(0,6).map(([i,j,v])=>(i+1)+'행 '+(j+1)+'열 ('+v+')').join(', '):'');
  const sums=q.rows.slice(0,3).map(row=>row.slice(1).reduce((a,b)=>a+b,0).toFixed(q.dp));
  const cell=(i,j)=>all(table,'tc').find(n=>+attr(one(n,'cellAddr'),'rowAddr')===i&&+attr(one(n,'cellAddr'),'colAddr')===j);
  const border=(i,j)=>byId('borderFill',attr(cell(i,j),'borderFillIDRef'));
  const sumOK=ratio(sums,(v,i)=>!!cells.get((i+1)+',5')&&+cells.get((i+1)+',5')===+v);
  const sumFn=ratio(sums,(_,i)=>all(cell(i+1,5),'fieldBegin').some(f=>attr(f,'type')==='FORMULA'));
  add(1,'합계 3칸과 계산 기능',10,(sumOK+sumFn)/2,'블록 합계 기능으로 '+sums.join(' / ')+'을 구하세요.');
  add(1,'표 캡션 문구',10,all(table,'caption').some(c=>has(txt(c),q.title)&&has(txt(c),q.unit)),q.title+' '+q.unit);
  const area=Array.from({length:30},(_,i)=>[Math.floor(i/6),i%6]);
  const double=(i,j,side)=>attr(one(border(i,j),side+'Border'),'type').includes('DOUBLE');
  check(1,'셀 배경과 이중선·대각선',15,[
    [table&&area.every(([i,j])=>(color(border(i,j))==='#FFFF00')===(i<4&&j<5)),'왼쪽 위 4행 5열만 노랑'],
    [area.every(([i,j])=>(i!==0||double(i,j,'bottom'))&&(j!==0||double(i,j,'right'))),'제목 아래, 첫 열 오른쪽 이중선'],
    [area.every(([i,j])=>(i!==0||double(i,j,'top'))&&(i!==4||double(i,j,'bottom'))&&(j!==0||double(i,j,'left'))&&(j!==5||double(i,j,'right'))),'표 바깥 이중선'],
    [['slash','backSlash'].some(k=>!['','NONE'].includes(attr(one(border(4,5),k),'type'))),'오른쪽 아래 대각선']]);
  const chartPaths=z.names.filter(n=>/(?:^|\/)chart\d+\.xml$/i.test(n));
  let chart=await z.xml(chartPaths[0]);
  if(!chart&&items('ole').length){
    for(const n of z.names.filter(n=>/^BinData\/.*\.ole$/i.test(n)).slice(0,3)){
      chart=embeddedChart(await z.bytes(n));if(chart)break;
    }
  }
  const bar=one(chart,'barChart'),axis=one(chart,'valAx'),title=one(chart,'title');
  const unknown=!chart&&(items('chart').length>0||items('ole').length>0);
  add(1,'묶은 세로 막대 차트',8,unknown?null:val(one(bar,'barDir'))==='col'&&val(one(bar,'grouping'))==='clustered','묶은 세로 막대 차트를 사용하세요.');
  add(1,'차트 계열과 값',12,unknown||chart&&!one(chart,'pt')?null:seriesScore(bar,T.model.series),'표의 첫 세 구분과 네 계열을 대조해요. 합계는 제외하세요.');
  if(unknown)add(1,'차트 제목과 효과',10,null,q.title+' · 굴림 12pt, 진하게, 테두리와 그림자');
  else check(1,'차트 제목과 효과',10,[[has(txt(title),q.title),q.title],
    [all(title,'rPr').concat(all(title,'defRPr')).some(n=>attr(n,'sz')==='1200'&&enabled(n,'b')&&attr(one(n,'ea'),'typeface')==='굴림'),'굴림 12pt 진하게'],
    [one(title,'outerShdw')&&one(title,'ln'),'테두리와 그림자']]);
  const range=['min','max','majorUnit'].every((t,i)=>!one(axis,t)||+val(one(axis,t))===q.axis[i]);
  if(unknown)add(1,'축과 범례',15,null,'축 범위와 단위 '+q.unit+' · 범례 오른쪽');
  else check(1,'축과 범례',15,[[axis&&range,'축 자동 또는 범위 '+q.axis[0]+'~'+q.axis[1]+', 간격 '+q.axis[2]],
    [has(txt(axis),q.unit),'축 제목 '+q.unit],[val(one(chart,'legendPos'))==='r'&&one(one(chart,'legend'),'ln'),'범례 오른쪽과 테두리']]);
  const equations=items('equation');
  for(const [i,e] of T.q3.entries()){
    const script=one(equations[i],'script')?.textContent;
    const clean=s=>norm(s).replace(/rarrow/g,'->').replace(/(?:~|\x60)/g,'').replace(/([_^])\{([0-9a-zA-Z])\}/g,'$1$2');
    const exact=[e.script,e.raw,T.model.eq[i]].some(s=>clean(script)===clean(s));
    const tokens=s=>clean(s).replace(/[{}]/g,'');
    add(2,'수식 '+(i+1),20,exact?true:tokens(script)===tokens(e.script)?null:false,'수식 편집기에서 기호, 지수와 분수 위치를 대조하세요.');
  }
  const boxes=items('rect'),pics=items('pic'),art=items('textart').concat(items('textArt'));
  const banner=boxes.find(v=>match(txt(v),r.banner)),titleChar=char(one(banner,'run'));
  const mid=boxes.find(v=>size(v,...r.mid)),outer=boxes.find(v=>size(v,130,145));
  const small=boxes.filter(v=>size(v,...r.rect)&&!txt(v)),circles=items('ellipse').filter(v=>size(v,15,15));
  const lines=r.lines.map(s=>boxes.find(v=>match(txt(v),s)));
  const y=n=>Number(attr(one(n,'pos'),'vertOffset'));
  const graphic=art.find(v=>has(attr(v,'text')+v.textContent,r.art)),logo=pics.find(v=>size(v,50,35));
  const link=items('fieldBegin').find(f=>attr(f,'type')==='HYPERLINK');
  const linkData=(attr(logo,'href')||attr(one(logo,'img'),'href'))+(link?.textContent||'')+attr(link,'name');
  if(grouped)add(3,'묶기 해제 후 다시 채점하세요',110,false,'문제지에 따라 그리기 도형이 그룹으로 묶여 있으면 4번 문항은 0점이에요.');
  else {
    check(3,'사각형 크기와 면색',15,[[outer,'바깥 130×145mm'],[mid,'안쪽 '+r.mid.slice(0,2).join('×')+'mm'],
      [color(outer)&&color(mid)&&color(outer)!==color(mid),'겹친 사각형의 면색을 다르게 지정']]);
    check(3,'제목 글상자와 서식',15,[[banner,r.banner],[size(banner,100,17)&&color(banner)==='#FF0000','100×17mm 빨강'],
      [font(titleChar)==='궁서'&&attr(titleChar,'height')==='2200'&&attr(titleChar,'textColor').toUpperCase()==='#FFFFFF','궁서 22pt 하양'],
      [align(one(banner,'p'),'CENTER'),'가운데 정렬']]);
    const flattened=boxes.find(v=>size(v,40,40)&&color(v)==='#0000FF'&&!txt(v));
    if(!graphic&&flattened)add(3,'글맵시',15,null,'변환된 도형이에요. '+r.art+' · 파랑 육각형 40×40mm인지 확인하세요.');
    else check(3,'글맵시',15,[[graphic,r.art],[size(graphic,40,40),'40×40mm'],[color(graphic)==='#0000FF','글맵시 파랑']]);
    check(3,'로고와 그림 효과',10,[[logo&&attr(one(logo,'img'),'binaryItemIDRef'),'50×35mm 로고 포함'],[attr(one(logo,'img'),'effect').startsWith('GRAY'),'회색조']]);
    add(3,'책갈피 하이퍼링크',10,logo&&has(linkData,d.bookmark)?true:logo&&(link||flattened)?null:false,'로고에서 '+d.bookmark+' 책갈피로 연결하세요.');
    check(3,'번호 도형과 크기',10,[[circles.length===3,'15×15mm 타원 3개'],[small.length===3,r.rect.slice(0,2).join('×')+'mm 사각형 3개']]);
    add(3,'설명 글상자 문구',15,ratio(lines,Boolean),r.lines.filter((_,i)=>!lines[i]).join(' / '));
    check(3,'도형 배치와 설명 글상자',20,[
      [lines.every((n,i)=>n&&(!i||y(n)>y(lines[i-1]))),'설명 문구 순서'],
      [lines.every(n=>/DASH|DOT/.test(attr(one(n,'lineShape'),'style'))&&['','NONE'].includes(color(n))),'점선·파선, 면색 없음'],
      [lines.every(n=>font(char(one(n,'run')))==='돋움'&&attr(char(one(n,'run')),'height')==='1800'),'설명 글꼴 돋움 18pt'],
      [circles.length===3&&lines.every(n=>n&&circles.some(c=>Math.abs(y(c)-y(n))<1700)),'번호와 설명의 세로 위치']]);
  }
  const headers=items('header');
  add(4,'머리말',10,headers.some(h=>has(txt(h),d.head)&&align(one(h,'p'),'RIGHT')),d.head+' · 오른쪽 정렬');
  const mark=items('bookmark').some(b=>attr(b,'name')===d.bookmark);
  const comments=items('dutmal');
  add(4,'문서 제목과 덧말',15,comments.some(n=>has(n.textContent,T.title)&&has(n.textContent,T.model.comment))?true:has(text,T.title)?0.67:mark&&items('mainText').length===0&&boxes.some(v=>size(v,40,40)&&!txt(v))?null:false,T.title+' · 덧말 '+T.model.comment);
  add(4,'책갈피',10,mark,'책갈피 이름 · '+d.bookmark);
  // In legacy files a drop cap is a separate drawing after its paragraph.
  const first=norm(d.p1[0])[0];
  const dropCap=boxes.some(o=>match(txt(o),first)&&size(o,9.2,9.2));
  const body=d.p1.concat(d.p2).filter(p=>typeof p==='string'&&norm(p)).flatMap(p=>
    norm(p).split(/(?<=[.!?])(?![0-9])/u).filter(Boolean));
  const miss=body.filter((p,i)=>!has(text,p)&&!(i===0&&dropCap&&has(text,p.slice(1))));
  add(4,'본문의 주요 문구',30,1-miss.length/body.length,miss.length?'확인할 문구 · '+miss.slice(0,4).map(t=>t.slice(0,30)).join(' / '):'');
  const hanja=d.p1.filter(Array.isArray).map(v=>v[1]);
  words(4,'한자 입력',10,hanja);
  add(4,'각주 내용',15,items('footNote').some(n=>has(txt(n),d.foot)),d.foot);
  add(4,'본문 그림 크기',10,pics.some(v=>size(v,40,40)&&!!attr(one(v,'img'),'binaryItemIDRef')),'그림을 40×40mm로 자르고 본문과 어울리도록 설정하세요.');
  words(4,'소제목 두 개',20,[d.shade,d.h2.join('')]);
  words(4,'번호 목록 내용',20,d.list.flat());
  const grid=tables.find(t=>t!==table&&has(txt(t),d.grid[0][0]));
  const entries=d.grid.flatMap((row,i)=>row.map((v,j)=>[v,i,j])).filter(([v])=>v);
  const tc=(i,j)=>all(grid,'tc').find(n=>+attr(one(n,'cellAddr'),'rowAddr')===i&&+attr(one(n,'cellAddr'),'colAddr')===j);
  const wrong=entries.filter(([v,i,j])=>!match(txt(tc(i,j)),v));
  add(4,'문서작성 표 문구와 위치',25,1-wrong.length/entries.length,wrong.slice(0,5).map(([,i,j])=>(i+1)+'행 '+(j+1)+'열').join(' / '));
  words(4,'기관명',10,[d.org]);
  const prop=items('pagePr')[0],m=one(prop,'margin');
  check(4,'용지와 쪽 번호',10,[
    [prop&&Math.abs(+attr(prop,'width')-59528)<40&&Math.abs(+attr(prop,'height')-84189)<40,'A4 세로'],
    [['left','right','top','bottom','header','footer'].every((k,i)=>Math.abs(+attr(m,k)-(i<2?3118:2835))<35),'좌우 11mm, 위아래·머리말·꼬리말 10mm'],
    [items('pageNum').some(n=>attr(n,'pos')==='BOTTOM_RIGHT'&&attr(n,'formatType')===T.model.page),'오른쪽 아래 번호와 번호 모양'],
    [items('newNum').some(n=>attr(n,'numType')==='PAGE'&&attr(n,'num')==='4'),'4부터 시작']]);
  const merged=T.model.merge.every(([i,j,rs,cs])=>{const span=one(tc(i,j),'cellSpan');return +attr(span,'rowSpan')===rs&&+attr(span,'colSpan')===cs});
  const gradient=all(grid,'tc').some(n=>{
    const g=one(byId('borderFill',attr(n,'borderFillIDRef')),'gradation');
    return attr(g,'type')==='LINEAR'&&all(g,'color').map(c=>attr(c,'value').toUpperCase()).join('')==='#FFFF00#FFFFFF';
  });
  const runs=items('run');
  const shaded=runs.find(n=>match(txt(n),d.shade));
  const org=runs.find(n=>match(txt(n),d.org));
  check(4,'소제목·표 서식·기관명 글꼴',15,[[merged,'표 셀 병합'],[gradient,'표 배경 노랑에서 하양으로 그러데이션'],
    [shaded&&attr(char(shaded),'shadeColor').toUpperCase()==='#FF0000'&&attr(char(shaded),'textColor').toUpperCase()==='#FFFFFF','첫 소제목 빨강 음영과 하양 글자'],
    [runs.some(n=>norm(txt(n))&&has(d.h2.join(''),txt(n))&&!['','NONE'].includes(attr(char(n),'symMark'))&&one(char(n),'italic')),'두 번째 소제목 기울임과 강조점'],
    [org&&one(char(org),'bold')&&attr(char(org),'height')==='2400'&&attr(one(char(org),'ratio'),'hangul')==='105','기관명 24pt 굵게, 장평 105%']]);
  const result=finish();
  result.unrelated=![T.title,T.q1.en,T.q1.ko,q.title,r.banner,...r.lines].some(t=>has(text,t))&&!style;
  if(result.unrelated)result.detected=Object.keys(bank).find(k=>has(text,bank[k].q1.en)||has(text,bank[k].title)||has(text,bank[k].q4.banner));
  return result;
}
