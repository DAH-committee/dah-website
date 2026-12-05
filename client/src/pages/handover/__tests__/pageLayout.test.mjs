import test from 'node:test'
import assert from 'node:assert/strict'
import { calculatePageBreaks } from '../pageLayout.js'

const page = { height: 254, top: 0, bottom: 0, left: 0, right: 0 }

test('fits blocks on one page without a spacer', () => {
  const breaks = calculatePageBreaks([
    { pos: 1, top: 0, height: 360 },
    { pos: 362, top: 380, height: 420 },
  ], page)
  assert.equal(breaks.length, 0)
})

test('moves a whole block to the next page when it would overflow', () => {
  const breaks = calculatePageBreaks([
    { pos: 1, top: 0, height: 700 },
    { pos: 702, top: 700, height: 300 },
  ], page)
  assert.deepEqual(breaks.map(({ pos, page: number, kind }) => [pos, number, kind]), [[702, 2, 'auto']])
  assert.ok(Math.abs(breaks[0].height - 284) < 1e-6)
})

test('places table page boundaries between rows', () => {
  const breaks = calculatePageBreaks([
    { pos: 2, top: 0, height: 490, row: true, cells: [{ from: 3, to: 5 }, { from: 5, to: 7 }, { from: 7, to: 9 }] },
    { pos: 15, top: 490, height: 500, row: true, cells: [{ from: 16, to: 18 }, { from: 18, to: 20 }, { from: 20, to: 22 }] },
  ], page)
  assert.equal(breaks.length, 1)
  assert.equal(breaks[0].pos, 15)
  assert.equal(breaks[0].row, true)
  assert.equal(breaks[0].cells.length, 3)
})

test('keeps an explicit page break and fills the remaining page', () => {
  const breaks = calculatePageBreaks([
    { pos: 1, top: 0, height: 100 },
    { pos: 102, endPos: 103, top: 100, height: 22, kind: 'manual' },
    { pos: 104, top: 122, height: 100 },
  ], page)
  assert.equal(breaks.length, 1)
  assert.equal(breaks[0].pos, 102)
  assert.equal(breaks[0].endPos, 103)
  assert.equal(breaks[0].kind, 'manual')
  assert.equal(breaks[0].page, 2)
  assert.ok(Math.abs(breaks[0].height - 862) < 1e-6)
})

test('accounts for configured margins and reserved header space', () => {
  const breaks = calculatePageBreaks([
    { pos: 1, top: 0, height: 690 },
    { pos: 702, top: 690, height: 100 },
  ], { ...page, top: 25.4, bottom: 25.4, reservedTopPx: 10 })
  assert.equal(breaks.length, 1)
  assert.equal(breaks[0].pos, 702)
  assert.ok(Math.abs(breaks[0].height - 294) < 1e-6)
})


test('moves a table header with its first data row when the header would be stranded', () => {
  const breaks = calculatePageBreaks([
    { pos: 1, top: 0, height: 700 },
    { pos: 702, top: 700, height: 100, row: true, keepWithNext: true, cells: [{ from: 703, to: 705 }] },
    { pos: 715, top: 800, height: 200, row: true, cells: [{ from: 716, to: 718 }] },
  ], page)
  assert.equal(breaks.length, 1)
  assert.equal(breaks[0].pos, 702)
  assert.equal(breaks[0].row, true)
})

test('keeps a heading with the following block near a page boundary', () => {
  const breaks = calculatePageBreaks([
    { pos: 1, top: 0, height: 700 },
    { pos: 702, top: 700, height: 60, keepWithNext: true },
    { pos: 763, top: 760, height: 220 },
  ], page)
  assert.equal(breaks.length, 1)
  assert.equal(breaks[0].pos, 702)
})

test('does not force an oversized table row pair onto an empty page', () => {
  const breaks = calculatePageBreaks([
    { pos: 2, top: 0, height: 400, row: true, keepWithNext: true, cells: [{ from: 3, to: 5 }] },
    { pos: 15, top: 400, height: 600, row: true, cells: [{ from: 16, to: 18 }] },
  ], page)
  assert.equal(breaks.length, 1)
  assert.equal(breaks[0].pos, 15)
})


test('keeps a section heading with a table header and its first data row', () => {
  const breaks = calculatePageBreaks([
    { pos: 1, top: 0, height: 700 },
    { pos: 702, top: 700, height: 60, keepWithNext: true },
    { pos: 763, top: 760, height: 35, row: true, keepWithNext: true, cells: [{ from: 764, to: 766 }] },
    { pos: 778, top: 795, height: 291, row: true, cells: [{ from: 779, to: 781 }] },
  ], page)
  assert.equal(breaks.length, 1)
  assert.equal(breaks[0].pos, 702)
})
