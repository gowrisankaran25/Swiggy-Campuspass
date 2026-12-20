import { Link } from 'react-router-dom'
import { BadgePercent, Clock, MapPin, Sparkles, Star, StarHalf } from 'lucide-react'
import { cn, inr } from '../lib/utils'

function Stars({ rating = 0 }) {
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-500">
      {[1, 2, 3, 4, 5].map((i) => {
        if (rating >= i - 2 + 0.25) return <Star key={i} size={12} fill="currentColor" strokeWidth={0} />
        if (rating >= i - 0.75) return <StarHalf key={i} size={12} fill="currentColor" strokeWidth={0} />
        return <Star key={i} size={12} className="text-ink-200" fill="currentColor" strokeWidth={0} />
      })}
    </span>
  )
}

export default function RestaurantCard({ restaurant, passPercent = 0, className, compact = false }) {
  const r = restaurant
  return (
    <Link
      to={`/restaurants/${r.id}`}
      className={cn(
        'group flex flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-soft transition-all duration-300 hover:-translate-y-1.5 hover:border-brand-100 hover:shadow-card-hover',
        className,
      )}
    >
      <div className={cn('relative overflow-hidden bg-ink-100', compact ? 'aspect-[16/9]' : 'aspect-[16/10]')}>
        <img
          src={r.image}
          alt={r.name}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.07]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-950/75 via-ink-950/5 to-transparent" />

        {passPercent > 0 && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-brand-500 px-2.5 py-1 text-[11px] font-extrabold text-white shadow-glow">
            <Sparkles size={11} /> Extra {passPercent}% off with Pass
          </span>
        )}
        {!(passPercent > 0) && r.is_promo && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-brand-700 shadow-sm backdrop-blur">
            <BadgePercent size={12} /> Student favourite
          </span>
        )}

        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-ink-900 shadow-md">
          <Star size={12} className="text-leaf-600" fill="currentColor" strokeWidth={0} />
          {Number(r.rating).toFixed(1)}
          <span className="font-semibold text-ink-400">({r.rating_count > 999 ? `${(r.rating_count / 1000).toFixed(1)}k` : r.rating_count})</span>
        </span>
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-ink-950/65 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
          <Clock size={12} /> {r.delivery_time} mins
        </span>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="truncate text-[16px] font-extrabold tracking-tight text-ink-900">{r.name}</h3>
          <span className="mt-0.5 shrink-0 rounded-lg bg-leaf-50 px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-leaf-700">
            {r.price_for_two ? `₹${Math.round(r.price_for_two / 2)}/meal` : 'Value'}
          </span>
        </div>
        <p className="mt-1 truncate text-[13px] font-semibold text-ink-500">{r.cuisines?.slice(0, 2).join(' · ') || r.cuisine}</p>
        <div className="mt-2 flex items-center gap-1 text-xs font-semibold text-ink-400">
          <MapPin size={12} /> {r.area} · {r.distance} km
          <span className="ml-auto inline-flex items-center gap-1">
            <Stars rating={r.rating} />
          </span>
        </div>

        {r.discount_text && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs font-bold text-brand-800">
            <BadgePercent size={14} className="shrink-0 text-brand-600" />
            <span className="truncate">
              {r.discount_text}
              {passPercent > 0 ? ` + ${passPercent}% with Pass` : ''}
            </span>
          </div>
        )}

        {!compact && r.tags?.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {r.tags.slice(0, 3).map((t) => (
              <span key={t} className="rounded-full bg-ink-50 px-2.5 py-1 text-[10.5px] font-bold text-ink-500">
                {t}
              </span>
            ))}
          </div>
        )}
      </div>
    </Link>
  )
}

export function RestaurantCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-3xl border border-ink-100 bg-white p-0 shadow-soft">
      <div className="skeleton aspect-[16/10] rounded-none" />
      <div className="space-y-2.5 p-4">
        <div className="skeleton h-5 w-2/3 rounded-lg" />
        <div className="skeleton h-3.5 w-1/2 rounded-lg" />
        <div className="skeleton h-8 w-full rounded-xl" />
      </div>
    </div>
  )
}
