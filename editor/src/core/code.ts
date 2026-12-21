// Reading and writing schedule files and schedule codes ("SW1." + base64url of the JSON).
import type { Lang, Lesson, Schedule, Subject } from './types'
import { LANGS } from './types'
import { fromBase64url, toBase64url, utf8Decode, utf8Encode } from './bytes'

export const CODE_PREFIX = 'SW1.'

export type ImportErrorKind = 'empty' | 'notSchedule' | 'newerVersion' | 'invalid'

export class ImportError extends Error {
  kind: ImportErrorKind
  constructor(kind: ImportErrorKind, detail = '') {
    super(detail || kind)
    this.kind = kind
  }
}

export function toJSON(s: Schedule): string {
  return JSON.stringify(s, null, 2)
}

export function encodeCode(s: Schedule): string {
  return CODE_PREFIX + toBase64url(utf8Encode(JSON.stringify(s)))
}

/** Accepts a schedule code, a link that contains `code=...`, or JSON text. */
export function decodeInput(text: string): Schedule {
  let input = text.trim()
  if (!input) throw new ImportError('empty')
  const fromLink = input.match(/[?&#]code=([^&\s]+)/)
  if (fromLink) input = decodeURIComponent(fromLink[1])
  if (input.startsWith(CODE_PREFIX)) {
    try {
      input = utf8Decode(fromBase64url(input.slice(CODE_PREFIX.length).replace(/\s/g, '')))
    } catch {
      throw new ImportError('invalid', 'broken code')
    }
  }
  let data: unknown
  try {
    data = JSON.parse(input)
  } catch {
    throw new ImportError('notSchedule')
  }
  return parseSchedule(data)
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const COLOR = /^#[0-9A-Fa-f]{6}$/

/** Checks an object read from JSON. Unknown fields are kept so newer files survive a round trip. */
export function parseSchedule(data: unknown): Schedule {
  if (!isObj(data) || data.format !== 'schedule-widget') throw new ImportError('notSchedule')
  if (typeof data.version !== 'number' || data.version > 1) throw new ImportError('newerVersion')
  if (!Array.isArray(data.subjects) || !Array.isArray(data.lessons)) throw new ImportError('invalid', 'no subjects or lessons')

  const subjects: Subject[] = data.subjects.map((x, i) => {
    if (!isObj(x) || !isStr(x.id) || !x.id || !isStr(x.name) || !isStr(x.color) || !COLOR.test(x.color)) {
      throw new ImportError('invalid', `subject #${i + 1}`)
    }
    return x as unknown as Subject
  })
  const ids = new Set(subjects.map((x) => x.id))

  const lessons: Lesson[] = data.lessons.map((x, i) => {
    const bad = () => new ImportError('invalid', `lesson #${i + 1}`)
    if (!isObj(x) || !isStr(x.id) || !isStr(x.subjectId) || !ids.has(x.subjectId)) throw bad()
    if (!isStr(x.start) || !TIME.test(x.start)) throw bad()
    if (typeof x.duration !== 'number' || !Number.isInteger(x.duration) || x.duration < 1 || x.duration > 1440) throw bad()
    if (x.room !== undefined && !isStr(x.room)) throw bad()
    if (x.repeat === 'weekly') {
      if (typeof x.weekday !== 'number' || !Number.isInteger(x.weekday) || x.weekday < 1 || x.weekday > 7) throw bad()
    } else if (x.repeat === 'once') {
      if (!isStr(x.date) || !DATE.test(x.date)) throw bad()
    } else throw bad()
    return { ...x, room: x.room ?? '' } as unknown as Lesson
  })

  const lang = LANGS.includes(data.lang as Lang) ? (data.lang as Lang) : undefined
  return {
    ...data,
    format: 'schedule-widget',
    version: 1,
    updatedAt: isStr(data.updatedAt) ? data.updatedAt : new Date().toISOString(),
    lang,
    subjects,
    lessons,
  }
}
