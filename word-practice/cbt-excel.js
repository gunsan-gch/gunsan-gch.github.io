import {child,val,enabled,seriesScore,one,all,attr,txt,norm,match,has,relId,message,rubric,ratio} from './cbt-core.js?v=2';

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
    map.set(ref,{style:+attr(cell,'s'),value:t==='s'?strings[+s]:t==='inlineStr'?txt(cell):s,f:fx,type:t});
  }
  return map;
}
export async function grade(z,T,bank={}){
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
  const {add,check,finish}=rubric(['제1작업 · 표와 함수','제2작업 · 고급 필터','제3작업 · '+(T.t3.kind==='pivot'?'피벗 테이블':'부분합'),'제4작업 · 차트']);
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
  const title=all(drawing,'sp').find(s=>has(txt(s),T.title));
  const preset=({'육각형':'hexagon','사다리꼴':'trapezoid','십자형':'plus'})[T.shape];
  const shadow=one(title,'outerShdw');
  check(0,'제목 도형과 효과',10,[
    [attr(one(title,'prstGeom'),'prst')===preset,T.shape],
    [val(one(child(one(title,'spPr'),'solidFill'),'srgbClr'))==='FFFF00','노랑 채우기'],
    [shadow&&+attr(shadow,'dir')===0,'오른쪽 그림자'],
    [all(title,'rPr').some(n=>enabled(n,'b')&&attr(n,'sz')==='2400'&&attr(one(n,'ea'),'typeface')==='굴림'),'굴림 24pt 굵게']]);
  add(0,'결재란 그림',15,!!one(drawing,'pic'),'결재란을 복사하여 그림으로 붙여 넣으세요.');
  const dv=all(s1,'dataValidation').find(v=>attr(v,'type')==='list'&&attr(v,'sqref').split(/\s+/).includes('H14'));
  const dvf=one(dv,'formula1')?.textContent;
  add(0,'H14 목록 유효성 검사',10,!!dv&&formula(dvf)===formula(T.valid.src),'원본 '+T.valid.src);
  const idx=sheets.findIndex(s=>s.name==='제1작업');
  const namesForSheet=all(book,'definedName').filter(n=>attr(n,'name')===T.name.name);
  const named=namesForSheet.find(n=>attr(n,'localSheetId')===String(idx))||namesForSheet.find(n=>!n.hasAttribute('localSheetId'));
  add(0,'이름 정의',10,!!named&&match(named.textContent.replace(/[$']/g,''),'제1작업!'+T.name.rng),T.name.name+' · '+T.name.rng);
  const styles=await z.xml('xl/styles.xml'),formats=new Map(all(styles,'numFmt').map(f=>[attr(f,'numFmtId'),attr(f,'formatCode')]));
  const xf=all(one(styles,'cellXfs'),'xf');
  const fills=all(one(styles,'fills'),'fill'),dxfs=all(one(styles,'dxfs'),'dxf');
  const style=(ref,i=0)=>xf[M[i].get(ref)?.style];
  const targets=grid([T.head],4).map(a=>a[0]).concat('G14','I14');
  const merges=all(s1,'mergeCell').map(n=>attr(n,'ref'));
  check(0,'배경색·병합·테두리',5,[
    [targets.every(ref=>attr(one(fills[+attr(style(ref),'fillId')],'fgColor'),'rgb').toUpperCase().endsWith('FFC000')),'제목 행과 G14, I14 주황색'],
    [['B13:D13','B14:D14','G13:I13','F13:F14'].every(n=>merges.includes(n)),'합계와 요약 행 셀 병합'],
    [targets.every(ref=>+attr(style(ref),'borderId')>0&&attr(one(style(ref),'alignment'),'horizontal')==='center'),'제목 가운데 정렬과 테두리']]);
  const unitCells=all(s1,'c').filter(x=>new RegExp('^'+T.unit.rng[0]+'([5-9]|1[0-2])$').test(attr(x,'r')));
  const good=unitCells.filter(x=>formats.get(attr(xf[+attr(x,'s')],'numFmtId'))?.includes(T.unit.ch)).length;
  add(0,'사용자 지정 표시 형식',10,Math.min(good/8,1),T.unit.rng+' · '+T.unit.fmt);
  for(const item of T.fn){
    const indices=item.rng?T.rows.map((_,i)=>[item.rng[0]+(i+5),offset(item.f,i)]):[[item.cell,item.f]];
    const results=indices.map(([ref,expect])=>{
      const cell=M[0].get(ref);
      if(!cell?.f||cell.type==='e')return false;
      const a=formula(cell.f),b=formula(expect);
      const [source,expectedValue]=T.model[ref];
      const hasValue=cell.value!==''&&cell.value!=null;
      const model=formula(source);
      let target=expectedValue;
      if(ref==='J14'){
        const pick=M[0].get('H14')?.value;
        const parsed=/^VLOOKUP\(H14,([BC])\d+:[A-Z]\d+,(\d+),0\)$/.exec(model);
        if(parsed&&pick!==T.pick){
          const first=parsed[1]==='B'?0:1;
          const row=T.rows.find(r=>match(r[first],pick));
          if(!row)return false;
          target=row[first+Number(parsed[2])-1];
        }
      }
      if(hasValue&&!equal(cell.value,target,old))return false;
      if(a===b||a===model)return true;
      if(ref==='J14'){
        const pattern=/^VLOOKUP\(H14,([BC])[45]:([A-Z])12,(\d+),0\)$/;
        const x=pattern.exec(a),y=pattern.exec(b);
        if(x&&y&&x[1]===y[1]&&x[3]===y[3]&&x[2].charCodeAt(0)-x[1].charCodeAt(0)+1>=+x[3])return true;
      }
      // Accept alternative ranges only with the requested functions, references and cached result.
      const calls=s=>s.replace(/"(?:""|[^"])*"/g,'').match(/[A-Z][A-Z.]*\(/g)||[];
      const sameFunctions=calls(model).every(fn=>calls(a).includes(fn));
      if(!sameFunctions||!/[A-Z]\d+|[가-힣]+/.test(a.replace(/"[^"]*"/g,'')))return false;
      return hasValue?true:null;
    });
    const different=indices.filter((_,i)=>results[i]!==true).map(v=>v[0]);
    const pending=results.filter(v=>v===null).length;
    const auto=20-Math.round(20*pending/results.length);
    const label=item.title+' · '+(item.rng||item.cell);
    if(auto)add(0,label,auto,ratio(results.filter(v=>v!==null),Boolean),different.length?'확인할 셀 · '+different.join(', ')+' / 예시 '+item.f:'수식과 파일에 저장된 계산값을 대조했어요.');
    if(pending)add(0,label+' · 계산값 없음',20-auto,null,'다른 수식을 사용했어요. 엑셀에서 계산 후 저장하세요. '+item.f);
  }
  const area=all(s1,'conditionalFormatting').find(n=>attr(n,'sqref').replace(/\$/g,'')==='B5:J12');
  const rule=all(area,'cfRule').find(n=>norm(one(n,'formula')?.textContent).replace(/^=/,'')===norm(T.cf.f).replace(/^=/,''));
  const dxf=rule?.hasAttribute('dxfId')?dxfs[+attr(rule,'dxfId')]:null;
  check(0,'조건부 서식과 범위',15,[[area,'범위 B5:J12'],[rule,T.cf.f],
    [one(dxf,'b')&&val(one(dxf,'b'))!=='0'&&/0070C0$/i.test(attr(one(dxf,'color'),'rgb')),'글꼴 파랑과 굵게']]);
  const u=T.t2;
  test(1,'필터 조건',20,[...u.cond.map(([v],i)=>[col(i)+'14',v]),...u.cv]);
  test(1,'추출한 열과 데이터',30,grid([u.out.map(v=>v[1]),...u.res],18));
  if(u.kind==='goal'){
    add(1,'H11 평균 함수',15,/DAVERAGE\(/.test(formula(M[1].get('H11')?.f)),'H11에 DAVERAGE 함수를 입력하세요.');
    check(1,'목표값 찾기 결과',15,[[+M[1].get('G3')?.value===408,'레이저치료 예약인원 408명'],[+M[1].get('H11')?.value===430&&!!M[1].get('H11')?.f,'평균 430']]);
  }else{
    const table=await z.xml(await related(1,'tablePart'));
    add(1,'표 범위',15,attr(one(table,'table'),'ref')===u.tbl,'표 범위 '+u.tbl);
    const info=one(table,'tableStyleInfo');
    check(1,'표 서식',15,[[attr(info,'name')==='TableStyleMedium6','파랑 표 스타일 보통 6'],[enabled(info,'showRowStripes'),'줄무늬 행']]);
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
    add(2,'피벗 테이블 결과',25,hit,'그룹 간격 '+T.t3.grp[2]+' · 열 순서 '+T.t3.order+' · 개수와 평균을 비교하세요.');
    const config=one(def,'pivotTableDefinition');
    check(2,'피벗 옵션과 열 순서',20,[[attr(config,'missingCaption')==='**','빈 셀 **'],[enabled(config,'mergeItem'),'레이블 병합'],
      [attr(config,'colGrandTotals')==='0','행 총합계 해제'],[T.t3.res.cols.every((v,i)=>match(M[2].get(col(i*2+1)+'3')?.value,v)),T.t3.order]]);
  }else{
    const formulas=[...M[2].values()].map(i=>formula(i.f));
    for(const [id,label] of [[3,'개수'],[1,'평균']]){
      const expected=id===3?[['C6',3,4,2],['C12',7,10,4],['C16',13,14,2],['C18',3,14,8]]:
        [['G5',3,4,421],['G11',7,10,1167],['G15',13,14,800],['G17',3,14,888.75]];
      const valid=ratio(expected,([addr,start,end,value])=>{
        const cell=M[2].get(addr),col=addr[0];
        const expr=formula(cell?.f);
        return [id,id+100].some(k=>expr==='SUBTOTAL('+k+','+col+start+':'+col+end+')')&&
          (cell.value===''||+cell.value===value);
      });
      add(2,'부분합 · '+label,25,valid,'구분별 '+label+'과 전체 부분합의 함수와 범위를 확인하세요.');
    }
    const rows=all(s3,'row');
    const sorted=rows.map(row=>M[2].get('E'+attr(row,'r'))?.value).filter(v=>T.rows.some(r=>r[3]===v));
    check(2,'정렬과 개요',30,[[sorted.join('/')==='집중관리/집중관리/예방관리/예방관리/예방관리/예방관리/심미관리/심미관리','구분 내림차순'],
      [sorted.length===8&&formulas.some(f=>f.startsWith('SUBTOTAL('))&&!rows.some(n=>+attr(n,'outlineLevel')>0),'부분합 유지 후 개요 지우기']]);
  }
  const drawPath=await related(3,'drawing');
  const dr=await z.xml(drawPath);
  const chartPath=drawPath&&(await z.rels(drawPath)).get(relId(one(dr,'chart')));
  const chart=await z.xml(chartPath),t=T.t4;
  const drawingPath=chartPath&&(await z.rels(chartPath)).get(relId(one(chart,'userShapes')));
  const callout=await z.xml(drawingPath);
  const line=one(chart,'lineChart'),bar=one(chart,'barChart'),marker=one(line,'marker'),ct=one(chart,'title');
  check(3,'차트 시트와 혼합 차트',20,[[chart&&files[3]?.includes('chartsheets/'),'제4작업 차트 시트'],
    [val(one(bar,'barDir'))==='col'&&val(one(bar,'grouping'))==='clustered','묶은 세로 막대'],
    [line&&all(chart,'valAx').length>=2,t.line+' 보조축 꺾은선']]);
  check(3,'차트 제목과 서식',10,[[has(txt(ct),t.title),t.title],[all(ct,'defRPr').concat(all(ct,'rPr')).some(n=>attr(n,'sz')==='2000'&&enabled(n,'b')),'20pt 굵게']]);
  add(3,'차트 범주와 계열별 값',20,chart&&!all(chart,'pt').length?null:(seriesScore(bar,[t.series[0]])+seriesScore(line,[t.series[1]]))/2,t.cats+' · 두 계열의 항목과 순서를 확인하세요.');
  check(3,'꺾은선 표식',10,[[val(one(marker,'symbol'))===(t.marker==='세모'?'triangle':'diamond'),t.marker],[val(one(marker,'size'))==='10','크기 10']]);
  check(3,'차트 배경·범례·눈금선과 축',20,[[one(child(chart?.documentElement,'spPr'),'blipFill'),'배경 질감 · '+t.texture],
    [val(one(chart,'legendPos'))==='b','범례 아래쪽'],[all(chart,'prstDash').some(n=>val(n)==='dash'),'파선 눈금선'],
    [t.axis.every(([key,v])=>all(chart,key).some(n=>val(n)===v)),'축 단위 '+t.axis.map(p=>p[1]).join(', ')]]);
  add(3,'데이터 레이블',10,all(chart,'dLbl').length===1&&all(t.label[0]==='bar'?bar:line,'dLbl').some(n=>val(one(n,'idx'))===t.label[1]&&enabled(one(n,'showVal'),'val')),t.labelVal+' 레이블만 표시하세요.');
  add(3,'말풍선',10,has(txt(callout),t.callout),t.callout);
  const result=finish();
  result.unrelated=!sheets.some(s=>names.includes(s.name))||![...M[0].values()].some(c=>T.rows.some(r=>match(c.value,r[0])));
  if(result.unrelated)result.detected=Object.keys(bank).find(k=>has(txt(drawing),bank[k].title)||
    bank[k].rows.filter((r,i)=>match(M[0].get('B'+(i+5))?.value,r[0])).length>=3);
  return result;
}
