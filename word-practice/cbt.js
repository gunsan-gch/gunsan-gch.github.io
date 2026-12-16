import {unpack} from './cbt-core.js?v=2';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const el=(tag,text,cls)=>{
  const o=document.createElement(tag);
  if(text!==undefined)o.textContent=text;
  if(cls)o.className=cls;
  return o;
};
const subjects={
  ppt:{name:'파워포인트',ext:'pptx',pages:['표지','목차','텍스트와 동영상','표','차트','도형'],keys:['s1','s2','s3','s4','s5','s6'],load:()=>import('./cbt-ppt.js?v=4')},
  excel:{name:'엑셀',ext:'xlsx',pages:['제1작업','제2작업','제3작업','제4작업'],keys:['t1','t2','t3','t4'],load:()=>import('./cbt-excel.js?v=2')},
  hangul:{name:'아래한글',ext:'hwpx',pages:['스타일','표','차트','수식','그리기','문서 작성 상단','문서 작성 하단'],keys:['q1','q2t','q2c','q3','q4','p3a','p3b'],load:()=>import('./cbt-hangul.js?v=2')}
};
const q=new URLSearchParams(location.search);
let sub=Object.hasOwn(subjects,q.get('subject'))?q.get('subject'):'ppt';
let round=['A','B','C'].includes(q.get('round'))?q.get('round'):'A';
let item=null,answer=null,result=null,index=0,version=0,busy=false;
let remaining=3600000,deadline=null;
const results=$('#results'),status=$('#status'),drop=$('#drop');
const press=(list,test)=>list.forEach(b=>b.setAttribute('aria-pressed',String(test(b))));
function tick(){
  if(deadline)remaining=Math.max(0,deadline-Date.now());
  const t=Math.ceil(remaining/1000);
  if(t===0)deadline=null;
  const pad=n=>String(n).padStart(2,'0');
  $('#time').textContent=t?pad(Math.floor(t/60))+':'+pad(t%60):'시간 종료';
  $('#time').classList.toggle('late',!t);
  $('#start').textContent=deadline?'일시 정지':remaining===3600000?'연습 시작':t?'계속하기':'다시 시작';
  $('#reset').hidden=!deadline&&remaining===3600000;
}
function reset(){deadline=null;remaining=3600000;tick()}
$('#start').onclick=()=>{
  if(deadline){tick();deadline=null}
  else {if(!remaining)remaining=3600000;deadline=Date.now()+remaining}
  tick();
};
$('#reset').onclick=()=>{if(confirm('연습 시간을 60분으로 되돌릴까요?'))reset()};
setInterval(tick,500);
function view(n){
  const s=subjects[sub];
  index=(n+s.keys.length)%s.keys.length;
  const title=(index+1)+' / '+s.keys.length+'　'+s.pages[index];
  $('#viewTitle').textContent=title;
  $('#preview').alt=round+'형 '+s.pages[index]+' 출력 예시';
  $('#preview').src='img/'+sub+'/'+round.toLowerCase()+'-'+s.keys[index]+'.webp';
  $('#preview').onerror=()=>{$('#viewTitle').textContent='예시를 불러오지 못했어요. 문제지 PDF를 열어 주세요.'};
  press($$('#pages button'),b=>Number(b.dataset.n)===index);
}
function showLarge(){
  $('#largeTitle').textContent=$('#preview').alt;
  $('#big').src=$('#preview').src;
  $('#large').showModal();
}
$('#zoom').onclick=showLarge;
$('#prev').onclick=()=>view(index-1);
$('#next').onclick=()=>view(index+1);
$('#help').onclick=()=>$('#info').showModal();
$('#print').onclick=()=>window.print();
let beforePrint='all';
window.addEventListener('beforeprint',()=>{
  if(result){beforePrint=$('[data-filter][aria-pressed=true]').dataset.filter;filter('all')}
});
window.addEventListener('afterprint',()=>{if(result)filter(beforePrint)});
$('#again').onclick=()=>{drop.focus();$('#answer').click()};
function clear(){
  result=null;
  $('#mismatch').replaceChildren();
  results.hidden=true;
  $('#sections').replaceChildren();$('#comparison').replaceChildren();$('#scores').replaceChildren();
  $('#resultName').textContent='';
  status.textContent='';
}
function setFile(file){
  if(busy)return;
  const ext=subjects[sub].ext;
  clear();
  answer=null;
  $('#answer').value='';
  if(file){
    if(!file.name.toLowerCase().endsWith('.'+ext)&&!(sub==='hangul'&&/\.hwp$/i.test(file.name))){
      status.textContent='선택한 과목에 맞는 .'+ext+' 파일을 선택하세요.';
    }else if(!file.size||file.size>125*1024*1024)status.textContent='0바이트보다 크고 125MB 이하인 파일을 골라 주세요.';
    else answer=file;
  }
  $('#filename').textContent=answer?.name||'답안 파일 선택';
  $('#format').textContent=answer?'다른 파일로 바꾸려면 눌러 주세요.':(sub==='hangul'?'.hwpx 또는 .hwp':'.'+ext)+' 파일을 여기에 끌어 놓아도 돼요.';
  $('#grade').disabled=!answer||!item;
}
drop.onclick=()=>$('#answer').click();
$('#answer').onchange=e=>{if(e.target.files.length)setFile(e.target.files[0])};
for(const event of ['dragover','drop'])window.addEventListener(event,e=>e.preventDefault());
drop.ondragover=()=>drop.classList.add('over');
drop.ondragleave=()=>drop.classList.remove('over');
drop.ondrop=e=>{
  drop.classList.remove('over');
  if(busy)return;
  if(e.dataTransfer.files.length!==1){status.textContent='답안은 한 번에 한 개씩 넣어 주세요.';return}
  setFile(e.dataTransfer.files[0]);
};
const data=new Map(), practiceChecks=new Map();
async function load(){
  const v=++version, s=subjects[sub],k=sub,lc=round.toLowerCase();
  item=null;
  setFile(null);
  $('#applied').textContent='';
  reset();
  press($$('[data-sub]'),b=>b.dataset.sub===sub);
  press($$('[data-round]'),b=>b.dataset.round===round);
  history.replaceState(null,'','?subject='+sub+'&round='+round);
  $('#answer').accept=sub==='hangul'?'.hwpx,.hwp':'.'+s.ext;
  $('#hint').textContent=sub==='hangul'?'내 답안 한 개를 선택하세요. 한글 표준 문서(.hwpx)를 권장해요.':'내 답안 파일 한 개만 선택하세요.';
  $('#tutorial').href=sub+'.html?round='+round+'#'+sub;
  const practiceKey=sub+round;
  if(!practiceChecks.has(practiceKey))practiceChecks.set(practiceKey,{});
  window.showPracticeBasics?.($('#basics'),sub,round,practiceChecks.get(practiceKey));
  $('#pdf').href='files/itq-'+sub+'-'+lc+'.pdf';
  $('#question').textContent='문제를 불러오는 중…';
  $('#media').replaceChildren();
  $('#pages').replaceChildren(...s.pages.map((p,i)=>{
    const b=el('button');b.dataset.n=i;b.setAttribute('aria-label',p+' 예시');b.onclick=()=>view(i);return b;
  }));
  view(0);
  try{
    if(!data.has(k)){
      const response=await fetch('cbt-'+k+'.json?v=2');
      if(!response.ok)throw new Error();
      data.set(k,await response.json());
    }
    if(v!==version)return;
    item=data.get(k)[round];
    $('#applied').textContent='✓ '+round+'형 모범답안 적용됨';
    $('#question').textContent=item.title;
    const assets=sub==='ppt'?[['logo1.jpg','로고1.jpg'],['pic1.jpg','그림1.jpg'],[item.s2.picFile,item.s2.picName],['video.wmv','동영상.wmv']]:sub==='hangul'?[['logo3.jpg','로고3.jpg'],['pic4.jpg','그림4.jpg']]:[];
    if(!assets.length)$('#media').textContent='문제지의 표를 새 통합 문서에 입력하세요.';
    for(const [path,name] of assets){
      const a=el('a',name+' ↓');a.href='files/'+path;a.download=name;$('#media').append(a);
    }
    $('#grade').disabled=!answer;
  }catch{
    if(v===version){$('#question').textContent='문제 정보를 불러오지 못했어요.';status.textContent='페이지를 새로 고쳐 주세요.'}
  }
}
function change(s,r){
  if(busy||s===sub&&r===round)return;
  if((answer||deadline||remaining<3600000)&&!confirm('과목이나 유형을 바꾸면 현재 답안 선택, 결과와 연습 시간이 초기화돼요. 바꿀까요?'))return;
  sub=s;round=r;load();
}
$$('[data-sub]').forEach(b=>b.onclick=()=>change(b.dataset.sub,'A'));
$$('[data-round]').forEach(b=>b.onclick=()=>change(sub,b.dataset.round));
const sum=(rows,key)=>rows.reduce((s,r)=>s+(r[key]??0),0);
const state=r=>r.score===null?'manual':r.score===r.max?'pass':'fail';
function scores(){
  const rows=result.groups.flatMap(g=>g.rows),automatic=rows.filter(r=>!r.manual),manual=rows.filter(r=>r.manual);
  const pending=manual.filter(r=>r.score===null),points=sum(rows,'score');
  const items=[el('strong',(pending.length?'확인된 점수 ':'연습 점수 ')+points+' / 500점'),
    el('span',manual.length?'자동채점 '+sum(automatic,'score')+' / '+sum(automatic,'max')+'점':automatic.length+'개 항목 자동채점 완료')];
  $('[data-filter=manual]').hidden=!manual.length;
  if(manual.length)items.push(el('span','직접 확인 '+sum(manual,'score')+' / '+sum(manual,'max')+'점'));
  if(pending.length)items.push(el('b','미확인 '+pending.length+'개 · '+sum(pending,'max')+'점 남음'));
  $('#scores').replaceChildren(...items);
  result.groups.forEach((g,i)=>{
    $('#g'+i).textContent=sum(g.rows,'score')+' / '+sum(g.rows,'max')+'점';
  });
}
function filter(mode){
  press($$('[data-filter]'),b=>b.dataset.filter===mode);
  let count=0;
  $$('#sections article').forEach(art=>{
    let shown=false;
    art.querySelectorAll('.row').forEach(row=>{
      row.hidden=mode!=='all'&&!(mode==='manual'?row.dataset.self==='true':row.classList.contains('fail'));
      if(!row.hidden){shown=true;count++}
    });
    art.hidden=!shown;
  });
  $('#empty').hidden=!!count;
  $('#comparison').hidden=!result.comparison||mode==='manual'||mode==='fail'&&!result.comparison.some(r=>r.lines.length||r.extra);
  $$('#comparison details:not(.positionGuide)').forEach((d,i)=>d.hidden=mode==='fail'&&!result.comparison[i].lines.length&&!result.comparison[i].extra);
}
$$('[data-filter]').forEach(b=>b.onclick=()=>filter(b.dataset.filter));
function render(){
  $('#resultName').textContent=subjects[sub].name+' '+round+'형 · '+item.title;
  $('#resultTime').textContent=remaining===3600000?'시간을 재지 않은 연습':'연습 시간 '+Math.floor((3600000-remaining)/60000)+'분 '+Math.floor((3600000-remaining)%60000/1000)+'초'+(remaining===0?' 이상':'');
  const root=$('#sections');root.replaceChildren();
  if(result.unrelated){
    const other=result.detected;
    const notice=el('div',other?'이 답안은 '+other+'형과 일치해요. 아래 점수는 선택한 '+round+'형 기준이에요.':'선택한 문제와 일치하는 내용이 거의 없어요. 과목과 유형, 답안 파일을 확인하세요.','notice');
    if(other&&other!==round){
      const action=el('button',other+'형으로 다시 채점하기');
      action.onclick=async()=>{
        const keep=answer,elapsed=remaining;
        round=other;
        await load();
        remaining=elapsed;tick();
        setFile(keep);$('#grade').click();
      };
      notice.append(action);
    }
    $('#mismatch').append(notice);
  }
  result.groups.forEach((g,i)=>{
    const article=el('article'),top=el('div',undefined,'part'),score=el('b'),jump=el('button','예시 보기','jump');
    score.id='g'+i;
    jump.onclick=()=>{view(sub==='ppt'?Math.max(0,i-1):sub==='hangul'?[0,1,3,4,5][i]:i);showLarge()};
    top.append(el('h3',g.name),score,jump);article.append(top);
    g.rows.forEach(r=>{
      const row=el('div'),flag=el('span',undefined,'flag'),info=el('div'),points=el('div',undefined,'points'),value=el('span');
      row.dataset.self=r.manual;
      const refresh=()=>{
        row.className='row '+state(r);
        flag.textContent=r.manual?(r.score===null?'직접 확인':r.score?'직접 ✓':'직접 보완'):r.score===r.max?'일치':'다시 연습';
        value.textContent=(r.score??'–')+' / '+r.max+'점';
      };
      refresh();
      info.append(el('b',r.title));
      if(r.hint&&r.score!==r.max)info.append(el('p',r.hint));
      points.append(value);
      if(r.manual){
        const select=el('select');select.setAttribute('aria-label',g.name+' '+r.title);
        for(const [name,v] of [['미확인',''],['맞음','yes'],['보완','no']])select.add(new Option(name,v));
        select.onchange=()=>{r.score=select.value===''?null:select.value==='yes'?r.max:0;refresh();scores()};
        points.append(select);
      }
      row.append(flag,info,points);article.append(row);
    });
    root.append(article);
  });
  const empty=el('p','표시할 항목이 없어요.');empty.id='empty';root.append(empty);
  const comparison=$('#comparison');
  comparison.hidden=!result.comparison;
  if(result.comparison){
    comparison.append(el('h2','모범답안과 도형 비교'),el('p','번호를 누르면 두 배치도와 차이를 볼 수 있어요. 위치와 크기는 각각 3mm까지 모두 인정해요. 지정된 색상만 점수에 반영해요.'));
    const guide=el('details',undefined,'positionGuide');
    guide.append(el('summary','부분 점수는 어떻게 계산하나요?'),
      el('p','위치는 가로와 세로 중 더 큰 차이로, 크기는 너비와 높이 중 더 큰 차이로 계산해요. 모양과 위치, 크기를 따로 평가해요.'));
    const grid=el('div',undefined,'tolerance');
    for(const [limit,part] of [['3mm 이내','100%'],['5mm 이내','90%'],['10mm 이내','70%'],['15mm 이내','40%'],['15mm 초과','0%']]){
      const span=el('span',limit);span.append(el('b',part));grid.append(span);
    }
    guide.append(grid,el('p','그림은 원본과 잘라낸 부분을 비교해요. 일반 도형으로 작성한 도식도 문구와 배치 점수를 받을 수 있어요. SmartArt와 애니메이션은 실제 기능을 사용해야 해요.'));
    comparison.append(guide);
    if(result.sizeDiff)comparison.append(el('p','두 문서의 슬라이드 크기가 달라요. 크기를 맞춘 뒤 비교하세요.'));
    for(const row of result.comparison){
      const d=el('details'),ul=el('ul');
      d.append(el('summary',row.n+'번 · 위치 비교 '+row.positions+'개 · 색상 비교 '+row.colors+'개 · 확인할 항목 '+(row.lines.length+row.extra)+'개'));
      const maps=el('div',undefined,'layoutPair'),canvases=[];
      for(const title of ['모범답안 배치','내 답안 배치']){
        const fig=el('figure'),canvas=el('canvas');canvas.width=576;canvas.height=400;
        canvas.setAttribute('role','img');canvas.setAttribute('aria-label',row.n+'번 슬라이드 '+title);
        canvases.push(canvas);fig.append(el('figcaption',title),canvas);maps.append(fig);
      }
      const overlap=result.drawComparison(row,result.dimensions,...canvases);
      d.append(maps,el('p','개체 영역 겹침 '+overlap+'% · 마스터와 글자를 생략한 간략한 배치도예요. 겹침 비율은 참고용이에요.'));
      if(row.extra)ul.append(el('li','학생 답안에서 대응하지 못한 개체 '+row.extra+'개'));
      for(const s of row.lines)ul.append(el('li',s));
      if(!ul.childElementCount)ul.append(el('li','비교 가능한 항목에서 차이를 찾지 못했어요.'));
      d.append(ul);comparison.append(d);
    }
    root.before(comparison);
  }
  scores();filter('all');results.hidden=false;
  results.focus({preventScroll:true});results.scrollIntoView({block:'start'});
}
$('#grade').onclick=async()=>{
  if(!answer||!item||busy)return;
  clear();busy=true;
  const lock=$$('[data-sub],[data-round],#grade,#drop');
  lock.forEach(b=>b.disabled=true);
  status.textContent='이 기기에서 답안을 확인하고 있어요…';
  try{
    const engine=await subjects[sub].load();
    const legacy=sub==='hangul'&&await engine.isHwp(answer);
    const doc=legacy?await engine.parseHwp(answer):await unpack(answer);
    result=await engine.grade(doc,item,data.get(sub));
    tick();deadline=null;tick();
    status.textContent='';render();
  }catch(err){
    clear();
    status.textContent=/^[가-힣0-9]/.test(err.message)?err.message:'파일을 분석하지 못했어요. 최신 엣지나 크롬에서 원본 프로그램으로 다시 저장한 파일을 선택해 주세요.';
    status.focus();
  }finally{busy=false;lock.forEach(b=>b.disabled=false)}
};
load();
