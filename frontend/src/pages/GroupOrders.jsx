import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BadgePercent,
  Bike,
  Check,
  ChevronRight,
  Clock,
  Coins,
  Copy,
  Crown,
  Gift,
  Info,
  Plus,
  ReceiptText,
  RefreshCw,
  Share2,
  Sparkles,
  Ticket,
  Timer,
  UserPlus,
  Users,
  UsersRound,
  Wallet,
} from 'lucide-react'
import { Avatar, Button, CopyButton, EmptyState, ErrorState, InlineNote, Input, Modal, PageLoader, Select, Skeleton } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage, getFieldErrors } from '../services/api'
import { cn, expiresIn, formatShortDate, inr } from '../lib/utils'

const GROUP_STATUS = {
  open: { label: 'Open · adding picks', tone: 'bg-blue-50 text-blue-700 ring-blue-100' },
  ordered: { label: 'Order placed', tone: 'bg-leaf-50 text-leaf-700 ring-leaf-100' },
  cancelled: { label: 'Cancelled', tone: 'bg-red-50 text-red-600 ring-red-100' },
  expired: { label: 'Expired', tone: 'bg-ink-100 text-ink-600 ring-ink-200' },
}

const EXPIRY_OPTIONS = [
  { value: 30, label: '30 minutes' },
  { value: 60, label: '1 hour' },
  { value: 120, label: '2 hours' },
  { value: 240, label: '4 hours' },
  { value: 480, label: '8 hours' },
]

function GroupStatusPill({ status }) {
  const meta = GROUP_STATUS[status] || GROUP_STATUS.open
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide ring-1 ring-inset', meta.tone)}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" /> {meta.label}
    </span>
  )
}

function MemberStack({ members, max = 6 }) {
  const shown = members.slice(0, max)
  return (
    <div className="flex items-center">
      {shown.map((m, i) => (
        <span key={m.id} className={cn('rounded-full ring-2 ring-white', i > 0 && '-ml-2')} title={m.name}>
          <Avatar initials={m.initials} color={m.avatar_color} size="sm" />
        </span>
      ))}
    </div>
  )
}

function MyShare({ group }) {
  const me = group.members.find((m) => m.is_me)
  if (!me) return null
  const due = me.total_due ?? me.amount_due ?? 0
  if (group.status === 'open') {
    return (
      <div className="text-right">
        <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">Your share so far</p>
        <p className="text-lg font-extrabold leading-tight text-ink-950">{inr(due)}</p>
      </div>
    )
  }
  return (
    <div className="text-right">
      <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">{group.status === 'ordered' ? 'You paid' : 'Your share'}</p>
      <p className="text-lg font-extrabold leading-tight text-ink-950">{inr(due)}</p>
    </div>
  )
}

export default function GroupOrders() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const inviteCode = (searchParams.get('code') || '').toUpperCase()
  const { user } = useAuth()
  const { toast } = useToast()

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [joinCode, setJoinCode] = useState(inviteCode)
  const [joinError, setJoinError] = useState('')
  const [joining, setJoining] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [restaurants, setRestaurants] = useState([])
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState('')
  const [createFields, setCreateFields] = useState({})
  const [form, setForm] = useState({ title: '', restaurant_id: '', max_members: 5, expires_in_minutes: 60 })
  const [, setTick] = useState(0)

  const load = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const res = await api.get('/groups')
      setData(res.data)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load group orders.'))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // Refresh the countdown labels every 30 seconds.
  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 30000)
    return () => window.clearInterval(t)
  }, [])

  useEffect(() => {
    setJoinCode(inviteCode)
  }, [inviteCode])

  const openCreate = async () => {
    setCreateOpen(true)
    setCreateError('')
    setCreateFields({})
    if (restaurants.length === 0) {
      try {
        const res = await api.get('/restaurants')
        setRestaurants(res.data.restaurants || [])
      } catch {
        setRestaurants([])
      }
    }
  }

  const handleJoin = async (code) => {
    const clean = (code || '').trim().toUpperCase()
    setJoinError('')
    if (!clean) {
      setJoinError('Enter an invite code first.')
      return
    }
    setJoining(clean)
    try {
      const res = await api.post('/groups/join', { code: clean })
      toast(res.data.message, 'success')
      navigate(`/group-orders/${res.data.group.id}`)
    } catch (err) {
      const msg = getErrorMessage(err, 'Could not join that group.')
      setJoinError(msg)
      toast(msg, 'error')
    } finally {
      setJoining('')
    }
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setCreateError('')
    const errs = {}
    if (form.title.trim().length < 3) errs.title = 'Give your group a name (3–70 characters).'
    if (!form.restaurant_id) errs.restaurant_id = 'Pick the kitchen you want to order from.'
    setCreateFields(errs)
    if (Object.keys(errs).length) {
      setCreateError('Please fix the highlighted fields.')
      return
    }
    setCreating(true)
    try {
      const res = await api.post('/groups', {
        title: form.title.trim(),
        restaurant_id: Number(form.restaurant_id),
        max_members: Number(form.max_members),
        expires_in_minutes: Number(form.expires_in_minutes),
      })
      toast(res.data.message, 'success', { duration: 4000 })
      setCreateOpen(false)
      navigate(`/group-orders/${res.data.group.id}`)
    } catch (err) {
      setCreateError(getErrorMessage(err, 'Could not create the group.'))
      setCreateFields(getFieldErrors(err))
    } finally {
      setCreating(false)
    }
  }

  const myGroups = data?.my_groups || []
  const openGroups = data?.open_groups || []
  const suggestedTitle = useMemo(() => {
    const first = user?.name?.split(' ')[0] || 'Campus'
    return `${first}’s ${new Date().getHours() < 17 ? 'lunch' : 'dinner'} squad`
  }, [user])

  if (loading && !data) return <PageLoader label="Gathering your groups…" />
  if (error && !data) return <ErrorState message={error} onRetry={() => load()} />

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[32px] bg-ink-950 p-6 text-white shadow-card sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-violet-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-brand-500/25 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.07]" />
        <div className="relative grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-violet-200">
              <UsersRound size={12} /> Smart group ordering
            </span>
            <h1 className="mt-3 text-[30px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[38px]">Order together. Pay only for what you ate.</h1>
            <p className="mt-2 max-w-xl text-sm font-medium leading-relaxed text-ink-300">
              Start a shared cart for your hostel floor or study group. Everyone adds their own picks from the same kitchen, the bill splits
              automatically, and the owner places one combined order.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Button size="lg" onClick={openCreate}>
                <Plus size={17} /> Start a group order
              </Button>
              <Link to="/explore" className="btn btn-md border border-white/15 bg-white/10 text-white hover:bg-white/15">
                Browse kitchens
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 backdrop-blur-xl">
            <p className="flex items-center gap-2 text-[13px] font-extrabold text-white">
              <Gift size={15} className="text-brand-400" /> Group perks unlock as the cart grows
            </p>
            <ul className="mt-3.5 space-y-2.5">
              {[
                { icon: Users, title: '2+ members & ₹299 subtotal', desc: '5% group discount (capped at ₹100)' },
                { icon: UsersRound, title: '3+ members & ₹399 subtotal', desc: '10% group discount (capped at ₹100)' },
                { icon: Bike, title: 'Delivery & platform fee', desc: 'Split equally between members who ordered' },
                { icon: Crown, title: 'Owner’s CampusPass', desc: 'Can make the whole group’s delivery free' },
              ].map((p) => (
                <li key={p.title} className="flex items-start gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-white/10 text-brand-300">
                    <p.icon size={15} />
                  </span>
                  <span>
                    <span className="block text-[12.5px] font-extrabold text-white">{p.title}</span>
                    <span className="block text-[11.5px] font-semibold text-ink-400">{p.desc}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Invite banner + join box */}
      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        {inviteCode ? (
          <section className="flex flex-col justify-between gap-4 rounded-3xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-brand-50 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white shadow-md">
                <Ticket size={22} />
              </span>
              <div>
                <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-violet-600">You’ve been invited</p>
                <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-ink-950">
                  Join with code <span className="font-mono tracking-widest text-violet-700">{inviteCode}</span>
                </h2>
                <p className="mt-0.5 text-[12.5px] font-semibold text-ink-500">Add your picks before the timer runs out — you only pay for your share.</p>
              </div>
            </div>
            <Button size="lg" className="shrink-0 bg-violet-600 hover:bg-violet-700" onClick={() => handleJoin(inviteCode)} loading={joining === inviteCode}>
              Join group <ArrowRight size={16} />
            </Button>
          </section>
        ) : (
          <section className="card flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3.5">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                <UserPlus size={22} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-ink-950">Got an invite code from a friend?</h2>
                <p className="mt-0.5 text-[12.5px] font-semibold text-ink-500">Codes are 6 characters, like <span className="font-mono font-extrabold text-ink-800">FEAST25</span>.</p>
              </div>
            </div>
          </section>
        )}

        <section className="card p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleJoin(joinCode)
            }}
            className="flex flex-col gap-2 sm:flex-row sm:items-end"
          >
            <div className="min-w-0 flex-1">
              <Input
                label="Join with an invite code"
                placeholder="e.g. FEAST25"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8))
                  setJoinError('')
                }}
                className="font-mono uppercase tracking-[0.18em]"
              />
            </div>
            <Button type="submit" size="lg" variant="secondary" className="shrink-0" loading={joining === joinCode.toUpperCase() && Boolean(joinCode)}>
              Join group
            </Button>
          </form>
          {joinError && <p className="mt-2 text-xs font-semibold text-red-600">{joinError}</p>}
          {openGroups.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-ink-400">Open on campus:</span>
              {openGroups.slice(0, 4).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setJoinCode(g.code)}
                  className="rounded-lg border border-dashed border-brand-300 bg-brand-50/60 px-2 py-1 font-mono text-[11px] font-extrabold tracking-wider text-brand-700 transition hover:bg-brand-100"
                  title={`${g.title} · ${g.restaurant_name}`}
                >
                  {g.code}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* My groups */}
      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Your groups</h2>
            <p className="mt-0.5 text-[13px] font-medium text-ink-500">Groups you own or have joined, newest first.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => load({ silent: true })} disabled={loading}>
            <RefreshCw size={13} className={cn(loading && 'animate-spin')} /> Refresh
          </Button>
        </div>

        {myGroups.length === 0 ? (
          <EmptyState
            icon={UsersRound}
            title="No group orders yet"
            description="Start one for your hostel block or join an open group below. You’ll unlock up to 10% off as more friends join."
            action={
              <Button onClick={openCreate}>
                <Plus size={16} /> Start your first group
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {myGroups.map((g) => {
              const timer = expiresIn(g.expires_at)
              const mine = g.members.find((m) => m.is_me)
              const otherCount = g.members.filter((m) => !m.is_me).length
              return (
                <Link
                  key={g.id}
                  to={`/group-orders/${g.id}`}
                  className="card group flex flex-col overflow-hidden p-0 transition duration-200 hover:-translate-y-1 hover:border-brand-200 hover:shadow-card-hover"
                >
                  <div className="flex items-start gap-3.5 p-5">
                    <img src={g.restaurant_image} alt={g.restaurant_name} className="h-14 w-14 shrink-0 rounded-2xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <GroupStatusPill status={g.status} />
                        {g.is_owner && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-800">
                            <Crown size={10} /> Owner
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 truncate text-[16px] font-extrabold tracking-tight text-ink-950 transition group-hover:text-brand-700">{g.title}</h3>
                      <p className="truncate text-[12px] font-semibold text-ink-500">
                        {g.restaurant_name} · {g.restaurant_area}
                      </p>
                    </div>
                    <ChevronRight size={18} className="mt-1 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-ink-100 bg-ink-50/50 px-5 py-3.5">
                    <div className="flex items-center gap-2.5">
                      <MemberStack members={g.members} />
                      <span className="text-[11.5px] font-bold text-ink-500">
                        {g.member_count}/{g.max_members} joined
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="hidden rounded-lg border border-dashed border-ink-200 bg-white px-2 py-1 font-mono text-[10.5px] font-extrabold tracking-widest text-ink-700 sm:inline">
                        {g.code}
                      </span>
                      {g.status === 'open' ? (
                        <span className={cn('inline-flex items-center gap-1 text-[11.5px] font-extrabold', timer.urgent ? 'text-red-600' : 'text-brand-700')}>
                          <Timer size={13} /> {timer.text}
                        </span>
                      ) : (
                        <span className="text-[11.5px] font-bold text-ink-400">{formatShortDate(g.ordered_at || g.created_at)}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-[11.5px] font-semibold text-ink-500">
                        {g.status === 'open'
                          ? mine?.item_count > 0
                            ? `You’ve added ${mine.item_count} item${mine.item_count === 1 ? '' : 's'}${otherCount === 0 ? ' · waiting for friends to join' : ''}`
                            : otherCount > 0
                              ? `${otherCount} friend${otherCount === 1 ? '' : 's'} joined · add your picks`
                              : 'Share the code with friends and add your picks'
                          : g.status === 'ordered'
                            ? `Combined order placed · saved ${inr(g.breakdown.savings)}`
                            : g.status === 'cancelled'
                              ? 'This group order was cancelled'
                              : 'Expired before checkout'}
                      </p>
                      {g.breakdown.savings > 0 && g.status === 'open' && (
                        <p className="mt-0.5 text-[11px] font-extrabold text-leaf-600">Already saving {inr(g.breakdown.savings)} together</p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <MyShare group={g} />
                    </div>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>

      {/* Open groups */}
      <section>
        <div className="mb-3">
          <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Open groups on campus</h2>
          <p className="mt-0.5 text-[13px] font-medium text-ink-500">Friends are looking for one more person to unlock the group discount. Join in one tap.</p>
        </div>
        {openGroups.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-ink-200 bg-white/60 px-6 py-8 text-center">
            <p className="text-sm font-extrabold text-ink-800">No open groups right now</p>
            <p className="mx-auto mt-1 max-w-md text-[12.5px] font-medium text-ink-500">
              Start one yourself and share the invite code — or use the demo friends helper inside a group to simulate friends joining instantly.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {openGroups.map((g) => {
              const timer = expiresIn(g.expires_at)
              const full = g.member_count >= g.max_members
              return (
                <article key={g.id} className="card flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <img src={g.restaurant_image} alt={g.restaurant_name} className="h-12 w-12 shrink-0 rounded-2xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-[15px] font-extrabold tracking-tight text-ink-950">{g.title}</h3>
                      <p className="truncate text-[12px] font-semibold text-ink-500">
                        {g.restaurant_name} · {g.restaurant_area}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-dashed border-brand-300 bg-brand-50/70 px-2 py-1 font-mono text-[10.5px] font-extrabold tracking-widest text-brand-700">{g.code}</span>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <MemberStack members={g.members} max={4} />
                      <span className="text-[11.5px] font-bold text-ink-500">
                        {g.member_count}/{g.max_members} joined
                      </span>
                    </div>
                    <span className={cn('inline-flex items-center gap-1 text-[11.5px] font-extrabold', timer.urgent ? 'text-red-600' : 'text-brand-700')}>
                      <Clock size={13} /> {timer.text}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl bg-ink-50/70 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <Avatar initials={g.owner_initials} color={g.owner_color} size="sm" />
                      <span className="text-[11.5px] font-bold text-ink-600">{g.owner_name.split(' ')[0]} is hosting</span>
                    </div>
                    <span className="text-[11.5px] font-extrabold text-leaf-600">Save up to 10%</span>
                  </div>

                  <Button className="mt-4 w-full" size="md" onClick={() => handleJoin(g.code)} loading={joining === g.code} disabled={full}>
                    {full ? 'Group is full' : 'Join this group'} {!full && joining !== g.code && <ArrowRight size={15} />}
                  </Button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      <div className="flex items-start gap-2.5 rounded-3xl border border-ink-100 bg-white px-4 py-3.5 text-[12px] font-semibold leading-relaxed text-ink-500">
        <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
        <span>
          How settlement works in this prototype: the group owner places one combined order in sandbox mode and every member’s share is recorded
          against their account. No real money moves between students. Need to demo it solo? Open a group you own and tap{' '}
          <span className="font-extrabold text-ink-800">“Add demo friends”</span> to simulate friends joining with their own picks.
        </span>
      </div>

      {/* Create modal */}
      <Modal
        open={createOpen}
        onClose={() => !creating && setCreateOpen(false)}
        title="Start a group order"
        subtitle="Pick a kitchen, name your group and share the code. Friends add their own picks before the timer ends."
        size="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-semibold text-ink-400">You’ll be the group owner and place the final order.</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)} disabled={creating}>
                Cancel
              </Button>
              <Button type="submit" form="create-group-form" loading={creating}>
                <UsersRound size={15} /> Create group
              </Button>
            </div>
          </div>
        }
      >
        <form id="create-group-form" onSubmit={handleCreate} className="space-y-4" noValidate>
          {createError && <InlineNote tone="warn">{createError}</InlineNote>}
          <div>
            <Input
              label="Group name"
              placeholder={suggestedTitle}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value.slice(0, 70) }))}
              error={createFields.title}
              hint="e.g. “Block C Dinner Squad”, “DBMS Study Night”"
            />
            <button type="button" onClick={() => setForm((f) => ({ ...f, title: suggestedTitle }))} className="mt-1.5 text-[11.5px] font-extrabold text-brand-600 hover:underline">
              Use “{suggestedTitle}”
            </button>
          </div>
          <Select
            label="Order from"
            value={form.restaurant_id}
            onChange={(e) => setForm((f) => ({ ...f, restaurant_id: e.target.value }))}
            error={createFields.restaurant_id}
          >
            <option value="">{restaurants.length === 0 ? 'Loading kitchens…' : 'Select a restaurant'}</option>
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} · {r.cuisine} · {r.delivery_time} mins
              </option>
            ))}
          </Select>
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Max members" value={form.max_members} onChange={(e) => setForm((f) => ({ ...f, max_members: e.target.value }))}>
              {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                <option key={n} value={n}>
                  {n} students
                </option>
              ))}
            </Select>
            <Select label="Cart closes in" value={form.expires_in_minutes} onChange={(e) => setForm((f) => ({ ...f, expires_in_minutes: e.target.value }))}>
              {EXPIRY_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex items-start gap-2.5 rounded-2xl bg-ink-50 p-3.5 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <Coins size={15} className="mt-0.5 shrink-0 text-brand-500" />
            Group discount unlocks at 2+ members & ₹299 (5%), or 3+ members & ₹399 (10%) — capped at ₹100. Delivery and platform fees are shared
            equally.
          </div>
        </form>
      </Modal>
    </div>
  )
}
