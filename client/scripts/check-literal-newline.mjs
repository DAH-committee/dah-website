// 화면에 "\n" 글자가 그대로 보이는 실수를 빌드 전에 막는다.
// JSX 속성은 큰따옴표 문자열 안의 \n을 줄바꿈으로 바꾸지 않고 글자 그대로 보여 준다.
// 예: sub="개강 총회와 시상식\n종강 총회" 는 화면에 \n이 보인다. sub={'...\n...'} 로 써야 한다.
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../src', import.meta.url))
const bad = []
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) { if (name !== '__tests__') walk(p); continue }
    if (!p.endsWith('.jsx')) continue
    readFileSync(p, 'utf8').split('\n').forEach((line, i) => {
      if (line.trim().startsWith('//')) return
      if (/\s[A-Za-z][\w-]*="[^"{}]*\\n[^"]*"/.test(line)) bad.push(`${p.replace(root, 'src')}:${i + 1}: ${line.trim()}`)
    })
  }
}
walk(root)
if (bad.length) {
  console.error('화면에 \\n 글자가 그대로 보이는 JSX 속성이 있습니다. {\'...\'} 로 감싸거나 문장을 고치세요.')
  bad.forEach((b) => console.error('  ' + b))
  process.exit(1)
}
