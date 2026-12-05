// 모바일 폭 넘침 검사. 스킬 dah-design-system 의 "모바일 워크스페이스 규칙" 검증용.
//
// 사용:
//   node scripts/check-mobile-overflow.mjs https://dah-hallym.vercel.app/
//   node scripts/check-mobile-overflow.mjs http://localhost:5199/forms/sample --width=320,390,768 --text-scale=1.5
//   node scripts/check-mobile-overflow.mjs http://localhost:5199/workspace --json=tmp/mobile.json --shot=tmp/shots
//
// 옵션:
//   --width=320,390,768   검사할 폭(px). 기본 320,390,768
//   --height=844          높이(px). 기본 844
//   --text-scale=1        1.5 면 글자 크기만 150%로 키워 다시 잰다(글자 확대 검증)
//   --wait=10000          화면이 안정될 때까지 기다리는 최대 시간(ms)
//   --touch               터치 영역 44px 미만 요소를 참고 목록으로 낸다
//   --engine=auto|playwright|cdp   auto 는 playwright 를 먼저 찾고 없으면 CDP 로 넘어간다
//   --grid=셀렉터          시트 격자로 볼 컨테이너를 직접 지정([data-cell] 포함 요소도 격자로 본다)
//   --allow-scroll=셀렉터  허용 스크롤로 볼 컨테이너 추가(도구 패널 등)
//   --json=경로            결과 전체를 JSON 으로 저장
//   --shot=폴더            폭마다 화면 PNG 저장
//   --quiet                통과 항목 줄이기
//
// 종료 코드: 0 정상, 1 넘침이나 잘림 발견, 2 확인 불가(로그인 화면, 빈 화면, 브라우저 없음, 이동 실패)
//
// 예외 처리: 시트 격자와 표, 도구 패널 안의 가로 스크롤은 위반으로 세지 않고 "허용 스크롤"로 따로 보고한다.
// 로그인 화면이나 내용이 없는 화면은 통과로 세지 않는다.
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/* ---------------------------------- 인자 ---------------------------------- */

const argv = process.argv.slice(2)
const flags = {}
const urls = []
for (const a of argv) {
  if (a === '-h' || a === '--help') flags.help = true
  else if (a.startsWith('--')) {
    const i = a.indexOf('=')
    if (i < 0) flags[a.slice(2)] = true
    else flags[a.slice(2, i)] = a.slice(i + 1)
  } else urls.push(a)
}

if (flags.help || urls.length === 0) {
  console.log(`모바일 폭 넘침 검사. 스킬 dah-design-system 의 모바일 워크스페이스 규칙 검증용.

사용:
  node scripts/check-mobile-overflow.mjs <url> [<url> ...] [옵션]

옵션:
  --width=320,390,768   검사할 폭(px). 기본 320,390,768
  --height=844          높이(px). 기본 844
  --text-scale=1        1.5 면 글자 크기만 150%로 키워 다시 잰다
  --wait=10000          화면이 안정될 때까지 기다리는 최대 시간(ms)
  --touch               터치 영역 44px 미만 요소를 참고 목록으로 낸다
  --engine=auto|playwright|cdp   auto 는 playwright 를 먼저 찾고 없으면 CDP 로 넘어간다
  --grid=셀렉터          시트 격자 컨테이너 직접 지정
  --allow-scroll=셀렉터  허용 스크롤 컨테이너 추가
  --json=경로            결과 전체를 JSON 으로 저장
  --shot=폴더            폭마다 화면 PNG 저장
  --quiet                통과 항목 접기

종료 코드: 0 정상, 1 넘침이나 잘림 발견, 2 확인 불가(로그인 화면, 빈 화면, 브라우저 없음, 이동 실패)`)
  process.exit(flags.help ? 0 : 2)
}

const widths = String(flags.width || '320,390,768').split(',').map((v) => Number(v.trim())).filter((v) => v > 0)
const height = Number(flags.height || 844)
const maxWait = Number(flags.wait || 10000)
const textScale = Number(flags['text-scale'] || 1)
const engineChoice = String(flags.engine || 'auto')
const wantTouch = Boolean(flags.touch)
const gridSelector = flags.grid ? String(flags.grid) : null
const extraAllowed = flags['allow-scroll'] ? String(flags['allow-scroll']).split(',').map((s) => s.trim()).filter(Boolean) : []
const jsonPath = flags.json ? String(flags.json) : null
const shotDir = flags.shot ? String(flags.shot) : null
const quiet = Boolean(flags.quiet)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ------------------------------ 브라우저 찾기 ------------------------------ */

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
].filter(Boolean)

const chromePath = CHROME_CANDIDATES.find((p) => existsSync(p)) || null

async function loadPlaywright() {
  for (const id of ['playwright', 'playwright-core']) {
    try {
      const mod = await import(id)
      if (mod.chromium) return { id, chromium: mod.chromium }
    } catch {
      /* 없으면 다음 후보 */
    }
  }
  return null
}

/* ------------------------------ 화면 안에서 도는 검사 ------------------------------ */

// 이 함수는 브라우저 안에서 실행된다. 바깥 변수를 쓰지 않고 opts 로만 받는다.
function auditPage(opts) {
  const vw = document.documentElement.clientWidth
  const docEl = document.documentElement
  const body = document.body
  const scrollWidth = Math.max(docEl.scrollWidth, body ? body.scrollWidth : 0)
  const all = Array.from(document.querySelectorAll('body *'))
  const styleOf = (el) => getComputedStyle(el)
  const extra = opts.extraAllowed || []
  const gridSel = opts.gridSelector

  const visible = (el) => {
    const s = styleOf(el)
    if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return false
    if (typeof el.checkVisibility === 'function' && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true })) return false
    const r = el.getBoundingClientRect()
    return r.width > 1 && r.height > 1
  }

  const short = (el) => {
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : ''
    const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28)
    return el.tagName.toLowerCase() + cls + (name ? ' "' + name + '"' : '')
  }

  const depthOf = (el) => {
    let d = 0
    let p = el.parentElement
    while (p) {
      d += 1
      p = p.parentElement
    }
    return d
  }

  // 스크롤 컨테이너 종류: 시트 격자, 표, 그 밖의 도구 패널
  const kindOf = (el) => {
    if (el.querySelector('[data-cell], [data-sheet-grid]')) return 'grid'
    if (el.querySelector('table')) return 'table'
    return 'tool'
  }

  const permitted = []
  const clipMap = new Map()
  const counts = { grid: 0, table: 0, tool: 0 }

  for (const el of all) {
    const s = styleOf(el)
    const parent = el.parentElement
    const inherited = parent ? clipMap.get(parent) || null : null
    const ox = s.overflowX
    const scrollLike = ox === 'auto' || ox === 'scroll'
    const clipping = scrollLike || ox === 'hidden' || ox === 'clip'
    clipMap.set(el, clipping ? { node: el, scrollLike } : inherited)

    if (!scrollLike) continue
    if (s.display === 'none') continue
    let over = 0
    try {
      over = el.scrollWidth - el.clientWidth
    } catch {
      over = 0
    }
    if (over <= 1) continue
    if (!visible(el)) continue
    let kind = kindOf(el)
    if (gridSel && el.matches(gridSel)) kind = 'grid'
    if (extra.length && extra.some((sel) => {
      try {
        return el.matches(sel) || el.closest(sel)
      } catch {
        return false
      }
    })) kind = 'tool'
    counts[kind] += 1
    permitted.push({
      kind,
      selector: short(el),
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
      over,
    })
  }

  const offenders = []
  const cut = []

  for (const el of all) {
    const r = el.getBoundingClientRect()
    if (r.width <= 1 || r.height <= 1) continue
    const rightOver = r.right - vw
    const leftOver = -r.left
    if (rightOver <= 1 && leftOver <= 1) continue
    if (!visible(el)) continue

    const parent = el.parentElement
    const clip = parent ? clipMap.get(parent) || null : null

    if (clip && clip.scrollLike) continue // 스크롤로 닿을 수 있음(허용 예외)
    if (clip) {
      const cr = clip.node.getBoundingClientRect()
      const interW = Math.min(r.right, cr.right) - Math.max(r.left, cr.left)
      if (interW <= 1) continue // 완전히 밖에 둔 요소(숨긴 패널)
      cut.push({
        selector: short(el),
        by: short(clip.node),
        side: rightOver > 1 ? '오른쪽' : '왼쪽',
        amount: Math.round(Math.max(rightOver, leftOver, cr.right - r.right, r.left - cr.left)),
        depth: depthOf(el),
      })
      continue
    }

    offenders.push({
      selector: short(el),
      side: rightOver > 1 ? '오른쪽' : '왼쪽',
      amount: Math.round(Math.max(rightOver, leftOver)),
      depth: depthOf(el),
    })
  }

  // 같은 넘침을 부모와 자식이 함께 보고하지 않게 바깥 요소만 남긴다
  offenders.sort((a, b) => a.depth - b.depth)
  const keptOffenders = []
  for (const o of offenders) {
    const node = all.find((el) => short(el) === o.selector && depthOf(el) === o.depth)
    if (node && keptOffenders.some((k) => k.node && k.node.contains(node))) continue
    keptOffenders.push({ ...o, node })
  }

  // 잘린 요소는 가장 안쪽 것만 남긴다(버튼이 잘리면 버튼을 보고)
  cut.sort((a, b) => b.depth - a.depth)
  const keptCut = []
  for (const c of cut) {
    const node = all.find((el) => short(el) === c.selector && depthOf(el) === c.depth)
    if (node && keptCut.some((k) => k.node && k.node.contains(node))) continue
    keptCut.push({ ...c, node })
  }

  const touchSmall = []
  if (opts.touch) {
    const sel = 'button, a[href], input:not([type="hidden"]), select, textarea, [role="button"], [role="tab"], [role="menuitem"], [role="switch"]'
    for (const el of document.querySelectorAll(sel)) {
      if (!visible(el)) continue
      const r = el.getBoundingClientRect()
      if (r.width >= 44 && r.height >= 44) continue
      if (el.tagName === 'A' && el.closest('p, li, dd, figcaption, td')) continue // 글 안의 링크는 뺀다
      touchSmall.push({ selector: short(el), w: Math.round(r.width), h: Math.round(r.height) })
    }
  }

  const text = (body ? body.innerText : '').replace(/\s+/g, ' ').trim()
  const root = document.getElementById('root')
  const rootChildren = root ? root.children.length : -1
  const hasPassword = Array.from(document.querySelectorAll('input[type="password"]')).some(visible)
  const h1 = (document.querySelector('h1') ? document.querySelector('h1').innerText : '').trim()
  const metaEl = document.querySelector('meta[name="viewport"]')
  const viewportMeta = metaEl ? metaEl.getAttribute('content') : null

  let state = 'ok'
  let reason = ''
  if (hasPassword || /^(?:\/admin|\/login|\/signin|\/auth)/i.test(location.pathname)) {
    state = 'login'
    reason = '로그인 화면'
  } else if (/찾을 수 없|not found|\b404\b/i.test(h1 + ' ' + document.title)) {
    state = 'notfound'
    reason = '없는 주소'
  } else if (rootChildren === 0) {
    state = 'empty'
    reason = '화면이 그려지지 않음'
  } else if (text.length < 120) {
    state = 'empty'
    reason = '본문 글자 ' + text.length + '자'
  }

  return {
    url: location.href,
    title: document.title,
    heading: h1.slice(0, 60),
    state,
    reason,
    textLength: text.length,
    rootChildren,
    viewportMeta,
    clientWidth: vw,
    scrollWidth,
    overflow: Math.max(0, scrollWidth - vw),
    elementCount: all.length,
    permitted,
    scrollCounts: counts,
    offenders: keptOffenders.map(({ node, ...rest }) => rest),
    cut: keptCut.map(({ node, ...rest }) => rest).slice(0, 12),
    touchSmall: touchSmall.slice(0, 12),
    touchSmallTotal: touchSmall.length,
  }
}

const READY_EXPR = `(() => {
  const root = document.getElementById('root')
  return {
    ready: document.readyState,
    rendered: !root || root.children.length > 0,
    text: (document.body ? document.body.innerText : '').replace(/\\s+/g, ' ').trim().length,
    fonts: document.fonts ? document.fonts.status : 'loaded'
  }
})()`

const SCALE_EXPR = (scale) => `(() => {
  if (${scale} === 1) return 0
  const els = document.querySelectorAll('body *')
  let n = 0
  for (const el of els) {
    if (el.tagName === 'svg' || el.closest('svg')) continue
    const fs = parseFloat(getComputedStyle(el).fontSize)
    if (!fs || Number.isNaN(fs)) continue
    el.style.setProperty('font-size', (fs * ${scale}).toFixed(2) + 'px', 'important')
    n += 1
  }
  return n
})()`

const auditExpr = (opts) => `(${auditPage.toString()})(${JSON.stringify(opts)})`

/* ------------------------------ CDP 클라이언트 ------------------------------ */

function createCdp(ws) {
  let nextId = 1
  const pending = new Map()
  ws.addEventListener('message', (ev) => {
    let msg
    try {
      msg = JSON.parse(ev.data)
    } catch {
      return
    }
    if (!msg.id) return
    const slot = pending.get(msg.id)
    if (!slot) return
    pending.delete(msg.id)
    if (msg.error) slot.reject(new Error(msg.error.message))
    else slot.resolve(msg.result)
  })
  return {
    send(method, params = {}, sessionId) {
      const id = nextId++
      const payload = { id, method, params }
      if (sessionId) payload.sessionId = sessionId
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject })
        ws.send(JSON.stringify(payload))
        setTimeout(() => {
          if (pending.has(id)) {
            pending.delete(id)
            reject(new Error('응답 없음: ' + method))
          }
        }, 30000)
      })
    },
    close() {
      try {
        ws.close()
      } catch {
        /* 이미 닫힘 */
      }
    },
  }
}

async function connectWs(url) {
  const ws = new WebSocket(url)
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WebSocket 연결 시간 초과')), 20000)
    ws.addEventListener('open', () => {
      clearTimeout(timer)
      resolve()
    }, { once: true })
    ws.addEventListener('error', () => {
      clearTimeout(timer)
      reject(new Error('WebSocket 연결 실패'))
    }, { once: true })
  })
  return createCdp(ws)
}

async function launchChrome() {
  if (!chromePath) throw new Error('Chrome 실행 파일을 찾지 못함')
  const userDir = await mkdtemp(join(tmpdir(), 'dah-mobile-'))
  const proc = spawn(chromePath, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-sync',
    '--mute-audio',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDir}`,
    'about:blank',
  ], { stdio: 'ignore' })

  const portFile = join(userDir, 'DevToolsActivePort')
  const deadline = Date.now() + 25000
  let port = null
  while (Date.now() < deadline) {
    if (existsSync(portFile)) {
      const txt = await readFile(portFile, 'utf8').catch(() => '')
      const first = txt.split('\n')[0].trim()
      if (first) {
        port = first
        break
      }
    }
    await sleep(120)
  }
  if (!port) {
    try { proc.kill('SIGKILL') } catch { /* 이미 종료 */ }
    await rm(userDir, { recursive: true, force: true }).catch(() => {})
    throw new Error('Chrome 디버깅 포트를 열지 못함')
  }

  let wsUrl = null
  for (let i = 0; i < 40 && !wsUrl; i += 1) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`)
      const info = await res.json()
      wsUrl = info.webSocketDebuggerUrl || null
    } catch {
      await sleep(120)
    }
  }
  if (!wsUrl) {
    try { proc.kill('SIGKILL') } catch { /* 이미 종료 */ }
    await rm(userDir, { recursive: true, force: true }).catch(() => {})
    throw new Error('Chrome 디버깅 주소를 읽지 못함')
  }

  const cdp = await connectWs(wsUrl)
  return {
    cdp,
    async close() {
      cdp.close()
      try { proc.kill('SIGTERM') } catch { /* 이미 종료 */ }
      await sleep(200)
      await rm(userDir, { recursive: true, force: true }).catch(() => {})
    },
  }
}

const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'

async function runWithCdp(targets, cfg) {
  const { cdp, close } = await launchChrome()
  const engineName = 'Chrome 헤드리스 (CDP)'
  const out = []
  try {
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
    const s = (method, params) => cdp.send(method, params, sessionId)
    await s('Page.enable')
    await s('Runtime.enable')
    await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await s('Emulation.setUserAgentOverride', { userAgent: MOBILE_UA })

    const evaluate = async (expression) => {
      const res = await s('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
      if (res.exceptionDetails) throw new Error(res.exceptionDetails.text || '화면 안 실행 실패')
      return res.result ? res.result.value : null
    }

    for (const url of targets) {
      for (const width of cfg.widths) {
        await s('Emulation.setDeviceMetricsOverride', {
          width,
          height: cfg.height,
          deviceScaleFactor: 2,
          mobile: true,
        })
        let navigated = true
        try {
          await s('Page.navigate', { url })
        } catch (e) {
          navigated = false
          out.push({ url, width, error: '이동 실패: ' + e.message })
          continue
        }
        if (navigated) {
          const state = await waitReady(evaluate, cfg.maxWait)
          if (cfg.textScale !== 1) {
            await evaluate(SCALE_EXPR(cfg.textScale))
            await sleep(400)
          }
          const result = await evaluate(auditExpr({
            touch: cfg.touch,
            extraAllowed: cfg.extraAllowed,
            gridSelector: cfg.gridSelector,
          }))
          if (cfg.shotDir) {
            try {
              const shot = await s('Page.captureScreenshot', { format: 'png' })
              const name = fileSlug(url) + '-' + width + (cfg.textScale !== 1 ? '-text' + cfg.textScale : '') + '.png'
              await mkdir(cfg.shotDir, { recursive: true })
              await writeFile(join(cfg.shotDir, name), Buffer.from(shot.data, 'base64'))
            } catch { /* 캡처 실패는 검사 결과와 별개 */ }
          }
          out.push({ url, width, ready: state, result })
        }
      }
    }
  } finally {
    await close()
  }
  return { engineName, results: out }
}

async function waitReady(evaluate, maxMs, interval = 200) {
  const start = Date.now()
  let lastText = null
  let stable = 0
  while (Date.now() - start < maxMs) {
    let v = null
    try {
      v = await evaluate(READY_EXPR)
    } catch {
      v = null
    }
    if (v && v.ready !== 'loading' && v.rendered && v.text > 0) {
      if (lastText !== null && Math.abs(v.text - lastText) < 20) stable += 1
      else stable = 0
      lastText = v.text
      if (stable >= 2 && v.fonts === 'loaded') return v
    }
    await sleep(interval)
  }
  return lastText === null ? { ready: 'timeout', rendered: false, text: 0, fonts: 'timeout' } : { ready: 'timeout', rendered: true, text: lastText, fonts: 'timeout' }
}

async function runWithPlaywright(targets, cfg, pw) {
  const launchOpts = chromePath ? { executablePath: chromePath } : {}
  let browser
  try {
    browser = await pw.chromium.launch(launchOpts)
  } catch (e) {
    if (chromePath) throw new Error('Playwright 브라우저 실행 실패: ' + e.message)
    throw new Error('Playwright 브라우저 실행 실패. npx playwright install chromium 필요: ' + e.message)
  }
  const out = []
  try {
    for (const url of targets) {
      for (const width of cfg.widths) {
        const context = await browser.newContext({
          viewport: { width, height: cfg.height },
          deviceScaleFactor: 2,
          isMobile: true,
          hasTouch: true,
          userAgent: MOBILE_UA,
        })
        const page = await context.newPage()
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.max(15000, cfg.maxWait) })
          await page.waitForFunction(() => {
            const root = document.getElementById('root')
            return (!root || root.children.length > 0) && (document.body ? document.body.innerText.trim().length : 0) > 0
          }, { timeout: cfg.maxWait }).catch(() => {})
          await page.waitForTimeout(400)
          if (cfg.textScale !== 1) {
            await page.evaluate(SCALE_EXPR(cfg.textScale))
            await page.waitForTimeout(300)
          }
          const result = await page.evaluate(auditExpr({
            touch: cfg.touch,
            extraAllowed: cfg.extraAllowed,
            gridSelector: cfg.gridSelector,
          }))
          if (cfg.shotDir) {
            await mkdir(cfg.shotDir, { recursive: true }).catch(() => {})
            const name = fileSlug(url) + '-' + width + (cfg.textScale !== 1 ? '-text' + cfg.textScale : '') + '.png'
            await page.screenshot({ path: join(cfg.shotDir, name) }).catch(() => {})
          }
          out.push({ url, width, ready: { ready: 'load' }, result })
        } catch (e) {
          out.push({ url, width, error: '이동 실패: ' + e.message })
        } finally {
          await context.close()
        }
      }
    }
  } finally {
    await browser.close()
  }
  return { engineName: 'Playwright (' + pw.id + ')', results: out }
}

/* ------------------------------- 결과 출력 ------------------------------- */

function fileSlug(url) {
  return url.replace(/^https?:\/\//, '').replace(/[^\w.-]+/g, '_').replace(/\/+$/, '') || 'page'
}

const n = (v) => Number(v).toLocaleString('ko-KR')

function verdictOf(item) {
  if (item.error) return { code: 2, label: '확인 불가' }
  const r = item.result
  if (!r) return { code: 2, label: '확인 불가' }
  if (r.state !== 'ok') return { code: 2, label: '확인 불가' }
  const viewportOk = r.viewportMeta && /width\s*=\s*device-width/i.test(r.viewportMeta)
  if (r.overflow > 1 || r.offenders.length > 0 || r.cut.length > 0 || !viewportOk) return { code: 1, label: '고칠 곳 있음' }
  return { code: 0, label: '정상' }
}

function printItem(item, cfg) {
  const head = `${item.url}  ${item.width}px` + (cfg.textScale !== 1 ? `  글자 ${Math.round(cfg.textScale * 100)}%` : '')
  const v = verdictOf(item)
  if (item.error) {
    console.log(`\n${head}`)
    console.log(`  확인 불가: ${item.error}`)
    return
  }
  const r = item.result
  console.log(`\n${head}  ${v.label}`)
  if (r.state !== 'ok') {
    console.log(`  확인 불가: ${r.reason}. 본문 ${n(r.textLength)}자, #root 자식 ${r.rootChildren}개. 통과로 세지 않음`)
    return
  }
  const same = r.overflow <= 1
  console.log(`  문서 폭 scrollWidth ${n(r.scrollWidth)} / clientWidth ${n(r.clientWidth)}` + (same ? '  넘침 없음' : `  넘침 ${n(r.overflow)}`))
  if (r.ready && r.ready.ready === 'timeout') console.log('  화면이 끝까지 안정되지 않음. 기다린 시간을 늘려 다시 확인')
  if (!r.viewportMeta) console.log('  viewport 메타 없음. 모바일 폭이 기기 폭으로 잡히지 않음')
  else if (!/width\s*=\s*device-width/i.test(r.viewportMeta)) console.log(`  viewport 메타 값 이상: ${r.viewportMeta}`)

  if (r.offenders.length === 0) console.log('  화면 밖 요소 없음')
  else {
    console.log(`  화면 밖 요소 ${r.offenders.length}`)
    for (const o of r.offenders.slice(0, quiet ? 3 : 8)) console.log(`    ${o.selector}  ${o.side} ${n(o.amount)}px`)
  }

  if (r.cut.length === 0) console.log('  잘린 요소 없음')
  else {
    console.log(`  잘린 요소 ${r.cut.length}`)
    for (const c of r.cut.slice(0, quiet ? 3 : 8)) console.log(`    ${c.selector}  ${c.side} ${n(c.amount)}px 잘림  부모 ${c.by}`)
  }

  const totalScroll = r.permitted.length
  if (totalScroll === 0) console.log('  허용 스크롤 없음')
  else {
    const label = { grid: '시트 격자', table: '표', tool: '도구 패널' }
    const parts = Object.entries(r.scrollCounts).filter(([, c]) => c > 0).map(([k, c]) => `${label[k]} ${c}`)
    console.log(`  허용 스크롤 ${totalScroll} (${parts.join(', ')}). 위반으로 세지 않음`)
    if (!quiet) for (const p of r.permitted.slice(0, 6)) console.log(`    ${label[p.kind]}  scrollWidth ${n(p.scrollWidth)} / client ${n(p.clientWidth)}  ${p.selector}`)
  }

  if (cfg.touch) {
    if (r.touchSmallTotal === 0) console.log('  터치 영역 44px 미만 없음')
    else {
      console.log(`  터치 영역 44px 미만 ${r.touchSmallTotal} (참고)`)
      for (const t of r.touchSmall.slice(0, 6)) console.log(`    ${t.selector}  ${t.w}x${t.h}`)
    }
  }
}

/* --------------------------------- 실행 --------------------------------- */

const cfg = { widths, height, maxWait, textScale, touch: wantTouch, extraAllowed, gridSelector, shotDir }

async function main() {
  const pw = engineChoice === 'cdp' ? null : await loadPlaywright()
  let run = null
  let engineNote = ''

  if (engineChoice === 'playwright' && !pw) {
    console.log('Playwright 를 찾지 못함. client 폴더에서 npm i -D playwright 로 설치하거나 --engine=cdp 로 실행')
    process.exit(2)
  }

  if (pw) {
    try {
      run = await runWithPlaywright(urls, cfg, pw)
    } catch (e) {
      engineNote = 'Playwright 실행 실패(' + e.message + ')'
      if (engineChoice === 'playwright') {
        console.log(engineNote)
        process.exit(2)
      }
      run = null
    }
  }

  if (!run) {
    if (!chromePath) {
      console.log('브라우저를 찾지 못해 실제 폭을 재지 못함')
      console.log('해결: Chrome 설치, CHROME_PATH 지정, 또는 client 폴더에서 npm i -D playwright && npx playwright install chromium')
      process.exit(2)
    }
    try {
      run = await runWithCdp(urls, cfg)
    } catch (e) {
      console.log('브라우저 실행 실패: ' + e.message)
      process.exit(2)
    }
  }

  console.log(`엔진: ${run.engineName}${engineNote ? '  (' + engineNote + ' 뒤 CDP 로 대체)' : ''}`)
  console.log(`폭: ${widths.join(', ')}  높이: ${height}  대상 ${urls.length}개`)
  for (const item of run.results) printItem(item, cfg)

  const codes = run.results.map((i) => verdictOf(i).code)
  const bad = codes.filter((c) => c === 1).length
  const blocked = codes.filter((c) => c === 2).length
  const ok = codes.filter((c) => c === 0).length
  console.log(`\n합계: 정상 ${ok}, 고칠 곳 ${bad}, 확인 불가 ${blocked}`)
  if (blocked) console.log('확인 불가 항목은 통과가 아니다. 로그인 상태나 주소, 서버 실행을 확인한 뒤 다시 잰다.')

  if (jsonPath) {
    await mkdir(join(jsonPath, '..'), { recursive: true }).catch(() => {})
    await writeFile(jsonPath, JSON.stringify({
      checkedAt: new Date().toISOString(),
      engine: run.engineName,
      widths,
      height,
      textScale,
      results: run.results.map((i) => ({ ...i, verdict: verdictOf(i).label })),
    }, null, 2))
    console.log(`결과 저장: ${jsonPath}`)
  }

  if (blocked) process.exit(2)
  if (bad) process.exit(1)
  process.exit(0)
}

main().catch((e) => {
  console.log('검사 중 멈춤: ' + (e && e.message ? e.message : String(e)))
  process.exit(2)
})
