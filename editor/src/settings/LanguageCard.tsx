import { useI18n } from '../hooks'
import { LANGS, type Schedule } from '../core/types'
import { LANG_NAMES } from '../i18n'
import type { SetSchedule } from '../store'

export function LanguageCard({ schedule, setSchedule }: { schedule: Schedule; setSchedule: SetSchedule }) {
  const i = useI18n()
  const current = schedule.lang ?? 'en'
  return (
    <section className="card">
      <h2>{i.t('language')}</h2>
      <div className="segmented" role="radiogroup" aria-label={i.t('language')}>
        {LANGS.map((l) => (
          <button
            key={l}
            role="radio"
            aria-checked={l === current}
            className={l === current ? 'on' : ''}
            lang={l}
            onClick={() => setSchedule((s) => ({ ...s, lang: l, updatedAt: new Date().toISOString() }))}
          >
            {LANG_NAMES[l]}
          </button>
        ))}
      </div>
    </section>
  )
}
