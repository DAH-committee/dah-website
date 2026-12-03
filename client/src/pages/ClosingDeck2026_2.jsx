import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { LayoutGrid, X } from 'lucide-react'
import Link from '../components/common/LangLink'
import {
  closingAnnual,
  closingBuilt,
  closingCommittee,
  closingContents,
  closingDept,
  closingEvent,
  closingExhibition,
  closingHussPhoto,
  closingPartners,
  closingShowcases,
  closingThanks,
} from '../data/closingDeck2026_2'

// 2026-2 종강총회 & 시상식 발표 화면.
// 넘김, 전체 화면, 단계 공개, 주소 해시는 전공 나침반(MajorCompassExperience)과 같은 방식이다.
// 다른 점: 단계가 바뀔 때 화면 전체를 다시 밀지 않는다. 시상 화면은 자리가 고정된 채
// 작품만 차례로 드러나야 하므로 전환 키를 슬라이드 id 하나로만 잡는다.
const SLIDES = [
  { id: 'cover', label: '표지', steps: 1 },
  { id: 'contents', label: '목차', steps: 1 },
  { id: 'committee', label: '운영위원회 소개', steps: 1 },
  { id: 'annual-exhibition', label: '2026 전시회 기록', steps: 1 },
  { id: 'annual-digital', label: '2026 웹사이트와 SNS 기록', steps: 1 },
  { id: 'built', label: '2026-2 전시회 제작 기록', steps: 1 },
  { id: 'with', label: '함께한 분들', steps: 1 },
  { id: 'dept', label: '학과 소개', steps: 1 },
  { id: 'message', label: '교수님 말씀', steps: 1 },
  // 0단계는 자리만, 1단계 장려상, 2단계 우수상, 3단계 최우수상
  { id: 'bookplate', label: '장서표 디자인 공모전 시상', steps: 4 },
  { id: 'poster', label: '전시회 포스터 공모전 시상', steps: 4 },
  { id: 'huss-photo', label: 'HUSS 공모전 단체사진', steps: 1 },
  { id: 'exhibition', label: '프로젝트 전시회 시상식', steps: 1 },
  { id: 'photo', label: '단체사진 촬영', steps: 1 },
  { id: 'thanks', label: '감사합니다', steps: 1 },
]

const EASE = [0.16, 1, 0.3, 1]
const PAD_X = 'px-[clamp(24px,6.7vw,128px)]'
const PAD_Y = 'py-[clamp(48px,8dvh,88px)]'

const slideMotion = {
  enter: (direction) => ({ opacity: 0, x: direction > 0 ? 56 : -56, scale: 0.994, filter: 'blur(2px)' }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    filter: 'blur(0px)',
    transition: { duration: 0.54, ease: [0.22, 1, 0.36, 1] },
  },
  exit: (direction) => ({
    opacity: 0,
    x: direction > 0 ? -28 : 28,
    scale: 0.998,
    filter: 'blur(1px)',
    transition: { duration: 0.26, ease: [0.4, 0, 1, 1] },
  }),
}

function readLocation() {
  if (typeof window === 'undefined') return { slide: 0, step: 0 }
  const [id, rawStep] = window.location.hash.replace(/^#/, '').split(':')
  const slide = Math.max(0, SLIDES.findIndex((item) => item.id === id))
  const step = Math.min(Math.max(Number(rawStep || 1) - 1, 0), SLIDES[slide].steps - 1)
  return { slide, step }
}

function Eyebrow({ children, className = '' }) {
  return (
    <p className={`font-mono text-deck-meta-m font-bold tracking-label text-text-meta md:text-deck-meta-d ${className}`.trim()}>
      {children}
    </p>
  )
}

function SlideTitle({ label, title, sub }) {
  return (
    <header className="min-w-0">
      <Eyebrow>{label}</Eyebrow>
      <h1 className="mt-20 text-deck-title-m font-bold leading-[1.22] tracking-normal text-text-pri md:mt-24 md:text-[length:clamp(32px,4.45dvh,48px)]">
        {title}
      </h1>
      {sub && (
        <p className="mt-12 text-deck-body-m leading-[1.6] text-text-sec md:mt-16 md:text-[length:clamp(17px,2.05dvh,22px)]">{sub}</p>
      )}
    </header>
  )
}

// 교수님 말씀, 단체사진, 감사 화면이 함께 쓰는 가운데 정렬 화면.
function CenterSlide({ label, title, children }) {
  return (
    <div className="flex h-full flex-col items-center justify-center text-center">
      <Eyebrow>{label}</Eyebrow>
      <h1 className="mt-24 text-deck-display-m font-bold leading-[1.14] tracking-normal text-text-pri md:mt-32 md:text-[length:clamp(48px,8.9dvh,96px)]">
        {title}
      </h1>
      {children}
    </div>
  )
}

// 수상작 한 자리. 공개 전에는 같은 크기의 빈 판만 두어 공개할 때 배치가 흔들리지 않게 한다.
function AwardCard({ work, revealed, index, reducedMotion, onOpen }) {
  const delay = reducedMotion ? 0 : index * 0.14
  return (
    <div className="min-w-0">
      <p className="font-mono text-deck-meta-m font-bold tracking-label text-purple-light md:text-deck-meta-d">{work.rank}</p>
      <button
        type="button"
        disabled={!revealed}
        onClick={(event) => {
          event.currentTarget.blur()
          onOpen(work)
        }}
        aria-label={revealed ? `${work.rank} ${work.title} 크게 보기` : `${work.rank} 공개 전`}
        className="relative mt-12 block aspect-[632/896] w-full max-w-[calc(46dvh*0.7054)] overflow-hidden rounded-md bg-bg-panel shadow-glass disabled:cursor-default"
      >
        <motion.img
          src={work.img}
          alt=""
          initial={false}
          animate={{ opacity: revealed ? 1 : 0, scale: revealed ? 1 : 1.03 }}
          transition={{ duration: reducedMotion ? 0 : 0.6, delay: revealed ? delay : 0, ease: EASE }}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </button>
      <motion.div
        initial={false}
        animate={{ opacity: revealed ? 1 : 0, y: revealed ? 0 : 8 }}
        transition={{ duration: reducedMotion ? 0 : 0.44, delay: revealed ? delay + (reducedMotion ? 0 : 0.18) : 0, ease: EASE }}
        className="mt-16"
        aria-hidden={!revealed}
      >
        <p className="whitespace-pre-line break-keep text-deck-body-m font-bold leading-[1.4] text-text-pri md:text-deck-body-d">「{work.title}」</p>
        <p className="mt-8 break-keep text-deck-meta-m font-bold leading-[1.5] text-text-sec md:text-deck-meta-d">{work.names}</p>
        <p className="mt-4 whitespace-nowrap text-[length:clamp(11px,0.94vw,16px)] tabular-nums leading-[1.5] text-text-meta">{work.ids}</p>
        <p className="break-keep text-deck-meta-m leading-[1.5] text-text-meta md:text-deck-meta-d">{work.major}</p>
      </motion.div>
    </div>
  )
}

function Lightbox({ work, onClose, reducedMotion }) {
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${work.title} 크게 보기`}
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reducedMotion ? undefined : { opacity: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.24, ease: EASE }}
      onClick={onClose}
      className={`absolute inset-0 z-50 flex items-center justify-center gap-48 bg-bg-base/95 ${PAD_X} ${PAD_Y} backdrop-blur-glass`}
    >
      <img src={work.img} alt={`${work.rank} ${work.title}`} className="h-full max-h-full w-auto rounded-md object-contain shadow-glass" />
      <div className="w-[clamp(220px,24vw,420px)] shrink-0">
        <p className="font-mono text-deck-meta-m font-bold tracking-label text-purple-light md:text-deck-meta-d">{work.rank}</p>
        <p className="mt-16 whitespace-pre-line break-keep text-deck-title-m font-bold leading-[1.3] text-text-pri md:text-deck-title-d">「{work.title}」</p>
        <p className="mt-24 break-keep text-deck-body-m leading-[1.6] text-text-sec md:text-deck-body-d">{work.names}</p>
        <p className="mt-8 break-keep font-mono text-small-m leading-[1.6] text-text-meta md:text-small-d">{work.ids}</p>
        <p className="mt-4 break-keep text-small-m leading-[1.6] text-text-meta md:text-small-d">{work.major}</p>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="크게 보기 닫기"
        className="absolute right-16 top-20 inline-flex h-40 w-40 items-center justify-center rounded-md bg-bg-elev text-text-sec transition-colors duration-fast ease-out hover:text-text-pri md:right-24 md:top-24 lg:right-32"
      >
        <X size={16} aria-hidden="true" />
      </button>
    </motion.div>
  )
}

function ClosingDeck2026_2() {
  const rootRef = useRef(null)
  const lastInputAt = useRef(0)
  const touchStartY = useRef(null)
  const initialLocation = useRef(readLocation())
  const reducedMotion = useReducedMotion()
  const [slideIndex, setSlideIndex] = useState(initialLocation.current.slide)
  const [stepIndex, setStepIndex] = useState(initialLocation.current.step)
  const [direction, setDirection] = useState(1)
  const [pointer, setPointer] = useState({ x: 50, y: 50 })
  const [mapOpen, setMapOpen] = useState(false)
  const [openWork, setOpenWork] = useState(null)
  const slide = SLIDES[slideIndex]

  const next = useCallback(() => {
    if (stepIndex < slide.steps - 1) {
      setDirection(1)
      setStepIndex((value) => value + 1)
      return
    }
    if (slideIndex < SLIDES.length - 1) {
      setDirection(1)
      setSlideIndex((value) => value + 1)
      setStepIndex(0)
    }
  }, [slide.steps, slideIndex, stepIndex])

  const previous = useCallback(() => {
    if (stepIndex > 0) {
      setDirection(-1)
      setStepIndex((value) => value - 1)
      return
    }
    if (slideIndex > 0) {
      setDirection(-1)
      setSlideIndex((value) => value - 1)
      setStepIndex(SLIDES[slideIndex - 1].steps - 1)
    }
  }, [slideIndex, stepIndex])

  const moveWithLock = useCallback((move) => {
    const now = Date.now()
    if (now - lastInputAt.current < 420) return
    lastInputAt.current = now
    move()
  }, [])

  const jumpTo = useCallback((index) => {
    setMapOpen(false)
    if (index !== slideIndex) {
      setDirection(index > slideIndex ? 1 : -1)
      setSlideIndex(index)
      setStepIndex(0)
    }
  }, [slideIndex])

  useEffect(() => {
    const suffix = stepIndex > 0 ? `:${stepIndex + 1}` : ''
    window.history.replaceState(null, '', `#${slide.id}${suffix}`)
  }, [slide.id, stepIndex])

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${closingEvent.major} ${closingEvent.title}`
    return () => { document.title = previousTitle }
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && (mapOpen || openWork)) {
        event.preventDefault()
        setMapOpen(false)
        setOpenWork(null)
        return
      }
      if (mapOpen || openWork) return
      const target = event.target
      if (target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))) return
      // 링크와 버튼에 초점이 있을 때 Enter와 Space는 그 요소의 동작으로 남긴다.
      if (target instanceof HTMLElement && ['BUTTON', 'A'].includes(target.tagName) && [' ', 'Enter'].includes(event.key)) return
      if (event.key.toLowerCase() === 'f') {
        event.preventDefault()
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
        else rootRef.current?.requestFullscreen().catch(() => {})
        return
      }
      if (event.repeat) return
      if (['ArrowRight', 'ArrowDown', 'PageDown', ' '].includes(event.key)) {
        event.preventDefault()
        moveWithLock(next)
      }
      if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(event.key)) {
        event.preventDefault()
        moveWithLock(previous)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mapOpen, openWork, moveWithLock, next, previous])

  const renderSlide = () => {
    if (slide.id === 'cover') {
      return (
        <div className="relative flex h-full items-end overflow-hidden">
          <img src="/videos/hero-poster.jpg" alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover opacity-55" />
          <div className="absolute inset-0 bg-gradient-to-r from-bg-base via-bg-base/90 to-bg-base/20" />
          <motion.div
            initial={reducedMotion ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.36, ease: EASE }}
            className={`relative z-10 w-full ${PAD_X} pb-[clamp(48px,8dvh,88px)]`}
          >
            <Eyebrow className="text-text-sec">{closingEvent.eyebrow}</Eyebrow>
            <h1 className="mt-32 text-deck-display-m font-bold leading-[1.16] tracking-normal text-text-pri md:mt-40 md:text-[length:clamp(48px,8.9dvh,96px)]">
              {closingEvent.major}
              <br />
              <span className="text-purple-light">{closingEvent.title}</span>
            </h1>
            <dl className="mt-40 flex flex-wrap gap-x-56 gap-y-16 md:mt-48">
              <div>
                <dt className="font-mono text-deck-meta-m text-text-meta md:text-deck-meta-d">일시</dt>
                <dd className="mt-8 text-deck-body-m font-bold leading-[1.5] text-text-pri md:text-deck-body-d">{closingEvent.date}</dd>
              </div>
              <div>
                <dt className="font-mono text-deck-meta-m text-text-meta md:text-deck-meta-d">장소</dt>
                <dd className="mt-8 text-deck-body-m font-bold leading-[1.5] text-text-pri md:text-deck-body-d">{closingEvent.venue}</dd>
              </div>
            </dl>
          </motion.div>
        </div>
      )
    }

    if (slide.id === 'contents') {
      return (
        <div className="grid h-full content-center items-start gap-64 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
          <SlideTitle label="Contents" title="목차" />
          <ol className="grid gap-[clamp(8px,1.6dvh,18px)]">
            {closingContents.map((item, index) => (
              <motion.li
                key={item}
                initial={reducedMotion ? false : { opacity: 0, x: 16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.36, delay: reducedMotion ? 0 : 0.08 + index * 0.05, ease: EASE }}
                className="grid grid-cols-[clamp(48px,6vw,88px)_minmax(0,1fr)] items-baseline"
              >
                <span className="font-mono text-deck-body-m font-bold text-purple-light md:text-deck-body-d">{String(index + 1).padStart(2, '0')}</span>
                <span className="text-deck-body-m font-bold leading-[1.3] text-text-pri md:text-[length:clamp(20px,3.2dvh,36px)]">{item}</span>
              </motion.li>
            ))}
          </ol>
        </div>
      )
    }

    if (slide.id === 'committee') {
      return (
        <div className="grid h-full content-center items-start gap-64 lg:grid-cols-[minmax(0,.8fr)_minmax(0,1.2fr)]">
          <div className="min-w-0">
            <SlideTitle label="Committee" title="운영위원회 소개" />
            <motion.img
              src={closingCommittee.mark}
              alt={`${closingCommittee.name} 로고`}
              initial={reducedMotion ? false : { opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reducedMotion ? 0 : 0.6, delay: reducedMotion ? 0 : 0.1, ease: EASE }}
              className="mt-[clamp(32px,6dvh,64px)] h-[clamp(120px,24dvh,240px)] w-[clamp(120px,24dvh,240px)]"
            />
            <p className="mt-[clamp(20px,3.4dvh,36px)] text-deck-body-m font-bold leading-[1.5] text-text-pri md:text-deck-body-d">{closingCommittee.name}</p>
            <p className="mt-8 text-small-m leading-[1.6] text-text-meta md:text-[length:clamp(14px,1.75dvh,19px)]">{closingCommittee.lead}</p>
          </div>
          <div className="min-w-0">
            <Eyebrow>2학기 활동</Eyebrow>
            <ol className="mt-[clamp(20px,3.4dvh,36px)] grid gap-x-56 gap-y-[clamp(28px,5dvh,56px)] sm:grid-cols-2">
              {closingCommittee.activities.map((item, index) => (
                <motion.li
                  key={item.title}
                  initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: reducedMotion ? 0 : 0.36, delay: reducedMotion ? 0 : 0.12 + index * 0.06, ease: EASE }}
                  className="min-w-0"
                >
                  <p className="font-mono text-deck-meta-m text-purple-light md:text-deck-meta-d">{item.date}</p>
                  <p className="mt-12 break-keep text-deck-body-m font-bold leading-[1.45] text-text-pri md:text-[length:clamp(20px,2.8dvh,30px)]">{item.title}</p>
                  <p className="mt-8 whitespace-pre-line break-keep text-small-m leading-[1.6] text-text-sec md:text-[length:clamp(14px,1.75dvh,19px)]">{item.detail}</p>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>
      )
    }

    if (slide.id === 'built') {
      return (
        <div className="flex h-full min-h-0 flex-col justify-center">
          <SlideTitle label={closingBuilt.label} title={closingBuilt.title} sub={closingBuilt.sub} />
          <ul className="mt-[clamp(20px,4dvh,44px)] grid grid-cols-[repeat(3,auto)] justify-between gap-y-[clamp(16px,3dvh,32px)]">
            {closingBuilt.items.map((item, index) => (
              <motion.li
                key={item.img}
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.36, delay: reducedMotion ? 0 : 0.06 + index * 0.05, ease: EASE }}
                className="min-w-0"
              >
                <img
                  src={item.img}
                  alt={`${item.title} 화면`}
                  className="h-[clamp(112px,23dvh,300px)] w-auto max-w-full rounded-md object-contain shadow-glass"
                />
                <p className="mt-12 text-deck-body-m font-bold leading-[1.4] text-text-pri md:text-[length:clamp(16px,2.2dvh,24px)]">{item.title}</p>
                <p className="mt-4 break-keep text-small-m leading-[1.5] text-text-sec md:text-[length:clamp(13px,1.7dvh,18px)]">{item.detail}</p>
              </motion.li>
            ))}
          </ul>
        </div>
      )
    }

    if (slide.id === 'with') {
      return (
        <CenterSlide label="With" title="함께한 분들">
          <p className="mt-[clamp(40px,7dvh,72px)] font-mono text-deck-meta-m text-text-meta md:text-deck-meta-d">후원</p>
          <ul className="mt-[clamp(16px,2.8dvh,28px)] flex flex-wrap justify-center gap-x-[clamp(32px,4.4vw,80px)] gap-y-16">
            {closingPartners.sponsors.map((name, index) => (
              <motion.li
                key={name}
                initial={reducedMotion ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.36, delay: reducedMotion ? 0 : 0.12 + index * 0.08, ease: EASE }}
                className="break-keep text-deck-title-m font-bold leading-[1.3] text-text-pri md:text-[length:clamp(26px,3.6dvh,40px)]"
              >
                {name}
              </motion.li>
            ))}
          </ul>
        </CenterSlide>
      )
    }

    if (slide.id === 'annual-exhibition' || slide.id === 'annual-digital') {
      const annual = closingAnnual[slide.id === 'annual-exhibition' ? 'exhibition' : 'digital']
      return (
        <div className="flex h-full flex-col justify-center">
          <SlideTitle label={annual.label} title={annual.title} />
          <dl className="mt-[clamp(28px,5.4dvh,64px)] grid grid-cols-2 gap-x-56 gap-y-[clamp(24px,4.4dvh,48px)] lg:grid-cols-3">
            {annual.metrics.map((metric, index) => (
              <motion.div
                key={metric.label}
                initial={reducedMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.44, delay: reducedMotion ? 0 : 0.1 + index * 0.08, ease: EASE }}
                className="min-w-0"
              >
                <dd className="whitespace-nowrap text-[length:clamp(36px,7dvh,76px)] font-bold leading-[1.1] tracking-normal text-purple-light tabular-nums">{metric.value}</dd>
                <dt className="mt-12 break-keep text-deck-body-m font-bold leading-[1.45] text-text-pri md:text-deck-body-d">{metric.label}</dt>
                <dd className="mt-8 break-keep text-deck-meta-m leading-[1.5] text-text-meta md:text-deck-meta-d">{metric.note}</dd>
              </motion.div>
            ))}
          </dl>
          <div className="mt-[clamp(28px,5.4dvh,64px)]">
            {annual.footnote && <p className="break-keep text-deck-body-m leading-[1.6] text-text-sec md:text-deck-body-d">{annual.footnote}</p>}
            <p className={`${annual.footnote ? 'mt-8 ' : ''}text-deck-meta-m leading-[1.5] text-text-meta md:text-deck-meta-d`}>{annual.source}</p>
          </div>
        </div>
      )
    }

    if (slide.id === 'huss-photo') {
      return (
        <div className="flex h-full min-h-0 flex-col justify-center">
          <SlideTitle label={closingHussPhoto.label} title={closingHussPhoto.title} sub={closingHussPhoto.sub} />
          <div className="mt-[clamp(20px,3.4dvh,40px)] grid gap-y-[clamp(14px,2.4dvh,28px)]">
            {closingHussPhoto.rows.map((row, rowIndex) => (
              <div key={row.key} className="grid grid-cols-[clamp(120px,12vw,220px)_repeat(5,auto)] items-start justify-between gap-x-[clamp(12px,1.4vw,24px)]">
                <p className="break-keep pt-4 font-mono text-deck-meta-m font-bold leading-[1.5] text-text-meta md:text-deck-meta-d">{row.label}</p>
                {closingShowcases[row.key].works.map((work, index) => (
                  <motion.figure
                    key={work.img}
                    initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: reducedMotion ? 0 : 0.4, delay: reducedMotion ? 0 : 0.08 + (rowIndex * 5 + index) * 0.04, ease: EASE }}
                    className="min-w-0 w-[calc(24dvh*0.7054)] max-w-full"
                  >
                    <img src={work.img} alt={`${work.rank} ${work.title.replace(/\n/g, ' ')}`} className="aspect-[632/896] w-full rounded-md object-cover shadow-glass" />
                    <figcaption className="mt-8 truncate text-[length:clamp(11px,1.3dvh,15px)] leading-[1.45] text-text-sec">
                      <span className="font-bold text-purple-light">{work.rank}</span> {work.names}
                    </figcaption>
                    <p className="truncate text-[length:clamp(11px,1.3dvh,15px)] leading-[1.45] text-text-meta">「{work.title.replace(/\n/g, ' ')}」</p>
                  </motion.figure>
                ))}
              </div>
            ))}
          </div>
        </div>
      )
    }

    if (slide.id === 'dept') {
      // 영상은 슬라이드 안에서 재생한다. 영상에 초점이 머물면 방향키가 영상 탐색으로 먹히므로
      // 클릭 뒤 초점을 바로 풀어 슬라이드 넘김 키가 계속 동작하게 한다.
      return (
        <div className="flex h-full min-h-0 flex-col justify-center">
          <SlideTitle label={closingDept.label} title={closingDept.title} />
          <div className="mt-[clamp(16px,3dvh,32px)] flex min-h-0 flex-1 items-center justify-center">
            <video
              src={closingDept.video}
              controls
              autoPlay
              muted
              loop
              playsInline
              tabIndex={-1}
              onMouseUp={(event) => event.currentTarget.blur()}
              onFocus={(event) => event.currentTarget.blur()}
              className="max-h-full w-auto max-w-full rounded-md bg-bg-base shadow-glass"
              style={{ maxHeight: 'calc(100dvh - 2*clamp(48px,8dvh,88px) - clamp(120px,18dvh,190px))' }}
            />
          </div>
        </div>
      )
    }

    if (slide.id === 'message') return <CenterSlide label="Message" title="교수님 말씀" />
    if (slide.id === 'photo') return <CenterSlide label="Group Photo" title="단체사진 촬영" />

    if (slide.id === 'bookplate' || slide.id === 'poster') {
      const show = closingShowcases[slide.id]
      // 같은 상끼리 묶어 순서대로 지연을 준다(우수상 세 작품이 왼쪽부터 차례로 뜬다).
      const orderInGroup = (work, index) => show.works.slice(0, index).filter((item) => item.reveal === work.reveal).length
      return (
        <div className="flex h-full min-h-0 flex-col justify-center">
          <SlideTitle label={show.label} title={show.title} sub={show.sub} />
          <div className="mt-[clamp(20px,4dvh,44px)] grid min-h-0 grid-cols-5 items-start gap-[clamp(16px,1.9vw,32px)]">
            {show.works.map((work, index) => (
              <AwardCard
                key={work.img}
                work={work}
                index={orderInGroup(work, index)}
                revealed={stepIndex >= work.reveal}
                reducedMotion={reducedMotion}
                onOpen={setOpenWork}
              />
            ))}
          </div>
        </div>
      )
    }

    if (slide.id === 'exhibition') {
      return (
        <div className="grid h-full min-h-0 items-center gap-64 lg:grid-cols-[auto_minmax(0,1fr)]">
          <motion.a
            href={closingExhibition.awardsUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${closingExhibition.exhibitionTitle} 전시 사이트 홈 새 탭에서 열기`}
            initial={reducedMotion ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reducedMotion ? 0 : 0.5, ease: EASE }}
            className="block"
          >
            <img src={closingExhibition.poster} alt={`${closingExhibition.exhibitionTitle} 포스터`} className="h-[calc(100dvh_-_2*clamp(48px,8dvh,88px))] w-auto rounded-md object-contain shadow-glass" />
          </motion.a>
          <div className="min-w-0">
            <SlideTitle label={closingExhibition.label} title={closingExhibition.title} />
            <p className="mt-[clamp(28px,5dvh,56px)] font-mono text-deck-meta-m text-text-meta md:text-deck-meta-d">{closingExhibition.exhibition}</p>
            <p className="mt-12 text-deck-display-m font-bold leading-[1.15] text-purple-light md:text-[length:clamp(40px,6.6dvh,72px)]">{closingExhibition.exhibitionTitle}</p>
            <p className="mt-[clamp(20px,3.4dvh,36px)] text-deck-body-m font-bold leading-[1.5] text-text-pri md:text-deck-body-d">{closingExhibition.counts}</p>
            <a
              href={closingExhibition.awardsUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.currentTarget.blur()}
              className="mt-[clamp(28px,5dvh,56px)] inline-flex h-56 items-center gap-12 rounded-md bg-purple-primary px-24 text-body-l-m font-bold text-text-pri shadow-btn transition-colors duration-fast ease-out hover:bg-purple-light md:text-body-l-d"
            >
              {closingExhibition.button}
            </a>
          </div>
        </div>
      )
    }

    return (
      <CenterSlide label={closingThanks.label} title={closingThanks.title}>
        <p className="mt-[clamp(40px,7dvh,72px)] font-mono text-deck-meta-m text-text-meta md:text-deck-meta-d">{closingThanks.afterLabel}</p>
        <p className="mt-12 text-deck-title-m font-bold leading-[1.3] text-purple-light md:text-deck-title-d">{closingThanks.afterPlace}</p>
      </CenterSlide>
    )
  }

  return (
    <main
      ref={rootRef}
      className="relative h-dvh w-full touch-none overflow-hidden bg-bg-base"
      aria-label={`${closingEvent.major} ${closingEvent.title}`}
      onWheel={(event) => {
        if (mapOpen || openWork) return
        if (Math.abs(event.deltaY) < 12) return
        moveWithLock(event.deltaY > 0 ? next : previous)
      }}
      onPointerMove={(event) => setPointer({ x: (event.clientX / window.innerWidth) * 100, y: (event.clientY / window.innerHeight) * 100 })}
      onTouchStart={(event) => { touchStartY.current = event.changedTouches[0]?.clientY ?? null }}
      onTouchEnd={(event) => {
        if (mapOpen || openWork) return
        const end = event.changedTouches[0]?.clientY
        if (touchStartY.current === null || end === undefined) return
        const distance = touchStartY.current - end
        if (Math.abs(distance) > 36) moveWithLock(distance > 0 ? next : previous)
        touchStartY.current = null
      }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-nebula-soft opacity-80" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-70" style={{ background: `radial-gradient(36rem circle at ${pointer.x}% ${pointer.y}%, rgb(var(--dah-purple-primary) / .08), transparent 62%)` }} />

      <Link to="/" aria-label="디지털인문예술전공 홈으로 돌아가기" className="absolute left-16 top-20 z-30 inline-flex h-40 w-40 items-center justify-center rounded-md bg-bg-elev/70 text-text-sec transition-colors duration-fast ease-out hover:bg-bg-elev hover:text-text-pri md:left-24 md:top-24 lg:left-32">
        <X size={16} aria-hidden="true" />
      </Link>
      <motion.button
        type="button"
        onClick={(event) => { event.currentTarget.blur(); setMapOpen(true) }}
        aria-label="전체 발표 순서 열기"
        whileTap={reducedMotion ? undefined : { scale: 0.96 }}
        transition={{ duration: 0.18, ease: EASE }}
        className="fixed bottom-[max(20px,env(safe-area-inset-bottom))] right-[max(20px,env(safe-area-inset-right))] z-40 inline-flex h-48 w-48 items-center justify-center rounded-md bg-bg-elev/70 text-text-sec transition-colors duration-fast ease-out hover:bg-purple-primary hover:text-text-pri md:bottom-24 md:right-24"
      >
        <LayoutGrid size={18} aria-hidden="true" />
      </motion.button>

      <section className="relative z-10 h-full">
        <AnimatePresence mode="sync" custom={direction}>
          <motion.div
            key={slide.id}
            custom={direction}
            variants={slideMotion}
            initial={reducedMotion ? false : 'enter'}
            animate={reducedMotion ? { opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' } : 'center'}
            exit={reducedMotion ? undefined : 'exit'}
            className={`absolute inset-0 overflow-hidden ${slide.id === 'cover' ? 'p-0' : `${PAD_X} ${PAD_Y}`}`}
          >
            <div className="relative z-10 h-full">{renderSlide()}</div>
          </motion.div>
        </AnimatePresence>
      </section>

      <AnimatePresence>
        {openWork && <Lightbox key={openWork.img} work={openWork} onClose={() => setOpenWork(null)} reducedMotion={reducedMotion} />}
      </AnimatePresence>

      <AnimatePresence>
        {mapOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="전체 발표 순서"
            initial={reducedMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reducedMotion ? undefined : { opacity: 0, y: 8 }}
            transition={{ duration: reducedMotion ? 0 : 0.32, ease: EASE }}
            className={`absolute inset-0 z-50 overflow-y-auto bg-bg-base/95 ${PAD_X} ${PAD_Y} backdrop-blur-glass`}
          >
            <div className="flex items-start justify-between gap-24">
              <div>
                <Eyebrow>전체 순서</Eyebrow>
                <h2 className="mt-16 text-deck-title-m font-bold leading-[1.25] text-text-pri md:text-deck-title-d">원하는 화면으로 바로 이동</h2>
              </div>
              <button type="button" onClick={() => setMapOpen(false)} aria-label="발표 순서 닫기" className="inline-flex h-40 w-40 shrink-0 items-center justify-center rounded-md bg-bg-elev text-text-sec transition-colors duration-fast ease-out hover:text-text-pri">
                <X size={17} aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="전체 발표 순서" className="mt-[clamp(32px,6dvh,64px)] grid grid-cols-2 gap-12 sm:grid-cols-3 md:gap-16 lg:grid-cols-5">
              {SLIDES.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => jumpTo(index)}
                  aria-current={index === slideIndex ? 'page' : undefined}
                  className={`flex h-[clamp(96px,13dvh,136px)] flex-col justify-between rounded-md px-16 py-16 text-left transition-colors duration-fast ease-out md:px-20 ${index === slideIndex ? 'bg-purple-primary/25' : 'bg-bg-elev/60 hover:bg-bg-elev'}`}
                >
                  <span className="font-mono text-deck-meta-m text-text-meta md:text-deck-meta-d">{String(index + 1).padStart(2, '0')}</span>
                  <strong className="block break-keep text-body-l-m font-bold leading-[1.4] text-text-pri md:text-body-l-d">{item.label}</strong>
                </button>
              ))}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}

export default ClosingDeck2026_2
