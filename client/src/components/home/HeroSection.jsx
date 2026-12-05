import { useState } from 'react'
import OrbitCanvas from './OrbitCanvas'
import Container from '../layout/Container'
import Button from '../common/Button'
import Reveal from '../common/Reveal'
import Accent from '../common/Accent'
import { ACCENT } from '../../styles/accents'
import { EditPencil } from '../content/EditControls'
import { useLang } from '../../i18n/LangContext'
import { hero, site } from '../../data/site'

// F10: public/videos/hero.mp4 존재 시 영상 배경(muted loop autoplay playsinline + 60% 오버레이),
// 파일 부재(404) 또는 reduced-motion 시 OrbitCanvas 폴백.
function HeroBackground() {
  const [videoFailed, setVideoFailed] = useState(false)
  const [ready, setReady] = useState(false)
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  if (videoFailed || reduced) return <OrbitCanvas />

  return (
    <>
      {/* poster·cosmos가 아래에서 즉시 표시되고, 재생 준비(onCanPlay) 시 영상이 페이드인 — 깜빡임 방지 */}
      <video
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        poster="/videos/hero-poster.jpg"
        onCanPlay={() => setReady(true)}
        onError={() => setVideoFailed(true)}
        className={`h-full w-full object-cover transition-opacity duration-slow ease-out ${
          ready ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <source src="/videos/hero.mp4" type="video/mp4" />
      </video>
      {/* 32_REBRAND W2-4: 영상은 교체하지 않고 오버레이만 강화(60→72%) — 딥 퍼플 블랙(#100D18)과
          자연스럽게 이어지고 CI 외 색(영상 원본)이 과도하게 드러나지 않도록 주변 처리. */}
      <div className="absolute inset-0 bg-bg-base/[0.72]" />
    </>
  )
}

// 홈 v2 #1 Hero (10_IA_V2 4절) — 기존 OrbitCanvas+카피 유지.
// 버튼 2쌍은 site_settings.hero로 오버라이드(13_CMS_SPEC 1절 '히어로 버튼'),
// settings 미수신(서버 슬립·오프라인) 시 아래 v2 기본값 렌더.
function HeroSection({ settings }) {
  const { lang, t } = useLang()

  if (!hero) return null

  // 서버가 늦거나(슬립, 느린 와이파이) 꺼져 있을 때의 기본 버튼: 지난 학기 사이트 주소를 코드에 두지 않고
  // 우리 사이트의 프로젝트 전시회 페이지(관리자가 올린 최신 전시가 맨 위)로 보낸다
  const defaultCtas = [
    { label: t('hero.ctaAbout'), to: '/about', external: false },
    { label: t('hero.ctaExhibition'), to: '/programs/exhibitions', external: false },
  ]
  // /settings/public 응답은 { settings, exhibition } — hero는 settings.settings.hero
  const fetchedCtas = (settings?.settings?.hero ?? settings?.hero)?.ctas
  // 한 번 받은 관리자 설정은 이 브라우저에 기억해 두고, 다음 방문 때 서버 응답 전에도 같은 버튼을 보인다
  if (Array.isArray(fetchedCtas) && fetchedCtas.length > 0) {
    try { localStorage.setItem('dah.heroCtas', JSON.stringify(fetchedCtas)) } catch { /* 저장 불가 브라우저 */ }
  }
  let cachedCtas = null
  if (!fetchedCtas) {
    try { cachedCtas = JSON.parse(localStorage.getItem('dah.heroCtas') || 'null') } catch { cachedCtas = null }
  }
  const remoteCtas = fetchedCtas ?? cachedCtas
  const ctas =
    Array.isArray(remoteCtas) && remoteCtas.length > 0 ? remoteCtas : defaultCtas
  // 전시회 버튼을 주 버튼(primary)으로: 라벨이나 링크로 전시회 버튼을 알아본다
  const isExhibition = cta => /전시|exhibition/i.test(`${cta.label ?? ''} ${cta.labelEn ?? ''} ${cta.href ?? ''} ${cta.to ?? ''}`)
  const hasExhibition = ctas.some(isExhibition)
  // 렌더 라벨은 언어별로 선택 — EN: labelEn > 동일 인덱스 i18n 기본 라벨(EN) > label,
  // KR: label. 링크(href/to/external)는 remote 값을 그대로 써 관리자 커스텀 링크를 보존.
  const ctaLabel = (cta, i) =>
    lang === 'en' ? cta.labelEn || defaultCtas[i]?.label || cta.label : cta.label

  // Y1-3(X1 포인트): eyebrow의 연도만 purple.light로 끊어 읽힌다. 원문 문자열은 바꾸지 않고
  // 표시만 분리한다(매칭 실패 시 원문 그대로 렌더).
  const eyebrow = String(hero.eyebrow ?? '')
  const eyebrowParts = eyebrow.match(/^(.*?)(\d{4})(.*)$/)

  return (
    <section className="relative flex min-h-[calc(100svh-theme(spacing.header))] flex-col justify-center overflow-hidden">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <HeroBackground />
        <div className="absolute inset-x-0 top-0 h-96 bg-gradient-to-b from-bg-base to-transparent" />
        {/* COSMOS-TONE 1절: 히어로→다음 섹션 심리스 — base로 향하는 하단 페이드 240px(영상 경계 은폐) */}
        <div className="absolute inset-x-0 bottom-0 h-hero-media bg-gradient-to-t from-bg-base to-transparent" />
      </div>

      <Container className="py-section-m lg:py-section-d">
        <Reveal>
          <p
            className={`text-label-m font-medium uppercase tracking-label lg:text-label-d ${ACCENT.eyebrow}`}
          >
            {eyebrowParts ? (
              <>
                {eyebrowParts[1]}
                <Accent kind="proper">{eyebrowParts[2]}</Accent>
                {eyebrowParts[3]}
              </>
            ) : (
              eyebrow
            )}
          </p>
          <h1 className="mt-24 font-display text-display-xl-m font-bold uppercase leading-heading tracking-display text-text-pri md:text-display-xl-d">
            {(hero.titleEn || []).map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </h1>
          <p className="mt-24 text-h2-m font-bold leading-heading text-text-pri lg:text-h2-d">
            {lang === 'en' && hero.subEn ? hero.subEn : hero.subKr}
          </p>
          {/* K2-5: max-w-xl(576) → 720 상향. J4.2 높이 예약 재계산 — 720px·17px 기준
              KR(약 150자)·EN(약 270자) 모두 4줄 이내로 lg:min-h-[4lh] 예약 유지가 정합 */}
          <p className="mt-16 max-w-prose text-body-l-m leading-body text-text-sec lg:min-h-[4lh] lg:text-body-l-d">
            {lang === 'en' && hero.bodyEn ? hero.bodyEn : hero.body}
          </p>
          <div className="mt-40 flex flex-wrap items-center gap-16">
            {/* 히어로 버튼: 전시회 버튼이 primary, 나머지는 secondary. 둘 다 텍스트만.
                외부 링크 동작(target=_blank)은 그대로 두되 Button이 붙이는 ArrowUpRight만
                감춘다. 공용 Button은 X2 산출물이라 수정할 수 없어 display:contents 래퍼로
                아이콘만 비활성화한다(버튼은 여전히 부모 flex의 직접 아이템). */}
            {ctas.map((cta, i) => (
              <span key={cta.label} className="contents [&_svg]:hidden">
                <Button
                  variant={(hasExhibition ? isExhibition(cta) : i === 0) ? 'primary' : 'secondary'}
                  href={cta.href || cta.to}
                  external={Boolean(cta.external)}
                >
                  {ctaLabel(cta, i)}
                </Button>
              </span>
            ))}
            {/* 히어로 버튼 편집(owner·admin, site_settings) — 비로그인 미렌더는 EditPencil 내부 처리 */}
            <EditPencil type="settings" to="/admin/settings" />
          </div>
        </Reveal>
      </Container>
    </section>
  )
}

export default HeroSection
