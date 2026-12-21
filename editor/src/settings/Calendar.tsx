// A month calendar, Monday first. Dots show the colors of that day's classes.
import type { ReactNode } from 'react'
import { useI18n } from '../hooks'
import { addDays, dateKey, isoWeekday, parseDateKey } from '../core/time'

interface Props {
  /** Any day of the shown month. */
  month: Date
  onMonth: (month: Date) => void
  selected?: string
  today: string
  onSelect: (date: string) => void
  dots?: (date: string) => string[]
  footer?: ReactNode
}

const MONDAY = new Date(2027, 0, 4)

export function Calendar({ month, onMonth, selected, today, onSelect, dots, footer }: Props) {
  const i = useI18n()
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const gridStart = addDays(first, 1 - isoWeekday(first))
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const weeks = Math.ceil((isoWeekday(first) - 1 + daysInMonth) / 7)
  const cells = Array.from({ length: weeks * 7 }, (_, n) => addDays(gridStart, n))
  const shift = (delta: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + delta, 1))

  return (
    <div className="cal">
      <div className="cal-head">
        <button className="icon-btn" onClick={() => shift(-1)} aria-label={i.t('prevMonth')}>
          ‹
        </button>
        <div className="cal-title">{i.monthTitle(first)}</div>
        <button className="icon-btn" onClick={() => shift(1)} aria-label={i.t('nextMonth')}>
          ›
        </button>
      </div>
      <div className="cal-grid" role="grid">
        {Array.from({ length: 7 }, (_, n) => (
          <div key={n} className="cal-wd">
            {i.weekdayShort(addDays(MONDAY, n))}
          </div>
        ))}
        {cells.map((d) => {
          const key = dateKey(d)
          const colors = dots?.(key) ?? []
          const cls = [
            'cal-day',
            d.getMonth() !== first.getMonth() && 'other',
            key === today && 'today',
            key === selected && 'selected',
          ]
            .filter(Boolean)
            .join(' ')
          return (
            <button
              key={key}
              className={cls}
              onClick={() => {
                onSelect(key)
                if (d.getMonth() !== first.getMonth()) onMonth(d)
              }}
              aria-label={i.dayTitle(parseDateKey(key))}
              aria-pressed={key === selected}
            >
              <span>{d.getDate()}</span>
              <span className="cal-dots">
                {colors.slice(0, 4).map((c, n) => (
                  <i key={n} style={{ background: c }} />
                ))}
              </span>
            </button>
          )
        })}
      </div>
      {footer && <div className="cal-foot">{footer}</div>}
    </div>
  )
}
