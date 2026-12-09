// CurriculumAdmin.jsx — 교과목 대시보드 (H3-1~H3-3, 37_SHEET_ROADMAP)
// 위: 학기 탭(개설 이력이 있는 학기가 서버 데이터로 자동 생성) / 가운데: 그 학기 개설 과목 /
// 아래: 전체 과목(각 행의 "개설 추가" 버튼으로 선택 학기에 개설).
// 끌어 놓기는 없다. 개설 정보는 semester_offerings에만 쌓이고 curriculum(과목 원본)은 건드리지 않는다.

import { useMemo, useState } from 'react'
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react'
import { api, useApi } from '../../hooks/useApi'
import { useTitle } from '../../hooks/useTitle'
import SegmentControl from '../../components/common/SegmentControl'
import { useToast } from '../../components/common/Toast'
import {
  EmptyNote,
  ErrorText,
  Field,
  GhostButton,
  Input,
  PageHead,
  PrimaryButton,
  Select,
} from '../../components/admin/FormControls'
import { confirmDialog } from '../../components/common/AppDialog'

// B1 서버 계약 track 값: common | design | ai | culture (content-config 검증)
const TRACKS = [
  { value: 'common', label: '공통기초 (로드맵 최상단 고정)' },
  { value: 'design', label: 'Design Track' },
  { value: 'ai', label: 'AI Track' },
  { value: 'culture', label: 'Enter-Culture Track' },
]

const TRACK_LABEL = { common: '공통기초', design: '디자인', ai: 'AI', culture: '엔터컬처' }

// DB 필드명 grade는 호환성을 위해 유지하고, 운영 화면에서는 학습 수준으로 표기한다.
const LEVELS = [1, 2, 3, 4].map((n) => ({ value: String(n), label: `수준 ${n}` }))
const TERMS = [
  { value: '1', label: '1학기' },
  { value: '2', label: '2학기' },
]

const ICON_BTN =
  'flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-sm text-text-sec transition duration-fast ease-out hover:bg-glass-strong hover:text-text-pri focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-focus md:h-24 md:w-24'

function emptyForm() {
  return { name_ko: '', name_en: '', grade: '1', semester: '1', credit: '', track: 'common', sort: 0 }
}

function fromItem(item) {
  return {
    name_ko: item.name_ko || '',
    name_en: item.name_en || '',
    grade: String(item.grade ?? 1),
    semester: String(item.semester ?? 1),
    credit: item.credit || '',
    track: item.track || 'common',
    sort: item.sort ?? 0,
  }
}

function toPayload(form) {
  return {
    ...form,
    grade: Number(form.grade),
    semester: Number(form.semester),
    sort: form.sort === '' ? 0 : Number(form.sort),
  }
}

// 로드맵과 동일 순서: 공통기초 최상단 → 수준 → 정렬
function sortFn(a, b) {
  const commonFirst = (a.track === 'common' ? 0 : 1) - (b.track === 'common' ? 0 : 1)
  return (
    commonFirst ||
    (a.grade ?? 0) - (b.grade ?? 0) ||
    (a.sort ?? 0) - (b.sort ?? 0) ||
    (a.id ?? 0) - (b.id ?? 0)
  )
}

const semKey = (s) => `${s.year}-${s.term}`
const semLabel = (s) => `${s.year}년 ${s.term}학기`

// 개설 이력이 하나도 없을 때만 쓰는 기본 학기 — 상반기(1~6월) 1학기, 하반기 2학기
function defaultSemester() {
  const now = new Date()
  return { year: now.getFullYear(), term: now.getMonth() + 1 >= 7 ? 2 : 1 }
}

function CurriculumAdmin() {
  useTitle('교과목 관리')
  const toast = useToast()

  const { data, loading, error, offline, refetch } = useApi('/admin/content/curriculum', {
    params: { page: 1, pageSize: 100 },
  })
  const courses = useMemo(() => [...(data?.items || [])].sort(sortFn), [data])

  const [editing, setEditing] = useState(null) // null | 'new' | id
  const [form, setForm] = useState(null)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const canSaveCourse = Boolean(form?.name_ko?.trim())

  const [picked, setPicked] = useState(null) // 사용자가 직접 고른 학기. 없으면 가장 최근 개설 학기
  const [addedSemesters, setAddedSemesters] = useState([]) // 아직 개설 과목이 없는 신규 학기
  const [newSemester, setNewSemester] = useState(null) // { year, term } 입력 중

  const { data: semData, refetch: refetchSemesters } = useApi('/offerings/semesters')

  // 서버에 개설 이력이 있는 학기 + 화면에서 추가한 학기. 최근 학기가 맨 앞이다.
  const semesters = useMemo(() => {
    const map = new Map()
    for (const s of [...(semData?.items || []), ...addedSemesters]) {
      const year = Number(s.year)
      const term = Number(s.term)
      if (!Number.isInteger(year) || (term !== 1 && term !== 2)) continue
      map.set(`${year}-${term}`, { year, term })
    }
    return [...map.values()].sort((a, b) => b.year - a.year || b.term - a.term)
  }, [semData, addedSemesters])

  const selected = picked || semesters[0] || defaultSemester()
  const setSelected = setPicked
  const {
    data: offData,
    loading: offLoading,
    refetch: refetchOfferings,
  } = useApi('/offerings', { params: { year: selected.year, term: selected.term } })

  const offerings = offData?.items || []
  const offeredIds = new Set(offerings.map((o) => o.curriculum_id))

  const openNew = () => {
    setSaveError(null)
    setForm(emptyForm())
    setEditing('new')
  }
  const openEdit = (item) => {
    setSaveError(null)
    setForm(fromItem(item))
    setEditing(item.id)
  }
  const close = () => {
    setEditing(null)
    setForm(null)
  }

  const save = async (e) => {
    e.preventDefault()
    if (!canSaveCourse || busy) return
    setBusy(true)
    setSaveError(null)
    try {
      const payload = toPayload(form)
      if (editing === 'new') await api.post('/admin/content/curriculum', payload)
      else await api.put(`/admin/content/curriculum/${editing}`, payload)
      close()
      refetch()
      refetchOfferings()
    } catch (err) {
      setSaveError(err.hint ? `${err.message} (${err.hint})` : err.message)
    } finally {
      setBusy(false)
    }
  }

  const removeCourse = async (item) => {
    if (!await confirmDialog({ message: `${item.name_ko} 과목을 삭제하시겠습니까? 되돌릴 수 없습니다.`, tone: 'danger', confirmLabel: '삭제' })) return
    try {
      await api.del(`/admin/content/curriculum/${item.id}`)
      if (editing === item.id) close()
      refetch()
      refetchOfferings()
      refetchSemesters()
    } catch (err) {
      toast(err.message)
    }
  }

  // 선택 학기에 개설 추가. 같은 학기 중복은 서버 유니크 제약 + 여기서 선차단.
  const addOffering = async (course) => {
    if (!course) return
    if (offeredIds.has(course.id)) {
      toast(`${semLabel(selected)}에 이미 있는 과목입니다`)
      return
    }
    try {
      await api.post('/admin/offerings', {
        year: selected.year,
        term: selected.term,
        curriculum_id: course.id,
      })
      refetchOfferings()
      refetchSemesters()
      toast(`${course.name_ko} ${semLabel(selected)} 개설`)
    } catch (err) {
      toast(err.status === 409 ? `${semLabel(selected)}에 이미 있는 과목입니다` : err.message)
    }
  }

  const removeOffering = async (offering) => {
    try {
      await api.del(`/admin/offerings/${offering.id}`)
      refetchOfferings()
      refetchSemesters()
      toast(`${offering.name_ko} 개설 해제`)
    } catch (err) {
      toast(err.message)
    }
  }

  const commitNewSemester = () => {
    const year = Number(newSemester?.year)
    const term = Number(newSemester?.term)
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      toast('연도는 2000~2100 사이 숫자로 입력하세요')
      return
    }
    const next = { year, term: term === 2 ? 2 : 1 }
    setAddedSemesters((list) =>
      list.some((s) => s.year === next.year && s.term === next.term) ? list : [...list, next]
    )
    setSelected(next)
    setNewSemester(null)
    toast(`${semLabel(next)} 선택됨`)
  }

  const formPanel = form && (
    <form
      onSubmit={save}
      className="flex w-full flex-col gap-16 rounded-glass bg-glass-bg p-24 backdrop-blur-glass-mobile"
    >
      <div className="flex items-center justify-between gap-16">
        <h3 className="text-h3-m font-bold text-text-pri md:text-h3-d">
          {editing === 'new' ? '과목 추가' : '과목 수정'}
        </h3>
        <button type="button" onClick={close} aria-label="닫기" className={ICON_BTN}>
          <X size={16} />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-16 md:grid-cols-2">
        <Field label="과목명 (국문)">
          <Input
            value={form.name_ko}
            onChange={(e) => setForm((p) => ({ ...p, name_ko: e.target.value }))}
            required
          />
        </Field>
        <Field label="과목명 (영문)">
          <Input
            value={form.name_en}
            onChange={(e) => setForm((p) => ({ ...p, name_en: e.target.value }))}
          />
        </Field>
        <Field label="수준">
          <Select
            value={form.grade}
            options={LEVELS}
            onChange={(e) => setForm((p) => ({ ...p, grade: e.target.value }))}
          />
        </Field>
        <Field label="학기">
          <Select
            value={form.semester}
            options={TERMS}
            onChange={(e) => setForm((p) => ({ ...p, semester: e.target.value }))}
          />
        </Field>
        <Field label="학점-강의-실습">
          <Input
            value={form.credit}
            placeholder="예: 3-2-2"
            onChange={(e) => setForm((p) => ({ ...p, credit: e.target.value }))}
          />
        </Field>
        <Field label="정렬 순서">
          <Input
            type="number"
            value={form.sort}
            onChange={(e) =>
              setForm((p) => ({ ...p, sort: e.target.value === '' ? '' : Number(e.target.value) }))
            }
          />
        </Field>
        <div className="md:col-span-2">
          <Field label="트랙">
            <Select
              value={form.track}
              options={TRACKS}
              onChange={(e) => setForm((p) => ({ ...p, track: e.target.value }))}
            />
          </Field>
        </div>
      </div>
      <ErrorText>{saveError}</ErrorText>
      <div className="flex items-center gap-8">
        <PrimaryButton type="submit" disabled={busy || !canSaveCourse}>
          {busy ? '저장 중' : '저장'}
        </PrimaryButton>
        <GhostButton onClick={close}>취소</GhostButton>
      </div>
    </form>
  )

  return (
    <section className="flex flex-col gap-24">
      <PageHead
        title="교과목"
        desc="학기별 개설 과목 편성"
        offline={offline}
        actions={
          <GhostButton onClick={openNew}>
            <Plus size={16} aria-hidden="true" />
            과목 추가
          </GhostButton>
        }
      />

      {error && <ErrorText>{error.message}</ErrorText>}
      {editing === 'new' && formPanel}

      {/* 학기 탭: 개설 이력이 있는 학기가 서버 데이터로 만들어진다. 학기를 더 열려면 오른쪽 버튼 */}
      <div className="flex min-w-0 items-center gap-12">
        <div className="min-w-0 flex-1 overflow-x-auto">
          <SegmentControl
            mode="segment"
            options={[
              ...semesters.map((s) => ({ value: semKey(s), label: semLabel(s) })),
              ...(semesters.some((s) => semKey(s) === semKey(selected))
                ? []
                : [{ value: semKey(selected), label: semLabel(selected) }]),
            ]}
            value={semKey(selected)}
            onChange={(v) => {
              const [year, term] = v.split('-')
              setSelected({ year: Number(year), term: Number(term) })
            }}
            aria-label="대상 학기"
          />
        </div>
        <GhostButton
          onClick={() => setNewSemester((prev) => (prev ? null : { year: selected.year, term: '1' }))}
        >
          <Plus size={16} aria-hidden="true" />
          학기 추가
        </GhostButton>
      </div>

      {newSemester && (
        <div className="flex flex-wrap items-end gap-12 rounded-md bg-glass-bg p-16">
          <div className="w-36">
            <Field label="연도">
              <Input
                type="number"
                value={newSemester.year}
                onChange={(e) => setNewSemester((p) => ({ ...p, year: e.target.value }))}
              />
            </Field>
          </div>
          <SegmentControl
            mode="segment"
            options={TERMS}
            value={String(newSemester.term)}
            onChange={(v) => setNewSemester((p) => ({ ...p, term: v }))}
            aria-label="추가할 학기"
          />
          <PrimaryButton onClick={commitNewSemester}>확인</PrimaryButton>
        </div>
      )}

      {/* 선택 학기 개설 과목 */}
      <div className="flex min-w-0 flex-col gap-12 rounded-glass border border-glass-line bg-glass-bg p-24">
        <h3 className="font-mono text-label-m uppercase tracking-label text-text-meta">
          {semLabel(selected)} 개설 과목 ({offerings.length})
        </h3>
        {offLoading && <p className="font-mono text-caption-m text-text-meta">불러오는 중</p>}
        {!offLoading && !offerings.length && (
          <p className="py-16 font-mono text-caption-m text-text-meta">
            이 학기에 개설된 과목이 없습니다. 아래 전체 과목에서 ‘개설 추가’를 누르세요
          </p>
        )}
        {offerings.length > 0 && (
          <ul className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
            {offerings.map((o) => (
              <li key={o.id} className="flex min-w-0 items-center gap-8 rounded-sm bg-bg-elev px-12 py-8">
                <span className="min-w-0 truncate text-body-m text-text-pri md:text-body-d">{o.name_ko}</span>
                <span className="ml-auto shrink-0 font-mono text-caption-m text-text-meta">
                  수준 {o.grade} / {TRACK_LABEL[o.track] || o.track}
                </span>
                <button
                  type="button"
                  onClick={() => removeOffering(o)}
                  aria-label={`${o.name_ko} 개설 해제`}
                  className={ICON_BTN}
                >
                  <X size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* 전체 과목 */}
      <div className="flex min-w-0 flex-col gap-12">
        <h3 className="font-mono text-label-m uppercase tracking-label text-text-meta">
          전체 과목 {courses.length > 0 && `(${courses.length})`}
        </h3>
        {loading && <p className="font-mono text-caption-m text-text-meta">불러오는 중</p>}
        {!loading && !courses.length && <EmptyNote />}
        {courses.length > 0 && (
          <ul className="grid grid-cols-1 gap-x-24 lg:grid-cols-2">
            {courses.map((item) => {
              if (editing === item.id && form) {
                return (
                  <li key={item.id} className="border-b border-border-subtle py-12 lg:col-span-2">
                    {formPanel}
                  </li>
                )
              }
              const placed = offeredIds.has(item.id)
              return (
                <li key={item.id} className="flex min-w-0 items-center gap-4 border-b border-border-subtle py-8">
                  <span className="min-w-0 truncate text-body-m text-text-pri md:text-body-d">{item.name_ko}</span>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    aria-label={`${item.name_ko} 수정`}
                    className={ICON_BTN}
                  >
                    <Pencil size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCourse(item)}
                    aria-label={`${item.name_ko} 삭제`}
                    className={ICON_BTN}
                  >
                    <Trash2 size={14} />
                  </button>
                  <span className="ml-auto shrink-0 pl-8 font-mono text-caption-m text-text-meta">
                    수준 {item.grade} / {TRACK_LABEL[item.track] || item.track}
                    {item.credit ? ` / ${item.credit}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={() => addOffering(item)}
                    disabled={placed}
                    aria-label={`${item.name_ko}을(를) ${semLabel(selected)}에 개설 추가`}
                    className="inline-flex h-11 min-w-72 shrink-0 cursor-pointer items-center justify-center gap-4 rounded-sm px-8 text-small-m font-semibold text-text-sec transition duration-fast ease-out hover:bg-glass-strong hover:text-text-pri disabled:cursor-default disabled:text-state-success disabled:hover:bg-transparent md:h-32"
                  >
                    {placed ? (
                      <>
                        <Check size={14} aria-hidden="true" />
                        개설
                      </>
                    ) : (
                      <>
                        <Plus size={14} aria-hidden="true" />
                        추가
                      </>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

export default CurriculumAdmin
