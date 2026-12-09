// 디인예 디자인시스템 금지 규칙 검사. 스킬 dah-design-system 기준.
// 사용: node scripts/check-design-rules.mjs [--strict]  (--strict면 위반 시 종료 코드 1)
// 주석은 검사하지 않고 화면에 보이는 글자와 클래스만 본다.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../src', import.meta.url))
const strict = process.argv.includes('--strict')
const RULES = [
  { id: 'arbitrary-px', re: /\b(?:text|m[trblxy]?|p[trblxy]?|gap|w|h|max-w|min-w|max-h|min-h|top|left|right|bottom|leading|tracking|rounded)-\[-?[0-9.]+(?:px|rem)\]/g, msg: '토큰 밖 임의 크기 값' },
  { id: 'arbitrary-color', re: /\b(?:bg|text|border|from|to|via|fill|stroke)-\[#[0-9a-fA-F]{3,8}\]/g, msg: '토큰 밖 임의 색' },
  { id: 'pill', re: /rounded-full/g, msg: '알약 모양(언어 토글과 원형 아바타만 예외, allow-pill 표시 필요)' },
  { id: 'eyebrow', re: /<SectionLabel\b/g, msg: '아이브로(제목 위 영문 꼬리표)' },
  { id: 'pulse-dot', re: /animate-(?:pulse|ping)/g, msg: '깜빡이는 점' },
  { id: 'eyebrow-text', re: /^\s*(?!(?:CSV|PDF|PNG|SVG|AI|HWP|HWPX|URL|JPG|XLSX|PPTX|DOCX|QR|OK)\s*$)[A-Z][A-Z0-9&:/ -]{3,}\s*$/g, msg: '영문 대문자 꼬리표 글자' },
  { id: 'literal-newline-text', re: />[^<{}'"`]*\\n[^<{}'"`]*</g, msg: 'JSX 글자 안 \\n' },
  { id: 'literal-newline-attr', re: /\s[A-Za-z][\w-]*="[^"{}]*\\n[^"]*"/g, msg: '화면에 \\n 글자가 그대로 보이는 속성' },
]
// 화면 글자 검사(따옴표 문자열과 JSX 글자). 주석 줄은 제외
const TEXT_RULES = [
  { id: 'middot', re: /·/g, msg: '가운뎃점' },
  { id: 'dash', re: /[—–―]/g, msg: '줄표' },
  { id: 'title-meaning', re: /의 의미['"<]/g, msg: '"~의 의미" 제목' },
  { id: 'emoji', re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, msg: '이모지' },
]
const out = {}
const add = (id, msg, loc) => { (out[id] ||= { msg, list: [] }).list.push(loc) }
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== '__tests__') walk(p); continue }
    if (!/\.(jsx|js)$/.test(p)) continue
    if (/[\/](lib|engine|interop)[\/]|ai[A-Za-z]*Tools\.js|aiDoc[A-Za-z]*\.js|exporters\.js|docExtensions\.js|__tests__/.test(p)) continue
    const rel = p.replace(root, 'src')
    let inBlock = false
    readFileSync(p, 'utf8').split('\n').forEach((raw, i) => {
      let line = raw
      if (inBlock) { const e = line.indexOf('*/'); if (e < 0) return; line = line.slice(e + 2); inBlock = false }
      line = line.replace(/\{\/\*.*?\*\/\}/g, '').replace(/\/\*.*?\*\//g, '')
      const s = line.indexOf('/*'); if (s >= 0) { line = line.slice(0, s); inBlock = true }
      const t = line.trim(); if (t.startsWith('//') || t.startsWith('*')) return
      const code = line.replace(/(^|[^:'"`])\/\/.*$/, '$1')
      if (/allow-design-rule/.test(raw)) return
      for (const r of RULES) { r.re.lastIndex = 0; if (r.re.test(code)) { if (r.id === 'pill' && /allow-pill/.test(raw)) continue; add(r.id, r.msg, `${rel}:${i + 1}`) } }
      const strs = code.match(/(['"`])(?:\\.|(?!\1).)*\1|>[^<>{}]+</g) || []
      for (const str of strs) for (const r of TEXT_RULES) { r.re.lastIndex = 0; if (r.re.test(str)) add(r.id, r.msg, `${rel}:${i + 1}`) }
    })
  }
}
walk(root)

// CSS 파일 검사: 반경(0, 4px, 50%만), 간격(padding, margin, gap, inset은 4의 배수), 노랑과 주황, 탁한 회색.
// 같은 줄에 /* allow-radius */, /* allow-space */, /* allow-color */ 주석이 있으면 넘긴다.
// 파일 첫머리에 /* allow-space-file */가 있으면 그 파일의 간격 검사만 넘긴다(고정 판형 쪽 디자인).
// 문서 본문, 슬라이드 표, 보드 메모 본문처럼 사용자가 만든 내용을 그리는 선택자는 검사하지 않는다.
// 너비나 높이의 절반만큼 당기는 음수 마진(가운데 맞춤)과 1px 미만 값은 간격 검사에서 넘긴다.
const CSS_CONTENT = /\.gd-page|::selection|ProseMirror|\.sl-table|\.bd-memo__body|\.hf-editor|\.hw-var/
const MUDDY = new Set(['#5f6368', '#444746', '#747775', '#80868b', '#59636e', '#3c4043', '#202124', '#303134', '#9aa0a6', '#dadce0', '#c4c7c5', '#bdc1c6', '#e8eaed', '#e1e3e1', '#f1f3f4', '#f0f4f9', '#f9fbfd', '#0b57d0', '#c2e7ff', '#041e49', '#001d35', '#e8f0fe', '#a8c7fa'])
const warmHex = (h) => {
  let x = h.slice(1).toLowerCase(); if (x.length === 3) x = [...x].map((c) => c + c).join('')
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255)
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  if (!d || d / mx < 0.5) return false
  let hue = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4)
  if (hue < 0) hue += 360
  return hue >= 15 && hue <= 70
}
const CSS_RULES = {
  'css-radius': '반경은 0, 4px, 50%(원형 사진과 색 견본, 손잡이)만',
  'css-space': 'padding, margin, gap, inset은 4의 배수',
  'css-color': '노랑, 주황, 탁한 회색(무채색과 보라만)',
}
const walkCss = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== '__tests__') walkCss(p); continue }
    if (!/\.css$/.test(p)) continue
    const rel = p.replace(root, 'src')
    const src = readFileSync(p, 'utf8')
    const lines = src.split('\n')
    const skipSpaceFile = /allow-space-file/.test(src.slice(0, 400))
    const masked = src.replace(/\/\*[\s\S]*?\*\//g, (x) => x.replace(/[^\n]/g, ' '))
    const lineOf = (i) => masked.slice(0, i).split('\n').length
    const re = /([^{}]*)\{([^{}]*)\}/g
    let m
    while ((m = re.exec(masked))) {
      const sel = m[1].trim()
      if (sel.startsWith('@') || CSS_CONTENT.test(sel)) continue
      const body = m[2], base = m.index + m[1].length + 1
      const wm = body.match(/(?:^|[;\s])width\s*:\s*([\d.]+)px/), hm = body.match(/(?:^|[;\s])height\s*:\s*([\d.]+)px/)
      const halves = [wm && parseFloat(wm[1]) / 2, hm && parseFloat(hm[1]) / 2].filter(Boolean)
      const dre = /([a-z-]+)\s*:\s*([^;]+)/g
      let d
      while ((d = dre.exec(body))) {
        const prop = d[1], val = d[2], ln = lineOf(base + d.index), raw = lines[ln - 1] || ''
        const loc = `${rel}:${ln}`
        if (/radius$/.test(prop) && !/allow-radius/.test(raw)) {
          const bad = (val.match(/-?[\d.]+(?:px|%|rem|em)/g) || []).some((t) => !/^(0(px|%)?|4px|50%)$/.test(t))
          if (bad) add('css-radius', CSS_RULES['css-radius'], loc)
        } else if (/^(padding|margin|gap|row-gap|column-gap|inset)(-[a-z-]+)?$/.test(prop) && !skipSpaceFile && !/allow-space/.test(raw)) {
          const bad = (val.match(/-?[\d.]+px/g) || []).some((t) => {
            const x = parseFloat(t)
            if (Math.abs(x) < 1) return false
            if (/^margin/.test(prop) && x < 0 && halves.includes(-x)) return false
            return Math.abs(x) % 4 !== 0
          })
          if (bad) add('css-space', CSS_RULES['css-space'], loc)
        }
        if (!/allow-color/.test(raw)) {
          for (const h of val.match(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g) || []) {
            if (MUDDY.has(h.toLowerCase()) || warmHex(h)) { add('css-color', CSS_RULES['css-color'], loc); break }
          }
        }
      }
    }
  }
}
walkCss(root)
let total = 0
for (const [id, v] of Object.entries(out)) {
  total += v.list.length
  console.log(`${id} ${v.list.length}  ${v.msg}`)
  v.list.slice(0, process.argv.includes('--all') ? 9999 : 5).forEach((l) => console.log('   ' + l))
}
console.log(`전체 위반 ${total}`)
if (strict && total) process.exit(1)
