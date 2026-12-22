// The settings page: calendar, the selected day's classes, and app settings.
import { useState } from 'react'
import { useI18n } from '../hooks'
import { setDayWeekly } from '../core/edit'
import { lessonsOn, type Occurrence } from '../core/schedule'
import type { Schedule } from '../core/types'
import { dateKey, isoWeekday, parseDateKey } from '../core/time'
import type { SetSchedule } from '../store'
import { useDialogs } from '../ui/dialogContext'
import { Calendar } from './Calendar'
import { CopyDay } from './CopyDay'
import { DataCard } from './DataCard'
import { DayPanel } from './DayPanel'
import { LanguageCard } from './LanguageCard'
import { LessonForm } from './LessonForm'
import { SubjectsCard } from './SubjectsCard'
import { WidgetsCard } from './WidgetsCard'
import { device, useSend } from '../widgets'

interface Props {
  schedule: Schedule
  setSchedule: SetSchedule
  now: Date
  onBack: () => void
}

type Editing = { lesson?: Occurrence['lesson'] } | null

export function Settings({ schedule, setSchedule, now, onBack }: Props) {
  const i = useI18n()
  const { confirm } = useDialogs()
  const today = dateKey(now)
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(() => parseDateKey(today))
  const [editing, setEditing] = useState<Editing>(null)
  const [copying, setCopying] = useState(false)
  // The switch of a day without classes decides how new classes repeat. On by default.
  const [emptyDayWeekly, setEmptyDayWeekly] = useState<Record<string, boolean>>({})
  const dev = device()
  const [synced, send] = useSend(schedule)

  const day = lessonsOn(schedule, selected)
  const weekly = day.length > 0 ? day.some((o) => o.lesson.repeat === 'weekly') : (emptyDayWeekly[selected] ?? true)
  const dots = (date: string) => lessonsOn(schedule, date).map((o) => o.subject.color)
  const selectedDate = parseDateKey(selected)

  const toggleWeekly = async (on: boolean) => {
    if (day.length === 0) return setEmptyDayWeekly((m) => ({ ...m, [selected]: on }))
    if (on) return setSchedule((s) => setDayWeekly(s, selected, true))
    const ok = await confirm({
      title: i.t('weeklyOffTitle', { date: i.shortDate(selectedDate) }),
      text: i.t('weeklyOffText'),
      ok: i.t('weeklyOffOk'),
    })
    if (ok) setSchedule((s) => setDayWeekly(s, selected, false))
  }

  const goToday = () => {
    setSelected(today)
    setMonth(parseDateKey(today))
  }

  return (
    <div className="settings">
      <header className="s-top">
        <button className="btn ghost back" onClick={onBack}>
          ‹ {i.t('back')}
        </button>
        <h1>{i.t('title')}</h1>
      </header>

      {dev && !synced && schedule.lessons.length > 0 && (
        <div className="sync-bar" role="status">
          <span>{i.t('notSent')}</span>
          <button className="btn primary small" onClick={() => send(dev)}>
            {i.t(dev === 'mac' ? 'sendToMac' : 'sendToIphone')}
          </button>
        </div>
      )}

      <div className="s-grid">
        <section className="card s-cal">
          <Calendar
            month={month}
            onMonth={setMonth}
            selected={selected}
            today={today}
            onSelect={setSelected}
            dots={dots}
            footer={
              <>
                <label className="check" title={i.t('everyHint')}>
                  <input type="checkbox" checked={weekly} onChange={(e) => toggleWeekly(e.target.checked)} />
                  <span className="check-box" aria-hidden="true" />
                  {i.every(isoWeekday(selectedDate))}
                </label>
                {selected !== today && (
                  <button className="btn small" onClick={goToday}>
                    {i.t('today')}
                  </button>
                )}
              </>
            }
          />
        </section>

        <section className="card s-day">
          <DayPanel
            schedule={schedule}
            date={selected}
            weekly={weekly}
            onAdd={() => setEditing({})}
            onEdit={(o) => setEditing({ lesson: o.lesson })}
            onCopy={() => setCopying(true)}
          />
        </section>

        <SubjectsCard schedule={schedule} setSchedule={setSchedule} />
        <LanguageCard schedule={schedule} setSchedule={setSchedule} />
        <WidgetsCard schedule={schedule} />
        <DataCard schedule={schedule} setSchedule={setSchedule} />
      </div>

      {editing && (
        <LessonForm
          schedule={schedule}
          setSchedule={setSchedule}
          date={selected}
          lesson={editing.lesson}
          weekly={weekly}
          onClose={() => setEditing(null)}
        />
      )}
      {copying && (
        <CopyDay
          schedule={schedule}
          setSchedule={setSchedule}
          from={selected}
          today={today}
          dots={dots}
          onClose={() => setCopying(false)}
          onDone={(to) => {
            setCopying(false)
            setSelected(to)
            setMonth(parseDateKey(to))
          }}
        />
      )}
    </div>
  )
}
