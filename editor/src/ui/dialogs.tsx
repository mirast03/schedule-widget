// confirm() and toast() that look like the rest of the app.
import { useCallback, useRef, useState, type ReactNode } from 'react'
import { useI18n } from '../hooks'
import { DialogContext as Ctx, type ConfirmOptions } from './dialogContext'
import { Modal } from './Modal'

export function DialogProvider({ children }: { children: ReactNode }) {
  const i = useI18n()
  const [question, setQuestion] = useState<(ConfirmOptions & { resolve: (v: boolean) => void }) | null>(null)
  const [toastText, setToastText] = useState<{ text: string; key: number } | null>(null)
  const timer = useRef(0)

  const confirm = useCallback(
    (o: ConfirmOptions) => new Promise<boolean>((resolve) => setQuestion({ ...o, resolve })),
    [],
  )
  const toast = useCallback((text: string) => {
    clearTimeout(timer.current)
    setToastText({ text, key: Date.now() })
    timer.current = window.setTimeout(() => setToastText(null), 2600)
  }, [])

  const answer = (v: boolean) => {
    question?.resolve(v)
    setQuestion(null)
  }

  return (
    <Ctx.Provider value={{ confirm, toast }}>
      {children}
      {question && (
        <Modal
          small
          title={question.title}
          onClose={() => answer(false)}
          footer={
            <>
              <button className="btn" onClick={() => answer(false)}>
                {i.t('cancel')}
              </button>
              <button className={`btn ${question.danger ? 'danger-fill' : 'primary'}`} onClick={() => answer(true)} data-autofocus>
                {question.ok}
              </button>
            </>
          }
        >
          {question.text && <p className="muted">{question.text}</p>}
        </Modal>
      )}
      {toastText && (
        <div key={toastText.key} className="toast" role="status">
          {toastText.text}
        </div>
      )}
    </Ctx.Provider>
  )
}
