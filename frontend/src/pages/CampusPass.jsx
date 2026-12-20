import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Bike,
  Check,
  ChevronDown,
  CreditCard,
  Crown,
  Flame,
  Gift,
  HelpCircle,
  RefreshCw,
  Repeat,
  ShieldCheck,
  Sparkles,
  Star,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react'
import { Button, ErrorState, InlineNote, Modal, PageLoader, ProgressBar, Toggle } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { cn, formatShortDate, inr } from '../lib/utils'

const ACCENTS = {
  green: { ring: 'ring-leaf-500', chip: 'bg-leaf-50 text-leaf-700', bar: 'bg-leaf-500', glow: 'from-leaf-500 to-emerald-700' },
  orange: { ring: 'ring-brand-500', chip: 'bg-brand-50 text-brand-700', bar: 'bg-brand-500', glow: 'from-brand-500 to-amber-500' },
  dark: { ring: 'ring-ink-900', chip: 'bg-ink-100 text-ink-800', bar: 'bg-ink-900', glow: 'from-ink-800 to-ink-950' },
  gold: { ring: 'ring-amber-500', chip: 'bg-amber-50 text-amber-800', bar: 'bg-amber-500', glow: 'from-amber-400 to-amber-600' },
}

const PAYMENT_METHODS = ['UPI sandbox', 'Card sandbox', 'Cash on delivery']

const FAQS = [
  {
    q: 'How does CampusPass stack with my student discount?',
    a: 'Your verified student discount is applied first on the item subtotal. The CampusPass percentage is then applied on top, followed by any coupon or reward points. You will see every line itemised in your bill.',
  },
  {
    q: 'When is delivery free?',
    a: 'Every active CampusPass gives free delivery once your item subtotal crosses the plan’s threshold (₹199 for Lite, ₹99 for Plus, Pro and Semester Pro). Below that, the restaurant’s regular delivery fee applies.',
  },
  {
    q: 'Do I earn more reward points with a pass?',
    a: 'Yes. Base earnings are 1 point per ₹20 spent. Lite keeps 1×, Plus doubles it to 2×, and Pro / Semester Pro triple it to 3×. Points are credited as soon as your order is placed.',
  },
  {
    q: 'Can I switch or cancel my plan?',
    a: 'Anytime. Switching plans instantly replaces your current pass with the new one for a fresh term. Turning off auto-renew keeps your pass active until it expires, with no further charges.',
  },
  {
    q: 'Is this real billing?',
    a: 'No. CampusPass is a prototype for the Swiggy Food for Thought Challenge 2.0. All “payments” run in sandbox mode, generate a demo payment reference and never charge real money.',
  },
]

export default function CampusPass() {
  const { subscription, setSubscription, refresh, user } = useAuth()
  const { toast } = useToast()
  const [plans, setPlans] = useState([])
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedPlan, setSelectedPlan] = useState(null)
  const [paymentMethod, setPaymentMethod] = useState('UPI sandbox')
  const [subscribing, setSubscribing] = useState(false)
  const [togglingRenew, setTogglingRenew] = useState(false)
  const [openFaq, setOpenFaq] = useState(0)
  const [calcOrders, setCalcOrders] = useState(16)
  const [calcAvg, setCalcAvg] = useState(170)
  const [calcPlanId, setCalcPlanId] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [plansRes, meRes] = await Promise.all([api.get('/subscriptions/plans'), api.get('/subscriptions/me')])
      setPlans(plansRes.data.plans || [])
      setData(meRes.data)
      setSubscription(meRes.data.subscription || null)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load CampusPass plans.'))
    } finally {
      setLoading(false)
    }
  }, [setSubscription])

  useEffect(() => {
    load()
  }, [load])

  const activePlans = useMemo(() => plans.filter((p) => p.is_active).sort((a, b) => a.sort_order - b.sort_order), [plans])
  const current = data?.subscription || subscription
  const isActive = current?.status === 'active' && data?.subscription
  const usage = data?.usage

  useEffect(() => {
    if (!calcPlanId && activePlans.length) setCalcPlanId(activePlans[1]?.id || activePlans[0].id)
  }, [activePlans, calcPlanId])

  const calcPlan = activePlans.find((p) => p.id === calcPlanId) || activePlans[0]
  const calc = useMemo(() => {
    if (!calcPlan) return null
    const monthlyFee = calcPlan.price * (30 / calcPlan.duration_days)
    const passSavings = (calcOrders * calcAvg * calcPlan.discount_percent) / 100
    const qualifiesFree = calcAvg >= calcPlan.free_delivery_min
    const deliverySavings = qualifiesFree ? calcOrders * 29 : 0
    const extraPoints = calcOrders * Math.floor(calcAvg / 20) * calcPlan.reward_multiplier
    const total = passSavings + deliverySavings
    const net = total - monthlyFee
    return { monthlyFee, passSavings, deliverySavings, total, net, extraPoints, qualifiesFree, roi: monthlyFee > 0 ? Math.round((total / monthlyFee) * 100) : 0 }
  }, [calcPlan, calcOrders, calcAvg])

  const handleSubscribe = async () => {
    if (!selectedPlan) return
    setSubscribing(true)
    try {
      const res = await api.post('/subscriptions/subscribe', { plan_id: selectedPlan.id, payment_method: paymentMethod })
      toast(res.data.message || `${selectedPlan.name} activated!`, 'success', { duration: 4500 })
      setSelectedPlan(null)
      await refresh()
      await load()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not activate this plan.'), 'error')
    } finally {
      setSubscribing(false)
    }
  }

  const handleAutoRenew = async (value) => {
    setTogglingRenew(true)
    try {
      const res = await api.post('/subscriptions/auto-renew', { auto_renew: value })
      toast(res.data.message, 'success')
      setData((d) => (d ? { ...d, subscription: res.data.subscription } : d))
      setSubscription(res.data.subscription)
    } catch (err) {
      toast(getErrorMessage(err), 'error')
    } finally {
      setTogglingRenew(false)
    }
  }

  if (loading && !data) return <PageLoader label="Loading CampusPass plans…" />
  if (error && !data) return <ErrorState message={error} onRetry={load} />

  const isRenewal = selectedPlan && current?.plan?.id === selectedPlan.id
  const isSwitch = selectedPlan && current?.plan && current.plan.id !== selectedPlan.id

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">
            <CreditCard size={13} /> CampusPass membership
          </p>
          <h1 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[34px]">
            {isActive ? `You’re on CampusPass ${current.plan?.name}` : 'One pass. Every meal cheaper.'}
          </h1>
          <p className="mt-1 max-w-2xl text-sm font-medium text-ink-500">
            {isActive
              ? `${current.days_left} days left · valid till ${formatShortDate(current.expires_at)}. Stack it on every student deal.`
              : 'Choose a plan, pay in sandbox mode and watch the discounts stack on every order. Most students break even in 2–3 orders.'}
          </p>
        </div>
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-ink-950 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wide text-brand-300">
          <ShieldCheck size={13} /> Sandbox billing
        </span>
      </div>

      {/* Active membership */}
      {isActive ? (
        <section className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
          <div className="relative overflow-hidden rounded-[32px] bg-ink-950 p-6 text-white shadow-card sm:p-8">
            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-500/35 blur-3xl" />
            <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.07]" />
            <div className="relative flex h-full flex-col">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-brand-300">Swiggy CampusPass</p>
                  <h2 className="mt-1.5 text-[34px] font-extrabold leading-none tracking-[-0.03em]">
                    {current.plan?.name}
                  </h2>
                  <p className="mt-1.5 text-[13px] font-semibold text-ink-300">{current.plan?.tagline}</p>
                </div>
                <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 text-white shadow-glow">
                  <Crown size={26} />
                </span>
              </div>

              <div className="mt-6 flex flex-wrap gap-2">
                <span className="rounded-full bg-brand-500 px-3 py-1.5 text-[11.5px] font-extrabold">{current.plan?.discount_percent}% extra off</span>
                <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11.5px] font-extrabold text-ink-100">
                  Free delivery over {inr(current.plan?.free_delivery_min)}
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1.5 text-[11.5px] font-extrabold text-ink-100">{current.plan?.reward_multiplier}× reward points</span>
              </div>

              <div className="mt-auto pt-7">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-ink-300">Pass validity</span>
                  <span className="text-white">{current.days_left} of {current.total_days} days left</span>
                </div>
                <ProgressBar value={current.progress_percent} className="mt-2 h-2.5 bg-white/10" barClassName="bg-gradient-to-r from-brand-400 to-amber-300" />
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11.5px] font-semibold text-ink-400">
                  <span>Started {formatShortDate(current.started_at)}</span>
                  <span>Renews/expires {formatShortDate(current.expires_at)}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-extrabold text-ink-900">Your pass at work</h3>
              <Toggle
                checked={Boolean(current.auto_renew)}
                onChange={handleAutoRenew}
                disabled={togglingRenew}
                label="Auto-renew"
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                { icon: Banknote, label: 'Saved with this pass', value: inr(usage?.savings_total ?? current.savings_total), tone: 'bg-leaf-50 text-leaf-700' },
                { icon: Bike, label: 'Free deliveries used', value: usage?.free_deliveries ?? current.orders_used, tone: 'bg-brand-50 text-brand-700' },
                { icon: TrendingUp, label: 'Savings this month', value: inr(usage?.savings_this_month || 0), tone: 'bg-violet-50 text-violet-700' },
                { icon: Zap, label: 'Orders this month', value: usage?.orders_this_month ?? 0, tone: 'bg-amber-50 text-amber-700' },
              ].map((s) => (
                <div key={s.label} className={cn('rounded-2xl p-4 ring-1 ring-inset ring-black/[0.03]', s.tone)}>
                  <s.icon size={18} />
                  <p className="mt-3 text-xl font-extrabold tracking-tight">{s.value}</p>
                  <p className="text-[11px] font-bold opacity-75">{s.label}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2 rounded-2xl bg-ink-50 p-4 text-[12px] font-semibold text-ink-600">
              <div className="flex items-center justify-between">
                <span className="text-ink-400">Plan price</span>
                <span className="font-extrabold text-ink-900">{inr(current.plan?.price)} / {current.plan?.duration_days} days</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-400">Payment ref</span>
                <span className="font-mono text-[11px] font-bold text-ink-800">{current.payment_ref}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-400">Payment method</span>
                <span className="font-bold text-ink-800">{current.payment_method}</span>
              </div>
            </div>
            {usage && (
              <p className="mt-3 text-[11.5px] font-semibold text-leaf-700">
                🎉 You’ve already saved {inr(usage.savings_total)} — that’s {Math.round((usage.savings_total / Math.max(1, current.plan?.price || 1)) * 100)}% of this pass’s price back in your pocket.
              </p>
            )}
          </div>
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: Sparkles, title: 'Extra % off, stacked', body: 'On top of your verified student discount at every partner kitchen.' },
            { icon: Bike, title: 'Free delivery built in', body: 'No delivery fee once your order crosses the plan threshold.' },
            { icon: Gift, title: 'Faster reward points', body: 'Earn 2× or 3× points and redeem them for real ₹ off.' },
          ].map((b) => (
            <div key={b.title} className="card flex items-start gap-3.5 p-5">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <b.icon size={20} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-ink-900">{b.title}</p>
                <p className="mt-0.5 text-[12.5px] font-medium leading-relaxed text-ink-500">{b.body}</p>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Plans */}
      <section>
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Choose your CampusPass</h2>
            <p className="mt-1 text-sm font-medium text-ink-500">Switch or renew anytime. Prices shown include the full term.</p>
          </div>
          <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-600 hover:text-brand-700">
            Back to kitchens <ArrowRight size={15} />
          </Link>
        </div>

        <div className="mt-5 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {activePlans.map((plan) => {
            const accent = ACCENTS[plan.accent] || ACCENTS.orange
            const popular = plan.is_popular
            const isCurrent = isActive && current?.plan?.id === plan.id
            const perDay = Math.max(1, Math.round(plan.price / plan.duration_days))
            return (
              <div
                key={plan.id}
                className={cn(
                  'relative flex flex-col rounded-[28px] border p-6 transition duration-300 hover:-translate-y-1.5',
                  popular
                    ? 'border-brand-500 bg-ink-950 text-white shadow-[0_28px_60px_-24px_rgba(252,128,25,0.55)]'
                    : 'border-ink-100 bg-white text-ink-900 shadow-soft hover:shadow-card-hover',
                  isCurrent && !popular && 'ring-2 ring-brand-500 ring-offset-2',
                )}
              >
                {popular && (
                  <span className="absolute -top-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full bg-brand-500 px-3.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-glow">
                    <Star size={11} fill="currentColor" strokeWidth={0} /> Most popular
                  </span>
                )}
                {isCurrent && (
                  <span className="absolute right-4 top-4 rounded-full bg-leaf-500 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white">
                    Your plan
                  </span>
                )}
                <div className="mt-2 flex items-center gap-2">
                  <span className={cn('grid h-10 w-10 place-items-center rounded-2xl', popular ? 'bg-white/10 text-brand-300' : accent.chip)}>
                    {plan.name === 'Lite' ? <Zap size={19} /> : plan.name === 'Plus' ? <Sparkles size={19} /> : plan.name === 'Pro' ? <Flame size={19} /> : <Crown size={19} />}
                  </span>
                  <div>
                    <h3 className="text-xl font-extrabold leading-none tracking-tight">{plan.name}</h3>
                    <p className={cn('mt-1 text-[11px] font-bold', popular ? 'text-ink-400' : 'text-ink-400')}>{plan.duration_days} days · ≈ {inr(perDay)}/day</p>
                  </div>
                </div>
                <p className={cn('mt-4 min-h-[42px] text-[13px] font-medium leading-relaxed', popular ? 'text-ink-300' : 'text-ink-500')}>{plan.tagline}</p>
                <div className="mt-3 flex items-end gap-2">
                  <span className="text-[40px] font-extrabold leading-none tracking-tight">{inr(plan.price)}</span>
                  {plan.duration_days > 30 && (
                    <span className={cn('mb-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-extrabold', popular ? 'bg-leaf-500/20 text-leaf-300' : 'bg-leaf-50 text-leaf-700')}>
                      {inr(Math.round((plan.price / plan.duration_days) * 30))}/mo
                    </span>
                  )}
                </div>

                <div className={cn('mt-5 grid grid-cols-3 gap-2 rounded-2xl p-3 text-center', popular ? 'bg-white/[0.06]' : 'bg-ink-50')}>
                  <div>
                    <p className="text-lg font-extrabold leading-none text-brand-500">{plan.discount_percent}%</p>
                    <p className={cn('mt-1 text-[9.5px] font-extrabold uppercase tracking-wide', popular ? 'text-ink-400' : 'text-ink-400')}>Extra off</p>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold leading-none text-brand-500">{inr(plan.free_delivery_min)}</p>
                    <p className={cn('mt-1 text-[9.5px] font-extrabold uppercase tracking-wide', popular ? 'text-ink-400' : 'text-ink-400')}>Free delivery over</p>
                  </div>
                  <div>
                    <p className="text-lg font-extrabold leading-none text-brand-500">{plan.reward_multiplier}×</p>
                    <p className={cn('mt-1 text-[9.5px] font-extrabold uppercase tracking-wide', popular ? 'text-ink-400' : 'text-ink-400')}>Points</p>
                  </div>
                </div>

                <ul className="mt-5 flex-1 space-y-2.5">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-[12.5px] font-semibold leading-snug">
                      <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full', popular ? 'bg-brand-500 text-white' : 'bg-leaf-50 text-leaf-600')}>
                        <Check size={10} strokeWidth={3.4} />
                      </span>
                      <span className={popular ? 'text-ink-200' : 'text-ink-700'}>{f}</span>
                    </li>
                  ))}
                </ul>

                <Button
                  variant={popular || isCurrent ? 'primary' : 'outline'}
                  size="md"
                  className="mt-6 w-full"
                  onClick={() => {
                    setSelectedPlan(plan)
                    setPaymentMethod('UPI sandbox')
                  }}
                >
                  {isCurrent ? <><Repeat size={15} /> Renew {plan.name}</> : isActive ? `Switch to ${plan.name}` : `Get ${plan.name}`}
                </Button>
              </div>
            )
          })}
        </div>
      </section>

      {/* Savings calculator + FAQ */}
      <section className="grid items-start gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="card p-5 sm:p-6">
          <span className="eyebrow">
            <TrendingUp size={13} /> Savings calculator
          </span>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-ink-950">Will a pass pay for itself?</h2>
          <p className="mt-1 text-[13px] font-medium text-ink-500">Slide in your typical month and pick a plan. Estimates assume 5% GST is not charged on the pass fee.</p>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between text-[13px] font-bold text-ink-800">
                <label htmlFor="calc-orders">Orders per month</label>
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-brand-700">{calcOrders}</span>
              </div>
              <input id="calc-orders" type="range" min="4" max="40" step="1" value={calcOrders} onChange={(e) => setCalcOrders(Number(e.target.value))} className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-brand-500" />
            </div>
            <div>
              <div className="flex items-center justify-between text-[13px] font-bold text-ink-800">
                <label htmlFor="calc-avg">Average order value</label>
                <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-brand-700">{inr(calcAvg)}</span>
              </div>
              <input id="calc-avg" type="range" min="80" max="450" step="10" value={calcAvg} onChange={(e) => setCalcAvg(Number(e.target.value))} className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-brand-500" />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {activePlans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setCalcPlanId(p.id)}
                className={cn(
                  'rounded-full px-4 py-2 text-xs font-extrabold ring-1 ring-inset transition',
                  calcPlanId === p.id ? 'bg-ink-900 text-white ring-ink-900' : 'bg-white text-ink-600 ring-ink-200 hover:text-ink-900',
                )}
              >
                {p.name} · {inr(p.price)}
              </button>
            ))}
          </div>

          {calc && (
            <div className="mt-5 rounded-3xl bg-ink-950 p-5 text-white">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-brand-300">Estimated net savings / month</p>
                  <p className={cn('mt-1 text-[38px] font-extrabold leading-none tracking-tight', calc.net >= 0 ? 'text-leaf-400' : 'text-red-400')}>
                    {calc.net >= 0 ? '+' : '−'}{inr(Math.abs(calc.net))}
                  </p>
                </div>
                <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-extrabold">
                  {calcPlan.name} · {calc.roi}% return on pass fee
                </span>
              </div>
              <div className="mt-4 grid gap-2.5 border-t border-white/10 pt-4 text-[12.5px] font-semibold sm:grid-cols-2">
                <div className="flex justify-between gap-3">
                  <span className="text-ink-400">{calcPlan.discount_percent}% extra off {calcOrders} orders</span>
                  <span className="font-extrabold text-leaf-400">+{inr(Math.round(calc.passSavings))}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-ink-400">Delivery saved ({calcOrders} × ₹29)</span>
                  <span className="font-extrabold text-leaf-400">+{inr(calc.deliverySavings)}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-ink-400">Pass fee ({calcPlan.duration_days}-day plan)</span>
                  <span className="font-extrabold text-red-300">−{inr(Math.round(calc.monthlyFee))}</span>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-ink-400">Points earned / month</span>
                  <span className="font-extrabold text-brand-300">{calc.extraPoints} pts</span>
                </div>
              </div>
              {!calc.qualifiesFree && (
                <p className="mt-3 text-[11px] font-semibold text-amber-300">
                  Heads up: at {inr(calcAvg)} per order, you’re below this plan’s {inr(calcPlan.free_delivery_min)} free-delivery threshold, so delivery savings are shown as ₹0 here.
                </p>
              )}
            </div>
          )}
          <Button
            className="mt-5 w-full sm:w-auto"
            onClick={() => {
              const plan = activePlans.find((p) => p.id === calcPlanId)
              if (plan) {
                setSelectedPlan(plan)
                setPaymentMethod('UPI sandbox')
              }
            }}
          >
            Get {calcPlan?.name || 'CampusPass'} <ArrowRight size={15} />
          </Button>
        </div>

        <div className="card p-5 sm:p-6">
          <span className="eyebrow">
            <HelpCircle size={13} /> Questions, answered
          </span>
          <h2 className="mt-2 text-xl font-extrabold tracking-tight text-ink-950">CampusPass FAQs</h2>
          <div className="mt-4 divide-y divide-ink-100">
            {FAQS.map((f, i) => {
              const open = openFaq === i
              return (
                <div key={f.q} className="py-1">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(open ? -1 : i)}
                    className="flex w-full items-center justify-between gap-3 py-3 text-left text-[13.5px] font-extrabold text-ink-900"
                    aria-expanded={open}
                  >
                    {f.q}
                    <ChevronDown size={16} className={cn('shrink-0 text-ink-400 transition', open && 'rotate-180 text-brand-500')} />
                  </button>
                  {open && <p className="animate-fade-in pb-3 text-[13px] font-medium leading-relaxed text-ink-600">{f.a}</p>}
                </div>
              )
            })}
          </div>
          <div className="mt-4">
            <InlineNote>
              Prototype note: CampusPass is a concept membership for the Swiggy Food for Thought Challenge 2.0 and is not a live Swiggy product. All billing is simulated.
            </InlineNote>
          </div>
        </div>
      </section>

      {/* Subscribe modal */}
      <Modal
        open={Boolean(selectedPlan)}
        onClose={() => !subscribing && setSelectedPlan(null)}
        title={isRenewal ? `Renew CampusPass ${selectedPlan?.name}` : `${isSwitch ? 'Switch to' : 'Activate'} CampusPass ${selectedPlan?.name}`}
        subtitle={selectedPlan?.tagline}
        size="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-semibold text-ink-400">Sandbox payment · No real money charged</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setSelectedPlan(null)} disabled={subscribing}>
                Cancel
              </Button>
              <Button onClick={handleSubscribe} loading={subscribing}>
                Pay {inr(selectedPlan?.price)} (sandbox) <ArrowRight size={15} />
              </Button>
            </div>
          </div>
        }
      >
        {selectedPlan && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-ink-50 p-4">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-950 text-brand-400">
                  <CreditCard size={22} />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-ink-900">CampusPass {selectedPlan.name}</p>
                  <p className="text-xs font-semibold text-ink-500">
                    {selectedPlan.duration_days} days · {selectedPlan.discount_percent}% extra off · free delivery over {inr(selectedPlan.free_delivery_min)}
                  </p>
                </div>
              </div>
              <p className="shrink-0 text-xl font-extrabold text-ink-950">{inr(selectedPlan.price)}</p>
            </div>

            <ul className="grid gap-2 sm:grid-cols-2">
              {selectedPlan.features.slice(0, 6).map((f) => (
                <li key={f} className="flex items-start gap-2 text-xs font-semibold text-ink-700">
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-leaf-50 text-leaf-600">
                    <Check size={10} strokeWidth={3.4} />
                  </span>
                  {f}
                </li>
              ))}
            </ul>

            {isSwitch && (
              <InlineNote tone="warn">
                Switching from <span className="font-extrabold">{current.plan.name}</span> to {selectedPlan.name} starts a fresh {selectedPlan.duration_days}-day term and replaces your current pass. Unused days on {current.plan.name} are not refunded in this prototype.
              </InlineNote>
            )}
            {isRenewal && (
              <InlineNote tone="success">
                {selectedPlan.duration_days} days will be added to your current pass and auto-renew will be switched on.
              </InlineNote>
            )}

            <div>
              <p className="label">Sandbox payment method</p>
              <div className="grid gap-2 sm:grid-cols-3">
                {PAYMENT_METHODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPaymentMethod(m)}
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-extrabold transition',
                      paymentMethod === m ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-ink-200 bg-white text-ink-600 hover:border-brand-200',
                    )}
                  >
                    {paymentMethod === m && <BadgeCheck size={14} />}
                    {m.replace(' sandbox', '')}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-ink-200 p-4 text-[11.5px] font-medium leading-relaxed text-ink-500">
              <p className="mb-1 font-extrabold text-ink-800">What happens when you tap pay</p>
              A demo payment reference is generated, your pass becomes active instantly, the discounts apply on your next quote, and a notification lands in your inbox. No real payment gateway is involved.
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
