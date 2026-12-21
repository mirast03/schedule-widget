import { describe, expect, it } from 'vitest'
import { makeI18n } from './i18n'

describe('i18n', () => {
  const d = new Date(2027, 0, 11)
  it('formats dates in every language', () => {
    expect(makeI18n('en').dayTitle(d)).toBe('Monday, January 11')
    expect(makeI18n('ru').dayTitle(d)).toMatch(/^Понедельник, 11 января/)
    expect(makeI18n('kk').dayTitle(d)).toBe('11 қаңтар, дүйсенбі')
    expect(makeI18n('kk').monthTitle(d)).toBe('Қаңтар 2027')
    expect(makeI18n('kk').weekdayShort(d)).toBe('Дс')
    expect(makeI18n('kk').widgetDate(d)).toBe('Дүйсенбі, 11 қаң.')
    expect(makeI18n('ru').monthTitle(d)).toBe('Январь 2027')
  })
  it('formats countdowns like the old widget', () => {
    const t = makeI18n('en')
    expect(t.countdown(249)).toBe('4:09')
    expect(t.countdown(2 * 3600 + 5 * 60)).toBe('2h 5m')
    expect(t.countdown(86400 + 3 * 3600)).toBe('1d 3h')
    expect(makeI18n('ru').countdown(3700)).toBe('1 ч 1 мин')
  })
  it('fills in variables', () => {
    expect(makeI18n('en').t('inTime', { t: '5:00' })).toBe('in 5:00')
    expect(makeI18n('ru').every(3)).toBe('Каждую среду')
  })
})

describe('plural forms', () => {
  it('counts classes', () => {
    expect(makeI18n('en').classes(1)).toBe('1 class')
    expect(makeI18n('en').classes(3)).toBe('3 classes')
    expect([1, 2, 5, 21, 22, 25].map(makeI18n('ru').classes)).toEqual(['1 пара', '2 пары', '5 пар', '21 пара', '22 пары', '25 пар'])
  })
})
