import crypto from 'node:crypto'
// src/db.js — pg Pool 래퍼 (12_BACKEND.md 완료 조건: DATABASE_URL 없이도 기동).
// DATABASE_URL이 없으면 풀을 만들지 않고 isConfigured()가 false — app.js의 가드가
// /health 외 요청에 명확한 JSON 에러를 반환한다.
// 테스트는 setDb(mock)으로 query 구현을 교체한다 (스모크 테스트 DB 모킹).
import pg from 'pg'
import { DRIVE_SCHEMA_STATEMENTS } from './lib/driveSchema.js'

let pool = null
let injected = null // 테스트 주입용 { query(text, params) }

/** DB 주소의 종류(비밀값 없이 호스트 이름만 보고 판단). /health/db 와 로그에 쓴다 */
export function dbKind(url = process.env.DATABASE_URL || '') {
  if (!url) return 'none'
  if (/supabase\.(co|com)/.test(url)) return /:6543\//.test(url) ? 'supabase-transaction-pooler' : /pooler\.supabase/.test(url) ? 'supabase-session-pooler' : 'supabase-direct'
  if (/neon\.tech/.test(url)) return 'neon'
  if (/localhost|127\.0\.0\.1/.test(url)) return 'local'
  return 'other'
}

if (process.env.DATABASE_URL) {
  const url = process.env.DATABASE_URL
  const max = parseInt(process.env.DB_POOL_MAX || '', 10)
  pool = new pg.Pool({
    connectionString: url,
    // 원격 Postgres(Supabase, Neon)는 SSL 필수. 로컬(localhost)만 평문 허용
    ssl: /localhost|127\.0\.0\.1/.test(url) ? false : { rejectUnauthorized: false },
    // Supabase 무료 풀러는 동시 연결 수가 작다. 기본 5, 필요하면 DB_POOL_MAX로 조정
    max: Number.isInteger(max) && max > 0 ? max : 5,
    // 풀러가 오래 쉰 연결을 먼저 끊기 전에 이쪽에서 정리하고, 연결이 막히면 10초 안에 실패로 돌려준다
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
    keepAlive: true,
    application_name: 'dah-server',
  })
  // 풀러가 쉬는 연결을 끊으면 pg가 'error'를 낸다. 처리하지 않으면 서버 프로세스가 통째로 죽는다
  pool.on('error', (err) => console.error('[db] 쉬는 연결이 끊김(다음 요청에서 새로 연결):', err.message))
}
export function isConfigured() {
  return Boolean(injected || pool)
}

// 테스트에서 mock 주입 (null 전달 시 해제 → env 미설정 상태 재현)
export function setDb(mock) {
  injected = mock
}

// 연결이 끊겨 실패한 읽기 요청은 한 번만 다시 시도한다(쓰기는 두 번 반영될 수 있어 다시 하지 않는다)
const TRANSIENT = new Set(['ECONNRESET', 'ETIMEDOUT', 'EPIPE', '57P01', '57P03', '08006', '08003', '08001'])
export function isTransientDbError(err) {
  if (!err) return false
  if (TRANSIENT.has(err.code)) return true
  return /Connection terminated|connection timeout|terminating connection|Client has encountered a connection error/i.test(err.message || '')
}
const isReadOnly = (text) => /^\s*(SELECT|WITH)\b/i.test(String(text || '')) && !/\b(INSERT|UPDATE|DELETE|ALTER|CREATE|DROP|TRUNCATE)\b/i.test(String(text || ''))

export async function query(text, params) {
  const impl = injected || pool
  if (!impl) {
    const err = new Error('DATABASE_URL not configured')
    err.code = 'DB_NOT_CONFIGURED'
    throw err
  }
  try {
    return await impl.query(text, params)
  } catch (err) {
    if (impl !== pool || !isTransientDbError(err) || !isReadOnly(text)) throw err
    console.warn('[db] 연결 끊김으로 읽기 요청을 한 번 더 시도:', err.message)
    return impl.query(text, params)
  }
}

/** DB에 실제로 붙는지와 왕복 시간(ms). /health/db 에서 쓴다 */
export async function pingDb() {
  const t = Date.now()
  await query('SELECT 1')
  return Date.now() - t
}

// 41_AUTH_CONTRACT: 공개(구글) 로그인이 의존하는 스키마를 부팅 시 멱등 보장한다.
// 서버는 schema.sql·migrate-*.mjs를 부팅에 실행하지 않는다 — 그래서 migrate-phase41이
// 배포 DB에 안 돌면 콜백이 "relation public_users does not exist"(42P01)로 죽었다.
// 이 auth-critical 조각만 self-heal 한다(전부 IF NOT EXISTS / ADD COLUMN IF NOT EXISTS —
// 비파괴·멱등). migrate-phase41.mjs와 동일 내용이라 재배포만으로 배포 DB가 스스로 낫는다.
// 문장마다 독립 try — 한 문장이 실패해도(권한·선행 테이블 부재) 나머지는 진행하고,
// 서버 기동 자체는 막지 않는다(읽기·/health는 계속 동작).
export async function ensurePublicAuthSchema() {
  const impl = injected || pool
  if (!impl) return
  const statements = [
    `CREATE TABLE IF NOT EXISTS public_users (
       id            SERIAL PRIMARY KEY,
       google_sub    TEXT UNIQUE NOT NULL,
       email         TEXT NOT NULL,
       name          TEXT,
       created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
       last_login_at TIMESTAMPTZ
     )`,
    'ALTER TABLE exhibition_entries ADD COLUMN IF NOT EXISTS public_user_id INTEGER',
    'ALTER TABLE showcase ADD COLUMN IF NOT EXISTS public_user_id INTEGER',
    'ALTER TABLE exhibition_entries ALTER COLUMN pw_hash DROP NOT NULL',
  ]
  for (const sql of statements) {
    try {
      await impl.query(sql)
    } catch (err) {
      console.error('[schema] ensurePublicAuthSchema 문장 실패(계속 진행):', err.message)
    }
  }
}

// 53_DRIVE_STORAGE: Google Drive 연결 프로필·폴더 바인딩·업로드 기록 스키마를 부팅 시 보장한다.
// 관리자가 Render 셸에서 마이그레이션을 돌리지 못하는 상황(운영진 교체 직후)에도 재배포만으로
// 저장소 화면이 살아나야 하므로 ensurePublicAuthSchema와 같은 self-heal 규칙을 따른다.
// DDL 본문은 lib/driveSchema.js 하나에만 있다(마이그레이션 스크립트와 공유).
// 전시회 회차 보관 테이블. 다른 self-heal과 같은 규칙(IF NOT EXISTS, 실패해도 기동 계속)
export async function ensureRoundSchema() {
  const impl = injected || pool
  if (!impl) return
  const { ROUND_SCHEMA_STATEMENTS } = await import('./routes/exhibitionRounds.js')
  for (const sql of ROUND_SCHEMA_STATEMENTS) {
    try {
      await impl.query(sql)
    } catch (err) {
      console.error('[schema] ensureRoundSchema 문장 실패(계속 진행):', err.message)
    }
  }
}

export async function ensureDriveSchema() {
  const impl = injected || pool
  if (!impl) return
  for (const sql of DRIVE_SCHEMA_STATEMENTS) {
    try {
      await impl.query(sql)
    } catch (err) {
      console.error('[schema] ensureDriveSchema 문장 실패(계속 진행):', err.message)
    }
  }
}

// 관리자 시트의 화면 상태(열 너비, 숨긴 열, 서식, 메모 열)를 저장하는 표. 부팅 때 멱등 보장한다.
export async function ensureSheetStateSchema() {
  const impl = injected || pool
  if (!impl) return
  try {
    await impl.query(`CREATE TABLE IF NOT EXISTS admin_sheet_state (
      key        TEXT PRIMARY KEY,
      value      JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`)
  } catch (err) {
    console.error('[schema] ensureSheetStateSchema 실패(계속 진행):', err.message)
  }
}

// 인수인계 문서: 문서, 여백 댓글, 비밀값, 열람 비밀번호 해시. 부팅 때 멱등 보장한다.
export const HANDOVER_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS handover_settings (
     key        TEXT PRIMARY KEY,
     value      TEXT NOT NULL,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS handover_docs (
     id           SERIAL PRIMARY KEY,
     title        TEXT NOT NULL,
     content      JSONB,
     content_html TEXT,
     sort         INTEGER NOT NULL DEFAULT 0,
     updated_by   TEXT,
     created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS handover_comments (
     id         SERIAL PRIMARY KEY,
     doc_id     INTEGER NOT NULL,
     anchor_id  TEXT NOT NULL,
     side       TEXT NOT NULL DEFAULT 'right',
     quote      TEXT,
     body       TEXT NOT NULL DEFAULT '',
     images     JSONB NOT NULL DEFAULT '[]'::jsonb,
     author     TEXT,
     author_id  INTEGER,
     resolved   BOOLEAN NOT NULL DEFAULT false,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  'CREATE INDEX IF NOT EXISTS handover_comments_doc_idx ON handover_comments (doc_id)',
  `CREATE TABLE IF NOT EXISTS ws_files (
     id         SERIAL PRIMARY KEY,
     kind       TEXT NOT NULL,
     title      TEXT NOT NULL DEFAULT '제목 없음',
     content    JSONB,
     template   TEXT,
     gated      BOOLEAN NOT NULL DEFAULT false,
     created_by TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     opened_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  'ALTER TABLE handover_docs ADD COLUMN IF NOT EXISTS ws_id INTEGER',
  'CREATE INDEX IF NOT EXISTS handover_docs_ws_idx ON handover_docs (ws_id)',
  `CREATE TABLE IF NOT EXISTS handover_versions (
     id         SERIAL PRIMARY KEY,
     doc_id     INTEGER NOT NULL,
     title      TEXT,
     name       TEXT,
     content    JSONB NOT NULL,
     author     TEXT,
     kind       TEXT NOT NULL DEFAULT 'edit',
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  'CREATE INDEX IF NOT EXISTS handover_versions_doc_idx ON handover_versions (doc_id, updated_at DESC)',
  `CREATE TABLE IF NOT EXISTS handover_secrets (
     id         SERIAL PRIMARY KEY,
     label      TEXT NOT NULL,
     value      TEXT NOT NULL,
     updated_by TEXT,
     updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  // 공유 설정(구글 독스 방식): 일반 액세스(제한됨 / 팀 / 한림대 계정 / 링크가 있는 모든 사용자)와 사람별 권한
  "ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS general_access TEXT NOT NULL DEFAULT 'restricted'",
  "ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS general_role TEXT NOT NULL DEFAULT 'viewer'",
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS share_token TEXT',
  // 짧은 공유 주소(/s/코드): 링크가 있는 모든 사용자 공유일 때 만든다. 가리키는 편집기 경로도 함께 저장한다
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS short_code TEXT',
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS short_path TEXT',
  'CREATE UNIQUE INDEX IF NOT EXISTS ws_files_short_code_idx ON ws_files (short_code) WHERE short_code IS NOT NULL',
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS owner_email TEXT',
  `CREATE TABLE IF NOT EXISTS ws_shares (
     id         SERIAL PRIMARY KEY,
     ws_id      INTEGER NOT NULL,
     email      TEXT NOT NULL,
     role       TEXT NOT NULL DEFAULT 'viewer',
     added_by   TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     UNIQUE (ws_id, email)
   )`,
  'CREATE INDEX IF NOT EXISTS ws_shares_email_idx ON ws_shares (lower(email))',
  // 목록 질의(내 파일, 링크로 열어 본 파일)가 표 전체를 훑지 않게 한다
  'CREATE INDEX IF NOT EXISTS ws_files_owner_email_idx ON ws_files (lower(owner_email))',
  'ALTER TABLE users ADD COLUMN IF NOT EXISTS picture TEXT',
  // 디인예 폼도 같은 공유 설정을 쓰도록 폼마다 ws_files(kind=form) 행을 하나 둔다
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS form_id INTEGER',
  // 마지막으로 수정한 사람·시각·위치(문서 문단, 시트 칸, 폼 질문). "마지막으로 수정"을 누르면 그 위치로 이동한다
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS last_edit JSONB',
  'CREATE UNIQUE INDEX IF NOT EXISTS ws_files_form_idx ON ws_files (form_id) WHERE form_id IS NOT NULL',
  'ALTER TABLE custom_forms ALTER COLUMN created_by DROP NOT NULL',
  'ALTER TABLE public_users ADD COLUMN IF NOT EXISTS picture TEXT',
  // 한림대·초대·위원회 등록 이메일이 아닌 구글 계정도 DAH Docs·Sheet·Form에는 로그인할 수 있다.
  // 이런 계정은 ws_only=true로 표시해 전시회·쇼케이스 제출(사전 등록 필요)에는 쓰지 못하게 한다.
  'ALTER TABLE public_users ADD COLUMN IF NOT EXISTS ws_only BOOLEAN NOT NULL DEFAULT false',
  // hidden 열은 더 이상 쓰지 않는다(개념 삭제). 지우지 않고 남겨 둔다.
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS hidden BOOLEAN NOT NULL DEFAULT false',
  // 나만 보기: 만든 사람만 열 수 있고 공유도 할 수 없다(사이트 관리자도 열 수 없음). 심사채점표가 이 상태로 만들어진다.
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS owner_only BOOLEAN NOT NULL DEFAULT false',
  // 휴지통: 지우면 deleted_at만 찍고 30일 보관한 뒤 영구 삭제한다. 그 전에는 복원할 수 있다.
  // 목록이 "내 파일·공유받은 파일·링크로 연 파일"만 보이도록 바뀌어, 소유자가 없는 예전 파일(폼 등)은 만든 계정에 붙이고
  // 만든 사람을 알 수 없으면 사이트 오너(id가 가장 작은 오너 계정)에게 붙인다. 이미 소유자가 있는 파일은 건드리지 않는다.
  "UPDATE ws_files f SET owner_email = lower(u.email) FROM custom_forms c JOIN users u ON u.id = c.created_by WHERE f.kind = 'form' AND f.form_id = c.id AND f.owner_email IS NULL",
  "UPDATE ws_files SET owner_email = (SELECT lower(email) FROM users WHERE role = 'owner' ORDER BY id LIMIT 1) WHERE owner_email IS NULL AND created_by IS NULL",
  // 링크로 열어 본 파일(구글 독스의 "최근"처럼): 내 목록에는 내가 만든 파일, 공유받은 파일, 링크로 열어 본 파일만 나온다
  `CREATE TABLE IF NOT EXISTS ws_recent (
     email     TEXT NOT NULL,
     ws_id     INTEGER NOT NULL,
     opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (email, ws_id)
   )`,
  'CREATE INDEX IF NOT EXISTS ws_recent_ws_idx ON ws_recent (ws_id)',
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ',
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS deleted_by TEXT',
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS trash_meta JSONB',
  `CREATE TABLE IF NOT EXISTS ws_members (
     id         SERIAL PRIMARY KEY,
     email      TEXT NOT NULL,
     name       TEXT,
     note       TEXT,
     added_by   TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS ws_members_email_idx ON ws_members (lower(email))',
  // 팀: 누구나 만들고(만든 사람이 팀 오너), 구글 이메일로 팀원을 추가한다. 팀 파일은 ws_files.team_id로 묶는다.
  // ws_members(예전 구성원 등록)는 더 이상 쓰지 않지만 지우지 않는다.
  `CREATE TABLE IF NOT EXISTS teams (
     id          SERIAL PRIMARY KEY,
     name        TEXT NOT NULL,
     description TEXT,
     created_by  TEXT,
     owner_email TEXT NOT NULL,
     created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS team_members (
     team_id    INTEGER NOT NULL,
     email      TEXT NOT NULL,
     role       TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'member')),
     added_by   TEXT,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
     PRIMARY KEY (team_id, email)
   )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS team_members_team_email_idx ON team_members (team_id, lower(email))',
  'CREATE INDEX IF NOT EXISTS team_members_email_idx ON team_members (lower(email))',
  'ALTER TABLE ws_files ADD COLUMN IF NOT EXISTS team_id INTEGER',
  'CREATE INDEX IF NOT EXISTS ws_files_team_idx ON ws_files (team_id) WHERE team_id IS NOT NULL',
  // 개인 연동(Figma, Notion): 사용자별 개인 토큰을 secretBox로 봉인해 보관한다. 토큰은 클라이언트에 내리지 않는다.
  `CREATE TABLE IF NOT EXISTS ws_connections (
     id         SERIAL PRIMARY KEY,
     email      TEXT NOT NULL,
     provider   TEXT NOT NULL,
     token_enc  TEXT NOT NULL,
     meta       JSONB,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  'CREATE UNIQUE INDEX IF NOT EXISTS ws_connections_email_provider_idx ON ws_connections (lower(email), provider)',
]

export async function ensureHandoverSchema() {
  const impl = injected || pool
  if (!impl) return
  for (const sql of HANDOVER_SCHEMA_STATEMENTS) {
    try {
      await impl.query(sql)
    } catch (err) {
      console.error('[schema] ensureHandoverSchema 문장 실패(계속 진행):', err.message)
    }
  }
  // 문서에 묶이지 않은 기존 탭은 '열람 비밀번호 문서' 하나로 묶는다(멱등)
  try {
    const orphan = await impl.query('SELECT 1 FROM handover_docs WHERE ws_id IS NULL LIMIT 1')
    if (orphan.rows.length) {
      let g = (await impl.query("SELECT id FROM ws_files WHERE kind = 'doc' AND gated = true ORDER BY id LIMIT 1")).rows[0]
      if (!g) {
        const t = (await impl.query("SELECT value FROM handover_settings WHERE key = 'doc_title'")).rows[0]?.value || '인수인계 문서'
        g = (await impl.query("INSERT INTO ws_files (kind, title, gated, created_by) VALUES ('doc', $1, true, '주현호') RETURNING id", [t])).rows[0]
      }
      await impl.query('UPDATE handover_docs SET ws_id = $1 WHERE ws_id IS NULL', [g.id])
    }
  } catch (err) {
    console.error('[schema] 인수인계 문서 묶기 실패(계속 진행):', err.message)
  }
  // 공유 설정 첫 적용: 소유자 이메일과 공유 링크 키를 채운다. (예전 위원회 일반 액세스는 없어졌다)
  try {
    await impl.query('UPDATE ws_files f SET owner_email = lower(u.email) FROM users u WHERE f.owner_email IS NULL AND f.created_by IS NOT NULL AND u.name = f.created_by')
    const missing = await impl.query('SELECT id FROM ws_files WHERE share_token IS NULL')
    for (const r of missing.rows) {
      await impl.query('UPDATE ws_files SET share_token = $1 WHERE id = $2', [crypto.randomBytes(18).toString('base64url'), r.id])
    }
  } catch (err) {
    console.error('[schema] 공유 설정 초기화 실패(계속 진행):', err.message)
  }
}
