// closingDeck2026_2.js: 2026-2 종강총회 & 시상식 발표(/closing-2026-2) 전용 데이터.
//
// 화면 엔진은 전공 나침반(MajorCompassExperience)과 같은 방식을 쓰고, 문구와 수상작만 여기에 둔다.
// 수상작 이미지는 수상작 발표 카드(1080x1440)에서 작품 영역만 잘라 WebP로 넣었다.
// 포스터 최우수작(poster-1)은 실제 전시에 쓴 최종 포스터(2026. 11. 26. 수정본)를 1600px로 줄여 썼다.

const IMG = '/images/closing-2026-2'

export const closingEvent = {
  eyebrow: '2026학년도 2학기',
  major: '디지털인문예술전공',
  title: '종강총회 & 시상식',
  date: '2026년 12월 3일 (목) 18:00',
  venue: 'C.square Blue',
}

// 목차는 1학기 덱과 같이 진행 순서만 적는다. 함께한 분들은 운영위원회 소개에 이어 보여준다.
export const closingContents = [
  '운영위원회 소개',
  '2026 기록',
  '2026-2 전시회 제작 기록',
  '학과 소개',
  '교수님 말씀',
  '장서표 디자인 공모전 시상',
  '전시회 포스터 공모전 시상',
  'HUSS 공모전 단체사진',
  '프로젝트 전시회 시상식',
  '단체사진 촬영',
]

// 2026 애뉴얼 리포트(/annual-report)에 적힌 숫자만 옮긴다. 원천은 annualContent.js의
// exhibitionGrowth(전년 대비 증가), contests262(출품), searchSummary, instaCompare,
// 학생 성과 장 제목(26건), AnnualPages의 캐릭터 공모전 출품(9점).
// 숫자를 고치려면 리포트 쪽을 먼저 고치고 여기를 맞춘다. 리포트에 없는 합계는 만들지 않는다.
export const closingAnnual = {
  exhibition: {
    label: 'Annual Report 2026',
    title: '2026 프로젝트 전시회 성장',
    metrics: [
      { value: '+13.7%', label: '연간 전시 작품', note: '131점에서 149점' },
      { value: '+9.3%', label: '연간 접수', note: '150건에서 164건' },
      { value: '+43.0%', label: '2학기 다른 전공 참여 학생', note: '79명에서 113명' },
      { value: '+8.8%', label: '2학기 접수', note: '68건에서 74건' },
      { value: '+13.3%', label: '2학기 작품', note: '60점에서 68점' },
      { value: '+13.6%', label: '2학기 참여 학생', note: '132명에서 150명' },
    ],
    footnote: '1학기 작품 71점에서 81점 (+14.1%), 참여 학생 151명에서 170명 (+12.6%)',
    source: '2025년 대비. 출처: 디지털인문예술전공, 2026 애뉴얼 리포트',
  },
  digital: {
    label: 'Annual Report 2026',
    title: '2026 공모전과 전공 기록',
    metrics: [
      { value: '9점', label: '신규 캐릭터 공모전 출품', note: '1학기' },
      { value: '46점', label: '장서표 디자인 공모전 출품', note: '2학기 동해시립도서관' },
      { value: '20점', label: '전시회 포스터 공모전 출품', note: '2학기 BEYOND THE KNOWN' },
      { value: '26건', label: '2026 학생 성과', note: '전공 웹사이트 학생 성과 메뉴' },
      { value: '15,280회', label: '전공 웹사이트 조회수', note: '2026.01.01.~11.29.' },
      { value: '약 2.3배', label: '인스타그램 총 조회', note: '23,325회에서 약 53,700회' },
    ],
    footnote: '',
    source: '출처: 디지털인문예술전공, 2026 애뉴얼 리포트',
  },
}

// 2학기 전시회를 위해 만든 화면과 게시글. 이미지는 실제 화면을 브라우저에서 그대로 캡처했다(1600px JPG).
// 디인예 워크스페이스는 아직 공개 전이라 넣지 않는다.
export const closingBuilt = {
  label: 'Making of 2026-2',
  title: '2026-2 전시회 제작 기록',
  sub: '전시회를 위해 만든 사이트와 폼, 외부 소개 게시글',
  items: [
    { img: `${IMG}/built-1.jpg`, title: '전시 사이트', detail: '전시 소개와 관람 안내를 한곳에' },
    { img: `${IMG}/built-2.jpg`, title: '작품 지도', detail: '과목별 불빛으로 보는 출품작 68점' },
    { img: `${IMG}/built-3.jpg`, title: '접수와 작품 제출 폼', detail: '접수부터 작품 파일 제출까지 한 번에' },
    { img: `${IMG}/built-4.jpg`, title: '종강 총회 신청 폼', detail: '참석과 뒷풀이 신청 28건' },
    { img: `${IMG}/built-5.jpg`, title: '시상 결과 공개', detail: '시상식 현장에서 수상작 바로 반영' },
    { img: `${IMG}/built-6.jpg`, title: '코리아 아트 가이드 게시', detail: '외부 전시 안내 채널에 소개글과 사진 등록' },
  ],
}

// 장서표와 포스터 시상이 끝나면 두 공모전 수상자가 함께 사진을 찍는다.
// 화면에는 두 공모전 수상작 10점을 같은 크기로 모두 띄운다(작품 데이터는 closingShowcases를 그대로 쓴다).
export const closingHussPhoto = {
  label: 'Group Photo',
  title: 'HUSS 공모전 단체사진',
  sub: '인문사회 융합인재양성사업단(L-HUSS)',
  rows: [
    { key: 'bookplate', label: '장서표 디자인 공모전' },
    { key: 'poster', label: '전시회 포스터 공모전' },
  ],
}

export const closingCommittee = {
  mark: '/images/decade/lucid-mark.svg',
  name: '제1대 운영위원회 LUCID',
  lead: '디지털인문예술전공 운영위원회',
  activities: [
    { date: '2026.11.02 ~ 11.13', title: '장서표 디자인 공모전', detail: '동해시립도서관' },
    { date: '2026.11.02 ~ 11.13', title: '전시회 포스터 공모전', detail: '제19회 프로젝트 전시회 포스터' },
    { date: '2026.11.18', title: '전공박람회', detail: '전공 소개와 홍보' },
    { date: '2026.12.01 ~ 12.03', title: '제19회 프로젝트 전시회', detail: 'One Star per House\n일송기념도서관 4층 C.Square' },
  ],
}

// 교수님 말씀 앞 학과 소개 영상. 한수미 교수님이 만든 소개 영상(sumihan.github.io)의 mp4를 슬라이드 안에서 바로 재생한다.
export const closingDept = {
  label: 'Department',
  title: '학과 소개',
  video: 'https://sumihan.github.io/DAE_at_Hallym_University/dah-major-fair.mp4',
}

export const closingPartners = {
  sponsors: ['HUSS X 디지털인문예술', 'SW중심대학사업단', '디지털인문학연구소'],
}

// 시상 화면은 자리를 먼저 고정하고 장려상, 우수상, 최우수상 순서로 공개한다.
// reveal: 몇 번째 단계에서 공개되는지(1부터). 자리 순서는 배열 순서 그대로다.
export const closingShowcases = {
  bookplate: {
    label: 'Showcase',
    title: '장서표 디자인 공모전 시상',
    sub: '동해시립도서관 장서표 디자인 공모전',
    works: [
      { rank: '최우수상', reveal: 3, title: '동해를 읽다', names: '여동규', ids: '20237047', major: '디지털인문예술전공', img: `${IMG}/bookplate-1.webp` },
      { rank: '우수상', reveal: 2, title: '도서관에서 꿈꾸다', names: '박서영', ids: '20231035', major: '디지털미디어콘텐츠전공', img: `${IMG}/bookplate-2.webp` },
      { rank: '우수상', reveal: 2, title: '솔아래, 바다 위에서', names: '박채빈', ids: '20266616', major: '미래융합스쿨', img: `${IMG}/bookplate-3.webp` },
      { rank: '우수상', reveal: 2, title: '해뜨는 서가', names: '김율', ids: '20232316', major: '노인복지학과', img: `${IMG}/bookplate-4.webp` },
      { rank: '장려상', reveal: 1, title: '산과 바다 사이,\n책으로 여는 동해', names: '전수현, 김승찬, 배재현', ids: '20212750, 20222713, 20222723', major: '법학과', img: `${IMG}/bookplate-5.webp` },
    ],
  },
  poster: {
    label: 'Showcase',
    title: '전시회 포스터 공모전 시상',
    sub: '제19회 프로젝트 전시회 포스터 공모전',
    works: [
      { rank: '최우수상', reveal: 3, title: 'One Star per\u00a0House', names: '주현호', ids: '20222583', major: '디지털인문예술전공', img: `${IMG}/poster-1.webp` },
      { rank: '우수상', reveal: 2, title: '같은 불빛, 다른 별자리', names: '이효성', ids: '20232568', major: '디지털미디어콘텐츠전공', img: `${IMG}/poster-2.webp` },
      { rank: '우수상', reveal: 2, title: '발현(EMERGENCE)', names: '여동규', ids: '20237047', major: '디지털인문예술전공', img: `${IMG}/poster-3.webp` },
      { rank: '우수상', reveal: 2, title: '아는 것 너머', names: '박채빈', ids: '20266616', major: '미래융합스쿨', img: `${IMG}/poster-4.webp` },
      { rank: '장려상', reveal: 1, title: '별의 경계를 이어', names: '홍유채', ids: '20242590', major: '디지털미디어콘텐츠전공', img: `${IMG}/poster-5.webp` },
    ],
  },
}

export const closingExhibition = {
  label: 'DAH EXHIBITION AWARD',
  title: '프로젝트 전시회 시상식',
  exhibition: '제19회 프로젝트 전시회',
  exhibitionTitle: 'One Star per House',
  counts: '최우수상 1팀, 우수상 13팀',
  poster: `${IMG}/exhibition-poster.webp`,
  awardsUrl: 'https://26-2-dah-exhibition.vercel.app/',
  button: '전시 사이트 열기',
}

export const closingThanks = {
  label: 'Thank you',
  title: '감사합니다',
  afterLabel: '뒷풀이 장소',
  afterPlace: '삽자루 든 돼지',
}
