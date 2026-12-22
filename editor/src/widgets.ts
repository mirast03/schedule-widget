// Which widget this device can have, and sending the schedule to it.
import { useCallback, useState } from 'react'
import { encodeCode } from './core/code'
import type { Schedule } from './core/types'
import { isSynced, markSynced } from './store'

/** Must match the script's name in Scriptable (ios-scriptable/src/main.ts). */
export const SCRIPT_NAME = 'Schedule Widget'

/** iPads also report "Macintosh", but have touch. */
const touch = () => navigator.maxTouchPoints > 0
export const isMac = () => /Macintosh|Mac OS X/.test(navigator.userAgent) && !touch()
export const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && touch())

export type Device = 'mac' | 'ios'
export const device = (): Device | undefined => (isMac() ? 'mac' : isIOS() ? 'ios' : undefined)

export function sendLink(to: Device, s: Schedule): string {
  const code = encodeURIComponent(encodeCode(s))
  // Handled by mac/Sources/App.swift (CFBundleURLSchemes: schedulewidget)
  // and by ios-scriptable/src/main.ts (args.queryParameters.code).
  return to === 'mac' ? `schedulewidget://import?code=${code}` : `scriptable:///run/${encodeURIComponent(SCRIPT_NAME)}?code=${code}`
}

/** Whether the widget has this schedule, and a function that sends it there. */
export function useSend(s: Schedule): [synced: boolean, send: (to: Device) => void] {
  const [, rerender] = useState(0)
  const send = useCallback(
    (to: Device) => {
      markSynced(s)
      rerender((n) => n + 1)
      location.href = sendLink(to, s)
    },
    [s],
  )
  return [isSynced(s), send]
}
