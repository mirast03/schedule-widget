// A dialog: a bottom sheet on phones, a centered window on wider screens.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  /** Smaller dialog for questions. */
  small?: boolean
}

export function Modal({ title, onClose, children, footer, small }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  useLayoutEffect(() => {
    close.current = onClose
  })

  useEffect(() => {
    // Escape closes only the top dialog (a question can be open over a form).
    const onKey = (e: KeyboardEvent) => {
      const dialogs = document.querySelectorAll('.modal')
      if (e.key === 'Escape' && dialogs[dialogs.length - 1] === ref.current) close.current()
    }
    document.addEventListener('keydown', onKey)
    document.body.classList.add('no-scroll')
    // Focus the first field, or the dialog itself, for keyboard users.
    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus], input, textarea, select')
    ;(first ?? ref.current)?.focus({ preventScroll: true })
    return () => {
      document.removeEventListener('keydown', onKey)
      // Effects clean up after React removed the node, so only other open dialogs remain.
      if (!document.querySelector('.modal-backdrop')) document.body.classList.remove('no-scroll')
    }
  }, [])

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal${small ? ' small' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <h2 className="modal-title">{title}</h2>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  )
}
