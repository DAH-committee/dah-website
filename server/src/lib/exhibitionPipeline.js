// exhibitionPipeline.js: 전시회 접수 자동화.
//
// 흐름
//   1) 업로드: 원본은 사이트 저장소(Vercel Blob)에 그대로 보관하고, 이미지는 전시 사이트용 WebP와 대표색을 만든다.
//      드라이브 연결이 없거나 느려도 학생 접수는 막히지 않는다.
//   2) 제출·수정 후: 원본을 구글 드라이브로 복사한다.
//        저장소 루트 / 인쇄용 PDF / [과목] 작품명 - 대표(학번).pdf      ← PDF는 인쇄용이라 한 폴더에 모은다
//        저장소 루트 / 채점용 PNG / 과목 / 작품명 - 대표(학번).png    ← 이미지는 채점을 위해 과목별로 나눈다
//      실패하거나 연결이 없으면 queued·error로 남고, 자동 작업이 다시 보낸다.
//   3) 수정 마감 뒤: 과목별 채점기준표 구글 시트를 각 과목 PNG 폴더에 만들고, 교수님께 폴더(보기)와 시트(편집)를 공유한다.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { query } from '../db.js'
import { resolveConnection, resolveRootFolderId, ensurePath, uploadToConnection, driveFor } from './driveConnections.js'
import { createGoogleSheet } from './sheetExport.js'
import { activeUploads } from './uploadLoad.js'

// 마감 직전 몰림: 마감 전에 업로드를 시작한 사람은 마감 뒤 이 시간 안에 끝내도 받는다
export const GRACE_MS = (Number(process.env.EXHIBIT_GRACE_MIN) || 60) * 60 * 1000

/** 이 사람이 마감 전에 작품 파일 업로드를 시작한 적이 있고 지금이 유예 안인가 */
export async function inDeadlineGrace(user, editClose, now = new Date()) {
  if (!user || !editClose) return false
  const close = new Date(editClose)
  if (now <= close || now.getTime() > close.getTime() + GRACE_MS) return false
  try {
    const { rows } = await query(
      `SELECT 1 FROM exhibit_upload_attempts
        WHERE (public_user_id = $1 OR lower(email) = lower($2)) AND started_at <= $3 LIMIT 1`,
      [user.id ?? null, user.email || '', close]
    )
    return rows.length > 0
  } catch {
    return false
  }
}

export const PRINT_FOLDER = '인쇄용 PDF'
export const GRADE_FOLDER = '채점용 PNG'
export const OTHER_FOLDER = '기타 원본'
export const MASTER_COURSE = '__all__'
export const RUBRIC_HEADER = ['순번', '작품명', '과목명', '대표학생(팀명)', '독창성 (25점)', '내용성 (25점)', '완성도 (25점)', '예술성/기술성 (25점)', '총점', '상']
const WEB_MAX = 2400
const LOCAL_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads')

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'heic', 'heif', 'tif', 'tiff']

export function extOf(name = '') {
  const m = /\.([a-z0-9]+)$/i.exec(String(name))
  return m ? m[1].toLowerCase() : ''
}

/** pdf | image | other */
export function fileKind(name, mime = '') {
  const ext = extOf(name)
  if (ext === 'pdf' || mime === 'application/pdf') return 'pdf'
  if (IMAGE_EXTS.includes(ext) || String(mime).startsWith('image/')) return 'image'
  return 'other'
}

function hex(n) {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')
}

/** 전시 사이트용 WebP(긴 변 2400px)와 대표색. 이미지가 아니거나 해석에 실패하면 null */
// 큰 포스터 여러 장이 동시에 들어와도 메모리가 넘치지 않도록 변환은 동시에 2개까지만 한다.
// 픽셀 한도는 sharp 기본값(약 2.7억 화소, A2 600dpi 포스터도 들어간다)을 그대로 쓴다.
let webSlots = 2
const webWaiters = []
async function withWebSlot(fn) {
  if (webSlots === 0) await new Promise((r) => webWaiters.push(r))
  webSlots--
  try {
    return await fn()
  } finally {
    webSlots++
    webWaiters.shift()?.()
  }
}

export async function makeWebVersion(buffer) {
  return withWebSlot(() => makeWebVersionNow(buffer))
}

async function makeWebVersionNow(buffer) {
  try {
    const { data, info } = await sharp(buffer, { failOn: 'none' })
      .rotate()
      .resize({ width: WEB_MAX, height: WEB_MAX, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true })
    let keycolor = null
    try {
      const { dominant } = await sharp(data).stats()
      if (dominant) keycolor = `#${hex(dominant.r)}${hex(dominant.g)}${hex(dominant.b)}`
    } catch {
      /* 대표색은 없어도 된다 */
    }
    return { buffer: data, meta: { width: info.width, height: info.height, keycolor } }
  } catch {
    return null
  }
}

/** 공개 저장소에 저장. Blob 토큰이 없으면(개발) 로컬 uploads 폴더 */
export async function storePublic(name, buffer, contentType, baseUrl = '') {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import('@vercel/blob')
    // 원본을 받는 일이 가장 중요하므로 저장소가 잠깐 흔들려도 서버 안에서 세 번까지 다시 시도한다
    let lastErr
    for (let i = 0; i < 3; i++) {
      try {
        const blob = await put(`dah/${name}`, buffer, { access: 'public', contentType, token: process.env.BLOB_READ_WRITE_TOKEN })
        return blob.url
      } catch (err) {
        lastErr = err
        await new Promise((r) => setTimeout(r, 400 * 2 ** i))
      }
    }
    throw lastErr
  }
  const filePath = path.join(LOCAL_DIR, name)
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, buffer)
  return `${baseUrl}/uploads/${name}`
}

export function randomPart() {
  return `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`
}

// ── 웹 전시용 변환(가장 뒤로 미룸) ─────────────────────────────
// 업로드 요청 안에서 하지 않는다. 원본이 저장되고 기록되면 학생 요청은 바로 끝나고, 변환은 업로드가 없을 때
// 한 번에 한 장씩 원본을 저장소에서 다시 읽어 만든다. 서버가 다시 켜져도 보충 작업이 빠진 건을 채운다.
const webQueue = []
let webPumping = false
const nap = (ms) => new Promise((r) => setTimeout(r, ms))

async function buildWebVersionFor(uploadId) {
  const { rows } = await query(
    `SELECT id, blob_url, drive_kind, web_url, web_meta FROM form_file_uploads
      WHERE id = $1 AND form_id IS NULL AND field_id = 'exhibition_original'`,
    [uploadId]
  )
  const u = rows[0]
  if (!u || u.web_url || !u.blob_url || u.drive_kind !== 'image') return false
  let v = null
  try {
    const res = await fetch(u.blob_url)
    if (res.ok) v = await makeWebVersion(Buffer.from(await res.arrayBuffer()))
  } catch {
    v = null
  }
  if (!v) {
    const tries = Number(u.web_meta?.failed || 0) + 1
    await query('UPDATE form_file_uploads SET web_meta = $2, updated_at = now() WHERE id = $1', [u.id, JSON.stringify({ failed: tries })])
    return false
  }
  const url = await storePublic(`exhibition/web/${randomPart()}.webp`, v.buffer, 'image/webp')
  await query('UPDATE form_file_uploads SET web_url = $2, web_meta = $3, updated_at = now() WHERE id = $1 AND web_url IS NULL', [
    u.id,
    url,
    JSON.stringify(v.meta),
  ])
  return true
}

async function pumpWeb() {
  if (webPumping) return
  webPumping = true
  try {
    while (webQueue.length) {
      if (activeUploads() > 0) {
        await nap(15_000) // 업로드가 끝날 때까지 양보
        continue
      }
      const id = webQueue.shift()
      try {
        await buildWebVersionFor(id)
      } catch (err) {
        console.error('[exhibit-web] 변환 실패(보충 작업이 다시 시도):', err.message)
      }
      await nap(500)
    }
  } finally {
    webPumping = false
  }
}

/** 업로드 응답을 보낸 뒤 호출한다. 기다리지 않는다 */
export function scheduleWebVersion(uploadId) {
  if (!webQueue.includes(uploadId)) webQueue.push(uploadId)
  pumpWeb().catch(() => {})
}

/** 드라이브에 바로 저장했지만 접수에 붙지 않고 1시간 넘게 남은 업로드를 휴지통으로 옮긴다 */
export async function trashOrphanDriveUploads({ olderThanMin = 60, limit = 20 } = {}) {
  const { rows } = await query(
    `SELECT id, drive_file_id FROM form_file_uploads
      WHERE form_id IS NULL AND field_id = 'exhibition_original' AND storage = 'google-drive'
        AND status = 'pending' AND drive_file_id IS NOT NULL AND created_at < now() - ($1::int * interval '1 minute')
      ORDER BY id LIMIT $2`,
    [olderThanMin, limit]
  )
  if (!rows.length) return { trashed: 0 }
  const target = await exhibitionDriveConnection()
  if (!target) return { trashed: 0 }
  const drive = await driveFor(target.connection)
  let trashed = 0
  for (const r of rows) {
    const t = await trashDriveFile(drive, r.drive_file_id)
    if (t.ok) {
      await query("UPDATE form_file_uploads SET status = 'deleted', drive_status = 'trashed', updated_at = now() WHERE id = $1", [r.id])
      trashed++
    }
  }
  return { trashed }
}

/** 10분 작업에서: 웹용 이미지가 아직 없는 원본을 업로드가 잠잠할 때 몇 장씩 채운다 */
export async function backfillWebVersions({ limit = 8 } = {}) {
  const { rows } = await query(
    `SELECT id FROM form_file_uploads
      WHERE form_id IS NULL AND field_id = 'exhibition_original' AND drive_kind = 'image'
        AND blob_url IS NOT NULL AND web_url IS NULL AND status IN ('pending', 'attached')
        AND COALESCE((web_meta->>'failed')::int, 0) < 3
      ORDER BY id LIMIT $1`,
    [limit]
  )
  let built = 0
  for (const { id } of rows) {
    if (activeUploads() > 0) break
    if (await buildWebVersionFor(id)) built++
  }
  return { pending: rows.length, built }
}

// ── 스키마 (서버 부팅 시 멱등 적용, scripts/migrate-exhibit-auto.mjs와 공유) ──

export const EXHIBIT_AUTO_SCHEMA = [
  'ALTER TABLE form_file_uploads ADD COLUMN IF NOT EXISTS blob_url TEXT',
  'ALTER TABLE form_file_uploads ADD COLUMN IF NOT EXISTS web_url TEXT',
  'ALTER TABLE form_file_uploads ADD COLUMN IF NOT EXISTS web_meta JSONB',
  'ALTER TABLE form_file_uploads ADD COLUMN IF NOT EXISTS drive_status TEXT',
  'ALTER TABLE form_file_uploads ADD COLUMN IF NOT EXISTS drive_error TEXT',
  'ALTER TABLE form_file_uploads ADD COLUMN IF NOT EXISTS drive_url TEXT',
  'ALTER TABLE form_file_uploads ADD COLUMN IF NOT EXISTS drive_kind TEXT',
  'CREATE INDEX IF NOT EXISTS idx_form_file_uploads_drive ON form_file_uploads (drive_status) WHERE drive_status IS NOT NULL',
  `CREATE TABLE IF NOT EXISTS exhibition_awards (
     id             SERIAL PRIMARY KEY,
     semester_label TEXT NOT NULL,
     rank           TEXT NOT NULL CHECK (rank IN ('grand','excellence')),
     slot           INTEGER NOT NULL DEFAULT 0,
     entry_id       INTEGER NOT NULL,
     course         TEXT NOT NULL,
     created_by     TEXT,
     created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // 과목당 수상 수는 라우트에서 과목별 한도로 검사한다(자율과 디지털 디자인 2는 2개까지). 예전 과목당 1개 고유 인덱스는 지운다
  'DROP INDEX IF EXISTS uq_exhibition_awards_course',
  'CREATE UNIQUE INDEX IF NOT EXISTS uq_exhibition_awards_slot ON exhibition_awards (semester_label, rank, slot)',
  'CREATE UNIQUE INDEX IF NOT EXISTS uq_exhibition_awards_entry ON exhibition_awards (semester_label, entry_id)',
  `CREATE TABLE IF NOT EXISTS exhibition_rubrics (
     id             SERIAL PRIMARY KEY,
     semester_label TEXT NOT NULL,
     course         TEXT NOT NULL,
     sheet_id       TEXT,
     sheet_url      TEXT,
     folder_id      TEXT,
     folder_url     TEXT,
     entry_ids      JSONB NOT NULL DEFAULT '[]',
     shared_with    JSONB NOT NULL DEFAULT '[]',
     created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  'CREATE INDEX IF NOT EXISTS idx_exhibition_rubrics_sem ON exhibition_rubrics (semester_label, course)',
  // 작품 파일 업로드 시도 기록: 누가 언제 무엇을 올리려 했고 어떻게 끝났는지(성공, 실패 이유, 서버가 꺼져 끝나지 못함)
  `CREATE TABLE IF NOT EXISTS exhibit_upload_attempts (
     id             SERIAL PRIMARY KEY,
     email          TEXT,
     public_user_id INTEGER,
     entry_id       INTEGER,
     course         TEXT,
     file_name      TEXT,
     bytes          BIGINT,
     started_at     TIMESTAMPTZ NOT NULL,
     finished_at    TIMESTAMPTZ,
     status         TEXT NOT NULL DEFAULT 'started',
     reason         TEXT
   )`,
  'CREATE INDEX IF NOT EXISTS idx_upload_attempts_email ON exhibit_upload_attempts (lower(email), started_at)',
]

export async function ensureExhibitAutoSchema() {
  for (const s of EXHIBIT_AUTO_SCHEMA) await query(s)
}

// ── 접수 정보 ───────────────────────────────────────────────

/** 참가자 목록. 개인은 1명, 팀은 members */
export function peopleOf(entry) {
  const f = entry?.fields || {}
  if (entry?.entry_type === 'team' && Array.isArray(f.members) && f.members.length) {
    return f.members.map((m) => ({ name: String(m?.name || '').trim(), studentId: String(m?.student_no || '').trim(), major: String(m?.major || '').trim() }))
  }
  return [{ name: String(f.name || '').trim(), studentId: String(f.student_no || '').trim(), major: String(f.major || '').trim() }]
}

export function authorOf(entry) {
  const f = entry?.fields || {}
  if (entry?.entry_type === 'team' && String(f.team_name || '').trim()) return String(f.team_name).trim()
  return peopleOf(entry)[0]?.name || ''
}

/** 채점표의 대표학생(팀명) 칸: 26-1 채점표 형식 그대로 '대표(팀명)' */
export function representativeLabel(entry) {
  const rep = peopleOf(entry)[0]?.name || ''
  const team = entry?.entry_type === 'team' ? String(entry?.fields?.team_name || '').trim() : ''
  return team ? `${rep}(${team})` : rep
}

function cleanFileBase(s) {
  return String(s || '').replace(/[\\/:*?"<>|\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120)
}

/** 드라이브 파일 이름. 인쇄용 PDF는 한 폴더에 섞이므로 과목명을 앞에 붙인다 */
export function driveFileName(entry, upload, kind, index, total) {
  const f = entry?.fields || {}
  const rep = peopleOf(entry)[0] || {}
  const who = `${rep.name || '이름없음'}${rep.studentId ? `(${rep.studentId})` : ''}`
  const title = String(f.work_title || '').trim() || '제목없음'
  const base = kind === 'pdf' ? `[${f.course || '과목없음'}] ${title} - ${who}` : `${title} - ${who}`
  const ext = extOf(upload?.original_name || upload?.stored_name || '') || (kind === 'pdf' ? 'pdf' : 'png')
  return `${cleanFileBase(base)}${total > 1 ? `_${index + 1}` : ''}.${ext}`
}

// 전시회 저장소의 루트 폴더가 이미 학기별(예: '26-2 전공 프로젝트 전시회')이라 학기 폴더를 따로 만들지 않는다
export function driveSegments(entry, kind) {
  const course = String(entry?.fields?.course || '과목없음').trim()
  if (kind === 'pdf') return [PRINT_FOLDER]
  if (kind === 'image') return [GRADE_FOLDER, course]
  return [OTHER_FOLDER, course]
}

// ── 설정 ────────────────────────────────────────────────────

export async function exhibitionDriveConnection() {
  const { rows } = await query('SELECT drive_connection_id FROM exhibition_settings WHERE id = 1')
  const id = rows[0]?.drive_connection_id
  if (!id) return null
  try {
    const connection = await resolveConnection({ connectionId: id })
    const { rootFolderId } = resolveRootFolderId({ connection, formSettings: {} })
    if (!rootFolderId) return null
    return { connection, rootFolderId }
  } catch {
    return null
  }
}

async function fetchBuffer(url) {
  if (!url) throw new Error('원본 주소가 없습니다')
  const local = /\/uploads\/(.+)$/.exec(url)
  if (local && !process.env.BLOB_READ_WRITE_TOKEN) return fs.readFileSync(path.join(LOCAL_DIR, decodeURIComponent(local[1])))
  const res = await fetch(url)
  if (!res.ok) throw new Error(`원본을 내려받지 못했습니다 (${res.status})`)
  return Buffer.from(await res.arrayBuffer())
}

/** 휴지통 이동. 성공했거나 이미 없는 파일이면 ok, 그 밖의 실패는 error를 돌려줘 다시 시도하게 한다 */
async function trashDriveFile(drive, fileId) {
  if (!fileId) return { ok: true }
  try {
    await drive.files.update({ fileId, requestBody: { trashed: true }, supportsAllDrives: true })
    return { ok: true }
  } catch (err) {
    const gone = err?.status === 404 || err?.code === 404 || /not found|찾을 수 없/i.test(String(err?.message || ''))
    return gone ? { ok: true } : { ok: false, error: String(err?.message || err).slice(0, 300) }
  }
}

// ── 잠금: 같은 접수(또는 같은 학기 채점표)는 한 번에 하나씩만 처리한다 ──
// 제출 직후 전송, 10분 자동 작업, 관리자 수동 전송이 겹쳐도 같은 파일을 두 번 올리지 않는다(서버 1대 기준).
const locks = new Map()
export function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve()
  const run = prev.catch(() => {}).then(fn)
  const tail = run.catch(() => {})
  locks.set(key, tail)
  tail.then(() => { if (locks.get(key) === tail) locks.delete(key) })
  return run
}

// ── 드라이브 복사 ───────────────────────────────────────────

/** 접수 1건의 원본을 드라이브로 보낸다. 연결이 없으면 queued로 남긴다 */
export function syncEntryToDrive(entryId, opts = {}) {
  return withLock(`entry:${entryId}`, () => withDriveSlot(() => syncEntryNow(entryId, opts)))
}

// 드라이브 정리는 한 번에 한 건만 한다(원본을 저장소에서 다시 읽어 메모리를 쓰므로 겹치면 서버가 버거워진다)
let driveBusy = false
const driveWaiters = []
async function withDriveSlot(fn) {
  if (driveBusy) await new Promise((r) => driveWaiters.push(r))
  driveBusy = true
  try {
    return await fn()
  } finally {
    driveBusy = false
    driveWaiters.shift()?.()
  }
}

async function syncEntryNow(entryId, { target: injected, drive: injectedDrive } = {}) {
  const { rows: er } = await query('SELECT * FROM exhibition_entries WHERE id = $1', [entryId])
  const entry = er[0]
  const { rows: uploads } = await query(
    `SELECT * FROM form_file_uploads
      WHERE form_id IS NULL AND field_id = 'exhibition_original' AND response_id = $1
      ORDER BY id`,
    [entryId]
  )
  const result = { synced: 0, failed: 0, trashed: 0, queued: 0 }
  if (!uploads.length) return result

  const target = injected || (await exhibitionDriveConnection())
  if (!target) {
    const { rowCount } = await query(
      `UPDATE form_file_uploads SET drive_status = 'queued', updated_at = now()
        WHERE response_id = $1 AND form_id IS NULL AND field_id = 'exhibition_original'
          AND status = 'attached' AND blob_url IS NOT NULL AND COALESCE(drive_status, 'queued') <> 'synced'`,
      [entryId]
    )
    result.queued = rowCount || 0
    return result
  }
  const drive = injectedDrive || (await driveFor(target.connection))

  // 접수에서 빠진 파일은 드라이브 사본도 휴지통으로
  for (const u of uploads.filter((x) => x.status === 'detached' && x.drive_status === 'synced')) {
    const t = await trashDriveFile(drive, u.drive_file_id)
    if (t.ok) {
      await query("UPDATE form_file_uploads SET drive_status = 'trashed', drive_error = NULL, updated_at = now() WHERE id = $1", [u.id])
      result.trashed++
    } else {
      // synced로 남겨 다음 자동 작업에서 다시 지운다
      await query('UPDATE form_file_uploads SET drive_error = $2, updated_at = now() WHERE id = $1', [u.id, `휴지통 이동 실패: ${t.error}`])
      result.failed++
    }
  }
  if (!entry) return result

  // 접수에 남아 있는 파일을 원본 목록 순서대로
  const order = (entry.fields?.original_files || []).map((f) => f.url)
  const attached = uploads
    .filter((u) => u.status === 'attached' && u.blob_url)
    .sort((a, b) => order.indexOf(a.file_url) - order.indexOf(b.file_url))
  const byKind = { pdf: [], image: [], other: [] }
  for (const u of attached) byKind[u.drive_kind || fileKind(u.original_name, u.mime)].push(u)

  for (const [kind, list] of Object.entries(byKind)) {
    for (const [i, u] of list.entries()) {
      if (u.drive_status === 'synced') continue
      try {
        // 원본을 먼저 읽는다. 원본 저장소를 읽을 수 없으면 드라이브의 예전 사본은 그대로 둔다
        const buffer = await fetchBuffer(u.blob_url)
        if (u.drive_file_id && u.drive_status === 'queued') {
          const t = await trashDriveFile(drive, u.drive_file_id)
          if (!t.ok) throw new Error(`예전 사본 정리 실패: ${t.error}`)
          await query('UPDATE form_file_uploads SET drive_file_id = NULL WHERE id = $1', [u.id])
        }
        const { folderId } = await ensurePath({ connection: target.connection, rootFolderId: target.rootFolderId, segments: driveSegments(entry, kind), drive })
        const saved = await uploadToConnection({
          connection: target.connection,
          drive,
          folderId,
          buffer,
          filename: driveFileName(entry, u, kind, i, list.length),
          mimeType: u.mime || 'application/octet-stream',
          shareMode: 'restricted',
          originalName: u.original_name,
          properties: { course: entry.fields?.course || '', entry: String(entry.id), kind },
        })
        const { rows: now } = await query(
          `UPDATE form_file_uploads
              SET drive_status = 'synced', drive_error = NULL, drive_file_id = $2, drive_url = $3, folder_id = $4, drive_kind = $5, updated_at = now()
            WHERE id = $1
            RETURNING status`,
          [u.id, saved.id, saved.url, folderId, kind]
        )
        // 올리는 사이에 학생이 파일을 뺐거나 접수가 지워졌으면 방금 올린 사본을 바로 정리한다
        if (now[0]?.status !== 'attached') {
          const t = await trashDriveFile(drive, saved.id)
          if (t.ok) await query("UPDATE form_file_uploads SET drive_status = 'trashed' WHERE id = $1", [u.id])
        }
        result.synced++
      } catch (err) {
        // Apps Script 한도(기본 30MB)를 넘는 파일은 다시 시도해도 실패하므로 따로 표시하고 재시도하지 않는다
        const oversize = err?.code === 'apps_script_too_large'
        await query('UPDATE form_file_uploads SET drive_status = $3, drive_error = $2, updated_at = now() WHERE id = $1', [
          u.id,
          String(err.message || err).slice(0, 300),
          oversize ? 'oversize' : 'error',
        ])
        result.failed++
      }
    }
  }
  return result
}

/** 제출·수정 직후 호출. 이번 목록에 없는 업로드는 detached, 이름이 바뀔 수 있으니 남은 파일은 다시 보낸다 */
export async function markEntryFilesForSync(entryId, urls, { resend = false } = {}) {
  const list = [...new Set((urls || []).filter(Boolean).map(String))]
  await query(
    `UPDATE form_file_uploads SET status = 'detached', updated_at = now()
      WHERE form_id IS NULL AND field_id = 'exhibition_original' AND response_id = $1
        AND status = 'attached' AND NOT (file_url = ANY($2::text[]))`,
    [entryId, list]
  )
  await query(
    `UPDATE form_file_uploads
        SET drive_status = CASE WHEN drive_status IS NULL OR drive_status = 'error' OR ($2 AND drive_status = 'queued') THEN 'queued' ELSE drive_status END,
            updated_at = now()
      WHERE form_id IS NULL AND field_id = 'exhibition_original' AND response_id = $1 AND status = 'attached' AND blob_url IS NOT NULL`,
    [entryId, Boolean(resend)]
  )
}

/** 대기·실패 건 일괄 재전송 */
/** 제출은 됐는데 첨부 처리가 일시 오류로 빠진 원본을 다시 붙인다(접수의 original_files에 주소가 있는 pending 업로드) */
export async function reconcileAttachments() {
  const { rowCount } = await query(
    `UPDATE form_file_uploads u
        SET status = 'attached', response_id = e.id, attached_at = now(), drive_status = COALESCE(u.drive_status, 'queued'), updated_at = now()
       FROM exhibition_entries e
      WHERE u.form_id IS NULL AND u.field_id = 'exhibition_original' AND u.status = 'pending'
        AND e.fields->'original_files' @> jsonb_build_array(jsonb_build_object('url', u.file_url))
        AND (u.public_user_id IS NULL OR e.public_user_id IS NULL OR u.public_user_id = e.public_user_id)`
  )
  return rowCount || 0
}

export async function syncPendingAll({ limit = 50, semester = null } = {}) {
  await reconcileAttachments()
  // 지워진 접수(LEFT JOIN으로 e가 없음)의 드라이브 사본 정리도 포함한다. 오래 기다린 건부터 처리해 실패 건이 순서를 막지 않게 한다
  const { rows } = await query(
    `SELECT u.response_id AS id, min(u.updated_at) AS t
       FROM form_file_uploads u
       LEFT JOIN exhibition_entries e ON e.id = u.response_id
      WHERE u.form_id IS NULL AND u.field_id = 'exhibition_original' AND u.blob_url IS NOT NULL AND u.response_id IS NOT NULL
        AND ((u.status = 'attached' AND COALESCE(u.drive_status, 'queued') IN ('queued', 'error'))
          OR (u.status = 'detached' AND u.drive_status = 'synced'))
        AND ($2::text IS NULL OR e.id IS NULL OR e.semester_label = $2)
      GROUP BY u.response_id
      ORDER BY t ASC
      LIMIT $1`,
    [limit, semester]
  )
  const total = { entries: rows.length, synced: 0, failed: 0, trashed: 0, queued: 0 }
  for (const { id } of rows) {
    const r = await syncEntryToDrive(id)
    for (const k of ['synced', 'failed', 'trashed', 'queued']) total[k] += r[k]
  }
  return total
}

export async function driveStatus(semester) {
  const { rows } = await query(
    `SELECT COALESCE(u.drive_status, 'queued') AS s, count(*)::int AS n, max(u.drive_error) AS err
       FROM form_file_uploads u JOIN exhibition_entries e ON e.id = u.response_id
      WHERE u.form_id IS NULL AND u.field_id = 'exhibition_original' AND u.status = 'attached' AND u.blob_url IS NOT NULL
        AND e.semester_label = $1
      GROUP BY 1`,
    [semester]
  )
  const by = Object.fromEntries(rows.map((r) => [r.s, r]))
  const target = await exhibitionDriveConnection()
  return {
    connected: Boolean(target),
    account: target?.connection?.account_email || '',
    queued: by.queued?.n || 0,
    synced: by.synced?.n || 0,
    failed: by.error?.n || 0,
    oversize: by.oversize?.n || 0,
    lastError: by.error?.err || by.oversize?.err || '',
  }
}

// ── 과목과 접수 묶음 ─────────────────────────────────────────

export async function subjectNames(semester) {
  const term = Number(String(semester || '').split('-')[1]) === 2 ? 2 : 1
  const { rows } = await query("SELECT value FROM site_settings WHERE key = 'exhibitionSubjects'")
  const list = Array.isArray(rows[0]?.value) ? rows[0].value : []
  return [...new Set(list.filter((s) => Number(s?.semester) === term).map((s) => String(s.name || '').trim()).filter(Boolean))]
}

export async function entriesBySemester(semester) {
  const { rows } = await query('SELECT * FROM exhibition_entries WHERE semester_label = $1 ORDER BY id', [semester])
  return rows
}

/** 과목 순서(설정 순서) → 그 외 과목 순으로 묶는다 */
export function groupByCourse(entries, order = []) {
  const map = new Map()
  for (const name of order) map.set(name, [])
  for (const e of entries) {
    const c = String(e.fields?.course || '과목없음').trim()
    if (!map.has(c)) map.set(c, [])
    map.get(c).push(e)
  }
  return [...map.entries()].filter(([, list]) => list.length)
}

// ── 채점기준표 ──────────────────────────────────────────────

/** 과목 시트: 1행 PNG 폴더 링크, 3행 머리글, 4행부터 작품. 총점은 수식 */
/** 학생이 쓴 글이 =, +, -, @로 시작하면 시트에서 수식으로 실행되지 않게 글자로 고정한다 */
export function textCell(v) {
  const s = String(v ?? '').trim()
  return /^[=+\-@]/.test(s) ? `'${s}` : s
}

export function rubricValues({ course, entries, folderUrl, startNo = 1 }) {
  const rows = [['채점용 PNG 폴더', folderUrl || ''], [], RUBRIC_HEADER]
  entries.forEach((e, i) => {
    const r = rows.length + 1
    rows.push([String(startNo + i), textCell(e.fields?.work_title), textCell(course), textCell(representativeLabel(e)), '', '', '', '', `=IF(COUNT(E${r}:H${r})=0,"",SUM(E${r}:H${r}))`, ''])
  })
  return rows
}

export function masterRubricValues(groups) {
  const rows = [['과목별 채점기준표는 각 과목의 채점용 PNG 폴더에 있습니다'], [], RUBRIC_HEADER]
  let no = 1
  for (const [course, list] of groups) {
    for (const e of list) {
      const r = rows.length + 1
      rows.push([String(no++), textCell(e.fields?.work_title), textCell(course), textCell(representativeLabel(e)), '', '', '', '', `=IF(COUNT(E${r}:H${r})=0,"",SUM(E${r}:H${r}))`, ''])
    }
  }
  return rows
}

const folderUrlOf = (id) => (id ? `https://drive.google.com/drive/folders/${id}` : '')

export async function listRubrics(semester) {
  const { rows } = await query('SELECT * FROM exhibition_rubrics WHERE semester_label = $1 ORDER BY id DESC', [semester])
  const seen = new Set()
  return rows.filter((r) => (seen.has(r.course) ? false : seen.add(r.course)))
}

/** 과목별 채점기준표 생성. 이미 있는 과목은 force가 아니면 건너뛴다(채점 중인 시트를 덮지 않기 위해) */
export function buildRubrics(opts = {}) {
  return withLock(`rubric:${opts.semester}`, () => buildRubricsNow(opts))
}

async function buildRubricsNow({ semester, force = false, target: injected, drive: injectedDrive } = {}) {
  const target = injected || (await exhibitionDriveConnection())
  if (!target) {
    const err = new Error('전시회 구글 드라이브가 연결되지 않았습니다. 전공 사이트 관리자 화면의 저장소 설정에서 먼저 연결해 주세요.')
    err.status = 409
    err.code = 'drive_not_connected'
    throw err
  }
  const drive = injectedDrive || (await driveFor(target.connection))
  const groups = groupByCourse(await entriesBySemester(semester), await subjectNames(semester))
  const existing = new Map((await listRubrics(semester)).map((r) => [r.course, r]))
  const created = []
  const skipped = []
  for (const [course, list] of groups) {
    if (existing.has(course) && !force) {
      skipped.push(course)
      continue
    }
    const { folderId } = await ensurePath({ connection: target.connection, rootFolderId: target.rootFolderId, segments: [GRADE_FOLDER, course], drive })
    const folderUrl = folderUrlOf(folderId)
    const sheet = await createGoogleSheet({ drive, name: `${semester} ${course} 채점기준표`, values: rubricValues({ course, entries: list, folderUrl }), parentId: folderId })
    await query(
      `INSERT INTO exhibition_rubrics (semester_label, course, sheet_id, sheet_url, folder_id, folder_url, entry_ids)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [semester, course, sheet.id, sheet.url, folderId, folderUrl, JSON.stringify(list.map((e) => e.id))]
    )
    created.push({ course, url: sheet.url, folderUrl })
  }
  let master = null
  if (groups.length && (created.length || force || !existing.has(MASTER_COURSE))) {
    const folderId = target.rootFolderId
    const sheet = await createGoogleSheet({ drive, name: `${semester} 전체 채점기준표`, values: masterRubricValues(groups), parentId: folderId })
    await query(
      `INSERT INTO exhibition_rubrics (semester_label, course, sheet_id, sheet_url, folder_id, folder_url, entry_ids)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [semester, MASTER_COURSE, sheet.id, sheet.url, folderId, folderUrlOf(folderId), JSON.stringify(groups.flatMap(([, l]) => l.map((e) => e.id)))]
    )
    master = { url: sheet.url }
  }
  return { created, skipped, master }
}

// ── 교수님 공유 ─────────────────────────────────────────────

export async function getProfessors() {
  const { rows } = await query("SELECT value FROM site_settings WHERE key = 'exhibitionProfessors'")
  const v = rows[0]?.value
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {}
}

export function normalizeProfessors(input) {
  const out = {}
  if (!input || typeof input !== 'object') return out
  for (const [course, v] of Object.entries(input)) {
    const name = String(v?.name || '').trim().slice(0, 60)
    const emails = [...new Set((Array.isArray(v?.emails) ? v.emails : String(v?.emails || '').split(/[,\s]+/))
      .map((e) => String(e).trim().toLowerCase())
      .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)))].slice(0, 10)
    if (String(course).trim() && (name || emails.length)) out[String(course).trim()] = { name, emails }
  }
  return out
}

async function grant(drive, fileId, email, role) {
  await drive.permissions.create({
    fileId,
    requestBody: { type: 'user', role, emailAddress: email },
    sendNotificationEmail: true,
    supportsAllDrives: true,
  })
}

/** 과목 PNG 폴더는 보기, 채점기준표는 편집 권한으로 교수님께 공유. 이미 공유한 주소는 건너뛴다 */
export function shareWithProfessors(opts = {}) {
  return withLock(`rubric:${opts.semester}`, () => shareNow(opts))
}

async function shareNow({ semester, target: injected, drive: injectedDrive } = {}) {
  const target = injected || (await exhibitionDriveConnection())
  if (!target) {
    const err = new Error('전시회 구글 드라이브가 연결되지 않았습니다.')
    err.status = 409
    throw err
  }
  const drive = injectedDrive || (await driveFor(target.connection))
  const professors = await getProfessors()
  const shared = []
  const failed = []
  for (const r of await listRubrics(semester)) {
    if (r.course === MASTER_COURSE) continue
    const emails = professors[r.course]?.emails || []
    const done = new Set(Array.isArray(r.shared_with) ? r.shared_with : [])
    const fresh = emails.filter((e) => !done.has(e))
    if (!fresh.length) continue
    const ok = []
    for (const email of fresh) {
      try {
        if (r.folder_id) await grant(drive, r.folder_id, email, 'reader')
        if (r.sheet_id) await grant(drive, r.sheet_id, email, 'writer')
        ok.push(email)
      } catch (err) {
        failed.push({ course: r.course, email, error: String(err.message || err).slice(0, 200) })
      }
    }
    if (ok.length) {
      await query('UPDATE exhibition_rubrics SET shared_with = $2, updated_at = now() WHERE id = $1', [r.id, JSON.stringify([...done, ...ok])])
      shared.push({ course: r.course, emails: ok })
    }
  }
  return { shared, failed }
}

// ── 자동 작업 ───────────────────────────────────────────────

/** 10분마다: 드라이브 재전송, 수정 마감 뒤 채점기준표 생성과 교수님 공유 */
let autoRunning = false

export async function runAutoTasks({ now = new Date() } = {}) {
  if (autoRunning) return { skipped: 'running' }
  autoRunning = true
  try {
    // 업로드가 몰려 있으면 드라이브 정리는 다음 턴으로 미룬다(원본 수신이 먼저)
    const busy = activeUploads() > 0
    const out = { sync: busy ? { skipped: 'uploads_active' } : await syncPendingAll({ limit: 30 }) }
    const { rows: st } = await query('SELECT submit_open, edit_close FROM exhibition_settings WHERE id = 1')
    const s = st[0]
    if (s?.submit_open && s?.edit_close && now > new Date(new Date(s.edit_close).getTime() + GRACE_MS)) {
      const d = new Date(s.submit_open)
      const semester = `${d.getFullYear()}-${d.getMonth() + 1 >= 7 ? 2 : 1}`
      const target = await exhibitionDriveConnection()
      const status = await driveStatus(semester)
      if (target && status.queued === 0 && status.failed === 0) {
        // 이미 만든 과목은 건너뛰고 빠진 과목(지난번 실패 포함)만 만든다
        const r = await buildRubrics({ semester, target })
        if (r.created.length || r.master) out.rubrics = r
        out.share = await shareWithProfessors({ semester, target })
      }
    }
    // 웹 전시용 변환(webp)은 원본 저장소 정지로 자동 작업에서 뺐다. 마감 뒤 드라이브 원본으로 한 번에 만든다
    // 드라이브에 올라갔지만 1시간이 지나도 어느 접수에도 붙지 않은 파일(연결 끊김으로 다시 올린 중복본)은 휴지통으로
    if (activeUploads() === 0) out.orphans = await trashOrphanDriveUploads()
    return out
  } finally {
    autoRunning = false
  }
}
