import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BadgePercent,
  Bike,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Crown,
  Gift,
  Info,
  Leaf,
  Minus,
  PartyPopper,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  Sparkles,
  Timer,
  Trash2,
  UserPlus,
  Users,
  UsersRound,
  X,
} from 'lucide-react'
import { Avatar, Button, CopyButton, EmptyState, ErrorState, InlineNote, Modal, PageLoader, ProgressBar, Skeleton, Spinner, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { cn, expiresIn, formatDateTime, formatShortDate, inr } from '../lib/utils'

const GROUP_STATUS = {
  open: { label: 'Open · adding picks', tone: 'bg-blue-50 text-blue-700 ring-blue-100' },
  ordered: { label: 'Order placed', tone: 'bg-leaf-50 text-leaf-700 ring-leaf-100' },
  cancelled: { label: 'Cancelled', tone: 'bg-red-50 text-red-600 ring-red-100' },
  expired: { label: 'Expired', tone: 'bg-ink-100 text-ink-600 ring-ink-200' },
}

function QtyStepper({ qty, onDec, onInc, busy }) {
  return (
    <div className={cn('inline-flex h-8 items-center rounded-full border border-brand-200 bg-white', busy && 'pointer-events-none opacity-50')}>
      <button type="button" onClick={onDec} className="grid h-full w-8 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50" aria-label="Decrease quantity">
        <Minus size={13} strokeWidth={3} />
      </button>
      <span className="w-6 text-center text-[13px] font-extrabold text-ink-900">{qty}</span>
      <button type="button" onClick={onInc} className="grid h-full w-8 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50" aria-label="Increase quantity">
        <Plus size={13} strokeWidth={3} />
      </button>
    </div>
  )
}

function Line({ label, value, tone = 'default', sub, strong = false }) {
  return (
    <div className="flex items-start justify-between gap-3 text-[13px]">
      <div className={cn(tone === 'muted' ? 'text-ink-400' : strong ? 'font-extrabold text-ink-950' : 'font-semibold text-ink-600')}>
        {label}
        {sub && <span className="block text-[11px] font-bold text-leaf-600">{sub}</span>}
      </div>
      <span className={cn('shrink-0 font-bold tabular-nums', tone === 'save' ? 'text-leaf-600' : tone === 'muted' ? 'text-ink-400 line-through' : strong ? 'text-base font-extrabold text-ink-950' : 'text-ink-900')}>
        {value}
      </span>
    </div>
  )
}

export default function GroupOrderDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { refresh } = useAuth()
  const { toast } = useToast()

  const [group, setGroup] = useState(null)
  const [menu, setMenu] = useState(null)
  const [menuLoading, setMenuLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [busyItem, setBusyItem] = useState(null)
  const [demoBusy, setDemoBusy] = useState(false)
  const [joinBusy, setJoinBusy] = useState(false)
  const [menuSearch, setMenuSearch] = useState('')
  const [menuCat, setMenuCat] = useState('All')
  const [vegOnly, setVegOnly] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [checkoutBusy, setCheckoutBusy] = useState(false)
  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelBusy, setCancelBusy] = useState(false)
  const [placed, setPlaced] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const [, setTick] = useState(0)
  const groupIdRef = useRef(null)

  const fetchMenu = useCallback(async (restaurantId) => {
    setMenuLoading(true)
    try {
      const res = await api.get(`/restaurants/${restaurantId}`)
      setMenu(res.data.restaurant)
    } catch {
      setMenu(null)
    } finally {
      setMenuLoading(false)
    }
  }, [])

  const load = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true)
        setError('')
        setNotFound(false)
      } else {
        setSyncing(true)
      }
      try {
        const res = await api.get(`/groups/${id}`)
        const g = res.data.group
        setGroup(g)
        if (groupIdRef.current !== g.id) {
          groupIdRef.current = g.id
          fetchMenu(g.restaurant_id)
        }
      } catch (err) {
        if (!silent) {
          if (err.response?.status === 404) setNotFound(true)
          else setError(getErrorMessage(err, 'Could not load this group order.'))
        }
      } finally {
        setLoading(false)
        setSyncing(false)
      }
    },
    [id, fetchMenu],
  )

  useEffect(() => {
    load()
    window.scrollTo({ top: 0 })
  }, [load])

  // Poll gently so members see each other's picks and joins.
  useEffect(() => {
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') load({ silent: true })
    }, 20000)
    return () => window.clearInterval(t)
  }, [load])

  useEffect(() => {
    const t = window.setInterval(() => setTick((v) => v + 1), 30000)
    return () => window.clearInterval(t)
  }, [])

  const me = group?.members.find((m) => m.is_me)
  const isOwner = Boolean(group?.is_owner)
  const isOpen = group?.status === 'open'
  const myItems = me?.items || []
  const ownQtyByMenu = useMemo(() => {
    const map = {}
    myItems.forEach((it) => {
      map[it.menu_item_id] = (map[it.menu_item_id] || 0) + it.qty
    })
    return map
  }, [myItems])

  const applyGroup = (g) => {
    setGroup(g)
  }

  const handleJoin = async () => {
    if (!group) return
    setJoinBusy(true)
    try {
      const res = await api.post('/groups/join', { code: group.code })
      applyGroup(res.data.group)
      toast(res.data.message, 'success')
    } catch (err) {
      toast(getErrorMessage(err, 'Could not join this group.'), 'error')
    } finally {
      setJoinBusy(false)
    }
  }

  const addItem = async (menuItem, qty = 1) => {
    if (!group) return
    setBusyItem(menuItem.id)
    try {
      const res = await api.post(`/groups/${group.id}/items`, { menu_item_id: menuItem.id, qty })
      applyGroup(res.data.group)
      toast(res.data.message || `${menuItem.name} added to your picks.`, 'success', { duration: 2000 })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not add this item.'), 'error')
    } finally {
      setBusyItem(null)
    }
  }

  const changeQty = async (item, qty) => {
    if (!group) return
    setBusyItem(item.id)
    const snapshot = group
    // Optimistic local update for a snappy stepper.
    setGroup((g) => {
      if (!g) return g
      const members = g.members.map((m) =>
        m.is_me
          ? { ...m, items: qty <= 0 ? m.items.filter((i) => i.id !== item.id) : m.items.map((i) => (i.id === item.id ? { ...i, qty } : i)) }
          : m,
      )
      return { ...g, members }
    })
    try {
      const res = await api.put(`/groups/${group.id}/items/${item.id}`, { qty })
      applyGroup(res.data.group)
    } catch (err) {
      setGroup(snapshot)
      toast(getErrorMessage(err, 'Could not update quantity.'), 'error')
    } finally {
      setBusyItem(null)
    }
  }

  const removeItem = async (item) => {
    if (!group) return
    setBusyItem(item.id)
    try {
      const res = await api.delete(`/groups/${group.id}/items/${item.id}`)
      applyGroup(res.data.group)
      toast(`${item.name} removed from your picks.`, 'info', { duration: 1800 })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not remove this item.'), 'error')
    } finally {
      setBusyItem(null)
    }
  }

  const addDemoFriends = async () => {
    if (!group) return
    setDemoBusy(true)
    try {
      const res = await api.post(`/groups/${group.id}/demo-friends`)
      applyGroup(res.data.group)
      toast(res.data.message, 'success', { duration: 4500 })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not add demo friends.'), 'error')
    } finally {
      setDemoBusy(false)
    }
  }

  const handleCheckout = async () => {
    if (!group) return
    setCheckoutBusy(true)
    try {
      const res = await api.post(`/groups/${group.id}/checkout`)
      applyGroup(res.data.group)
      setCheckoutOpen(false)
      setPlaced(res.data)
      toast(res.data.message, 'success', { duration: 4500 })
      refresh()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not place the group order.'), 'error')
      setCheckoutOpen(false)
      load({ silent: true })
    } finally {
      setCheckoutBusy(false)
    }
  }

  const handleCancel = async () => {
    if (!group) return
    setCancelBusy(true)
    try {
      const res = await api.post(`/groups/${group.id}/cancel`)
      applyGroup(res.data.group)
      setCancelOpen(false)
      toast(res.data.message, 'info')
      refresh()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not cancel this group.'), 'error')
    } finally {
      setCancelBusy(false)
    }
  }

  const menuItems = useMemo(() => {
    if (!menu) return []
    const term = menuSearch.trim().toLowerCase()
    return menu.menu.filter((item) => {
      if (!item.is_available) return false
      if (vegOnly && !item.is_veg) return false
      if (menuCat !== 'All' && item.category !== menuCat) return false
      if (term && !`${item.name} ${item.description} ${item.category}`.toLowerCase().includes(term)) return false
      return true
    })
  }, [menu, menuSearch, menuCat, vegOnly])

  const menuCategories = useMemo(() => ['All', ...new Set((menu?.menu || []).filter((i) => i.is_available).map((i) => i.category))], [menu])

  if (loading) {
    return (
      <div className="space-y-5">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="h-44 rounded-[32px]" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <Skeleton className="h-48 rounded-3xl" />
            <Skeleton className="h-48 rounded-3xl" />
          </div>
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <EmptyState
        icon={UsersRound}
        title="Group order not found"
        description="This group may have been removed, or the link is incorrect. Check the invite code with your friend."
        action={
          <Link to="/group-orders" className="btn btn-primary btn-md">
            Back to group orders
          </Link>
        }
      />
    )
  }

  if (error || !group) return <ErrorState message={error} onRetry={() => load()} />

  const bd = group.breakdown
  const statusMeta = GROUP_STATUS[group.status] || GROUP_STATUS.open
  const timer = expiresIn(group.expires_at)
  const shareUrl = `${window.location.origin}/group-orders?code=${group.code}`
  const myDue = me ? (isOpen ? me.total_due ?? me.amount_due ?? 0 : me.total_due ?? me.amount_due ?? 0) : 0
  const emptyMembers = group.members.filter((m) => !m.items.length)
  const placeable = isOwner && isOpen && emptyMembers.length === 0 && bd.total > 0

  // Discount unlock hint
  let unlockHint = null
  if (isOpen) {
    if (bd.group_discount_percent >= 10) unlockHint = { text: 'Maximum 10% group discount unlocked! 🎉', done: true }
    else if (bd.group_discount_percent >= 5) {
      unlockHint = { text: `Add ${Math.max(0, 3 - group.member_count)} more friend${group.member_count === 2 ? '' : 's'} and reach ₹399 to unlock 10% off`, done: false }
    } else if (group.member_count >= 3) {
      unlockHint = { text: `Add ${inr(Math.max(0, 399 - bd.subtotal))} more to the group cart to unlock 10% off`, done: false }
    } else if (group.member_count === 2) {
      unlockHint = { text: `Add ${inr(Math.max(0, 299 - bd.subtotal))} more to unlock 5% off, or invite one more friend for 10%`, done: false }
    } else {
      unlockHint = { text: 'Invite at least one friend and reach ₹299 in the group cart to unlock 5% off', done: false }
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/group-orders" className="inline-flex items-center gap-1.5 text-[13px] font-extrabold text-ink-500 transition hover:text-ink-900">
          <ArrowLeft size={15} /> All group orders
        </Link>
        <div className="flex items-center gap-2">
          {syncing && (
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-bold text-ink-400">
              <Spinner size={12} /> Syncing…
            </span>
          )}
          <button type="button" onClick={() => load({ silent: true })} className="btn btn-outline btn-sm" aria-label="Refresh group">
            <RefreshCw size={13} className={cn(syncing && 'animate-spin')} /> Refresh
          </button>
        </div>
      </div>

      {/* Header card */}
      <section className="relative overflow-hidden rounded-[32px] bg-ink-950 text-white shadow-card">
        <img src={group.restaurant_image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/90 to-ink-950/60" />
        <div className="relative p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide ring-1 ring-inset', statusMeta.tone)}>
                  <span className="h-1.5 w-1.5 rounded-full bg-current" /> {statusMeta.label}
                </span>
                {isOpen && (
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold', timer.urgent ? 'bg-red-500 text-white' : 'bg-white/10 text-brand-200')}>
                    <Timer size={12} /> {timer.text}
                  </span>
                )}
                {isOwner && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-ink-950">
                    <Crown size={11} /> You’re the owner
                  </span>
                )}
                {me && !isOwner && <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-white">Member</span>}
              </div>
              <h1 className="mt-3 text-[30px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[38px]">{group.title}</h1>
              <p className="mt-1 text-sm font-semibold text-ink-300">
                {group.restaurant_name} · {group.restaurant_area} · {group.members.length} of {group.max_members} students joined
              </p>
              <p className="mt-1 text-[12px] font-semibold text-ink-400">
                Started by {group.owner_name} · {formatShortDate(group.created_at)}
                {group.ordered_at ? ` · Ordered ${formatDateTime(group.ordered_at)}` : ''}
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-dashed border-white/25 bg-white/[0.07] px-4 py-2.5 backdrop-blur">
                <div>
                  <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-ink-400">Invite code</p>
                  <p className="font-mono text-xl font-extrabold leading-tight tracking-[0.22em] text-white">{group.code}</p>
                </div>
                <div className="flex flex-col gap-1.5">
                  <CopyButton text={group.code} label="Copy" className="h-7 border-white/20 bg-white/10 px-2.5 text-[11px] text-white hover:border-white/40 hover:bg-white/20 hover:text-white" toastText="Invite code copied — share it with your friends!" />
                </div>
              </div>
              <CopyButton
                text={shareUrl}
                label="Copy invite link"
                variant="primary"
                className="h-11 justify-center rounded-full px-5"
                toastText="Invite link copied — send it to your group!"
              />
            </div>
          </div>
        </div>
      </section>

      {/* State banners */}
      {group.status === 'ordered' && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-leaf-200 bg-leaf-50 px-5 py-4 sm:flex-row sm:items-center">
          <p className="flex items-start gap-3 text-[13px] font-bold text-leaf-800">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-leaf-600" />
            <span>
              This group order was placed on {formatDateTime(group.ordered_at)}. One combined order went to {group.restaurant_name} and each
              member’s share was settled in sandbox mode.
            </span>
          </p>
          <Link to="/orders" className="btn btn-outline btn-sm shrink-0 bg-white">
            <ReceiptText size={14} /> View my orders
          </Link>
        </div>
      )}
      {group.status === 'cancelled' && (
        <InlineNote tone="warn">This group order was cancelled by the owner before checkout. Ask them to start a new one to order together.</InlineNote>
      )}
      {group.status === 'expired' && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-3xl border border-ink-200 bg-white px-5 py-4 sm:flex-row sm:items-center">
          <p className="flex items-start gap-2.5 text-[13px] font-semibold text-ink-600">
            <Clock size={18} className="mt-0.5 shrink-0 text-ink-400" />
            The {group.expire_after_minutes}-minute window closed at {formatDateTime(group.expires_at)} before the order was placed. Nothing was charged.
          </p>
          <Link to="/group-orders" className="btn btn-primary btn-sm shrink-0">
            Start a new group <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {!me && isOpen && (
        <section className="flex flex-col items-start justify-between gap-4 rounded-3xl border border-violet-200 bg-gradient-to-r from-violet-50 via-white to-brand-50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white shadow-md">
              <UserPlus size={22} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink-950">You’re invited to join “{group.title}”</h2>
              <p className="mt-0.5 text-[13px] font-semibold text-ink-500">
                {group.member_count}/{group.max_members} friends have joined · {timer.text}. Join to add your picks from {group.restaurant_name}.
              </p>
            </div>
          </div>
          <Button size="lg" className="shrink-0 bg-violet-600 hover:bg-violet-700" onClick={handleJoin} loading={joinBusy} disabled={group.member_count >= group.max_members}>
            {group.member_count >= group.max_members ? 'Group is full' : 'Join & add my picks'} {group.member_count < group.max_members && !joinBusy && <ArrowRight size={16} />}
          </Button>
        </section>
      )}

      {isOpen && isOwner && (
        <section className="card flex flex-col items-start justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-5">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-600">
              <Sparkles size={18} />
            </span>
            <div>
              <p className="text-sm font-extrabold text-ink-950">Demo helper: simulate friends joining</p>
              <p className="text-[12px] font-semibold text-ink-500">
                Adds up to two campus friends with their own picks and pre-paid demo shares — perfect for showing the split bill live.
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" className="shrink-0 border-violet-200 text-violet-700 hover:bg-violet-50" onClick={addDemoFriends} loading={demoBusy} disabled={group.member_count >= group.max_members}>
            <UserPlus size={14} /> {group.member_count >= group.max_members ? 'Group full' : 'Add demo friends'}
          </Button>
        </section>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* LEFT */}
        <div className="min-w-0 space-y-6">
          {/* Members & picks */}
          <section>
            <div className="mb-3 flex items-end justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Who’s ordering what</h2>
                <p className="mt-0.5 text-[13px] font-medium text-ink-500">
                  {isOpen ? 'Everyone adds their own picks. Only you can edit the items in your bag.' : 'Final picks for this group order.'}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-white px-3 py-1.5 text-[11.5px] font-extrabold text-ink-600 ring-1 ring-inset ring-ink-100">
                {group.members.length}/{group.max_members} joined
              </span>
            </div>

            <div className="space-y-4">
              {group.members.map((m) => {
                const isMine = m.is_me
                const due = m.total_due ?? 0
                return (
                  <article
                    key={m.id}
                    className={cn(
                      'rounded-3xl border bg-white p-4 transition sm:p-5',
                      isMine ? 'border-brand-200 shadow-soft ring-1 ring-brand-100' : 'border-ink-100',
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="relative">
                        <Avatar initials={m.initials} color={m.avatar_color} size="lg" />
                        {m.is_owner && (
                          <span className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-amber-400 text-ink-950 ring-2 ring-white">
                            <Crown size={12} />
                          </span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 text-[15px] font-extrabold text-ink-950">
                          <span className="truncate">{m.name}</span>
                          {m.is_me && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-white">You</span>}
                          {m.is_owner && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-amber-800">Owner</span>}
                          {m.is_demo && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-violet-700">Demo friend</span>}
                        </p>
                        <p className="mt-0.5 text-[11.5px] font-semibold text-ink-500">
                          {m.item_count > 0 ? `${m.item_count} item${m.item_count === 1 ? '' : 's'} · subtotal ${inr(m.subtotal)}` : 'Hasn’t added anything yet'}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">{m.paid ? 'Paid' : group.status === 'open' ? 'Share so far' : 'Share'}</p>
                        <p className="text-lg font-extrabold leading-tight text-ink-950">{inr(due)}</p>
                        {m.paid && (
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-leaf-600">
                            <Check size={11} strokeWidth={3} /> Settled
                          </span>
                        )}
                      </div>
                    </div>

                    {m.items.length === 0 ? (
                      <div className="mt-3 rounded-2xl border border-dashed border-ink-200 bg-ink-50/60 px-4 py-3 text-center text-[12px] font-semibold text-ink-500">
                        {isMine
                          ? 'Your bag is empty — add something from the menu to join the order.'
                          : m.is_demo
                            ? 'Demo friend hasn’t picked yet.'
                            : `Waiting for ${m.name.split(' ')[0]} to add a pick.`}
                      </div>
                    ) : (
                      <ul className="mt-3 divide-y divide-ink-100 rounded-2xl bg-ink-50/60 px-3">
                        {m.items.map((it) => (
                          <li key={it.id} className="flex items-center gap-2.5 py-2.5">
                            <VegMark isVeg={it.is_veg} size="sm" className="shrink-0" />
                            <img src={it.image} alt="" className="hidden h-9 w-9 rounded-lg object-cover sm:block" />
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[13px] font-bold text-ink-900">{it.name}</p>
                              <p className="text-[11px] font-semibold text-ink-500">
                                {inr(it.price)} × {it.qty}
                              </p>
                            </div>
                            {isMine && isOpen ? (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <QtyStepper
                                  qty={it.qty}
                                  busy={busyItem === it.id}
                                  onDec={() => changeQty(it, it.qty - 1)}
                                  onInc={() => (it.qty >= 10 ? toast('Up to 10 of the same item per person.', 'info') : changeQty(it, it.qty + 1))}
                                />
                                <button
                                  type="button"
                                  onClick={() => removeItem(it)}
                                  className="grid h-8 w-8 place-items-center rounded-full text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                                  aria-label={`Remove ${it.name}`}
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            ) : (
                              <span className="shrink-0 text-[10.5px] font-extrabold text-ink-400">× {it.qty}</span>
                            )}
                            <span className="w-14 shrink-0 text-right text-[13px] font-extrabold tabular-nums text-ink-900">{inr(it.line_total ?? it.price * it.qty)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                )
              })}
            </div>
          </section>

          {/* Menu to add items */}
          {me && isOpen && (
            <section className="card overflow-hidden">
              <div className="border-b border-ink-100 p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink-950">
                      <ShoppingBag size={19} className="text-brand-500" /> Add to your bag
                    </h2>
                    <p className="mt-0.5 text-[13px] font-medium text-ink-500">
                      Everything on {group.restaurant_name}’s menu. Your picks stay yours — friends add their own.
                    </p>
                  </div>
                  <Link to={`/restaurants/${group.restaurant_id}`} className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-600 hover:underline">
                    Full menu <ChevronRight size={13} />
                  </Link>
                </div>

                <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <div className="relative min-w-0 flex-1">
                    <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                    <input
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Search dishes…"
                      className="h-10 w-full rounded-full border border-ink-200 bg-white pl-9 pr-4 text-[13px] font-medium text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
                      aria-label="Search menu"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setVegOnly((v) => !v)}
                    className={cn(
                      'inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-xs font-extrabold ring-1 ring-inset transition',
                      vegOnly ? 'bg-leaf-500 text-white ring-leaf-500' : 'bg-white text-ink-600 ring-ink-200 hover:text-leaf-700',
                    )}
                    aria-pressed={vegOnly}
                  >
                    <Leaf size={14} /> Veg only
                  </button>
                </div>

                <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto pb-0.5">
                  {menuCategories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setMenuCat(c)}
                      className={cn(
                        'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-extrabold transition',
                        menuCat === c ? 'bg-ink-900 text-white' : 'bg-ink-50 text-ink-600 hover:bg-ink-100',
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              {menuLoading ? (
                <div className="grid gap-3 p-5 sm:grid-cols-2 sm:p-6">
                  {[1, 2, 3, 4].map((i) => (
                    <Skeleton key={i} className="h-28 rounded-2xl" />
                  ))}
                </div>
              ) : !menu ? (
                <div className="p-5 sm:p-6">
                  <InlineNote tone="warn">
                    We couldn’t load the menu for this kitchen right now.{' '}
                    <button type="button" className="font-extrabold underline" onClick={() => fetchMenu(group.restaurant_id)}>
                      Retry
                    </button>
                  </InlineNote>
                </div>
              ) : menuItems.length === 0 ? (
                <div className="p-5 sm:p-6">
                  <EmptyState
                    icon={Search}
                    title="No dishes match"
                    description="Try a different search, category, or switch off the veg-only filter."
                    action={
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setMenuSearch('')
                          setMenuCat('All')
                          setVegOnly(false)
                        }}
                      >
                        Clear menu filters
                      </Button>
                    }
                  />
                </div>
              ) : (
                <ul className="thin-scrollbar max-h-[560px] divide-y divide-ink-100 overflow-y-auto">
                  {menuItems.map((item) => {
                    const inBag = ownQtyByMenu[item.id] || 0
                    return (
                      <li key={item.id} className="flex items-center gap-3.5 px-5 py-3.5 sm:px-6">
                        <img src={item.image} alt={item.name} loading="lazy" className="h-16 w-16 shrink-0 rounded-2xl object-cover" />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 text-[14px] font-extrabold leading-snug text-ink-950">
                            <VegMark isVeg={item.is_veg} size="sm" className="shrink-0" />
                            <span className="truncate">{item.name}</span>
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-[12px] font-medium text-ink-500">{item.description}</p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[12px] font-extrabold text-ink-900">
                            {inr(item.price)}
                            <span className="text-[10.5px] font-bold text-ink-400">
                              {item.protein}g protein · {item.calories} kcal
                            </span>
                            {inBag > 0 && <span className="rounded-full bg-leaf-50 px-2 py-0.5 text-[10px] font-extrabold text-leaf-700">{inBag} in your bag</span>}
                          </p>
                        </div>
                        <Button size="sm" variant={inBag > 0 ? 'secondary' : 'outline'} className={cn('shrink-0', inBag === 0 && 'border-brand-200 text-brand-700 hover:bg-brand-50')} onClick={() => addItem(item, 1)} loading={busyItem === item.id}>
                          {busyItem !== item.id && <Plus size={14} strokeWidth={3} />} {inBag > 0 ? 'Add more' : 'Add'}
                        </Button>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>
          )}
        </div>

        {/* RIGHT: bill & split */}
        <aside className="space-y-5 lg:sticky lg:top-[88px]">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <ReceiptText size={17} className="text-brand-500" /> Combined bill
              </h2>
              <span className="rounded-full bg-ink-50 px-2.5 py-1 text-[11px] font-extrabold text-ink-600">{group.members.length} members</span>
            </div>

            <div className="space-y-3 px-5 py-4">
              <Line label="Group subtotal" value={inr(bd.subtotal)} />
              {bd.group_discount > 0 ? (
                <Line label={`Group discount (${bd.group_discount_percent}% off)`} value={`−${inr(bd.group_discount)}`} tone="save" />
              ) : (
                <Line label="Group discount" value="Not unlocked yet" tone="muted" />
              )}
              <div className="flex items-start justify-between gap-3 text-[13px]">
                <div className="font-semibold text-ink-600">
                  Delivery fee
                  {bd.free_delivery_reason && <span className="block text-[11px] font-bold text-leaf-600">{bd.free_delivery_reason}</span>}
                  {!bd.free_delivery_reason && bd.member_count > 1 && bd.delivery_fee > 0 && (
                    <span className="block text-[11px] font-medium text-ink-400">Split equally · {inr(Math.ceil(bd.delivery_fee / bd.member_count))} per member</span>
                  )}
                </div>
                <span className="shrink-0 text-right font-bold tabular-nums">
                  {bd.delivery_fee < bd.delivery_fee_original && <span className="mr-1.5 font-bold text-ink-400 line-through">{inr(bd.delivery_fee_original)}</span>}
                  <span className={bd.delivery_fee === 0 ? 'text-leaf-600' : 'text-ink-900'}>{bd.delivery_fee === 0 ? 'FREE' : inr(bd.delivery_fee)}</span>
                </span>
              </div>
              <Line label="GST & restaurant charges (5%)" value={inr(bd.tax)} />
              <Line label="Platform fee" value={inr(bd.platform_fee)} sub={bd.member_count > 1 && bd.platform_fee > 0 ? 'Split equally between members' : undefined} />

              <div className="rounded-2xl bg-ink-950 px-4 py-3.5 text-white">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-extrabold">Group total</span>
                  <span className="text-xl font-extrabold tracking-tight">{inr(bd.total)}</span>
                </div>
                {bd.savings > 0 && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-[11.5px] font-extrabold text-leaf-400">
                    <Sparkles size={12} /> Everyone saves {inr(bd.savings)} together
                  </p>
                )}
              </div>

              {unlockHint && (
                <div className={cn('flex items-start gap-2 rounded-2xl px-3.5 py-2.5 text-[11.5px] font-bold leading-relaxed ring-1 ring-inset', unlockHint.done ? 'bg-leaf-50 text-leaf-700 ring-leaf-100' : 'bg-amber-50 text-amber-900 ring-amber-100')}>
                  {unlockHint.done ? <PartyPopper size={14} className="mt-0.5 shrink-0" /> : <Gift size={14} className="mt-0.5 shrink-0" />}
                  <span>{unlockHint.text}</span>
                </div>
              )}
            </div>

            {/* Split */}
            <div className="border-t border-ink-100 bg-ink-50/50 px-5 py-4">
              <p className="flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">
                <Users size={12} /> Who owes what
              </p>
              <ul className="mt-2.5 space-y-2.5">
                {bd.members.map((row) => {
                  const member = group.members.find((m) => m.id === row.member_id)
                  return (
                    <li key={row.member_id} className="flex items-center gap-2.5">
                      <Avatar initials={member?.initials || 'S'} color={member?.avatar_color || '#FC8019'} size="xs" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-extrabold text-ink-800">
                          {row.name.split(' ')[0]}
                          {member?.is_me ? ' (you)' : ''}
                        </p>
                        <p className="text-[10.5px] font-semibold text-ink-400">
                          {row.item_count > 0
                            ? `${inr(row.subtotal)} food${row.discount_share ? ` − ${inr(row.discount_share)} off` : ''}${row.tax_share ? ` + ${inr(row.tax_share)} tax` : ''}${row.fee_share ? ` + ${inr(row.fee_share)} fees` : ''}`
                            : 'No items yet'}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="text-[13px] font-extrabold tabular-nums text-ink-950">{inr(row.total)}</p>
                        {row.paid ? (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold text-leaf-600">
                            <Check size={10} strokeWidth={3.2} /> Paid
                          </span>
                        ) : row.total > 0 ? (
                          <span className="text-[10px] font-extrabold text-amber-700">Due</span>
                        ) : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            </div>

            {isOpen && me && (
              <div className="border-t border-ink-100 px-5 py-4">
                <div className="mb-3 flex items-center justify-between rounded-2xl bg-brand-50/70 px-3.5 py-2.5 ring-1 ring-inset ring-brand-100">
                  <span className="text-[12px] font-extrabold text-brand-900">Your share</span>
                  <span className="text-lg font-extrabold text-brand-800">{inr(myDue)}</span>
                </div>

                {isOwner ? (
                  <>
                    <Button size="lg" className="w-full" disabled={!placeable} onClick={() => setCheckoutOpen(true)}>
                      <ShoppingBag size={17} /> Place combined order · {inr(bd.total)}
                    </Button>
                    {emptyMembers.length > 0 ? (
                      <p className="mt-2 text-center text-[11.5px] font-bold text-amber-700">
                        Waiting on {emptyMembers.map((m) => m.name.split(' ')[0]).join(', ')} to add at least one item.
                      </p>
                    ) : (
                      <p className="mt-2 text-center text-[11px] font-semibold text-ink-400">
                        Sandbox checkout · You’ll be charged {inr(myDue)} for your share; friends’ demo shares are auto-settled.
                      </p>
                    )}
                    {group.member_count < 2 && (
                      <p className="mt-2 text-center text-[11px] font-bold text-violet-700">
                        Tip: tap “Add demo friends” above or share the code to unlock group savings first.
                      </p>
                    )}
                  </>
                ) : (
                  <InlineNote>
                    <span className="font-extrabold">{group.owner_name.split(' ')[0]}</span> is the group owner and will place the combined order.
                    You’ll be notified as soon as it’s confirmed. Keep your picks updated until then.
                  </InlineNote>
                )}
              </div>
            )}

            {isOwner && isOpen && (
              <div className="border-t border-ink-100 px-5 py-3.5">
                <button type="button" onClick={() => setCancelOpen(true)} className="w-full text-center text-[11.5px] font-extrabold text-ink-400 transition hover:text-red-600">
                  Cancel this group order
                </button>
              </div>
            )}
          </section>

          <div className="flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-white p-4 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
            <span>
              Group orders use one combined delivery. Discounts apply to the combined subtotal and fee shares are split only between members who
              added items. {group.expires_at && isOpen ? `Cart closes ${formatShortDate(group.expires_at)}.` : ''}
            </span>
          </div>
        </aside>
      </div>

      {/* Checkout confirm */}
      <Modal
        open={checkoutOpen}
        onClose={() => !checkoutBusy && setCheckoutOpen(false)}
        title="Place the combined group order?"
        subtitle={`${group.title} · ${group.restaurant_name}`}
        size="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-semibold text-ink-400">Sandbox checkout · No real money is charged</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setCheckoutOpen(false)} disabled={checkoutBusy}>
                Not yet
              </Button>
              <Button onClick={handleCheckout} loading={checkoutBusy}>
                Pay {inr(myDue)} & place order <ArrowRight size={15} />
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3.5 rounded-2xl bg-ink-50 p-4">
            <img src={group.restaurant_image} alt="" className="h-14 w-14 rounded-2xl object-cover" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-ink-900">{group.restaurant_name}</p>
              <p className="text-xs font-semibold text-ink-500">
                {bd.ordering_count} member{bd.ordering_count === 1 ? '' : 's'} ordering · delivered together to your campus
              </p>
            </div>
            <p className="shrink-0 text-lg font-extrabold text-ink-950">{inr(bd.total)}</p>
          </div>

          <div className="overflow-hidden rounded-2xl border border-ink-100">
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-ink-50 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">
                <tr>
                  <th className="px-3.5 py-2.5">Member</th>
                  <th className="px-3.5 py-2.5 text-right">Food</th>
                  <th className="px-3.5 py-2.5 text-right">Total share</th>
                  <th className="px-3.5 py-2.5 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {bd.members.map((row) => (
                  <tr key={row.member_id}>
                    <td className="px-3.5 py-2.5 font-bold text-ink-900">
                      {row.name}
                      {row.is_owner ? ' (you)' : ''}
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-ink-600">{inr(row.subtotal)}</td>
                    <td className="px-3.5 py-2.5 text-right font-extrabold tabular-nums text-ink-950">{inr(row.total)}</td>
                    <td className="px-3.5 py-2.5 text-right">
                      {row.is_owner ? (
                        <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-extrabold text-brand-700">You pay now</span>
                      ) : (
                        <span className="rounded-full bg-leaf-50 px-2 py-0.5 text-[10px] font-extrabold text-leaf-700">Auto-settled (demo)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl bg-leaf-50 p-3.5 ring-1 ring-inset ring-leaf-100">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-leaf-700">Group savings</p>
              <p className="mt-0.5 text-xl font-extrabold text-leaf-700">{inr(bd.savings)}</p>
              <p className="text-[11px] font-semibold text-leaf-700/80">
                {bd.group_discount > 0 ? `${inr(bd.group_discount)} group discount` : 'No group discount yet'}
                {bd.free_delivery_reason ? ` + ${inr(bd.delivery_fee_original)} free delivery` : ''}
              </p>
            </div>
            <div className="rounded-2xl bg-amber-50 p-3.5 ring-1 ring-inset ring-amber-100">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-amber-800">Your payment</p>
              <p className="mt-0.5 text-xl font-extrabold text-amber-800">{inr(myDue)}</p>
              <p className="text-[11px] font-semibold text-amber-800/80">Paid from your sandbox wallet; each member gets their own order record.</p>
            </div>
          </div>

          <p className="text-[11.5px] font-medium leading-relaxed text-ink-500">
            When you place the order, separate order records are created for every member so each person can track their own food and earnings.
            This action can’t be undone in the demo.
          </p>
        </div>
      </Modal>

      {/* Cancel confirm */}
      <Modal
        open={cancelOpen}
        onClose={() => !cancelBusy && setCancelOpen(false)}
        title="Cancel this group order?"
        subtitle={group.title}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelOpen(false)} disabled={cancelBusy}>
              Keep it open
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={handleCancel} loading={cancelBusy}>
              Yes, cancel group
            </Button>
          </div>
        }
      >
        <p className="text-[13px] font-medium leading-relaxed text-ink-600">
          Everyone’s picks will be discarded and friends won’t be able to add items or check out. No one is charged. This can’t be undone.
        </p>
      </Modal>

      {/* Success modal */}
      <Modal
        open={Boolean(placed)}
        onClose={() => setPlaced(null)}
        size="md"
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={() => setPlaced(null)}>
              Stay on this page
            </Button>
            <Link to="/orders" className="btn btn-primary btn-md" onClick={() => setPlaced(null)}>
              <ReceiptText size={15} /> View my orders
            </Link>
          </div>
        }
      >
        {placed && (
          <div className="text-center">
            <div className="relative mx-auto grid h-20 w-20 place-items-center rounded-full bg-leaf-50">
              <span className="absolute inset-0 animate-ping rounded-full bg-leaf-100 opacity-60" />
              <PartyPopper size={38} className="relative text-leaf-600" />
            </div>
            <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.18em] text-leaf-600">Group order placed</p>
            <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink-950">The whole squad is eating well 🎉</h3>
            <p className="mt-1.5 text-sm font-medium text-ink-500">{placed.message}</p>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div className="rounded-2xl bg-ink-50 p-3">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Group total</p>
                <p className="mt-0.5 text-lg font-extrabold text-ink-950">{inr(placed.breakdown.total)}</p>
              </div>
              <div className="rounded-2xl bg-leaf-50 p-3">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-leaf-600">Saved together</p>
                <p className="mt-0.5 text-lg font-extrabold text-leaf-700">{inr(placed.breakdown.savings)}</p>
              </div>
              <div className="rounded-2xl bg-amber-50 p-3">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700">Members</p>
                <p className="mt-0.5 text-lg font-extrabold text-amber-800">{placed.orders.length}</p>
              </div>
            </div>

            <ul className="mt-4 space-y-2 text-left">
              {placed.orders.map((o) => {
                const member = group.members.find((m) => m.order_id === o.id || (m.is_me && o.user_id === m.user_id))
                return (
                  <li key={o.id} className="flex items-center gap-3 rounded-2xl border border-ink-100 px-3.5 py-2.5">
                    <Avatar initials={member?.initials || 'S'} color={member?.avatar_color || '#FC8019'} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-extrabold text-ink-900">
                        {member?.name || 'Student'}
                        {member?.is_me ? ' (you)' : ''}
                      </p>
                      <p className="truncate text-[11px] font-semibold text-ink-500">
                        #{o.order_no} · {o.items_summary}
                      </p>
                    </div>
                    <span className="shrink-0 text-[13px] font-extrabold text-ink-950">{inr(o.total)}</span>
                  </li>
                )
              })}
            </ul>
            <p className="mt-3 text-[11px] font-medium text-ink-400">Sandbox settlement · each member can track their order under “My orders”.</p>
          </div>
        )}
      </Modal>
    </div>
  )
}
