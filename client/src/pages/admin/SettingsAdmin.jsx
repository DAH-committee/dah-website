// SettingsAdmin.jsx — 사이트 설정 (13_CMS_SPEC 1절 site_settings, owner·admin)
// 히어로 버튼 텍스트·링크 2쌍(settings.hero.ctas — HeroSection 계약) +
// 접수 버튼 강제 노출 on/off(header_visible)·위치(button_mode: header|floating).

import { useEffect, useState } from 'react'
import { useApi, api } from '../../hooks/useApi'
import { useTitle } from '../../hooks/useTitle'
import { ErrorText, Field, Input, PageHead, PrimaryButton } from '../../components/admin/FormControls'

const PANEL =
  'flex flex-col gap-16 rounded-glass border border-glass-line bg-glass-bg p-24 backdrop-blur-glass-mobile'

const EMPTY_CTA = { label: '', labelEn: '', href: '' }

function SettingsAdmin() {
  useTitle('사이트 설정')
  const { data, loading, error, refetch } = useApi('/settings/public')

  const [ctas, setCtas] = useState([{ ...EMPTY_CTA }, { ...EMPTY_CTA }])
  const [hydrated, setHydrated] = useState(false)
  const [busy, setBusy] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (hydrated || !data) return
    const remote = data.settings?.hero?.ctas
    if (Array.isArray(remote) && remote.length > 0) {
      setCtas([
        { ...EMPTY_CTA, ...(remote[0] || {}), href: remote[0]?.href || remote[0]?.to || '' },
        { ...EMPTY_CTA, ...(remote[1] || {}), href: remote[1]?.href || remote[1]?.to || '' },
      ])
    }
    setHydrated(true)
  }, [hydrated, data])

  const setCta = (i, key, v) => {
    setSaved(false)
    setCtas((prev) => prev.map((cta, idx) => (idx === i ? { ...cta, [key]: v } : cta)))
  }

  const save = async (e) => {
    e.preventDefault()
    setBusy(true)
    setSaveError(null)
    try {
      // hero의 다른 키(eyebrow 등)는 보존하고 ctas만 교체
      const heroBase = data?.settings?.hero || {}
      const nextCtas = ctas
        .filter((cta) => cta.label.trim() !== '' && cta.href.trim() !== '')
        .map((cta) => ({
          label: cta.label.trim(),
          // S2-1: 영문 라벨(EN 모드 히어로 버튼) — 비우면 HeroSection이 i18n 기본 영문으로 폴백
          labelEn: (cta.labelEn || '').trim() || undefined,
          href: cta.href.trim(),
          external: /^https?:\/\//.test(cta.href.trim()),
        }))
      await api.put('/admin/settings', { settings: { hero: { ...heroBase, ctas: nextCtas } } })
      setSaved(true)
      refetch()
    } catch (err) {
      setSaveError(err.hint ? `${err.message} (${err.hint})` : err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-32">
      <PageHead title="사이트 설정" desc="홈 첫 화면 버튼의 문구와 연결 주소를 정합니다. 학생이 가장 먼저 누르는 곳이라 지금 필요한 안내로 바꿔 둡니다." />

      {error && <ErrorText>{error.message}</ErrorText>}
      {loading && <p className="font-mono text-caption-m text-text-meta">불러오는 중</p>}

      <form onSubmit={save} className="flex flex-col gap-32">
        {/* 히어로 버튼 2쌍 (13_CMS 1절) */}
        <div className={PANEL}>
          <h3 className="text-h3-m font-bold text-text-pri md:text-h3-d">히어로 버튼</h3>
          <p className="text-small-m text-text-sec">
            비워 두면 기본 버튼(전공 소개와 전시회)이 보입니다. 내부 경로(/about)와 외부
            URL(https://) 모두 가능합니다.
          </p>
          {ctas.map((cta, i) => (
            <div key={i} className="grid grid-cols-1 gap-16 md:grid-cols-3">
              <Field label={`버튼 ${i + 1} 텍스트`}>
                <Input value={cta.label} onChange={(e) => setCta(i, 'label', e.target.value)} />
              </Field>
              <Field label={`버튼 ${i + 1} 영문 텍스트`} hint="비우면 기본 영문 사용">
                <Input value={cta.labelEn || ''} onChange={(e) => setCta(i, 'labelEn', e.target.value)} />
              </Field>
              <Field label={`버튼 ${i + 1} 링크`}>
                <Input value={cta.href} onChange={(e) => setCta(i, 'href', e.target.value)} />
              </Field>
            </div>
          ))}
        </div>
        <ErrorText>{saveError}</ErrorText>
        {saved && <p className="font-mono text-caption-m text-text-meta">저장 완료</p>}
        <div>
          <PrimaryButton type="submit" disabled={busy || !hydrated}>
            {busy ? '저장 중' : '저장'}
          </PrimaryButton>
        </div>
      </form>
    </section>
  )
}

export default SettingsAdmin
