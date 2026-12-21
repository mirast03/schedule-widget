// Subjects: rename, recolor, delete (with their classes).
import { useState, type CSSProperties } from 'react'
import { useI18n } from '../hooks'
import { PALETTE } from '../core/colors'
import { deleteSubject, findSubjectByName, updateSubject } from '../core/edit'
import type { Schedule, Subject } from '../core/types'
import type { SetSchedule } from '../store'
import { useDialogs } from '../ui/dialogContext'

interface Props {
  schedule: Schedule
  setSchedule: SetSchedule
}

export function SubjectsCard({ schedule, setSchedule }: Props) {
  const i = useI18n()
  const [open, setOpen] = useState<string>()

  return (
    <section className="card">
      <h2>{i.t('subjects')}</h2>
      {schedule.subjects.length === 0 ? (
        <p className="muted">{i.t('noSubjects')}</p>
      ) : (
        <ul className="subjects">
          {schedule.subjects.map((x) => (
            <SubjectRow
              // Remount when the name changes elsewhere (for example after an import).
              key={`${x.id}:${x.name}`}
              subject={x}
              count={schedule.lessons.filter((l) => l.subjectId === x.id).length}
              schedule={schedule}
              setSchedule={setSchedule}
              open={open === x.id}
              onToggle={() => setOpen(open === x.id ? undefined : x.id)}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

interface RowProps extends Props {
  subject: Subject
  count: number
  open: boolean
  onToggle: () => void
}

function SubjectRow({ subject, count, schedule, setSchedule, open, onToggle }: RowProps) {
  const i = useI18n()
  const { confirm, toast } = useDialogs()
  const [name, setName] = useState(subject.name)

  const commitName = () => {
    const value = name.trim()
    const other = findSubjectByName(schedule, value)
    if (!value || (other && other.id !== subject.id)) {
      if (value) toast(i.t('nameTaken'))
      setName(subject.name)
      return
    }
    if (value !== subject.name) setSchedule((s) => updateSubject(s, subject.id, { name: value }))
  }

  const remove = async () => {
    const ok = await confirm({
      title: i.t('deleteSubjectQ', { name: subject.name }),
      text: count ? i.t('deleteSubjectText', { n: count }) : undefined,
      ok: i.t('delete'),
      danger: true,
    })
    if (ok) setSchedule((s) => deleteSubject(s, subject.id))
  }

  return (
    <li className="subject" style={{ '--c': subject.color } as CSSProperties}>
      <div className="subject-row">
        <button className="subject-dot" onClick={onToggle} aria-label={i.t('changeColor')} aria-expanded={open} />
        <input
          className="subject-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label={i.t('subject')}
        />
        <span className="muted subject-count">{i.classes(count)}</span>
        <button className="icon-btn danger" onClick={remove} aria-label={i.t('delete')}>
          <TrashIcon />
        </button>
      </div>
      {open && (
        <div className="swatches subject-swatches">
          {PALETTE.map((c) => (
            <button
              key={c}
              className={`swatch${c === subject.color.toUpperCase() ? ' on' : ''}`}
              style={{ background: c }}
              onClick={() => setSchedule((s) => updateSubject(s, subject.id, { color: c }))}
              aria-label={c}
            />
          ))}
          <label className="swatch custom" title={i.t('customColor')}>
            <input
              type="color"
              value={subject.color}
              onChange={(e) => setSchedule((s) => updateSubject(s, subject.id, { color: e.target.value.toUpperCase() }))}
              aria-label={i.t('customColor')}
            />
          </label>
        </div>
      )}
    </li>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"
      />
    </svg>
  )
}
