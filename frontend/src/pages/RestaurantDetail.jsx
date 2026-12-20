import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BadgePercent,
  Bike,
  Check,
  ChevronRight,
  Clock,
  Croissant,
  Flame,
  Leaf,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { Button, CopyButton, EmptyState, ErrorState, InlineNote, Modal, Skeleton, SpicyMeter, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { cn, inr } from '../lib/utils'

function QtyStepper({ qty, onDec, onInc, size = 'sm' }) {
  return (
    <div className={cn('inline-flex items-center rounded-full border border-brand-200 bg-white', size === 'lg' ? 'h-11' : 'h-9')}>
      <button type="button" onClick={onDec} className="grid h-full w-9 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50" aria-label="Decrease quantity">
        <Minus size={14} strokeWidth={3} />
      </button>
      <span className="w-7 text-center text-sm font-extrabold text-ink-900">{qty}</span>
      <button type="button" onClick={onInc} className="grid h-full w-9 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50" aria-label="Increase quantity">
        <Plus size={14} strokeWidth={3} />
      </button>
    </div>
  )
}

function ItemModal({ item, restaurant, qty, onAdd, onClose }) {
  const [localQty, setLocalQty] = useState(1)
  useEffect(() => setLocalQty(1), [item?.id])
  if (!item) return null
  const passPrice = restaurant.active_pass_percent
    ? Math.round(item.price * (1 - (restaurant.student_discount_percent + restaurant.active_pass_percent) / 100))
    : null

  return (
    <Modal open onClose={onClose} size="lg" className="sm:max-w-3xl">
      <div className="-m-5 sm:-m-6">
        <div className="relative h-56 overflow-hidden sm:h-72">
          <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent" />
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-white/95 text-ink-700 shadow-card transition hover:bg-white"
            aria-label="Close item details"
          >
            <X size={18} />
          </button>
          <div className="absolute bottom-4 left-5 flex flex-wrap items-center gap-2">
            {item.is_bestseller && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-ink-950">
                <Flame size={11} /> Bestseller
              </span>
            )}
            {item.tags?.slice(0, 3).map((t) => (
              <span key={t} className="rounded-full bg-white/15 px-2.5 py-1 text-[10.5px] font-bold capitalize text-white backdrop-blur">
                #{t.replace(/-/g, ' ')}
              </span>
            ))}
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <VegMark isVeg={item.is_veg} />
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-ink-400">{item.category}</span>
                <SpicyMeter level={item.spice_level} />
              </div>
              <h3 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-ink-950">{item.name}</h3>
              <p className="mt-1.5 text-sm font-medium leading-relaxed text-ink-600">{item.description}</p>
            </div>
            <div className="shrink-0 text-right">
              <p className="text-2xl font-extrabold tracking-tight text-ink-950">{inr(item.price)}</p>
              {item.mrp > item.price && <p className="text-xs font-bold text-ink-400 line-through">{inr(item.mrp)}</p>}
              {passPrice && passPrice < item.price && <p className="mt-0.5 text-[11px] font-extrabold text-leaf-600">≈ {inr(passPrice)} with pass</p>}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-4 gap-2.5">
            {[
              { label: 'Protein', value: `${item.protein}g`, icon: '💪' },
              { label: 'Calories', value: item.calories, icon: '🔥' },
              { label: 'Rating', value: `${Number(item.rating).toFixed(1)}★`, icon: '⭐' },
              { label: 'Protein / ₹100', value: `${Math.round((item.protein / item.price) * 100)}g`, icon: '📈' },
            ].map((m) => (
              <div key={m.label} className="rounded-2xl bg-ink-50 px-3 py-3 text-center">
                <p className="text-base leading-none">{m.icon}</p>
                <p className="mt-1.5 text-sm font-extrabold text-ink-900">{m.value}</p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">{m.label}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex flex-col gap-3 rounded-2xl bg-brand-50/70 p-4 ring-1 ring-inset ring-brand-100 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs font-semibold leading-relaxed text-brand-900">
              <p className="font-extrabold">{restaurant.name} · {restaurant.delivery_time} mins</p>
              <p className="text-brand-800/80">
                {restaurant.student_discount_percent}% student discount{restaurant.active_pass_percent ? ` + ${restaurant.active_pass_percent}% ${restaurant.active_pass_plan} pass` : ''} applied at checkout.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <QtyStepper qty={localQty} size="lg" onDec={() => setLocalQty((q) => Math.max(1, q - 1))} onInc={() => setLocalQty((q) => Math.min(20, q + 1))} />
              <Button
                size="lg"
                onClick={() => {
                  onAdd(item, localQty)
                  onClose()
                }}
              >
                Add {localQty} · {inr(item.price * localQty)}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function MenuItemRow({ item, qty, onAdd, onInc, onDec, onOpen }) {
  if (!item.is_available) {
    return (
      <div className="flex gap-4 rounded-3xl border border-ink-100 bg-ink-50/50 p-4 opacity-70">
        <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-28 sm:w-28">
          <img src={item.image} alt={item.name} className="h-full w-full object-cover grayscale" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-extrabold text-ink-700">{item.name}</p>
          <p className="mt-1 line-clamp-2 text-xs font-medium text-ink-500">{item.description}</p>
          <span className="mt-2 inline-flex rounded-full bg-ink-200 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-ink-600">Sold out today</span>
        </div>
      </div>
    )
  }

  return (
    <article className="group flex gap-4 rounded-3xl border border-ink-100 bg-white p-4 transition duration-200 hover:border-brand-200 hover:shadow-card">
      <button type="button" onClick={() => onOpen(item)} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl sm:h-32 sm:w-32" aria-label={`View ${item.name}`}>
        <img src={item.image} alt={item.name} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        {item.is_bestseller && (
          <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-ink-950 shadow-sm">
            <Flame size={9} /> Bestseller
          </span>
        )}
      </button>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <VegMark isVeg={item.is_veg} size="sm" />
              {item.is_vegan && <span className="rounded-full bg-leaf-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-leaf-700">Vegan</span>}
              <SpicyMeter level={item.spice_level} />
            </div>
            <button type="button" onClick={() => onOpen(item)} className="mt-1 block text-left">
              <h3 className="text-[15px] font-extrabold leading-snug tracking-tight text-ink-900 transition group-hover:text-brand-700">{item.name}</h3>
            </button>
          </div>
          <div className="hidden shrink-0 items-center gap-1 rounded-lg bg-leaf-50 px-2 py-1 text-xs font-extrabold text-leaf-700 sm:inline-flex">
            <Star size={11} fill="currentColor" strokeWidth={0} /> {Number(item.rating).toFixed(1)}
          </div>
        </div>

        <p className="mt-1 line-clamp-2 text-[12.5px] font-medium leading-relaxed text-ink-500">{item.description}</p>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-bold text-ink-500">
          <span className="rounded-md bg-ink-50 px-1.5 py-0.5">{item.protein}g protein</span>
          <span className="rounded-md bg-ink-50 px-1.5 py-0.5">{item.calories} kcal</span>
          {item.tags?.includes('high-protein') && <span className="rounded-md bg-violet-50 px-1.5 py-0.5 text-violet-700">High protein</span>}
        </div>

        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <div>
            <span className="text-lg font-extrabold tracking-tight text-ink-950">{inr(item.price)}</span>
            {item.mrp > item.price && <span className="ml-1.5 text-xs font-bold text-ink-400 line-through">{inr(item.mrp)}</span>}
          </div>
          {qty > 0 ? (
            <QtyStepper qty={qty} onDec={() => onDec(item)} onInc={() => onInc(item)} />
          ) : (
            <Button size="sm" variant="outline" className="border-brand-200 px-4 text-brand-700 hover:border-brand-300 hover:bg-brand-50" onClick={() => onAdd(item, 1)}>
              <Plus size={14} strokeWidth={3} /> ADD
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}

export default function RestaurantDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user, subscription } = useAuth()
  const { cart, addItem, increment, decrement, openCart, cartCount, cartSubtotal } = useCart()
  const { toast } = useToast()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [activeCategory, setActiveCategory] = useState('All')
  const [vegOnly, setVegOnly] = useState(false)
  const [menuSearch, setMenuSearch] = useState('')
  const [modalItem, setModalItem] = useState(null)
  const sectionRefs = useRef({})
  const tabsRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    setNotFound(false)
    try {
      const res = await api.get(`/restaurants/${id}`)
      setData(res.data)
      setActiveCategory('All')
    } catch (err) {
      if (err.response?.status === 404) setNotFound(true)
      else setError(getErrorMessage(err, 'Could not load this restaurant.'))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
    window.scrollTo({ top: 0 })
  }, [load])

  const restaurant = data?.restaurant
  const deals = data?.deals || []

  const cartForThis = cart.restaurant?.id === Number(id) ? cart.items : []
  const qtyById = useMemo(() => Object.fromEntries(cartForThis.map((i) => [i.menu_item_id, i.qty])), [cartForThis])

  const filteredMenu = useMemo(() => {
    if (!restaurant) return []
    const term = menuSearch.trim().toLowerCase()
    return restaurant.menu.filter((item) => {
      if (vegOnly && !item.is_veg) return false
      if (term && !`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(term)) return false
      return true
    })
  }, [restaurant, vegOnly, menuSearch])

  const grouped = useMemo(() => {
    const map = new Map()
    filteredMenu.forEach((item) => {
      if (!map.has(item.category)) map.set(item.category, [])
      map.get(item.category).push(item)
    })
    return Array.from(map.entries())
  }, [filteredMenu])

  const handleAdd = (item, qty = 1) => {
    const result = addItem(
      {
        id: restaurant.id,
        name: restaurant.name,
        image: restaurant.image,
        area: restaurant.area,
        cuisine: restaurant.cuisine,
        delivery_time: restaurant.delivery_time,
        delivery_fee: restaurant.delivery_fee,
        student_discount_percent: restaurant.student_discount_percent,
      },
      { id: item.id, name: item.name, price: item.price, image: item.image, is_veg: item.is_veg },
      qty,
    )
    if (result === 'conflict') return
    toast(`${qty > 1 ? `${qty} × ` : ''}${item.name} added to cart.`, 'success', { duration: 2200 })
  }

  const jumpToCategory = (cat) => {
    setActiveCategory(cat)
    if (cat === 'All') {
      window.scrollTo({ top: document.getElementById('menu-start')?.offsetTop - 90 || 0, behavior: 'smooth' })
      return
    }
    const el = sectionRefs.current[cat]
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 86
      window.scrollTo({ top: y, behavior: 'smooth' })
    }
  }

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-64 rounded-3xl sm:h-80" />
        <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-40 rounded-3xl" />
            ))}
          </div>
          <Skeleton className="hidden h-80 rounded-3xl lg:block" />
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <EmptyState
        icon={Search}
        title="Restaurant not found"
        description="This kitchen may be unavailable right now. Explore other campus favourites instead."
        action={
          <Link to="/explore" className="btn btn-primary btn-md">
            Back to explore
          </Link>
        }
      />
    )
  }

  if (error || !restaurant) return <ErrorState message={error} onRetry={load} />

  const availableCount = restaurant.menu.filter((i) => i.is_available).length
  const passPercent = restaurant.active_pass_percent || 0

  return (
    <div className="space-y-5 pb-20 lg:pb-0">
      <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-ink-500 transition hover:text-ink-900">
        <ArrowLeft size={15} /> Back
      </button>

      {/* Hero */}
      <section className="relative overflow-hidden rounded-[32px] bg-ink-900 shadow-card">
        <img src={restaurant.cover_image || restaurant.image} alt={restaurant.name} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950/90 via-ink-950/70 to-ink-950/25" />
        <div className="relative flex flex-col gap-6 p-6 text-white sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold backdrop-blur">
                <BadgeCheck size={13} className="text-leaf-500" /> Verified student partner
              </span>
              {restaurant.is_veg && (
                <span className="inline-flex items-center gap-1 rounded-full bg-leaf-500/20 px-3 py-1 text-[11px] font-extrabold text-leaf-100">
                  <Leaf size={12} /> Pure veg
                </span>
              )}
              {passPercent > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-brand-500 px-3 py-1 text-[11px] font-extrabold text-white shadow-glow">
                  <Sparkles size={12} /> Extra {passPercent}% off with {restaurant.active_pass_plan}
                </span>
              )}
            </div>
            <h1 className="mt-3 text-[32px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[42px]">{restaurant.name}</h1>
            <p className="mt-1 text-sm font-semibold text-ink-200">{restaurant.cuisines.join(' · ')}</p>
            <p className="mt-3 max-w-xl text-[13.5px] font-medium leading-relaxed text-ink-300">{restaurant.description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[12.5px] font-bold text-ink-200">
              <span className="inline-flex items-center gap-1.5 text-white">
                <Star size={14} className="text-amber-400" fill="currentColor" strokeWidth={0} /> {Number(restaurant.rating).toFixed(1)}
                <span className="font-semibold text-ink-400">({restaurant.rating_count.toLocaleString('en-IN')})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={14} className="text-brand-400" /> {restaurant.delivery_time} mins
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={14} className="text-brand-400" /> {restaurant.area} · {restaurant.distance} km
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bike size={14} className="text-brand-400" /> {inr(restaurant.delivery_fee)} delivery
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Croissant size={14} className="text-brand-400" /> {inr(restaurant.price_for_two)} for two
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {restaurant.tags.map((t) => (
              <span key={t} className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur">
                {t}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Offers strip */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="flex items-center gap-3 rounded-2xl border border-brand-100 bg-brand-50/70 p-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-brand-600 shadow-sm">
            <BadgePercent size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-extrabold text-ink-900">{restaurant.student_discount_percent}% verified student discount</p>
            <p className="text-xs font-semibold text-ink-500">
              {user?.is_verified ? 'Applied automatically on every order.' : 'Verify your student status to unlock this price.'}
            </p>
          </div>
          {!user?.is_verified && (
            <Link to="/verify" className="btn btn-primary btn-sm shrink-0">
              Verify
            </Link>
          )}
        </div>

        {deals.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            {deals.slice(0, 2).map((d) => (
              <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-dashed border-brand-200 bg-white p-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <Sparkles size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-extrabold text-ink-900">{d.title}</p>
                  <p className="truncate text-[11.5px] font-semibold text-ink-500">{d.subtitle}</p>
                </div>
                <CopyButton text={d.code} label={d.code} className="shrink-0 border-dashed font-mono" toastText={`Coupon ${d.code} copied — apply it at checkout.`} />
              </div>
            ))}
          </div>
        ) : (
          <div className="flex items-center gap-3 rounded-2xl border border-ink-100 bg-white p-4">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600">
              <Sparkles size={20} />
            </span>
            <div>
              <p className="text-sm font-extrabold text-ink-900">
                {passPercent > 0 ? `${restaurant.active_pass_plan} pass stacking is on` : 'Stack a CampusPass on top'}
              </p>
              <p className="text-xs font-semibold text-ink-500">
                {passPercent > 0
                  ? `You're getting an extra ${passPercent}% off here, plus free delivery when eligible.`
                  : `From ${inr(25)}, get extra off + free delivery at this kitchen.`}{' '}
                {passPercent === 0 && (
                  <Link to="/campuspass" className="font-extrabold text-brand-600 hover:underline">
                    See plans
                  </Link>
                )}
              </p>
            </div>
          </div>
        )}
      </div>

      <div id="menu-start" className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Menu */}
        <div className="min-w-0">
          <div className="sticky top-[68px] z-20 -mx-1 rounded-2xl border border-ink-100 bg-cream/90 px-1 py-3 backdrop-blur-xl sm:-mx-0 sm:px-3">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="relative min-w-0 flex-1">
                  <Search size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                  <input
                    value={menuSearch}
                    onChange={(e) => setMenuSearch(e.target.value)}
                    placeholder={`Search in ${restaurant.name}’s menu…`}
                    className="h-10 w-full rounded-full border border-ink-200 bg-white pl-10 pr-4 text-[13px] font-medium text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
                    aria-label="Search this menu"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setVegOnly((v) => !v)}
                  className={cn(
                    'inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold ring-1 ring-inset transition',
                    vegOnly ? 'bg-leaf-500 text-white ring-leaf-500' : 'bg-white text-ink-600 ring-ink-200 hover:text-leaf-700',
                  )}
                  aria-pressed={vegOnly}
                >
                  <Leaf size={14} /> <span className="hidden sm:inline">Veg only</span>
                  {vegOnly && <Check size={13} strokeWidth={3} />}
                </button>
              </div>

              <div ref={tabsRef} className="no-scrollbar flex gap-1.5 overflow-x-auto">
                {['All', ...restaurant.categories].map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => jumpToCategory(cat)}
                    className={cn(
                      'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition',
                      activeCategory === cat ? 'bg-ink-900 text-white' : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200/70 hover:text-ink-900',
                    )}
                  >
                    {cat}
                    {cat !== 'All' && (
                      <span className="ml-1 font-bold opacity-60">
                        {filteredMenu.filter((i) => i.category === cat).length}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-4 flex items-center justify-between text-xs font-bold text-ink-500">
              <span>
                Showing {filteredMenu.length} of {restaurant.menu.length} items · {availableCount} available now
              </span>
              {(vegOnly || menuSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setVegOnly(false)
                    setMenuSearch('')
                  }}
                  className="text-brand-600 hover:underline"
                >
                  Clear menu filters
                </button>
              )}
            </div>

            {filteredMenu.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No dishes match that search"
                description="Try another dish name or turn off the veg-only filter."
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setVegOnly(false)
                      setMenuSearch('')
                    }}
                  >
                    Reset menu filters
                  </Button>
                }
              />
            ) : (
              <div className="space-y-8">
                {grouped.map(([cat, items]) => (
                  <section
                    key={cat}
                    ref={(el) => {
                      sectionRefs.current[cat] = el
                    }}
                    className="scroll-mt-40"
                  >
                    <div className="mb-3 flex items-center gap-3">
                      <h2 className="text-lg font-extrabold tracking-tight text-ink-950">{cat}</h2>
                      <span className="text-xs font-bold text-ink-400">{items.length} item{items.length === 1 ? '' : 's'}</span>
                      <span className="h-px flex-1 bg-ink-100" />
                    </div>
                    <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
                      {items.map((item) => (
                        <MenuItemRow
                          key={item.id}
                          item={item}
                          qty={qtyById[item.id] || 0}
                          onAdd={handleAdd}
                          onOpen={setModalItem}
                          onInc={(it) => increment(it.id)}
                          onDec={(it) => decrement(it.id)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Desktop cart panel */}
        <aside className="sticky top-[144px] hidden lg:block">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold tracking-tight text-ink-900">Your order</h2>
              <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-extrabold text-brand-700">{cartCount} item{cartCount === 1 ? '' : 's'}</span>
            </div>

            {cartForThis.length === 0 ? (
              <div className="px-5 py-8 text-center">
                <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-500">
                  <ShoppingBag size={24} />
                </span>
                <p className="mt-3 text-sm font-extrabold text-ink-900">Your cart is empty</p>
                <p className="mx-auto mt-1 max-w-[220px] text-xs font-medium leading-relaxed text-ink-500">
                  Add something delicious from the menu. Student pricing and pass savings apply at checkout.
                </p>
                {cart.restaurant && cart.restaurant.id !== Number(id) && cart.items.length > 0 && (
                  <div className="mt-4">
                    <InlineNote>
                      You have items from <span className="font-extrabold">{cart.restaurant.name}</span> in your cart. Adding from here will ask before replacing them.
                    </InlineNote>
                  </div>
                )}
              </div>
            ) : (
              <>
                <ul className="thin-scrollbar max-h-[340px] space-y-3 overflow-y-auto px-5 py-4">
                  {cartForThis.map((item) => (
                    <li key={item.menu_item_id} className="flex items-start gap-2.5">
                      <VegMark isVeg={item.is_veg} size="sm" className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-bold text-ink-900">{item.name}</p>
                        <p className="text-[11.5px] font-semibold text-ink-500">{inr(item.price)} each</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <QtyStepper
                          qty={item.qty}
                          onDec={() => decrement(item.menu_item_id)}
                          onInc={() => increment(item.menu_item_id)}
                        />
                        <span className="w-14 text-right text-[13px] font-extrabold text-ink-900">{inr(item.price * item.qty)}</span>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="space-y-3 border-t border-ink-100 bg-ink-50/50 px-5 py-4">
                  <div className="flex items-center justify-between text-sm font-extrabold text-ink-900">
                    <span>Item subtotal</span>
                    <span>{inr(cartSubtotal)}</span>
                  </div>
                  <p className="text-[11.5px] font-semibold leading-relaxed text-ink-500">
                    Student discount, pass savings, delivery fee, taxes and coupons are calculated on the next step.
                  </p>
                  <Link to="/checkout" className="btn btn-primary btn-md w-full">
                    Checkout · {inr(cartSubtotal)} <ArrowRight size={15} />
                  </Link>
                  <button type="button" onClick={openCart} className="w-full text-center text-[11.5px] font-extrabold text-ink-500 hover:text-brand-600">
                    View full cart
                  </button>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-white p-4 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <MapPin size={15} className="mt-0.5 shrink-0 text-brand-500" />
            Delivering around {restaurant.campus}. Delivery tracking is simulated in this prototype.
          </div>
        </aside>
      </div>

      {/* Mobile sticky cart bar */}
      {cartForThis.length > 0 && (
        <div className="fixed inset-x-0 bottom-[62px] z-30 px-4 lg:hidden">
          <button
            type="button"
            onClick={openCart}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-ink-950 px-4 py-3.5 text-white shadow-2xl"
          >
            <span className="flex items-center gap-2 text-sm font-extrabold">
              <ShoppingBag size={17} className="text-brand-400" /> {cartCount} item{cartCount === 1 ? '' : 's'} · {inr(cartSubtotal)}
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-extrabold text-brand-400">
              View cart <ChevronRight size={16} />
            </span>
          </button>
        </div>
      )}

      <ItemModal
        item={modalItem}
        restaurant={restaurant}
        onClose={() => setModalItem(null)}
        onAdd={(item, qty) => handleAdd(item, qty)}
      />
    </div>
  )
}
