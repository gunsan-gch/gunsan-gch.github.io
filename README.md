# gunsan-gch.github.io
군산여자상업고등학교 입학안내 검색 등록 및 사이트 연결

- `word-practice/` — 실기 연습: 워드프로세서(`index.html`, `#word`로 바로 진입) · ITQ 아래한글 3회차(`hangul.html`, `#hangul`) · ITQ 엑셀 3회차(`excel.html`, `#excel`) · ITQ 한글파워포인트 3회차(`ppt.html`, `#ppt`)

## ITQ 실기 자동채점

[실습실 자동채점 열기](https://gunsan-gch.github.io/word-practice/cbt.html)

- 과목 선택창과 각 ITQ 페이지의 자동채점 링크에서 연다. 예시 경로는 `word-practice/cbt.html?subject=ppt&round=B`이다.
- 최신 Edge 또는 Chrome에서 PPTX, XLSX, HWPX의 XML을 읽어 A·B·C형을 연습한다. 답안은 전송하거나 저장하지 않는다. HWP는 HWPX로 변환한 뒤 사용한다.
- 결과는 학교 연습용이다. 항목별 자동 확인과 직접 확인을 합산하며, 미확인 점수는 별도 표시한다. 엑셀 수식을 실행하지 않는다.
- 모범 PPTX를 추가하면 같은 개체의 2mm 초과 위치·크기 차이와 직접 지정한 RGB 채우기 차이를 점수와 별개로 표시한다.
- 문제를 교체할 때 과목별 연습 페이지의 문제 데이터와 `cbt-과목.json`, 문제지 및 출력 예시 경로를 함께 검토한다. 채점 규칙은 `cbt-과목.js`에 있다.
