// The widget: the current or next class, its room, a countdown and today's list.
// The layout follows the original macOS widget.
import type { CSSProperties, ReactNode } from 'react'
import { useI18n } from '../hooks'
import { lessonsOn, secondsUntil, widgetState, type Occurrence } from '../core/schedule'
import type { Schedule } from '../core/types'
import { dateKey, daysBetween, formatTime, momentOf, parseDateKey } from '../core/time'
import './Widget.css'

interface Props {
  schedule: Schedule
  now: Date
  /** Shows the gear button when given. */
  onSettings?: () => void
  /** Another day to show instead of today (YYYY-MM-DD). */
  day?: string
  /** Shows the arrows that flip the days when given. */
  onShift?: (delta: number) => void
  onToday?: () => void
}

const span = (o: Occurrence) => `${formatTime(o.startMin)}–${formatTime(o.endMin)}`
const tint = (o: Occurrence) => ({ '--c': o.subject.color }) as CSSProperties

export function Widget({ schedule, now, onSettings, day, onShift, onToday }: Props) {
  const i = useI18n()
  const empty = schedule.lessons.length === 0
  const header = (left: string, right: ReactNode) => (
    <header className="w-head">
      <span>{left}</span>
      <span className="w-head-right">
        {right}
        {onShift && !empty && (
          <>
            <button className="w-icon" onClick={() => onShift(-1)} title={i.t('prevDay')} aria-label={i.t('prevDay')}>
              <ChevronIcon left />
            </button>
            <button className="w-icon" onClick={() => onShift(1)} title={i.t('nextDay')} aria-label={i.t('nextDay')}>
              <ChevronIcon />
            </button>
          </>
        )}
        {onSettings && (
          <button className="w-icon w-gear" onClick={onSettings} title={i.t('settings')} aria-label={i.t('settings')}>
            <GearIcon />
          </button>
        )}
      </span>
    </header>
  )

  if (day && !empty) {
    const list = lessonsOn(schedule, day)
    const date = parseDateKey(day)
    const ahead = daysBetween(dateKey(now), day)
    const title = ahead === 1 ? i.t('tomorrow') : ahead === -1 ? i.t('yesterday') : i.weekdayLong(date)
    return (
      <section className="widget" aria-label={i.t('title')}>
        {header(
          `${i.weekdayShort(date)}, ${i.shortDate(date)}`,
          onToday && (
            <button className="w-today" onClick={onToday}>
              {i.t('today')}
            </button>
          ),
        )}
        <div className="w-done">
          <div className="w-big">{title.charAt(0).toLocaleUpperCase() + title.slice(1)}</div>
          <div className="w-sub">{list.length ? i.classes(list.length) : i.t('noClassesDay')}</div>
        </div>
        {list.length > 0 && (
          <ul className="w-list">
            {list.map((o) => (
              <li key={o.lesson.id} style={tint(o)}>
                <span className="w-bar" />
                <span className="w-time">{span(o)}</span>
                <span className="w-lname">{o.subject.name}</span>
                <span className="w-room">{o.lesson.room}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    )
  }

  const { today, current, next, nextDaysAhead } = widgetState(schedule, now)
  const nextToday = next && nextDaysAhead === 0 ? next : undefined
  const t = now.getTime()
  const noneStartedYet = today.length > 0 && momentOf(today[0].date, today[0].startMin).getTime() > t

  const smallNext = (o: Occurrence, title: string) => (
    <div className="w-small" style={tint(o)}>
      <span className="w-bar tall" />
      <div>
        <div className="w-small-title">
          {title && `${title}: `}
          {o.subject.name}
          {o.lesson.room && ` · ${o.lesson.room}`}
        </div>
        <div className="w-small-sub">
          {i.weekdayShort(parseDateKey(o.date))} {span(o)} · {i.t('inTime', { t: i.countdown(secondsUntil(o, o.startMin, now)) })}
        </div>
      </div>
    </div>
  )

  const mainCard = (label: string, o: Occurrence, timer: string, timerLabel: string, progress?: number) => (
    <div className="w-card" style={tint(o)}>
      <div className="w-label">{label}</div>
      <div className="w-card-row">
        <div className="w-name">{o.subject.name}</div>
        <div className="w-timer">
          <div className="w-timer-value">{timer}</div>
          <div className="w-timer-label">{timerLabel}</div>
        </div>
      </div>
      <div className="w-meta">
        {o.lesson.room && (
          <span>
            <DoorIcon /> {o.lesson.room}
          </span>
        )}
        <span>
          <ClockIcon /> {span(o)}
        </span>
      </div>
      {progress !== undefined && (
        <div className="w-progress">
          <div style={{ width: `${Math.min(Math.max(progress, 0), 1) * 100}%` }} />
        </div>
      )}
    </div>
  )

  let main
  if (empty) {
    main = (
      <div className="w-empty">
        <div className="w-big">{i.t('emptyTitle')}</div>
        <div className="w-sub">{i.t('emptyHint')}</div>
        {onSettings && (
          <button className="w-empty-btn" onClick={onSettings}>
            {i.t('addSchedule')}
          </button>
        )}
      </div>
    )
  } else if (current) {
    const total = (current.endMin - current.startMin) * 60
    const passed = total - secondsUntil(current, current.endMin, now)
    main = (
      <>
        {mainCard(i.t('now'), current, i.countdown(secondsUntil(current, current.endMin, now)), i.t('left'), passed / total)}
        {nextToday && smallNext(nextToday, i.t('next'))}
      </>
    )
  } else if (nextToday) {
    main = mainCard(
      i.t(noneStartedYet ? 'firstClass' : 'nextClass'),
      nextToday,
      i.countdown(secondsUntil(nextToday, nextToday.startMin, now)),
      i.t('untilStart'),
    )
  } else {
    const day = next && (nextDaysAhead === 1 ? i.t('tomorrow') : i.weekdayLong(parseDateKey(next.date)))
    main = (
      <div className="w-done">
        <div className="w-big">{i.t(today.length ? 'doneForToday' : 'noClassesToday')}</div>
        {next && (
          <>
            <div className="w-sub">{i.t('nextOn', { day: day!, time: formatTime(next.startMin) })}</div>
            {smallNext(next, '')}
          </>
        )}
      </div>
    )
  }

  return (
    <section className="widget" aria-label={i.t('title')}>
      {header(i.widgetDate(now), <span className="w-clock">{i.clock(now)}</span>)}

      {main}

      {today.length > 0 && (
        <ul className="w-list">
          {today.map((o) => {
            const done = t >= momentOf(o.date, o.endMin).getTime()
            return (
              <li key={o.lesson.id} className={`${done ? 'done' : ''} ${current === o ? 'now' : ''}`} style={tint(o)}>
                <span className="w-bar" />
                <span className="w-time">{span(o)}</span>
                <span className="w-lname">{o.subject.name}</span>
                <span className="w-room">{o.lesson.room}</span>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

function ChevronIcon({ left = false }: { left?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <path
        d={left ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'}
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <path
        fill="currentColor"
        d="M19.4 13a7.6 7.6 0 0 0 0-2l2.1-1.6a.5.5 0 0 0 .1-.6l-2-3.5a.5.5 0 0 0-.6-.2l-2.5 1a7.3 7.3 0 0 0-1.7-1l-.4-2.6a.5.5 0 0 0-.5-.5h-4a.5.5 0 0 0-.5.4l-.4 2.7a7.3 7.3 0 0 0-1.7 1l-2.5-1a.5.5 0 0 0-.6.2l-2 3.5a.5.5 0 0 0 .1.6L4.6 11a7.6 7.6 0 0 0 0 2l-2.1 1.6a.5.5 0 0 0-.1.6l2 3.5c.1.2.4.3.6.2l2.5-1c.5.4 1.1.7 1.7 1l.4 2.6c0 .3.2.5.5.5h4c.3 0 .5-.2.5-.4l.4-2.7c.6-.3 1.2-.6 1.7-1l2.5 1c.2.1.5 0 .6-.2l2-3.5a.5.5 0 0 0-.1-.6L19.4 13ZM12 15.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z"
      />
    </svg>
  )
}

function DoorIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" d="M5 21V4.5L14 3v18M3 21h18M14 5h4v16" />
      <circle cx="11" cy="12.5" r="1.1" fill="currentColor" />
    </svg>
  )
}

function ClockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" aria-hidden="true">
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
      <path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
