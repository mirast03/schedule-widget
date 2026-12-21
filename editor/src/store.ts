// Keeps the schedule in this browser's localStorage.
import { useCallback, useEffect, useState } from 'react'
import { parseSchedule } from './core/code'
import type { Schedule } from './core/types'
import { emptySchedule } from './core/types'
import example from '../../schema/example.json'

const KEY = 'schedule-widget'

// ?demo shows the invented example schedule and saves nothing.
export const DEMO = new URLSearchParams(location.search).has('demo')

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

export type SetSchedule = (next: Schedule | ((s: Schedule) => Schedule)) => void

export function useSchedule(): [Schedule, SetSchedule] {
  const [schedule, setState] = useState(loadSchedule)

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
