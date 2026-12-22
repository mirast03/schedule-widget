// Keeps the schedule in this browser's localStorage.
import { useCallback, useEffect, useState } from 'react'
import { parseSchedule, receive, type Arrival } from './core/code'
import type { Schedule } from './core/types'
import { emptySchedule } from './core/types'
import example from '../../schema/example.json'

const KEY = 'schedule-widget'
/** The `updatedAt` of the schedule the widget on this device last got from or gave to the editor. */
const SYNCED_KEY = 'schedule-widget.synced'
const PREVIOUS_KEY = 'schedule-widget.previous'

const params = new URLSearchParams(location.search)

// ?demo shows the invented example schedule and saves nothing.
export const DEMO = params.has('demo')

/** ?day=YYYY-MM-DD: the widgets' arrows open the editor on that day. */
export const START_DAY = /^\d{4}-\d{2}-\d{2}$/.test(params.get('day') ?? '') ? params.get('day')! : undefined

export const exampleSchedule = (): Schedule => ({ ...parseSchedule(example), updatedAt: new Date().toISOString() })

export function loadSchedule(): Schedule {
  if (DEMO) return exampleSchedule()
  const raw = localStorage.getItem(KEY)
  if (!raw) return emptySchedule()
  try {
    return parseSchedule(JSON.parse(raw))
  } catch {
    // Never silently lose data: keep the unreadable copy aside.
    localStorage.setItem(`${KEY}.unreadable-${Date.now()}`, raw)
    return emptySchedule()
  }
}

function saveSchedule(s: Schedule) {
  if (DEMO) return
  localStorage.setItem(KEY, JSON.stringify(s))
}

export const markSynced = (s: Schedule) => !DEMO && localStorage.setItem(SYNCED_KEY, s.updatedAt)
/** False only when the widget is known to have an older schedule than this editor. */
export function isSynced(s: Schedule): boolean {
  const synced = DEMO ? null : localStorage.getItem(SYNCED_KEY)
  return synced === null || synced === s.updatedAt
}

/**
 * The widgets open the editor with their schedule in the link (?code=SW1...), because the
 * browser keeps its own copy, which may be empty or old. Read once at start, then removed from the address.
 */
function arrive(): { schedule: Schedule; arrival?: Arrival } {
  const local = loadSchedule()
  const code = params.get('code')
  if (params.has('code') || params.has('day')) {
    const rest = new URLSearchParams(location.search)
    rest.delete('code')
    rest.delete('day')
    const q = rest.toString()
    history.replaceState(history.state, '', location.pathname + (q ? `?${q}` : '') + location.hash)
  }
  if (!code || DEMO) return { schedule: local }
  const { schedule, arrival } = receive(local, code)
  if (arrival === 'loaded') {
    if (local.lessons.length || local.subjects.length) localStorage.setItem(PREVIOUS_KEY, JSON.stringify(local))
    saveSchedule(schedule)
  }
  if (arrival === 'loaded' || arrival === 'same') markSynced(schedule)
  return { schedule, arrival }
}

const start = arrive()
/** What happened to a schedule that came with the link, to tell the user. */
export const ARRIVAL = start.arrival

export type SetSchedule = (next: Schedule | ((s: Schedule) => Schedule)) => void

export function useSchedule(): [Schedule, SetSchedule] {
  const [schedule, setState] = useState(start.schedule)

  const set: SetSchedule = useCallback((next) => {
    setState((prev) => {
      const value = typeof next === 'function' ? next(prev) : next
      if (value !== prev) saveSchedule(value)
      return value
    })
  }, [])

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === KEY && setState(loadSchedule())
    window.addEventListener('storage', onStorage)
    // Ask the browser not to clear our storage when space is low.
    navigator.storage?.persist?.().catch(() => {})
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  return [schedule, set]
}
