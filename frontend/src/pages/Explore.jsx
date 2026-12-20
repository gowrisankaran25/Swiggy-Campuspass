import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  BadgePercent,
  Check,
  Filter,
  Leaf,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  X,
} from 'lucide-react'
import RestaurantCard, { RestaurantCardSkeleton } from '../components/RestaurantCard'
import { Button, CopyButton, EmptyState, ErrorState, Select, Toggle } from '../components/UI'
import { useMeta } from '../hooks/useMeta'
import { useAuth } from '../context/AuthContext'
import api, { getErrorMessage } from '../services/api'
import { cn, inr } from '../lib/utils'

const SORTS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Top rated' },
  { value: 'delivery', label: 'Fastest delivery' },
  { value: 'price_low', label: 'Price: low to high' },
  { value: 'price_high', label: 'Price: high to low' },
  { value: 'popular', label: 'Most popular' },
]

const CATEGORY_ICONS = {
  All: '🍽️',
  'South Indian': '🥘',
  'North Indian': '🍛',
  Burgers: '🍔',
  Pizza: '🍕',
  Healthy: '🥗',
  Chinese: '🍜',
  Rolls: '🌯',
  Cafe: '☕',
  Biryani: '🍚',
  Desserts: '🍰',
}

export default function Explore() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { meta } = useMeta()
  const { subscription } = useAuth()
  const [data, setData] = useState(null)
  const [deals, setDeals] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [searchInput, setSearchInput] = useState(searchParams.get('q') || '')
  const [showFilters, setShowFilters] = useState(false)
  const requestIdRef = useRef(0)
  const queuedRef = useRef(null)

  const q = searchParams.get('q') || ''
  const category = searchParams.get('category') || 'All'
  const sort = searchParams.get('sort') || 'recommended'
  const veg = searchParams.get('veg') === '1'
  const offers = searchParams.get('offers') === '1'
  const maxPrice = searchParams.get('max_price') || ''
  const minRating = searchParams.get('min_rating') || ''

  const updateParams = useCallback(
    (patch, { replace = false } = {}) => {
      const next = new URLSearchParams(searchParams)
      Object.entries(patch).forEach(([key, value]) => {
        if (value === '' || value === null || value === undefined || value === 'All' || value === 'recommended' || value === false) {
          next.delete(key)
        } else {
          next.set(key, value === true ? '1' : String(value))
        }
      })
      setSearchParams(next, { replace })
    },
    [searchParams, setSearchParams],
  )

  // Sync the input when the URL changes externally (navbar search, landing search, back button).
  useEffect(() => {
    setSearchInput(q)
  }, [q])

  // Debounced search-as-you-type.
  useEffect(() => {
    const handle = window.setTimeout(() => {
      if (searchInput.trim() !== q) updateParams({ q: searchInput.trim() }, { replace: true })
    }, 380)
    return () => window.clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput])

  const fetchRestaurants = useCallback(async () => {
    const id = ++requestIdRef.current
    setLoading(true)
    setError('')
    const params = {}
    if (q) params.search = q
    if (category !== 'All') params.category = category
    if (sort !== 'recommended') params.sort = sort
    if (veg) params.veg = 'true'
    if (offers) params.offers = 'true'
    if (maxPrice) params.max_price = maxPrice
    if (minRating) params.min_rating = minRating
    try {
      const res = await api.get('/restaurants', { params })
      if (id === requestIdRef.current) setData(res.data)
    } catch (err) {
      if (id === requestIdRef.current) setError(getErrorMessage(err, 'Could not load restaurants.'))
    } finally {
      if (id === requestIdRef.current) setLoading(false)
    }
  }, [q, category, sort, veg, offers, maxPrice, minRating])

  useEffect(() => {
    fetchRestaurants()
  }, [fetchRestaurants])

  useEffect(() => {
    api.get('/deals').then((res) => setDeals(res.data.deals || [])).catch(() => {})
  }, [])

  useEffect(() => {
    queuedRef.current?.()
    queuedRef.current = null
  }, [data])

  const resetAll = () => {
    setSearchInput('')
    setSearchParams({}, { replace: true })
  }

  const activeFilterCount = [category !== 'All', veg, offers, Boolean(maxPrice), Boolean(minRating), sort !== 'recommended'].filter(Boolean).length
  const categories = useMemo(() => ['All', ...(meta.cuisines || [])], [meta.cuisines])
  const restaurants = data?.restaurants || []

  return (
    <div className="space-y-6">
      {/* Header + search */}
      <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.08]" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-brand-300">
            <Store size={12} /> 8 campus kitchens · Guindy & nearby
          </span>
          <h1 className="mt-3 text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[36px]">What are you eating today?</h1>
          <p className="mt-1.5 max-w-xl text-sm font-medium text-ink-300">
            Every kitchen below gives verified students an exclusive discount. Your {subscription?.status === 'active' ? subscription.plan.name : 'CampusPass'} savings stack on top at checkout.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              updateParams({ q: searchInput.trim() })
            }}
            className="mt-5 flex max-w-2xl items-center gap-2 rounded-full bg-white p-1.5 pl-4 shadow-card"
          >
            <Search size={18} className="shrink-0 text-ink-400" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search dishes, cuisines or restaurants…"
              className="h-10 min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink-900 placeholder:font-medium placeholder:text-ink-400 focus:outline-none"
              aria-label="Search restaurants and dishes"
            />
            {searchInput && (
              <button type="button" onClick={() => setSearchInput('')} className="grid h-8 w-8 place-items-center rounded-full text-ink-400 hover:bg-ink-100" aria-label="Clear search">
                <X size={15} />
              </button>
            )}
            <button type="submit" className="btn btn-primary btn-sm px-4">
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Category chips */}
      <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {categories.map((c) => {
          const active = category === c
          return (
            <button
              key={c}
              type="button"
              onClick={() => updateParams({ category: c === 'All' ? '' : c })}
              className={cn(
                'chip shrink-0 gap-1.5 px-4 py-2.5 text-[12.5px] ring-1 ring-inset transition',
                active ? 'bg-ink-900 text-white ring-ink-900 shadow-sm' : 'bg-white text-ink-600 ring-ink-200 hover:border-brand-200 hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200',
              )}
            >
              <span aria-hidden="true">{CATEGORY_ICONS[c] || '🍴'}</span>
              {c}
            </button>
          )
        })}
      </div>

      {/* Deals strip */}
      {deals.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
              <BadgePercent size={16} className="text-brand-500" /> Available coupons
            </h2>
            <span className="text-xs font-semibold text-ink-400">Apply at checkout</span>
          </div>
          <div className="no-scrollbar -mx-1 flex gap-3 overflow-x-auto px-1 pb-2">
            {deals.map((d) => (
              <div key={d.id} className="flex w-[290px] shrink-0 items-center gap-3 rounded-2xl border border-dashed border-brand-200 bg-white p-3 shadow-soft sm:w-[320px]">
                <img src={d.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-extrabold text-ink-900">{d.title}</p>
                  <p className="truncate text-[11.5px] font-semibold text-ink-500">{d.subtitle}</p>
                  <p className="mt-0.5 truncate text-[10.5px] font-bold text-brand-600">{d.restaurant_name || 'All campuses'}</p>
                </div>
                <CopyButton text={d.code} label={d.code} className="shrink-0 border-dashed font-mono" toastText={`Coupon ${d.code} copied — apply it at checkout.`} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Toolbar */}
      <div className="card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-extrabold text-ink-900">
              {loading && !data ? 'Finding kitchens…' : `${restaurants.length} kitchen${restaurants.length === 1 ? '' : 's'} found`}
            </h2>
            {q && (
              <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[11.5px] font-bold text-brand-700">
                “{q}”
                <button type="button" onClick={() => updateParams({ q: '' })} aria-label="Remove search filter">
                  <X size={12} />
                </button>
              </span>
            )}
            {data?.applied_pass && (
              <span className="hidden items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[11.5px] font-bold text-violet-700 sm:inline-flex">
                <Sparkles size={12} /> {data.applied_pass} pass active
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className={cn(
                'btn btn-sm gap-1.5',
                showFilters || activeFilterCount > 0 ? 'btn-secondary' : 'btn-outline',
              )}
            >
              <SlidersHorizontal size={14} /> Filters
              {activeFilterCount > 0 && <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-extrabold text-white">{activeFilterCount}</span>}
            </button>
            <div className="flex items-center gap-2">
              <span className="hidden text-xs font-bold text-ink-400 sm:inline">Sort by</span>
              <Select value={sort} onChange={(e) => updateParams({ sort: e.target.value })} containerClassName="w-[168px]" className="py-2 pl-3.5 text-xs">
                {SORTS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </div>

        {showFilters && (
          <div className="mt-4 grid animate-fade-in gap-4 border-t border-ink-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex flex-col justify-center gap-3 rounded-2xl bg-ink-50/70 p-3.5">
              <Toggle checked={veg} onChange={(v) => updateParams({ veg: v })} label="Pure veg kitchens" description="Only 100% vegetarian restaurants" />
              <div className="h-px bg-ink-100" />
              <Toggle checked={offers} onChange={(v) => updateParams({ offers: v })} label="Has live offers" description="Restaurants with active coupons" />
            </div>
            <Select
              label="Max price for two"
              value={maxPrice}
              onChange={(e) => updateParams({ max_price: e.target.value })}
              className="py-2.5 text-[13px]"
            >
              <option value="">Any price</option>
              <option value="250">Under ₹250</option>
              <option value="350">Under ₹350</option>
              <option value="450">Under ₹450</option>
              <option value="600">Under ₹600</option>
            </Select>
            <Select
              label="Minimum rating"
              value={minRating}
              onChange={(e) => updateParams({ min_rating: e.target.value })}
              className="py-2.5 text-[13px]"
            >
              <option value="">Any rating</option>
              <option value="4.3">4.3★ & above</option>
              <option value="4.5">4.5★ & above</option>
              <option value="4.6">4.6★ & above</option>
            </Select>
            <div className="flex items-end">
              <Button variant="outline" size="md" className="w-full" onClick={resetAll} disabled={activeFilterCount === 0 && !q}>
                <RotateCcw size={14} /> Reset all filters
              </Button>
            </div>
          </div>
        )}

        {activeFilterCount > 0 && !showFilters && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-ink-100 pt-3">
            {category !== 'All' && <FilterChip label={category} onRemove={() => updateParams({ category: '' })} />}
            {veg && <FilterChip label="Pure veg" icon={Leaf} onRemove={() => updateParams({ veg: false })} />}
            {offers && <FilterChip label="Has offers" icon={BadgePercent} onRemove={() => updateParams({ offers: false })} />}
            {maxPrice && <FilterChip label={`Under ${inr(Number(maxPrice))} for two`} onRemove={() => updateParams({ max_price: '' })} />}
            {minRating && <FilterChip label={`${minRating}★ & above`} icon={Star} onRemove={() => updateParams({ min_rating: '' })} />}
            {sort !== 'recommended' && <FilterChip label={SORTS.find((s) => s.value === sort)?.label || sort} icon={Filter} onRemove={() => updateParams({ sort: '' })} />}
            <button type="button" onClick={resetAll} className="text-[11.5px] font-extrabold text-brand-600 underline-offset-2 hover:underline">
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      {error ? (
        <ErrorState message={error} onRetry={fetchRestaurants} />
      ) : loading && !data ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <RestaurantCardSkeleton key={i} />
          ))}
        </div>
      ) : restaurants.length === 0 ? (
        <EmptyState
          icon={Search}
          title="No kitchens match those filters"
          description="Try a different dish, clear a filter, or widen your price range. Campus kitchens are waiting."
          action={
            <Button onClick={resetAll}>
              <RotateCcw size={15} /> Clear search & filters
            </Button>
          }
        />
      ) : (
        <div className={cn('grid gap-5 transition-opacity sm:grid-cols-2 xl:grid-cols-3', loading && 'opacity-60')}>
          {restaurants.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} passPercent={r.pass_extra_percent || 0} />
          ))}
        </div>
      )}

      {deals.length > 0 && (
        <div className="rounded-3xl border border-ink-100 bg-white p-5 text-center">
          <p className="text-xs font-semibold text-ink-500">
            <Check size={13} className="mr-1 inline text-leaf-600" />
            Student discount, CampusPass discount, coupons and reward points all stack automatically at checkout.
          </p>
        </div>
      )}
    </div>
  )
}

function FilterChip({ label, onRemove, icon: Icon }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-[11.5px] font-bold text-brand-800 ring-1 ring-inset ring-brand-100">
      {Icon && <Icon size={12} />}
      {label}
      <button type="button" onClick={onRemove} className="rounded-full p-0.5 transition hover:bg-brand-200" aria-label={`Remove ${label} filter`}>
        <X size={11} />
      </button>
    </span>
  )
}
