import test from 'node:test'
import assert from 'node:assert/strict'
import { OPENROUTER_MESSAGE, authorizeUrl, loginWithOpenRouter, makePkce } from '../openrouterLogin.js'

const ORIGIN = 'https://dah-hallym.vercel.app'
const fakeWin = ({ block = false, onOpen } = {}) => {
  const listeners = new Set()
  const popup = { closed: false }
  const win = {
    location: { origin: ORIGIN },
    open: (url) => { if (block) return null; onOpen?.(url, popup, (data, origin = ORIGIN, source = popup) => listeners.forEach((l) => l({ data, origin, source }))); return popup },
    addEventListener: (_t, fn) => listeners.add(fn),
    removeEventListener: (_t, fn) => listeners.delete(fn),
  }
  return { win, popup, listeners }
}

test('PKCE: verifier 는 URL 에 안전한 글자, challenge 는 verifier 의 SHA-256(base64url)', async () => {
  const { verifier, challenge } = await makePkce()
  assert.match(verifier, /^[A-Za-z0-9_-]{43,128}$/)
  const expect = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))).toString('base64url')
  assert.equal(challenge, expect)
})

test('인가 주소: 돌아올 주소는 이 사이트의 /auth/openrouter, S256', () => {
  const u = new URL(authorizeUrl({ challenge: 'abc', origin: ORIGIN }))
  assert.equal(u.origin + u.pathname, 'https://openrouter.ai/auth')
  assert.equal(u.searchParams.get('callback_url'), `${ORIGIN}/auth/openrouter`)
  assert.equal(u.searchParams.get('code_challenge'), 'abc')
  assert.equal(u.searchParams.get('code_challenge_method'), 'S256')
})

test('로그인: 새 창에서 코드가 돌아오면 코드를 verifier 와 함께 바꿔 키를 돌려준다', async () => {
  let sent
  const { win, listeners } = fakeWin({ onOpen: (url, _p, send) => { setTimeout(() => send({ type: OPENROUTER_MESSAGE, code: 'code-12345678' }), 5); assert.match(url, /^https:\/\/openrouter\.ai\/auth\?/) } })
  const key = await loginWithOpenRouter({ win, fetchImpl: async (url, init) => { sent = { url, body: JSON.parse(init.body) }; return new Response(JSON.stringify({ key: 'sk-or-v1-test' }), { status: 200 }) } })
  assert.equal(key, 'sk-or-v1-test')
  assert.equal(sent.url, 'https://openrouter.ai/api/v1/auth/keys')
  assert.equal(sent.body.code, 'code-12345678')
  assert.equal(sent.body.code_challenge_method, 'S256')
  assert.match(sent.body.code_verifier, /^[A-Za-z0-9_-]{43,128}$/)
  assert.equal(listeners.size, 0) // 끝나면 이벤트 수신을 거둔다
})

test('로그인: 다른 출처나 다른 창이 보낸 메시지는 무시한다', async () => {
  const { win } = fakeWin({ onOpen: (_u, popup, send) => {
    setTimeout(() => send({ type: OPENROUTER_MESSAGE, code: 'evil-code-1234' }, 'https://evil.example'), 3)
    setTimeout(() => send({ type: OPENROUTER_MESSAGE, code: 'evil-code-5678' }, ORIGIN, {}), 6)
    setTimeout(() => send({ type: OPENROUTER_MESSAGE, code: 'good-code-1234' }), 12)
  } })
  let used
  await loginWithOpenRouter({ win, fetchImpl: async (_u, init) => { used = JSON.parse(init.body).code; return new Response(JSON.stringify({ key: 'k' }), { status: 200 }) } })
  assert.equal(used, 'good-code-1234')
})

test('로그인 실패: 팝업 차단, 창 닫힘, 키 교환 실패는 각각 알린다', async () => {
  await assert.rejects(loginWithOpenRouter({ win: fakeWin({ block: true }).win, fetchImpl: async () => null }), (e) => e.code === 'POPUP_BLOCKED')
  const closed = fakeWin({ onOpen: (_u, popup) => setTimeout(() => { popup.closed = true }, 5) })
  await assert.rejects(loginWithOpenRouter({ win: closed.win, fetchImpl: async () => null }), (e) => e.code === 'CLOSED')
  const bad = fakeWin({ onOpen: (_u, _p, send) => setTimeout(() => send({ type: OPENROUTER_MESSAGE, code: 'code-12345678' }), 3) })
  await assert.rejects(loginWithOpenRouter({ win: bad.win, fetchImpl: async () => new Response('{}', { status: 400 }) }), (e) => e.code === 'EXCHANGE')
  const empty = fakeWin({ onOpen: (_u, _p, send) => setTimeout(() => send({ type: OPENROUTER_MESSAGE, code: '' }), 3) })
  await assert.rejects(loginWithOpenRouter({ win: empty.win, fetchImpl: async () => null }), (e) => e.code === 'NO_CODE')
})
