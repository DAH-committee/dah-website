/**
 * nanodegree.js — 나노디그리 과정 (2026-12-23 한수미 교수 제공 최신 표 기준)
 *
 * 화면은 관리자 저장값(DB)을 먼저 쓰고, 이 값은 서버 응답이 없을 때의 기본값이다.
 * introEn·certEn·programsEn: 정보 증감 없는 영문 대역. 과목명은 curriculum.js nameEn과 일치.
 *
 * @typedef {Object} NanodegreeCourse
 * @property {string} name - 교과목명
 * @property {string} credit - 학점-강의-실습(화면 표시는 contentVisibility.credit을 켰을 때만)
 *
 * @typedef {Object} NanodegreeProgram
 * @property {string} name - 과정명
 * @property {string} criteria - 이수기준 (9학점)
 * @property {string} partner - 유관 기관
 * @property {string} completion - 이수 규칙(수료 조건)
 * @property {NanodegreeCourse[]} courses - 인정 교과목 표
 *
 * @typedef {Object} Nanodegree
 * @property {string} intro
 * @property {string} cert
 * @property {NanodegreeProgram[]} programs
 * @property {string} introEn
 * @property {string} certEn
 * @property {NanodegreeProgram[]} programsEn
 */
export const nanodegree = {
  intro: '디지털인문예술에서는 전공 심화역량 함양과 전공별 현장 실무 중심의 역량 배양을 위하여 운영하는 집중 교육과정인 3개의 나노디그리 과정이 운영되고 있습니다.',
  cert: '각 과정별 인정 교과목 9학점 취득 시 이수증 발급',
  programs: [
    {
      name: 'AI 디자인',
      criteria: '9학점',
      partner: '루아흐 스튜디오',
      completion: '인정교과목 모두 이수하면 수료',
      courses: [
        { name: '디지털 디자인 1', credit: '3-2-2' },
        { name: '서비스 디자인', credit: '3-2-2' },
        { name: 'AI 디자인', credit: '3-2-2' }
      ]
    },
    {
      name: 'UX 디자인',
      criteria: '9학점',
      partner: 'H9',
      completion: '4과목 중 3과목 이수하면 수료',
      courses: [
        { name: 'UX 디자인', credit: '3-2-2' },
        { name: '서비스 디자인', credit: '3-2-2' },
        { name: 'UI 디자인', credit: '3-2-2' },
        { name: '경험 디자인 특강', credit: '3-2-2' }
      ]
    },
    {
      name: 'AI와 길 정보 구축',
      criteria: '9학점',
      partner: '파이미디어',
      completion: '인정교과목 모두 이수하면 수료',
      courses: [
        { name: '도시의 탄생과 인간 삶의 이해', credit: '' },
        { name: '생성형AI와 지역문화데이터', credit: '' },
        { name: '-', credit: '' }
      ]
    }
  ],
  introEn: 'Digital Arts and Humanities runs three nanodegree programs, intensive curricula designed to deepen major competencies and build field-oriented practical skills for each track.',
  certEn: 'A certificate is issued upon earning 9 credits from the recognized courses of each program.',
  programsEn: [
    {
      name: 'AI Design',
      criteria: '9 credits',
      partner: 'Ruach Studio',
      completion: 'Complete all recognized courses to finish',
      courses: [
        { name: 'Digital Design 1', credit: '3-2-2' },
        { name: 'Service Design', credit: '3-2-2' },
        { name: 'AI Design', credit: '3-2-2' }
      ]
    },
    {
      name: 'UX Design',
      criteria: '9 credits',
      partner: 'H9',
      completion: 'Complete 3 of the 4 courses to finish',
      courses: [
        { name: 'UX Design', credit: '3-2-2' },
        { name: 'Service Design', credit: '3-2-2' },
        { name: 'UI Design', credit: '3-2-2' },
        { name: 'Special Topics in Experience Design', credit: '3-2-2' }
      ]
    },
    {
      name: 'AI and Route Information Building',
      criteria: '9 credits',
      partner: 'Pi Media',
      completion: 'Complete all recognized courses to finish',
      courses: [
        { name: 'The Birth of Cities and Understanding Human Life', credit: '' },
        { name: 'Generative AI and Local Culture Data', credit: '' },
        { name: '-', credit: '' }
      ]
    }
  ]
}
