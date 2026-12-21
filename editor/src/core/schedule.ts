// Reading the schedule: which classes happen on a day, which one is now and which is next.
import type { Lesson, Schedule, Subject } from './types'
import { addDays, dateKey, daysBetween, isoWeekday, momentOf, parseDateKey, toMinutes } from './time'

/** One class on one concrete date. */
export interface Occurrence {
  lesson: Lesson
  subject: Subject
  date: string
  startMin: number
  endMin: number
}

const UNKNOWN_SUBJECT: Subject = { id: '', name: '?', color: '#8E8E93' }

export function subjectOf(s: Schedule, id: string): Subject {
  return s.subjects.find((x) => x.id === id) ?? UNKNOWN_SUBJECT
}

export function occurs(lesson: Lesson, date: string): boolean {
  return lesson.repeat === 'weekly' ? lesson.weekday === isoWeekday(parseDateKey(date)) : lesson.date === date
}

/** All classes on `date`, sorted by start time. */
export function lessonsOn(s: Schedule, date: string): Occurrence[] {
  return s.lessons
    .filter((l) => occurs(l, date))
    .map((l) => {
      const startMin = toMinutes(l.start)
      return { lesson: l, subject: subjectOf(s, l.subjectId), date, startMin, endMin: startMin + l.duration }
    })
    .sort((a, b) => a.startMin - b.startMin || a.endMin - b.endMin)
}

export interface WidgetState {
  date: string
  today: Occurrence[]
  /** The class going on right now. */
  current?: Occurrence
  /** The next class to start (today or on a later day). */
  next?: Occurrence
  /** 0 = today, 1 = tomorrow, ... */
  nextDaysAhead: number
}

/** Everything a widget shows at the moment `now`. Start is inclusive, end is exclusive. */
export function widgetState(s: Schedule, now: Date): WidgetState {
  const date = dateKey(now)
  const t = now.getTime()
  const today = lessonsOn(s, date)
  const current = today.find((o) => momentOf(date, o.startMin).getTime() <= t && t < momentOf(date, o.endMin).getTime())
  let next = today.find((o) => momentOf(date, o.startMin).getTime() > t)
  let nextDaysAhead = 0

  if (!next) {
    // Weekly classes repeat within 7 days; otherwise look as far as the last one-off class.
    const hasWeekly = s.lessons.some((l) => l.repeat === 'weekly')
    const lastOnce = s.lessons.reduce((max, l) => (l.repeat === 'once' && l.date > max ? l.date : max), date)
    const limit = Math.max(hasWeekly ? 7 : 0, daysBetween(date, lastOnce))
    for (let i = 1; i <= limit && !next; i++) {
      next = lessonsOn(s, dateKey(addDays(parseDateKey(date), i)))[0]
      nextDaysAhead = i
    }
  }
  return { date, today, current, next, nextDaysAhead: next ? nextDaysAhead : 0 }
}

/** Seconds from `now` until minute `minutes` of the occurrence's day. */
export function secondsUntil(o: Occurrence, minutes: number, now: Date): number {
  return Math.round((momentOf(o.date, minutes).getTime() - now.getTime()) / 1000)
}

/** For each lesson id, the ids of the classes on the same day that overlap it in time. */
export function findOverlaps(day: Occurrence[]): Map<string, string[]> {
  const result = new Map<string, string[]>()
  for (const a of day) {
    for (const b of day) {
      if (a !== b && a.startMin < b.endMin && b.startMin < a.endMin) {
        result.set(a.lesson.id, [...(result.get(a.lesson.id) ?? []), b.lesson.id])
      }
    }
  }
  return result
}

export const DEFAULT_DURATION = 50
export const DEFAULT_BREAK = 10
export const DEFAULT_FIRST_START = 9 * 60

/** Suggested start of a new class: 10 minutes after the last one ends. */
export function suggestStart(day: Occurrence[]): number {
  if (day.length === 0) return DEFAULT_FIRST_START
  const lastEnd = Math.max(...day.map((o) => o.endMin))
  return Math.min(lastEnd + DEFAULT_BREAK, 23 * 60 + 59)
}
