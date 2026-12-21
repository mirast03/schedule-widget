// The classes of the selected day.
import type { CSSProperties } from 'react'
import { useI18n } from '../hooks'
import { findOverlaps, lessonsOn, type Occurrence } from '../core/schedule'
import type { Schedule } from '../core/types'
import { formatTime, isoWeekday, parseDateKey } from '../core/time'

interface Props {
  schedule: Schedule
  date: string
  weekly: boolean
  onAdd: () => void
  onEdit: (o: Occurrence) => void
  onCopy: () => void
}

const span = (o: Occurrence) => `${formatTime(o.startMin)}–${formatTime(o.endMin)}`

export function DayPanel({ schedule, date, weekly, onAdd, onEdit, onCopy }: Props) {
  const i = useI18n()
  const day = lessonsOn(schedule, date)
  const overlaps = findOverlaps(day)
  const d = parseDateKey(date)

  return (
    <div className="day">
      <div className="day-head">
        <h2>{i.dayTitle(d)}</h2>
        {weekly && day.length > 0 && <span className="pill">↻ {i.every(isoWeekday(d))}</span>}
      </div>

      {day.length === 0 ? (
        <p className="muted day-empty">{i.t('noClassesDay')}</p>
      ) : (
        <ul className="lessons">
          {day.map((o) => {
            const clash = (overlaps.get(o.lesson.id) ?? []).map((id) => day.find((x) => x.lesson.id === id)!)
            return (
              <li key={o.lesson.id}>
                <button className={`lesson${clash.length ? ' clash' : ''}`} style={{ '--c': o.subject.color } as CSSProperties} onClick={() => onEdit(o)}>
                  <span className="lesson-bar" />
                  <span className="lesson-time">{span(o)}</span>
                  <span className="lesson-main">
                    <span className="lesson-name">{o.subject.name}</span>
                    {o.lesson.repeat === 'once' && <span className="tag">{i.t('onlyDate', { date: i.shortDate(d) })}</span>}
                    {clash.map((c) => (
                      <span key={c.lesson.id} className="lesson-warn">
                        ⚠ {i.t('overlapsWith', { name: c.subject.name, time: span(c) })}
                      </span>
                    ))}
                  </span>
                  <span className="lesson-room">{o.lesson.room}</span>
                  <span className="lesson-edit" aria-hidden="true">
                    ›
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="day-actions">
        <button className="btn primary" onClick={onAdd}>
          + {i.t('addClass')}
        </button>
        <button className="btn" onClick={onCopy} disabled={day.length === 0}>
          {i.t('copyDay')}
        </button>
      </div>
    </div>
  )
}
