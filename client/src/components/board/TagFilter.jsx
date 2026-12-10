import { useLang } from '../../i18n/LangContext'

// 공지사항과 자료실이 같이 쓰는 태그 필터 줄.
// defs: [{ value, label }] — value '전체'는 필터 해제 값으로 쓴다.
function TagFilter({ defs, value, onChange }) {
  const { t } = useLang()
  return (
    <div role="group" aria-label={t('aria.tagFilter')} className="flex flex-wrap gap-8">
      {defs.map((def) => {
        const isActive = def.value === value
        return (
          <button
            key={def.value}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(def.value)}
            className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-sm border px-12 py-4 font-mono text-caption-m transition-colors duration-fast ease-out ${
              isActive
                ? 'border-border-strong bg-glass-strong text-text-pri'
                : 'border-border-subtle text-text-sec hover:border-border-strong hover:text-text-pri'
            }`}
          >
            {def.label}
          </button>
        )
      })}
    </div>
  )
}

export default TagFilter
