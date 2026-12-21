import { useEffect, useMemo } from 'react'
import { I18nContext, useNow, useRoute } from './hooks'
import { makeI18n } from './i18n'
import { Settings } from './settings/Settings'
import { useSchedule } from './store'
import { DialogProvider } from './ui/dialogs'
import { Widget } from './widget/Widget'

export default function App() {
  const [schedule, setSchedule] = useSchedule()
  const [route, go] = useRoute()
  const now = useNow()
  const lang = schedule.lang ?? 'en'
  const i18n = useMemo(() => makeI18n(lang), [lang])

  useEffect(() => {
    document.documentElement.lang = lang
    document.title = i18n.t('title')
  }, [lang, i18n])

  return (
    <I18nContext.Provider value={i18n}>
      <DialogProvider>
      {route === 'settings' ? (
        <Settings schedule={schedule} setSchedule={setSchedule} now={now} onBack={() => go('home')} />
      ) : (
        <main className="home">
          <Widget schedule={schedule} now={now} onSettings={() => go('settings')} />
        </main>
      )}
      </DialogProvider>
    </I18nContext.Provider>
  )
}
