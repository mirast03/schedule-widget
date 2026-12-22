import { useEffect, useMemo, useState } from 'react'
import { addDays, dateKey, parseDateKey } from './core/time'
import { I18nContext, useI18n, useNow, useRoute } from './hooks'
import { makeI18n } from './i18n'
import { Settings } from './settings/Settings'
import { ARRIVAL, START_DAY, useSchedule } from './store'
import { DialogProvider } from './ui/dialogs'
import { useDialogs } from './ui/dialogContext'
import { Widget } from './widget/Widget'

export default function App() {
  const [schedule, setSchedule] = useSchedule()
  const [route, go] = useRoute()
  const now = useNow()
  const lang = schedule.lang ?? 'en'
  const i18n = useMemo(() => makeI18n(lang), [lang])
  // The day shown on the home screen; undefined = today, live.
  const [day, setDay] = useState(START_DAY)
  const today = dateKey(now)
  const shownDay = day === today ? undefined : day

  const shift = (delta: number) =>
    setDay((d) => {
      const next = dateKey(addDays(parseDateKey(d ?? today), delta))
      return next === today ? undefined : next
    })

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = i18n.t('title')
  }, [lang, i18n])

  // ← and → on a keyboard flip the days too.
  useEffect(() => {
    if (route !== 'home') return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowLeft') shift(-1)
      else if (e.key === 'ArrowRight') shift(1)
      else if (e.key === 'Escape') setDay(undefined)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <I18nContext.Provider value={i18n}>
      <DialogProvider>
        <ArrivalNotice />
        {route === 'settings' ? (
          <Settings schedule={schedule} setSchedule={setSchedule} now={now} onBack={() => go('home')} />
        ) : (
          <main className="home">
            <Widget
              schedule={schedule}
              now={now}
              day={shownDay}
              onShift={shift}
              onToday={() => setDay(undefined)}
              onSettings={() => go('settings')}
            />
          </main>
        )}
      </DialogProvider>
    </I18nContext.Provider>
  )
}

let arrivalShown = false

/** Says what happened to a schedule a widget sent with the link. */
function ArrivalNotice() {
  const { toast } = useDialogs()
  const i = useI18n()
  useEffect(() => {
    if (arrivalShown) return
    arrivalShown = true
    if (ARRIVAL === 'loaded') toast(i.t('fromWidget'))
    else if (ARRIVAL === 'keptNewer') toast(i.t('keptNewer'))
  }, [toast, i])
  return null
}
