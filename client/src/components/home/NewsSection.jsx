import Reveal from '../common/Reveal'
import ArrowLink from '../common/ArrowLink'
import NoticeItem from '../common/NoticeItem'
import Container from '../layout/Container'
import { useApi } from '../../hooks/useApi'
import { useLang, KoreanOnlyBadge } from '../../i18n/LangContext'
import { notices } from '../../data/notices'
import { motion } from '../../styles/tokens.js'

// 홈 v2 #6 최신 소식 4건 (10_IA_V2 4절, 타이틀 명사형 "공지사항")
// 공지사항 페이지(/news)와 같은 GET /content/notice에서 읽는다. 관리 화면에서 올린 공지가 그대로 뜬다.
// 서버에 닿지 못하면 useApi의 스냅샷을, 그것도 없으면 src/data/notices 정적 목록을 쓴다.
// 공지 제목은 국문 원문 → /en 미러에서 KoreanOnlyBadge 병기(13_CMS_SPEC 5절 패턴)
const COUNT = 4

// API 게시글 → 홈 목록 행 (공지사항 페이지 toRow와 같은 필드 규칙)
function toItem(post, isEn) {
  return {
    id: post.id,
    date: String(post.date ?? post.created_at ?? '').slice(0, 10),
    tag: post.tag ?? post.org ?? null,
    title: (isEn && post.title_en) || post.title_ko || post.title,
    pinned: Boolean(post.pinned),
    to: `/news/${post.id}`,
  }
}

function NewsSection() {
  const { lang, t } = useLang()
  const isEn = lang === 'en'
  const { data, loading, error, offline } = useApi('/content/notice', { params: { page: 1 } })

  // 서버 응답이 없고 스냅샷도 없을 때만 정적 목록을 쓴다
  const useFallback = !Array.isArray(data?.items) && (offline || Boolean(error))
  let latest = []
  if (useFallback) {
    latest = [...notices].sort((a, b) => b.date.localeCompare(a.date)).slice(0, COUNT)
  } else if (Array.isArray(data?.items)) {
    // 공지사항 페이지처럼 고정 공지를 위로 올린 뒤 앞에서 4건
    latest = data.items
      .map((post) => toItem(post, isEn))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned))
      .slice(0, COUNT)
  }

  if (loading && !latest.length) return null
  if (!latest.length) return null

  return (
    <section className="py-section-m lg:py-section-d">
      <Container>
        <Reveal>
          <div className="mt-24 flex flex-wrap items-center gap-12">
            <h2 className="max-w-2xl text-h1-m font-extrabold leading-snug tracking-display text-text-pri lg:text-h1-d">
              {t('sections.news')}
            </h2>
            <KoreanOnlyBadge />
          </div>
        </Reveal>

        <div className="mt-32 md:mt-40 divide-y divide-border-subtle">
          {latest.map((notice, i) => (
            <Reveal key={notice.id} delay={i < 6 ? i * motion.stagger : 0}>
              <NoticeItem notice={notice} />
            </Reveal>
          ))}
        </div>

        <div className="mt-48">
          <ArrowLink href="/news">{t('actions.viewAll')}</ArrowLink>
        </div>
      </Container>
    </section>
  )
}

export default NewsSection
