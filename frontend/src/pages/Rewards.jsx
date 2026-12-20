import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Award,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Copy,
  Crown,
  Flame,
  Gift,
  History,
  Info,
  Medal,
  PartyPopper,
  Pizza,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Star,
  Target,
  Ticket,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  Utensils,
  Cookie,
  Zap,
} from 'lucide-react'
import { Avatar, Button, CopyButton, EmptyState, ErrorState, InlineNote, Modal, PageLoader, ProgressBar, Spinner } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { cn, formatShortDate, inr, timeAgo } from '../lib/utils'

const TIER_STYLES = {
  Bronze: { chip: 'bg-orange-50 text-orange-800 ring-orange-200', bar: 'from-orange-400 to-amber-600', icon: Award },
  Silver: { chip: 'bg-slate-100 text-slate-700 ring-slate-200', bar: 'from-slate-300 to-slate-500', icon: Medal },
  Gold: { chip: 'bg-amber-100 text-amber-800 ring-amber-300', bar: 'from-amber-300 to-amber-500', icon: Trophy },
  Platinum: { chip: 'bg-violet-100 text-violet-800 ring-violet-200', bar: 'from-violet-400 to-indigo-600', icon: Crown },
}

const CHALLENGE_ICONS = { flame: Flame, utensils: Utensils, users: Users, star: Star, target: Target, zap: Zap, trending: TrendingUp, gift: Gift, cookie: Cookie }
const CATALOG_ICONS = { cookie: Cookie, utensils: Utensils, pizza: Pizza, party: PartyPopper }
const CATALOG_ACCENTS = {
  orange: { bg: 'from-brand-500 to-amber-500', soft: 'bg-brand-50 text-brand-700', ring: 'ring-brand-100' },
  green: { bg: 'from-leaf-500 to-emerald-600', soft: 'bg-leaf-50 text-leaf-700', ring: 'ring-leaf-100' },
  amber: { bg: 'from-amber-400 to-orange-500', soft: 'bg-amber-50 text-amber-800', ring: 'ring-amber-100' },
  purple: { bg: 'from-violet-500 to-indigo-600', soft: 'bg-violet-50 text-violet-700', ring: 'ring-violet-100' },
}
const TX_ICONS = { order: Utensils, challenge: Target, redemption: Gift, referral: UserPlus, signup: BadgeCheck, refund: RefreshCw }

const TABS = [
  { id: 'earn', label: 'Earn points', icon: Target },
  { id: 'redeem', label: 'Redeem rewards', icon: Gift },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
]

export default function Rewards() {
  const { refresh } = useAuth()
  const { toast } = useToast()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('earn')
  const [claimingId, setClaimingId] = useState(null)
  const [redeeming, setRedeeming] = useState(null)
  const [redeemBusy, setRedeemBusy] = useState(false)
  const [unlocked, setUnlocked] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const res = await api.get('/rewards')
      setData(res.data)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your rewards.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const handleClaim = async (ch) => {
    setClaimingId(ch.id)
    try {
      const res = await api.post(`/rewards/challenges/${ch.id}/claim`)
      setData(res.data.rewards)
      toast(res.data.message, 'success', { duration: 4000 })
      refresh()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not claim this challenge.'), 'error')
    } finally {
      setClaimingId(null)
    }
  }

  const handleRedeem = async () => {
    if (!redeeming) return
    setRedeemBusy(true)
    try {
      const res = await api.post('/rewards/redeem', { reward_id: redeeming.id })
      setData(res.data.rewards)
      setUnlocked(res.data.redemption)
      toast(res.data.message, 'success', { duration: 4500 })
      setRedeeming(null)
      refresh()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not redeem this reward.'), 'error')
    } finally {
      setRedeemBusy(false)
    }
  }

  const claimableCount = useMemo(() => (data?.challenges || []).filter((c) => c.claimable).length, [data])
  const activeRedemptions = useMemo(() => (data?.redemptions || []).filter((r) => !r.is_used), [data])

  if (loading && !data) return <PageLoader label="Counting your points…" />
  if (error && !data) return <ErrorState message={error} onRetry={load} />

  const tier = data.tier
  const tierStyle = TIER_STYLES[tier.tier] || TIER_STYLES.Bronze
  const TierIcon = tierStyle.icon
  const rupeesValue = Math.floor(data.points / data.points_per_rupee)

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[32px] bg-ink-950 p-6 text-white shadow-card sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-amber-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.07]" />
        <div className="relative grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-amber-300">
              <Coins size={12} /> CampusPass Rewards
            </span>
            <div className="mt-4 flex flex-wrap items-end gap-x-4 gap-y-2">
              <span className="text-[54px] font-extrabold leading-none tracking-[-0.04em] sm:text-[64px]">{data.points.toLocaleString('en-IN')}</span>
              <span className="pb-1.5 text-lg font-bold text-ink-300">
                points ≈ <span className="text-amber-300">{inr(rupeesValue)}</span> off
              </span>
            </div>
            <p className="mt-2 max-w-md text-[13px] font-medium leading-relaxed text-ink-300">
              {data.earn_rate_note} Redeem points for coupons, claim challenges, or slide points for instant ₹ off at checkout.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-extrabold ring-1 ring-inset', tierStyle.chip)}>
                <TierIcon size={14} /> {tier.tier} tier
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white">
                <Trophy size={13} className="text-amber-300" /> Rank #{data.my_rank} on campus
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-extrabold text-white">
                <Star size={13} className="text-amber-300" /> {data.lifetime_points.toLocaleString('en-IN')} lifetime pts
              </span>
            </div>
          </div>

          {/* Tier progress card */}
          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-xl sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-ink-400">Loyalty tier</p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight">{tier.tier}</p>
              </div>
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-amber-300 to-amber-600 text-ink-950 shadow-lg">
                <TierIcon size={26} />
              </span>
            </div>
            <ProgressBar value={tier.progress_percent} className="mt-5 h-3 bg-white/10" barClassName={cn('bg-gradient-to-r', tierStyle.bar)} />
            <div className="mt-2 flex items-center justify-between text-[11.5px] font-bold text-ink-300">
              <span>{tier.progress_percent}% through {tier.tier}</span>
              {tier.next_tier ? (
                <span className="text-amber-300">
                  {tier.points_to_next} pts to {tier.next_tier}
                </span>
              ) : (
                <span className="text-violet-300">Top tier unlocked 🎉</span>
              )}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-1.5">
              {['Bronze', 'Silver', 'Gold', 'Platinum'].map((t) => {
                const reached = data.lifetime_points >= { Bronze: 0, Silver: 500, Gold: 1200, Platinum: 2200 }[t]
                const isCurrent = tier.tier === t
                return (
                  <div
                    key={t}
                    className={cn(
                      'rounded-xl px-1.5 py-2 text-center text-[10px] font-extrabold uppercase tracking-wide transition',
                      isCurrent ? 'bg-white text-ink-950' : reached ? 'bg-white/15 text-white' : 'bg-white/[0.04] text-ink-500',
                    )}
                  >
                    {t}
                  </div>
                )
              })}
            </div>
            <p className="mt-4 flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-ink-400">
              <Info size={13} className="mt-0.5 shrink-0" /> Tiers are based on lifetime points earned (never reduced by redemptions). Gold and
              Platinum unlock bonus challenge multipliers in the pilot design.
            </p>
          </div>
        </div>
      </section>

      {claimableCount > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-amber-200 bg-gradient-to-r from-amber-50 to-brand-50 px-5 py-4 sm:flex-row sm:items-center">
          <p className="flex items-center gap-2.5 text-sm font-extrabold text-amber-900">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-400 text-ink-950">
              <Gift size={17} />
            </span>
            {claimableCount} challenge{claimableCount === 1 ? ' is' : 's are'} complete and waiting for you!
          </p>
          <Button size="sm" onClick={() => setTab('earn')}>
            Claim points <ArrowRight size={14} />
          </Button>
        </div>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* MAIN */}
        <div className="min-w-0 space-y-5">
          {/* Tabs */}
          <div className="inline-flex w-full max-w-md items-center gap-1 rounded-2xl bg-white p-1.5 shadow-soft ring-1 ring-inset ring-ink-100">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-[12.5px] font-extrabold transition',
                  tab === t.id ? 'bg-ink-950 text-white shadow-sm' : 'text-ink-500 hover:bg-ink-50 hover:text-ink-900',
                )}
              >
                <t.icon size={15} /> {t.label}
                {t.id === 'earn' && claimableCount > 0 && (
                  <span className="grid h-[18px] min-w-[18px] place-items-center rounded-full bg-amber-400 px-1 text-[10px] font-extrabold text-ink-950">{claimableCount}</span>
                )}
              </button>
            ))}
          </div>

          {tab === 'earn' && (
            <section className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Challenges for you</h2>
                  <p className="mt-1 text-[13px] font-medium text-ink-500">Small habits, steady points. Daily challenges reset at midnight; weekly ones reset Monday.</p>
                </div>
                <span className="rounded-full bg-ink-50 px-3 py-1.5 text-[11px] font-extrabold text-ink-500">
                  {data.challenges.filter((c) => c.completed).length}/{data.challenges.length} completed
                </span>
              </div>

              {data.challenges.length === 0 ? (
                <div className="mt-5">
                  <EmptyState icon={Target} title="No active challenges" description="New campus challenges drop every week." />
                </div>
              ) : (
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  {data.challenges.map((ch) => {
                    const Icon = CHALLENGE_ICONS[ch.icon] || Target
                    const pct = Math.min(100, Math.round((ch.progress / Math.max(1, ch.target)) * 100))
                    return (
                      <article
                        key={ch.id}
                        className={cn(
                          'flex flex-col rounded-3xl border p-4 transition sm:p-5',
                          ch.claimable ? 'border-amber-300 bg-gradient-to-br from-amber-50/80 to-white shadow-soft' : 'border-ink-100 bg-white',
                        )}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={cn(
                              'grid h-11 w-11 shrink-0 place-items-center rounded-2xl',
                              ch.claimable ? 'bg-amber-400 text-ink-950' : ch.claimed ? 'bg-leaf-50 text-leaf-600' : 'bg-brand-50 text-brand-600',
                            )}
                          >
                            <Icon size={20} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={cn(
                                  'rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider',
                                  ch.type === 'daily' ? 'bg-brand-50 text-brand-700' : 'bg-violet-50 text-violet-700',
                                )}
                              >
                                {ch.type}
                              </span>
                              <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-ink-400">
                                <Clock size={11} /> {ch.reset_label}
                              </span>
                            </div>
                            <h3 className="mt-1.5 text-[15px] font-extrabold leading-snug text-ink-950">{ch.title}</h3>
                            <p className="mt-0.5 text-[12px] font-medium leading-relaxed text-ink-500">{ch.description}</p>
                          </div>
                          <div className="shrink-0 rounded-xl bg-ink-950 px-2.5 py-1.5 text-center text-white">
                            <p className="text-sm font-extrabold leading-none text-amber-300">+{ch.reward_points}</p>
                            <p className="mt-0.5 text-[9px] font-extrabold uppercase tracking-wider text-ink-400">pts</p>
                          </div>
                        </div>

                        <div className="mt-4">
                          <div className="flex items-center justify-between text-[11.5px] font-bold text-ink-500">
                            <span>
                              Progress: <span className="text-ink-900">{ch.progress}/{ch.target}</span>
                            </span>
                            <span>{pct}%</span>
                          </div>
                          <ProgressBar value={pct} className="mt-1.5 h-2" barClassName={ch.completed ? 'bg-leaf-500' : 'bg-brand-500'} />
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-3">
                          <span className="text-[11px] font-bold text-ink-400">
                            {ch.type === 'daily' ? 'Daily' : 'Weekly'} · {ch.metric.replace(/_/g, ' ')}
                          </span>
                          {ch.claimable ? (
                            <Button size="sm" onClick={() => handleClaim(ch)} loading={claimingId === ch.id} className="bg-amber-500 text-ink-950 hover:bg-amber-400">
                              <Gift size={14} /> Claim +{ch.reward_points}
                            </Button>
                          ) : ch.claimed ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-leaf-600">
                              <CheckCircle2 size={15} /> Claimed
                            </span>
                          ) : ch.completed ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-leaf-600">
                              <Check size={14} strokeWidth={3} /> Completed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-ink-400">
                              <Clock size={13} /> In progress
                            </span>
                          )}
                        </div>
                      </article>
                    )
                  })}
                </div>
              )}

              <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-ink-50 px-4 py-3 text-[12px] font-semibold leading-relaxed text-ink-500">
                <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
                Want to test a challenge live? Place an order from Explore — the daily order challenge, weekly explorer and group challenges
                update automatically.
              </div>
            </section>
          )}

          {tab === 'redeem' && (
            <section className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Redeem your points</h2>
                  <p className="mt-1 text-[13px] font-medium text-ink-500">
                    Turn points into coupon codes. Enter a code in the “Coupon code” box at checkout — the discount stacks with your student deal and pass.
                  </p>
                </div>
                <span className="rounded-full bg-amber-50 px-3 py-1.5 text-[11px] font-extrabold text-amber-800">{data.points} pts available</span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {data.catalog.map((r) => {
                  const Icon = CATALOG_ICONS[r.icon] || Gift
                  const accent = CATALOG_ACCENTS[r.accent] || CATALOG_ACCENTS.orange
                  const shortfall = r.points - data.points
                  return (
                    <article key={r.id} className="flex flex-col rounded-3xl border border-ink-100 bg-white p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card">
                      <div className="flex items-start justify-between gap-3">
                        <span className={cn('grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-md', accent.bg)}>
                          <Icon size={22} />
                        </span>
                        <div className="text-right">
                          <p className="text-2xl font-extrabold leading-none tracking-tight text-ink-950">{inr(r.discount_value)}</p>
                          <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">off · min {inr(r.min_order)}</p>
                        </div>
                      </div>
                      <h3 className="mt-4 text-lg font-extrabold tracking-tight text-ink-950">{r.title}</h3>
                      <p className="mt-0.5 text-[13px] font-bold text-ink-700">{r.subtitle}</p>
                      <p className="mt-1.5 flex-1 text-[12px] font-medium leading-relaxed text-ink-500">{r.description}</p>
                      <div className="mt-4 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-[15px] font-extrabold text-ink-950">{r.points.toLocaleString('en-IN')} pts</p>
                          <p className={cn('text-[11px] font-bold', r.affordable ? 'text-leaf-600' : 'text-ink-400')}>
                            {r.affordable ? 'You have enough points' : `${shortfall} points to go`}
                          </p>
                        </div>
                        <Button
                          size="md"
                          variant={r.affordable ? 'primary' : 'outline'}
                          disabled={!r.affordable && data.points > 0}
                          onClick={() => setRedeeming(r)}
                        >
                          {r.affordable ? 'Redeem' : `Need ${shortfall}`}
                        </Button>
                      </div>
                    </article>
                  )
                })}
              </div>

              <div className="mt-5 flex items-start gap-2.5 rounded-2xl bg-ink-50 px-4 py-3 text-[12px] font-semibold leading-relaxed text-ink-500">
                <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
                A redeemed coupon works on a single future order that meets the minimum order value. You can also skip coupons entirely and redeem
                points directly for ₹ off at checkout (5 points = ₹1).
              </div>
            </section>
          )}

          {tab === 'leaderboard' && (
            <section className="card overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 p-5 sm:p-6">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Campus leaderboard</h2>
                  <p className="mt-1 text-[13px] font-medium text-ink-500">Top students by lifetime points. Purely for bragging rights — and yes, it resets for each pilot cohort.</p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11.5px] font-extrabold text-violet-700">
                  <Trophy size={13} /> You’re #{data.my_rank}
                </span>
              </div>
              <ul className="divide-y divide-ink-100">
                {data.leaderboard.map((u) => {
                  const medal = ['from-amber-300 to-amber-500 text-ink-950', 'from-slate-200 to-slate-400 text-ink-900', 'from-orange-300 to-orange-500 text-white'][u.rank - 1]
                  return (
                    <li key={u.id} className={cn('flex items-center gap-3.5 px-5 py-3.5 sm:px-6', u.is_me && 'bg-brand-50/60')}>
                      <span
                        className={cn(
                          'grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xs font-extrabold',
                          medal ? `bg-gradient-to-br ${medal} shadow-sm` : 'bg-ink-50 text-ink-500',
                        )}
                      >
                        {u.rank}
                      </span>
                      <Avatar initials={u.initials} color={u.avatar_color} size="md" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-2 truncate text-sm font-extrabold text-ink-900">
                          {u.name}
                          {u.is_me && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white">You</span>}
                        </p>
                        <p className="truncate text-[11.5px] font-semibold text-ink-500">
                          {u.college || 'Campus member'} · {u.tier} tier
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-sm font-extrabold tabular-nums text-ink-950">{u.points.toLocaleString('en-IN')}</p>
                        <p className="text-[10.5px] font-bold uppercase tracking-wide text-ink-400">lifetime pts</p>
                      </div>
                    </li>
                  )
                })}
              </ul>
              {data.my_rank > data.leaderboard.length && (
                <div className="border-t border-ink-100 bg-ink-50/60 px-5 py-3 text-center text-xs font-bold text-ink-500 sm:px-6">
                  You’re currently ranked #{data.my_rank} with {data.lifetime_points.toLocaleString('en-IN')} lifetime points. Keep ordering to crack the top 10!
                </div>
              )}
            </section>
          )}
        </div>

        {/* RAIL */}
        <aside className="space-y-5">
          {/* Referral */}
          <section className="card overflow-hidden">
            <div className="relative overflow-hidden bg-gradient-to-br from-brand-500 via-brand-500 to-amber-500 p-5 text-white">
              <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/20 blur-2xl" />
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] backdrop-blur">
                  <Share2 size={11} /> Refer & earn
                </span>
                <h2 className="mt-2.5 text-xl font-extrabold leading-tight tracking-tight">Give 50, get 100 points</h2>
                <p className="mt-1 text-[12px] font-semibold leading-relaxed text-white/85">
                  Friends get 50 bonus points on verification. You earn 100 when they verify.
                </p>
              </div>
            </div>
            <div className="p-5">
              <div className="flex items-center justify-between gap-2 rounded-2xl border border-dashed border-brand-300 bg-brand-50/60 px-3.5 py-3">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-600">Your referral code</p>
                  <p className="font-display text-xl font-semibold tracking-[0.14em] text-ink-950">{data.referral.code}</p>
                </div>
                <CopyButton text={data.referral.code} label="Copy code" className="shrink-0" toastText="Referral code copied!" />
              </div>
              <CopyButton
                text={`${window.location.origin}${data.referral.link}`}
                label="Copy invite link"
                variant="secondary"
                className="mt-2 w-full justify-center"
                toastText="Invite link copied — share it with your batchmates!"
              />
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  { label: 'Invited', value: data.referral.total_referred },
                  { label: 'Joined', value: data.referral.joined },
                  { label: 'Pending', value: data.referral.pending },
                ].map((s) => (
                  <div key={s.label} className="rounded-xl bg-ink-50 py-2.5">
                    <p className="text-lg font-extrabold leading-none text-ink-950">{s.value}</p>
                    <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-400">{s.label}</p>
                  </div>
                ))}
              </div>
              {data.referral.referrals.length > 0 && (
                <ul className="mt-4 space-y-2">
                  {data.referral.referrals.slice(0, 4).map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 text-[12px]">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-ink-800">{r.referee_name || r.referee_email}</p>
                        <p className="text-[10.5px] font-semibold text-ink-400">Invited {timeAgo(r.created_at)}</p>
                      </div>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide',
                          r.status === 'joined' ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-700',
                        )}
                      >
                        {r.status === 'joined' ? `+${r.reward_points} pts` : 'Pending'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Redemption codes */}
          <section className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <Ticket size={17} className="text-brand-500" /> My reward coupons
              </h2>
              {activeRedemptions.length > 0 && (
                <span className="rounded-full bg-leaf-50 px-2.5 py-0.5 text-[11px] font-extrabold text-leaf-700">{activeRedemptions.length} unused</span>
              )}
            </div>
            {data.redemptions.length === 0 ? (
              <div className="mt-3 rounded-2xl border border-dashed border-ink-200 px-4 py-6 text-center">
                <Gift size={22} className="mx-auto text-ink-300" />
                <p className="mt-2 text-[13px] font-extrabold text-ink-700">No coupons yet</p>
                <p className="mt-0.5 text-[11.5px] font-medium text-ink-500">Redeem a reward above and the coupon code will appear here.</p>
              </div>
            ) : (
              <ul className="mt-3 space-y-2.5">
                {data.redemptions.slice(0, 6).map((r) => (
                  <li
                    key={r.id}
                    className={cn(
                      'rounded-2xl border p-3',
                      r.is_used ? 'border-ink-100 bg-ink-50/60 opacity-70' : 'border-dashed border-leaf-500/50 bg-leaf-50/50',
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-[13px] font-extrabold text-ink-900">
                        {r.title} · {inr(r.discount_value)} off
                      </p>
                      <span className={cn('shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide', r.is_used ? 'bg-ink-200 text-ink-600' : 'bg-leaf-500 text-white')}>
                        {r.is_used ? 'Used' : 'Unused'}
                      </span>
                    </div>
                    <div className="mt-1.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-[12.5px] font-extrabold tracking-wider text-ink-800">{r.code}</span>
                      {r.is_used ? (
                        <span className="text-[10.5px] font-bold text-ink-400">Used {r.used_at ? formatShortDate(r.used_at) : ''}</span>
                      ) : (
                        <CopyButton text={r.code} label="Copy" className="h-7 px-2.5 text-[11px]" toastText={`Coupon ${r.code} copied — apply it at checkout.`} />
                      )}
                    </div>
                    <p className="mt-1 text-[10.5px] font-semibold text-ink-400">Min order {inr(r.min_order)} · Redeemed {formatShortDate(r.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
            {activeRedemptions.length > 0 && (
              <p className="mt-3 text-[11px] font-semibold leading-relaxed text-ink-500">
                Apply any unused code in the coupon box at checkout. Each code works once.
              </p>
            )}
          </section>

          {/* History */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <History size={17} className="text-brand-500" /> Points history
            </h2>
            {data.history.length === 0 ? (
              <p className="mt-3 text-[12.5px] font-medium text-ink-500">No point activity yet. Place your first order to start earning.</p>
            ) : (
              <ul className="thin-scrollbar mt-3 max-h-[360px] space-y-3 overflow-y-auto pr-1">
                {data.history.map((h) => {
                  const Icon = TX_ICONS[h.type] || Coins
                  const positive = h.points > 0
                  return (
                    <li key={h.id} className="flex items-start gap-2.5">
                      <span className={cn('mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl', positive ? 'bg-leaf-50 text-leaf-600' : 'bg-red-50 text-red-500')}>
                        <Icon size={14} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-bold leading-snug text-ink-800">{h.title}</p>
                        <p className="text-[10.5px] font-semibold text-ink-400">
                          {timeAgo(h.created_at)} · {h.type}
                        </p>
                      </div>
                      <span className={cn('shrink-0 text-[12.5px] font-extrabold tabular-nums', positive ? 'text-leaf-600' : 'text-red-500')}>
                        {positive ? '+' : ''}
                        {h.points}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>
        </aside>
      </div>

      {/* Redeem confirm modal */}
      <Modal
        open={Boolean(redeeming)}
        onClose={() => !redeemBusy && setRedeeming(null)}
        title={redeeming ? `Redeem “${redeeming.title}”?` : ''}
        subtitle={redeeming?.subtitle}
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-semibold text-ink-400">
              {redeeming ? `${data.points} → ${data.points - redeeming.points} pts after redeeming` : ''}
            </span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setRedeeming(null)} disabled={redeemBusy}>
                Not yet
              </Button>
              <Button onClick={handleRedeem} loading={redeemBusy}>
                <Gift size={15} /> Redeem for {redeeming?.points} pts
              </Button>
            </div>
          </div>
        }
      >
        {redeeming && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 rounded-2xl bg-ink-50 p-4">
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-amber-500 text-2xl font-extrabold text-white shadow-md">
                {inr(redeeming.discount_value)}
              </span>
              <div>
                <p className="text-sm font-extrabold text-ink-900">{redeeming.subtitle}</p>
                <p className="mt-0.5 text-xs font-semibold text-ink-500">
                  Valid on orders of {inr(redeeming.min_order)} or more · one-time use
                </p>
              </div>
            </div>
            <p className="text-[13px] font-medium leading-relaxed text-ink-600">{redeeming.description}</p>
            <InlineNote>
              You’ll get a unique coupon code (like <span className="font-mono font-extrabold">CPR-XXXXXX</span>) to apply at checkout. Points are
              deducted immediately and are non-refundable in this prototype.
            </InlineNote>
          </div>
        )}
      </Modal>

      {/* Unlocked modal */}
      <Modal
        open={Boolean(unlocked)}
        onClose={() => setUnlocked(null)}
        size="sm"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setUnlocked(null)}>
              Keep browsing
            </Button>
            <Link to="/explore" className="btn btn-primary btn-md" onClick={() => setUnlocked(null)}>
              Order something <ArrowRight size={15} />
            </Link>
          </div>
        }
      >
        {unlocked && (
          <div className="text-center">
            <div className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-amber-50">
              <span className="absolute inset-0 animate-ping rounded-full bg-amber-100 opacity-60" />
              <PartyPopper size={36} className="relative text-amber-600" />
            </div>
            <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.18em] text-amber-600">Reward unlocked</p>
            <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink-950">
              {inr(unlocked.discount_value)} off · {unlocked.title}
            </h3>
            <p className="mt-1 text-sm font-medium text-ink-500">Use this coupon code at checkout on orders above {inr(unlocked.min_order)}.</p>
            <div className="mt-5 rounded-2xl border border-dashed border-brand-300 bg-brand-50/70 px-4 py-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-brand-600">Your coupon code</p>
              <p className="mt-1 font-mono text-[26px] font-extrabold tracking-[0.14em] text-ink-950">{unlocked.code}</p>
              <CopyButton text={unlocked.code} label="Copy coupon code" variant="primary" className="mx-auto mt-3" toastText={`Coupon ${unlocked.code} copied — apply it at checkout.`} />
            </div>
            <p className="mt-3 text-[11px] font-medium text-ink-400">Saved under “My reward coupons” on this page too.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
