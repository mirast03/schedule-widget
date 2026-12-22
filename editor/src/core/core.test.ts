import { describe, expect, it } from 'vitest'
import exampleJson from '../../../schema/example.json'
import testCases from '../../../schema/test-cases.json'
import { decodeInput, encodeCode, ImportError, parseSchedule, receive, sameSchedule } from './code'
import { copyDay, copyPlan, ensureSubject, saveLesson, setDayWeekly } from './edit'
import { findOverlaps, lessonsOn, suggestStart, widgetState } from './schedule'

const example = parseSchedule(exampleJson)
const ids = (date: string, s = example) => lessonsOn(s, date).map((o) => o.lesson.id)

/** "2027-01-11T09:20:00" as local time, whatever time zone the tests run in. */
function local(text: string): Date {
  const [d, t] = text.split('T')
  const [y, mo, da] = d.split('-').map(Number)
  const [h, mi, se] = t.split(':').map(Number)
  return new Date(y, mo - 1, da, h, mi, se)
}

describe('shared test cases (schema/test-cases.json)', () => {
  for (const c of testCases.cases) {
    it(c.name, () => {
      const st = widgetState(example, local(c.now))
      expect(st.current?.lesson.id ?? null).toBe(c.current)
      expect(st.next?.lesson.id ?? null).toBe(c.next)
      expect(st.next?.date ?? null).toBe(c.nextDate)
    })
  }
})

describe('days', () => {
  it('lists weekly and one-off classes, sorted', () => {
    expect(ids('2027-01-11')).toEqual(['ex-mon-1', 'ex-mon-2', 'ex-mon-3'])
    expect(ids('2027-01-16')).toEqual(['ex-once-1'])
    expect(ids('2027-01-23')).toEqual([])
  })

  it('suggests 10 minutes after the last class, 9:00 on an empty day', () => {
    expect(suggestStart(lessonsOn(example, '2027-01-11'))).toBe(11 * 60 + 60)
    expect(suggestStart([])).toBe(9 * 60)
  })

  it('finds overlapping classes', () => {
    const s = { ...example, lessons: [...example.lessons, { ...example.lessons[0], id: 'x', start: '09:30' }] }
    const o = findOverlaps(lessonsOn(s, '2027-01-11'))
    expect(o.get('x')).toEqual(['ex-mon-1', 'ex-mon-2'])
    expect(o.get('ex-mon-3')).toBeUndefined()
  })

  it('returns no next class for an empty schedule', () => {
    const st = widgetState({ ...example, lessons: [] }, local('2027-01-11T10:00:00'))
    expect(st.next).toBeUndefined()
  })
})

describe('editing', () => {
  it('switching weekly off keeps the classes only on that date', () => {
    const s = setDayWeekly(example, '2027-01-11', false)
    expect(ids('2027-01-11', s)).toHaveLength(3)
    expect(ids('2027-01-18', s)).toEqual([])
    const back = setDayWeekly(s, '2027-01-11', true)
    expect(ids('2027-01-18', back)).toHaveLength(3)
  })

  it('copies a weekly day to another weekday', () => {
    const s = copyDay(example, '2027-01-11', '2027-01-13', 'add')
    expect(lessonsOn(s, '2027-01-20')).toHaveLength(3 + 3)
  })

  it('replaces the target day when asked', () => {
    const s = copyDay(example, '2027-01-11', '2027-01-13', 'replace')
    expect(lessonsOn(s, '2027-01-13').map((o) => o.subject.id)).toEqual(['calc', 'calc', 'phys'])
  })

  it('copying to the same weekday does not duplicate weekly classes', () => {
    const s = copyDay(example, '2027-01-11', '2027-01-18', 'add')
    expect(ids('2027-01-18', s)).toHaveLength(3)
  })

  it('reuses a subject by name, ignoring case', () => {
    const [s, subj] = ensureSubject(example, ' calculus ')
    expect(subj.id).toBe('calc')
    expect(s.subjects).toHaveLength(example.subjects.length)
  })
})

describe('schedule codes', () => {
  it('round-trips with non-Latin text', () => {
    const s = { ...example, subjects: [...example.subjects, { id: 'kz', name: 'Қазақ тілі — Русский', color: '#123456' }] }
    expect(decodeInput(encodeCode(s))).toEqual(s)
  })

  it('accepts JSON text and links', () => {
    expect(decodeInput(JSON.stringify(example)).lessons).toHaveLength(13)
    expect(decodeInput(`https://x/#import?code=${encodeCode(example)}`).subjects).toHaveLength(6)
    expect(decodeInput(`https://x/?code=${encodeCode(example)}#/settings`).subjects).toHaveLength(6)
  })

  it('rejects other files with a clear reason', () => {
    const kind = (text: string) => {
      try {
        decodeInput(text)
      } catch (e) {
        return (e as ImportError).kind
      }
    }
    expect(kind('')).toBe('empty')
    expect(kind('hello')).toBe('notSchedule')
    expect(kind('{"format":"schedule-widget","version":2}')).toBe('newerVersion')
    expect(kind('SW1.@@@')).toBe('invalid')
    const badLesson = { ...example, lessons: [{ ...example.lessons[0], start: '25:00' }] }
    expect(kind(JSON.stringify(badLesson))).toBe('invalid')
  })

  it('keeps unknown fields for newer features', () => {
    const s = decodeInput(JSON.stringify({ ...example, exceptions: [{ a: 1 }] })) as unknown as Record<string, unknown>
    expect(s.exceptions).toEqual([{ a: 1 }])
  })
})

describe('saving a class', () => {
  it('drops the old subject when its last class moves to another subject', () => {
    const [withTypo, typo] = ensureSubject(example, 'Calculsu')
    const lesson = { ...example.lessons[0], id: 'x', subjectId: typo.id }
    const s = saveLesson(withTypo, lesson)
    expect(s.subjects.some((x) => x.id === typo.id)).toBe(true)
    const fixed = saveLesson(s, { ...lesson, subjectId: example.lessons[0].subjectId })
    expect(fixed.subjects.some((x) => x.id === typo.id)).toBe(false)
    expect(fixed.subjects).toHaveLength(example.subjects.length)
  })
  it('keeps a subject that still has classes', () => {
    const l = example.lessons[0]
    const other = example.subjects.find((x) => x.id !== l.subjectId)!
    const s = saveLesson(example, { ...l, subjectId: other.id })
    expect(s.subjects).toHaveLength(example.subjects.length)
  })
})

describe('a schedule sent by a widget link', () => {
  const at = (iso: string) => ({ ...example, updatedAt: iso })
  const empty = { ...example, subjects: [], lessons: [] }
  const code = (s: typeof example) => encodeCode(s)

  it('fills an empty editor', () => {
    expect(receive(empty, code(at('2020-01-01T00:00:00Z'))).arrival).toBe('loaded')
  })
  it('changes nothing when the schedule is the same, even with other key order or date', () => {
    const reverse = (v: unknown): unknown =>
      Array.isArray(v)
        ? v.map(reverse)
        : v && typeof v === 'object'
          ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, reverse(x)]))
          : v
    const reordered = reverse(example) as typeof example
    expect(JSON.stringify(reordered)).not.toBe(JSON.stringify(example))
    expect(sameSchedule(reordered, example)).toBe(true)
    expect(receive(at('2030-01-01T00:00:00Z'), JSON.stringify(reordered)).arrival).toBe('same')
  })
  it('takes a newer schedule and keeps a newer local one', () => {
    const local = { ...at('2027-01-05T00:00:00Z'), lessons: example.lessons.slice(1) }
    expect(receive(local, code(at('2027-01-06T00:00:00Z')))).toMatchObject({ arrival: 'loaded' })
    expect(receive(local, code(at('2027-01-04T00:00:00Z')))).toEqual({ schedule: local, arrival: 'keptNewer' })
  })
  it('ignores a broken code', () => {
    expect(receive(example, 'SW1.@@@')).toEqual({ schedule: example, arrival: 'broken' })
  })
})

describe('copy plan', () => {
  it('has nothing to copy between two Mondays of weekly classes', () => {
    expect(copyPlan(example, '2027-01-11', '2027-01-18')).toEqual({ copy: [], existing: [] })
  })
  it('counts the classes a replace would remove', () => {
    expect(copyPlan(example, '2027-01-11', '2027-01-13').existing).toHaveLength(3)
  })
})
