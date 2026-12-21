// Small helpers for local dates ("YYYY-MM-DD") and times ("HH:MM").
import type { Weekday } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

/** "09:05" -> 545 */
export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** 545 -> "09:05" (the stored form). */
export function toHHMM(minutes: number): string {
  const m = Math.max(0, Math.min(minutes, 23 * 60 + 59))
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`
}

/** 545 -> "9:05" (the displayed form). Minutes past midnight wrap around. */
export function formatTime(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440
  return `${Math.floor(m / 60)}:${pad(m % 60)}`
}

/** Local date of `d` as "YYYY-MM-DD". */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** "YYYY-MM-DD" -> local midnight of that day. */
export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days)
}

export function isoWeekday(d: Date): Weekday {
  return (((d.getDay() + 6) % 7) + 1) as Weekday
}

/** Local moment `minutes` after midnight of the day `key`. */
export function momentOf(key: string, minutes: number): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d, 0, minutes)
}

/** Whole days from `a` to `b`, by calendar date. */
export function daysBetween(a: string, b: string): number {
  return Math.round((Date.UTC(...ymd(b)) - Date.UTC(...ymd(a))) / 86_400_000)
}

function ymd(key: string): [number, number, number] {
  const [y, m, d] = key.split('-').map(Number)
  return [y, m - 1, d]
}
