// Sending the schedule to the widgets on this device: the Mac app or the iPhone script.
import { useEffect, useState } from 'react'
import { useI18n } from '../hooks'
import { encodeCode } from '../core/code'
import type { Schedule } from '../core/types'
import { useDialogs } from '../ui/dialogContext'
import { Modal } from '../ui/Modal'

const REPO = 'https://github.com/mirast03/schedule-widget'
const SCRIPTABLE_APP = 'https://apps.apple.com/app/scriptable/id1405459188'
/** Must match the script's name in Scriptable (ios-scriptable/src/main.ts). */
const SCRIPT_NAME = 'Schedule Widget'

/** iPads also report "Macintosh", but have touch. */
const touch = () => navigator.maxTouchPoints > 0
const isMac = () => /Macintosh|Mac OS X/.test(navigator.userAgent) && !touch()
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && touch())

export function WidgetsCard({ schedule }: { schedule: Schedule }) {
  const i = useI18n()
  const mac = isMac()
  const ios = isIOS()
  if (!mac && !ios) return null
  const empty = schedule.lessons.length === 0
  const code = () => encodeURIComponent(encodeCode(schedule))

  return (
    <section className="card">
      <h2>{i.t('widgets')}</h2>
      {mac && (
        <>
          <p className="muted card-hint">{i.t('sendToMacHint')}</p>
          <button
            className="btn primary wide"
            disabled={empty}
            // Handled by mac/Sources/App.swift (CFBundleURLSchemes: schedulewidget).
            onClick={() => (location.href = `schedulewidget://import?code=${code()}`)}
          >
            {i.t('sendToMac')}
          </button>
          <a className="help-link" href={`${REPO}#mac-widget`} target="_blank" rel="noreferrer">
            {i.t('howToInstall')} ↗
          </a>
        </>
      )}
      {ios && <IPhoneSteps disabled={empty} code={code} />}
    </section>
  )
}

function IPhoneSteps({ disabled, code }: { disabled: boolean; code: () => string }) {
  const i = useI18n()
  const { toast } = useDialogs()
  const [script, setScript] = useState<string>()
  const [manual, setManual] = useState(false)

  // Load the script ahead of the tap: iOS only allows copying right inside the tap.
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}schedule-widget.js`)
      .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
      .then(setScript)
      .catch(() => setScript(undefined))
  }, [])

  const copyScript = async () => {
    try {
      await navigator.clipboard.writeText(script!)
      toast(i.t('scriptCopied'))
    } catch {
      setManual(true)
    }
  }

  return (
    <ol className="steps">
      <li>
        <p>{i.t('iphoneStep1')}</p>
        <a className="help-link" href={SCRIPTABLE_APP} target="_blank" rel="noreferrer">
          {i.t('openAppStore')} ↗
        </a>
      </li>
      <li>
        <p>{i.t('iphoneStep2')}</p>
        <button className="btn wide" onClick={copyScript} disabled={!script}>
          {i.t('copyScript')}
        </button>
      </li>
      <li>
        <p>{i.t('iphoneStep3')}</p>
        <button
          className="btn primary wide"
          disabled={disabled}
          // Handled by ios-scriptable/src/main.ts (args.queryParameters.code).
          onClick={() => (location.href = `scriptable:///run/${encodeURIComponent(SCRIPT_NAME)}?code=${code()}`)}
        >
          {i.t('sendToIphone')}
        </button>
      </li>
      <li>
        <p>{i.t('iphoneStep4')}</p>
        <a className="help-link" href={`${REPO}#iphone-widget`} target="_blank" rel="noreferrer">
          {i.t('stepByStep')} ↗
        </a>
      </li>
      {manual && script && (
        <Modal title={i.t('copyScript')} onClose={() => setManual(false)}>
          <p className="muted">{i.t('scriptCopyFailed')}</p>
          <textarea className="code-box" readOnly value={script} rows={10} onFocus={(e) => e.currentTarget.select()} />
        </Modal>
      )}
    </ol>
  )
}
