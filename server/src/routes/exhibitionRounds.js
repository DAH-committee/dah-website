// src/routes/exhibitionRounds.js: 전시회 회차 보관과 새 회차 만들기
//   GET  /admin/exhibition/rounds        회차 목록(처음 부르면 지금 설정을 진행 중 회차로 등록)
//   POST /admin/exhibition/rounds        새 회차 만들기(진행 중 회차를 지난 회차로 보관하고 설정을 복사)
//
// 원칙
//   · 진행 중 회차의 실제 설정은 지금처럼 exhibition_settings(id=1)와 site_settings에 그대로 둔다.
//     그래서 접수, 업로드, 전시 사이트 코드는 바꾸지 않아도 된다.
//   · 회차 열쇠는 접수 행의 semester_label(예: 2026-2)과 같은 값이다. 접수 시트는 이 값으로 회차별로 거른다.
//   · 지난 회차는 settings 열에 마지막 설정을 얼려 두고 다시 고치지 않는다(읽기 전용).
//   · 테이블은 부팅 때 IF NOT EXISTS로 만든다. 기존 행과 접수 데이터는 지우지 않는다.
import { Router } from 'express'
import { query } from '../db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { wrap } from './content.js'

const router = Router()

export const ROUND_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS exhibition_rounds (
     id          SERIAL PRIMARY KEY,
     label       TEXT UNIQUE NOT NULL,
     ordinal     INTEGER,
     semester    INTEGER,
     status      TEXT NOT NULL DEFAULT 'archived',
     settings    JSONB NOT NULL DEFAULT '{}'::jsonb,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
     archived_at TIMESTAMPTZ
   )`,
]

const SITE_KEYS = ['exhibitionOrdinal', 'exhibitionSemester', 'exhibitionSubjects', 'exhibitionCopy']
const SETTING_COLS = ['submit_open', 'submit_close', 'files_open', 'edit_close', 'form_schema', 'header_visible', 'button_mode', 'drive_connection_id']

/** 회차 열쇠: 2026-2 형태. 접수 시작일이 있으면 그 해, 없으면 올해 */
export function labelOf(year, semester) {
  return `${year}-${semester === 2 ? 2 : 1}`
}

/** 다음 회차 열쇠와 학기: 2학기 다음은 이듬해 1학기 */
export function nextRound(label, ordinal) {
  const [y, s] = String(label).split('-').map((v) => parseInt(v, 10))
  const year = Number.isInteger(y) ? y : new Date().getFullYear()
  const sem = s === 2 ? 2 : 1
  const nextSem = sem === 2 ? 1 : 2
  const nextYear = sem === 2 ? year + 1 : year
  return {
    label: labelOf(nextYear, nextSem),
    semester: nextSem,
    ordinal: Number.isInteger(ordinal) ? ordinal + 1 : null,
  }
}

async function snapshotCurrent() {
  const [ex, site] = await Promise.all([
    query('SELECT * FROM exhibition_settings WHERE id = 1', []),
    query('SELECT key, value FROM site_settings WHERE key = ANY($1)', [SITE_KEYS]),
  ])
  const row = ex.rows[0] || {}
  const exhibition = Object.fromEntries(SETTING_COLS.map((c) => [c, row[c] ?? null]))
  const siteSettings = Object.fromEntries(site.rows.map((r) => [r.key, r.value]))
  return { exhibition, site: siteSettings }
}

function currentLabelFrom(snap) {
  const sem = Number(snap.site.exhibitionSemester) === 2 ? 2 : 1
  const open = snap.exhibition.submit_open ? new Date(snap.exhibition.submit_open) : new Date()
  return labelOf(open.getFullYear(), sem)
}

async function ensureRounds() {
  const { rows } = await query('SELECT id FROM exhibition_rounds LIMIT 1', [])
  if (rows.length) return
  const snap = await snapshotCurrent()
  const ordinal = Number.isInteger(Number(snap.site.exhibitionOrdinal)) ? Number(snap.site.exhibitionOrdinal) : null
  await query(
    `INSERT INTO exhibition_rounds (label, ordinal, semester, status, settings)
     VALUES ($1, $2, $3, 'current', $4::jsonb) ON CONFLICT (label) DO NOTHING`,
    [currentLabelFrom(snap), ordinal, Number(snap.site.exhibitionSemester) === 2 ? 2 : 1, JSON.stringify(snap)]
  )
}

async function listRounds() {
  const { rows } = await query(
    `SELECT r.id, r.label, r.ordinal, r.semester, r.status, r.settings, r.created_at, r.archived_at,
            (SELECT COUNT(*)::int FROM exhibition_entries e WHERE e.semester_label = r.label) AS entry_count
       FROM exhibition_rounds r ORDER BY r.label DESC`,
    []
  )
  return rows
}

router.get(
  '/admin/exhibition/rounds',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    await ensureRounds()
    res.json({ items: await listRounds() })
  })
)

router.post(
  '/admin/exhibition/rounds',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    await ensureRounds()
    const { rows: cur } = await query("SELECT * FROM exhibition_rounds WHERE status = 'current' ORDER BY id DESC LIMIT 1", [])
    const current = cur[0]
    if (!current) return res.status(409).json({ error: '진행 중 회차가 없습니다' })
    // 연달아 누르기 방지: 진행 중 회차가 만들어진 지 10분 안이면 거부
    if (current.created_at && Date.now() - new Date(current.created_at).getTime() < 10 * 60 * 1000) {
      const { rows: cnt } = await query('SELECT COUNT(*)::int AS n FROM exhibition_rounds', [])
      if (cnt[0].n > 1) return res.status(409).json({ error: '방금 새 회차를 만들었습니다. 잠시 뒤 다시 시도해 주세요' })
    }
    const next = nextRound(current.label, current.ordinal)
    const { rows: dup } = await query('SELECT 1 FROM exhibition_rounds WHERE label = $1', [next.label])
    if (dup.length) return res.status(409).json({ error: `${next.label} 회차가 이미 있습니다` })

    // 1) 진행 중 회차의 마지막 설정을 얼려서 지난 회차로 보관
    const snap = await snapshotCurrent()
    const claimed = await query(
      `UPDATE exhibition_rounds SET status = 'archived', settings = $2::jsonb, archived_at = now() WHERE id = $1 AND status = 'current' RETURNING id`,
      [current.id, JSON.stringify(snap)]
    )
    if (!claimed.rows.length) return res.status(409).json({ error: '다른 요청이 먼저 새 회차를 만들었습니다' })
    // 2) 새 회차: 과목과 문구, 폼 구성, 드라이브는 그대로 복사. 일정은 비우고 접수 버튼은 끈다
    const fresh = {
      exhibition: { ...snap.exhibition, submit_open: null, submit_close: null, files_open: null, edit_close: null, header_visible: false },
      site: { ...snap.site, exhibitionOrdinal: next.ordinal, exhibitionSemester: next.semester },
    }
    await query(
      `INSERT INTO exhibition_rounds (label, ordinal, semester, status, settings) VALUES ($1, $2, $3, 'current', $4::jsonb)`,
      [next.label, next.ordinal, next.semester, JSON.stringify(fresh)]
    )
    await query(
      `UPDATE exhibition_settings SET submit_open = NULL, submit_close = NULL, files_open = NULL, edit_close = NULL, header_visible = false WHERE id = 1`,
      []
    )
    for (const [key, value] of [['exhibitionOrdinal', next.ordinal], ['exhibitionSemester', next.semester]]) {
      await query(
        `INSERT INTO site_settings (key, value) VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
        [key, value === null ? null : JSON.stringify(value)]
      )
    }
    res.status(201).json({ items: await listRounds(), current: next.label })
  })
)

export default router
