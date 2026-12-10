import { useCallback, useEffect, useRef, useState } from 'react'
import { PageFlip } from 'page-flip'

// 디인예 브랜드 북 23쪽을 페이지 안에서 넘겨 보는 책.
// 애뉴얼 리포트 책 화면과 같은 방식: 양옆 화살표, 아래 쪽 표시와 진행 막대, 방향키 넘김.
// 책 옆면에 남은 쪽만큼 종이 두께를 쌓고, 가운데 제본선 그림자와 바닥 그림자로 입체를 만든다.
const TOTAL = 23
const RATIO = 1073 / 756
const src = (i) => `/branding/diinye/book/${String(i + 1).padStart(2, '0')}.webp`
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function BrandBook() {
  const stageRef = useRef(null)
  const hostRef = useRef(null)
  const flipRef = useRef(null)
  const curRef = useRef(0)
  const busyRef = useRef(false)
  const [cur, setCur] = useState(0)
  const [size, setSize] = useState(null)
  const [on, setOn] = useState(false)
  curRef.current = cur

  useEffect(() => {
    const measure = () => {
      const w = stageRef.current?.clientWidth || 0
      const portrait = w < 640
      const room = w - (portrait ? 0 : 160)
      const pw = Math.floor(portrait ? Math.min(w - 24, 480) : Math.min(room / 2, 440))
      setSize((prev) => (prev && prev.pw === pw && prev.portrait === portrait ? prev : { pw, ph: Math.round(pw * RATIO), portrait }))
    }
    measure()
    let t
    const onResize = () => {
      clearTimeout(t)
      t = setTimeout(measure, 200)
    }
    window.addEventListener('resize', onResize)
    return () => {
      clearTimeout(t)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  useEffect(() => {
    if (!size || !hostRef.current) return undefined
    const host = hostRef.current
    // 레티나에서 흐리지 않게 배율만큼 크게 그리고 화면에서는 줄인다
    const k = Math.min(2, Math.max(1, Math.round(window.devicePixelRatio || 1)))
    const bookW = size.portrait ? size.pw : size.pw * 2
    const node = document.createElement('div')
    node.style.cssText = `width:${bookW * k}px;height:${size.ph * k}px;transform:scale(${1 / k});transform-origin:0 0;position:absolute;left:0;top:0`
    host.appendChild(node)
    const flip = new PageFlip(node, {
      width: size.pw * k,
      height: size.ph * k,
      size: 'fixed',
      showCover: true,
      usePortrait: size.portrait,
      mobileScrollSupport: false,
      drawShadow: true,
      maxShadowOpacity: 0.5,
      flippingTime: reduced() ? 160 : 760,
      swipeDistance: 24 * k,
      autoSize: false,
      startPage: curRef.current,
    })
    setOn(false)
    let alive = true
    const first = new Image()
    first.onload = first.onerror = () => alive && requestAnimationFrame(() => setOn(true))
    first.src = src(curRef.current)
    flip.loadFromImages(Array.from({ length: TOTAL }, (_, i) => src(i)))
    // 기본 그리기는 빈 쪽 자리를 흰색으로 칠한다. 표지만 보일 때 왼쪽이 흰 판으로 남지 않게 투명하게 지운다.
    try {
      flip.getRender().clear = function clearTransparent() {
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
      }
      flip.getUI().getMousePos = (x, y) => {
        const r = node.getBoundingClientRect()
        return { x: (x - r.left) * k, y: (y - r.top) * k }
      }
    } catch {
      /* 내부 구조가 바뀐 경우 기본 동작 유지 */
    }
    flip.on('flip', (e) => setCur(e.data))
    flip.on('changeState', (e) => {
      busyRef.current = e.data === 'flipping' || e.data === 'user_fold'
    })
    flipRef.current = flip
    return () => {
      alive = false
      flipRef.current = null
      try {
        flip.destroy()
      } catch {
        /* 이미 해제됨 */
      }
      node.remove()
    }
  }, [size])

  // 라이브러리의 flipPrev는 책이 가운데 있으면 왼쪽 모서리를 못 찾는 경우가 있어 왼쪽 가장자리 좌표로 직접 넘긴다
  const step = useCallback((d) => {
    const f = flipRef.current
    if (!f || busyRef.current) return
    try {
      if (d > 0) f.flipNext('bottom')
      else {
        const r = f.getRender().getRect()
        f.flipController.flip({ x: r.left + 10, y: r.height - 2 })
      }
    } catch {
      if (d > 0) f.flipNext()
      else f.flipPrev()
    }
  }, [])

  const jump = (n) => {
    const f = flipRef.current
    if (!f) return
    try {
      f.turnToPage(n)
    } catch {
      /* 해제 중 */
    }
    setCur(f.getCurrentPageIndex ? f.getCurrentPageIndex() : n)
  }

  const onKey = (e) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      step(1)
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      step(-1)
    }
  }

  const spread = size && !size.portrait
  const bookW = size ? (spread ? size.pw * 2 : size.pw) : 0
  // 지금 보이는 종이 면: 표지는 오른쪽 한 쪽만, 펼침은 양쪽
  const cover = spread && cur === 0
  const face = size ? { left: cover ? size.pw : 0, width: cover ? size.pw : bookW } : null
  // 남은 쪽 수만큼 옆면 두께(최대 12px)
  const leftPages = cur
  const rightPages = Math.max(0, TOTAL - 1 - (spread && cur > 0 ? cur + 1 : cur))
  const thick = (n) => Math.round((n / TOTAL) * 12)
  const label = cur === 0 ? '표지' : spread && cur + 1 < TOTAL ? `${cur + 1}-${cur + 2} / ${TOTAL}` : `${cur + 1} / ${TOTAL}`

  return (
    <div className="dy-flip" role="region" aria-label="디인예 브랜드 북" tabIndex={0} onKeyDown={onKey}>
      <div ref={stageRef} className="dy-flip-stage">
        <div className="dy-flip-book" data-on={on || undefined} style={size ? { width: bookW, height: size.ph } : undefined}>
          {face && (
            <div
              className="dy-flip-block"
              aria-hidden="true"
              style={{ left: face.left, width: face.width, '--l': `${spread && !cover ? thick(leftPages) : 0}px`, '--r': `${thick(rightPages)}px` }}
            />
          )}
          <div ref={hostRef} className="dy-flip-host" />
          {spread && !cover && <span className="dy-flip-spine" aria-hidden="true" />}
        </div>
        <button type="button" className="dy-flip-arrow is-l" aria-label="이전 쪽" onClick={() => step(-1)} disabled={cur === 0}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button type="button" className="dy-flip-arrow is-r" aria-label="다음 쪽" onClick={() => step(1)} disabled={cur >= TOTAL - 1}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
        </button>
      </div>
      <div className="dy-flip-foot">
        <span className="dy-flip-label" aria-live="polite">{label}</span>
        <div className="dy-flip-range" style={{ '--p': `${(cur / (TOTAL - 1)) * 100}%` }}>
          <span className="dy-flip-track" />
          <span className="dy-flip-fill" />
          <span className="dy-flip-thumb" />
          <input type="range" min={0} max={TOTAL - 1} value={cur} onChange={(e) => jump(Number(e.target.value))} aria-label="쪽 이동" />
        </div>
        <span className="dy-flip-hint">← → 키로 넘기기</span>
      </div>
    </div>
  )
}

export default BrandBook
