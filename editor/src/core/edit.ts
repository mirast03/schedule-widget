// Pure functions that return an edited copy of the schedule.
import type { Lesson, Schedule, Subject } from './types'
import { nextColor } from './colors'
import { lessonsOn } from './schedule'
import { isoWeekday, parseDateKey } from './time'

export function newId(): string {
  // crypto.randomUUID needs a secure context, which a phone opening http://<laptop-ip> is not.
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

function touch(s: Schedule, patch: Partial<Schedule>): Schedule {
  return { ...s, ...patch, updatedAt: new Date().toISOString() }
}

export function findSubjectByName(s: Schedule, name: string): Subject | undefined {
  const key = name.trim().toLocaleLowerCase()
  return s.subjects.find((x) => x.name.trim().toLocaleLowerCase() === key)
}

/** Returns the subject with this name, creating it if needed, and applies `color` when given. */
export function ensureSubject(s: Schedule, name: string, color?: string): [Schedule, Subject] {
  const existing = findSubjectByName(s, name)
  if (existing) {
    if (!color || color === existing.color) return [s, existing]
    const updated = { ...existing, color }
    return [touch(s, { subjects: s.subjects.map((x) => (x.id === existing.id ? updated : x)) }), updated]
  }
  const subject: Subject = { id: newId(), name: name.trim(), color: color ?? nextColor(s.subjects.map((x) => x.color)) }
  return [touch(s, { subjects: [...s.subjects, subject] }), subject]
}

export function updateSubject(s: Schedule, id: string, patch: Partial<Omit<Subject, 'id'>>): Schedule {
  return touch(s, { subjects: s.subjects.map((x) => (x.id === id ? { ...x, ...patch } : x)) })
}

/** Deletes a subject together with all of its classes. */
export function deleteSubject(s: Schedule, id: string): Schedule {
  return touch(s, { subjects: s.subjects.filter((x) => x.id !== id), lessons: s.lessons.filter((l) => l.subjectId !== id) })
}

/**
 * Adds or replaces a class. When the class moves to another subject (for example a fixed typo in its name)
 * and the old subject has no classes left, the old subject goes too.
 */
export function saveLesson(s: Schedule, lesson: Lesson): Schedule {
  const old = s.lessons.find((l) => l.id === lesson.id)
  const lessons = old ? s.lessons.map((l) => (l.id === lesson.id ? lesson : l)) : [...s.lessons, lesson]
  const orphan = old && old.subjectId !== lesson.subjectId && !lessons.some((l) => l.subjectId === old.subjectId)
  const subjects = orphan ? s.subjects.filter((x) => x.id !== old.subjectId) : s.subjects
  return touch(s, { lessons, subjects })
}

export function deleteLesson(s: Schedule, id: string): Schedule {
  return touch(s, { lessons: s.lessons.filter((l) => l.id !== id) })
}

/** Turns a weekly class into a one-off class on `date`, or a one-off class into a weekly one. */
export function withRepeat(l: Lesson, weekly: boolean, date: string): Lesson {
  const { id, subjectId, start, duration, room } = l
  const base = { id, subjectId, start, duration, room }
  return weekly
    ? { ...base, repeat: 'weekly', weekday: isoWeekday(parseDateKey(date)) }
    : { ...base, repeat: 'once', date }
}

/**
 * The "Every Monday" switch of a day.
 * On: the day's one-off classes become weekly. Off: the weekly classes of that weekday stay only on `date`.
 */
export function setDayWeekly(s: Schedule, date: string, weekly: boolean): Schedule {
  const ids = new Set(
    lessonsOn(s, date)
      .map((o) => o.lesson)
      .filter((l) => (weekly ? l.repeat === 'once' : l.repeat === 'weekly'))
      .map((l) => l.id),
  )
  if (ids.size === 0) return s
  return touch(s, { lessons: s.lessons.map((l) => (ids.has(l.id) ? withRepeat(l, weekly, date) : l)) })
}

export type CopyMode = 'add' | 'replace'

/**
 * What copying `from` to `to` would do: the classes to copy and the classes on `to` that "replace" removes.
 * On the same weekday the weekly classes are already there, so only one-off classes count.
 */
export function copyPlan(s: Schedule, from: string, to: string): { copy: Lesson[]; existing: Lesson[] } {
  if (from === to) return { copy: [], existing: [] }
  const sameWeekday = isoWeekday(parseDateKey(from)) === isoWeekday(parseDateKey(to))
  const pick = (date: string) =>
    lessonsOn(s, date)
      .map((o) => o.lesson)
      .filter((l) => !(sameWeekday && l.repeat === 'weekly'))
  return { copy: pick(from), existing: pick(to) }
}

/**
 * Copies the classes of `from` to `to`. Weekly classes stay weekly (on the new weekday),
 * one-off classes stay one-off (on the new date).
 */
export function copyDay(s: Schedule, from: string, to: string, mode: CopyMode): Schedule {
  const { copy, existing } = copyPlan(s, from, to)
  if (copy.length === 0) return s
  const removed = new Set(mode === 'replace' ? existing.map((l) => l.id) : [])
  const copies = copy.map((l) => ({ ...withRepeat(l, l.repeat === 'weekly', to), id: newId() }))
  return touch(s, { lessons: [...s.lessons.filter((l) => !removed.has(l.id)), ...copies] })
}
