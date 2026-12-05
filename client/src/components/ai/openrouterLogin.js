// openrouterLogin.js: "OpenRouter로 로그인"(OAuth PKCE). 새 창에서 OpenRouter에 로그인하고 허용하면 키가 사용자 계정에 만들어진다.
// 공식 문서: https://openrouter.ai/docs/guides/overview/auth/oauth
// 비밀번호나 키를 복사해 붙일 필요가 없고, 이 사이트는 OpenRouter 비밀번호를 받지 않는다. 돌려받은 키는 다른 API 키와 같이 서버에 봉인해 저장한다.
// 새 창이 돌아오는 주소는 이 사이트의 /auth/openrouter (같은 출처)라서 postMessage 로 코드를 받는다.
export const OPENROUTER_CALLBACK_PATH = '/auth/openrouter'
export const OPENROUTER_MESSAGE = 'dah-openrouter-code'
const AUTH_URL = 'https://openrouter.ai/auth'
const KEYS_URL = 'https://openrouter.ai/api/v1/auth/keys'
const WAIT_MS = 5 * 60 * 1000

const b64url = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

export async function makePkce(cryptoImpl = globalThis.crypto) {
  const verifier = b64url(cryptoImpl.getRandomValues(new Uint8Array(48)))
  const digest = await cryptoImpl.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return { verifier, challenge: b64url(digest) }
}

export function authorizeUrl({ challenge, origin }) {
  const u = new URL(AUTH_URL)
  u.searchParams.set('callback_url', `${origin}${OPENROUTER_CALLBACK_PATH}`)
  u.searchParams.set('code_challenge', challenge)
  u.searchParams.set('code_challenge_method', 'S256')
  return u.toString()
}

export class LoginError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

/** 새 창을 열고 로그인이 끝나 코드가 돌아올 때까지 기다린다. 클릭 같은 사용자 동작 안에서 불러야 팝업이 막히지 않는다. */
export async function loginWithOpenRouter({ win = window, fetchImpl = globalThis.fetch } = {}) {
  const { verifier, challenge } = await makePkce()
  const url = authorizeUrl({ challenge, origin: win.location.origin })
  const popup = win.open(url, 'dah-openrouter-login', 'width=520,height=720')
  if (!popup) throw new LoginError('POPUP_BLOCKED', '새 창이 막혔습니다. 주소창의 팝업 허용을 누른 뒤 다시 시도하세요.')
  const code = await new Promise((resolve, reject) => {
    const done = (fn, v) => {
      win.removeEventListener('message', onMsg)
      clearInterval(poll)
      clearTimeout(timer)
      fn(v)
    }
    const onMsg = (e) => {
      if (e.origin !== win.location.origin || e.source !== popup || e.data?.type !== OPENROUTER_MESSAGE) return
      if (typeof e.data.code === 'string' && /^[\w.~-]{8,200}$/.test(e.data.code)) done(resolve, e.data.code)
      else done(reject, new LoginError('NO_CODE', '로그인 결과를 받지 못했습니다. 다시 시도하세요.'))
    }
    win.addEventListener('message', onMsg)
    const poll = setInterval(() => popup.closed && done(reject, new LoginError('CLOSED', '로그인 창이 닫혔습니다.')), 600)
    const timer = setTimeout(() => done(reject, new LoginError('TIMEOUT', '로그인이 5분 안에 끝나지 않았습니다. 다시 시도하세요.')), WAIT_MS)
  })
  let res
  try {
    res = await fetchImpl(KEYS_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: verifier, code_challenge_method: 'S256' }) })
  } catch {
    throw new LoginError('NETWORK', 'OpenRouter에 닿지 못했습니다. 인터넷 연결을 확인하고 다시 시도하세요.')
  }
  const j = await res.json().catch(() => null)
  if (!res.ok || typeof j?.key !== 'string' || !j.key) throw new LoginError('EXCHANGE', 'OpenRouter가 키를 내주지 않았습니다. 다시 로그인해 보세요.')
  return j.key
}
