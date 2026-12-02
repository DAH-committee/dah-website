import { useEffect, useState } from 'react'
import { api, useApi } from '../../hooks/useApi'
import { ABOUT_COPY } from '../About'
import { history as defaultHistory } from '../../data/history'
import { ErrorText, Field, GhostButton, Input, PageHead, PrimaryButton, TextArea } from '../../components/admin/FormControls'

const clone = (value) => JSON.parse(JSON.stringify(value))
const PANEL = 'flex flex-col gap-16 rounded-glass border border-glass-line bg-glass-bg p-24 backdrop-blur-glass-mobile'

function visionText(items) {
  return (items || []).map((item) => `${item.title || ''} | ${item.desc || ''}`).join('\n')
}

function parseVision(value) {
  return String(value || '').split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
    const [title, ...rest] = line.split('|')
    return { title: title.trim(), desc: rest.join('|').trim() }
  })
}

// 연혁은 항목마다 입력 줄 하나(날짜, 국문, 영문)로 편집한다. key는 줄을 지우고 더해도 입력이 섞이지 않게 하는 번호다.
let historyKey = 0
const newHistoryRow = (item = {}) => ({ key: ++historyKey, date: item.date || '', text: item.text || '', textEn: item.textEn || '' })

function toHistoryRows(items) {
  return (items || []).map((item) => newHistoryRow(item))
}

function toHistoryItems(rows) {
  return rows
    .map((row) => ({ date: row.date.trim(), text: row.text.trim(), textEn: row.textEn.trim() }))
    .filter((item) => item.date && item.text)
}

function AboutAdmin() {
  const result = useApi('/settings/public')
  const [content, setContent] = useState(() => clone(ABOUT_COPY))
  const [history, setHistory] = useState([])
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (ready || !result.data) return
    const remote = result.data.settings?.aboutContent
    setContent({
      ko: { ...clone(ABOUT_COPY.ko), ...(remote?.ko || {}), vision: Array.isArray(remote?.ko?.vision) ? remote.ko.vision : clone(ABOUT_COPY.ko.vision) },
      en: { ...clone(ABOUT_COPY.en), ...(remote?.en || {}), vision: Array.isArray(remote?.en?.vision) ? remote.en.vision : clone(ABOUT_COPY.en.vision) },
    })
    setHistory(toHistoryRows(result.data.settings?.aboutHistory || defaultHistory))
    setReady(true)
  }, [ready, result.data])

  const setField = (lang, key, value) => {
    setSaved(false)
    setContent((prev) => ({ ...prev, [lang]: { ...prev[lang], [key]: value } }))
  }
  const updateHistory = (key, field, value) => {
    setSaved(false)
    setHistory((prev) => prev.map((row) => (row.key === key ? { ...row, [field]: value } : row)))
  }
  const removeHistory = (key) => {
    setSaved(false)
    setHistory((prev) => prev.filter((row) => row.key !== key))
  }
  const addHistory = () => {
    setSaved(false)
    setHistory((prev) => [...prev, newHistoryRow()])
  }
  const save = async (event) => {
    event.preventDefault()
    setBusy(true); setError(null)
    try {
      await api.put('/admin/settings', {
        settings: {
          aboutContent: content,
          aboutHistory: toHistoryItems(history),
        },
      })
      setSaved(true)
      result.refetch()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <section className="flex flex-col gap-32">
      <PageHead title="전공 소개·연혁" desc="공개 About 페이지의 모든 본문과 연혁을 여기서 직접 수정합니다." />
      {result.error && <ErrorText>{result.error.message}</ErrorText>}
      {!ready ? <p className="font-mono text-caption-m text-text-meta">불러오는 중</p> : <form onSubmit={save} className="flex flex-col gap-24">
        {['ko', 'en'].map((lang) => <div key={lang} className={PANEL}>
          <h3 className="text-h3-m font-bold text-text-pri md:text-h3-d">{lang === 'ko' ? '국문 본문' : '영문 본문'}</h3>
          <Field label="What is DAH"><TextArea rows={5} value={content[lang].what} onChange={(e) => setField(lang, 'what', e.target.value)} /></Field>
          <Field label="Why DAH — 첫 문장"><TextArea rows={3} value={content[lang].whyStatement} onChange={(e) => setField(lang, 'whyStatement', e.target.value)} /></Field>
          <Field label="Why DAH — 본문"><TextArea rows={5} value={content[lang].whyLead} onChange={(e) => setField(lang, 'whyLead', e.target.value)} /></Field>
          <Field label="Mission"><TextArea rows={3} value={content[lang].missionKr} onChange={(e) => setField(lang, 'missionKr', e.target.value)} /></Field>
          <Field label="Vision 3개" hint="한 줄에 ‘제목 | 설명’ 형식으로 입력합니다."><TextArea rows={7} value={visionText(content[lang].vision)} onChange={(e) => setField(lang, 'vision', parseVision(e.target.value))} /></Field>
        </div>)}
        <div className={PANEL}>
          <h3 className="text-h3-m font-bold text-text-pri md:text-h3-d">연혁</h3>
          <p className="text-small-m text-text-meta">항목마다 날짜, 국문 내용, 영문 내용을 한 줄씩 입력합니다. 날짜와 국문 내용이 비어 있는 줄은 저장되지 않습니다. 최신 항목은 화면에서 자동으로 위에 표시됩니다.</p>
          <ul className="flex flex-col gap-12">
            {history.map((row, index) => (
              <li key={row.key} className="grid min-w-0 gap-8 rounded-md bg-bg-elev p-16 md:grid-cols-[160px_minmax(0,1fr)_auto] md:items-end md:gap-x-12 md:gap-y-12">
                <Field label={`날짜 ${index + 1}`}><Input value={row.date} placeholder="2026.09.01." onChange={(e) => updateHistory(row.key, 'date', e.target.value)} /></Field>
                <Field label="국문 내용"><Input value={row.text} onChange={(e) => updateHistory(row.key, 'text', e.target.value)} /></Field>
                <GhostButton onClick={() => removeHistory(row.key)} aria-label={`연혁 ${index + 1}번 삭제`} className="md:col-start-3 md:row-start-1">삭제</GhostButton>
                <div className="md:col-span-3"><Field label="영문 내용"><Input value={row.textEn} onChange={(e) => updateHistory(row.key, 'textEn', e.target.value)} /></Field></div>
              </li>
            ))}
          </ul>
          <div><GhostButton onClick={addHistory}>연혁 추가</GhostButton></div>
        </div>
        <ErrorText>{error}</ErrorText>{saved && <p className="font-mono text-caption-m text-text-meta">저장 완료</p>}
        <div><PrimaryButton type="submit" disabled={busy}>{busy ? '저장 중' : '저장'}</PrimaryButton></div>
      </form>}
    </section>
  )
}

export default AboutAdmin
