import { Extension } from '@tiptap/core'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'

const MM_TO_PX = 96 / 25.4
export const PAGE_GUTTER_PX = 24
const GAP_WING_PX = 12
export const pageLayoutKey = new PluginKey('handoverPageLayout')

const mm = (value) => Number(value || 0) * MM_TO_PX

export function calculatePageBreaks(events, page, gutterPx = PAGE_GUTTER_PX) {
  const pageHeight = mm(page.height)
  const topSpace = mm(page.top) + Number(page.reservedTopPx || 0)
  const bottomSpace = mm(page.bottom) + Number(page.reservedBottomPx || 0)
  const usable = Math.max(1, pageHeight - topSpace - bottomSpace)
  const breaks = []
  let pageStart = 0
  let pageNumber = 1

  const ordered = [...events].sort((a, b) => a.pos - b.pos)
  for (let index = 0; index < ordered.length; index += 1) {
    const event = ordered[index]
    const top = Number(event.top) || 0
    const height = Math.max(0, Number(event.height) || 0)
    if (event.kind === 'manual') {
      const used = Math.max(0, top + height - pageStart)
      const remaining = Math.max(0, usable - used)
      pageNumber += 1
      breaks.push({
        pos: event.pos,
        endPos: event.endPos,
        top,
        height: remaining + bottomSpace + gutterPx + topSpace,
        whiteBefore: remaining + bottomSpace,
        page: pageNumber,
        kind: 'manual',
        row: false,
        cells: [],
      })
      pageStart = top + height
      continue
    }

    const used = Math.max(0, top - pageStart)
    let keepEnd = index
    while (ordered[keepEnd]?.keepWithNext === true) {
      const keepNext = ordered[keepEnd + 1]
      if (!keepNext || keepNext.kind === 'manual') break
      keepEnd += 1
    }
    const lastKept = ordered[keepEnd]
    const keepHeight = Math.max(height, (Number(lastKept?.top) || 0) + Math.max(0, Number(lastKept?.height) || 0) - top)
    const keepGroup = keepEnd > index && keepHeight <= usable
    if (used > 0.5 && (used + height > usable || (keepGroup && used + keepHeight > usable))) {
      const remaining = Math.max(0, usable - used)
      pageNumber += 1
      breaks.push({
        pos: event.pos,
        top,
        height: remaining + bottomSpace + gutterPx + topSpace,
        whiteBefore: remaining + bottomSpace,
        page: pageNumber,
        kind: 'auto',
        row: event.row === true,
        cells: event.cells || [],
        basePaddingPx: Math.max(0, Number(event.basePaddingPx) || 0),
      })
      pageStart = top
    }
  }

  return breaks
}

function gapDOM(spec, page) {
  const el = document.createElement('div')
  el.className = 'gd-auto-page-gap'
  el.setAttribute('data-gd-page-gap', spec.kind)
  el.setAttribute('data-page-number', String(spec.page))
  el.setAttribute('aria-hidden', 'true')
  const gutterEnd = spec.whiteBefore + PAGE_GUTTER_PX
  el.style.height = `${spec.height}px`
  el.style.background = `linear-gradient(to bottom, #fff 0 ${spec.whiteBefore}px, #d9d9da ${spec.whiteBefore}px, #f5f5f5 ${spec.whiteBefore + 3}px, #f5f5f5 ${spec.whiteBefore + 21}px, #d9d9da ${gutterEnd}px, #fff ${gutterEnd}px 100%) ${GAP_WING_PX}px 0 / calc(100% - ${GAP_WING_PX * 2}px) 100% no-repeat, linear-gradient(#f5f5f5, #f5f5f5) 0 ${spec.whiteBefore}px / 100% ${PAGE_GUTTER_PX}px no-repeat`
  el.style.position = 'relative'
  el.style.left = `-${mm(page.left) + GAP_WING_PX}px`
  el.style.width = `calc(100% + ${mm(page.left) + mm(page.right) + GAP_WING_PX * 2}px)`
  return el
}

function collapsedMargin(a, b) {
  return Math.max(0, a, b) + Math.min(0, a, b)
}

export function rowSpacerHeight(rowDom) {
  const marker = rowDom?.querySelector?.('td[data-gd-page-gap], th[data-gd-page-gap]')
  if (!marker) return 0
  const styles = getComputedStyle(marker)
  const gap = Number.parseFloat(styles.getPropertyValue('--gd-page-gap-height'))
  const padding = Number.parseFloat(styles.getPropertyValue('--gd-page-gap-base-padding')) || 0
  return Number.isFinite(gap) ? Math.max(0, gap - padding) : 0
}

export function measurePageLayout(editor, pageRef, page) {
  const view = editor?.view
  if (!view || view.isDestroyed || !pageRef) return { breaks: [], decorations: [] }
  const scale = pageRef.getBoundingClientRect().width / pageRef.offsetWidth || 1
  const events = []
  let flowY = 0
  let previousMarginBottom = 0

  view.state.doc.forEach((node, offset) => {
    const pos = offset
    const dom = view.nodeDOM(pos)
    if (!dom?.getBoundingClientRect) return
    const styles = getComputedStyle(dom)
    const marginTop = Number.parseFloat(styles.marginTop) || 0
    const marginBottom = Number.parseFloat(styles.marginBottom) || 0
    const top = flowY + collapsedMargin(previousMarginBottom, marginTop)
    const height = dom.getBoundingClientRect().height / scale

    if (node.type.name === 'pageBreak') {
      const gap = Number.parseFloat(styles.getPropertyValue('--gd-page-gap-height')) || 0
      const baseHeight = Math.max(0, height - gap)
      events.push({ pos, endPos: pos + node.nodeSize, top, height: baseHeight, kind: 'manual' })
      flowY = top + baseHeight
      previousMarginBottom = 6
      return
    }

    if (node.type.name === 'table') {
      const rows = []
      let rowOffset = 0
      let spacerTotal = 0
      let firstRowTop = null
      node.forEach((row) => {
        const rowPos = pos + 1 + rowOffset
        const rowDom = view.nodeDOM(rowPos)
        const rowSpacer = rowSpacerHeight(rowDom)
        if (rowDom?.getBoundingClientRect) {
          const rect = rowDom.getBoundingClientRect()
          if (firstRowTop == null) firstRowTop = rect.top
          const rowHeight = Math.max(0, rect.height / scale - rowSpacer)
          const cells = []
          let cellOffset = 0
          let basePaddingPx = 0
          row.forEach((cell) => {
            const cellPos = rowPos + 1 + cellOffset
            const cellDom = view.nodeDOM(cellPos)
            cells.push({ from: cellPos, to: cellPos + cell.nodeSize })
            if (cellDom) {
              const cellStyles = getComputedStyle(cellDom)
              const storedPadding = Number.parseFloat(cellStyles.getPropertyValue('--gd-page-gap-base-padding'))
              const padding = Number.isFinite(storedPadding) ? storedPadding : Number.parseFloat(cellStyles.paddingTop) || 0
              basePaddingPx = Math.max(basePaddingPx, padding)
            }
            cellOffset += cell.nodeSize
          })
          rows.push({ pos: rowPos, row, rowDom, rowHeight, rowSpacer, cells, basePaddingPx })
          spacerTotal += rowSpacer
        }
        rowOffset += row.nodeSize
      })
      let rowY = top + (firstRowTop == null ? 0 : (firstRowTop - dom.getBoundingClientRect().top) / scale)
      for (const item of rows) {
        events.push({ pos: item.pos, top: rowY, height: item.rowHeight, row: true, cells: item.cells, basePaddingPx: item.basePaddingPx, keepWithNext: item.pos === rows[0]?.pos })
        rowY += item.rowHeight
      }
      flowY = top + Math.max(0, height - spacerTotal)
      previousMarginBottom = marginBottom
      return
    }

    const gap = dom.classList?.contains('gd-pagebreak-layout')
      ? Number.parseFloat(styles.getPropertyValue('--gd-page-gap-height')) || 0
      : 0
    const baseHeight = Math.max(0, height - gap)
    events.push({ pos, top, height: baseHeight, keepWithNext: node.type.name === 'heading' })
    flowY = top + baseHeight
    previousMarginBottom = marginBottom
  })

  const breaks = calculatePageBreaks(events, page)
  const decorations = breaks.flatMap((spec) => {
    if (spec.kind === 'manual') {
      return [Decoration.node(spec.pos, spec.endPos, {
        class: 'gd-pagebreak-layout',
        'data-gd-page-gap': 'manual',
        'data-page-number': String(spec.page),
        style: `--gd-page-gap-height:${spec.height}px;--gd-page-gap-white-before:${spec.whiteBefore}px;--gd-page-gap-label-top:${spec.whiteBefore + PAGE_GUTTER_PX / 2 - 8}px;position:relative;left:-${mm(page.left) + GAP_WING_PX}px;width:calc(100% + ${mm(page.left) + mm(page.right) + GAP_WING_PX * 2}px);`,
      })]
    }
    if (spec.row) {
      return spec.cells.map((cell, index) => {
        const attrs = {
          class: 'gd-auto-page-start-cell',
          style: `--gd-page-gap-height:${spec.height}px;--gd-page-gap-white-before:${spec.whiteBefore}px;--gd-page-gap-label-top:${spec.whiteBefore + PAGE_GUTTER_PX / 2 - 8}px;--gd-page-gap-base-padding:${spec.basePaddingPx}px;--gd-page-left:${mm(page.left)}px;--gd-page-width:${mm(page.width)}px;`,
        }
        if (index === 0) {
          attrs['data-gd-page-gap'] = spec.kind
          attrs['data-gd-page-number'] = String(spec.page)
        }
        return Decoration.node(cell.from, cell.to, attrs)
      })
    }
    return [Decoration.widget(
      spec.pos,
      () => gapDOM(spec, page),
      { key: `gd-page-gap-${spec.kind}-${spec.pos}-${Math.round(spec.height * 100)}`, side: spec.kind === 'manual' ? 1 : -1, ignoreSelection: true },
    )]
  })
  return { breaks, decorations }
}

export const PageLayout = Extension.create({
  name: 'pageLayout',
  addProseMirrorPlugins() {
    return [new Plugin({
      key: pageLayoutKey,
      state: {
        init: () => ({ decorations: DecorationSet.empty, signature: '' }),
        apply(tr, previous) {
          const payload = tr.getMeta(pageLayoutKey)
          if (payload) {
            return {
              decorations: DecorationSet.create(tr.doc, payload.decorations || []),
              signature: payload.signature || '',
            }
          }
          if (tr.docChanged) return { ...previous, decorations: previous.decorations.map(tr.mapping, tr.doc) }
          return previous
        },
      },
      props: {
        decorations(state) {
          return pageLayoutKey.getState(state)?.decorations || DecorationSet.empty
        },
      },
    })]
  },
})
