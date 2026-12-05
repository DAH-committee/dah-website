// 문서 우클릭 메뉴: 구글 독스와 같은 순서(자르기, 복사, 붙여넣기, 삭제 / 표 작업 / 링크, 댓글 / 작업 더보기).
// 표 안에서만 표 항목이 나온다. 편집 중이 아니면 고치는 항목은 흐리게 두고 복사와 링크 보기만 쓴다.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  AlignHorizontalJustifyCenter, BetweenHorizontalStart, BetweenVerticalStart, ClipboardPaste, ClipboardType, Copy, EllipsisVertical,
  Link2, ListRestart, MessageSquarePlus, Pin, Rows3, Columns3, Scissors, TableCellsMerge, TableCellsSplit, Trash2,
} from 'lucide-react'
import { MenuItems } from './DocMenu'
import { distributeColumns, distributeRows, inTable, setRowRepeat, setTableAttrs, tableInfo } from './tableOps'

const VIEW_GAP = 8

function textToNodes(text) {
  const lines = text.replace(/\r\n?/g, '\n').split('\n')
  if (lines.length === 1) return { type: 'text', text: lines[0] }
  return lines.map((line) => (line ? { type: 'paragraph', content: [{ type: 'text', text: line }] } : { type: 'paragraph' }))
}

export default function DocContextMenu({ editor, x, y, editing, canComment, onClose, onLink, onComment, onImage, onNotify }) {
  const ref = useRef(null)
  const [pos, setPos] = useState({ top: y, left: x, ready: false })

  // 마우스 위치에 띄우되 화면 가장자리에서 잘리지 않게 다시 재서 맞춘다(글꼴과 아이콘이 그려진 뒤 크기가 바뀔 수 있어 크기가 바뀔 때마다 반복)
  useLayoutEffect(() => {
    const p = ref.current
    if (!p) return undefined
    const place = () => {
      const w = p.offsetWidth
      const h = Math.min(p.scrollHeight, window.innerHeight - VIEW_GAP * 2)
      const left = Math.max(VIEW_GAP, Math.min(x, window.innerWidth - w - VIEW_GAP))
      const top = Math.max(VIEW_GAP, Math.min(y, window.innerHeight - h - VIEW_GAP))
      setPos((cur) => (cur.top === top && cur.left === left && cur.ready ? cur : { top, left, ready: true }))
    }
    place()
    const ro = new ResizeObserver(place)
    ro.observe(p)
    const frame = window.requestAnimationFrame(place)
    document.fonts?.ready?.then(place)
    return () => { ro.disconnect(); window.cancelAnimationFrame(frame) }
  }, [x, y])

  useEffect(() => {
    const off = (e) => { if (!ref.current?.contains(e.target)) onClose() }
    const esc = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', off)
    document.addEventListener('keydown', esc)
    window.addEventListener('resize', onClose)
    window.addEventListener('blur', onClose)
    const onScroll = (e) => {
      if (e.target instanceof Element && e.target.closest('.gd-ctx, .gd-menu__sub')) return
      onClose()
    }
    document.addEventListener('scroll', onScroll, true)
    return () => {
      document.removeEventListener('mousedown', off)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('resize', onClose)
      window.removeEventListener('blur', onClose)
      document.removeEventListener('scroll', onScroll, true)
    }
  }, [onClose])

  const state = editor.state
  const hasSel = !state.selection.empty
  const inT = inTable(state)
  const info = inT ? tableInfo(editor) : null
  const chain = () => editor.chain().focus()
  const clip = (cmd) => { editor.view.focus(); document.execCommand(cmd) }

  async function paste(plain) {
    editor.view.focus()
    try {
      if (!plain && navigator.clipboard.read) {
        const items = await navigator.clipboard.read()
        for (const it of items) {
          if (it.types.includes('text/html')) {
            const html = await (await it.getType('text/html')).text()
            chain().insertContent(html).run()
            return
          }
        }
      }
      const text = await navigator.clipboard.readText()
      if (text) chain().insertContent(textToNodes(text)).run()
    } catch {
      onNotify?.('브라우저가 붙여넣기를 막았습니다. 키보드 ⌘V를 눌러 주세요.')
    }
  }

  const edit = !editing
  const items = [
    { label: '잘라내기', hint: '⌘X', icon: <Scissors size={16} />, disabled: edit || !hasSel, onClick: () => clip('cut') },
    { label: '복사', hint: '⌘C', icon: <Copy size={16} />, disabled: !hasSel, onClick: () => clip('copy') },
    { label: '붙여넣기', hint: '⌘V', icon: <ClipboardPaste size={16} />, disabled: edit, onClick: () => paste(false) },
    { label: '서식 없이 붙여넣기', hint: '⌘+Shift+V', icon: <ClipboardType size={16} />, disabled: edit, onClick: () => paste(true) },
    { label: '삭제', icon: <Trash2 size={16} />, disabled: edit || !hasSel, onClick: () => chain().deleteSelection().run() },
  ]

  if (editor.isActive('orderedList') || editor.isActive('listItem')) {
    items.push('-', {
      label: '번호매김 다시 시작',
      icon: <ListRestart size={16} />,
      disabled: edit || !editor.isActive('orderedList'),
      onClick: () => chain().updateAttributes('orderedList', { start: 1 }).run(),
    })
  }

  if (inT) {
    const align = info?.tableAttrs?.align || 'left'
    items.push(
      '-',
      { label: info?.headerRow ? '제목 행 해제' : '제목 행 삽입', icon: <Rows3 size={16} />, disabled: edit, onClick: () => chain().toggleHeaderRow().run() },
      '-',
      { label: '위에 행 1개 삽입', icon: <BetweenHorizontalStart size={16} />, disabled: edit, onClick: () => chain().addRowBefore().run() },
      { label: '아래에 행 1개 삽입', icon: <BetweenHorizontalStart size={16} />, disabled: edit, onClick: () => chain().addRowAfter().run() },
      { label: '왼쪽에 열 1개 삽입', icon: <BetweenVerticalStart size={16} />, disabled: edit, onClick: () => chain().addColumnBefore().run() },
      { label: '오른쪽에 열 1개 삽입', icon: <BetweenVerticalStart size={16} />, disabled: edit, onClick: () => chain().addColumnAfter().run() },
      '-',
      { label: '표 삭제', icon: <Trash2 size={16} />, disabled: edit, onClick: () => chain().deleteTable().run() },
      '-',
      { label: '행을 헤더로 고정', icon: <Pin size={16} />, checked: false, disabled: edit, onClick: () => setRowRepeat(editor, true) },
      { label: '셀 나누기', icon: <TableCellsSplit size={16} />, disabled: edit || !editor.can().splitCell(), onClick: () => chain().splitCell().run() },
      {
        label: '표 정렬',
        icon: <AlignHorizontalJustifyCenter size={16} />,
        disabled: edit,
        children: [
          { label: '왼쪽', checked: align === 'left', onClick: () => setTableAttrs(editor, { align: 'left' }) },
          { label: '가운데', checked: align === 'center', onClick: () => setTableAttrs(editor, { align: 'center' }) },
          { label: '오른쪽', checked: align === 'right', onClick: () => setTableAttrs(editor, { align: 'right' }) },
        ],
      },
      { label: '행 균등 배치', icon: <Rows3 size={16} />, disabled: edit, onClick: () => distributeRows(editor) },
      { label: '열 균등 배치', icon: <Columns3 size={16} />, disabled: edit, onClick: () => distributeColumns(editor) },
    )
  }

  items.push(
    '-',
    { label: '링크 삽입', hint: '⌘K', icon: <Link2 size={16} />, disabled: edit, onClick: onLink },
    '-',
    { label: '댓글', hint: '⌘+옵션+M', icon: <MessageSquarePlus size={16} />, disabled: !canComment, onClick: onComment },
    '-',
    {
      label: '작업 더보기',
      icon: <EllipsisVertical size={16} />,
      children: [
        { label: '모두 선택', hint: '⌘A', onClick: () => chain().selectAll().run() },
        '-',
        { label: '굵게', hint: '⌘B', checked: editor.isActive('bold'), disabled: edit, onClick: () => chain().toggleBold().run() },
        { label: '기울임', hint: '⌘I', checked: editor.isActive('italic'), disabled: edit, onClick: () => chain().toggleItalic().run() },
        { label: '밑줄', hint: '⌘U', checked: editor.isActive('underline'), disabled: edit, onClick: () => chain().toggleUnderline().run() },
        { label: '취소선', checked: editor.isActive('strike'), disabled: edit, onClick: () => chain().toggleStrike().run() },
        { label: '링크 제거', disabled: edit || !editor.isActive('link'), onClick: () => chain().extendMarkRange('link').unsetLink().run() },
        { label: '서식 지우기', hint: '⌘\\', disabled: edit, onClick: () => chain().unsetAllMarks().clearNodes().run() },
        '-',
        { label: '글머리 기호 목록', checked: editor.isActive('bulletList'), disabled: edit, onClick: () => chain().toggleBulletList().run() },
        { label: '번호 목록', checked: editor.isActive('orderedList'), disabled: edit, onClick: () => chain().toggleOrderedList().run() },
        { label: '체크리스트', checked: editor.isActive('taskList'), disabled: edit, onClick: () => chain().toggleTaskList().run() },
        '-',
        { label: '이미지 삽입', disabled: edit, onClick: onImage },
        { label: '표 삽입 (3 x 3)', disabled: edit || inT, onClick: () => chain().insertTable({ rows: 3, cols: 3, withHeaderRow: false }).run() },
        { label: '가로줄 삽입', disabled: edit, onClick: () => chain().setHorizontalRule().run() },
        { label: '쪽 나눔 삽입', hint: '⌘+Enter', disabled: edit, onClick: () => chain().breakPageAtCursor().run() },
        ...(inT ? ['-',
          { label: '행 삭제', disabled: edit, onClick: () => chain().deleteRow().run() },
          { label: '열 삭제', disabled: edit, onClick: () => chain().deleteColumn().run() },
          { label: '셀 병합', icon: <TableCellsMerge size={16} />, disabled: edit || !editor.can().mergeCells(), onClick: () => chain().mergeCells().run() },
        ] : []),
      ],
    },
  )

  return (
    <div
      ref={ref}
      className="gd-menu__panel gd-pop gd-ctx"
      role="menu"
      style={{ position: 'fixed', top: pos.top, left: pos.left, visibility: pos.ready ? 'visible' : 'hidden', maxHeight: `calc(100vh - ${VIEW_GAP * 2}px)` }}
      onMouseDown={(e) => e.preventDefault()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <MenuItems items={items} close={onClose} />
    </div>
  )
}
