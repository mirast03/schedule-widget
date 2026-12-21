import { useI18n } from '../hooks'
import type { Schedule } from '../core/types'
import type { SetSchedule } from '../store'

interface Props {
  schedule: Schedule
  setSchedule: SetSchedule
  now: Date
  onBack: () => void
}

export function Settings({ onBack }: Props) {
  const i = useI18n()
  return (
    <div className="settings">
      <header className="s-top">
        <button className="btn ghost" onClick={onBack}>
          ‹ {i.t('back')}
        </button>
        <h1>{i.t('title')}</h1>
      </header>
    </div>
  )
}
