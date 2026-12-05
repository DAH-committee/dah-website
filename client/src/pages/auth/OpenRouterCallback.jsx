// /auth/openrouter: OpenRouter 로그인 창이 돌아오는 곳. 받은 코드를 이 창을 연 화면에 전달하고 닫는다.
import { useEffect, useState } from 'react'
import { OPENROUTER_MESSAGE } from '../../components/ai/openrouterLogin'

export default function OpenRouterCallback() {
  const [text, setText] = useState('연결을 마무리하는 중입니다.')
  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get('code') || ''
    window.history.replaceState(null, '', '/auth/openrouter')
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage({ type: OPENROUTER_MESSAGE, code }, window.location.origin)
      setText(code ? '로그인 결과를 전달했습니다. 이 창은 곧 닫히고 원래 화면에서 연결이 마무리됩니다.' : '로그인 결과가 없습니다. 이 창을 닫고 다시 시도하세요.')
      if (code) setTimeout(() => window.close(), 400)
    } else setText('이 창을 연 화면을 찾지 못했습니다. 창을 닫고 AI 설정에서 다시 시도하세요.')
  }, [])
  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 400, display: 'grid', placeItems: 'center', background: '#fff', color: '#1f1f1f', fontFamily: "'Pretendard Variable', Pretendard, sans-serif", fontSize: 15, lineHeight: 1.6, padding: 24, textAlign: 'center' }}>
      {text}
    </div>
  )
}
