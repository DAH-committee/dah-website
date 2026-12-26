// aboutCopy.js: 전공 소개 기본 문구(관리자 화면 /admin/about에서 저장한 값이 없을 때 쓰는 기본값)
// 2026-2 전공 리플렛 문장을 그대로 옮겼다. About 화면, 관리자 편집 화면, 검색 크롤러용 HTML(빌드 때 자동 추출)이 같은 원본을 쓴다.
// 저장 키는 예전 이름을 유지한다: missionKr = 비전 문장, vision = 인재상 3항목
export const ABOUT_COPY = {
  ko: {
    what: '디지털인문예술은 엔터컬처를 디자인과 AI로 다루는 융합 전공입니다. 엔터컬처 산업에서 무엇(What)을 다룰지 정하고 디자인과 인공지능으로 어떻게(How) 풀지 배웁니다. 기획부터 제작까지 혼자서 해내는 AI 솔로프리너를 목표로 합니다.',
    whyStatement: '디자인 사고와 AI 활용 역량으로 가치를 만드는 AI 솔로프리너 융합인재',
    whyLead: '엔터컬처 산업을 무대로 디자인과 AI를 배웁니다. 수업마다 엔터컬처 프로젝트와 사례를 다룹니다.',
    missionKr: 'AI 시대 엔터컬처 분야의 융합인재를 양성한다',
    whatKeywords: ['디자인', '엔터컬처', 'AI'],
    whyKeywords: ['엔터컬처 산업', '디자인과 AI'],
    vision: [
      { title: 'Career Ready', desc: '모든 교과목을 졸업 후 진로와 연결해 설계합니다.' },
      { title: 'AI Ready', desc: '모든 수업에서 다양한 생성형 AI를 직접 다룹니다.' },
      { title: 'Change Ready', desc: '매 학기 산업 변화를 반영해 교과목을 바꿉니다.' },
    ],
  },
  en: {
    what: 'Digital Arts and Humanities is a convergence major that approaches EnterCulture through design and AI. Students decide what to address in the EnterCulture industry and learn how to solve it with design and artificial intelligence. The goal is to become an AI Solopreneur who can carry a project alone from planning to production.',
    whyStatement: 'AI Solopreneurs who create value through design thinking and AI capability',
    whyLead: 'Students learn design and AI with the EnterCulture industry as their stage. Every class works with EnterCulture projects and cases.',
    missionKr: 'Educating convergence talent for EnterCulture in the age of AI',
    whatKeywords: ['design', 'EnterCulture', 'AI'],
    whyKeywords: ['EnterCulture industry', 'design and AI'],
    vision: [
      { title: 'Career Ready', desc: 'Every course is designed in connection with careers after graduation.' },
      { title: 'AI Ready', desc: 'Every class works hands-on with a range of generative AI.' },
      { title: 'Change Ready', desc: 'Courses are updated every semester to reflect changes in industry.' },
    ],
  },
}
