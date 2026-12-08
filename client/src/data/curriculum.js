/**
 * curriculum.js — 교과목 (J10, 20_PHASE8 사용자 제공 원문 전면 교체)
 *
 * 원문 계약: 학년(year)=수준, credit="학점-강의-실습". 과목명 원문 한 글자 그대로.
 * track: common(공통기초) | track-1(디자인) | track-2(AI) | track-3(엔터컬쳐)
 * semester: 1 | 2
 * nameEn: J5 영문 대역(정보 증감 없는 번역)
 *
 * @typedef {Object} Course
 * @property {('common'|'track-1'|'track-2'|'track-3')} track
 * @property {number} semester
 * @property {number} year
 * @property {string} name
 * @property {string} nameEn
 * @property {string} credit
 */
export const curriculum = [
  // 공통기초 2학기
  { track: 'common', semester: 2, year: 1, name: '디자인 씽킹', nameEn: 'Design Thinking', credit: '3-3-0' },
  { track: 'common', semester: 2, year: 1, name: 'AI 활용 데이터 리터러시', nameEn: 'Data Literacy with AI', credit: '3-3-0' },
  { track: 'common', semester: 2, year: 1, name: '서브컬처 가이드', nameEn: 'Guide to Subculture', credit: '3-3-0' },

  // 디자인 트랙 1학기
  { track: 'track-1', semester: 1, year: 1, name: '디지털 디자인1', nameEn: 'Digital Design 1', credit: '3-2-2' },
  { track: 'track-1', semester: 1, year: 2, name: 'AI디자인', nameEn: 'AI Design', credit: '3-3-0' },
  { track: 'track-1', semester: 1, year: 2, name: 'UX디자인', nameEn: 'UX Design', credit: '3-2-2' },
  { track: 'track-1', semester: 1, year: 3, name: '엔터컬처 콘텐츠 디자인', nameEn: 'Entertainment Culture Content Design', credit: '3-3-0' },
  { track: 'track-1', semester: 1, year: 3, name: '데이터 중심 디자인', nameEn: 'Data-Driven Design', credit: '3-2-2' },
  { track: 'track-1', semester: 1, year: 4, name: '캡스톤디자인:디인예프로젝트', nameEn: 'Capstone Design: DAH Project', credit: '3-3-0' },
  // 디자인 트랙 2학기
  { track: 'track-1', semester: 2, year: 2, name: '디지털 디자인2', nameEn: 'Digital Design 2', credit: '3-2-2' },
  { track: 'track-1', semester: 2, year: 2, name: '서비스 디자인', nameEn: 'Service Design', credit: '3-3-0' },
  { track: 'track-1', semester: 2, year: 2, name: '사회혁신디자인', nameEn: 'Social Innovation Design', credit: '3-3-0' },
  { track: 'track-1', semester: 2, year: 3, name: 'AI 중심의 경험 디자인', nameEn: 'AI-Driven Experience Design', credit: '3-3-0' },
  { track: 'track-1', semester: 2, year: 3, name: 'UI 디자인', nameEn: 'UI Design', credit: '3-2-2' },
  { track: 'track-1', semester: 2, year: 3, name: '경험디자인특강', nameEn: 'Special Topics in Experience Design', credit: '3-3-0' },
  { track: 'track-1', semester: 2, year: 4, name: '캡스톤디자인:디인예프로젝트', nameEn: 'Capstone Design: DAH Project', credit: '3-3-0' },

  // AI 트랙 1학기
  { track: 'track-2', semester: 1, year: 1, name: 'AI 활용 업무 혁신', nameEn: 'AI-Driven Work Innovation', credit: '3-3-0' },
  { track: 'track-2', semester: 1, year: 2, name: 'AI와 엔터컬처데이터', nameEn: 'AI and Entertainment Culture Data', credit: '3-3-0' },
  { track: 'track-2', semester: 1, year: 3, name: 'AI 활용 리서치 1', nameEn: 'AI-Driven Research 1', credit: '3-3-0' },
  { track: 'track-2', semester: 1, year: 3, name: '지역혁신연구방법론', nameEn: 'Research Methods for Regional Innovation', credit: '3-3-0' },
  { track: 'track-2', semester: 1, year: 3, name: 'AI 서비스와 오디언스 분석', nameEn: 'AI Services and Audience Analytics', credit: '3-3-0' },
  { track: 'track-2', semester: 1, year: 4, name: '캡스톤디자인:디인예프로젝트', nameEn: 'Capstone Design: DAH Project', credit: '3-3-0' },
  // AI 트랙 2학기
  { track: 'track-2', semester: 2, year: 2, name: 'AI 서비스와 DB', nameEn: 'AI Services and Databases', credit: '3-3-0' },
  { track: 'track-2', semester: 2, year: 3, name: 'AI 활용 리서치 2', nameEn: 'Research with AI 2', credit: '3-3-0' },
  { track: 'track-2', semester: 2, year: 3, name: 'AI 서비스 기획과 프로토타이핑', nameEn: 'AI Service Planning and Prototyping', credit: '3-3-0' },
  { track: 'track-2', semester: 2, year: 3, name: '생성형AI와 지역문화데이터', nameEn: 'Generative AI and Local Culture Data', credit: '3-3-0' },
  { track: 'track-2', semester: 2, year: 4, name: '캡스톤디자인:디인예프로젝트', nameEn: 'Capstone Design: DAH Project', credit: '3-3-0' },

  // 엔터컬쳐 트랙 1학기
  { track: 'track-3', semester: 1, year: 1, name: '엔터컬처의 생태계', nameEn: 'Entertainment Culture Ecosystem', credit: '3-3-0' },
  { track: 'track-3', semester: 1, year: 2, name: '엔터컬처 비즈니스', nameEn: 'Entertainment Culture Business', credit: '3-3-0' },
  { track: 'track-3', semester: 1, year: 2, name: 'AI 스토리텔링', nameEn: 'AI Storytelling', credit: '3-3-0' },
  { track: 'track-3', semester: 1, year: 3, name: 'AI 크리에이터 스튜디오 1', nameEn: 'AI Creator Studio 1', credit: '3-3-0' },
  { track: 'track-3', semester: 1, year: 3, name: 'K-컬처와 지역콘텐츠', nameEn: 'K-Culture and Local Content', credit: '3-3-0' },
  { track: 'track-3', semester: 1, year: 4, name: '캡스톤디자인:디인예프로젝트', nameEn: 'Capstone Design: DAH Project', credit: '3-3-0' },
  // 엔터컬쳐 트랙 2학기
  { track: 'track-3', semester: 2, year: 2, name: '플랫폼 콘텐츠 기획과 전략', nameEn: 'Platform Content Planning and Strategy', credit: '3-3-0' },
  { track: 'track-3', semester: 2, year: 3, name: 'AI 크리에이터 스튜디오 2', nameEn: 'AI Creator Studio 2', credit: '3-3-0' },
  { track: 'track-3', semester: 2, year: 3, name: '게임과 스포테인먼트 콘텐츠', nameEn: 'Game and Sportainment Content', credit: '3-3-0' },
  { track: 'track-3', semester: 2, year: 3, name: '엔터컬처와 K-콘텐츠', nameEn: 'Enter-Culture and K-Content', credit: '3-3-0' },
  { track: 'track-3', semester: 2, year: 4, name: '캡스톤디자인:디인예프로젝트', nameEn: 'Capstone Design: DAH Project', credit: '3-3-0' },
];
