import { useEffect, useId, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Loader2,
  RefreshCw,
  X,
} from 'lucide-react'
import { cn, copyText, ORDER_STATUS } from '../lib/utils'
import { useToast } from '../context/ToastContext'

/* ------------------------------------------------------------------ Buttons */
const VARIANTS = {
  primary: 'btn-primary',
  dark: 'btn-dark',
  secondary: 'btn-secondary',
  outline: 'btn-outline',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
}
const SIZES = { sm: 'btn-sm', md: 'btn-md', lg: 'btn-lg' }

export function buttonCls(variant = 'primary', size = 'md', className = '') {
  return cn('btn', VARIANTS[variant] || VARIANTS.primary, SIZES[size] || SIZES.md, className)
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  loading = false,
  disabled,
  type = 'button',
  ...rest
}) {
  return (
    <button
      type={type}
      className={buttonCls(variant, size, className)}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  )
}

export function IconButton({ children, className, label, ...rest }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex h-10 w-10 items-center justify-center rounded-full text-ink-600 transition hover:bg-ink-100 hover:text-ink-900 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ Loaders */
export function Spinner({ size = 18, className }) {
  return <Loader2 size={size} className={cn('animate-spin', className)} />
}

export function PageLoader({ label = 'Loading your campus kitchen…' }) {
  return (
    <div className="flex min-h-[52vh] flex-col items-center justify-center gap-3 text-center">
      <div className="grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Loader2 size={26} className="animate-spin" />
      </div>
      <p className="text-sm font-semibold text-ink-500">{label}</p>
    </div>
  )
}

export function Skeleton({ className }) {
  return <div className={cn('skeleton', className)} />
}

/* ------------------------------------------------------------------ Inputs */
export function Input({ label, error, hint, icon: Icon, rightElement, className, containerClassName, id, ...rest }) {
  const autoId = useId()
  const inputId = id || autoId
  return (
    <div className={containerClassName}>
      {label && (
        <label htmlFor={inputId} className="label">
          {label}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400">
            <Icon size={17} />
          </span>
        )}
        <input
          id={inputId}
          className={cn('input', Icon && 'pl-11', rightElement && 'pr-12', error && 'input-error', className)}
          aria-invalid={Boolean(error)}
          {...rest}
        />
        {rightElement && <div className="absolute right-2 top-1/2 -translate-y-1/2">{rightElement}</div>}
      </div>
      {error ? (
        <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs font-medium text-ink-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Select({ label, error, hint, children, className, containerClassName, id, ...rest }) {
  const autoId = useId()
  const selectId = id || autoId
  return (
    <div className={containerClassName}>
      {label && (
        <label htmlFor={selectId} className="label">
          {label}
        </label>
      )}
      <select
        id={selectId}
        className={cn('input appearance-none bg-[length:16px] bg-[right_1rem_center] bg-no-repeat pr-10', error && 'input-error', className)}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%237B746D' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")",
        }}
        aria-invalid={Boolean(error)}
        {...rest}
      >
        {children}
      </select>
      {error ? (
        <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs font-medium text-ink-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Textarea({ label, error, hint, className, containerClassName, id, rows = 3, ...rest }) {
  const autoId = useId()
  const areaId = id || autoId
  return (
    <div className={containerClassName}>
      {label && (
        <label htmlFor={areaId} className="label">
          {label}
        </label>
      )}
      <textarea
        id={areaId}
        rows={rows}
        className={cn('input resize-none leading-relaxed', error && 'input-error', className)}
        {...rest}
      />
      {error ? (
        <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p>
      ) : hint ? (
        <p className="mt-1.5 text-xs font-medium text-ink-500">{hint}</p>
      ) : null}
    </div>
  )
}

export function Toggle({ checked, onChange, label, description, disabled = false, className }) {
  return (
    <label className={cn('flex cursor-pointer items-center justify-between gap-4', disabled && 'cursor-not-allowed opacity-60', className)}>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-sm font-bold text-ink-800">{label}</span>}
          {description && <span className="mt-0.5 block text-xs font-medium text-ink-500">{description}</span>}
        </span>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label || 'Toggle'}
        disabled={disabled}
        onClick={() => onChange?.(!checked)}
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200',
          checked ? 'bg-brand-500' : 'bg-ink-200',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-200',
            checked ? 'left-[22px]' : 'left-0.5',
          )}
        />
      </button>
    </label>
  )
}

/* ------------------------------------------------------------------ Misc atoms */
export function VegMark({ isVeg = true, size = 'md', className }) {
  const dim = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'
  const dot = size === 'sm' ? 'h-1.5 w-1.5' : 'h-2 w-2'
  return (
    <span
      title={isVeg ? 'Vegetarian' : 'Non-vegetarian'}
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-[4px] border-[1.5px] bg-white',
        isVeg ? 'border-leaf-500' : 'border-red-500',
        dim,
        className,
      )}
    >
      <span className={cn('rounded-full', isVeg ? 'bg-leaf-500' : 'bg-red-500', dot)} />
    </span>
  )
}

const AVATAR_SIZES = {
  xs: 'h-6 w-6 text-[9px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
  '2xl': 'h-20 w-20 text-2xl',
}

export function Avatar({ initials, color = '#FC8019', size = 'md', className, ring = false }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-extrabold tracking-wide text-white',
        AVATAR_SIZES[size] || AVATAR_SIZES.md,
        ring && 'ring-2 ring-white',
        className,
      )}
      style={{ backgroundColor: color || '#FC8019' }}
      aria-hidden="true"
    >
      {initials}
    </span>
  )
}

export function ProgressBar({ value = 0, className, barClassName = 'bg-brand-500' }) {
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-ink-100', className)}>
      <div
        className={cn('h-full rounded-full transition-all duration-700 ease-out', barClassName)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  )
}

export function CountBadge({ count, className }) {
  if (!count) return null
  return (
    <span className={cn('inline-flex min-w-[18px] items-center justify-center rounded-full bg-brand-500 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-white', className)}>
      {count > 99 ? '99+' : count}
    </span>
  )
}

export function CopyButton({ text, label, toastText = 'Copied to clipboard!', className, variant = 'outline', size = 'sm' }) {
  const [copied, setCopied] = useState(false)
  const { toast } = useToast()
  const onCopy = async () => {
    const ok = await copyText(text)
    if (ok) {
      setCopied(true)
      toast(toastText, 'success')
      window.setTimeout(() => setCopied(false), 1800)
    } else {
      toast('Could not copy automatically. Please copy it manually.', 'error')
    }
  }
  return (
    <button type="button" onClick={onCopy} className={buttonCls(variant, size, className)}>
      {copied ? <Check size={14} /> : <Copy size={14} />}
      {label && <span>{copied ? 'Copied!' : label}</span>}
    </button>
  )
}

export function StatusPill({ status, className }) {
  const meta = ORDER_STATUS[status] || { label: status, tone: 'bg-ink-100 text-ink-700 ring-ink-200' }
  return (
    <span className={cn('badge ring-1 ring-inset', meta.tone, className)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {meta.label}
    </span>
  )
}

/* ------------------------------------------------------------------ Modal */
const MODAL_SIZES = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-lg',
  lg: 'sm:max-w-2xl',
  xl: 'sm:max-w-4xl',
}

export function Modal({ open, onClose, title, subtitle, children, footer, size = 'md', className, hideHeader = false }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.()
    }
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [open, onClose])

  if (!open) return null

  return createPortal(
    <div className="fixed inset-0 z-[110] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 animate-fade-in bg-ink-950/55 backdrop-blur-[3px]" onClick={onClose} />
      <div
        className={cn(
          'relative flex max-h-[92vh] w-full animate-scale-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl',
          MODAL_SIZES[size] || MODAL_SIZES.md,
          className,
        )}
      >
        {hideHeader && !(title || subtitle) && (
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-20 grid h-9 w-9 place-items-center rounded-full bg-white/95 text-ink-600 shadow-card ring-1 ring-inset ring-ink-100 transition hover:bg-white hover:text-ink-900"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        )}
        {!hideHeader && (title || subtitle) && (
          <div className="flex items-start justify-between gap-4 border-b border-ink-100 px-5 py-4 sm:px-6 sm:py-5">
            <div className="min-w-0">
              {title && <h3 className="text-lg font-extrabold tracking-tight text-ink-900 sm:text-xl">{title}</h3>}
              {subtitle && <p className="mt-1 text-sm font-medium leading-relaxed text-ink-500">{subtitle}</p>}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-900"
              aria-label="Close dialog"
            >
              <X size={18} />
            </button>
          </div>
        )}
        <div className="thin-scrollbar flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
        {footer && <div className="border-t border-ink-100 bg-ink-50/60 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}

/* ------------------------------------------------------------------ States */
export function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-3xl border border-dashed border-ink-200 bg-white/60 px-6 py-12 text-center', className)}>
      {Icon && (
        <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
          <Icon size={26} />
        </span>
      )}
      <h3 className="text-base font-extrabold text-ink-900">{title}</h3>
      {description && <p className="mt-1.5 max-w-sm text-sm font-medium leading-relaxed text-ink-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorState({ title = 'We couldn’t load this', message, onRetry, retryLabel = 'Try again' }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-red-100 bg-red-50/50 px-6 py-12 text-center">
      <span className="mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-red-100 text-red-600">
        <AlertTriangle size={26} />
      </span>
      <h3 className="text-base font-extrabold text-ink-900">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm font-medium leading-relaxed text-ink-600">{message || 'Please try again in a moment.'}</p>
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          <RefreshCw size={14} /> {retryLabel}
        </Button>
      )}
    </div>
  )
}

export function InlineNote({ children, tone = 'info', className }) {
  const Icon = tone === 'warn' ? AlertTriangle : tone === 'success' ? CheckCircle2 : Info
  const tones = {
    info: 'bg-brand-50 text-brand-800 ring-brand-100 [&_.note-icon]:bg-brand-100 [&_.note-icon]:text-brand-700',
    warn: 'bg-amber-50 text-amber-900 ring-amber-100 [&_.note-icon]:bg-amber-100 [&_.note-icon]:text-amber-700',
    success: 'bg-leaf-50 text-leaf-700 ring-leaf-100 [&_.note-icon]:bg-leaf-100 [&_.note-icon]:text-leaf-700',
  }
  return (
    <div className={cn('flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs font-semibold leading-relaxed ring-1 ring-inset', tones[tone], className)}>
      <span className="note-icon mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full">
        <Icon size={12} strokeWidth={2.6} />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}

export function SpicyMeter({ level = 0, className }) {
  if (!level) return null
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} title={`Spice level ${level}/3`}>
      {Array.from({ length: level }).map((_, i) => (
        <span key={i} className="text-[11px] leading-none">🌶️</span>
      ))}
    </span>
  )
}
