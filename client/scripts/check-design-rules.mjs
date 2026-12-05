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
let total = 0
for (const [id, v] of Object.entries(out)) {
  total += v.list.length
  console.log(`${id} ${v.list.length}  ${v.msg}`)
  v.list.slice(0, process.argv.includes('--all') ? 9999 : 5).forEach((l) => console.log('   ' + l))
}
console.log(`전체 위반 ${total}`)
if (strict && total) process.exit(1)
