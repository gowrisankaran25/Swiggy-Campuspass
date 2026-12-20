import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BadgePercent,
  Bike,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  Gift,
  MapPin,
  Package,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Store,
  Truck,
  Users,
  Utensils,
  Wallet,
  XCircle,
} from 'lucide-react'
import { Button, EmptyState, ErrorState, InlineNote, Modal, PageLoader, Skeleton, Spinner, StatusPill, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { ACTIVE_STATUSES, ORDER_STATUS, ORDER_STEPS, cn, formatDateTime, formatShortDate, inr, timeAgo } from '../lib/utils'

const FILTERS = [
  { id: 'all', label: 'All orders', icon: ReceiptText },
  { id: 'active', label: 'Active', icon: Bike },
  { id: 'delivered', label: 'Delivered', icon: CheckCircle2 },
  { id: 'cancelled', label: 'Cancelled', icon: XCircle },
]

function BillLine({ label, value, tone = 'default', sub }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[13px]">
      <div className={cn('font-semibold', tone === 'muted' ? 'text-ink-400' : 'text-ink-600')}>
        {label}
        {sub && <span className="block text-[11px] font-medium text-ink-400">{sub}</span>}
      </div>
      <span className={cn('shrink-0 font-bold tabular-nums', tone === 'save' ? 'text-leaf-600' : tone === 'muted' ? 'text-ink-400 line-through' : 'text-ink-900')}>{value}</span>
    </div>
  )
}

function OrderTimeline({ order }) {
  if (order.status === 'cancelled') {
    return (
      <div className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 ring-1 ring-inset ring-red-100">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-red-500">
          <XCircle size={20} />
        </span>
        <div>
          <p className="text-sm font-extrabold text-red-700">Order cancelled</p>
          <p className="mt-0.5 text-xs font-semibold text-red-600/80">
            {order.payment_status === 'refunded' ? 'Your sandbox payment was refunded.' : 'No amount was charged.'} Points earned on this order were reversed.
          </p>
        </div>
      </div>
    )
  }
  const currentIdx = ORDER_STEPS.findIndex((s) => s.key === order.status)
  return (
    <div className="rounded-2xl bg-ink-50/70 p-4">
      <ol className="flex items-start justify-between gap-1">
        {ORDER_STEPS.map((step, i) => {
          const done = i <= currentIdx
          const active = i === currentIdx
          const Icon = [ReceiptText, Utensils, Truck, CheckCircle2][i]
          return (
            <li key={step.key} className="relative flex flex-1 flex-col items-center text-center">
              {i > 0 && (
                <span className={cn('absolute right-1/2 top-[18px] h-[3px] w-full -translate-y-1/2 rounded-full', i <= currentIdx ? 'bg-leaf-500' : 'bg-ink-200')} aria-hidden="true" />
              )}
              <span
                className={cn(
                  'relative z-10 grid h-9 w-9 place-items-center rounded-full ring-4 ring-ink-50 transition',
                  done ? 'bg-leaf-500 text-white' : 'bg-white text-ink-300 ring-4 ring-white',
                  active && 'shadow-[0_0_0_4px_rgba(255,255,255,1),0_0_0_7px_rgba(252,128,25,0.25)]',
                )}
              >
                {done && !active ? <Check size={16} strokeWidth={3} /> : <Icon size={16} />}
              </span>
              <p className={cn('mt-2 text-[11px] font-extrabold leading-tight sm:text-xs', done ? 'text-ink-900' : 'text-ink-400')}>{step.label}</p>
              <p className="mt-0.5 hidden text-[10.5px] font-medium leading-tight text-ink-400 sm:block">{step.desc}</p>
            </li>
          )
        })}
      </ol>
      {ACTIVE_STATUSES.includes(order.status) && (
        <p className="mt-3 flex items-center justify-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-extrabold text-brand-700 ring-1 ring-inset ring-brand-100">
          <Clock size={13} />{' '}
          {order.status === 'out_for_delivery'
            ? `Rider is on the way — arriving in about ${order.eta_minutes} mins`
            : order.status === 'preparing'
              ? `Estimated arrival in ~${order.eta_minutes} mins`
              : 'Waiting for the kitchen to accept your order'}
        </p>
      )}
    </div>
  )
}

function OrderDetail({ order, onClose, onCancel, cancelling, onReorder, onTrackOpen }) {
  const isActive = ACTIVE_STATUSES.includes(order.status)
  const cancellable = ['placed', 'preparing'].includes(order.status) && !order.group_order_id
  return (
    <Modal open onClose={onClose} size="lg" className="sm:max-w-2xl">
      <div className="-mt-2 space-y-5">
        {/* Head */}
        <div className="flex items-start gap-3.5">
          <img src={order.restaurant_image} alt={order.restaurant_name} className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={order.status} />
              {order.group_order_id && (
                <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-violet-700">
                  <Users size={11} /> Group order
                </span>
              )}
            </div>
            <h3 className="mt-1.5 truncate text-xl font-extrabold tracking-tight text-ink-950">{order.restaurant_name}</h3>
            <p className="text-xs font-semibold text-ink-500">
              #{order.order_no} · {formatDateTime(order.placed_at)}
            </p>
          </div>
          <div className="hidden shrink-0 text-right sm:block">
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">Paid</p>
            <p className="text-xl font-extrabold text-ink-950">{inr(order.total)}</p>
          </div>
        </div>

        <OrderTimeline order={order} />

        {/* Items */}
        <div>
          <h4 className="text-[13px] font-extrabold text-ink-900">Items in this order</h4>
          <ul className="mt-2 divide-y divide-ink-100 rounded-2xl border border-ink-100">
            {order.items?.map((it) => (
              <li key={it.id} className="flex items-center gap-3 px-3.5 py-2.5">
                <VegMark isVeg={it.is_veg} size="sm" />
                <img src={it.image} alt="" className="hidden h-10 w-10 rounded-lg object-cover sm:block" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-ink-900">{it.name}</p>
                  <p className="text-[11px] font-semibold text-ink-500">
                    {it.qty} × {inr(it.price)}
                  </p>
                </div>
                <span className="text-[13px] font-extrabold tabular-nums text-ink-900">{inr(it.price * it.qty)}</span>
              </li>
            ))}
          </ul>
          {order.special_instructions && (
            <p className="mt-2 rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12px] font-semibold text-amber-900">
              <span className="font-extrabold">Note to kitchen:</span> {order.special_instructions}
            </p>
          )}
        </div>

        {/* Bill */}
        <div className="rounded-2xl border border-ink-100 p-4">
          <h4 className="mb-3 flex items-center gap-1.5 text-[13px] font-extrabold text-ink-900">
            <ReceiptText size={15} className="text-brand-500" /> Bill breakdown
          </h4>
          <div className="space-y-2.5">
            <BillLine label="Item subtotal" value={inr(order.subtotal)} />
            {order.offer_discount > 0 && <BillLine label="Student discount" value={`−${inr(order.offer_discount)}`} tone="save" />}
            {order.pass_discount > 0 && <BillLine label="CampusPass discount" value={`−${inr(order.pass_discount)}`} tone="save" />}
            {order.coupon_discount > 0 && <BillLine label={`Coupon${order.coupon_code ? ` · ${order.coupon_code}` : ''}`} value={`−${inr(order.coupon_discount)}`} tone="save" />}
            {order.reward_discount > 0 && <BillLine label="Reward points" value={`−${inr(order.reward_discount)}`} tone="save" />}
            <BillLine
              label="Delivery fee"
              value={
                <span className="inline-flex items-baseline gap-1.5">
                  {order.delivery_fee < order.delivery_fee_original && <span className="text-[11.5px] font-bold text-ink-400 line-through">{inr(order.delivery_fee_original)}</span>}
                  <span className={order.delivery_fee === 0 ? 'text-leaf-600' : ''}>{order.delivery_fee === 0 ? 'FREE' : inr(order.delivery_fee)}</span>
                </span>
              }
            />
            <BillLine label="GST & restaurant charges (5%)" value={inr(order.tax)} />
            <BillLine label="Platform fee" value={inr(order.platform_fee)} />
            <div className="flex items-center justify-between border-t border-dashed border-ink-200 pt-2.5">
              <span className="text-sm font-extrabold text-ink-950">Total paid</span>
              <span className="text-lg font-extrabold text-ink-950">{inr(order.total)}</span>
            </div>
            {order.savings > 0 && (
              <p className="flex items-center gap-1.5 rounded-xl bg-leaf-50 px-3 py-2 text-[12px] font-extrabold text-leaf-700">
                <Sparkles size={13} /> You saved {inr(order.savings)} on this order
                {order.points_earned > 0 && <span className="ml-auto text-amber-700">+{order.points_earned} pts</span>}
              </p>
            )}
          </div>
        </div>

        {/* Meta */}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-ink-50 p-3.5">
            <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">
              <MapPin size={12} /> Delivered to
            </p>
            <p className="mt-1 text-[12.5px] font-bold leading-relaxed text-ink-800">{order.address || 'Campus address'}</p>
            {order.campus && <p className="mt-0.5 text-[11px] font-semibold text-ink-500">{order.campus}</p>}
          </div>
          <div className="rounded-2xl bg-ink-50 p-3.5">
            <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">
              <CreditCard size={12} /> Payment
            </p>
            <p className="mt-1 text-[12.5px] font-bold text-ink-800">{order.payment_method}</p>
            <p className="mt-0.5 text-[11px] font-semibold capitalize text-ink-500">
              {order.payment_status} · {order.group_order_id ? 'Split with group, settled by owner' : 'Sandbox — no real money moved'}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2.5 border-t border-ink-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-2">
            {cancellable && (
              <Button variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => onCancel(order)} loading={cancelling}>
                Cancel order
              </Button>
            )}
            {isActive && (
              <Button variant="outline" onClick={onTrackOpen}>
                <RefreshCw size={14} /> Refresh status
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/restaurants/${order.restaurant_id}`} className="btn btn-outline btn-md" onClick={onClose}>
              <Store size={15} /> View kitchen
            </Link>
            {order.status !== 'cancelled' && order.restaurant_id !== 5 && (
              <Button onClick={() => onReorder(order)}>
                <RotateCcw size={15} /> Reorder
              </Button>
            )}
            {order.status === 'cancelled' && (
              <Button onClick={() => onReorder(order)}>
                <RotateCcw size={15} /> Order again
              </Button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  )
}

export default function Orders() {
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { refresh } = useAuth()
  const { replaceCart, openCart } = useCart()
  const { toast } = useToast()

  const [filter, setFilter] = useState('all')
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [detailId, setDetailId] = useState(() => {
    const fromState = location.state?.openOrder
    const fromQuery = searchParams.get('order')
    return fromState ? Number(fromState) : fromQuery ? Number(fromQuery) : null
  })
  const [detail, setDetail] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [cancelling, setCancelling] = useState(false)
  const [refreshingId, setRefreshingId] = useState(null)
  const [confirmCancel, setConfirmCancel] = useState(null)

  const load = useCallback(
    async (status = filter, { silent = false } = {}) => {
      if (!silent) setLoading(true)
      setError('')
      try {
        const res = await api.get('/orders', { params: status === 'all' ? {} : { status } })
        setData(res.data)
      } catch (err) {
        setError(getErrorMessage(err, 'Could not load your orders.'))
      } finally {
        setLoading(false)
      }
    },
    [filter],
  )

  useEffect(() => {
    load(filter)
  }, [filter, load])

  // Open a specific order when navigated with state or ?order=
  useEffect(() => {
    const fromState = location.state?.openOrder
    const fromQuery = searchParams.get('order')
    const id = fromState ? Number(fromState) : fromQuery ? Number(fromQuery) : null
    if (id && id !== detailId) setDetailId(id)
    if (fromState) {
      window.history.replaceState({}, document.title)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state, searchParams])

  useEffect(() => {
    if (!detailId) {
      setDetail(null)
      return
    }
    let active = true
    setDetailLoading(true)
    setDetailError('')
    api
      .get(`/orders/${detailId}`)
      .then((res) => {
        if (active) setDetail(res.data.order)
      })
      .catch((err) => {
        if (active) setDetailError(getErrorMessage(err, 'Could not load this order.'))
      })
      .finally(() => {
        if (active) setDetailLoading(false)
      })
    return () => {
      active = false
    }
  }, [detailId])

  const openOrder = (order) => {
    setDetail(order)
    setDetailId(order.id)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('order', String(order.id))
      return next
    }, { replace: true })
  }

  const closeOrder = () => {
    setDetailId(null)
    setDetail(null)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('order')
      return next
    }, { replace: true })
  }

  const doCancel = async () => {
    const order = confirmCancel
    if (!order) return
    setCancelling(true)
    try {
      const res = await api.post(`/orders/${order.id}/cancel`)
      toast(res.data.message, 'success', { duration: 4000 })
      setConfirmCancel(null)
      if (detailId === order.id) setDetail(res.data.order)
      await Promise.all([refresh(), load(filter, { silent: true })])
    } catch (err) {
      toast(getErrorMessage(err, 'Could not cancel this order.'), 'error')
      setConfirmCancel(null)
    } finally {
      setCancelling(false)
    }
  }

  const refreshDetail = async (order) => {
    setRefreshingId(order.id)
    try {
      const res = await api.get(`/orders/${order.id}`)
      setDetail(res.data.order)
      await load(filter, { silent: true })
      toast('Order status refreshed.', 'info', { duration: 1800 })
    } catch (err) {
      toast(getErrorMessage(err), 'error')
    } finally {
      setRefreshingId(null)
    }
  }

  const handleReorder = (order) => {
    const items = (order.items || []).filter((i) => i.menu_item_id)
    if (!items.length) {
      toast('These items are no longer on the menu. Explore the kitchen for fresh picks.', 'info')
      return
    }
    replaceCart(
      {
        id: order.restaurant_id,
        name: order.restaurant_name,
        image: order.restaurant_image,
        area: order.restaurant_area,
      },
      items.map((i) => ({ menu_item_id: i.menu_item_id, name: i.name, price: i.price, image: i.image, is_veg: i.is_veg, qty: i.qty })),
    )
    closeOrder()
    toast('Same order, back in your cart. Prices are today’s menu prices.', 'success')
    openCart()
  }

  const orders = data?.orders || []
  const counts = data?.counts || { all: 0, active: 0, delivered: 0, cancelled: 0 }
  const activeCount = useMemo(() => orders.filter((o) => ACTIVE_STATUSES.includes(o.status)).length, [orders])

  if (loading && !data) return <PageLoader label="Fetching your orders…" />
  if (error && !data) return <ErrorState message={error} onRetry={() => load(filter)} />

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">
            <ReceiptText size={13} /> Order history
          </p>
          <h1 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[34px]">My orders</h1>
          <p className="mt-1 text-sm font-medium text-ink-500">Track live orders, revisit your favourites and see exactly what you saved on every meal.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => load(filter)} disabled={loading}>
            <RefreshCw size={15} className={cn(loading && 'animate-spin')} /> Refresh
          </Button>
          <Link to="/explore" className="btn btn-primary btn-md">
            Order food <ArrowRight size={15} />
          </Link>
        </div>
      </div>

      {/* Summary chips */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {FILTERS.map((f) => {
          const active = filter === f.id
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={cn(
                'card flex items-center gap-3 p-4 text-left transition hover:-translate-y-0.5 hover:shadow-card-hover',
                active && 'border-brand-300 bg-brand-50/60 ring-1 ring-brand-200',
              )}
              aria-pressed={active}
            >
              <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-2xl', active ? 'bg-brand-500 text-white' : 'bg-ink-50 text-ink-500')}>
                <f.icon size={18} />
              </span>
              <div>
                <p className="text-xl font-extrabold leading-none text-ink-950">{counts[f.id] ?? 0}</p>
                <p className="mt-1 text-[11.5px] font-bold text-ink-500">{f.label}</p>
              </div>
            </button>
          )
        })}
      </div>

      {orders.length === 0 && !loading ? (
        <EmptyState
          icon={Utensils}
          title={filter === 'all' ? 'No orders yet' : `No ${filter} orders`}
          description={
            filter === 'active'
              ? 'You have no live orders right now. When you place one, you can track it here.'
              : filter === 'cancelled'
                ? 'Nothing cancelled — that’s a good thing.'
                : 'Your first student-priced meal is just a few taps away. Explore campus kitchens to get started.'
          }
          action={
            filter !== 'all' ? (
              <Button variant="outline" onClick={() => setFilter('all')}>
                View all orders
              </Button>
            ) : (
              <Link to="/explore" className="btn btn-primary btn-md">
                Explore kitchens <ArrowRight size={15} />
              </Link>
            )
          }
        />
      ) : (
        <div className={cn('space-y-3.5 transition-opacity', loading && 'opacity-60')}>
          {activeCount > 0 && filter === 'all' && (
            <p className="flex items-center gap-2 text-xs font-bold text-brand-700">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-brand-500" />
              </span>
              {activeCount} live order{activeCount === 1 ? '' : 's'} being prepared right now
            </p>
          )}
          {orders.map((o) => {
            const isActive = ACTIVE_STATUSES.includes(o.status)
            return (
              <article
                key={o.id}
                className={cn(
                  'card overflow-hidden transition hover:shadow-card-hover',
                  isActive && 'border-brand-200 bg-gradient-to-r from-brand-50/50 via-white to-white',
                )}
              >
                <button type="button" onClick={() => openOrder(o)} className="block w-full p-4 text-left sm:p-5">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="relative shrink-0">
                      <img src={o.restaurant_image} alt={o.restaurant_name} className="h-[72px] w-[72px] rounded-2xl object-cover sm:h-20 sm:w-20" />
                      {isActive && (
                        <span className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-brand-500 text-white shadow-glow ring-2 ring-white">
                          <Bike size={13} />
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusPill status={o.status} />
                        {o.group_order_id && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-violet-700">
                            <Users size={10} /> Group
                          </span>
                        )}
                        {o.savings > 0 && !isActive && (
                          <span className="rounded-full bg-leaf-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-leaf-700">Saved {inr(o.savings)}</span>
                        )}
                        <span className="text-[11px] font-bold text-ink-400">#{o.order_no}</span>
                      </div>
                      <h3 className="mt-1.5 truncate text-[17px] font-extrabold tracking-tight text-ink-950">{o.restaurant_name}</h3>
                      <p className="mt-0.5 truncate text-[12.5px] font-semibold text-ink-500">
                        {o.items_summary}
                        {o.item_count > 3 ? ` +${o.item_count - 3} more` : ''}
                      </p>
                      <p className="mt-1.5 text-[11.5px] font-semibold text-ink-400">
                        {formatShortDate(o.placed_at)} · {timeAgo(o.placed_at)} · {o.payment_method}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-4 border-t border-dashed border-ink-100 pt-3 sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                      <div className="text-left sm:text-right">
                        <p className="text-xl font-extrabold tracking-tight text-ink-950">{inr(o.total)}</p>
                        {isActive && <p className="text-[11px] font-extrabold text-brand-600">ETA ~{o.eta_minutes} mins</p>}
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-ink-50 px-3 py-1.5 text-[11.5px] font-extrabold text-ink-600 transition group-hover:bg-brand-50 group-hover:text-brand-700">
                        View details <ChevronRight size={13} />
                      </span>
                    </div>
                  </div>
                </button>
              </article>
            )
          })}
        </div>
      )}

      {/* Detail modal */}
      {(detail || detailLoading || detailError) && detailId && (
        <Modal open onClose={closeOrder} size="lg" className="sm:max-w-2xl" hideHeader>
          {detailLoading && !detail ? (
            <div className="space-y-4 py-2">
              <div className="flex gap-3.5">
                <Skeleton className="h-16 w-16 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-5 w-28 rounded-full" />
                  <Skeleton className="h-6 w-2/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
              </div>
              <Skeleton className="h-28 rounded-2xl" />
              <Skeleton className="h-40 rounded-2xl" />
              <Skeleton className="h-44 rounded-2xl" />
            </div>
          ) : detailError ? (
            <div className="py-4">
              <InlineNote tone="warn">{detailError}</InlineNote>
              <Button variant="outline" className="mt-3" onClick={closeOrder}>
                Close
              </Button>
            </div>
          ) : (
            detail && (
              <OrderDetail
                order={detail}
                onClose={closeOrder}
                onCancel={(o) => setConfirmCancel(o)}
                cancelling={cancelling}
                onReorder={handleReorder}
                onTrackOpen={() => refreshDetail(detail)}
              />
            )
          )}
          {detail && refreshingId === detail.id && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center rounded-[28px] bg-white/50">
              <Spinner size={22} />
            </div>
          )}
        </Modal>
      )}

      {/* Cancel confirm */}
      <Modal
        open={Boolean(confirmCancel)}
        onClose={() => !cancelling && setConfirmCancel(null)}
        title="Cancel this order?"
        subtitle={confirmCancel ? `${confirmCancel.restaurant_name} · #${confirmCancel.order_no}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmCancel(null)} disabled={cancelling}>
              Keep my order
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={doCancel} loading={cancelling}>
              Yes, cancel order
            </Button>
          </div>
        }
      >
        <div className="space-y-3 text-[13px] font-medium leading-relaxed text-ink-600">
          <p>
            The kitchen may have already started cooking. In this prototype, cancelling refunds your sandbox payment instantly and reverses any
            reward points earned on the order.
          </p>
          <InlineNote tone="warn">You can only cancel while an order is still “Placed” or “Preparing”.</InlineNote>
        </div>
      </Modal>
    </div>
  )
}
