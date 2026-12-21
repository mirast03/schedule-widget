// Adding or editing one class.
import { useState, type CSSProperties } from 'react'
import { useI18n } from '../hooks'
import { nextColor, PALETTE } from '../core/colors'
import { deleteLesson, ensureSubject, findSubjectByName, newId, saveLesson, withRepeat } from '../core/edit'
import { DEFAULT_DURATION, findOverlaps, lessonsOn, suggestStart, type Occurrence } from '../core/schedule'
import type { Lesson, Schedule } from '../core/types'
import { formatTime, isoWeekday, parseDateKey, toHHMM, toMinutes } from '../core/time'
import type { SetSchedule } from '../store'
import { useDialogs } from '../ui/dialogContext'
import { Modal } from '../ui/Modal'

interface Props {
  schedule: Schedule
  setSchedule: SetSchedule
  date: string
  /** Missing for a new class. */
  lesson?: Lesson
  /** Whether a new class repeats every week (the day's switch). */
  weekly: boolean
  onClose: () => void
}

const DURATIONS = [45, 50, 80, 90]

export function LessonForm({ schedule, setSchedule, date, lesson, weekly, onClose }: Props) {
  const i = useI18n()
  const { confirm } = useDialogs()
  const day = lessonsOn(schedule, date)
  const subject = lesson && schedule.subjects.find((x) => x.id === lesson.subjectId)

  const [name, setName] = useState(subject?.name ?? '')
  const [color, setColor] = useState(subject?.color ?? nextColor(schedule.subjects.map((x) => x.color)))
  const [start, setStart] = useState(lesson?.start ?? toHHMM(suggestStart(day)))
  const [duration, setDuration] = useState(String(lesson?.duration ?? DEFAULT_DURATION))
  const [room, setRoom] = useState(lesson?.room ?? '')

  const minutes = Number(duration)
  const validDuration = Number.isInteger(minutes) && minutes >= 1 && minutes <= 1440
  const startMin = /^\d{2}:\d{2}$/.test(start) ? toMinutes(start) : NaN
  const endMin = startMin + minutes
  const pastMidnight = validDuration && endMin > 24 * 60
  const canSave = name.trim() !== '' && validDuration && !Number.isNaN(startMin) && !pastMidnight
  const repeatsWeekly = lesson ? lesson.repeat === 'weekly' : weekly
  const matched = findSubjectByName(schedule, name)

  // Live overlap check against the other classes of the day.
  const draftId = lesson?.id ?? '__draft__'
  const draft: Occurrence | null = canSave
    ? {
        lesson: { id: draftId, subjectId: '', start, duration: minutes, room, repeat: 'once', date },
        subject: matched ?? { id: '', name, color },
        date,
        startMin,
        endMin,
      }
    : null
  const others = day.filter((o) => o.lesson.id !== draftId)
  const overlaps = draft ? (findOverlaps([...others, draft]).get(draftId) ?? []) : []
  const overlapping = others.filter((o) => overlaps.includes(o.lesson.id))

  const onName = (value: string) => {
    setName(value)
    const existing = findSubjectByName(schedule, value)
    if (existing) setColor(existing.color)
  }

  const save = () => {
    if (!canSave) return
    setSchedule((s) => {
      const [withSubject, subj] = ensureSubject(s, name, color)
      const base = { id: lesson?.id ?? newId(), subjectId: subj.id, start, duration: minutes, room: room.trim() }
      const next: Lesson = lesson
        ? lesson.repeat === 'weekly'
          ? { ...base, repeat: 'weekly', weekday: lesson.weekday }
          : { ...base, repeat: 'once', date: lesson.date }
        : withRepeat({ ...base, repeat: 'once', date }, weekly, date)
      return saveLesson(withSubject, next)
    })
    onClose()
  }

  const remove = async () => {
    if (!lesson) return
    const ok = await confirm({
      title: i.t('deleteClassQ'),
      text: lesson.repeat === 'weekly' ? i.t('deleteWeeklyNote') : undefined,
      ok: i.t('delete'),
      danger: true,
    })
    if (ok) {
      setSchedule((s) => deleteLesson(s, lesson.id))
      onClose()
    }
  }

  return (
    <Modal
      title={i.t(lesson ? 'editClass' : 'newClass')}
      onClose={onClose}
      footer={
        <>
          {lesson && (
            <button className="btn danger" onClick={remove}>
              {i.t('delete')}
            </button>
          )}
          <span className="spacer" />
          <button className="btn" onClick={onClose}>
            {i.t('cancel')}
          </button>
          <button className="btn primary" onClick={save} disabled={!canSave}>
            {i.t('save')}
          </button>
        </>
      }
    >
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <label className="field">
          <span>{i.t('subject')}</span>
          <input
            value={name}
            onChange={(e) => onName(e.target.value)}
            placeholder={i.t('subjectPlaceholder')}
            autoComplete="off"
            enterKeyHint="next"
          />
        </label>
        {schedule.subjects.length > 0 && (
          <div className="chips">
            {schedule.subjects.map((x) => (
              <button
                type="button"
                key={x.id}
                className={`chip${matched?.id === x.id ? ' on' : ''}`}
                style={{ '--c': x.color } as CSSProperties}
                onClick={() => onName(x.name)}
              >
                <i />
                {x.name}
              </button>
            ))}
          </div>
        )}

        <div className="field">
          <span>{i.t('color')}</span>
          <div className="swatches">
            {PALETTE.map((c) => (
              <button
                type="button"
                key={c}
                className={`swatch${c.toUpperCase() === color.toUpperCase() ? ' on' : ''}`}
                style={{ background: c }}
                onClick={() => setColor(c)}
                aria-label={c}
              />
            ))}
            <label className="swatch custom" title={i.t('customColor')} style={{ background: PALETTE.includes(color.toUpperCase()) ? undefined : color }}>
              <input type="color" value={color} onChange={(e) => setColor(e.target.value.toUpperCase())} aria-label={i.t('customColor')} />
            </label>
          </div>
          {matched && <small className="muted">{i.t('colorShared', { name: matched.name })}</small>}
        </div>

        <div className="row">
          <label className="field">
            <span>{i.t('start')}</span>
            <input type="time" value={start} onChange={(e) => setStart(e.target.value)} required />
          </label>
          <label className="field">
            <span>{i.t('duration')}</span>
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={1440}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              required
            />
          </label>
        </div>
        <div className="chips">
          {DURATIONS.map((d) => (
            <button type="button" key={d} className={`chip plain${minutes === d ? ' on' : ''}`} onClick={() => setDuration(String(d))}>
              {d}
            </button>
          ))}
          {validDuration && !Number.isNaN(startMin) && !pastMidnight && <span className="muted end-time">{i.t('ends', { time: formatTime(endMin) })}</span>}
        </div>
        {pastMidnight && <p className="error">{i.t('afterMidnight')}</p>}

        <label className="field">
          <span>{i.t('room')}</span>
          <input value={room} onChange={(e) => setRoom(e.target.value)} placeholder={i.t('roomPlaceholder')} autoComplete="off" enterKeyHint="done" />
        </label>

        <p className="muted repeat-note">
          {repeatsWeekly
            ? `↻ ${i.t('repeatsWeekly', { every: i.every(isoWeekday(parseDateKey(date))) })}`
            : i.t('onlyOn', { date: i.shortDate(parseDateKey(lesson?.repeat === 'once' ? lesson.date : date)) })}
        </p>

        {overlapping.map((o) => (
          <p key={o.lesson.id} className="warn">
            ⚠ {i.t('overlapsWith', { name: o.subject.name, time: `${formatTime(o.startMin)}–${formatTime(o.endMin)}` })}
          </p>
        ))}
        {/* Lets Enter submit the form. */}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}
