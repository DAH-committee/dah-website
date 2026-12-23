/**
 * site.js — 사이트 전역 데이터
 * 원문: client/docs/source_content.md / 구조: client/docs/IA.md 2절
 * 모든 문구는 원문 이관. 원문에 없는 수치·인명·인용 생성 금지.
 *
 * @typedef {Object} SiteLinks
 * @property {string} exhibition - 전시회 외부 링크 (IA.md 명시)
 * @property {string} instagram - 운영위원회 인스타그램 (원문 명시)
 * @property {string} hallym - 한림대학교 홈페이지
 *
 * @typedef {Object} Site
 * @property {string} nameKr - 학과명(한글)
 * @property {string} nameEn - 학과명(영문)
 * @property {number} since - 설립 연도 (원문 연혁: 2017.03.01. 설립)
 * @property {string} address - 소속 (원문: 미래융합스쿨 소속 전공)
 * @property {SiteLinks} links
 */
export const site = {
  nameKr: '디지털인문예술전공',
  nameEn: 'Digital Arts and Humanities',
  since: 2017,
  address: '한림대학교 미래융합스쿨',
  links: {
    exhibition: '/programs/exhibitions', // 최신 전시는 관리자 화면에서 올린 프로젝트 전시회 페이지 맨 위
    instagram: 'https://www.instagram.com/hallym_lucid/',
    hallym: 'https://www.hallym.ac.kr',
  },
};

/**
 * 헤더/푸터 내비게이션 (IA.md 4절 — 메뉴 6개 고정)
 * @typedef {Object} NavItem
 * @property {string} label - 메뉴 라벨(EN)
 * @property {string} to - 내부 라우트 경로
 */
export const nav = [
  { label: 'About', to: '/about' },
  { label: 'Tracks', to: '/tracks' },
  { label: 'People', to: '/people' },
  { label: 'Achievements', to: '/achievements' },
  { label: 'Careers', to: '/careers' },
  { label: 'News', to: '/news' },
];

/**
 * 홈 히어로 (IA.md 2절 #1)
 * subKr, body: 2026-2 전공 리플렛 문장
 * @typedef {Object} HeroCta
 * @property {string} label
 * @property {string} [to] - 내부 라우트 (내부 이동 시)
 * @property {string} [href] - 외부 URL (외부 링크 시)
 * @property {boolean} external
 */
export const hero = {
  eyebrow: 'HALLYM UNIVERSITY SINCE 2017',
  titleEn: ['DIGITAL ARTS', '& HUMANITIES'],
  subKr: '엔터컬처를 디자인과 AI로 다루는 융합 전공',
  // H4.3: EN 대역(정보 증감 없는 번역) — /en 미러에서 히어로 문구 교체용
  subEn: 'A convergence major approaching EnterCulture through design and AI',
  body: '엔터컬처 산업에서 무엇(What)을 다룰지 정하고 디자인과 인공지능으로 어떻게(How) 풀지 배웁니다. 기획부터 제작까지 혼자서 해내는 AI 솔로프리너를 목표로 합니다.',
  bodyEn: 'Decide what to address in the EnterCulture industry and learn how to solve it with design and artificial intelligence. The goal is to become an AI Solopreneur who can carry a project alone from planning to production.',
  ctas: [
    { label: '트랙 살펴보기', to: '/tracks', external: false },
    { label: '전시회 보러가기', to: '/programs/exhibitions', external: false },
  ],
};

/**
 * 홈 뉴스바 (IA.md 2절 #2 — 제18회 전시회 「Against the Flow」)
 * @type {{ label: string, title: string, href: string }}
 */
export const newsbar = {
  label: 'NOW SHOWING',
  title: '전공 프로젝트 전시회',
  href: '/programs/exhibitions',
};

/**
 * 홈 최종 CTA (IA.md 2절 #9)
 * subKr: 2026-2 전공 리플렛 비전 문장
 * @type {{ titleEn: string, subKr: string, ctas: Array<{ label: string, href: string, external: boolean }> }}
 */
export const finalCta = {
  titleEn: "BUILD WHAT'S NEXT.",
  subKr: 'AI 시대 엔터컬처 분야의 융합인재를 양성한다',
  ctas: [
    { label: '전시회', href: '/programs/exhibitions', external: false },
    { label: 'Instagram', href: 'https://www.instagram.com/hallym_lucid/', external: true },
  ],
};
