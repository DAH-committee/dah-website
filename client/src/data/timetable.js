/**
 * timetable.js: 2027학년도 1학기 전공 수업 시간표
 *
 * 원본은 운영위원회가 만든 "한눈에 보기" 시간표 이미지다. 시작 시각은 이미지의 시간 눈금에서 읽었고,
 * 끝 시각은 칸의 길이에서 읽은 값이라 격자 위치를 잡는 데만 쓴다. 화면 글자는 시작 시각만 보인다.
 *
 * @typedef {Object} TimetableClass
 * @property {'mon'|'tue'|'wed'|'thu'|'fri'} day
 * @property {'7105'|'blue'|'online'} room - 7105, C.Square Blue, 온라인(두 열을 모두 쓴다)
 * @property {string} start - 'HH:MM'
 * @property {string} end - 'HH:MM' (칸 길이용)
 * @property {'enter'|'design'|'ai'|'odyssey'} track
 * @property {string} ko
 * @property {string} en
 * @property {string} prof - 담당 교수. 비어 있으면 표시하지 않는다
 * @property {number|null} level - 수준(1~4). 오디세이세미나는 null
 */

export const TIMETABLE_SEMESTER = '2027-1'

export const timetableDays = [
  { key: 'mon', ko: '월', en: 'Mon', minutes: 100 },
  { key: 'tue', ko: '화', en: 'Tue', minutes: 90 },
  { key: 'wed', ko: '수', en: 'Wed', minutes: 50 },
  { key: 'thu', ko: '목', en: 'Thu', minutes: 90 },
  { key: 'fri', ko: '금', en: 'Fri', minutes: 50 },
]

export const timetableRooms = [
  { key: '7105', ko: '7105', en: '7105' },
  { key: 'blue', ko: 'C.Square Blue', en: 'C.Square Blue' },
]

// 범례와 칸 색. 보라 단계 셋과 무채색 하나로만 가른다.
export const timetableTracks = [
  { key: 'enter', labelKey: 'tracks.track-3', ko: '엔터컬쳐 트랙', en: 'Enter-Culture Track' },
  { key: 'design', labelKey: 'tracks.track-1', ko: '디자인 트랙', en: 'Design Track' },
  { key: 'ai', labelKey: 'tracks.track-2', ko: 'AI 트랙', en: 'AI Track' },
  { key: 'odyssey', labelKey: null, ko: '오디세이세미나', en: 'Odyssey Seminar' },
]

export const timetableClasses = [
  // 월 (100분 수업)
  { day: 'mon', room: '7105', start: '11:00', end: '12:50', track: 'enter', ko: 'K-컬처와 지역콘텐츠', en: 'K-Culture and Local Content', prof: '서주희', level: 3 },
  { day: 'mon', room: '7105', start: '13:00', end: '14:50', track: 'enter', ko: '엔터컬처의 생태계', en: 'Entertainment Culture Ecosystem', prof: '유인선', level: 1 },
  { day: 'mon', room: '7105', start: '15:00', end: '17:50', track: 'design', ko: '엔터컬처 콘텐츠 디자인', en: 'Entertainment Culture Content Design', prof: '추후 안내', level: 3 },
  { day: 'mon', room: 'blue', start: '11:00', end: '12:50', track: 'ai', ko: 'AI 서비스와 오디언스 분석', en: 'AI Services and Audience Analytics', prof: '송한나', level: 3 },
  { day: 'mon', room: 'blue', start: '13:00', end: '14:50', track: 'design', ko: 'UX 디자인', en: 'UX Design', prof: '김성우', level: 2 },
  { day: 'mon', room: 'blue', start: '15:00', end: '16:50', track: 'enter', ko: '엔터컬처 비즈니스', en: 'Entertainment Culture Business', prof: '송한나', level: 2 },
  { day: 'mon', room: 'blue', start: '17:00', end: '17:50', track: 'odyssey', ko: '오디세이세미나 1', en: 'Odyssey Seminar 1', prof: '유인선 팀티칭', level: null },

  // 화 (75분 수업)
  { day: 'tue', room: '7105', start: '09:00', end: '10:30', track: 'ai', ko: 'AI 활용 업무 혁신', en: 'AI-Driven Work Innovation', prof: '김슬기', level: 1 },
  { day: 'tue', room: '7105', start: '10:30', end: '12:00', track: 'ai', ko: 'AI 활용 리서치 1', en: 'AI-Driven Research 1', prof: '한수미', level: 3 },
  { day: 'tue', room: '7105', start: '13:30', end: '15:00', track: 'enter', ko: 'AI 스토리텔링', en: 'AI Storytelling', prof: '김지현', level: 2 },
  { day: 'tue', room: 'blue', start: '14:00', end: '17:45', track: 'design', ko: '디지털 디자인 1', en: 'Digital Design 1', prof: '신동주', level: 1 },

  // 수 (50분 수업)
  { day: 'wed', room: '7105', start: '11:00', end: '11:50', track: 'enter', ko: 'K-컬처와 지역콘텐츠', en: 'K-Culture and Local Content', prof: '서주희', level: 3 },
  { day: 'wed', room: '7105', start: '13:00', end: '13:50', track: 'enter', ko: '엔터컬처의 생태계', en: 'Entertainment Culture Ecosystem', prof: '유인선', level: 1 },
  { day: 'wed', room: 'blue', start: '11:00', end: '11:50', track: 'ai', ko: 'AI 서비스와 오디언스 분석', en: 'AI Services and Audience Analytics', prof: '송한나', level: 3 },
  { day: 'wed', room: 'blue', start: '13:00', end: '13:50', track: 'design', ko: 'UX 디자인', en: 'UX Design', prof: '김성우', level: 2 },
  { day: 'wed', room: 'blue', start: '15:00', end: '15:50', track: 'enter', ko: '엔터컬처 비즈니스', en: 'Entertainment Culture Business', prof: '송한나', level: 2 },
  { day: 'wed', room: 'online', start: '17:00', end: '17:50', track: 'odyssey', ko: '오디세이세미나 2', en: 'Odyssey Seminar 2', prof: '', level: null },

  // 목 (75분 수업)
  { day: 'thu', room: '7105', start: '09:00', end: '10:30', track: 'ai', ko: 'AI 활용 업무 혁신', en: 'AI-Driven Work Innovation', prof: '김슬기', level: 1 },
  { day: 'thu', room: '7105', start: '10:30', end: '12:00', track: 'ai', ko: 'AI 활용 리서치 1', en: 'AI-Driven Research 1', prof: '한수미', level: 3 },
  { day: 'thu', room: '7105', start: '13:30', end: '15:00', track: 'enter', ko: 'AI 스토리텔링', en: 'AI Storytelling', prof: '김지현', level: 2 },

  // 금 (50분 수업)
  { day: 'fri', room: '7105', start: '17:00', end: '17:50', track: 'odyssey', ko: '오디세이세미나 3', en: 'Odyssey Seminar 3', prof: '한수미', level: null },
  { day: 'fri', room: 'blue', start: '11:00', end: '14:50', track: 'design', ko: '데이터 중심 디자인', en: 'Data-Driven Design', prof: '이은솔', level: 3 },
]
