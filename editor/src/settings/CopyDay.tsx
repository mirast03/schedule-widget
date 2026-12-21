// Copying all classes of one day to another day.
import { useState } from 'react'
import { useI18n } from '../hooks'
import { copyDay, copyPlan, type CopyMode } from '../core/edit'
import type { Schedule } from '../core/types'
import { parseDateKey } from '../core/time'
import type { SetSchedule } from '../store'
import { useDialogs } from '../ui/dialogContext'
import { Modal } from '../ui/Modal'
import { Calendar } from './Calendar'

interface Props {
  schedule: Schedule
  setSchedule: SetSchedule
  from: string
  today: string
  dots: (date: string) => string[]
  onDone: (to: string) => void
  onClose: () => void
}

export function CopyDay({ schedule, setSchedule, from, today, dots, onDone, onClose }: Props) {
  const i = useI18n()
  const { toast } = useDialogs()
  const [to, setTo] = useState<string>()
  const [month, setMonth] = useState(parseDateKey(from))
  const [mode, setMode] = useState<CopyMode>('add')
  const plan = to ? copyPlan(schedule, from, to) : undefined
  const existing = plan?.existing.length ?? 0
  const nothingToCopy = plan !== undefined && plan.copy.length === 0

  const run = () => {
    if (!to) return
    setSchedule((s) => copyDay(s, from, to, existing ? mode : 'add'))
    toast(i.t('copied', { date: i.shortDate(parseDateKey(to)) }))
    onDone(to)
  }

  return (
    <Modal
      title={i.t('copyTitle', { day: i.shortDate(parseDateKey(from)) })}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button className="btn" onClick={onClose}>
            {i.t('cancel')}
          </button>
          <button className="btn primary" onClick={run} disabled={!to || nothingToCopy}>
            {i.t('copyDo')}
          </button>
        </>
      }
    >
      <p className="muted">{to ? i.dayTitle(parseDateKey(to)) : i.t('copyPick')}</p>
      <Calendar month={month} onMonth={setMonth} selected={to} today={today} onSelect={(d) => d !== from && setTo(d)} dots={dots} />
      {nothingToCopy && <p className="muted">{i.t('copyNothing')}</p>}
      {to && !nothingToCopy && existing > 0 && (
        <div className="copy-mode">
          <p className="warn">{i.t('copyHasClasses', { n: existing })}</p>
          <label className="radio">
            <input type="radio" checked={mode === 'add'} onChange={() => setMode('add')} />
            {i.t('copyAdd')}
          </label>
          <label className="radio">
            <input type="radio" checked={mode === 'replace'} onChange={() => setMode('replace')} />
            {i.t('copyReplace')}
          </label>
        </div>
      )}
    </Modal>
  )
}
