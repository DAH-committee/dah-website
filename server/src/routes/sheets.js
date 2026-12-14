// src/routes/sheets.js: 관리자 시트(전시회 접수 관리 시트) 편집 API
//   PUT    /admin/exhibition/entries/:id        접수 1건의 칸 고치기(fields는 얕게 합친다)
//   POST   /admin/exhibition/entries            빈 접수 1건 추가
//   POST   /admin/exhibition/entries/delete     선택한 접수 지우기(ids)
//   GET/PUT /admin/sheets/:key/state            열 너비, 숨긴 열, 서식, 메모 열 같은 화면 상태
//   POST   /admin/sheets/export-google          표를 연결된 드라이브에 구글 시트로 만들기
// 접수 전체 초기화(DELETE /admin/exhibition/entries, owner)는 adminExtra.js에 그대로 있다.
import { Router } from 'express'
import { markEntryFilesForSync, syncEntryToDrive } from '../lib/exhibitionPipeline.js'
import { query } from '../db.js'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { wrap } from './content.js'
import { driveFor, resolveConnection } from '../lib/driveConnections.js'
import { createGoogleSheet } from '../lib/sheetExport.js'
import { sanitizeLinks } from './submit.js'

const router = Router()

const ENTRY_COLS = 'id, semester_label, entry_type, fields, email, images, created_at, updated_at'
const KEY_RE = /^[A-Za-z0-9_.\-가-힣]{1,60}$/
const STATE_KEY_RE = /^[a-z0-9\-_:]{1,60}$/
const MAX_CELL = 4000
const MAX_STATE_BYTES = 200_000
const MAX_DELETE = 200

/** 고칠 수 있는 칸만 걸러낸다. 파일 목록과 객체는 이 화면에서 고치지 않는다 */
export function cleanFieldPatch(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { error: 'fields must be an object' }
  const out = {}
  for (const [key, value] of Object.entries(raw)) {
    if (!KEY_RE.test(key)) return { error: `invalid field key: ${key}` }
    if (key === 'original_files' || key === 'members') return { error: `${key} cannot be edited here` }
    // 작품 링크는 [{label, url}] 배열. 전시 사이트가 버튼으로 보여 주며, http(s)만 최대 3개 받는다
    if (key === 'links') {
      if (!Array.isArray(value)) return { error: 'links must be an array' }
      out.links = sanitizeLinks(value)
      continue
    }
    if (value !== null && !['string', 'number', 'boolean'].includes(typeof value)) {
      return { error: `field ${key} must be text` }
    }
    const text = value == null ? '' : String(value)
    if (text.length > MAX_CELL) return { error: `field ${key} is too long` }
    out[key] = text
  }
  return { value: out }
}

router.put(
  '/admin/exhibition/entries/:id',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    const id = parseInt(req.params.id, 10)
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'invalid id' })
    const body = req.body || {}
    let patch = {}
    if (body.fields !== undefined) {
      const cleaned = cleanFieldPatch(body.fields)
      if (cleaned.error) return res.status(400).json({ error: cleaned.error })
      patch = cleaned.value
    }
    // 참가 유형과 팀원은 관리자(manager 이상)만 고친다. 팀원은 이름, 전공, 학번만 받고 최대 10명
    const entryTypeNext = body.entry_type === undefined ? null : body.entry_type
    if (entryTypeNext !== null && !['solo', 'team'].includes(entryTypeNext)) return res.status(400).json({ error: 'entry_type must be solo or team' })
    let membersNext = null
    if (body.members !== undefined) {
      if (!Array.isArray(body.members) || body.members.length > 10) return res.status(400).json({ error: 'members must be an array of at most 10' })
      membersNext = body.members.map((m) => ({
        name: String(m?.name ?? '').trim().slice(0, 60),
        major: String(m?.major ?? '').trim().slice(0, 100),
        student_no: String(m?.student_no ?? '').trim().slice(0, 20),
      }))
      if (membersNext.some((m) => !m.name)) return res.status(400).json({ error: 'each member needs a name' })
    }
    const email = body.email === undefined ? null : String(body.email).trim().toLowerCase().slice(0, 200)
    const semester = body.semester_label === undefined ? null : String(body.semester_label).trim().slice(0, 60)
    if (membersNext !== null) patch.members = membersNext
    if (!Object.keys(patch).length && email === null && semester === null && entryTypeNext === null) {
      return res.status(400).json({ error: 'nothing to update' })
    }
    // 수상작의 과목을 바꾸면 '과목당 1개' 규칙이 깨지지 않는지 먼저 본다
    const { rows: beforeRows } = await query('SELECT semester_label, fields FROM exhibition_entries WHERE id = $1', [id])
    const before = beforeRows[0]
    const newCourse = patch.course !== undefined ? String(patch.course).trim() : null
    if (before && newCourse !== null && newCourse !== String(before.fields?.course || '').trim()) {
      const { rows: clash } = await query(
        'SELECT 1 FROM exhibition_awards a WHERE a.semester_label = $1 AND a.course = $2 AND a.entry_id <> $3 AND EXISTS (SELECT 1 FROM exhibition_awards b WHERE b.entry_id = $3)',
        [before.semester_label, newCourse, id]
      )
      if (clash.length) return res.status(409).json({ error: '바꾸려는 과목에 이미 수상작이 있습니다. 시상을 먼저 정리하세요' })
    }
    const { rows } = await query(
      `UPDATE exhibition_entries
       SET fields = COALESCE(fields, '{}'::jsonb) || $1::jsonb,
           email = COALESCE($2, email),
           semester_label = COALESCE($3, semester_label),
           entry_type = COALESCE($5, entry_type),
           updated_at = now()
       WHERE id = $4
       RETURNING ${ENTRY_COLS}`,
      [JSON.stringify(patch), email, semester, id, entryTypeNext]
    )
    if (!rows[0]) return res.status(404).json({ error: 'not found' })
    if (newCourse !== null) await query('UPDATE exhibition_awards SET course = $2 WHERE entry_id = $1', [id, newCourse])
    // 작품명, 이름, 과목이 바뀌면 드라이브 파일 이름과 폴더도 바뀌어야 하므로 다시 보낸다
    if (Object.keys(patch).some((k) => ['work_title', 'name', 'student_no', 'team_name', 'course', 'members'].includes(k)) || semester !== null || entryTypeNext !== null) {
      markEntryFilesForSync(id, (rows[0].fields?.original_files || []).map((f) => f.url), { resend: true })
        .then(() => syncEntryToDrive(id))
        .catch((err) => console.error('[entries/edit] 드라이브 재전송 대기:', err.message))
    }
    res.json({ entry: rows[0] })
  })
)

router.post(
  '/admin/exhibition/entries',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    const body = req.body || {}
    const entryType = body.entry_type === 'team' ? 'team' : 'solo'
    const semester = String(body.semester_label ?? '').trim().slice(0, 60)
    const { rows } = await query(
      `INSERT INTO exhibition_entries (semester_label, entry_type, fields, email, images)
       VALUES ($1, $2, '{}'::jsonb, '', '[]'::jsonb)
       RETURNING ${ENTRY_COLS}`,
      [semester, entryType]
    )
    res.status(201).json({ entry: rows[0] })
  })
)

router.post(
  '/admin/exhibition/entries/delete',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    const ids = Array.isArray(req.body?.ids) ? [...new Set(req.body.ids.map((v) => parseInt(v, 10)))] : []
    if (!ids.length || ids.some((v) => !Number.isInteger(v))) return res.status(400).json({ error: 'ids required' })
    if (ids.length > MAX_DELETE) return res.status(400).json({ error: `at most ${MAX_DELETE} rows at once` })
    // 지운 접수의 원본은 드라이브에서도 빼야 인쇄용 폴더에 섞이지 않는다. 시상 기록도 같이 지운다
    await query(
      `UPDATE form_file_uploads SET status = 'detached', updated_at = now()
        WHERE form_id IS NULL AND field_id = 'exhibition_original' AND status = 'attached' AND response_id = ANY($1::int[])`,
      [ids]
    )
    await query('DELETE FROM exhibition_awards WHERE entry_id = ANY($1::int[])', [ids])
    const result = await query('DELETE FROM exhibition_entries WHERE id = ANY($1::int[])', [ids])
    for (const id of ids) syncEntryToDrive(id).catch((err) => console.error('[entries/delete] 드라이브 정리 대기:', err.message))
    res.json({ ok: true, deleted: result.rowCount ?? 0 })
  })
)

router.get(
  '/admin/sheets/:key/state',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    if (!STATE_KEY_RE.test(req.params.key)) return res.status(400).json({ error: 'invalid key' })
    const { rows } = await query('SELECT value, updated_at FROM admin_sheet_state WHERE key = $1', [req.params.key])
    res.json({ state: rows[0]?.value ?? null, updated_at: rows[0]?.updated_at ?? null })
  })
)

router.put(
  '/admin/sheets/:key/state',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    if (!STATE_KEY_RE.test(req.params.key)) return res.status(400).json({ error: 'invalid key' })
    const state = req.body?.state
    if (!state || typeof state !== 'object' || Array.isArray(state)) return res.status(400).json({ error: 'state must be an object' })
    const text = JSON.stringify(state)
    if (text.length > MAX_STATE_BYTES) return res.status(413).json({ error: 'state too large' })
    await query(
      `INSERT INTO admin_sheet_state (key, value, updated_at) VALUES ($1, $2::jsonb, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [req.params.key, text]
    )
    res.json({ ok: true })
  })
)

router.post(
  '/admin/sheets/export-google',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    let connection
    try {
      connection = await resolveConnection({ connectionId: req.body?.connection_id ?? null })
    } catch (err) {
      return res.status(err.status || 409).json({ error: err.message, code: err.code })
    }
    try {
      const drive = await driveFor(connection)
      const parentId = String(req.body?.parent_id || connection.root_folder_id || '')
      const sheet = await createGoogleSheet({ drive, name: req.body?.name, values: req.body?.values, parentId })
      res.status(201).json({ sheet, account_email: connection.account_email || null })
    } catch (err) {
      // 릴레이가 아직 구버전이면 알 수 없는 동작이라 400이 온다. 화면이 클립보드 방식으로 넘어가게 코드를 붙인다.
      const unsupported = /알 수 없는 action/.test(String(err.message))
      res.status(unsupported ? 501 : err.status || 502).json({
        error: unsupported ? '연결된 드라이브가 구글 시트 만들기를 아직 지원하지 않습니다.' : err.message,
        code: unsupported ? 'relay_outdated' : err.code || 'sheet_export_failed',
      })
    }
  })
)

// 전시 접수 시트의 마지막 수정 위치(DAH Sheet와 같은 "마지막으로 수정" 표시·이동용)
router.get(
  '/admin/exhibition/entries-last-edit',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    const r = (await query("SELECT value FROM handover_settings WHERE key = 'entries_last_edit'")).rows[0]
    let v = null
    try { v = r ? JSON.parse(r.value) : null } catch { v = null }
    res.json({ last_edit: v })
  })
)
router.put(
  '/admin/exhibition/entries-last-edit',
  requireAuth,
  requireRole('manager'),
  wrap(async (req, res) => {
    const b = req.body || {}
    const clip = (v, n) => (typeof v === 'string' ? v.slice(0, n) : undefined)
    const value = { sheet: clip(b.sheet, 40), row: clip(String(b.row ?? ''), 40), col: clip(b.col, 80), by: req.user.name, at: new Date().toISOString() }
    await query(
      `INSERT INTO handover_settings (key, value, updated_at) VALUES ('entries_last_edit', $1, now())
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
      [JSON.stringify(value)]
    )
    res.json({ last_edit: value })
  })
)

export default router
