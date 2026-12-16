// 회차를 오갈 때만 체크를 유지한다. 학생 기록과 채점 데이터는 건드리지 않는다.
(() => {
  const checks = new WeakMap();
  const rows = {
    hangul: r => [
      ['편집 용지', 'F7 → A4 세로(210 × 297mm) · 문서 전체에 적용'],
      ['용지 여백', '왼쪽·오른쪽 11mm / 위·아래·머리말·꼬리말 10mm / 제본 0mm'],
      ['기본 서식', '함초롬바탕 10pt · 검정 · 줄 간격 160% · 양쪽 정렬'],
      ['쪽 나누기', 'Ctrl+Enter로 총 3쪽 준비 · 1쪽에 1·2번, 2쪽에 3·4번, 3쪽에 문서 작성'],
      ['문항 준비', '1번 스타일 이름은 '+({A:'student',B:'internet',C:'festival'})[r]+'. 4번 개체는 묶지 않고, 삽입한 그림은 문서에 포함해 저장해요.']
    ],
    ppt: r => [
      ['슬라이드 크기', '디자인 → 슬라이드 크기 → 사용자 지정 → A4 용지 · 가로'],
      ['슬라이드 순서', '총 6장 · 표지 → 목차 → 텍스트와 동영상 → 표 → 차트 → 도형'],
      ['마스터 제목', '보기 → 슬라이드 마스터에서 2~6번에만 적용 · 돋움 40pt · 흰색 · 가운데 맞춤'],
      ['제목 도형', '직사각형 위에 '+(r==='B'?'대각선 방향의 모서리가 잘린 사각형':'팔각형')+' 배치 · 두 도형 모두 윤곽선 없음'],
      ['하단과 자료', '마스터에 로고1.jpg(회색 투명)와 번호 삽입 · 표지 하단은 생략 · 표지용 그림1.jpg, 목차용 그림'+(r==='A'?'5':'4')+'.jpg, 동영상.wmv 준비']
    ],
    excel: r => [
      ['시트 구성', '제1작업 → 제2작업 → 제3작업 순으로 만들고, 제4작업은 나중에 차트 시트로 맨 뒤에 추가해요.'],
      ['A열 너비', '세 작업 시트의 A열 너비는 1로, 나머지 열은 내용에 맞게 조절해요.'],
      ['기본 서식', '굴림 11pt · 제1작업에서 숫자와 회계 서식은 오른쪽, 나머지는 가운데 정렬해요. 별도 지시가 있으면 그 조건을 따라요.'],
      ['입력 전 확인', '시트를 함께 선택했다면 그룹을 해제하고 제1작업 B4부터 입력해요.'],
      ['이름 정의', '표 입력 후 다음 범위의 이름을 지정해요. '+({A:'H5:H12 → 재고수량',B:'H5:H12 → 관리비용',C:'D5:D12 → 지역'})[r]]
    ],
    word: () => [
      ['파일 준비', '본문 원본 HWP를 열고 다른 이름으로 저장해요.'],
      ['편집 용지', 'F7 → A4 세로(210 × 297mm)'],
      ['용지 여백', '왼쪽·오른쪽 20mm / 위·아래·머리말·꼬리말 10mm / 제본 0mm'],
      ['다단 설정', '쪽 → 다단 설정 → 2단 · 간격 8mm · 구분선 실선 0.12mm']
    ]
  };
  window.showPracticeBasics = (host, subject, round, owner, open = true) => {
    const list = rows[subject](round);
    if(subject!=='word'){
      const ext={ppt:'pptx',excel:'xlsx',hangul:'hwpx'}[subject];
      list.push(['시험용 저장', '내 PC → 문서 → ITQ 폴더에 수험번호-성명.'+ext+' 한 파일로 저장 · 중간 저장은 Ctrl+S']);
    }
    if(!checks.has(owner))checks.set(owner,new Set());
    const selected=checks.get(owner);
    const make=(tag, str)=>{
      const node=document.createElement(tag);
      if(str)node.textContent=str;
      return node;
    };
    const box=make('details'),summary=make('summary'),status=make('span');
    box.className='practiceBasics';
    box.open=open;
    status.setAttribute('aria-live','polite');
    function update(){
      status.textContent=selected.size===list.length?'모두 확인':selected.size+' / '+list.length+' 확인';
    }
    summary.append(make('strong',(subject==='word'?'워드프로세서':round+'형')+' 필수 기초 설정'),status);
    box.append(summary);
    list.forEach(([name,value],i)=>{
      const label=make('label'),input=make('input');
      input.type='checkbox';
      input.checked=selected.has(i);
      input.addEventListener('change',()=>{
        if(input.checked)selected.add(i);
        else selected.delete(i);
        update();
      });
      label.append(input,make('b',name),make('span',value));
      box.append(label);
    });
    update();
    host.replaceChildren(box);
  };
})();
