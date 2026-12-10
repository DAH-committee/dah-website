// /resources — 자료실 (KPC 게시판 문법 + 첨부 다운로드 링크)
// API: GET /content/resource?page=&q= — 정적 폴백 데이터 없음(빈 상태 P6).
import { useRef, useState } from 'react'
import PageBanner from '../components/layout/PageBanner'
import Container from '../components/layout/Container'
import BoardList from '../components/board/BoardList'
import TagFilter from '../components/board/TagFilter'
import InlineEditBar from '../components/content/InlineEditBar'
import { useApi } from '../hooks/useApi'
import { useTitle } from '../hooks/useTitle'
import { useLang } from '../i18n/LangContext'
import { majorCompassResource } from '../data/majorCompass'
import { annualReportResource } from '../data/annualReportResource'
import { closingDeckResource } from '../data/closingDeckResource'

const PAGE_SIZE = 10

const MAJOR_COMPASS = {
  ...majorCompassResource,
  no: '고정',
  to: '/resources/major-compass',
}

const CLOSING_DECK = {
  ...closingDeckResource,
  no: '고정',
  to: '/resources/closing-2026-2',
}

const ANNUAL_REPORT = {
  ...annualReportResource,
  no: '고정',
  to: '/resources/annual-report-2026',
}

function toRow(post, no, isEn) {
  return {
    id: post.id,
    no,
    tag: post.tag ?? null,
    title: (isEn && post.title_en) || post.title_ko || post.title,
    author: post.author ?? null,
    date: post.date ?? (post.created_at ?? '').slice(0, 10) ?? null,
    pinned: Boolean(post.pinned),
    // N1-1: 자료실 행 → 내부 상세 진입(/resources/:id). 첨부·미리보기·다운로드는 상세에서만.
    to: `/resources/${post.id}`,
  }
}

function Resources() {
  const { lang, t } = useLang()
  const isEn = lang === 'en'
  useTitle(t('titles.resources'))
  const [q, setQ] = useState('')
  const [tag, setTag] = useState('전체')
  const [page, setPage] = useState(1)
  // 필터를 걸면 응답에 그 태그만 남으므로, 지금까지 본 태그를 모아 필터 줄이 줄어들지 않게 한다
  const seenTags = useRef(new Set([CLOSING_DECK.tag, ANNUAL_REPORT.tag, MAJOR_COMPASS.tag]))

  const { data, loading, error, offline } = useApi('/content/resource', {
    params: { page, q: q || undefined, tag: tag === '전체' ? undefined : tag },
  })

  ;(data?.items ?? []).forEach((post) => post.tag && seenTags.current.add(post.tag))
  const tagDefs = ['전체', ...seenTags.current].map((value) => ({ value, label: value }))
  const remoteTotal = data?.total ?? 0
  const pageSize = data?.pageSize ?? PAGE_SIZE
  const remoteRows = (data?.items ?? []).map((post, idx) =>
    toRow(post, remoteTotal - (page - 1) * pageSize - idx, isEn)
  )
  // 고정 공개 자료(종강총회 발표, 애뉴얼 리포트, 전공 나침반)는 첫 페이지 맨 위에 둔다
  const fixedRows = page === 1
    ? [CLOSING_DECK, ANNUAL_REPORT, MAJOR_COMPASS].filter(
        (r) => (!q || r.title.includes(q)) && (tag === '전체' || r.tag === tag)
      )
    : []
  const includeCompass = fixedRows.length > 0
  const rows = [...fixedRows.map((r) => (isEn && r.title_en ? { ...r, title: r.title_en } : r)), ...remoteRows]
  // CMS 게시물 수와 페이지네이션은 서버 값만 사용한다. 고정 소개 자료는 첫 페이지의 안내 행이다.
  const total = remoteTotal

  const statusText = loading && !includeCompass
    ? t('common.loading')
    : rows.length === 0
      ? error && !offline
        ? t('common.error')
        : t('common.empty')
      : null

  return (
    <>
      <PageBanner
        titleKo="자료실"
        titleEn="RESOURCES"
        breadcrumb={[{ label: t('nav.home'), to: '/' }, { label: t('titles.resources'), to: '/resources' }]}
        nebulaX="28%"
        nebulaY="22%"
      />
      <Container as="section" className="pb-section-m pt-page-start-m lg:pb-section-d lg:pt-page-start-d">
        <TagFilter
          defs={tagDefs}
          value={tag}
          onChange={(next) => {
            setTag(next)
            setPage(1)
          }}
        />
        {offline && (
          <p className="mt-16 font-mono text-caption-m text-text-meta">
            {t('common.offline')}
          </p>
        )}
        <div className="mt-32">
          <BoardList
            total={total}
            items={rows}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onSearch={(next) => {
              setQ(next)
              setPage(1)
            }}
            searchValue={q}
            searchPlaceholder={t('news.resourceSearchPlaceholder')}
            statusText={statusText}
            actions={
              <InlineEditBar
                type="resource"
                addTo="/admin/posts/resource/new"
                manageTo="/admin/posts/resource"
              />
            }
          />
        </div>
      </Container>
    </>
  )
}

export default Resources
