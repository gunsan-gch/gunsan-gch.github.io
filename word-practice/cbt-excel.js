import {one,all,attr,txt,norm,match,has,relId,message,rubric,ratio} from './cbt-core.js';

const col=i=>String.fromCharCode(66+i);
const grid=(rows,start)=>rows.flatMap((row,i)=>row.map((v,j)=>[col(j)+(start+i),v]));
function equal(a,b,old){
  if(match(a,b))return true;
  if(a===''||a==null||b===''||b==null)return false;
  if(/^\d{4}-\d\d-\d\d$/.test(b))return +a===Date.parse(b)/86400000+(old?24107:25569)||String(a).split('T')[0]===b;
  const n=norm(b).replace(/,/g,'').replace(/[원명]$/,'');
  return /^-?\d+(\.\d+)?$/.test(n)&&Number(a)===+n;
}
function formula(s){
  return String(s||'').replace(/^=/,'').replace(/"(?:""|[^"])*"|[^"]+/g,t=>t.startsWith('"')?t:t.toUpperCase().replace(/\s+|_XLFN\.|\$/g,'').replace(/,FALSE\)/g,',0)').replace(/(RANK\.EQ\([A-Z]\d+,[A-Z]\d+:[A-Z]\d+),0\)/g,'$1)'));
}
function offset(s,i){
  return s.replace(/"(?:""|[^"])*"|(\$?[A-Z]{1,3})(\$?)(\d+)/g,(m,c,fix,n)=>!c||fix?m:c+(+n+i));
}
function cells(doc,strings){
  const map=new Map(),shared=new Map();
  for(const cell of all(doc,'c')){
    const ref=attr(cell,'r'),t=attr(cell,'t'),s=one(cell,'v')?.textContent??'';
    const f=one(cell,'f'),si=attr(f,'si');
    let fx=f?.textContent||'';
    if(attr(f,'t')==='shared'){
      if(fx)shared.set(si,[ref,fx]);
      else if(shared.has(si)){
        const [base,src]=shared.get(si);
        fx=offset(src,parseInt(ref.replace(/\D/g,''))-parseInt(base.replace(/\D/g,'')));
      }
    }
    map.set(ref,{value:t==='s'?strings[+s]:t==='inlineStr'?txt(cell):s,f:fx,type:t});
  }
  return map;
}
export async function grade(z,T){
  const book=await z.xml('xl/workbook.xml');
  if(!book)message('엑셀에서 저장한 XLSX 문서를 선택하세요.');
  const paths=await z.rels('xl/workbook.xml');
  const sheets=all(book,'sheet').map(el=>({name:attr(el,'name'),path:paths.get(relId(el))}));
  const strings=all(await z.xml('xl/sharedStrings.xml'),'si').map(txt);
  const names=[1,2,3,4].map(n=>'제'+n+'작업');
  const files=names.map(n=>sheets.find(s=>s.name===n)?.path);
  const docs=await Promise.all(files.map(z.xml));
  const [s1,s2,s3,s4]=docs;
  const old=/^(1|true)$/.test(attr(one(book,'workbookPr'),'date1904'));
  const M=docs.map(d=>cells(d,strings));
  async function related(i,k){
    if(!files[i])return null;
    return (await z.rels(files[i])).get(relId(one(docs[i],k)));
  }
  const {add,review,finish}=rubric(['제1작업 · 표와 함수','제2작업 · 고급 필터','제3작업 · '+(T.t3.kind==='pivot'?'피벗 테이블':'부분합'),'제4작업 · 차트']);
  const test=(i,title,points,pairs)=>{
    const missing=pairs.filter(([addr,b])=>!equal(M[i].get(addr)?.value,b,old));
    add(i,title,points,1-missing.length/pairs.length,missing.length?'확인할 셀 '+missing.length+'개 · '+missing.slice(0,10).map(([a,b])=>a+' ('+b+')').join(', ')+(missing.length>10?' 등':''):'');
  };
  const order=sheets.filter(s=>s.name!=='문제').map(s=>s.name);
  add(0,'작업 시트 이름과 순서',5,order.join('|')===names.join('|'),'제1작업부터 제4작업까지 순서대로 작성하세요.');
  test(0,'B4:J4 열 제목',5,grid([T.head],4));
  test(0,'B5:H12 원본 데이터',25,grid(T.rows,5));
  const drawing=await z.xml(await related(0,'drawing'));
  add(0,'제목 도형의 문구',10,has(txt(drawing),T.title),T.title);
  review(0,'제목 효과와 글자 모양',10,T.shape+' · 노랑, 굴림 24pt 굵게, 오른쪽 그림자');
  add(0,'결재란 그림',15,one(drawing,'pic')?true:null,'결재란을 복사하여 그림으로 붙여 넣었는지 확인하세요.');
  review(0,'배경색과 기본 서식',5,'제목 행과 G14, I14 주황색, 정렬과 테두리, 단위 '+T.unit.ch+' 표시를 확인하세요.');
  const dv=all(s1,'dataValidation').find(v=>attr(v,'type')==='list'&&attr(v,'sqref').split(/\s+/).includes('H14'));
  const dvf=one(dv,'formula1')?.textContent;
  add(0,'H14 목록 유효성 검사',10,dv&&formula(dvf)!==formula(T.valid.src)?null:!!dv,'원본 '+T.valid.src);
  const idx=sheets.findIndex(s=>s.name==='제1작업');
  const namesForSheet=all(book,'definedName').filter(n=>attr(n,'name')===T.name.name);
  const named=namesForSheet.find(n=>attr(n,'localSheetId')===String(idx))||namesForSheet.find(n=>!n.hasAttribute('localSheetId'));
  add(0,'이름 정의',10,!!named&&match(named.textContent.replace(/[$']/g,''),'제1작업!'+T.name.rng),T.name.name+' · '+T.name.rng);
  const styles=await z.xml('xl/styles.xml'),formats=new Map(all(styles,'numFmt').map(f=>[attr(f,'numFmtId'),attr(f,'formatCode')]));
  const xf=all(one(styles,'cellXfs'),'xf');
  const unitCells=all(s1,'c').filter(x=>new RegExp('^'+T.unit.rng[0]+'([5-9]|1[0-2])$').test(attr(x,'r')));
  const good=unitCells.filter(x=>formats.get(attr(xf[+attr(x,'s')],'numFmtId'))?.includes(T.unit.ch)).length;
  add(0,'사용자 지정 표시 형식',10,good?Math.min(good/8,1):null,T.unit.rng+' · '+T.unit.fmt);
  for(const item of T.fn){
    const indices=item.rng?T.rows.map((_,i)=>[item.rng[0]+(i+5),offset(item.f,i)]):[[item.cell,item.f]];
    const results=indices.map(([ref,expect])=>{
      const cell=M[0].get(ref);
      if(!cell?.f||cell.type==='e')return false;
      const a=formula(cell.f),b=formula(expect);
      if(a===b)return true;
      if(ref==='J14'&&/^VLOOKUP\(H14,[BC]\d+:[A-Z]\d+,\d+,0\)$/.test(a)){
        const pattern=/^VLOOKUP\(H14,([BC])[45]:([A-Z])12,(\d+),0\)$/;
        const x=pattern.exec(a),y=pattern.exec(b);
        if(x&&y&&x[1]===y[1]&&x[3]===y[3]&&x[2].charCodeAt(0)-x[1].charCodeAt(0)+1>=+x[3])return true;
      }
      return null;
    });
    const different=indices.filter((_,i)=>results[i]!==true).map(v=>v[0]);
    const value=results.includes(null)?null:ratio(results,Boolean);
    add(0,item.title+' · '+(item.rng||item.cell),20,value,different.length?'수식 대조 필요 · '+different.join(', ')+' / 예시 '+item.f:'저장된 수식이 예시와 일치해요. 계산 결과는 엑셀에서 확인하세요.');
  }
  const cf=all(s1,'conditionalFormatting');
  const rule=cf.some(n=>attr(n,'sqref').replace(/\$/g,'')==='B5:J12'&&all(n,'formula').some(v=>norm(v.textContent).replace(/^=/,'')===norm(T.cf.f).replace(/^=/,'')));
  add(0,'조건부 서식 수식과 범위',15,rule?true:cf.length?null:false,'B5:J12 · '+T.cf.f+' · 글꼴 파랑과 굵게도 확인하세요.');
  const u=T.t2;
  test(1,'필터 조건',20,[...u.cond.map(([v],i)=>[col(i)+'14',v]),...u.cv]);
  test(1,'추출한 열과 데이터',30,grid([u.out.map(v=>v[1]),...u.res],18));
  if(u.kind==='goal'){
    add(1,'H11 평균 함수',15,/DAVERAGE\(/.test(formula(M[1].get('H11')?.f)),'H11에 DAVERAGE 함수를 입력하세요.');
    review(1,'목표값 찾기',15,'평균을 430으로 바꾸고 레이저치료 예약인원을 확인하세요.');
  }else{
    const table=await z.xml(await related(1,'tablePart'));
    add(1,'표 범위',15,attr(one(table,'table'),'ref')===u.tbl,'표 범위 '+u.tbl);
    review(1,'표 서식',15,'파랑 표 스타일 보통 6과 줄무늬 행을 확인하세요.');
  }
  if(T.t3.kind==='pivot'){
    const pivot=files[2]?[...(await z.rels(files[2])).values()].find(p=>p.startsWith('xl/pivotTables/')):null;
    const def=await z.xml(pivot);
    add(2,'피벗 테이블 위치',20,attr(one(def,'location'),'ref').startsWith('B2:'),'제3작업 B2에서 시작하세요.');
    test(2,'행과 열 필드',15,[['B4',T.t3.rowF],['C2',T.t3.colF]]);
    const pts=grid(T.t3.res.rows,5);
    const hit=ratio(pts,([ref,b])=>{
      const a=M[2].get(ref)?.value;
      return equal(a,b,old)||!!a&&Number.isFinite(+a)&&Math.round(+a)===+String(b).replaceAll(',','');
    });
    add(2,'피벗 테이블 결과',25,hit===1?1:null,'그룹 간격 '+T.t3.grp[2]+' · 열 순서 '+T.t3.order+' · 개수와 평균을 비교하세요.');
    review(2,'피벗 옵션과 숫자 표시',20,'빈 셀 **, 레이블 병합, 행 총합계 해제와 평균값 표시를 확인하세요.');
  }else{
    const formulas=[...M[2].values()].map(i=>formula(i.f));
    for(const [id,label] of [[3,'개수'],[1,'평균']]){
      const n=formulas.filter(f=>f.startsWith('SUBTOTAL('+id+',')||f.startsWith('SUBTOTAL('+(id+100)+',')).length;
      add(2,'부분합 · '+label,25,Math.min(1,n/3),'구분별 '+label+' 부분합을 확인하세요.');
    }
    review(2,'정렬과 개요',30,'구분을 내림차순으로 정렬하고 부분합을 남긴 채 개요를 지워요.');
  }
  const drawPath=await related(3,'drawing');
  const dr=await z.xml(drawPath);
  const chart=drawPath?await z.xml((await z.rels(drawPath)).get(relId(one(dr,'chart')))):null;
  const t=T.t4;
  add(3,'차트 시트와 세로 막대',20,!!chart&&files[3].includes('chartsheets/')&&attr(one(one(chart,'barChart'),'barDir'),'val')==='col','제4작업에 묶은 세로 막대 차트를 배치하세요.');
  add(3,'차트 제목',10,has(txt(one(chart,'title')),t.title)?true:chart?null:false,t.title);
  add(3,'꺾은선과 보조축',15,!!one(chart,'lineChart')&&all(chart,'valAx').length>=2,t.line+' 계열을 보조축으로 바꾸세요.');
  add(3,'표식 모양',10,attr(one(one(chart,'lineChart'),'symbol'),'val')===(t.marker==='세모'?'triangle':'diamond')?true:chart?null:false,t.marker+' · 크기 10');
  const refs=all(chart,'f').map(n=>n.textContent).join(',');
  const namesCached=all(one(chart,'cat'),'v').map(n=>norm(n.textContent));
  add(3,'차트 범주',10,refs&&t.cats.split(' · ').every(v=>namesCached.includes(norm(v)))?true:chart?null:false,t.cats);
  review(3,'차트의 표시 형식',35,'배경 '+t.texture+', '+t.labelVal+' 레이블, 범례, 축, 눈금선과 “'+t.callout+'” 말풍선을 확인하세요.');
  const result=finish();
  result.unrelated=!sheets.some(s=>names.includes(s.name))||![...M[0].values()].some(c=>T.rows.some(r=>match(c.value,r[0])));
  return result;
}
