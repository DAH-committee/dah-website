// 상세 페이지 메타 표 한 줄: 왼쪽 라벨 / 오른쪽 내용, 같은 줄 안에서 세로 가운데 정렬.
// 라벨(mono 작은 글자)과 내용(본문 글자)의 크기가 달라도 두 글자의 세로 중심이 맞는다.
// 모든 상세 페이지(공모전, 전시회, 특강, 쇼케이스)가 이 한 줄을 같이 쓴다.
function MetaRow({ label, children, top = false }) {
  return (
    <div className={`flex ${top ? 'items-start' : 'items-center'} gap-24 border-b border-border-subtle py-16`}>
      <dt className={`w-96 shrink-0 font-mono text-caption-m leading-none text-text-meta ${top ? 'pt-4' : ''}`}>{label}</dt>
      <dd className="min-w-0 flex-1 whitespace-pre-line text-body-m leading-snug text-text-pri md:text-body-d">{children}</dd>
    </div>
  )
}

export default MetaRow
