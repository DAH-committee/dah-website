// 문서 편집기 메뉴 항목: 상단 메뉴와 우클릭 메뉴가 같이 쓴다.
// 하위 메뉴는 항상 항목 오른쪽 옆으로 펼치고, 오른쪽에 자리가 없으면 왼쪽으로 뒤집는다(스크롤 영역에 잘리지 않게 화면 고정 위치).
import { useLayoutEffect, useRef, useState } from 'react'
import { Check, ChevronRight } from 'lucide-react'

const VIEW_GAP = 8

function SubPanel({ anchor, children }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ top: -9999, left: -9999 })
  useLayoutEffect(() => {
    const a = anchor.current?.getBoundingClientRect()
    const p = ref.current
    if (!a || !p) return
    const w = p.offsetWidth
    const h = Math.min(p.scrollHeight, window.innerHeight - VIEW_GAP * 2)
    let left = a.right - 2
    if (left + w > window.innerWidth - VIEW_GAP) left = Math.max(VIEW_GAP, a.left - w + 2)
    let top = a.top - 6
    if (top + h > window.innerHeight - VIEW_GAP) top = Math.max(VIEW_GAP, window.innerHeight - VIEW_GAP - h)
    setPos({ top, left })
  }, [anchor])
  return (
    <div
      ref={ref}
      className="gd-menu__panel gd-menu__sub"
      style={{ position: 'fixed', top: pos.top, left: pos.left, maxHeight: `calc(100vh - ${VIEW_GAP * 2}px)`, overflowY: 'auto' }}
    >
      {children}
    </div>
  )
}

function SubItem({ item, close }) {
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)
  return (
    <div ref={wrap} className="gd-menu__subwrap" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button type="button" className={`gd-menu__item${open ? ' is-open' : ''}`} disabled={item.disabled} onClick={() => setOpen(true)}>
        <span className="gd-menu__check">{item.icon || null}</span>
        <span className="gd-menu__label">{item.label}</span>
        <ChevronRight size={16} className="gd-menu__arrow" />
      </button>
      {open && !item.disabled && (
        <SubPanel anchor={wrap}>
          <MenuItems items={item.children} close={close} />
        </SubPanel>
      )}
    </div>
  )
}

export function MenuItems({ items, close }) {
  return items.map((it, i) =>
    it === '-' ? (
      <div key={i} className="gd-menu__sep" />
    ) : it.children ? (
      <SubItem key={i} item={it} close={close} />
    ) : (
      <button key={i} type="button" className="gd-menu__item" disabled={it.disabled} onClick={() => { close(); it.onClick?.() }}>
        <span className="gd-menu__check">{it.checked ? <Check size={16} /> : it.icon || null}</span>
        <span className="gd-menu__label">{it.label}</span>
        {it.hint && <span className="gd-menu__hint">{it.hint}</span>}
      </button>
    )
  )
}
