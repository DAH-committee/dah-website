import PageBanner from '../components/layout/PageBanner'
import { ABOUT_COPY } from '../data/aboutCopy'
import Container from '../components/layout/Container'
import Reveal from '../components/common/Reveal'
import { useTitle } from '../hooks/useTitle'
import { useApi } from '../hooks/useApi'
import { EditPencil } from '../components/content/EditControls'
import { useLang } from '../i18n/LangContext'
import { history } from '../data/history'
import { motion } from '../styles/tokens'

// About (10_IA_V2 /about) — 개요 + 미션·비전 + 연혁 타임라인
// G12: 단조로운 텍스트 나열 → 리드 문단(크게, 행간 1.8, 최대 폭 720) + 소섹션 위계로 재배치.
//      새 콘텐츠 창작 없음 — 기존 원문 텍스트 재배치만.
// G16: 고정 페이지 영문 원고 — 국문 원문의 정보를 늘리거나 줄이지 않은 대역.
// KR 원문은 source_content.md 이관본 그대로(교정 제외 대상).
export { ABOUT_COPY }

const VISION_EN = 'Becoming an AI Solopreneur'

// 원문은 한 글자도 바꾸지 않고, 지정 구절만 <strong>으로 감싸 위계만 준다.
// 문자열을 자르지 않고 split의 캡처 그룹으로 나누므로 원문 순서·문자가 그대로 보존된다.
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function Highlight({ text, keywords = [] }) {
  if (!text || keywords.length === 0) return text
  const parts = text.split(new RegExp(`(${keywords.map(escapeRe).join('|')})`, 'g'))
  return parts.map((part, i) =>
    keywords.includes(part) ? (
      <strong key={i} className="font-semibold text-text-pri">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

// 레퍼런스 이식분: 큰 밑줄 헤딩 + What/Why 좌우 지그재그.
// 색·폰트는 우리 토큰 그대로 — 레퍼런스의 흰 배경·검정 텍스트는 가져오지 않는다.
// 밑줄은 CI 4.5 1단계 강조색(Primary Purple) 2px 한 줄로만 쓴다(면적 최소).
function SectionHeading({ children }) {
  return (
    <h2 className="inline-block border-b-2 border-purple-primary pb-12 text-h1-m font-extrabold leading-tight tracking-display text-text-pri md:text-h1-d">
      {children}
    </h2>
  )
}

// 지정 문구가 있을 때만 데스크톱에서 의도적으로 줄을 나눈다.
// 모바일·태블릿은 폭에 따라 자연스럽게 흐르고, 관리자가 문구를 바꾸면 강제 개행도 사라진다.
function DesktopPhraseBreak({ text, phrase }) {
  const marker = ` ${phrase}`
  const index = String(text || '').indexOf(marker)
  if (index < 0) return text
  return (
    <>
      {text.slice(0, index)}
      <br className="hidden xl:block" />
      <span className="xl:hidden"> </span>
      {text.slice(index + 1)}
    </>
  )
}

// 인재상 아이콘 3종: 48×48 공통 그리드에 맞춰 직접 그린 전용 SVG다.
// 복잡한 교차선과 외부 아이콘 의존성을 없애고, 2px 단선·라운드 마감·정사각 비율을 공유한다.
const visionIconProps = {
  viewBox: '0 0 48 48',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '2',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
  className: 'h-48 w-48 shrink-0 text-text-sec',
}

// Career Ready: 한 사람과 위로 열린 세 방향의 발상.
function IconLeader() {
  return (
    <svg {...visionIconProps}>
      <circle cx="24" cy="16" r="5" />
      <path d="M13 39c.8-8 4.8-12 11-12s10.2 4 11 12" />
      <path d="M24 7V3.5" />
      <path d="m15.5 9.5-2.7-2.7" />
      <path d="m32.5 9.5 2.7-2.7" />
    </svg>
  )
}

// AI Ready: 칩 하나와 사방으로 이어지는 단자.
function IconAi() {
  return (
    <svg {...visionIconProps}>
      <rect x="13" y="13" width="22" height="22" rx="4" />
      <rect x="20" y="20" width="8" height="8" rx="1" />
      <path d="M19 13V6M29 13V6M19 42v-7M29 42v-7M13 19H6M13 29H6M42 19h-7M42 29h-7" />
    </svg>
  )
}

// Change Ready: 세계를 감싸며 이어지는 두 개의 순환 흐름.
function IconEcosystem() {
  return (
    <svg {...visionIconProps}>
      <circle cx="24" cy="24" r="10.5" />
      <path d="M13.5 24h21" />
      <path d="M24 13.5c3.4 3 5.1 6.5 5.1 10.5S27.4 31.5 24 34.5c-3.4-3-5.1-6.5-5.1-10.5S20.6 16.5 24 13.5Z" />
      <path d="M8.2 18.2A17 17 0 0 1 36.5 9.7" />
      <path d="m33.4 6.8 3.1 2.9 3.6-2" />
      <path d="M39.8 29.8A17 17 0 0 1 11.5 38.3" />
      <path d="m14.6 41.2-3.1-2.9-3.6 2" />
    </svg>
  )
}

const VISION_ICONS = [IconLeader, IconAi, IconEcosystem]

// 리플렛의 전공 구성 도형: 디자인, 엔터컬처, AI 원 3개가 서로 겹친다.
const FIELDS = [
  { x: 96, en: 'Design', ko: '디자인' },
  { x: 256, en: 'EnterCulture', ko: '엔터컬처' },
  { x: 416, en: 'AI', ko: '인공지능' },
]

function FieldCircles({ lang }) {
  const [design, culture, ai] = FIELDS
  return (
    <svg
      viewBox="0 0 512 192"
      role="img"
      aria-label={FIELDS.map((f) => (lang === 'en' ? f.en : f.ko)).join(', ')}
      className="block h-auto w-full"
    >
      <circle cx={culture.x} cy="96" r="95" className="fill-purple-primary" />
      {[design, ai].map((f) => (
        <circle key={f.en} cx={f.x} cy="96" r="95" fill="none" strokeWidth="1.5" className="stroke-text-pri" />
      ))}
      {FIELDS.map((f) => (
        <g key={f.en} textAnchor="middle" className="fill-text-pri">
          <text x={f.x} y={lang === 'en' ? 102 : 94} fontSize="18" fontWeight="700">
            {f.en}
          </text>
          {lang !== 'en' && (
            <text x={f.x} y="117" fontSize="14">
              {f.ko}
            </text>
          )}
        </g>
      ))}
    </svg>
  )
}

// About 전용 조각 — 연혁 타임라인 (수직: 좌측 헤어라인 세로선 + 좌 mono 날짜 + 우 내용)
function HistoryTimeline({ items, lang }) {
  if (items.length === 0) return null
  return (
    <ol className="border-l border-border-subtle">
      {items.map((item) => (
        <li
          key={`${item.date}-${item.text}`}
          className="pb-40 pl-24 last:pb-0 md:flex md:items-baseline md:gap-40 md:pl-40"
        >
          <time className="font-mono text-small-m text-text-meta md:w-160 md:shrink-0 md:text-small-d">
            {item.date}
          </time>
          <p className="mt-4 text-body-m text-text-pri md:mt-0 md:text-body-d">
            {lang === 'en' ? item.textEn : item.text}
          </p>
        </li>
      ))}
    </ol>
  )
}

function About() {
  const { lang, t } = useLang()
  const settings = useApi('/settings/public')
  useTitle(t('titles.about'))
  const savedCopy = settings.data?.settings?.aboutContent?.[lang]
  const fallbackCopy = ABOUT_COPY[lang] ?? ABOUT_COPY.ko
  const copy = {
    ...fallbackCopy,
    ...(savedCopy && typeof savedCopy === 'object' ? savedCopy : {}),
    vision:
      Array.isArray(savedCopy?.vision) && savedCopy.vision.length > 0
        ? savedCopy.vision
        : fallbackCopy.vision,
  }
  const savedHistory = settings.data?.settings?.aboutHistory
  const historyItems = Array.isArray(savedHistory) && savedHistory.length > 0 ? savedHistory : history

  return (
    <>
      <PageBanner
        titleKo="전공 소개"
        titleEn="ABOUT"
        breadcrumb={[
          { label: t('nav.home'), to: '/' },
          { label: t('nav.people'), to: '/about' },
          { label: t('titles.about'), to: '/about' },
        ]}
        nebulaX="20%"
        nebulaY="30%"
      />

      <div className="pb-section-m md:pb-section-d">
        <Container className="pt-page-start-m md:pt-page-start-d">
          <EditPencil type="settings" to="/admin/about" label="전공 소개/연혁 편집" />
        </Container>
        {/* 01 개요 — What is DAH / Why DAH를 좌우 번갈아 배치. 원문 재배치만이고 문구 추가·삭제 없음 */}
        <Container as="section" className="pt-page-start-m md:pt-page-start-d">
          <Reveal>
          </Reveal>
          {/* 지그재그의 핵심은 제목이 양 끝에 번갈아 붙는 것이다. 2등분 + gap-32면
              본문 컬럼이 592px(가독 폭 520~600 안)이고, What은 제목이 좌측 경계에
              본문이 우측 경계에 각각 딱 맞는다. 가운데는 의도적으로 비운다.
              items-start: 제목(36px)과 본문(17px)의 첫 줄 상단을 맞춘다
              (baseline 정렬이면 글자 크기 차이만큼 본문 첫 줄이 아래로 내려간다). */}
          <Reveal className="mt-40 grid gap-24 md:mt-48 md:grid-cols-2 md:items-start md:gap-32">
            <div className="min-w-0">
              <SectionHeading>What is DAH</SectionHeading>
            </div>
            <p className="min-w-0 text-body-l-m leading-[1.8] text-text-sec md:text-right md:text-body-l-d">
              <Highlight text={copy.what} keywords={copy.whatKeywords} />
            </p>
          </Reveal>
          {/* 지그재그: Why는 제목이 오른쪽 경계에 붙는다. md:text-right가 inline-block인
              제목을 컬럼 우측 끝으로 밀고 밑줄도 함께 따라간다(밑줄은 제목 폭이라).
              모바일은 1열이라 제목이 먼저 오고 좌측 정렬로 되돌아간다(order·text-right 둘 다 md 이상). */}
          <Reveal className="mt-48 grid gap-24 border-t border-border-subtle pt-32 md:mt-64 md:grid-cols-2 md:items-start md:gap-32 md:pt-48">
            <div className="min-w-0 md:order-2 md:text-right">
              <SectionHeading>Why DAH</SectionHeading>
            </div>
            <div className="flex min-w-0 flex-col gap-24 md:order-1">
              <p className="text-h3-m font-medium leading-snug text-text-pri md:text-h3-d">
                <DesktopPhraseBreak text={copy.whyStatement} phrase="가치를" />
              </p>
              <p className="text-body-l-m leading-[1.8] text-text-sec md:text-body-l-d">
                <Highlight text={copy.whyLead} keywords={copy.whyKeywords} />
              </p>
            </div>
          </Reveal>
        </Container>

        {/* 02 비전과 인재상 */}
        <Container as="section" className="pt-section-m md:pt-section-d">
          <Reveal>
            <div className="mt-32 grid gap-32 md:mt-40 md:grid-cols-2 md:items-center">
              <div className="min-w-0">
                <p className="text-small-m font-semibold text-text-sec md:text-small-d">{lang === 'en' ? 'Vision' : '비전'}</p>
                <h2 className="mt-16 text-h2-m font-extrabold leading-snug tracking-display text-text-pri md:text-h2-d">
                  {copy.missionKr}
                </h2>
                <p className="mt-24 max-w-lead text-body-l-m leading-[1.8] text-text-sec md:text-body-l-d">{VISION_EN}</p>
              </div>
              <FieldCircles lang={lang} />
            </div>
          </Reveal>

          <div className="mt-32 md:mt-40">
            <p className="text-small-m font-semibold text-text-sec md:text-small-d">{lang === 'en' ? 'Who we educate' : '인재상'}</p>
            <div className="mt-24 grid gap-32 md:grid-cols-3">
              {copy.vision.map((item, i) => {
                const Icon = VISION_ICONS[i]
                return (
                // T2: key는 언어 무관 index — 언어 전환 시 리마운트·재애니메이션 방지
                <Reveal key={i} delay={i < 6 ? i * motion.stagger : 0}>
                  <div className="border-t border-border-subtle pt-24">
                    {/* 같은 그리드로 직접 그린 전용 아이콘 */}
                    {Icon && (
                      <div className="mb-20">
                        <Icon />
                      </div>
                    )}
                    <h3 className="text-h3-m font-bold leading-snug text-text-pri md:text-h3-d">
                      {item.title}
                    </h3>
                    <p className="mt-12 text-body-m leading-relaxed text-text-sec md:text-body-d">
                      {item.desc}
                    </p>
                  </div>
                </Reveal>
                )
              })}
            </div>
          </div>
        </Container>

        {/* 03 연혁 타임라인 — 항목은 언어별(KR: text / EN: textEn) 렌더 */}
        {historyItems.length > 0 && (
          <Container as="section" id="history" className="scroll-mt-header pt-section-m md:pt-section-d">
            <Reveal>
              <div className="flex flex-wrap items-center gap-12">
              </div>
              <h2 className="text-h1-m font-extrabold leading-tight tracking-display text-text-pri md:text-h1-d">
                {t('sections.history')}
              </h2>
            </Reveal>
            <div className="mt-32 md:mt-40">
              {/* K2-7: 최신 연도 최상단(내림차순) — 데이터 원문 순서(오름차순)는 유지, 렌더에서만 정렬 */}
              <HistoryTimeline items={[...historyItems].sort((a, b) => b.date.localeCompare(a.date))} lang={lang} />
            </div>
          </Container>
        )}
      </div>
    </>
  )
}

export default About
