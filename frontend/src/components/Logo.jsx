import { Link } from 'react-router-dom'
import { cn } from '../lib/utils'

export function LogoMark({ size = 40, className }) {
  return (
    <span
      className={cn('inline-grid shrink-0 place-items-center rounded-[30%] bg-gradient-to-br from-brand-400 via-brand-500 to-brand-600 text-white shadow-[0_8px_18px_-8px_rgba(252,128,25,0.9)]', className)}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 32 32" width={size * 0.62} height={size * 0.62} fill="none">
        <path d="M5 15.5h22c0 6.4-4.9 11.5-11 11.5S5 21.9 5 15.5Z" fill="currentColor" />
        <path d="M9.5 28h13" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M12.5 11.5c0-2 1.6-2.2 1.6-4.2M17.3 11.5c0-2 1.6-2.2 1.6-4.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="m20.2 15.5 3.9-3.6 3.4 2.4" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}

export default function Logo({ to = '/', size = 40, variant = 'dark', compact = false, className }) {
  const light = variant === 'light'
  return (
    <Link to={to} className={cn('group inline-flex items-center gap-2.5', className)} aria-label="Swiggy CampusPass home">
      <LogoMark size={size} className="transition-transform duration-300 group-hover:-rotate-6" />
      {!compact && (
        <span className="leading-none">
          <span className={cn('block text-[10px] font-extrabold uppercase tracking-[0.22em]', light ? 'text-brand-300' : 'text-brand-600')}>
            Swiggy
          </span>
          <span className={cn('mt-1 block text-[19px] font-extrabold tracking-[-0.03em]', light ? 'text-white' : 'text-ink-900')}>
            Campus<span className="text-brand-500">Pass</span>
          </span>
        </span>
      )}
    </Link>
  )
}
