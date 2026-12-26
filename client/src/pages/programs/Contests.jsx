// /programs/contests — 공모전 목록
// 51_CONTEST_SPLIT: 공모전 1건 = post 1건(= 옛 회차 하나). 이전에는 한 post의 body.editions를
// 풀어 카드를 그렸으나, 이제 목록 응답 자체가 카드 하나에 대응한다.
// 정렬은 서버가 학기 라벨 내림차순으로 내려준다(content-config의 contest orderBy).
import Container from '../../components/layout/Container'
import GlassCard from '../../components/common/GlassCard'
import ImageFrame from '../../components/common/ImageFrame'
import Reveal from '../../components/common/Reveal'
import StateMessage from '../../components/common/StateMessage'
import InlineEditBar from '../../components/content/InlineEditBar'
import { useApi } from '../../hooks/useApi'
import { useTitle } from '../../hooks/useTitle'
import { useLang } from '../../i18n/LangContext'
import { semesterLabelOf } from '../../utils/format'
import { contestSiteUrl } from '../../data/contestLinks'
import { CONTEST_CATEGORY, CONTEST_CATEGORY_ORDER } from '../../data/contestCategory'

const staggerDelay = (index) => (index < 6 ? index * 80 : 0)

// 카드 제목 줄바꿈 — '도서관' 뒤에서 한 번 끊어 기관명과 공모전명이 각각 한 줄에 오게 한다.
// DB 원문은 건드리지 않고 표시만 나눈다(문자열은 그대로, 렌더만 두 덩어리).
// '도서관'이 없거나(포스터 공모전·영문 제목) 뒤에 남는 말이 없으면 한 줄 그대로 둔다.
const LIBRARY = '도서관'
function titleLines(title) {
  const text = String(title ?? '')
  const at = text.indexOf(LIBRARY)
  if (at < 0) return [text]
  const head = text.slice(0, at + LIBRARY.length)
  const tail = text.slice(at + LIBRARY.length).trim()
  return tail ? [head, tail] : [text]
}

function ContestCard({ item, isEn }) {
  const title = (isEn && item.title_en) || item.title_ko || item.title
  // 카드는 [학기 → 제목] 두 줄로만 통일한다. 상세 기간은 카드에 내지 않는다 —
  // 일부 공모전만 날짜를 갖고 있어 카드마다 줄 수가 달라 보이던 문제를 없앤다(기간은 공모전 사이트에서).
  const semester = semesterLabelOf(item)

  const site = contestSiteUrl(item)
  const card = (
    <GlassCard hover={Boolean(site)} className="flex h-full flex-col gap-12 p-12">
      <ImageFrame
        src={item.poster_url}
        alt={`${title} 포스터`}
        ratio="2/3"
        placeholder={item.semester_label || title}
      />
      <div className="flex min-w-0 flex-col gap-4">
        {semester && (
          <p className="font-mono text-caption-m text-text-meta">{semester}</p>
        )}
        <h3 className="min-w-0 text-body-m font-bold leading-snug text-text-pri underline-offset-4 group-hover:underline md:text-body-d">
          {titleLines(title).map((line) => (
            <span key={line} className="block min-w-0">
              {line}
            </span>
          ))}
        </h3>
      </div>
    </GlassCard>
  )
  // 포스터를 누르면 상세 페이지를 거치지 않고 공모전 사이트로 간다. 사이트가 없으면 누를 수 없다
  if (!site) return card
  return (
    <a
      href={site}
      target="_blank"
      rel="noopener noreferrer"
      className="group block h-full"
    >
      {card}
    </a>
  )
}

// 종류별 섹션 — 순서는 포스터 → 장서표 → 기타 고정.
// category가 비어 있는 레거시 행은 기타로 모은다(섹션 밖으로 새어 화면에서 사라지지 않게).
function groupByCategory(items) {
  const buckets = new Map(CONTEST_CATEGORY_ORDER.map((c) => [c, []]))
  for (const item of items) {
    const key = buckets.has(item.category) ? item.category : CONTEST_CATEGORY.ETC
    buckets.get(key).push(item)
  }
  return CONTEST_CATEGORY_ORDER.map((category) => ({
    category,
    items: buckets.get(category),
  })).filter((section) => section.items.length > 0)
}

function Contests() {
  const { lang, t } = useLang()
  useTitle(t('titles.contests'))
  const isEn = lang === 'en'
  // G1.3: 페이지네이션 UI 없는 목록은 전량 요청(서버 기본 12건 상한 회피)
  const { data, loading, error, offline, refetch } = useApi('/content/contest', {
    params: { pageSize: 100 },
  })
  const items = data?.items ?? []
  // 서버가 학기 내림차순으로 내려주므로 섹션 안 순서는 그대로가 최신순이다
  const sections = groupByCategory(items)

  return (
      <Container as="section" className="pb-section-m pt-page-start-m md:pt-page-start-d lg:pb-section-d">
        {/* 목록 화면은 페이지 배너(브레드크럼·eyebrow·중복 제목)를 두지 않는다.
            H1은 문서 구조와 검색 엔진을 위해 유지하되 시각적으로는 카드 목록이 바로 시작한다. */}
        <h1 className="sr-only">{t('titles.contests')}</h1>
        <div className="flex flex-wrap items-center justify-end gap-16">
          <InlineEditBar
            type="contest"
            addTo="/admin/posts/contest/new"
            manageTo="/admin/posts/contest"
          />
        </div>
        {loading ? (
          <StateMessage state="loading">{t('common.loading')}</StateMessage>
        ) : items.length === 0 ? (
          <StateMessage state={error && !offline ? 'error' : 'empty'} onRetry={error && !offline ? refetch : undefined}>
            {error && !offline ? t('common.error') : t('common.empty')}
          </StateMessage>
        ) : (
          <div className="mt-32 flex min-w-0 flex-col gap-48">
            {sections.map((section) => (
              <section key={section.category} className="flex min-w-0 flex-col gap-24">
                <h2 className="min-w-0 text-h2-m font-bold leading-snug text-text-pri md:text-h2-d">
                  {section.category}
                </h2>
                <ul className="grid gap-16 [grid-template-columns:repeat(auto-fill,minmax(min(220px,40vw),1fr))] md:gap-24">
                  {section.items.map((item, index) => (
                    <li key={item.id} className="min-w-0">
                      <Reveal delay={staggerDelay(index)} className="h-full min-w-0">
                        <ContestCard item={item} isEn={isEn} />
                      </Reveal>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </Container>
  )
}

export default Contests
