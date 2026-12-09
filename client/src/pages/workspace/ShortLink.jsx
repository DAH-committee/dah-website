// 짧은 공유 주소(/s/코드)를 편집기 주소로 바꿔 준다. 링크 키(?k=)는 여기서 붙인다.
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../../hooks/useApi'
import NoAccess from '../../components/common/NoAccess'

export default function ShortLink() {
  const { code } = useParams()
  const navigate = useNavigate()
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    api.get(`/workspace/s/${encodeURIComponent(code)}`)
      .then((r) => {
        if (!live) return
        if (!r?.path) return setMissing(true)
        navigate(r.k ? `${r.path}?k=${encodeURIComponent(r.k)}` : r.path, { replace: true })
      })
      .catch((err) => {
        if (!live) return
        // 요청이 몰렸거나(429) 연결이 잠깐 끊긴 경우는 "없는 파일"이 아니다
        if (err?.status === 404) setMissing(true)
        else setBusy(true)
      })
    return () => { live = false }
  }, [code, navigate])

  if (missing) return <NoAccess notFound />
  if (busy) return <NoAccess notFound title="잠시 뒤 다시 열어 주세요" message="지금 연결이 원활하지 않습니다. 잠시 뒤 새로고침하면 열립니다." />
  return null
}
