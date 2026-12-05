// /students/clubs/:id | 동아리 상세 (Y3-5, 33_PHASE18)
// 로고·이름·분야·소개·활동·추천 대상 + 사이트 링크 버튼(새 탭). 목록 카드 클릭으로 진입한다.
// 데이터: GET /content/club/:id. 오프라인·미존재 시 data/clubs.js 원문 폴백(id 매칭).
// 원문 보존 | 소개·활동·추천 대상 문장은 시드 원문 그대로 렌더한다.
import { useParams } from 'react-router-dom'
import PageBanner from '../../components/layout/PageBanner'
import Container from '../../components/layout/Container'
import GlassCard from '../../components/common/GlassCard'
import ImageFrame from '../../components/common/ImageFrame'
import Button from '../../components/common/Button'
import { EditPencil } from '../../components/content/EditControls'
import { useApi, itemOf } from '../../hooks/useApi'
import { useSeo } from '../../hooks/useSeo'
import { breadcrumbJsonLd } from '../../data/seo'
import { useLang } from '../../i18n/LangContext'
import { clubs as staticClubs, clubFieldEn } from '../../data/clubs'

// API 행(posts type=club, body={field,intro,activities,targets})과 정적 원문(clubs.js)을 한 형태로.
function normalize(row, isEn) {
  if (!row) return null
  const body = row.body && typeof row.body === 'object' ? row.body : {}
  const titleKo = row.title_ko ?? row.name ?? ''
  const titleEn = row.title_en ?? null
  const fieldKo = row.tag ?? row.field ?? body.field ?? null
  return {
    id: String(row.id),
    title: isEn ? titleEn || titleKo : titleKo,
    field: isEn ? row.fieldEn || clubFieldEn?.[fieldKo] || fieldKo : fieldKo,
    intro: row.intro ?? body.intro ?? null,
    activities: Array.isArray(row.activities) ? row.activities : body.activities || [],
    targets: Array.isArray(row.targets) ? row.targets : body.targets || [],
    logo: row.poster_url || null,
    hasBg: Boolean(row.has_bg),
    siteUrl: row.site_url || row.external_url || null,
    // 정적 폴백(문자열 id)은 어드민 수정 대상이 아니다 | 편집 연필은 DB 행에만
    isRemote: typeof row.id === 'number',
  }
}

function ListBlock({ title, items }) {
  if (!items?.length) return null
  return (
    <section className="flex flex-col gap-12">
      <h2 className="text-h3-m font-bold text-text-pri md:text-h3-d">{title}</h2>
      <ul className="flex flex-col gap-8">
        {items.map((line) => (
          <li
            key={line}
            className="flex gap-12 break-keep text-body-m leading-relaxed text-text-sec md:text-body-d"
          >
            <span aria-hidden="true" className="text-purple-mid">
              ·
            </span>
            <span className="min-w-0">{line}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function ClubDetail() {
  const { id } = useParams()
  const { lang, t } = useLang()
  const isEn = lang === 'en'
  const { data, loading, error, offline } = useApi(`/content/club/${id}`)

  const remote = itemOf(data)
  const fallback = staticClubs?.find((c) => c.id === id) || null
  const club = normalize(remote || fallback, isEn)
  const departmentName = isEn
    ? 'Digital Arts & Humanities, Hallym University'
    : '한림대학교 디지털인문예술전공'

  useSeo({
    title: club?.title ? `${club.title} | ${departmentName}${isEn ? ' | Clubs' : ' 동아리'}` : undefined,
    description: club?.intro || null,
    image: club?.logo,
    jsonLd: club ? breadcrumbJsonLd([
      { name: t('nav.home'), path: '/' }, { name: t('titles.clubs'), path: '/students/clubs' },
      { name: club.title, path: `/students/clubs/${id}` },
    ]) : null,
  })

  return (
    <>
      <PageBanner
        titleKo={club?.title || '동아리'}
        titleEn="CLUB"
        breadcrumb={[
          { label: t('nav.home'), to: '/' },
          { label: t('nav.activities') },
          { label: t('titles.clubs'), to: '/students/clubs' },
        ]}
        nebulaX="30%"
        nebulaY="20%"
      />
      <Container as="section" className="pb-section-m pt-page-start-m lg:pb-section-d lg:pt-page-start-d">
        {!club ? (
          <p className="py-64 font-mono text-caption-m text-text-meta">
            {loading
              ? t('common.loading')
              : error && !offline
                ? t('common.error')
                : t('common.empty')}
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-32 lg:grid-cols-[320px,minmax(0,1fr)] lg:items-start lg:gap-48">
            {/* 로고 + 사이트 링크 */}
            <div className="flex flex-col gap-16">
              <GlassCard className="p-24">
                <ImageFrame
                  src={club.logo || undefined}
                  alt={`${club.title} 로고`}
                  ratio="4/3"
                  contain
                  bg={club.hasBg}
                  placeholder={
                    <span aria-hidden="true" className="font-mono text-h1-m text-text-meta">
                      {(club.title || '').trim().charAt(0)}
                    </span>
                  }
                />
              </GlassCard>
              {/* site_url이 있을 때만 노출된다(없으면 버튼 자체를 렌더하지 않음) */}
              {club.siteUrl && (
                <Button variant="primary" href={club.siteUrl} external>
                  {t('actions.clubSite')}
                </Button>
              )}
            </div>

            {/* 이름·분야·소개·활동 */}
            <div className="flex min-w-0 flex-col gap-32">
              <div className="flex flex-col gap-12">
                <div className="flex items-start justify-between gap-12">
                  <div className="flex min-w-0 flex-col gap-8">
                    {club.field && (
                      <p className="font-mono text-label-m uppercase tracking-label text-text-meta md:text-label-d">
                        {club.field}
                      </p>
                    )}
                    <h1 className="min-w-0 text-h1-m font-bold leading-tight text-text-pri md:text-h1-d">
                      {club.title}
                    </h1>
                  </div>
                  {club.isRemote && (
                    <EditPencil type="club" to={`/admin/posts/club/${club.id}/edit`} />
                  )}
                </div>
                {club.intro && (
                  <p className="break-keep text-body-m leading-relaxed text-text-sec md:text-body-d">
                    {club.intro}
                  </p>
                )}
              </div>
              <ListBlock title={t('clubs.activities')} items={club.activities} />
              <ListBlock title={t('clubs.targets')} items={club.targets} />
            </div>
          </div>
        )}
      </Container>
    </>
  )
}

export default ClubDetail
