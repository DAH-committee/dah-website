// /workspace/integrations: 연동. 피그마와 노션을 내 개인 토큰으로 연결한다.
// 토큰은 서버가 암호화해 보관하며 화면으로 다시 내려보내지 않는다. 연결하면 서버가 한 번 확인한 뒤 저장한다.
//   피그마: 슬라이드·보드에서 피그마 프레임을 이미지로 가져오고, 링크 미리보기에 파일 이름이 나온다.
//   노션: DAH Docs 홈의 "Notion에서 가져오기"로 페이지를 문서로 가져온다(연동에 공유한 페이지만).
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Link2, Trash2 } from 'lucide-react'
import { api } from '../../hooks/useApi'
import AccountMenu, { useMe } from '../../components/common/AccountMenu'
import NoAccess from '../../components/common/NoAccess'
import { confirmDialog } from '../../components/common/AppDialog'
import './workspace.css'
import './members.css'

const PROVIDERS = [
  {
    id: 'figma',
    name: 'Figma',
    lead: '피그마 프레임을 슬라이드와 보드에 이미지로 가져오고, 피그마 링크에 파일 이름과 썸네일을 보여 줍니다.',
    label: '개인 액세스 토큰',
    placeholder: 'figd_…',
    steps: [
      '피그마 설정의 보안 탭에서 개인 액세스 토큰을 새로 만듭니다.',
      '권한에서 파일 콘텐츠 읽기(file_content:read)를 켭니다. 사용자 정보 읽기(current_user:read)도 켜면 연결된 계정 이름이 표시됩니다.',
      '만든 토큰을 아래에 붙여 넣고 연결합니다.',
    ],
  },
  {
    id: 'notion',
    name: 'Notion',
    lead: '노션 페이지를 DAH Docs 문서로 가져옵니다. 연동에 공유한 페이지만 읽을 수 있습니다.',
    label: '내부 연동 토큰',
    placeholder: 'ntn_…',
    steps: [
      '노션 설정의 연결 메뉴에서 연동 개발 또는 관리로 이동해 내부 연동(Internal integration)을 만들고, 기능에서 콘텐츠 읽기를 켭니다.',
      '가져올 노션 페이지 오른쪽 위 ⋯ 메뉴의 연결에서 만든 연동을 추가합니다. 연동에 공유되지 않은 페이지는 읽을 수 없습니다.',
      '연동의 토큰을 아래에 붙여 넣고 연결합니다.',
    ],
  },
]

const errText = (e) => (e?.hint ? `${e.message} (${e.hint})` : e?.message || '처리하지 못했습니다')

function Card({ spec, state, onChanged }) {
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const connected = Boolean(state?.connected)
  const who = [state?.meta?.name, state?.meta?.workspace].filter(Boolean).join(' / ')

  async function connect(e) {
    e.preventDefault()
    if (!token.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      await api.put(`/integrations/connections/${spec.id}`, { token: token.trim() })
      setToken('')
      await onChanged()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }
  async function disconnect() {
    if (!(await confirmDialog({ title: `${spec.name} 연결 끊기`, message: `서버에 저장된 ${spec.name} 토큰을 지웁니다. 다시 쓰려면 토큰을 새로 연결해야 합니다.`, confirmLabel: '연결 끊기' }))) return
    setBusy(true)
    setError('')
    try {
      await api.del(`/integrations/connections/${spec.id}`)
      await onChanged()
    } catch (err) {
      setError(errText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="ig-card" aria-label={spec.name}>
      <div className="ig-card__head">
        <h2>{spec.name}</h2>
        <span className={`ig-status${connected ? ' is-on' : ''}`}><i />{connected ? `연결됨${who ? ` · ${who}` : ''}` : '연결되지 않음'}</span>
      </div>
      <p className="ig-lead">{spec.lead}</p>
      {!connected && (
        <ol className="ig-steps">
          {spec.steps.map((t) => <li key={t}>{t}</li>)}
        </ol>
      )}
      {error && <p className="ws-error" role="alert">{error}</p>}
      <form className="ig-form" onSubmit={connect}>
        <label className="mb-field mb-field--wide">
          <span>{connected ? `${spec.label} 바꾸기` : spec.label}</span>
          <input
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder={spec.placeholder}
            autoComplete="off"
            spellCheck="false"
            data-1p-ignore="true"
            data-lpignore="true"
          />
        </label>
        <button type="submit" className="mb-pill ig-btn" disabled={busy || !token.trim()}><Link2 size={16} />{connected ? '다시 연결' : '연결'}</button>
        {connected && <button type="button" className="mb-ghost ig-btn" onClick={disconnect} disabled={busy}><Trash2 size={16} />연결 끊기</button>}
      </form>
    </section>
  )
}

export default function Integrations() {
  const { me } = useMe()
  const [items, setItems] = useState(null)
  const [secure, setSecure] = useState(true)
  const [error, setError] = useState('')
  const signedIn = Boolean(me?.user)

  const load = useCallback(async () => {
    try {
      const r = await api.get('/integrations/connections')
      setItems(r.items || [])
      setSecure(r.secure_storage !== false)
    } catch (e) {
      setItems([])
      setError(errText(e))
    }
  }, [])
  useEffect(() => {
    document.title = '연동 | 디인예 워크스페이스'
  }, [])
  useEffect(() => {
    if (signedIn) load()
  }, [signedIn, load])

  if (!me) return null
  if (!signedIn) return <NoAccess kind="doc" message="연동을 연결하려면 구글 계정으로 로그인하세요." />

  const by = Object.fromEntries((items || []).map((x) => [x.provider, x]))
  return (
    <div className="ws">
      <header className="ws-top">
        <Link to="/workspace/docs" className="ws-iconbtn ws-iconbtn--lg" aria-label="워크스페이스로"><ArrowLeft size={24} /></Link>
        <span className="ws-brand"><Link2 size={32} /><span>연동</span></span>
        <span className="ws-top__right"><AccountMenu size={40} /></span>
      </header>
      <section className="ws-band">
        <div className="ws-wrap ig">
          <p className="ig-intro">연결한 토큰은 내 계정에만 쓰이고 서버에 암호화해 저장됩니다. 화면에는 다시 보여 주지 않으며, 언제든 연결을 끊을 수 있습니다.</p>
          {!secure && <p className="ws-error" role="alert">서버에 토큰을 안전하게 보관할 설정이 없어 지금은 연결할 수 없습니다. 관리자에게 알려 주세요.</p>}
          {error && <p className="ws-error" role="alert">{error}</p>}
          {items === null ? (
            <p className="ws-empty">불러오는 중</p>
          ) : (
            <div className="ig-grid">
              {PROVIDERS.map((p) => <Card key={p.id} spec={p} state={by[p.id]} onChanged={load} />)}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}
