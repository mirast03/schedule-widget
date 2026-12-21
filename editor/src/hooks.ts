import { createContext, useContext, useEffect, useState } from 'react'
import { makeI18n, type I18n } from './i18n'

export const I18nContext = createContext<I18n>(makeI18n('en'))
export const useI18n = () => useContext(I18nContext)

// For checking the widget at another moment: ?now=2027-01-11T09:20
const fakeNow = new URLSearchParams(location.search).get('now')
const clockOffset = fakeNow && !Number.isNaN(Date.parse(fakeNow)) ? Date.parse(fakeNow) - Date.now() : 0
const currentTime = () => new Date(Date.now() + clockOffset)

/** The current time, updated every second (on the second). */
export function useNow(): Date {
  const [now, setNow] = useState(currentTime)
  useEffect(() => {
    let timer = 0
    const tick = () => {
      setNow(currentTime())
      timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    }
    timer = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 5)
    return () => clearTimeout(timer)
  }, [])
  return now
}

export type Route = 'home' | 'settings'

function readRoute(): Route {
  return location.hash.startsWith('#/settings') ? 'settings' : 'home'
}

let openedFromHome = false

/** Tiny hash router, so the phone's back gesture works. */
export function useRoute(): [Route, (r: Route) => void] {
  const [route, setRoute] = useState(readRoute)
  useEffect(() => {
    const onHash = () => setRoute(readRoute())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const go = (r: Route) => {
    if (r === 'settings') {
      openedFromHome = true
      location.hash = '#/settings'
    } else if (openedFromHome) {
      openedFromHome = false
      history.back()
    } else {
      history.replaceState(null, '', location.pathname + location.search)
      setRoute('home')
    }
  }
  return [route, go]
}
