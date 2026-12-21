// Backup and transfer: file, code, import, example, delete everything.
import { useRef, useState } from 'react'
import { useI18n } from '../hooks'
import { decodeInput, encodeCode, ImportError, toJSON } from '../core/code'
import { emptySchedule, type Schedule } from '../core/types'
import { exampleSchedule, type SetSchedule } from '../store'
import { useDialogs } from '../ui/dialogContext'
import { Modal } from '../ui/Modal'

interface Props {
  schedule: Schedule
  setSchedule: SetSchedule
}

const isTouch = () => matchMedia('(pointer: coarse)').matches

export function DataCard({ schedule, setSchedule }: Props) {
  const i = useI18n()
  const { confirm, toast } = useDialogs()
  const [importing, setImporting] = useState(false)
  const [manualCode, setManualCode] = useState<string>()
  const empty = schedule.lessons.length === 0 && schedule.subjects.length === 0
  const lang = schedule.lang

  const saveFile = async () => {
    const file = new File([toJSON(schedule)], 'schedule.json', { type: 'application/json' })
    // Phones: the share sheet (Save to Files, Telegram, AirDrop). Computers: a normal download.
    if (isTouch() && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(file)
    const a = Object.assign(document.createElement('a'), { href: url, download: file.name })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const copyCode = async () => {
    const code = encodeCode(schedule)
    try {
      await navigator.clipboard.writeText(code)
      toast(i.t('codeCopied'))
    } catch {
      setManualCode(code)
    }
  }

  const replaceWith = async (next: Schedule, question: string) => {
    if (!empty) {
      const ok = await confirm({
        title: question,
        text: i.t('importSummary', { subjects: next.subjects.length, classes: next.lessons.length }),
        ok: i.t('ok'),
      })
      if (!ok) return false
    }
    setSchedule({ ...next, lang: next.lang ?? lang })
    return true
  }

  const clearAll = async () => {
    const ok = await confirm({ title: i.t('clearAllQ'), text: i.t('clearAllText'), ok: i.t('delete'), danger: true })
    if (ok) {
      setSchedule({ ...emptySchedule(), lang })
      toast(i.t('deleted'))
    }
  }

  return (
    <section className="card">
      <h2>{i.t('data')}</h2>
      <p className="muted card-hint">{i.t('dataHint')}</p>
      <div className="btn-grid">
        <button className="btn" onClick={saveFile} disabled={empty}>
          {i.t('exportFile')}
        </button>
        <button className="btn" onClick={copyCode} disabled={empty}>
          {i.t('copyCode')}
        </button>
        <button className="btn" onClick={() => setImporting(true)}>
          {i.t('import')}
        </button>
        <button className="btn" onClick={() => replaceWith({ ...exampleSchedule(), lang }, i.t('loadExampleQ'))}>
          {i.t('loadExample')}
        </button>
      </div>
      <button className="btn ghost danger clear-all" onClick={clearAll} disabled={empty}>
        {i.t('clearAll')}
      </button>

      {importing && (
        <ImportDialog
          onClose={() => setImporting(false)}
          onImport={async (s) => {
            if (await replaceWith(s, i.t('importReplaceQ'))) {
              setImporting(false)
              toast(i.t('imported'))
            }
          }}
        />
      )}
      {manualCode && (
        <Modal small title={i.t('copyCode')} onClose={() => setManualCode(undefined)}>
          <p className="muted">{i.t('copyFailed')}</p>
          <textarea className="code-box" readOnly value={manualCode} rows={6} onFocus={(e) => e.currentTarget.select()} />
        </Modal>
      )}
    </section>
  )
}

function ImportDialog({ onClose, onImport }: { onClose: () => void; onImport: (s: Schedule) => void }) {
  const i = useI18n()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)

  const run = (input: string) => {
    try {
      onImport(decodeInput(input))
    } catch (e) {
      const err = e instanceof ImportError ? e : new ImportError('invalid', String(e))
      const key = ({ empty: 'errEmpty', notSchedule: 'errNotSchedule', newerVersion: 'errNewerVersion', invalid: 'errInvalid' } as const)[err.kind]
      setError(i.t(key, { detail: err.message }))
    }
  }

  return (
    <Modal
      title={i.t('importTitle')}
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={() => fileInput.current?.click()}>
            {i.t('chooseFile')}
          </button>
          <span className="spacer" />
          <button className="btn" onClick={onClose}>
            {i.t('cancel')}
          </button>
          <button className="btn primary" onClick={() => run(text)}>
            {i.t('import')}
          </button>
        </>
      }
    >
      <label className="field">
        <span>{i.t('importPaste')}</span>
        <textarea
          className="code-box"
          rows={6}
          value={text}
          onChange={(e) => {
            setText(e.target.value)
            setError('')
          }}
          placeholder="SW1.eyJmb3JtYXQiOi…"
          spellCheck={false}
        />
      </label>
      {error && <p className="error">{error}</p>}
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json,text/plain"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) run(await file.text())
        }}
      />
    </Modal>
  )
}
