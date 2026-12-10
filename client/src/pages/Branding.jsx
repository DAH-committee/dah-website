import { memo, useEffect, useRef, useState } from 'react'
import Link from '../components/common/LangLink'
import Container from '../components/layout/Container'
import { useTitle } from '../hooks/useTitle'
import { useLang } from '../i18n/LangContext'
import { WORDMARK_SVG, BLUEPRINT_SVG, EQ_PAIRS, PROOF, NUMBERS, RECORD, ARCHIVE } from '../data/diinyeBrand'
import BrandBook from './BrandBook'
import './Branding.css'

// /about/branding — 디인예 10주년 브랜드 아이덴티티(diinye.github.io)를 해체해 다시 짠 페이지.
// 이 페이지에 있는 동안만 사이트 배경 전체가 먹색으로 바뀌고, 모든 장면은 스크롤과 시간에 따라 스스로 움직인다.
const asset = '/branding/diinye/'
const SITE = 'https://diinye.github.io/index.html#top'

const PALETTE = [
  { id: 'blue', name: '한 발 앞의 점', hex: '#3D5BFF', role: '점에만 허락한 단 하나의 색' },
  { id: 'ink', name: '먹', hex: '#0D0E10', role: '모든 장면의 무대' },
  { id: 'silver', name: '은백', hex: '#E9EBEE', role: '글자와 선' },
  { id: 'line', name: '헤어라인', hex: '#24272D', role: '조용한 구분선' },
]

const LOGO_PAIRS = [
  { name: '워드마크', silver: 'wordmark-silver.svg', ink: 'wordmark-ink.svg', cls: 'is-wordmark' },
  { name: '심볼', silver: 'symbol-silver.svg', ink: 'symbol-ink.svg', cls: 'is-symbol' },
]

// 일정 간격으로 다음 장면으로 넘어가는 순번. 움직임 줄이기 설정이면 멈춘다.
function useCycle(length, ms, paused = false) {
  const [index, setIndex] = useState(0)
  useEffect(() => {
    if (paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined
    const id = setInterval(() => setIndex((i) => (i + 1) % length), ms)
    return () => clearInterval(id)
  }, [length, ms, paused])
  return [index, setIndex]
}

// 서체 도면. 부모가 스크롤마다 다시 그려도 도면을 새로 만들지 않게 한 번만 넣고 그대로 둔다.
const TypeBlueprint = memo(function TypeBlueprint() {
  const boxRef = useRef(null)
  const [drawn, setDrawn] = useState(false)
  useEffect(() => {
    const box = boxRef.current
    if (!box) return undefined
    box.querySelector('.dy-type-scene').innerHTML = BLUEPRINT_SVG
    // 도면이 화면에 거의 다 들어왔을 때 외곽선부터 천천히 긋는다
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        io.disconnect()
        requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true)))
      },
      { threshold: 0.6 }
    )
    io.observe(box)
    return () => io.disconnect()
  }, [])
  return (
    <div ref={boxRef} className={`dy-type ${drawn ? 'is-drawn' : ''}`}>
      <div className="dy-type-scene" />
    </div>
  )
})

const Wordmark = memo(function Wordmark() {
  const ref = useRef(null)
  useEffect(() => {
    if (ref.current) ref.current.innerHTML = WORDMARK_SVG
  }, [])
  return <div ref={ref} className="dy-logo" role="img" aria-label="디인예" />
})

function Branding() {
  const { lang, t } = useLang()
  const isEn = lang === 'en'
  const rootRef = useRef(null)
  const wordsRef = useRef(null)
  const recordRef = useRef(null)
  const [ready, setReady] = useState(false)
  const [progress, setProgress] = useState(0)
  const [litWords, setLitWords] = useState(0)
  const [recordFill, setRecordFill] = useState(0)
  const [eqIndex, setEqIndex] = useCycle(EQ_PAIRS.length, 3400)
  const [logoIndex] = useCycle(2, 2800)
  const [colorHold, setColorHold] = useState(false)
  const [colorIndex, setColorIndex] = useCycle(PALETTE.length, 2400, colorHold)
  const [counts, setCounts] = useState(() => NUMBERS.map((n) => n.from || 0))

  useTitle(isEn ? 'Branding | Digital Arts and Humanities, Hallym University' : '디지털인문예술전공 브랜딩 | 한림대학교')

  // 이 페이지에서만 사이트 배경 전체를 먹색으로 덮는다
  // 들어오면 위쪽 가운데 파란 점이 터지고, 먹색 원이 아래로 퍼지며 보라 우주를 덮는다
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const done = setTimeout(() => document.documentElement.classList.add('diinye-mode'), reduce ? 0 : 1500)
    const show = setTimeout(() => setReady(true), reduce ? 0 : 700)
    return () => {
      clearTimeout(done)
      clearTimeout(show)
      document.documentElement.classList.remove('diinye-mode')
    }
  }, [])

  // 등장 장면: 화면에 들어오면 on을 붙인다. 숫자 상자는 이때 세기 시작한다.
  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const countUp = () => {
      if (reduce) {
        setCounts(NUMBERS.map((n) => n.to))
        return
      }
      const t0 = performance.now()
      const step = (now) => {
        const k = Math.min(1, (now - t0) / 1400)
        const e = 1 - Math.pow(1 - k, 3)
        setCounts(NUMBERS.map((n) => Math.round((n.from || 0) + (n.to - (n.from || 0)) * e)))
        if (k < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('on')
          if (entry.target.dataset.count !== undefined) countUp()
          io.unobserve(entry.target)
        }),
      { threshold: 0.18 }
    )
    root.querySelectorAll('.dy-rv').forEach((el) => io.observe(el))
    return () => io.disconnect()
  }, [])

  // 스크롤: 위쪽 진행 선과 앞선 점, 원칙 문장의 단어 밝히기, 기록 선 채우기
  useEffect(() => {
    let raf = 0
    const words = wordsRef.current ? wordsRef.current.querySelectorAll('.dy-w').length : 0
    const onScroll = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        const max = document.documentElement.scrollHeight - window.innerHeight
        setProgress(max > 0 ? window.scrollY / max : 0)
        if (wordsRef.current) {
          const r = wordsRef.current.getBoundingClientRect()
          const k = Math.max(0, Math.min(1, (window.innerHeight * 0.85 - r.top) / (r.height + window.innerHeight * 0.35)))
          setLitWords(Math.round(k * words))
        }
        if (recordRef.current) {
          const r = recordRef.current.getBoundingClientRect()
          const total = r.height
          setRecordFill(Math.max(0, Math.min(total, window.innerHeight * 0.6 - r.top)) / (total || 1))
        }
      })
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  const principle = [
    { text: '많은 것을 증명했기에,', dim: false },
    { text: '많은 말이 필요 없다.', dim: true },
  ]
  let wordCounter = 0
  const eq = EQ_PAIRS[eqIndex]
  const logoGround = logoIndex === 0 ? 'ink' : 'silver'
  const proofHalf = Math.ceil(PROOF.length / 2)
  const archiveRows = [ARCHIVE, [...ARCHIVE].reverse()]

  return (
    <div ref={rootRef} className={`dy-page ${ready ? 'is-ready' : ''}`}>
      <div className="dy-curtain" aria-hidden="true" />
      <div className="dy-progress" aria-hidden="true">
        <i style={{ width: `${progress * 100}%` }} />
        <b style={{ left: `calc(${progress * 100}% + 12px)` }} />
      </div>

      {/* 첫 장면: 지난 전시 포스터가 흐르고, 워드마크 세 글자가 차례로 서고 점이 마지막에 도착한다 */}
      <section className="dy-hero">
        <div className="dy-archive" aria-hidden="true">
          {archiveRows.map((row, r) => (
            <div key={r} className={`dy-archive-row ${r ? 'is-rev' : ''}`}>
              {[...row, ...row].map((y, i) => (
                <img key={`${y}-${i}`} src={`${asset}archive/${y}.webp`} alt="" decoding="async" />
              ))}
            </div>
          ))}
        </div>
        <Container className="dy-hero-top">
          <nav aria-label={t('aria.breadcrumb')} className="dy-crumb">
            <Link to="/">{t('nav.home')}</Link>
            <span aria-hidden="true">/</span>
            <Link to="/about">{t('nav.about')}</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{isEn ? 'Branding' : '브랜딩'}</span>
          </nav>
        </Container>
        <div className="dy-hero-center">
          <h1 className="dy-sr">{isEn ? 'Branding' : '브랜딩'}</h1>
          <Wordmark />
          <p className="dy-slogan">
            먼저 와 있던 곳.
            <br />
            <span>먼저 가 있을 곳.</span>
          </p>
        </div>
      </section>

      {/* 10주년 포스터와 설명 */}
      <Container as="section" className="dy-section">
        <div className="dy-poster-grid">
          <img className="dy-poster dy-rv" src={`${asset}diinye-10th-anniversary.webp`} alt="디인예 브랜드 아이덴티티 포스터" />
          <div className="dy-rv">
            <p className="dy-label">10TH ANNIVERSARY</p>
            <h2 className="dy-h2">열 번째 해, 하나의 점.</h2>
            <p className="dy-body">
              디지털인문예술전공 10주년을 맞아 만든 브랜드 아이덴티티다. 2017년부터 쌓아 온 전시와 수상, 졸업생의 길을 선 하나로 묶고, 그보다 한 발 앞에 파란 점을 찍었다.
            </p>
            <p className="dy-body">
              로고와 전용 서체, 색과 움직임이 모두 같은 규칙에서 나왔다. 포스터에는 열여덟 번의 전시와 수상 기록, 디인예를 거쳐 간 전공과 진로를 빼곡히 적었다.
            </p>
            <a className="dy-link" href={SITE} target="_blank" rel="noreferrer">
              브랜드 사이트 보기
            </a>
          </div>
        </div>
      </Container>

      {/* 심볼: 선이 자라고 점이 도착하는 장면을 계속 되풀이한다 */}
      <Container as="section" className="dy-section">
        <p className="dy-label">SYMBOL</p>
        <div className="dy-symbol dy-rv" aria-hidden="true">
          <i />
          <b />
        </div>
        <p className="dy-symtxt dy-rv">
          앞선 점.
          <br />
          <span>선은 지나온 길, 점은 그보다 한 발 앞.</span>
        </p>
      </Container>

      <Container as="section" className="dy-section">
        <p className="dy-label">LOGO</p>
        {/* 워드마크와 심볼을 한 줄에 반반으로 두고, 두 칸의 바탕이 먹과 은백으로 함께 바뀐다 */}
        <div className="dy-logos">
          {LOGO_PAIRS.map((item) => (
            <div key={item.name} className={`dy-stage is-${logoGround}`}>
              <img className={`${item.cls} ${logoGround === 'ink' ? 'is-on' : ''}`} src={`${asset}${item.silver}`} alt={logoGround === 'ink' ? `디인예 ${item.name}, 먹 바탕` : ''} />
              <img className={`${item.cls} ${logoGround === 'silver' ? 'is-on' : ''}`} src={`${asset}${item.ink}`} alt={logoGround === 'silver' ? `디인예 ${item.name}, 은백 바탕` : ''} />
              <p className="dy-stage-meta">
                <span>{item.name}</span>
                <span>{logoGround === 'ink' ? '먹 바탕' : '은백 바탕'}</span>
              </p>
            </div>
          ))}
        </div>
      </Container>

      <Container as="section" className="dy-section">
        <p className="dy-label">COLOR</p>
        <div className="dy-colors" role="group" aria-label="브랜드 색상">
          {PALETTE.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className={`dy-color is-${c.id} ${i === colorIndex ? 'is-on' : ''}`}
              aria-pressed={i === colorIndex}
              onClick={() => setColorIndex(i)}
              onMouseEnter={() => { setColorIndex(i); setColorHold(true) }}
              onMouseLeave={() => setColorHold(false)}
              onFocus={() => { setColorIndex(i); setColorHold(true) }}
              onBlur={() => setColorHold(false)}
            >
              <span className="dy-color-name">{c.name}</span>
              <span className="dy-color-hex">{c.hex}</span>
              <span className="dy-color-role">{c.role}</span>
            </button>
          ))}
        </div>
      </Container>

      {/* 서체: 화면에 들어오면 외곽선을 그린 뒤 글자를 채우고, 그대로 남는다 */}
      <Container as="section" className="dy-section">
        <p className="dy-label">TYPE</p>
        <TypeBlueprint />
        <div className="dy-type-caption">
          <b>작도</b>
          <span>획 82, 틈 24, 점 98.5. 외곽선을 긋고 나서 글자를 채운다.</span>
        </div>
        <div className="dy-type dy-type-jamo">
          <img className="dy-type-scene" src={`${asset}jamo-draft.svg`} alt="디인예 서체 자모 초안, 자음 14자와 모음 17자" />
        </div>
        <div className="dy-type-caption">
          <b>자모</b>
          <span>로고 세 글자에서 뽑은 규칙으로 자음 14자와 모음 17자를 그렸다.</span>
        </div>
      </Container>

      {/* 브랜드 북: 페이지 안에서 직접 넘겨 본다 */}
      <Container as="section" className="dy-section">
        <p className="dy-label">BRAND BOOK</p>
        <BrandBook />
      </Container>

      {/* 원칙: 스크롤하면 단어가 하나씩 밝아진다 */}
      <Container as="section" className="dy-section">
        <p className="dy-label">PRINCIPLE</p>
        <p ref={wordsRef} className="dy-principle">
          {principle.map((line, li) => (
            <span key={li} className="dy-principle-line">
              {line.text.split(' ').map((word) => {
                const n = wordCounter++
                return (
                  <span key={n} className={`dy-w ${line.dim ? 'is-dim' : ''} ${n < litWords ? 'is-lit' : ''}`}>
                    {word}{' '}
                  </span>
                )
              })}
            </span>
          ))}
        </p>
      </Container>

      <Container as="section" className="dy-section">
        <p className="dy-label">WHO WE ARE</p>
        <p className="dy-sub dy-rv"><span className="dy-wipe">인문학의 상상력 위에, 디지털 기술을.</span></p>
        <div className="dy-who">
          {[
            ['WHERE', '아직 오지 않은 내일을', '오늘 배운다.'],
            ['WHO', '미래를 디자인하는', '사람들.'],
            ['WHY DIFFERENT', '무엇이든 한다,', '그리고 잘한다.'],
          ].map(([q, a, b]) => (
            <div key={q} className="dy-rv">
              <p className="dy-q">{q}</p>
              <p className="dy-a">{a}<br />{b}</p>
            </div>
          ))}
        </div>
      </Container>

      <Container as="section" className="dy-section">
        <p className="dy-label">IN NUMBERS</p>
        <div className="dy-nums dy-rv" data-count="">
          {NUMBERS.map((n, i) => (
            <div key={n.label}>
              <b>{counts[i]}{counts[i] === n.to && n.suffix ? n.suffix : ''}</b>
              <span>{n.label}</span>
            </div>
          ))}
        </div>
      </Container>

      <Container as="section" className="dy-section">
        <p className="dy-label">RECORD</p>
        <p className="dy-sub dy-rv"><span className="dy-wipe">아무도 주목하지 않을 때, 디인예는 이 길을 골랐다.</span></p>
        <div ref={recordRef} className="dy-record">
          <span className="dy-record-rail" />
          <span className="dy-record-fill" style={{ height: `${recordFill * 100}%` }} />
          <span className="dy-record-lead" style={{ top: `calc(${recordFill * 100}% + 16px)` }} />
          <ul>
            {RECORD.map(([y, text], i) => (
              <li key={i} className="dy-rv">
                <span className="dy-year">{y}</span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </Container>

      {/* + 디인예 = : 전공이 저절로 바뀌고, 눌러서 고를 수도 있다 */}
      <Container as="section" className="dy-section">
        <p className="dy-label">+ DIINYE =</p>
        <p className="dy-sub dy-rv"><span className="dy-wipe">어느 분야에서든, 사람들이 놀랄 만한 능력자.</span></p>
        <p className="dy-eq dy-rv" aria-live="polite">
          <span key={`a-${eqIndex}`} className="dy-slot">{eq[0]}</span> <span className="dy-plus">+ 디인예 =</span>
          <br />
          <span key={`b-${eqIndex}`} className="dy-slot is-late">{eq[1]}</span>
        </p>
        <div className="dy-eqlist">
          {EQ_PAIRS.map((pair, i) => (
            <button key={pair[0]} type="button" className={i === eqIndex ? 'is-on' : ''} aria-pressed={i === eqIndex} onClick={() => setEqIndex(i)}>
              {pair[0]}
            </button>
          ))}
        </div>
      </Container>

      <div className="dy-proof" aria-label="수상과 논문, 선발 기록">
        {[PROOF.slice(0, proofHalf), PROOF.slice(proofHalf)].map((row, r) => (
          <div key={r} className={`dy-marq ${r ? 'is-rev' : ''}`}>
            {[...row, ...row].map((item, i) => (
              <span key={i}>{item}</span>
            ))}
          </div>
        ))}
      </div>

      <section className="dy-closing">
        <p className="dy-cl dy-rv">개척했고, 도전했고, 증명했다.</p>
        <p className="dy-cl is-dim dy-rv">
          그리고 다시, 먼저 간다<span className="dy-cdot" />
        </p>
      </section>
    </div>
  )
}

export default Branding
