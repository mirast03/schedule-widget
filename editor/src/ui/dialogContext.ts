import { createContext, useContext } from 'react'

export interface ConfirmOptions {
  title: string
  text?: string
  ok: string
  danger?: boolean
}

interface Dialogs {
  confirm: (o: ConfirmOptions) => Promise<boolean>
  toast: (message: string) => void
}

export const DialogContext = createContext<Dialogs>({ confirm: async () => false, toast: () => {} })
export const useDialogs = () => useContext(DialogContext)
