// Types of the shared schedule file. See schema/schedule.schema.json.

export type Lang = 'en' | 'kk' | 'ru'

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface Subject {
  id: string
  name: string
  /** #RRGGBB */
  color: string
}

interface LessonBase {
  id: string
  subjectId: string
  /** Local time HH:MM, 24-hour. */
  start: string
  /** Minutes. */
  duration: number
  room: string
}

/** Happens every week on `weekday`. */
export interface WeeklyLesson extends LessonBase {
  repeat: 'weekly'
  weekday: Weekday
}

/** Happens only on `date` (YYYY-MM-DD). */
export interface OnceLesson extends LessonBase {
  repeat: 'once'
  date: string
}

export type Lesson = WeeklyLesson | OnceLesson

export interface Schedule {
  format: 'schedule-widget'
  version: 1
  updatedAt: string
  lang?: Lang
  subjects: Subject[]
  lessons: Lesson[]
}

export const LANGS: Lang[] = ['en', 'kk', 'ru']

export function emptySchedule(): Schedule {
  return { format: 'schedule-widget', version: 1, updatedAt: new Date().toISOString(), subjects: [], lessons: [] }
}
