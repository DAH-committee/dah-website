// /forms/:slug 공개 폼 페이지 (39_FORM_BUILDER P2)
//
// 폼 내용은 전부 DB에 있다. 이 파일은 GET /forms/:slug가 준 fields를 FormRenderer로 그리고
// 제출·수정 요청만 보낸다. 새 폼이 생겨도 이 파일은 고치지 않는다.
//
// 기간 판정의 최종 권한은 서버다. window(can_submit, can_edit)는 서버 시계로 계산돼 오므로
// 그대로 쓴다. 브라우저 시계는 "접수 시작 전"과 "접수 마감" 문구를 고르는 데만 쓴다
// (두 상태 모두 can_submit false라 응답만으로는 구분되지 않는다).
//
// 신원은 로그인한 구글 계정이다(41_AUTH_CONTRACT). 제출·조회·수정 API가 전부 공개 로그인을
// 요구하므로 비로그인 방문자에게는 폼 대신 로그인 게이트를 보여준다. 수정용 비밀번호는 없다.
//
// 수정 진입은 라우트가 아니라 ?mode=edit 쿼리다. 구글 로그인은 전체 페이지 이동이라 컴포넌트
// state가 초기화되는데, 쿼리는 복귀 경로(next)에 그대로 실려 돌아온다.
import { useEffect, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import Button from '../../components/common/Button'
import GoogleLoginButton from '../../components/auth/GoogleLoginButton'
import FormRenderer from '../../components/forms/FormRenderer'
import {
  AccountStrip,
  AccountText,
  HeaderCard,
  LoginCard,
  NoticeCard,
  PrimarySubmit,
  RespondentPage,
  ScheduleInline,
  SubmitRow,
  TextButton,
} from '../../components/forms/respondent'
import NotFound from '../NotFound'
import { api, useApi } from '../../hooks/useApi'
import { useTitle } from '../../hooks/useTitle'
import { usePublicAuth } from '../../hooks/usePublicAuth'
import { formatKst, submitErrorMessage } from '../submit/exhibitFormShared'
import { errorText, visibleIds } from '../../components/forms/formLogic'

const statusCls = 'px-4 text-small-m text-text-meta'

// 서버가 코드 문자열로 주는 거절 사유 → 사용자 문구
const SERVER_ERROR = {
  'submission period closed': '접수 기간이 아닙니다.',
  'edit period closed': '수정 기간이 지났습니다.',
  'response limit reached': '접수 인원이 모두 찼습니다.',
  'not your response': '본인이 제출한 내역만 수정할 수 있습니다.',
  'already submitted': '이미 제출한 계정입니다. 계정당 한 번만 제출할 수 있습니다.',
  'form not found': '폼을 찾을 수 없습니다.',
}

/** 검증 실패 응답을 FormRenderer errors 맵({ [field.id]: 문구 })으로 바꾼다 */
function toFieldErrors(err) {
  const list = Array.isArray(err?.body?.errors) ? err.body.errors : []
  return Object.fromEntries(list.map((item) => [item.field, errorText(item)]))
}

// 투표 폼(settings.vote_wording)은 접수·제출 대신 투표라는 말을 쓴다
const VOTE_ERROR = {
  'submission period closed': '투표 기간이 아닙니다.',
  'already submitted': '이미 투표한 계정입니다. 계정당 한 번만 투표할 수 있습니다.',
}

function errorMessage(err, vote = false) {
  if (err?.message === 'account not allowed') return err.hint || '허용된 학교 계정으로 로그인해 주세요.'
  if (vote && VOTE_ERROR[err?.message]) return VOTE_ERROR[err.message]
  return SERVER_ERROR[err?.message] ?? submitErrorMessage(err)
}

/** 허용 도메인이 있는 폼에서 로그인한 계정이 허용 목록에 없는지 판별한다 */
function blockedAccount(settings, email) {
  const domains = Array.isArray(settings?.allowed_email_domains) ? settings.allowed_email_domains : []
  if (!domains.length || !email) return null
  const domain = String(email).toLowerCase().split('@').pop()
  return domains.includes(domain) ? null : domains
}

/** 목록 라벨로 쓸 첫 응답값. 보통 이름 필드가 걸린다 */
function firstValue(fields, data) {
  for (const field of fields) {
    const value = data?.[field.id]
    if (Array.isArray(value)) {
      if (value.length) return value.join(', ')
    } else if (value) {
      return String(value)
    }
  }
  return ''
}

// 제출 버튼의 기본 상태는 필수값 충족 여부로 결정한다. 형식·기간·정원 등 최종 검증은
// 계속 서버가 담당하므로, 여기서는 빈 제출만 선제적으로 막는다.
function hasRequiredValues(fields, value) {
  const reach = visibleIds(fields, value) // 분기로 건너뛴 쪽의 필수 질문은 세지 않는다
  return fields.filter((field) => field.type !== 'section' && field.required && reach.has(field.id)).every((field) => {
    const current = value?.[field.id]
    if (Array.isArray(current)) return current.length > 0
    if (current && typeof current === 'object') return Object.values(current).some((v) => (Array.isArray(v) ? v.length : v))
    return String(current ?? '').trim().length > 0
  })
}

/** 퀴즈 결과 카드: 점수와 문항별 해설 */
function QuizResult({ quiz }) {
  if (!quiz) return null
  return (
    <div className="mt-12 flex flex-col gap-8 text-body-m text-text-pri">
      <p className="text-body-l-m font-bold">점수 {quiz.score} / {quiz.max}</p>
      <ul className="flex flex-col gap-8">
        {quiz.items.map((it) => (
          <li key={it.id} className="rounded-sm bg-bg-elev p-12 text-small-m">
            <span className="font-semibold">{it.label || '질문'}</span>
            <span className={it.correct ? ' text-purple-primary' : ' text-state-error'}> {it.correct ? '정답' : '오답'} ({it.earned}/{it.max}점)</span>
            {it.feedback && <span className="mt-4 block text-text-sec">{it.feedback}</span>}
            {!it.correct && it.answer && <span className="mt-4 block text-text-sec">정답: {it.answer.join(', ')}</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * 작성·수정 공용 폼. 클라이언트 검증은 두지 않는다. 검증 권한은 서버 하나이고
 * 400 응답의 errors를 그대로 FormRenderer errors로 되돌려 질문 카드 아래에 띄운다.
 * @param {Array} fields    폼 정의
 * @param {Object} initial  초기값 { [field.id]: 값 }
 * @param {Function} onSubmit 값 객체를 받아 API를 호출하는 비동기 함수
 */
function ResponseForm({
  title,
  fields,
  initial,
  submitLabel,
  busyLabel,
  vote = false,
  locked = false,
  notice,
  onSubmit,
  uploadContext,
  children,
}) {
  const [value, setValue] = useState(() => initial ?? {})
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [page, setPage] = useState({ isLast: true })
  const requiredComplete = hasRequiredValues(fields, value)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setBusy(true)
    setErrors({})
    setMessage(null)
    try {
      await onSubmit(value)
    } catch (err) {
      const fieldErrors = toFieldErrors(err)
      setErrors(fieldErrors)
      setMessage(
        Object.keys(fieldErrors).length
          ? '입력하지 않았거나 형식이 맞지 않은 항목이 있습니다'
          : errorMessage(err, vote)
      )
      setBusy(false)
      return
    }
    setBusy(false)
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-w-0 flex-col gap-12">
      {(title || children) && (
        <div className="flex flex-wrap items-center justify-between gap-12 px-4">
          {title && <p className="text-small-m font-semibold text-text-pri">{title}</p>}
          {children}
        </div>
      )}

      {notice}

      <FormRenderer
        fields={fields}
        value={value}
        errors={errors}
        onChange={(id, next) => setValue((prev) => ({ ...prev, [id]: next }))}
        onUploadingChange={setUploading}
        uploadContext={uploadContext}
        onPageChange={setPage}
      />

      {message && (
        <p role="alert" className="px-4 text-small-m text-state-error">
          {message}
        </p>
      )}
      {page.isLast && (
        <SubmitRow>
          <PrimarySubmit busy={busy || uploading || locked} disabled={!requiredComplete}>
            {busy ? busyLabel : submitLabel}
          </PrimarySubmit>
        </SubmitRow>
      )}
    </form>
  )
}


/**
 * 제출 내역 확인과 수정. 로그인한 계정의 응답만 서버가 돌려주고, 수정 기간과 소유 검증도
 * 서버가 한다. 여기서는 can_edit로 저장 버튼을 잠그기만 한다.
 */
function EditPanel({ slug, fields, canEdit, editEnd, uploadContext }) {
  const { data, loading, error } = useApi(`/forms/${slug}/mine`)
  const [selectedId, setSelectedId] = useState(null)
  const [saved, setSaved] = useState(false)

  const responses = Array.isArray(data?.responses) ? data.responses : []
  // 1건이면 목록 단계를 건너뛴다. 선택은 파생값이라 effect가 필요 없다.
  const selected =
    responses.find((item) => item.id === selectedId) ??
    (responses.length === 1 ? responses[0] : null)

  if (loading) {
    return (
      <p className={statusCls} aria-live="polite">
        제출 내역 불러오는 중
      </p>
    )
  }
  if (error) {
    return (
      <p role="alert" className="px-4 text-small-m text-state-error">
        {errorMessage(error)}
      </p>
    )
  }
  if (saved) {
    return (
      <NoticeCard
        title="수정 완료"
        actions={
          <>
            <Button variant="secondary" href={`/forms/${slug}`}>
              폼으로 돌아가기
            </Button>
            <Button variant="secondary" href="/">
              홈으로 이동
            </Button>
          </>
        }
      >
        제출 내용이 수정되었습니다.
        {editEnd ? ` 수정은 ${editEnd}까지 가능합니다.` : ''}
      </NoticeCard>
    )
  }
  if (!responses.length) {
    return (
      <NoticeCard
        title="제출 내역 없음"
        actions={
          <Button variant="secondary" href={`/forms/${slug}`}>
            폼 작성하기
          </Button>
        }
      >
        이 계정으로 제출한 내역이 없습니다.
      </NoticeCard>
    )
  }
  if (!selected) {
    return (
      <div className="flex min-w-0 flex-col gap-12">
        <p className="px-4 text-small-m font-semibold text-text-pri">제출 목록</p>
        <ul className="flex flex-col gap-12">
          {responses.map((item) => (
            <li key={item.id} className="min-w-0">
              <button
                type="button"
                onClick={() => setSelectedId(item.id)}
                className="flex w-full cursor-pointer items-center justify-between gap-16 rounded-md shadow-glass bg-bg-panel p-20 text-left transition-colors duration-fast ease-out "
              >
                <span className="flex min-w-0 flex-col gap-4">
                  <span className="truncate text-body-m font-medium text-text-pri">
                    {firstValue(fields, item.data) || '제출 내역'}
                  </span>
                  <span className="text-small-m text-text-meta">{formatKst(item.submitted_at) ?? ''}</span>
                </span>
                <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-text-meta" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    )
  }

  return (
    <ResponseForm
      key={selected.id}
      title="제출 내용 수정"
      fields={fields}
      initial={selected.data}
      submitLabel="수정 저장"
      busyLabel="저장 중"
      locked={!canEdit}
      notice={
        !canEdit && (
          <p role="alert" className="px-4 text-small-m leading-relaxed text-state-error">
            수정 기간이 지나 저장할 수 없습니다. 내용 확인만 가능합니다
            {editEnd ? ` (수정 마감: ${editEnd})` : ''}.
          </p>
        )
      }
      onSubmit={async (value) => {
        await api.put(`/forms/${slug}/responses/${selected.id}`, { data: value })
        setSaved(true)
      }}
      uploadContext={uploadContext}
    >
      {responses.length > 1 && <TextButton onClick={() => setSelectedId(null)}>목록으로</TextButton>}
    </ResponseForm>
  )
}

function FormPage() {
  const { slug } = useParams()
  const [searchParams] = useSearchParams()
  const { data, loading } = useApi(`/forms/${slug}`)
  // 공개 제출자 신원. 스태프 로그인(useAuth)과 다른 신원 클래스다(41_AUTH_CONTRACT)
  const { user, loading: authLoading, logout } = usePublicAuth()
  const [done, setDone] = useState(null)
  useEffect(() => {
    if (done) window.scrollTo?.({ top: 0 })
  }, [done])

  const form = data?.form ?? null
  const win = data?.window ?? null
  // 로그인 없이 받는 폼은 내 제출을 찾을 방법이 없으므로 '제출 내역 확인과 수정'을 보이지 않는다
  const canEdit = Boolean(win?.can_edit) && form?.settings?.require_google_auth !== false
  // 설정에서 '구글 로그인 후 제출'을 끈 폼은 로그인하지 않은 사람에게도 문항을 바로 보여 준다
  const loginRequired =
    form?.settings?.require_google_auth !== false || (form?.settings?.allowed_email_domains?.length ?? 0) > 0
  // 투표 폼은 접수·제출 대신 투표라는 말을 쓴다
  const vote = form?.settings?.vote_wording === true
  useTitle(form?.title_ko)

  if (loading) {
    return (
      <RespondentPage>
        <p className={statusCls} aria-live="polite">
          폼 불러오는 중
        </p>
      </RespondentPage>
    )
  }
  // 비공개·없는 slug는 서버가 404를 준다(P7 에러 상태 재사용)
  if (!form || !win) return <NotFound />

  const editMode = searchParams.get('mode') === 'edit'
  const editEnd = formatKst(win.edit_end)
  const startAt = formatKst(win.accept_start)
  // 접수 전과 접수 후 둘 다 can_submit false다. 어느 쪽인지는 문구 선택에만 쓴다.
  const beforeStart =
    !win.can_submit && win.accept_start && Date.now() < new Date(win.accept_start).getTime()
  // 수정 마감이 접수 시작 이전이면 수정을 받지 않는 폼이라 일정에 보이지 않는다
  const showEditEnd =
    Boolean(win.edit_end) && (!win.accept_start || new Date(win.edit_end) > new Date(win.accept_start))
  const schedule = [
    { label: vote ? '투표 시작' : '접수 시작', value: formatKst(win.accept_start) },
    { label: vote ? '투표 마감' : '접수 마감', value: formatKst(win.accept_end) },
    ...(showEditEnd ? [{ label: '수정 마감', value: formatKst(win.edit_end) }] : []),
  ]
  const uploadContext = { formSlug: slug, courseFieldId: form.settings?.drive_course_field_id }

  return (
    <RespondentPage>
      {/* 안내문은 저장된 줄바꿈을 그대로 살린다. 마크다운 변환 금지 */}
      {/* 제출을 마치면 안내 카드는 걷어 내고 완료 카드만 남긴다(구글 폼과 같은 흐름) */}
      {!done && (
        <HeaderCard title={form.title_ko}>
          {form.description_ko && (
            // 줄마다 따로 균형 있게 끊는다. 한 덩어리로 두면 6줄을 넘어 균형 맞춤이 꺼진다
            <div className="break-keep text-body-m leading-relaxed text-text-sec">
              {form.description_ko.split('\n').map((line, i) => (
                <p key={i} className="text-balance">
                  <AccountText text={line || '\u00A0'} />
                </p>
              ))}
            </div>
          )}
          <ScheduleInline rows={schedule} />
        </HeaderCard>
      )}

      {editMode ? (
        authLoading ? (
          <p className={statusCls} aria-live="polite">
            로그인 상태 확인 중
          </p>
        ) : user ? (
          <div key="account" className="page-fade flex min-w-0 flex-col gap-12">
            <AccountStrip user={user} onLogout={logout} />
            <EditPanel
              slug={slug}
              fields={form.fields ?? []}
              canEdit={canEdit}
              editEnd={editEnd}
              // 53_DRIVE_STORAGE: 저장 위치는 질문마다 field.storage에 담겨 온다.
              // 이 컨텍스트는 "어느 폼인가"와 "과목 질문이 무엇인가"만 알려준다.
              uploadContext={uploadContext}
            />
          </div>
        ) : (
          <div key="guest" className="page-fade min-w-0">
            <LoginCard
            >
              <Button variant="ghost" href={`/forms/${slug}`}>
                폼으로 돌아가기
              </Button>
            </LoginCard>
          </div>
        )
      ) : done ? (
        <NoticeCard
          title={vote ? '투표 완료' : '제출 완료'}
          actions={
            <>
              {canEdit && (
                <Button variant="secondary" href={`/forms/${slug}?mode=edit`}>
                  제출 내역 확인과 수정
                </Button>
              )}
              <Button variant="secondary" href="/">
                홈으로 이동
              </Button>
            </>
          }
        >
          {done?.confirmation_ko || (vote ? '투표가 접수되었습니다.' : '제출이 접수되었습니다.')}
          {canEdit ? ` 내용 수정은 제출에 사용한 구글 계정으로 로그인해 가능합니다${editEnd ? ` (수정 마감: ${editEnd})` : ''}.` : ''}
          <QuizResult quiz={done?.quiz} />
        </NoticeCard>
      ) : !win.can_submit ? (
        <NoticeCard
          title={beforeStart ? (vote ? '투표 시작 전' : '접수 시작 전') : vote ? '투표 마감' : '접수 마감'}
          actions={
            canEdit &&
            !authLoading &&
            (user ? (
              <Button variant="secondary" href={`/forms/${slug}?mode=edit`}>
                제출 내역 확인과 수정
              </Button>
            ) : (
              <GoogleLoginButton variant="secondary" next={`/forms/${slug}?mode=edit`} label="로그인" />
            ))
          }
        >
          {beforeStart
            ? startAt
              ? `${vote ? '투표' : '접수'}는 ${startAt}에 시작합니다.`
              : `${vote ? '투표' : '접수'} 시작 일정이 아직 공지되지 않았습니다.`
            : vote
              ? '투표가 마감되었습니다.'
              : '접수가 마감되어 새로 제출할 수 없습니다.'}
          {!beforeStart && canEdit && editEnd ? ` 제출한 내용 수정은 ${editEnd}까지 가능합니다.` : ''}
        </NoticeCard>
      ) : loginRequired && authLoading ? (
        <p className={statusCls} aria-live="polite">
          로그인 상태 확인 중
        </p>
      ) : user && blockedAccount(form.settings, user.email) ? (
        <div key="blocked" className="page-fade flex min-w-0 flex-col gap-12">
          <AccountStrip user={user} onLogout={logout} />
          <NoticeCard title="학교 계정으로 로그인">
            {`${blockedAccount(form.settings, user.email).map((d) => `@${d}`).join(' 또는 ')} 계정만 ${vote ? '투표' : '제출'}할 수 있습니다. 현재 ${user.email} 계정으로 로그인되어 있습니다.`}
          </NoticeCard>
        </div>
      ) : user || !loginRequired ? (
        <div key="account" className="page-fade flex min-w-0 flex-col gap-12">
          {user && <AccountStrip user={user} onLogout={logout} />}
          <ResponseForm
            fields={form.fields ?? []}
            submitLabel={vote ? '투표' : '제출'}
            busyLabel={vote ? '투표 중' : '제출 중'}
            vote={vote}
            uploadContext={uploadContext}
            onSubmit={async (value) => {
              const res = await api.post(`/forms/${slug}/submit`, { data: value })
              setDone({ quiz: res?.quiz ?? null, confirmation_ko: res?.confirmation_ko || '' })
              window.scrollTo?.({ top: 0 })
            }}
          />
          {canEdit && (
            <div className="px-4">
              <TextButton onClick={() => (window.location.href = `/forms/${slug}?mode=edit`)}>제출 내역 확인과 수정</TextButton>
            </div>
          )}
        </div>
      ) : (
        <div key="guest" className="page-fade min-w-0">
          <LoginCard
          />
        </div>
      )}
    </RespondentPage>
  )
}

export default FormPage
