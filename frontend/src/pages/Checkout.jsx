import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bike,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Gift,
  MapPin,
  Minus,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react'
import { Button, EmptyState, InlineNote, Modal, Spinner, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage, getFieldErrors } from '../services/api'
import { cn, formatDateTime, inr } from '../lib/utils'

const PAYMENT_OPTIONS = [
  { id: 'UPI sandbox', title: 'UPI', subtitle: 'GPay, PhonePe, Paytm or any UPI app', icon: Wallet, tag: 'Instant · Recommended' },
  { id: 'Card sandbox', title: 'Credit / debit card', subtitle: 'Visa, Mastercard, RuPay', icon: CreditCard, tag: 'Sandbox' },
  { id: 'Cash on delivery', title: 'Cash on delivery', subtitle: 'Pay the rider in cash (simulated)', icon: Banknote, tag: 'No prepay' },
]

function BillRow({ label, value, tone = 'default', sub }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[13px]">
      <div className={cn('font-semibold', tone === 'muted' ? 'text-ink-400' : 'text-ink-600')}>
        {label}
        {sub && <span className="block text-[11px] font-medium text-ink-400">{sub}</span>}
      </div>
      <span className={cn('shrink-0 font-bold tabular-nums', tone === 'save' ? 'text-leaf-600' : tone === 'muted' ? 'text-ink-400 line-through' : 'text-ink-900')}>
        {value}
      </span>
    </div>
  )
}

export default function Checkout() {
  const navigate = useNavigate()
  const { user, refresh, setSubscription } = useAuth()
  const { cart, cartSubtotal, increment, decrement, removeItem, clearCart, replaceCart, setQty } = useCart()
  const { toast } = useToast()

  const [address, setAddress] = useState(user?.address || '')
  const [special, setSpecial] = useState('')
  const [payment, setPayment] = useState('UPI sandbox')
  const [couponInput, setCouponInput] = useState('')
  const [appliedCoupon, setAppliedCoupon] = useState('')
  const [couponError, setCouponError] = useState('')
  const [usePoints, setUsePoints] = useState(0)
  const [quote, setQuote] = useState(null)
  const [deals, setDeals] = useState([])
  const [quoting, setQuoting] = useState(false)
  const [quoteError, setQuoteError] = useState('')
  const [placing, setPlacing] = useState(false)
  const [formError, setFormError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [placedOrder, setPlacedOrder] = useState(null)
  const [successOpen, setSuccessOpen] = useState(false)
  const requestRef = useRef(0)
  const cartItemsRef = useRef(cart.items)
  cartItemsRef.current = cart.items

  const restaurant = cart.restaurant
  const items = cart.items

  useEffect(() => {
    api.get('/deals').then((res) => setDeals(res.data.deals || [])).catch(() => {})
  }, [])

  const fetchQuote = useCallback(
    async (couponCode, points) => {
      if (!restaurant || !items.length) return
      const id = ++requestRef.current
      setQuoting(true)
      setQuoteError('')
      try {
        const res = await api.post('/orders/quote', {
          restaurant_id: restaurant.id,
          items: items.map((i) => ({ menu_item_id: i.menu_item_id, qty: i.qty })),
          coupon_code: couponCode || undefined,
          use_points: points || 0,
        })
        if (id !== requestRef.current) return
        setQuote(res.data.quote)
        setCouponError('')
      } catch (err) {
        if (id !== requestRef.current) return
        const message = getErrorMessage(err, 'Could not calculate your bill.')
        if (couponCode) {
          // Coupon-specific failure: keep the last valid bill, but flag the coupon.
          setCouponError(message)
        } else {
          setQuoteError(message)
        }
      } finally {
        if (id === requestRef.current) setQuoting(false)
      }
    },
    [restaurant, items],
  )

  // Re-quote whenever cart contents or applied coupon / points change.
  useEffect(() => {
    if (!restaurant || items.length === 0) return undefined
    const handle = window.setTimeout(() => fetchQuote(appliedCoupon, usePoints), 220)
    return () => window.clearTimeout(handle)
  }, [restaurant, items, appliedCoupon, usePoints, fetchQuote])

  // Reset coupon when the restaurant changes.
  useEffect(() => {
    setAppliedCoupon('')
    setCouponInput('')
    setCouponError('')
    setUsePoints(0)
    setQuote(null)
  }, [restaurant?.id])

  useEffect(() => {
    if (user?.address && !address) setAddress(user.address)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const quickCoupons = useMemo(() => {
    if (!restaurant) return []
    return deals.filter((d) => !d.restaurant_id || d.restaurant_id === restaurant.id).slice(0, 4)
  }, [deals, restaurant])

  const applyCoupon = (code) => {
    const clean = (code || '').trim().toUpperCase()
    if (!clean) {
      setCouponError('Enter a coupon code first.')
      return
    }
    setCouponInput(clean)
    setCouponError('')
    if (clean === appliedCoupon) {
      fetchQuote(clean, usePoints)
      return
    }
    setAppliedCoupon(clean)
  }

  const removeCoupon = () => {
    setAppliedCoupon('')
    setCouponInput('')
    setCouponError('')
  }

  const handlePlaceOrder = async () => {
    setFormError('')
    const errs = {}
    if (address.trim().length < 10) errs.address = 'Add a complete delivery address (hostel/block, room number, campus).'
    setFieldErrors(errs)
    if (Object.keys(errs).length) {
      setFormError('Please fix the highlighted fields.')
      return
    }
    if (!quote) {
      setFormError('Your bill is still being calculated. Give it a second and try again.')
      return
    }
    setPlacing(true)
    try {
      const res = await api.post('/orders', {
        restaurant_id: restaurant.id,
        items: items.map((i) => ({ menu_item_id: i.menu_item_id, qty: i.qty })),
        address: address.trim(),
        campus: user?.campus || undefined,
        payment_method: payment,
        coupon_code: appliedCoupon || undefined,
        use_points: usePoints || 0,
        special_instructions: special.trim(),
      })
      setPlacedOrder({ order: res.data.order, quote: res.data.quote, savings_message: res.data.savings_message })
      setSuccessOpen(true)
      clearCart()
      await refresh()
      toast('Order placed! The kitchen is firing it up.', 'success')
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not place your order. Please try again.'))
      setFieldErrors(getFieldErrors(err))
      if (err.response?.status === 400) fetchQuote(appliedCoupon, usePoints)
    } finally {
      setPlacing(false)
    }
  }

  if (!restaurant || items.length === 0) {
    return (
      <div className="space-y-5">
        <div>
          <h1 className="text-[28px] font-extrabold tracking-[-0.03em] text-ink-950">Checkout</h1>
        </div>
        <EmptyState
          icon={ShoppingBag}
          title={placedOrder ? 'Order placed — your cart is empty' : 'Your cart is empty'}
          description={placedOrder ? 'Your last order was confirmed. Track it from My Orders.' : 'Add a few student-priced favourites from campus kitchens to get started.'}
          action={
            <Link to={placedOrder ? '/orders' : '/explore'} className="btn btn-primary btn-md">
              {placedOrder ? 'View my orders' : 'Explore kitchens'} <ArrowRight size={15} />
            </Link>
          }
        />
        <OrderSuccessModal
          open={successOpen && Boolean(placedOrder)}
          placed={placedOrder}
          onClose={() => setSuccessOpen(false)}
          onTrack={() => navigate('/orders')}
          onBrowse={() => navigate('/explore')}
        />
      </div>
    )
  }

  const q = quote
  const pointsAvailable = q?.points_available ?? 0
  const maxPoints = Math.floor(pointsAvailable / 5) * 5
  const pointsValue = Math.floor(usePoints / 5)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={`/restaurants/${restaurant.id}`} className="inline-flex items-center gap-1.5 text-[12.5px] font-extrabold text-ink-500 transition hover:text-brand-600">
            <ArrowLeft size={14} /> Back to {restaurant.name}
          </Link>
          <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[32px]">Checkout</h1>
          <p className="mt-0.5 text-sm font-medium text-ink-500">Review your order, stack savings and place it in sandbox mode.</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-50 px-3.5 py-2 text-xs font-extrabold text-leaf-700 ring-1 ring-inset ring-leaf-100">
          <ShieldCheck size={14} /> Secure sandbox checkout
        </span>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        {/* LEFT */}
        <div className="space-y-5">
          {/* Delivery details */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <MapPin size={16} />
                </span>
                Delivery details
              </h2>
              <Link to="/profile" className="text-xs font-extrabold text-brand-600 hover:underline">
                Edit profile
              </Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="checkout-address" className="label">
                  Delivery address
                </label>
                <textarea
                  id="checkout-address"
                  rows={2}
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value)
                    setFieldErrors((f) => ({ ...f, address: undefined }))
                  }}
                  placeholder="Hostel / block, room number, campus, landmark"
                  className={cn('input resize-none leading-relaxed', fieldErrors.address && 'input-error')}
                />
                {fieldErrors.address ? (
                  <p className="mt-1.5 text-xs font-semibold text-red-600">{fieldErrors.address}</p>
                ) : (
                  <p className="mt-1.5 text-xs font-medium text-ink-500">Deliver to your hostel gate or campus block — riders call on arrival (simulated).</p>
                )}
              </div>
              <div className="rounded-2xl bg-ink-50 p-3.5">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">Student</p>
                <p className="mt-1 text-sm font-extrabold text-ink-900">{user?.name}</p>
                <p className="text-xs font-semibold text-ink-500">{user?.college} · {user?.campus}</p>
              </div>
              <div>
                <label htmlFor="checkout-note" className="label">
                  Note for the kitchen <span className="font-medium text-ink-400">(optional)</span>
                </label>
                <input
                  id="checkout-note"
                  value={special}
                  maxLength={200}
                  onChange={(e) => setSpecial(e.target.value)}
                  placeholder="Less spicy, extra chutney…"
                  className="input"
                />
              </div>
            </div>
          </section>

          {/* Items */}
          <section className="card overflow-hidden">
            <div className="flex items-center gap-3 border-b border-ink-100 p-5 sm:p-6">
              <img src={restaurant.image} alt={restaurant.name} className="h-12 w-12 rounded-2xl object-cover" />
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-base font-extrabold text-ink-900">{restaurant.name}</h2>
                <p className="flex items-center gap-2 text-xs font-semibold text-ink-500">
                  <Clock size={12} /> {restaurant.delivery_time} mins · {restaurant.area}
                </p>
              </div>
              <Link to={`/restaurants/${restaurant.id}`} className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-600 hover:underline">
                <Plus size={13} /> Add items
              </Link>
            </div>
            <ul className="divide-y divide-ink-100">
              {items.map((item) => (
                <li key={item.menu_item_id} className="flex items-center gap-3.5 px-5 py-3.5 sm:px-6">
                  <VegMark isVeg={item.is_veg} />
                  <img src={item.image} alt="" className="hidden h-12 w-12 rounded-xl object-cover sm:block" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-ink-900">{item.name}</p>
                    <p className="text-xs font-semibold text-ink-500">{inr(item.price)} each</p>
                  </div>
                  <div className="inline-flex items-center rounded-full border border-ink-200 bg-white">
                    <button
                      type="button"
                      onClick={() => (item.qty === 1 ? removeItem(item.menu_item_id) : decrement(item.menu_item_id))}
                      className="grid h-8 w-8 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50"
                      aria-label={item.qty === 1 ? `Remove ${item.name}` : `Decrease ${item.name}`}
                    >
                      {item.qty === 1 ? <Trash2 size={13} /> : <Minus size={13} strokeWidth={3} />}
                    </button>
                    <span className="w-6 text-center text-sm font-extrabold">{item.qty}</span>
                    <button
                      type="button"
                      onClick={() => increment(item.menu_item_id)}
                      className="grid h-8 w-8 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50"
                      aria-label={`Increase ${item.name}`}
                    >
                      <Plus size={13} strokeWidth={3} />
                    </button>
                  </div>
                  <span className="w-16 text-right text-sm font-extrabold tabular-nums text-ink-900">{inr(item.price * item.qty)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Payment */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <CreditCard size={16} />
                </span>
                Payment method
              </h2>
              <span className="rounded-full bg-ink-50 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-ink-500">Sandbox only</span>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {PAYMENT_OPTIONS.map((opt) => {
                const active = payment === opt.id
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPayment(opt.id)}
                    className={cn(
                      'relative flex flex-col rounded-2xl border p-4 text-left transition',
                      active ? 'border-brand-500 bg-brand-50/60 shadow-[0_0_0_3px_rgba(252,128,25,0.12)]' : 'border-ink-200 bg-white hover:border-brand-200',
                    )}
                    aria-pressed={active}
                  >
                    <div className="flex items-center justify-between">
                      <span className={cn('grid h-9 w-9 place-items-center rounded-xl', active ? 'bg-brand-500 text-white' : 'bg-ink-50 text-ink-600')}>
                        <opt.icon size={17} />
                      </span>
                      <span className={cn('grid h-5 w-5 place-items-center rounded-full border-2', active ? 'border-brand-500 bg-brand-500 text-white' : 'border-ink-300')}>
                        {active && <CheckCircle2 size={12} strokeWidth={3} />}
                      </span>
                    </div>
                    <p className="mt-3 text-sm font-extrabold text-ink-900">{opt.title}</p>
                    <p className="mt-0.5 text-[11.5px] font-semibold leading-snug text-ink-500">{opt.subtitle}</p>
                    <span className="mt-2.5 inline-flex w-fit rounded-full bg-white px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-700 ring-1 ring-inset ring-brand-100">
                      {opt.tag}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="mt-3.5 flex items-start gap-2 text-[11.5px] font-semibold leading-relaxed text-ink-500">
              <ShieldCheck size={14} className="mt-0.5 shrink-0 text-leaf-600" />
              This is a prototype: no real payment is processed, no card details are collected and no money moves. Orders are marked paid in sandbox mode.
            </p>
          </section>
        </div>

        {/* RIGHT: bill */}
        <aside className="space-y-5 lg:sticky lg:top-[88px]">
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4 sm:px-6">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <ReceiptText size={17} className="text-brand-500" /> Bill details
              </h2>
            </div>

            {/* Coupon */}
            <div className="border-b border-ink-100 px-5 py-4 sm:px-6">
              <p className="label flex items-center gap-1.5">
                <Tag size={13} className="text-brand-500" /> Coupon code
              </p>
              {appliedCoupon && q?.coupon?.code === appliedCoupon ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-leaf-500/50 bg-leaf-50 px-3.5 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-leaf-700">{q.coupon.code} applied</p>
                    <p className="truncate text-[11.5px] font-semibold text-leaf-700/80">{q.coupon.title}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-sm font-extrabold text-leaf-700">−{inr(q.coupon_discount)}</span>
                    <button type="button" onClick={removeCoupon} className="grid h-7 w-7 place-items-center rounded-full bg-white text-ink-500 hover:text-red-600" aria-label="Remove coupon">
                      <X size={14} />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => {
                      setCouponInput(e.target.value.toUpperCase())
                      setCouponError('')
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && applyCoupon(couponInput)}
                    placeholder="e.g. CAMPUS50"
                    className={cn('input py-2.5 font-mono text-[13px] uppercase tracking-wider', couponError && 'input-error')}
                    aria-label="Coupon code"
                  />
                  <Button variant={appliedCoupon ? 'outline' : 'secondary'} size="md" className="shrink-0 px-4" onClick={() => applyCoupon(couponInput)} disabled={quoting}>
                    {appliedCoupon ? 'Retry' : 'Apply'}
                  </Button>
                </div>
              )}
              {couponError && <p className="mt-1.5 text-xs font-semibold text-red-600">{couponError}</p>}
              {appliedCoupon && q?.coupon?.code !== appliedCoupon && !couponError && quoting && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-ink-500">
                  <Spinner size={12} /> Checking {appliedCoupon}…
                </p>
              )}

              {quickCoupons.length > 0 && !appliedCoupon && (
                <div className="mt-3">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">Available offers</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {quickCoupons.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => applyCoupon(d.code)}
                        title={d.subtitle}
                        className="rounded-lg border border-dashed border-brand-300 bg-brand-50/60 px-2.5 py-1.5 text-[11px] font-extrabold tracking-wide text-brand-700 transition hover:bg-brand-100"
                      >
                        {d.code}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Points */}
            <div className="border-b border-ink-100 px-5 py-4 sm:px-6">
              <div className="flex items-center justify-between gap-3">
                <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-ink-800">
                  <Gift size={14} className="text-brand-500" /> Use reward points
                </p>
                <span className="text-[11.5px] font-bold text-ink-500">{pointsAvailable.toLocaleString('en-IN')} pts available</span>
              </div>
              {pointsAvailable >= 5 ? (
                <>
                  <input
                    type="range"
                    min="0"
                    max={maxPoints}
                    step="5"
                    value={usePoints}
                    onChange={(e) => setUsePoints(Number(e.target.value))}
                    className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-brand-500"
                    aria-label="Reward points to redeem"
                  />
                  <div className="mt-1.5 flex items-center justify-between text-[11.5px] font-bold text-ink-500">
                    <span>
                      {usePoints} pts {usePoints > 0 ? `· saves ${inr(pointsValue)}` : '· slide to redeem'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setUsePoints(usePoints === maxPoints ? 0 : maxPoints)}
                      className="font-extrabold text-brand-600 hover:underline"
                    >
                      {usePoints === maxPoints && maxPoints > 0 ? 'Clear' : `Use max (${inr(Math.floor(maxPoints / 5))})`}
                    </button>
                  </div>
                </>
              ) : (
                <p className="mt-1.5 text-xs font-medium text-ink-500">Earn points on every order — 5 points = ₹1 off. You need at least 5 points to redeem.</p>
              )}
            </div>

            {/* Bill rows */}
            <div className="space-y-3 px-5 py-4 sm:px-6">
              {quoteError && (
                <InlineNote tone="warn">
                  {quoteError}{' '}
                  <button type="button" className="font-extrabold underline" onClick={() => fetchQuote(appliedCoupon, usePoints)}>
                    Retry
                  </button>
                </InlineNote>
              )}
              {!q ? (
                <div className="space-y-2.5 py-1">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="skeleton h-4 rounded-lg" />
                  ))}
                </div>
              ) : (
                <div className={cn('space-y-3 transition-opacity', quoting && 'opacity-60')}>
                  <BillRow label="Item subtotal" value={inr(q.subtotal)} />
                  {q.offer_discount > 0 && (
                    <BillRow label={`Student deal (${q.offer_percent}% off)`} value={`−${inr(q.offer_discount)}`} tone="save" />
                  )}
                  {q.pass_discount > 0 && (
                    <BillRow label={`CampusPass ${q.pass_plan} (${q.pass_percent}% extra)`} value={`−${inr(q.pass_discount)}`} tone="save" />
                  )}
                  {q.coupon_discount > 0 && (
                    <BillRow label={`Coupon ${q.coupon?.code || ''}`} value={`−${inr(q.coupon_discount)}`} tone="save" />
                  )}
                  {q.reward_discount > 0 && (
                    <BillRow label={`Reward points (${q.points_used} pts)`} value={`−${inr(q.reward_discount)}`} tone="save" />
                  )}
                  <div className="h-px bg-ink-100" />
                  <div className="flex items-start justify-between gap-3 text-[13px]">
                    <div className="font-semibold text-ink-600">
                      Delivery fee
                      {q.free_delivery_reason && <span className="block text-[11px] font-bold text-leaf-600">{q.free_delivery_reason}</span>}
                    </div>
                    <span className="shrink-0 text-right font-bold tabular-nums">
                      {q.delivery_fee < q.delivery_fee_original && (
                        <span className="mr-1.5 text-ink-400 line-through">{inr(q.delivery_fee_original)}</span>
                      )}
                      <span className={q.delivery_fee === 0 ? 'text-leaf-600' : 'text-ink-900'}>{q.delivery_fee === 0 ? 'FREE' : inr(q.delivery_fee)}</span>
                    </span>
                  </div>
                  <BillRow label="GST & restaurant charges (5%)" value={inr(q.tax)} sub={`On ${inr(q.taxable)} after discounts`} />
                  <BillRow label="Platform fee" value={inr(q.platform_fee)} />
                  <div className="rounded-2xl bg-ink-950 px-4 py-3.5 text-white">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-extrabold">To pay</span>
                      <span className="text-xl font-extrabold tracking-tight">{inr(q.total)}</span>
                    </div>
                    {q.savings > 0 && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold text-leaf-400">
                        <Sparkles size={12} /> You’re saving {inr(q.savings)} on this order
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] font-extrabold text-amber-800 ring-1 ring-inset ring-amber-100">
                    <span className="inline-flex items-center gap-1.5">
                      <Gift size={13} /> You’ll earn {q.points_earned} reward points
                    </span>
                    <Link to="/rewards" className="underline-offset-2 hover:underline">
                      Rewards
                    </Link>
                  </div>
                  {!q.pass_active && (
                    <Link to="/campuspass" className="flex items-center justify-between gap-2 rounded-xl bg-violet-50 px-3 py-2.5 text-[11.5px] font-extrabold text-violet-800 ring-1 ring-inset ring-violet-100 transition hover:bg-violet-100">
                      <span className="inline-flex items-center gap-1.5">
                        <Sparkles size={13} /> Add a CampusPass to save more on this order
                      </span>
                      <ChevronRight size={14} />
                    </Link>
                  )}
                  {q.payment_note && <p className="text-[11px] font-medium leading-relaxed text-ink-400">{q.payment_note}</p>}
                </div>
              )}
            </div>

            <div className="border-t border-ink-100 bg-ink-50/50 px-5 py-4 sm:px-6">
              {formError && (
                <div className="mb-3">
                  <InlineNote tone="warn">{formError}</InlineNote>
                </div>
              )}
              <Button size="lg" className="w-full" onClick={handlePlaceOrder} loading={placing} disabled={!q || quoting}>
                {placing ? 'Placing order…' : `Place order · ${inr(q?.total ?? cartSubtotal)}`} {!placing && <ArrowRight size={17} />}
              </Button>
              <p className="mt-2.5 text-center text-[11px] font-semibold text-ink-400">
                By placing this order you agree it’s a prototype and no real payment is taken.
              </p>
            </div>
          </section>

          <div className="flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-white p-4 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <Bike size={16} className="mt-0.5 shrink-0 text-brand-500" />
            Delivery is simulated end-to-end. After placing the order, the partner demo account can move it through preparing → out for delivery → delivered.
          </div>
        </aside>
      </div>

      <OrderSuccessModal
        open={successOpen && Boolean(placedOrder)}
        placed={placedOrder}
        onClose={() => {
          setSuccessOpen(false)
          navigate('/orders')
        }}
        onTrack={() => navigate('/orders')}
        onBrowse={() => navigate('/explore')}
      />
    </div>
  )
}

function OrderSuccessModal({ open, placed, onClose, onTrack, onBrowse }) {
  if (!open || !placed) return null
  const { order } = placed
  return (
    <Modal open onClose={onClose} size="md">
      <div className="text-center">
        <div className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-leaf-50">
          <span className="absolute inset-0 animate-ping rounded-full bg-leaf-100 opacity-60" />
          <CheckCircle2 size={40} className="relative text-leaf-600" strokeWidth={2.2} />
        </div>
        <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.18em] text-leaf-600">Order confirmed</p>
        <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink-950">Your food is on its way to the kitchen!</h3>
        <p className="mt-1.5 text-sm font-medium text-ink-500">
          {order.restaurant_name} will start preparing your order shortly.
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2.5 rounded-2xl bg-ink-50 p-3.5 text-left">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Order no.</p>
            <p className="mt-0.5 truncate text-[12.5px] font-extrabold text-ink-900">#{order.order_no}</p>
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Paid ({order.payment_method})</p>
            <p className="mt-0.5 text-[12.5px] font-extrabold text-ink-900">{inr(order.total)}</p>
          </div>
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">ETA</p>
            <p className="mt-0.5 text-[12.5px] font-extrabold text-ink-900">~{order.eta_minutes} mins</p>
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-leaf-50 px-4 py-3 text-left ring-1 ring-inset ring-leaf-100">
          <span className="text-xs font-extrabold text-leaf-700">You saved {inr(order.savings)} on this order</span>
          <span className="text-xs font-extrabold text-amber-700">+{order.points_earned} pts earned</span>
        </div>

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
          <Button size="md" onClick={onTrack}>
            <ReceiptText size={15} /> Track my order
          </Button>
          <Button variant="outline" size="md" onClick={onBrowse}>
            Keep exploring <ArrowRight size={15} />
          </Button>
        </div>
        <p className="mt-3 text-[11px] font-medium text-ink-400">Placed at {formatDateTime(order.placed_at)} · Sandbox payment</p>
      </div>
    </Modal>
  )
}
