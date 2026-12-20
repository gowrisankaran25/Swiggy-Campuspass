import { cn } from '../lib/utils'

const TONES = {
  brand: 'bg-brand-50 text-brand-600',
  green: 'bg-leaf-50 text-leaf-600',
  dark: 'bg-ink-100 text-ink-800',
  blue: 'bg-sky-50 text-sky-600',
  purple: 'bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 text-amber-600',
  rose: 'bg-rose-50 text-rose-600',
}

export default function StatCard({ icon: Icon, label, value, hint, tone = 'brand', trend, className, onClick }) {
  const Wrapper = onClick ? 'button' : 'div'
  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'card flex w-full items-start gap-3.5 p-4 text-left sm:p-5',
        onClick && 'transition hover:-translate-y-0.5 hover:shadow-card-hover',
        className,
      )}
    >
      {Icon && (
        <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl', TONES[tone] || TONES.brand)}>
          <Icon size={20} strokeWidth={2.2} />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-[11.5px] font-bold uppercase tracking-[0.1em] text-ink-400">{label}</p>
        <p className="mt-1 truncate text-[22px] font-extrabold leading-tight tracking-tight text-ink-900 sm:text-2xl">{value}</p>
        {(hint || trend) && (
          <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink-500">
            {trend && (
              <span className={cn('rounded-full px-1.5 py-0.5 text-[10.5px] font-extrabold', trend.positive ? 'bg-leaf-50 text-leaf-700' : 'bg-red-50 text-red-600')}>
                {trend.label}
              </span>
            )}
            {hint}
          </p>
        )}
      </div>
    </Wrapper>
  )
}
