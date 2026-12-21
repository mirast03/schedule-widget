// Sending the schedule to the widgets on this device.
import { useI18n } from '../hooks'
import { encodeCode } from '../core/code'
import type { Schedule } from '../core/types'

const MAC_HELP = 'https://github.com/mirast03/schedule-widget#mac-widget'

/** A Mac with a mouse or trackpad (iPads also report "Macintosh", but have touch). */
const isMac = () => /Macintosh|Mac OS X/.test(navigator.userAgent) && navigator.maxTouchPoints === 0

export function WidgetsCard({ schedule }: { schedule: Schedule }) {
  const i = useI18n()
  if (!isMac()) return null
  const empty = schedule.lessons.length === 0

  const sendToMac = () => {
    // Handled by mac/Sources/App.swift (CFBundleURLSchemes: schedulewidget).
    location.href = `schedulewidget://import?code=${encodeURIComponent(encodeCode(schedule))}`
  }

  return (
    <section className="card">
      <h2>{i.t('widgets')}</h2>
      <p className="muted card-hint">{i.t('sendToMacHint')}</p>
      <button className="btn primary wide" onClick={sendToMac} disabled={empty}>
        {i.t('sendToMac')}
      </button>
      <a className="help-link" href={MAC_HELP} target="_blank" rel="noreferrer">
        {i.t('howToInstall')} ↗
      </a>
    </section>
  )
}
