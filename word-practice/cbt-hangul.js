import {one,all,attr,txt,norm,match,has,message,rubric,ratio} from './cbt-core.js';

const digits=x=>norm(x).replace(/(?<=\d),(?=\d)/g,'');
const size=(o,w,h)=>{
  const s=one(o,'sz');
  return Math.abs(+attr(s,'width')*25.4/7200-w)<1.5 && Math.abs(+attr(s,'height')*25.4/7200-h)<1.5;
};
export async function grade(z,T){
  const files=z.names.filter(n=>/^Contents\/section\d+\.xml$/i.test(n)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));
  if(!files.length||files.length>40)message('한글에서 한글 표준 문서(.hwpx)로 저장한 답안을 선택하세요.');
  const secs=await Promise.all(files.map(z.xml)),head=await z.xml('Contents/header.xml');
  const items=n=>secs.flatMap(s=>all(s,n));
  const text=secs.map(txt).join('');
  const {add,review,finish}=rubric(['1. 스타일','2. 표와 차트','3. 수식','4. 그리기','5. 문서 작성']);
  const q=T.q2,r=T.q4,d=T.doc;
  const words=(i,label,pts,targets,source=text)=>{
    const missing=targets.filter(w=>!has(source,w));
    add(i,label,pts,ratio(targets,w=>has(source,w)),missing.length?'확인할 문구 · '+missing.map(w=>w.slice(0,40)+(w.length>40?'…':'')).join(' / '):'');
  };
  const style=all(head,'style').find(e=>match(attr(e,'name'),T.q1.name));
  add(0,'지정한 스타일 이름',10,!!style,'스타일 이름 · '+T.q1.name);
  words(0,'영문과 한글 문단',10,[T.q1.en,T.q1.ko]);
  const styled=style?items('p').filter(p=>attr(p,'styleIDRef')===attr(style,'id')).map(txt).join(''):'';
  add(0,'두 문단에 스타일 적용',10,has(styled,T.q1.en)&&has(styled,T.q1.ko)?true:null,'두 문단을 선택해 '+T.q1.name+' 스타일을 적용하세요.');
  review(0,'문단과 글자 모양',20,'왼쪽 15pt, 문단 아래 10pt, 굴림과 궁서 10pt, 장평 95%, 자간 5%를 확인하세요.');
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
  const ok=sums.every((v,i)=>cells.get((i+1)+',5')&&+cells.get((i+1)+',5')===+v);
  add(1,'합계 3칸의 값',10,ok?true:null,'한글의 블록 합계 기능으로 '+sums.join(' / ')+'을 확인하세요.');
  add(1,'표 캡션 문구',10,items('caption').some(c=>has(txt(c),q.title))?true:null,q.title+' '+q.unit);
  const chartPaths=z.names.filter(n=>/\/chart\d+\.xml$/i.test(n));
  const chart=await z.xml(chartPaths[0]);
  add(1,'차트 삽입',15,!!items('chart').length||!!chart,'노랑으로 채운 20칸으로 묶은 세로 막대 차트를 삽입하세요.');
  add(1,'차트 제목',10,has(txt(one(chart,'title')),q.title)?true:null,q.title);
  review(1,'표의 선과 채우기',15,'표 바깥선, 제목 아래와 첫 열 오른쪽 이중선, 노랑 20칸과 마지막 칸 대각선을 확인하세요.');
  review(1,'축과 범례',20,'범위 '+q.axis[0]+'~'+q.axis[1]+', 간격 '+q.axis[2]+', 단위 '+q.unit+'와 범례 테두리를 확인하세요.');
  const equations=items('equation');
  for(const [i,e] of T.q3.entries()){
    const script=one(equations[i],'script')?.textContent;
    add(2,'수식 '+(i+1),20,!equations[i]?false:match(script,e.script)||match(script,e.raw)?true:null,'수식 편집기에서 기호와 분수 위치를 출력 예시와 대조하세요.');
  }
  const boxes=items('rect'),pics=items('pic');
  add(3,'큰 사각형과 중간 사각형 크기',15,boxes.some(v=>size(v,130,145))&&boxes.some(v=>size(v,...r.mid))?true:null,'바깥 130×145mm · 안쪽 '+r.mid.slice(0,2).join('×')+'mm');
  words(3,'제목 글상자',15,[r.banner]);
  const art=items('textart').concat(items('textArt'));
  add(3,'글맵시',15,art.some(v=>has(attr(v,'text')+v.textContent,r.art))?true:null,r.art+' · 파랑 육각형, 40×40mm');
  add(3,'로고 크기',10,pics.some(v=>size(v,50,35))?true:null,'문서에 포함한 회색조 로고를 50×35mm로 맞추세요.');
  add(3,'하이퍼링크',10,items('fieldBegin').some(f=>attr(f,'type')==='HYPERLINK')?true:null,'로고에서 '+d.bookmark+' 책갈피로 연결하세요.');
  add(3,'타원 3개',10,items('ellipse').length>=3,'번호용 타원을 3개 그리세요.');
  words(3,'설명 글상자 문구',15,r.lines);
  review(3,'도형 배치와 색상',20,'빨간 제목, 색이 다른 사각형, 점선 글상자와 번호 순서를 확인하고 묶기를 해제하세요.');
  add(4,'머리말',10,items('header').some(h=>has(txt(h),d.head))?true:null,d.head+' · 오른쪽 정렬');
  words(4,'문서 제목',15,[T.title]);
  add(4,'책갈피',10,items('bookmark').some(b=>attr(b,'name')===d.bookmark)?true:null,'책갈피 이름 · '+d.bookmark);
  const body=d.p1.concat(d.p2).filter(p=>typeof p==='string'&&p.length>10);
  words(4,'본문의 주요 문구',30,body);
  const hanja=d.p1.filter(Array.isArray).map(v=>v[1]);
  if(hanja.length)words(4,'한자 입력',10,hanja);else review(4,'한자 입력',10,'본문의 한자 두 곳을 확인하세요.');
  add(4,'각주 내용',15,items('footNote').some(n=>has(txt(n),d.foot))?true:null,d.foot);
  add(4,'본문 그림 크기',10,pics.some(v=>size(v,40,40))?true:null,'그림을 40×40mm로 자르고 본문과 어울리도록 설정하세요.');
  words(4,'소제목 두 개',20,[d.shade,d.h2.join('')]);
  words(4,'번호 목록 내용',20,d.list.flat());
  const grid=tables.find(t=>t!==table&&has(txt(t),d.grid[0][0]));
  const entries=d.grid.flat().filter(Boolean);
  words(4,'문서작성 표 문구',25,entries,txt(grid));
  words(4,'기관명',10,[d.org]);
  review(4,'쪽 번호와 문서 서식',25,'4부터 시작하는 오른쪽 아래 쪽 번호, 문단 첫 글자, 덧말, 강조점, 표 병합과 그러데이션을 확인하세요.');
  const result=finish();
  result.unrelated=![T.title,T.q1.en,T.q1.ko,q.title,r.banner,...r.lines].some(t=>has(text,t))&&!style;
  return result;
}
