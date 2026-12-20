import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BadgePercent,
  BrainCircuit,
  CalendarDays,
  ChevronRight,
  Clock,
  CreditCard,
  Flame,
  Gift,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Target,
  TrendingDown,
  TrendingUp,
  Trophy,
  Utensils,
  Wallet,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import { SpendTrendChart } from '../components/Charts'
import { Button, EmptyState, ErrorState, InlineNote, PageLoader, ProgressBar, StatusPill, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { ACTIVE_STATUSES, cn, formatShortDate, inr, timeAgo } from '../lib/utils'

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

const MEAL_LABELS = { breakfast: 'breakfast', lunch: 'lunch', snacks: 'snacks', dinner: 'dinner' }

export default function Dashboard() {
  const { user, refresh } = useAuth()
  const { addItem, openCart } = useCart()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/dashboard/student')
      setData(res.data)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your dashboard.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load])

  if (loading && !data) return <PageLoader label="Plating your dashboard…" />
  if (error && !data) return <ErrorState message={error} onRetry={load} />

  const { stats, budget, monthly_trend, recent_orders, active_subscription, recommendations, ai_context, top_deals, favourite_cuisines } = data
  const firstName = user?.name?.split(' ')[0] || 'Student'
  const activeOrder = recent_orders.find((o) => ACTIVE_STATUSES.includes(o.status))

  const quickAdd = (pick) => {
    const result = addItem(
      {
        id: pick.restaurant_id,
        name: pick.restaurant_name,
        image: pick.restaurant_image,
        area: pick.restaurant_area,
        cuisine: pick.restaurant_cuisine,
        delivery_time: pick.restaurant_delivery_time,
        student_discount_percent: pick.restaurant_student_discount,
      },
      { id: pick.id, name: pick.name, price: pick.price, image: pick.image, is_veg: pick.is_veg },
      1,
    )
    if (result === 'conflict') {
      toast('Your cart has items from another kitchen. Choose to start a fresh cart.', 'info')
      return
    }
    toast(`${pick.name} added to your cart.`, 'success')
    openCart()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">
            <CalendarDays size={13} /> {data.month_label}
          </p>
          <h1 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[34px]">
            {greeting()}, {firstName} 👋
          </h1>
          <p className="mt-1 text-sm font-medium text-ink-500">
            {activeOrder
              ? `Your ${activeOrder.restaurant_name} order is ${activeOrder.status.replace(/_/g, ' ')}.`
              : `You've saved ${inr(stats.month_savings)} this month. Ready for the next craving?`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="md" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={cn(loading && 'animate-spin')} /> Refresh
          </Button>
          <Link to="/explore" className="btn btn-primary btn-md">
            <Plus size={16} /> Order food
          </Link>
        </div>
      </div>

      {/* Active order strip */}
      {activeOrder && (
        <Link
          to="/orders"
          className="group flex flex-col gap-3 rounded-3xl border border-brand-200 bg-gradient-to-r from-brand-50 via-white to-amber-50 p-4 transition hover:shadow-card-hover sm:flex-row sm:items-center sm:gap-5 sm:p-5"
        >
          <img src={activeOrder.restaurant_image} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover sm:h-[72px] sm:w-[72px]" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={activeOrder.status} />
              <span className="text-[11px] font-bold text-ink-400">#{activeOrder.order_no}</span>
            </div>
            <p className="mt-1.5 truncate text-[15px] font-extrabold text-ink-900">
              {activeOrder.items_summary || activeOrder.restaurant_name} · {inr(activeOrder.total)}
            </p>
            <p className="text-xs font-semibold text-ink-500">
              {activeOrder.items?.slice(0, 2).map((i) => `${i.name} × ${i.qty}`).join(' · ')}
            </p>
          </div>
          <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-700">
              <Clock size={14} /> Arriving in ~{activeOrder.eta_minutes} mins
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-ink-500 transition group-hover:text-brand-600">
              Track order <ChevronRight size={14} />
            </span>
          </div>
        </Link>
      )}

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Wallet}
          label="Spent this month"
          value={inr(stats.month_spend)}
          hint={`${stats.month_orders} order${stats.month_orders === 1 ? '' : 's'} in ${data.month_label.split(' ')[0]}`}
          tone="brand"
        />
        <StatCard
          icon={TrendingDown}
          label="Saved this month"
          value={inr(stats.month_savings)}
          hint="Deals + pass + coupons + points"
          tone="green"
        />
        <StatCard
          icon={Gift}
          label="Reward points"
          value={`${stats.reward_points.toLocaleString('en-IN')} pts`}
          hint={`${stats.tier} tier · ${stats.lifetime_points.toLocaleString('en-IN')} lifetime`}
          tone="amber"
        />
        <StatCard
          icon={ShoppingBag}
          label="Total orders"
          value={stats.total_orders}
          hint={`${inr(stats.total_savings)} saved all-time`}
          tone="purple"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        {/* Spend trend */}
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink-900">Spending & savings trend</h2>
              <p className="mt-0.5 text-[13px] font-medium text-ink-500">Last 6 months of orders — what you spent vs. what CampusPass saved you.</p>
            </div>
            <div className="flex gap-2">
              <span className="rounded-full bg-ink-50 px-3 py-1.5 text-[11px] font-extrabold text-ink-600">
                6-mo spend <span className="text-ink-900">{inr(monthly_trend.reduce((s, m) => s + m.spend, 0))}</span>
              </span>
              <span className="hidden rounded-full bg-leaf-50 px-3 py-1.5 text-[11px] font-extrabold text-leaf-700 sm:inline">
                Saved {inr(monthly_trend.reduce((s, m) => s + m.savings, 0))}
              </span>
            </div>
          </div>
          <div className="mt-4">
            <SpendTrendChart data={monthly_trend} height={268} />
          </div>
        </section>

        {/* Budget + pass */}
        <div className="space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink-900">
                  <Target size={18} className="text-brand-500" /> Monthly food budget
                </h2>
                <p className="mt-0.5 text-[13px] font-medium text-ink-500">
                  {inr(budget.spent)} of {inr(budget.monthly)} used
                </p>
              </div>
              <Link to="/profile" className="rounded-full bg-ink-50 px-3 py-1.5 text-[11px] font-extrabold text-ink-600 transition hover:bg-ink-100">
                Edit budget
              </Link>
            </div>
            <div className="mt-5">
              <div className="flex items-end justify-between">
                <span className="text-[34px] font-extrabold leading-none tracking-tight text-ink-950">{budget.percent_used}%</span>
                <span className={cn('pb-1 text-sm font-extrabold', budget.is_over ? 'text-red-600' : 'text-leaf-600')}>
                  {budget.is_over ? `Over by ${inr(budget.spent - budget.monthly)}` : `${inr(budget.remaining)} remaining`}
                </span>
              </div>
              <ProgressBar
                value={budget.percent_used}
                className="mt-3 h-3"
                barClassName={cn(
                  budget.percent_used >= 95 ? 'bg-red-500' : budget.percent_used >= 75 ? 'bg-amber-500' : 'bg-gradient-to-r from-brand-500 to-amber-400',
                )}
              />
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-ink-50 p-3">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">Daily allowance</p>
                  <p className="mt-1 text-lg font-extrabold text-ink-900">{inr(Math.round(budget.monthly / 30))}</p>
                </div>
                <div className="rounded-2xl bg-brand-50/70 p-3">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-brand-600">Smart meal target</p>
                  <p className="mt-1 text-lg font-extrabold text-brand-700">{inr(budget.per_meal_budget)}</p>
                </div>
              </div>
              {budget.is_over && (
                <div className="mt-3">
                  <InlineNote tone="warn">You’re over budget this month. Try CampusAI with “Best value” to keep meals pocket-friendly.</InlineNote>
                </div>
              )}
            </div>
          </section>

          {/* Pass */}
          {active_subscription ? (
            <section className="relative overflow-hidden rounded-3xl bg-ink-950 p-5 text-white shadow-card sm:p-6">
              <div className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full bg-brand-500/30 blur-2xl" />
              <div className="relative">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-brand-300">CampusPass active</p>
                    <h2 className="mt-1 text-2xl font-extrabold tracking-tight">
                      {active_subscription.plan?.name} <span className="text-brand-400">·</span>{' '}
                      <span className="text-[15px] font-bold text-ink-300">{active_subscription.days_left} days left</span>
                    </h2>
                  </div>
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-white/10 text-brand-300">
                    <CreditCard size={20} />
                  </span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-full bg-brand-500 px-3 py-1 text-[11px] font-extrabold">{active_subscription.plan?.discount_percent}% extra off</span>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-ink-200">
                    Free delivery over {inr(active_subscription.plan?.free_delivery_min)}
                  </span>
                  <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-ink-200">{active_subscription.plan?.reward_multiplier}× points</span>
                </div>
                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/10 pt-4">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Orders used</p>
                    <p className="mt-0.5 text-lg font-extrabold">{active_subscription.orders_used}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Saved with pass</p>
                    <p className="mt-0.5 text-lg font-extrabold text-brand-300">{inr(active_subscription.savings_total)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Renews</p>
                    <p className="mt-0.5 text-lg font-extrabold">{active_subscription.days_left}d</p>
                  </div>
                </div>
                <div className="mt-4">
                  <ProgressBar value={active_subscription.progress_percent} className="bg-white/10" barClassName="bg-brand-500" />
                  <p className="mt-1.5 text-[11px] font-semibold text-ink-400">
                    Valid till {formatShortDate(active_subscription.expires_at)} · auto-renew {active_subscription.auto_renew ? 'on' : 'off'}
                  </p>
                </div>
                <Link to="/campuspass" className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-300 transition hover:text-brand-200">
                  Manage CampusPass <ArrowRight size={14} />
                </Link>
              </div>
            </section>
          ) : (
            <section className="card overflow-hidden bg-gradient-to-br from-brand-50 to-amber-50 p-5 sm:p-6">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-500 text-white shadow-glow">
                <CreditCard size={20} />
              </span>
              <h2 className="mt-4 text-lg font-extrabold tracking-tight text-ink-900">Unlock extra savings with CampusPass</h2>
              <p className="mt-1 text-[13px] font-medium leading-relaxed text-ink-600">
                Get 5–15% extra off every order, free delivery and up to 3× reward points. Plans start at ₹25.
              </p>
              <Link to="/campuspass" className="btn btn-dark btn-md mt-4">
                See plans <ArrowRight size={15} />
              </Link>
            </section>
          )}
        </div>
      </div>

      {/* AI picks */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 text-white shadow-lg">
              <BrainCircuit size={20} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink-900">CampusAI picks for {MEAL_LABELS[ai_context?.meal_type] || 'your next meal'}</h2>
              <p className="mt-0.5 text-[13px] font-medium text-ink-500">
                Tuned to your {inr(ai_context?.budget)} meal budget, diet preference and best-value goal.
              </p>
            </div>
          </div>
          <Link to="/ai-meals" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-violet-600 hover:text-violet-700">
            Open meal planner <ArrowRight size={15} />
          </Link>
        </div>

        {recommendations.length === 0 ? (
          <div className="mt-5">
            <EmptyState icon={Sparkles} title="No picks yet" description="Add a few favourite cuisines in your profile so CampusAI can tune recommendations." />
          </div>
        ) : (
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {recommendations.map((p, idx) => (
              <div key={p.id} className="group flex flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-card-hover">
                <div className="relative h-36 overflow-hidden">
                  <img src={p.image} alt={p.name} className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                  <div className="absolute inset-0 bg-gradient-to-t from-ink-950/60 to-transparent" />
                  {idx === 0 && (
                    <span className="absolute left-3 top-3 rounded-full bg-violet-600 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow">
                      Top pick
                    </span>
                  )}
                  <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-violet-700 shadow-sm">
                    {p.match_score}% match
                  </span>
                  <span className="absolute bottom-2.5 left-3 text-[11px] font-bold text-white/90">{p.restaurant_name}</span>
                </div>
                <div className="flex flex-1 flex-col p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-sm font-extrabold leading-snug text-ink-900">
                      <VegMark isVeg={p.is_veg} size="sm" /> {p.name}
                    </p>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-ink-500">
                    {inr(p.price)} · {p.protein}g protein · {p.calories} kcal
                  </p>
                  <ul className="mt-2.5 flex-1 space-y-1">
                    {p.reasons.slice(0, 2).map((r) => (
                      <li key={r} className="flex items-start gap-1.5 text-[11.5px] font-semibold leading-snug text-violet-800">
                        <Sparkles size={11} className="mt-0.5 shrink-0" /> {r}
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => quickAdd(p)}
                      className="btn btn-primary btn-sm flex-1"
                    >
                      <Plus size={14} /> Add {inr(p.price)}
                    </button>
                    <Link
                      to={`/restaurants/${p.restaurant_id}`}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-50 text-ink-600 transition hover:bg-ink-100 hover:text-ink-900"
                      aria-label={`View ${p.restaurant_name}`}
                    >
                      <ArrowUpRight size={15} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
        {/* Recent orders */}
        <section className="card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink-900">Recent orders</h2>
              <p className="mt-0.5 text-[13px] font-medium text-ink-500">Your last few cravings and what they cost.</p>
            </div>
            <Link to="/orders" className="inline-flex items-center gap-1 text-sm font-extrabold text-brand-600 hover:text-brand-700">
              View all <ArrowRight size={14} />
            </Link>
          </div>

          {recent_orders.length === 0 ? (
            <div className="mt-5">
              <EmptyState
                icon={Utensils}
                title="No orders yet"
                description="Your first student-priced meal is a tap away."
                action={
                  <Link to="/explore" className="btn btn-primary btn-md">
                    Explore kitchens
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-ink-100">
              {recent_orders.map((o) => (
                <li key={o.id} className="flex items-center gap-3.5 py-3.5 first:pt-0 last:pb-0">
                  <img src={o.restaurant_image} alt={o.restaurant_name} className="h-14 w-14 shrink-0 rounded-2xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-extrabold text-ink-900">{o.restaurant_name}</p>
                      <StatusPill status={o.status} />
                    </div>
                    <p className="mt-0.5 truncate text-xs font-semibold text-ink-500">
                      {o.items_summary || `${o.item_count} items`} · {timeAgo(o.placed_at)}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-sm font-extrabold text-ink-900">{inr(o.total)}</p>
                    {o.savings > 0 && <p className="text-[11px] font-extrabold text-leaf-600">saved {inr(o.savings)}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/orders', { state: { openOrder: o.id } })}
                    className="hidden h-9 w-9 shrink-0 place-items-center rounded-full bg-ink-50 text-ink-500 transition hover:bg-brand-50 hover:text-brand-600 sm:grid"
                    aria-label={`View order ${o.order_no}`}
                  >
                    <ChevronRight size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Deals + cuisines */}
        <div className="space-y-5">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink-900">
                <BadgePercent size={18} className="text-brand-500" /> Deals for you
              </h2>
              <Link to="/explore" className="text-xs font-extrabold text-brand-600 hover:underline">
                See all
              </Link>
            </div>
            <div className="mt-4 space-y-3">
              {top_deals.map((d) => (
                <div key={d.id} className="flex items-center gap-3 rounded-2xl border border-ink-100 p-2.5 transition hover:border-brand-200 hover:bg-brand-50/40">
                  <img src={d.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-extrabold text-ink-900">{d.title}</p>
                    <p className="truncate text-[11.5px] font-semibold text-ink-500">{d.subtitle}</p>
                  </div>
                  <span className="shrink-0 rounded-lg border border-dashed border-brand-300 bg-brand-50 px-2 py-1 text-[10.5px] font-extrabold tracking-wider text-brand-700">
                    {d.code}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {favourite_cuisines.length > 0 && (
            <section className="card p-5 sm:p-6">
              <h2 className="text-lg font-extrabold tracking-tight text-ink-900">Your taste profile</h2>
              <p className="mt-0.5 text-[13px] font-medium text-ink-500">Cuisines you order most often.</p>
              <div className="mt-4 space-y-3.5">
                {favourite_cuisines.map((c, i) => (
                  <div key={c.name}>
                    <div className="flex items-center justify-between text-xs font-bold text-ink-700">
                      <span>{c.name}</span>
                      <span className="text-ink-400">{c.orders} orders · {c.percent}%</span>
                    </div>
                    <ProgressBar
                      value={c.percent}
                      className="mt-1.5 h-2"
                      barClassName={['bg-brand-500', 'bg-leaf-500', 'bg-violet-500'][i % 3]}
                    />
                  </div>
                ))}
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-2xl bg-ink-50 px-3.5 py-2.5 text-[11.5px] font-semibold text-ink-500">
                <Flame size={14} className="shrink-0 text-brand-500" /> Keep exploring new kitchens to climb the reward tiers faster.
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
