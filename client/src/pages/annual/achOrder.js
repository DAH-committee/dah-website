// achOrder.js: 리포트의 학생 성과 순서. 웹사이트는 최신순(sort)이고 리포트는 1월부터 12월 순서다.
// 같은 대회의 상은 웹사이트에서 정한 순서(대상, 최우수상, 우수상)를 그대로 둔다.
const contestKey = (title) => {
  if (/앵커/.test(title)) return '앵커'
  return title.replace(/\s*(대상|최우수상|우수상|장려상)(\s*수상)?(\([^()]*\))?$/, '').trim()
}

export function toYearOrder(newestFirst) {
  const groups = []
  newestFirst.forEach((a) => {
    const key = contestKey(a.title_ko)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.items.push(a)
    else groups.push({ key, items: [a] })
  })
  return groups.reverse().flatMap((g) => g.items)
}
