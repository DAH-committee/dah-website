// ci.js — CI(브랜드 아이덴티티) 기본 콘텐츠 + 데이터 형태 계약 (26_CI_PAGE, 32_REBRAND W1-1)
// ci 단일 문서(DB body, 코드쉐어링·나노디그리와 동일 singleton 패턴) 미설정 시 폴백 겸 시드.
// 텍스트·색상값은 전부 CI.md(브랜드 아이덴티티 최종본) 원문 기준 — 임의 창작 금지.
// 이미지·다운로드 슬롯은 /ci/ 정적 경로 — 파일 부재 시 페이지가 플레이스홀더·비활성 처리.
//
// body 형태 계약 (어드민 CIAdmin 저장 · 공개 /about/ci 렌더 공용):
//   intro         : string                       — CI의 의미 (CI.md 1.1 + 2.1)
//   symbol        : url|null                      — 대표 심벌 이미지 (의미 섹션)
//   downloads     : [{ label, url }]              — 매뉴얼(PDF)·JPG·AI. url=/ci/ 정적 경로|null
//   elements      : [{ title, text, image }]      — 구성요소별 의미(D·A·H). image=url|null
//   logoGuide     : [{ title, image, bg }]        — 단색 4버전. bg=미리보기 배경 hex(CI.md 색)
//   logoGuideNote : string                        — 로고 색상 사용 규정 요약 (CI.md 3.1·3.3)
//   signatures    : [{ title, image }]            — 시그니처(가로형·세로형·심벌 단독)
//   colors        : [{ name, hex, use }]          — 전용색상 칩(이름·HEX·용도)
//   colorsNote    : string                        — 색상 전략 (CI.md 4.1)
//   motif         : url|null                      — 그래픽모티브 이미지
//   motifNote     : string                        — 모티브/로고 구분 (CI.md 6장)
//   slogan        : string                        — 대표 슬로건 (CI.md 8.1)
//   sloganNote    : string                        — 슬로건 설명 (CI.md 8.1)
export const ci = {
  intro:
    'D와 A와 H 세 글자를 같은 두께의 선으로 그린 워드마크입니다. 반타원과 사다리꼴과 기둥이 서로를 지나며 DAH를 이루고 보라색으로 디지털과 예술과 인문의 연결을 강조합니다.\n\n서로를 읽고 다정하게 답하는 디지털인문예술전공을 상징합니다.',
  symbol: '/ci/logo-light.svg',
  // 강원디자인진흥원 CI 페이지처럼 매뉴얼과 PNG, AI 세 가지만 둔다
  downloads: [
    { label: '매뉴얼 다운로드', url: '/ci/downloads/dah-ci-manual.pdf' },
    { label: 'PNG 다운로드', url: '/ci/downloads/dah-ci-png.zip' },
    { label: 'AI 다운로드', url: '/ci/downloads/dah-ci.ai' },
  ],
  elements: [
    { title: 'D 열린 곡선', text: '디지털과 디자인을 나타냅니다. 먼저 듣고 열어 두며 안으로 초대하는 구조입니다.', image: null },
    { title: 'A 상승하는 삼각', text: '예술과 AI를 나타냅니다. 흩어진 데이터와 생각을 새로운 가능성으로 바꾸는 방향과 초점입니다.', image: null },
    { title: 'H 연결하는 기둥', text: '인문과 인간을 나타냅니다. 서로 다른 세계 사이에 다리를 놓는 관계와 대화입니다.', image: null },
  ],
  logoGuide: [
    { title: 'Light Logo  #F7F5FC', image: '/ci/logo-light.svg', bg: '#100D18' },
    { title: 'Purple Logo  #815FD7', image: '/ci/logo-purple.svg', bg: '#100D18' },
    { title: 'Dark Logo  #211A31', image: '/ci/logo-dark.svg', bg: '#F7F5FC' },
    { title: 'Deep Dark Logo  #100D18', image: '/ci/logo-deepdark.svg', bg: '#FFFFFF' },
  ],
  logoGuideNote: '',
  signatures: [
    { title: '상하조합', image: '/ci/downloads/dah-signature-koen-vertical.png', bg: '#FFFFFF' },
    { title: '좌우조합', image: '/ci/downloads/dah-signature-koen-horizontal.png', bg: '#FFFFFF' },
  ],
  colors: [
    { group: 'Main Color', name: 'Primary Purple', hex: '#815FD7', use: 'R129 G95 B215' },
    { group: 'Main Color', name: 'Deep Purple Black', hex: '#100D18', use: 'R16 G13 B24' },
    { group: 'Main Color', name: 'Light Purple', hex: '#C8B9F2', use: 'R200 G185 B242' },
    { group: 'Secondary Color', name: 'Mid Purple', hex: '#A286E9', use: 'R162 G134 B233' },
    { group: 'Secondary Color', name: 'Deep Purple', hex: '#6844C4', use: 'R104 G68 B196' },
    { group: 'Secondary Color', name: 'Deep Purple Dark', hex: '#4B2D99', use: 'R75 G45 B153' },
    { group: 'Secondary Color', name: 'Purple Black 2', hex: '#171321', use: 'R23 G19 B33' },
  ],
  colorsNote: '',
  motif: '/ci/motif-a.webp',
  motifs: [
    { title: '그래픽 모티브 A', image: '/ci/motif-a.webp' },
    { title: '그래픽 모티브 B', image: '/ci/motif-b.webp' },
  ],
  motifNote: '워드마크를 응용한 보조 요소입니다. 사인물과 서식과 홍보물에 쓰며 색상과 형태를 늘 같게 유지합니다.',
  slogan: '',
  sloganNote: '',
}
