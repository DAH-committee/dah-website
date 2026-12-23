/**
 * tracks.js — 3트랙 + 코드쉐어링 (source_content.md 'DAH 트랙 소개', '코드쉐어링' 절 원문 이관)
 *
 * @typedef {Object} Track
 * @property {string} id - 앵커 id ('track-1'~'track-3')
 * @property {string} no - mono 넘버 (PATTERNS.md P2: 'TRACK 01'~'TRACK 03')
 * @property {string} name - 트랙명
 * @property {string} summary - 요약 (원문 트랙 소개 첫 문장)
 * @property {string[]} keywords - 키워드 3개 (원문 본문에서 추출)
 * @property {string[]} courses - 관련 교과목 (curriculum.js 트랙 매칭과 동일. 공통 과목 제외)
 */
export const tracks = [
  {
    id: 'track-3',
    no: 'TRACK 01',
    name: '엔터컬처 트랙',
    summary: '엔터컬처에 디지털 기술을 더해 콘텐츠를 기획하고 개발합니다.',
    keywords: ['엔터컬처 생태계', 'AI 스토리텔링', 'AI 크리에이터 스튜디오'],
    summaryEn: 'Plans and develops content by adding digital technology to EnterCulture.',
    keywordsEn: ['EnterCulture Ecosystem', 'AI Storytelling', 'AI Creator Studio'],
    courses: [
      '디지털문화콘텐츠마케팅',
      '문화원형과 고전콘텐츠',
      '플랫폼 콘텐츠 기획과 전략',
      '한국문화와 콘텐츠개발',
      '스토리텔링 창작실습',
      'AI 크리에이터 스튜디오 2',
      '게임과 스포테인먼트 콘텐츠',
      '엔터컬처와 K-콘텐츠',
    ],
  },
  {
    id: 'track-1',
    no: 'TRACK 02',
    name: '디자인 트랙',
    summary: '경험 디자인과 AI 디자인을 중심으로 디지털 디자인 기초를 다집니다.',
    keywords: ['UX 디자인', '사회혁신디자인', '엔터컬처 콘텐츠 디자인'],
    // H4.3 EN 대역
    summaryEn: 'Builds a digital design foundation centered on experience design and AI design.',
    keywordsEn: ['UX Design', 'Social Innovation Design', 'EnterCulture Content Design'],
    courses: [
      'UX 디자인',
      '디지털 디자인 1',
      '사회혁신디자인',
      '서비스 디자인',
      '디지털 디자인 2',
      '경험 디자인의 고급 과정 1',
      'AI 디자인',
      '디지털 디자인 3',
      '경험 디자인 특강',
      'UI 디자인',
      'AI 중심의 경험 디자인',
    ],
  },
  {
    id: 'track-2',
    no: 'TRACK 03',
    name: 'AI 트랙',
    summary: 'AI를 활용해 연구의 깊이와 범위를 넓히고 이론과 실무를 익힙니다.',
    keywords: ['AI 활용 업무 혁신', 'AI 서비스 기획', 'AI 서비스 이용자 분석'],
    summaryEn: 'Uses AI to deepen and widen research while building theory and practice.',
    keywordsEn: ['AI Work Innovation', 'AI Service Planning', 'AI Service User Analysis'],
    courses: [
      '빅데이터인문학',
      'AI 서비스와 DB',
      '지역혁신연구방법론',
      '공간 인문학',
      '인문데이터마이닝',
      'AI 활용 리서치 2',
      'AI 서비스 기획과 프로토타이핑',
      '생성형AI와 지역문화데이터',
    ],
  },
];

/**
 * 코드쉐어링 안내 (/tracks 페이지 하단 — IA.md 3절, source_content.md '코드쉐어링' 절 원문 이관)
 * @typedef {Object} CodeSharing
 * @property {string} definition - 정의 (원문 그대로)
 * @property {string} note - 유의 사항 (원문 그대로)
 * @property {string[]} steps - 승인 절차 4단계 (원문 '승인과정' 그대로)
 * @property {Array<{ name: string, detail: string }>} types - 코드쉐어링 유형 3종 (원문 그대로)
 * @property {string} substitute - 교과목 대체형 코드쉐어링 값 (원문 그대로)
 * @property {string[]} departments - 학점인정형 인정 학과 18개 (원문 그대로)
 * @property {Array<{ semester: string, code: string, name: string, credit: string, major: string }>} recognizedCourses - 타과교과목 인정형 교과목 14개 (원문 그대로)
 * @property {string[]} graduation - 졸업인증 기준 (원문 그대로)
 */
export const codeSharing = {
  definition:
    '타과 교과목 중 기준에 충족하는 과목에 한해서 디지털인문예술전공의 과목으로 인정하는 시스템을 말한다.',
  // J5: EN 대역(정보 증감 없는 번역)
  definitionEn:
    'A system that recognizes courses from other departments as Digital Arts and Humanities courses, limited to courses that meet the criteria.',
  note: '이미 취득한 학점에 대해서만 가능하며, 졸업 전까지 코드쉐어링 인정원 작성 후 미래융합스쿨 교학팀의 승인을 받아야 인정된다.',
  noteEn:
    'Only credits already earned are eligible. Recognition requires completing the Code Sharing recognition form before graduation and obtaining approval from the Future Convergence School academic team.',
  steps: ['타과 교과목 이수', '학점 취득', '코드쉐어링 인정원 작성', '학과행정실 제출(통합스쿨 교학팀)'],
  stepsEn: [
    'Complete courses in another department',
    'Earn the credits',
    'Fill out the Code Sharing recognition form',
    'Submit to the department office (Integrated School academic team)',
  ],
  types: [
    { name: '교과목 대체형 코드쉐어링 (교과목 1:1 매칭)', detail: '해당 없음' },
    { name: '타과교과목 인정형 코드쉐어링', detail: '아래 교과목을 최대 9학점 이내에서 전공으로 인정합니다.' },
    { name: '학점인정형 코드쉐어링 교과목', detail: '해당 학과의 교과목을 최대 9학점 이내에서 전공으로 인정합니다.' },
  ],
  // 교과목 대체형 코드쉐어링 = 없음 (원문 그대로)
  substitute: '없음',
  substituteEn: 'None',
  // 학점인정형 인정 학과 18개 (원문 그대로, 이 순서)
  departments: [
    '국어국문학전공',
    '철학전공',
    '사학전공',
    '영어영문학과',
    '중국학과',
    '일본학과',
    '러시아학과',
    '소프트웨어학부',
    '데이터사이언스학부',
    '데이터테크전공',
    '임상의학통계전공',
    '디지털금융정보전공',
    '미디어스쿨',
    '언론방송융합미디어전공',
    '디지털미디어콘텐츠전공',
    '글로벌협력전공',
    '인문콘텐츠융합전공',
    'MICE기획경영전공',
  ],
  // 타과교과목 인정형 교과목 14개 (원문 그대로, 이 순서). EN은 고유명사·숫자 동일.
  recognizedCourses: [
    { semester: '2학기', code: '101405', name: '한국어 데이터의 구축과 활용', credit: '3-3-0', major: '국어국문학전공' },
    { semester: '1학기', code: '102419', name: '코퍼스언어학', credit: '3-3-0', major: '영어영문학과' },
    { semester: '1학기', code: '102421', name: '영미문학과 네트워크', credit: '3-3-0', major: '영어영문학과' },
    { semester: '2학기', code: '102416', name: '디지털시대의 영어영문학', credit: '3-3-0', major: '영어영문학과' },
    { semester: '2학기', code: '103531', name: '멀티모달AI중국어', credit: '3-3-0', major: '중국학과' },
    { semester: '2학기', code: '103480', name: '중국옛문인들의삶과예술', credit: '3-3-0', major: '중국학과' },
    { semester: '1학기', code: '714092', name: '사회적 기업가 정신', credit: '3-3-0', major: '스타트업비즈니스전공' },
    { semester: '2학기', code: '600002', name: '자연언어처리', credit: '3-2-2', major: '소프트웨어학부' },
    { semester: '2학기', code: '712006', name: '텍스트마이닝', credit: '3-2-2', major: '데이터사이언스학부' },
    { semester: '1학기', code: '903066', name: '[명저]인공지능시대의인문학적상상력', credit: '3-3-0', major: '자유교양전공' },
    { semester: '1학기', code: '730001', name: '융합캡스톤디자인', credit: '3-3-0', major: '산학연계교육원' },
    { semester: '2학기', code: '730002', name: '글로벌 캡스톤 디자인', credit: '3-2-2', major: '산학연계교육원' },
    { semester: '2학기', code: '504151', name: '로컬프러너십', credit: '3-2-2', major: '스타트업비즈니스전공' },
    { semester: '1,2학기', code: '717046', name: '스타트업 투어링', credit: '3-2-2', major: '스타트업비즈니스전공' },
  ],
  // 졸업인증 기준 (원문 그대로)
  graduation: [
    '필수 수강 과목 없음',
    '복수전공 학점 33학점 이수.',
    '영상문예창작 협동전공 소속 학생이 이미 수강한 영상문예창작 협동전공 교과목은 모두 디지털 인문예술전공 교과 이수 학점으로 인정한다.',
  ],
  // J5: EN 대역(정보 증감 없는 번역)
  graduationEn: [
    'No required courses.',
    'Complete 33 credits in the double major.',
    'For students belonging to the Visual Literary Creative Writing cooperative major, all Visual Literary Creative Writing cooperative major courses they have already taken are recognized as Digital Arts and Humanities course credits.',
  ],
};
