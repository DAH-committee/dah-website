// respondent.jsx: 응답자가 보는 접수 화면의 부품. 구글 폼의 응답 화면 구조를 따른다.
//   밝은 바탕 위에 가운데 한 줄(640px) 흰 카드가 쌓이고, 질문 하나가 카드 하나다.
//   제목 카드만 위쪽에 굵은 보라 선이 있고 나머지는 거의 무채색이다.
//   입력은 밑줄 한 줄, 선택은 동그라미(라디오)와 네모(체크)다.
// 색은 .reading-scope(index.css)가 다크 토큰을 읽기 표면 값으로 다시 연결해 주므로 토큰 클래스를 그대로 쓴다.
import { useEffect, useState } from 'react'
import { AlertCircle, Check, Copy } from 'lucide-react'
import GoogleLoginButton from '../auth/GoogleLoginButton'

const CARD = 'rounded-md bg-bg-panel shadow-glass'

/** 화면 전체 바탕. 이 안쪽이 모두 밝은 읽기 표면이다 */
export function RespondentPage({ children }) {
  return (
    <div className="reading-scope min-h-[70dvh] w-full bg-bg-base text-text-sec">
      <div className="mx-auto flex w-full max-w-form flex-col gap-12 px-16 py-24 md:py-40">{children}</div>
    </div>
  )
}

/** 일반 카드 */
export function Card({ as: Tag = 'section', className = '', children }) {
  return <Tag className={`${CARD} p-20 md:p-24 ${className}`.trim()}>{children}</Tag>
}

/** 맨 위 제목 카드. 위쪽 굵은 선만 보라색이다 */
export function HeaderCard({ title, children }) {
  return (
    <header className={`${CARD} overflow-hidden border-t-8 border-t-purple-primary`}>
      <div className="flex min-w-0 flex-col gap-12 p-20 md:p-24">
        <h1 className="min-w-0 break-keep text-h2-m font-bold leading-snug text-text-pri md:text-h2-d">{title}</h1>
        {children}
      </div>
    </header>
  )
}

// 계좌번호처럼 10자리 이상 이어진 숫자는 "은행 번호 예금주" 부분만 프라이머리 색으로 강조하고, 바로 뒤에 숫자만 복사하는 작은 아이콘을 붙인다
const ACCOUNT = /([^\s(]+\s)?(\d{10,16})(\s[^\s,.)]+)?/

function CopyNumber({ value }) {
  const [done, setDone] = useState(false)
  useEffect(() => {
    if (!done) return undefined
    const t = setTimeout(() => setDone(false), 1600)
    return () => clearTimeout(t)
  }, [done])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = value
      ta.setAttribute('readonly', '')
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setDone(true)
  }
  return (
    <button
      type="button"
      onClick={copy}
      aria-label={done ? '복사됨' : `${value} 복사`}
      title={done ? '복사됨' : '숫자 복사'}
      className="ml-4 inline-flex h-20 w-20 items-center justify-center rounded-sm align-[-4px] text-purple-primary transition-colors duration-fast ease-out hover:bg-purple-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-purple-primary"
    >
      {done ? <Check size={14} aria-hidden="true" /> : <Copy size={14} aria-hidden="true" />}
    </button>
  )
}

/** 글 안에 계좌번호가 있으면 그 부분만 강조하고 숫자 복사 아이콘을 붙인다. 폼 안내문과 문항 설명이 함께 쓴다 */
// [보이는 글](주소) 모양을 누를 수 있는 링크로 바꾼다. 한글이나 PDF 양식은 바로 내려받게 한다
const LINK = /\[([^\]]+)\]\(((?:https?:\/\/|\/)[^)\s]+)\)/g
function withLinks(text) {
  if (typeof text !== 'string' || !text.includes('](')) return text
  const out = []
  let last = 0
  for (const m of text.matchAll(LINK)) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const isFile = /\.(hwp|hwpx|pdf|docx|zip)$/i.test(m[2])
    out.push(
      <a
        key={m.index}
        href={m[2]}
        {...(isFile ? { download: m[1].toLowerCase().endsWith(m[2].slice(m[2].lastIndexOf('.')).toLowerCase()) ? m[1] : `${m[1]}${m[2].slice(m[2].lastIndexOf('.'))}` } : { target: '_blank', rel: 'noopener noreferrer' })}
        className="font-bold text-purple-primary hover:opacity-80"
      >
        {m[1]}
      </a>
    )
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function AccountText({ text, className = '' }) {
  const m = typeof text === 'string' ? text.match(ACCOUNT) : null
  if (!m) return <span className={className}>{withLinks(text)}</span>
  const before = text.slice(0, m.index)
  const after = text.slice(m.index + m[0].length)
  return (
    <span className={className}>
      {before}
      <span className="font-semibold text-purple-primary">{m[0]}</span>
      <CopyNumber value={m[2]} />
      {after}
    </span>
  )
}

export function HintText({ hint }) {
  if (typeof hint !== 'string') return <span className="whitespace-pre-line text-small-m text-text-sec">{hint}</span>
  return <AccountText text={hint} className="whitespace-pre-line break-keep text-small-m text-text-sec" />
}

export function QuestionCard({ label, required = false, hint, error, children, as: Tag = 'div', ...rest }) {
  return (
    <Tag className={`${CARD} flex min-w-0 flex-col gap-12 p-20 md:p-24 ${error ? 'ring-2 ring-state-error' : ''}`} {...rest}>
      {(label || hint) && (
        <div className="flex min-w-0 flex-col gap-4">
          {label && (
            <span className="text-body-m font-medium text-text-pri md:text-body-l-d">
              {label}
              {required && (
                <span className="ml-4 text-state-error" aria-label="필수">
                  *
                </span>
              )}
            </span>
          )}
          {hint && <HintText hint={hint} />}
        </div>
      )}
      {children}
      {error && (
        <span role="alert" className="flex items-start gap-8 text-small-m text-state-error">
          <AlertCircle size={16} aria-hidden="true" className="mt-2 shrink-0" />
          <span className="whitespace-pre-line">{error}</span>
        </span>
      )}
    </Tag>
  )
}

/** 질문 카드 안의 작은 이름표 + 입력 한 쌍(인적사항처럼 한 카드에 여러 칸이 있을 때) */
export function MiniField({ label, required = false, children }) {
  return (
    <label className="flex min-w-0 flex-col gap-4">
      <span className="text-small-m text-text-meta">
        {label}
        {required && <span className="ml-4 text-state-error">*</span>}
      </span>
      {children}
    </label>
  )
}

// 밑줄 입력. 눌렀을 때 밑줄이 굵어지고 보라색이 된다.
export const underlineCls =
  'w-full min-w-0 rounded-none border-0 border-b border-border-strong bg-transparent px-0 py-8 text-body-m text-text-pri outline-none transition-colors duration-fast ease-out placeholder:text-text-meta/60 focus:border-b-2 focus:border-purple-primary disabled:cursor-not-allowed disabled:text-text-meta aria-[invalid=true]:border-state-error'

export function ShortInput(props) {
  return <input type="text" {...props} className={`${underlineCls} ${props.className || ''}`.trim()} />
}

// 긴 답: 한 줄에서 시작해 글이 늘면 칸도 따라 늘어난다. 모서리 크기 조절 손잡이는 두지 않는다
export function LongInput({ rows = 1, onInput, ...props }) {
  const grow = (e) => {
    const el = e.currentTarget
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
    onInput?.(e)
  }
  return <textarea rows={rows} {...props} onInput={grow} className={`${underlineCls} resize-none overflow-hidden [field-sizing:content] ${props.className || ''}`.trim()} />
}

/** 라디오: 동그라미 + 글자 한 줄. 카드나 상자 없이 목록으로 둔다 */
export function RadioList({ name, options, value, onChange, disabled = false, invalid = false, ...rest }) {
  return (
    <div role="radiogroup" aria-invalid={invalid || undefined} className="flex flex-col" {...rest}>
      {options.map((opt) => {
        const checked = value === opt.value
        const off = disabled || opt.disabled
        return (
          <label key={opt.value} className={`flex min-h-11 min-w-0 items-start gap-12 py-8 ${off ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
            <input type="radio" name={name} value={opt.value} checked={checked} disabled={off} onChange={() => onChange?.(opt.value)} className="peer sr-only" />
            <span
              aria-hidden="true"
              className={/* allow-pill 라디오 동그라미 */ `mt-4 flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-2 transition-colors duration-fast ease-out peer-focus-visible:ring-2 peer-focus-visible:ring-border-focus peer-focus-visible:ring-offset-2 ${
                checked ? 'border-purple-primary' : 'border-border-strong'
              }`}
            >
              {checked && <span className={/* allow-pill 라디오 동그라미 */ "h-8 w-8 rounded-full bg-purple-primary"} />}
            </span>
            <span className="min-w-0 text-body-m text-text-pri">
              {opt.label}
              {opt.desc && <span className="block text-small-m text-text-meta">{opt.desc}</span>}
            </span>
          </label>
        )
      })}
    </div>
  )
}

/** 체크박스: 네모 + 글자 한 줄 */
export function CheckList({ name, options, value = [], onChange, invalid = false, ...rest }) {
  const selected = Array.isArray(value) ? value : []
  const toggle = (opt) => onChange(selected.includes(opt) ? selected.filter((v) => v !== opt) : [...selected, opt])
  return (
    <div role="group" aria-invalid={invalid || undefined} className="flex flex-col" {...rest}>
      {options.map((opt) => {
        const checked = selected.includes(opt)
        return (
          <label key={opt} className="flex min-h-11 min-w-0 cursor-pointer items-start gap-12 py-8">
            <input type="checkbox" name={name} value={opt} checked={checked} onChange={() => toggle(opt)} className="peer sr-only" />
            <span
              aria-hidden="true"
              className={`mt-4 flex h-20 w-20 shrink-0 items-center justify-center rounded-sm border-2 transition-colors duration-fast ease-out peer-focus-visible:ring-2 peer-focus-visible:ring-border-focus peer-focus-visible:ring-offset-2 ${
                checked ? 'border-purple-primary bg-purple-primary text-text-invert' : 'border-border-strong'
              }`}
            >
              {checked && <Check size={14} />}
            </span>
            <span className="min-w-0 text-body-m text-text-pri">{opt}</span>
          </label>
        )
      })}
    </div>
  )
}

/** 제출 줄. 왼쪽에 제출, 오른쪽에 보조 동작 */
export function SubmitRow({ children, aside }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-16 pt-4">
      <div className="flex flex-wrap items-center gap-12">{children}</div>
      {aside}
    </div>
  )
}

/**
 * 로그인한 계정 한 줄. 구글 폼의 "계정 전환" 자리.
 * 로그아웃은 헤더의 로그인 버튼과 같은 모양(글자만, 아이콘 없음, 같은 크기와 색)으로 오른쪽 끝에 둔다.
 * 계정 이름은 "현재"를 붙여 윗줄에, 이메일은 아랫줄에 둔다.
 */
export function AccountStrip({ user, onLogout }) {
  return (
    <div className="flex min-w-0 flex-col gap-16">
      <div className="flex min-w-0 flex-col gap-4 px-4 text-small-m">
        <span className="text-text-meta">현재 로그인한 계정</span>
        <span className="min-w-0 truncate text-text-sec">
          {user.name ? `${user.name} (${user.email})` : user.email}
        </span>
      </div>
      {/* 비로그인 상태의 "로그인" 버튼(LoginCard)과 같은 자리(왼쪽)와 같은 크기로 둔다 */}
      <div className="flex flex-wrap items-center gap-16">
        <button
          type="button"
          onClick={onLogout}
          className="inline-flex h-11 cursor-pointer items-center justify-center gap-8 whitespace-nowrap rounded-sm bg-button-primary px-24 text-body-m font-semibold text-button-primaryText shadow-btn transition duration-fast ease-out hover:bg-button-primaryHover hover:shadow-btn-hover active:bg-button-primaryPressed active:shadow-btn md:h-48 md:text-body-d"
        >
          로그아웃
        </button>
      </div>
    </div>
  )
}

/** 안내용 카드: 접수 마감, 제출 완료 같은 상태 화면 */
export function NoticeCard({ title, children, actions }) {
  return (
    <Card className="flex flex-col gap-16">
      <h2 className="text-body-l-m font-bold text-text-pri md:text-body-l-d">{title}</h2>
      <div className="text-body-m leading-relaxed text-text-sec">{children}</div>
      {actions && <div className="flex flex-wrap items-center gap-12">{actions}</div>}
    </Card>
  )
}

/** 구글 로그인 카드 */
// 로그인 전에는 설명 카드 없이 로그인 버튼만 둔다
export function LoginCard({ next, children }) {
  return (
    <div className="flex flex-wrap items-center gap-16">
      <GoogleLoginButton next={next} />
      {children}
    </div>
  )
}

/** 작은 글씨 링크 버튼 (이전으로, 목록으로) */
export function TextButton({ children, ...rest }) {
  return (
    <button type="button" {...rest} className="cursor-pointer text-small-m font-semibold text-text-sec transition-colors duration-fast ease-out hover:text-purple-primary">
      {children}
    </button>
  )
}

/** 기간 한 줄 요약. 큰 패널 대신 제목 카드 안에 작게 둔다 */
export function ScheduleInline({ rows }) {
  const list = rows.filter((r) => r.value)
  if (!list.length) return null
  return (
    <dl className="flex flex-col gap-4 border-t border-border-subtle pt-12 text-small-m">
      {list.map(({ label, value }) => (
        <div key={label} className="flex flex-wrap items-baseline gap-12">
          <dt className="w-64 shrink-0 text-text-meta">{label}</dt>
          <dd className="min-w-0 font-semibold text-text-pri">{value}</dd>
        </div>
      ))}
    </dl>
  )
}


/** 제출 버튼. 눌러도 되는 때와 아닐 때가 한눈에 구분되게 한다 */
export function PrimarySubmit({ busy = false, disabled = false, children, ...rest }) {
  return (
    <button
      type="submit"
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      className="inline-flex h-11 cursor-pointer items-center justify-center rounded-sm bg-button-primary px-24 text-body-m font-semibold text-button-primaryText transition-colors duration-fast ease-out hover:bg-button-primaryHover active:bg-button-primaryPressed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus disabled:cursor-not-allowed disabled:bg-bg-elev disabled:text-text-meta"
      {...rest}
    >
      {children}
    </button>
  )
}

/** 읽기만 되는 값 한 줄 (접수 수정 화면의 참가 유형, 과목, 이메일) */
export function ReadOnlyRow({ label, value }) {
  return (
    <div className="flex flex-wrap items-baseline gap-12 text-small-m">
      <dt className="w-64 shrink-0 text-text-meta">{label}</dt>
      <dd className="min-w-0 break-words font-semibold text-text-pri">{value || '-'}</dd>
    </div>
  )
}
