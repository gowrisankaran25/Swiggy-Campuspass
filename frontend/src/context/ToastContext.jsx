import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { cn } from '../lib/utils'

const ToastContext = createContext(null)

const ICONS = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
}

const TONES = {
  success: 'border-leaf-100 bg-white text-ink-900 [&_.toast-icon]:bg-leaf-50 [&_.toast-icon]:text-leaf-600',
  error: 'border-red-100 bg-white text-ink-900 [&_.toast-icon]:bg-red-50 [&_.toast-icon]:text-red-600',
  info: 'border-brand-100 bg-white text-ink-900 [&_.toast-icon]:bg-brand-50 [&_.toast-icon]:text-brand-600',
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const idRef = useRef(0)

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback((message, type = 'success', options = {}) => {
    const id = ++idRef.current
    const item = { id, message, type, title: options.title }
    setToasts((prev) => [...prev.slice(-3), item])
    window.setTimeout(() => dismiss(id), options.duration || 3800)
    return id
  }, [dismiss])

  const value = useMemo(() => ({ toast, dismiss }), [toast, dismiss])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 top-4 z-[130] flex flex-col items-center gap-2 px-3 sm:inset-x-auto sm:right-5 sm:items-end"
        aria-live="polite"
        aria-atomic="true"
      >
        {toasts.map((t) => {
          const Icon = ICONS[t.type] || Info
          return (
            <div
              key={t.id}
              role="status"
              className={cn(
                'pointer-events-auto flex w-full max-w-sm animate-scale-in items-start gap-3 rounded-2xl border px-3.5 py-3 shadow-card-hover',
                TONES[t.type] || TONES.info,
              )}
            >
              <span className="toast-icon mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl">
                <Icon size={17} strokeWidth={2.4} />
              </span>
              <div className="min-w-0 flex-1">
                {t.title && <p className="text-sm font-extrabold">{t.title}</p>}
                <p className="text-[13px] font-medium leading-snug text-ink-700">{t.message}</p>
              </div>
              <button
                onClick={() => dismiss(t.id)}
                className="rounded-lg p-1 text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
                aria-label="Dismiss notification"
              >
                <X size={15} />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
