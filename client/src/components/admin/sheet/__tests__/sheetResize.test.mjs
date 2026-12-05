import { test } from 'node:test'
import assert from 'node:assert/strict'
import { minColumnWidth, resizeColumnWidth } from '../sheetResize.js'

test('포인터 이동은 시트 확대 비율을 반영한다', () => {
  assert.equal(resizeColumnWidth(140, 100, 150, 100), 190)
  assert.equal(resizeColumnWidth(140, 100, 150, 125), 180)
  assert.equal(resizeColumnWidth(140, 100, 130, 75), 180)
})
test('너비 상하한과 모바일 터치 폭을 지킨다', () => {
  assert.equal(minColumnWidth(false, 75), 48)
  assert.equal(minColumnWidth(true, 75), 59)
  assert.equal(minColumnWidth(true, 90), 49)
  assert.equal(resizeColumnWidth(140, 100, -1000, 75, 59), 59)
  assert.equal(resizeColumnWidth(140, 100, 1000, 100), 800)
})
