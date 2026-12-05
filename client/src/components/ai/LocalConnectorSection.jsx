// LocalConnectorSection: AI 모델 연결 창에서 "내 컴퓨터의 ChatGPT 연결"을 고르면 보이는 부분.
// 연결 프로그램(DAH Connect)의 상태 확인, 연결 코드 입력, 모델 고르기. 창 크기는 그대로 두고 이 영역 안에서만 바뀐다.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ExternalLink, LoaderCircle, RefreshCw, Trash2 } from 'lucide-react'
import { confirmDialog } from '../common/AppDialog'
import { CONNECTOR_DOWNLOAD_URL, USAGE_URL, engineOf, getLocalStatus, listEngines, listLocalModels, loadLocalModel, localInfo, pairWithCode, saveLocalModel, unpair } from './localConnector'
import { saveLastChoice } from './aiClient'

const STATE_TEXT = {
  searching: ['확인하는 중', '내 컴퓨터의 연결 프로그램을 찾고 있습니다.'],
  not_running: ['프로그램이 켜져 있지 않음', '"연결 프로그램 시작"을 실행해 두세요. 브라우저가 "내 컴퓨터의 앱 접근"을 물으면 허용하세요.'],
  not_paired: ['연결 코드 필요', '연결 프로그램 창에 나온 6자리 코드를 아래에 입력하세요.'],
  bad_pair: ['연결 코드 다시 필요', '이 브라우저의 연결 정보가 프로그램과 맞지 않습니다. 새 코드를 입력하세요(프로그램 창에서 Enter).'],
  not_logged_in: ['ChatGPT 로그인 필요', '연결 프로그램 창에서 ChatGPT 로그인을 마치세요.'],
  reconnect: ['ChatGPT 다시 로그인 필요', '로그인이 끊겼습니다. 연결 프로그램에서 다시 로그인하세요.'],
  plan_disabled: ['요금제 사용 허용 필요', '로그인은 되었지만 요금제 사용을 허용하지 않았습니다. 연결 프로그램에서 다시 로그인해 허용하세요.'],
  ready: ['준비됨', '내 ChatGPT 요금제로 AI 요청을 보냅니다.'],
}
// Claude Code, Antigravity 는 연결 프로그램이 로그인하지 않는다. 내 컴퓨터의 공식 프로그램이 로그인되어 있는지만 본다.
const CLI_STATE_TEXT = {
  not_installed: ['공식 프로그램 설치 필요', '아래 설치 안내대로 공식 프로그램을 먼저 설치하세요.'],
  not_logged_in: ['공식 프로그램 로그인 필요', '터미널에서 공식 프로그램에 로그인한 뒤 "다시 확인"을 누르세요.'],
  ready: ['준비됨', '내 요금제로 AI 요청을 보냅니다.'],
  engine_unknown: ['상태 확인 실패', '연결 프로그램이 최신 버전인지 확인한 뒤 "다시 확인"을 누르세요.'],
}
const STEPS = {
  chatgpt: [
    ['연결 프로그램을 받아 실행합니다.', true],
    ['열린 창에서 ChatGPT에 로그인하고 요금제 사용을 허용합니다.'],
    ['창에 나온 6자리 연결 코드를 여기에 입력합니다.'],
  ],
  'claude-code': [
    ['연결 프로그램을 받아 실행합니다.', true],
    ['Claude Code를 설치하고, 터미널에서 claude auth login 으로 내 Claude 계정에 로그인합니다.', false, 'https://code.claude.com/docs/en/setup'],
    ['창에 나온 6자리 연결 코드를 여기에 입력합니다.'],
    ['선택: 문서를 AI가 직접 고치게 하려면 터미널에서 node dah-connect.mjs setup claude 를 실행해 안내대로 한 번 설정합니다.'],
  ],
  antigravity: [
    ['연결 프로그램을 받아 실행합니다.', true],
    ['Antigravity CLI를 설치하고, 터미널에서 agy 를 한 번 실행해 내 Google 계정에 로그인합니다.', false, 'https://antigravity.google/docs/cli'],
    ['창에 나온 6자리 연결 코드를 여기에 입력합니다.'],
  ],
}

export default function LocalConnectorSection({ providerId = 'chatgpt-local', onChanged, onNote }) {
  const engine = engineOf(providerId)
  const info = localInfo(providerId)
  const isCli = engine !== 'chatgpt'
  const [status, setStatus] = useState({ state: 'searching' })
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState('') // '' | 'check' | 'pair' | 'del'
  const [models, setModels] = useState([])
  const [model, setModel] = useState(() => loadLocalModel(undefined, engine))
  const alive = useRef(true)

  const check = useCallback(async () => {
    setBusy('check')
    setStatus((s) => (s.state === 'ready' ? s : { state: 'searching' }))
    let st = await getLocalStatus()
    if (!alive.current) return
    // 짝짓기가 끝난 뒤 Claude Code 와 Antigravity 는 연결 프로그램이 찾은 공식 프로그램 상태로 보여 준다(ChatGPT 로그인 상태와 무관)
    if (isCli && ['ready', 'not_logged_in', 'reconnect', 'plan_disabled'].includes(st.state)) {
      try {
        const e = (await listEngines()).find((x) => x.id === engine)
        st = { ...st, state: e?.state || 'not_installed', message: e?.message || '', account: null, version: e?.version, supportsDocTools: e?.supportsDocTools, installUrl: e?.installUrl }
      } catch (err) {
        st = { ...st, state: 'engine_unknown', message: '', account: null }
        onNote?.({ kind: 'err', text: err?.message || '공식 프로그램 상태를 가져오지 못했습니다.' })
      }
    }
    setStatus(st)
    if (st.state === 'ready') {
      try {
        const m = await listLocalModels({ engine })
        if (!alive.current) return
        setModels(m)
        const saved = loadLocalModel(undefined, engine)
        const pick = m.some((x) => x.id === saved) ? saved : m[0]?.id || ''
        setModel(pick)
        if (pick && pick !== saved) saveLocalModel(pick, undefined, engine)
      } catch (e) {
        onNote?.({ kind: 'err', text: e?.message || '모델 목록을 가져오지 못했습니다.' })
      }
    } else setModels([])
    setBusy('')
  }, [onNote, engine, isCli])

  useEffect(() => {
    alive.current = true
    check()
    return () => {
      alive.current = false
    }
  }, [check])

  async function onPair() {
    setBusy('pair')
    onNote?.({ kind: '', text: '' })
    try {
      await pairWithCode(code, { port: status.port })
      setCode('')
      onNote?.({ kind: 'ok', text: '연결했습니다.' })
      await onChanged?.()
      await check()
    } catch (e) {
      onNote?.({ kind: 'err', text: e?.message || '연결하지 못했습니다.' })
      setBusy('')
    }
  }

  async function onUnpair() {
    const ok = await confirmDialog({ title: '연결 끊기', message: '이 브라우저와 연결 프로그램의 짝짓기를 지웁니다. 로그인은 각 공식 프로그램에 그대로 남습니다.', confirmLabel: '연결 끊기' })
    if (!ok) return
    setBusy('del')
    await unpair()
    setStatus({ state: 'not_paired', port: status.port })
    setModels([])
    onNote?.({ kind: 'ok', text: '연결을 끊었습니다.' })
    await onChanged?.()
    setBusy('')
  }

  const pickModel = (id) => {
    setModel(id)
    saveLocalModel(id, undefined, engine)
    saveLastChoice({ provider: providerId, model: id })
    onChanged?.()
  }

  const [label, detail] = (isCli ? CLI_STATE_TEXT[status.state] : null) || STATE_TEXT[status.state] || STATE_TEXT.not_running
  const needsCode = status.state === 'not_paired' || status.state === 'bad_pair'
  const paired = ['ready', 'not_logged_in', 'reconnect', 'plan_disabled', 'not_installed', 'engine_unknown'].includes(status.state)

  return (
    <div className="ai-local">
      <ol className="ai-local__steps">
        {STEPS[engine].map(([text, isConnector, link], i) => (
          <li key={i}>
            {text}
            {isConnector && <> <a href={CONNECTOR_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer">받는 곳 / 설치 안내<ExternalLink size={13} /></a></>}
            {link && <> <a href={link} target="_blank" rel="noopener noreferrer">공식 안내<ExternalLink size={13} /></a></>}
          </li>
        ))}
      </ol>

      <div className="ai-local__status" role="status">
        <span className="ai-local__state"><b>{label}</b>{status.account?.email ? <span> {status.account.email}</span> : null}{isCli && status.version ? <span> {status.version}</span> : null}</span>
        <span className="ai-local__detail">{status.message || detail}</span>
        <button type="button" className="ai-iconbtn" onClick={check} disabled={Boolean(busy)} aria-label="다시 확인" title="다시 확인">
          {busy === 'check' ? <LoaderCircle size={18} className="ai-spin" /> : <RefreshCw size={18} />}
        </button>
      </div>

      {needsCode && (
        <div className="ai-row">
          <label className="ai-field ai-field--grow">
            <span>연결 코드 (6자리)</span>
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} onKeyDown={(e) => e.key === 'Enter' && code.length === 6 && !busy && onPair()} inputMode="numeric" placeholder="000000" autoComplete="off" spellCheck="false" data-1p-ignore="true" data-lpignore="true" />
          </label>
          <button type="button" className="ai-btn ai-btn--primary ai-local__pairbtn" onClick={onPair} disabled={code.length !== 6 || Boolean(busy)}>
            {busy === 'pair' ? <LoaderCircle size={16} className="ai-spin" /> : null}연결
          </button>
        </div>
      )}

      {status.state === 'ready' && (
        <label className="ai-field">
          <span>모델 (내 계정에서 사용 가능한 모델)</span>
          <select value={models.some((m) => m.id === model) ? model : ''} onChange={(e) => pickModel(e.target.value)}>
            {!model && <option value="">모델을 고르세요</option>}
            {models.map((m) => <option key={m.id} value={m.id}>{m.name && m.name !== m.id ? `${m.name} (${m.id})` : m.id}</option>)}
          </select>
        </label>
      )}

      {isCli ? (
        <>
          <p className="ai-help">
            이 사이트는 {info.company} 로그인이나 토큰을 받지 않습니다. 내 컴퓨터의 공식 프로그램을 그대로 실행하고 그 답을 보여 줄 뿐이며, 요청은 내 {info.plan} 사용량으로 계산됩니다.
          </p>
          <p className="ai-help">
            {engine === 'claude-code'
              ? '파일 읽기와 쓰기, 명령 실행 같은 기본 도구는 모두 꺼 두고 문서 도구(MCP)만 허용합니다. 문서 도구를 설정하지 않으면 글로만 답합니다.'
              : '이 방식에서는 글로만 답합니다(문서를 직접 고치는 기능은 Claude Code에서만 됩니다). 권한을 묻는 동작은 모두 거절하는 기본 모드로 실행합니다.'}
            {' '}문서 내용은 내 컴퓨터를 거쳐 {info.company}로 가고 우리 서버에는 저장되지 않습니다.
          </p>
        </>
      ) : (
        <>
          <p className="ai-help">
            요청은 내 ChatGPT 요금제(또는 크레딧) 사용량으로 계산됩니다. Plus는 5시간 한도를 다른 앱과 함께 씁니다.{' '}
            <a href={USAGE_URL} target="_blank" rel="noopener noreferrer">사용량 관리<ExternalLink size={13} /></a>
          </p>
          <p className="ai-help">
            이 방식에서는 최대 출력 토큰과 온도 설정을 쓰지 않습니다. 이미지와 도구는 고른 모델이 지원할 때만 됩니다. 문서 내용은 내 컴퓨터를 거쳐 ChatGPT로 가고 우리 서버에는 저장되지 않습니다.
          </p>
        </>
      )}

      {paired && (
        <div className="ai-local__foot">
          <button type="button" className="ai-btn ai-btn--ghost" onClick={onUnpair} disabled={Boolean(busy)}><Trash2 size={16} />이 브라우저 연결 끊기</button>
        </div>
      )}
    </div>
  )
}
