// DAH API 서버 진입점. 앱 구성은 src/app.js(createApp), DB는 src/db.js. 12_BACKEND.md 참조.
import 'dotenv/config'
import { createApp } from './app.js'
import { runAutoTasks, ensureExhibitAutoSchema } from './lib/exhibitionPipeline.js'
import { ensureHwpSchema } from './lib/hwpSchema.js'
import { isConfigured, ensurePublicAuthSchema, ensureDriveSchema, ensureRoundSchema, ensureSheetStateSchema, ensureHandoverSchema } from './db.js'
import { ensureMcpSchema } from './lib/mcpSchema.js'

const PORT = process.env.PORT || 4000
const app = createApp()

app.listen(PORT, async () => {
  console.log(`[dah-server] listening on :${PORT}`)
  if (!isConfigured()) {
    console.warn('[dah-server] DATABASE_URL 미설정 — /health만 동작합니다. server/.env를 확인하세요.')
    return
  }
  // 41_AUTH_CONTRACT: 공개 로그인 스키마(public_users 등) 부팅 시 멱등 보장 — 재배포로 자가 복구.
  await ensurePublicAuthSchema()
  console.log('[dah-server] public auth 스키마 확인 완료')
  // 53_DRIVE_STORAGE: Drive 연결 프로필·업로드 기록 스키마도 재배포만으로 자가 복구한다.
  await ensureDriveSchema()
  await ensureRoundSchema()
  await ensureSheetStateSchema()
  await ensureHandoverSchema()
  await ensureExhibitAutoSchema()
  await ensureHwpSchema() // 한글 파일(kind=hwp) 버전·암호화 저장 테이블
  await ensureMcpSchema()
  console.log('[dah-server] google drive 저장소 스키마 확인 완료')
  // 전시회 자동 작업: 드라이브 재전송, 수정 마감 뒤 채점기준표와 교수님 공유.
  // 10분마다 DB를 깨워 무료 사용 시간을 다 써 버리므로 기본은 끈다. 접수 기간에만 EXHIBIT_AUTO=on으로 켠다
  if (process.env.EXHIBIT_AUTO === 'on') {
    const tick = () => runAutoTasks().then((r) => {
      if (r?.sync?.synced || r?.sync?.failed || r?.rubrics || r?.share?.shared?.length) console.log('[exhibit-auto]', JSON.stringify(r))
    }).catch((err) => console.error('[exhibit-auto] 실패:', err.message))
    setTimeout(tick, 60 * 1000)
    setInterval(tick, 10 * 60 * 1000)
  }
})
