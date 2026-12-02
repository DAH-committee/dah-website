const text = (value) => ({ type: 'text', text: value })
const paragraph = (value) => ({ type: 'paragraph', content: [text(value)] })

// 2026-2 종강총회와 시상식 발표 자료(/closing-2026-2). 전공 나침반처럼 자료실 첫 화면에 고정한다.
export const closingDeckResource = {
  id: 'closing-2026-2',
  date: '2026-12-03',
  org: '전공',
  tag: '종강총회',
  author: '운영위원회 LUCID',
  pinned: true,
  title: '2026-2 디지털인문예술전공 종강총회 및 시상식 발표 자료',
  title_ko: '2026-2 디지털인문예술전공 종강총회 및 시상식 발표 자료',
  title_en: '2026-2 Closing Ceremony and Awards Presentation',
  poster_url: '/images/closing-2026-2/exhibition-poster.webp',
  poster_alt: '제19회 디지털인문예술전공 프로젝트 전시회 One Star per House 포스터',
  body: {
    type: 'doc',
    content: [
      paragraph('2026년 12월 3일 C.square Blue에서 열린 종강총회와 시상식 발표 자료입니다.'),
      paragraph('2026년 기록과 장서표, 전시회 포스터 공모전 시상, 프로젝트 전시회 시상식 순서로 구성했습니다.'),
    ],
  },
  body_en: {
    type: 'doc',
    content: [paragraph('Presentation for the 2026-2 closing assembly and awards ceremony on December 3, 2026.')],
  },
}
