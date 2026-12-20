import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BadgePercent,
  Building2,
  CalendarDays,
  Check,
  CheckCircle2,
  CreditCard,
  Edit3,
  Gift,
  GraduationCap,
  IndianRupee,
  Info,
  Landmark,
  MapPin,
  Package,
  Percent,
  Plus,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tag,
  TicketPercent,
  Trash2,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
  Zap,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import { DoughnutChart, GmvTrendChart } from '../components/Charts'
import { Avatar, Button, EmptyState, ErrorState, InlineNote, Input, Modal, PageLoader, Select, Skeleton, StatusPill, Textarea, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { cn, formatDateTime, formatShortDate, inr, timeAgo } from '../lib/utils'

const TABS = [
  { id: 'overview', label: 'Overview', icon: TrendingUp },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'transactions', label: 'Transactions', icon: Wallet },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'restaurants', label: 'Restaurants', icon: Store },
  { id: 'plans', label: 'CampusPass plans', icon: CreditCard },
  { id: 'campaigns', label: 'Campaigns', icon: TicketPercent },
]

const ORDER_FILTERS = [
  { id: 'all', label: 'All orders' },
  { id: 'active', label: 'Live' },
  { id: 'placed', label: 'Placed' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'out_for_delivery', label: 'On the way' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
]

const PLAN_ACCENTS = {
  green: { chip: 'bg-leaf-50 text-leaf-700', dot: 'bg-leaf-500', bar: 'from-leaf-500 to-emerald-700' },
  orange: { chip: 'bg-brand-50 text-brand-700', dot: 'bg-brand-500', bar: 'from-brand-500 to-amber-500' },
  dark: { chip: 'bg-ink-100 text-ink-800', dot: 'bg-ink-900', bar: 'from-ink-800 to-ink-950' },
  gold: { chip: 'bg-amber-50 text-amber-800', dot: 'bg-amber-500', bar: 'from-amber-400 to-amber-600' },
}

const EMPTY_PLAN = {
  name: '',
  tagline: '',
  price: '99',
  duration_days: '30',
  discount_percent: '10',
  free_delivery_min: '149',
  reward_multiplier: '2',
  features: '',
  is_popular: false,
  is_active: true,
  accent: 'orange',
  sort_order: '10',
}

const EMPTY_CAMPAIGN = {
  title: '',
  code: '',
  discount_type: 'percent',
  discount_value: '20',
  min_order: '149',
  max_discount: '100',
  restaurant_id: 'all',
  valid_days: '14',
  subtitle: '',
  description: '',
  campus: 'All campuses',
  badge: 'Campus campaign',
  is_active: true,
  is_sponsored: false,
  sponsor_name: '',
}

/* ------------------------------------------------------------------ atoms */
function Switch({ checked, onChange, busy = false, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      title={label}
      disabled={busy}
      onClick={() => onChange(!checked)}
      className={cn('relative h-6 w-11 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50', checked ? 'bg-leaf-500' : 'bg-ink-200')}
    >
      <span className={cn('absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all duration-200', checked ? 'left-[22px]' : 'left-0.5')} />
    </button>
  )
}

function LabeledSwitch({ checked, onChange, busy, label, tone = 'leaf' }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-ink-50/80 px-3 py-2">
      <span className="text-[11.5px] font-extrabold text-ink-600">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={busy}
        onClick={() => onChange(!checked)}
        className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50', checked ? (tone === 'brand' ? 'bg-brand-500' : 'bg-leaf-500') : 'bg-ink-300')}
      >
        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-200', checked ? 'left-[18px]' : 'left-0.5')} />
      </button>
    </div>
  )
}

function TableWrap({ children, minWidth = 'min-w-[860px]' }) {
  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className={cn('w-full text-left text-[12.5px]', minWidth)}>{children}</table>
      </div>
    </div>
  )
}

function Th({ children, className }) {
  return <th className={cn('whitespace-nowrap border-b border-ink-100 bg-ink-50/60 px-4 py-3 text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-ink-500', className)}>{children}</th>
}

function Td({ children, className }) {
  return <td className={cn('px-4 py-3.5 align-middle', className)}>{children}</td>
}

function TxStatus({ status }) {
  const map = {
    paid: 'bg-leaf-50 text-leaf-700',
    refunded: 'bg-red-50 text-red-600',
    pending: 'bg-amber-50 text-amber-700',
    failed: 'bg-red-50 text-red-600',
  }
  return <span className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide', map[status] || 'bg-ink-100 text-ink-600')}>{status}</span>
}

function SectionTitle({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink-950">
          {Icon && <Icon size={19} className="text-brand-500" />} {title}
        </h2>
        {subtitle && <p className="mt-1 max-w-2xl text-[13px] font-medium text-ink-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

function SearchBox({ value, onChange, onSubmit, placeholder, loading }) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit()
      }}
      className="relative w-full sm:w-72"
    >
      <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-10 w-full rounded-full border border-ink-200 bg-white pl-9 pr-20 text-[13px] font-medium text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
        aria-label={placeholder}
      />
      <button
        type="submit"
        disabled={loading}
        className="absolute right-1 top-1 h-8 rounded-full bg-ink-900 px-3.5 text-[11.5px] font-extrabold text-white transition hover:bg-ink-800 disabled:opacity-50"
      >
        Search
      </button>
    </form>
  )
}

/* ------------------------------------------------------------------ Page */
export default function AdminDashboard() {
  const { refresh } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const rawTab = searchParams.get('tab') || 'overview'
  const tab = TABS.some((t) => t.id === rawTab) ? rawTab : 'overview'

  const setTab = (id) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.set('tab', id)
      return next
    })
  }

  // Overview
  const [dash, setDash] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  // Generic list state for non-overview tabs
  const [list, setList] = useState([])
  const [listLoading, setListLoading] = useState(false)
  const [listError, setListError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [restaurantsForSelect, setRestaurantsForSelect] = useState([])

  // Filters
  const [orderStatus, setOrderStatus] = useState('all')
  const [orderSearchInput, setOrderSearchInput] = useState('')
  const [orderSearch, setOrderSearch] = useState('')
  const [txType, setTxType] = useState('all')
  const [studentSearchInput, setStudentSearchInput] = useState('')
  const [studentSearch, setStudentSearch] = useState('')
  const [restSearchInput, setRestSearchInput] = useState('')
  const [restSearch, setRestSearch] = useState('')

  // Mutations
  const [studentBusy, setStudentBusy] = useState('')
  const [restBusy, setRestBusy] = useState('')
  const [restEdit, setRestEdit] = useState(null)
  const [restForm, setRestForm] = useState({ student_discount_percent: '10', delivery_fee: '29' })
  const [restFormError, setRestFormError] = useState('')
  const [restSaving, setRestSaving] = useState(false)

  // Plan modal
  const [planModalOpen, setPlanModalOpen] = useState(false)
  const [editingPlan, setEditingPlan] = useState(null)
  const [planForm, setPlanForm] = useState(EMPTY_PLAN)
  const [planFormError, setPlanFormError] = useState('')
  const [planSaving, setPlanSaving] = useState(false)
  const [archivePlanTarget, setArchivePlanTarget] = useState(null)
  const [archivingPlan, setArchivingPlan] = useState(false)

  // Campaign modal
  const [campModalOpen, setCampModalOpen] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState(null)
  const [campForm, setCampForm] = useState(EMPTY_CAMPAIGN)
  const [campFormError, setCampFormError] = useState('')
  const [campSaving, setCampSaving] = useState(false)
  const [campToggleBusy, setCampToggleBusy] = useState(null)
  const [deleteCampTarget, setDeleteCampTarget] = useState(null)
  const [deletingCamp, setDeletingCamp] = useState(false)

  // Order detail
  const [detailOrder, setDetailOrder] = useState(null)

  // Reset
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)

  const loadOverview = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const res = await api.get('/admin/overview')
      setDash(res.data)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load platform analytics.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadOverview()
  }, [loadOverview])

  // Load the active tab's list.
  useEffect(() => {
    if (tab === 'overview') return undefined
    let active = true
    ;(async () => {
      setListLoading(true)
      setListError('')
      try {
        let res
        if (tab === 'orders') {
          res = await api.get('/admin/orders', { params: { status: orderStatus, search: orderSearch } })
          if (active) setList(res.data.orders || [])
        } else if (tab === 'transactions') {
          res = await api.get('/admin/transactions', { params: { type: txType } })
          if (active) setList(res.data.transactions || [])
        } else if (tab === 'students') {
          res = await api.get('/admin/students', { params: studentSearch ? { search: studentSearch } : {} })
          if (active) setList(res.data.students || [])
        } else if (tab === 'restaurants') {
          res = await api.get('/admin/restaurants', { params: restSearch ? { search: restSearch } : {} })
          if (active) {
            setList(res.data.restaurants || [])
            setRestaurantsForSelect(res.data.restaurants || [])
          }
        } else if (tab === 'plans') {
          res = await api.get('/admin/plans')
          if (active) setList(res.data.plans || [])
        } else if (tab === 'campaigns') {
          res = await api.get('/admin/campaigns')
          if (active) setList(res.data.campaigns || [])
          if (restaurantsForSelect.length === 0) {
            const rr = await api.get('/admin/restaurants')
            if (active) setRestaurantsForSelect(rr.data.restaurants || [])
          }
        }
      } catch (err) {
        if (active) setListError(getErrorMessage(err, 'Could not load this list.'))
      } finally {
        if (active) setListLoading(false)
      }
    })()
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, orderStatus, orderSearch, txType, studentSearch, restSearch, reloadKey])

  const reloadList = () => setReloadKey((k) => k + 1)

  const refreshAll = async () => {
    await loadOverview({ silent: true })
    reloadList()
    toast('Admin data refreshed.', 'info', { duration: 1800 })
  }

  /* ----------------------------- demo reset */
  const doReset = async () => {
    setResetting(true)
    try {
      const res = await api.post('/admin/demo/reset')
      toast(res.data.message, 'success', { duration: 5000 })
      setResetOpen(false)
      setOrderStatus('all')
      setOrderSearch('')
      setOrderSearchInput('')
      setTxType('all')
      setStudentSearch('')
      setStudentSearchInput('')
      setRestSearch('')
      setRestSearchInput('')
      setRestaurantsForSelect([])
      await refresh()
      await loadOverview()
      reloadList()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not reset the demo data.'), 'error')
      setResetOpen(false)
    } finally {
      setResetting(false)
    }
  }

  /* ----------------------------- students */
  const toggleStudent = async (student, payload) => {
    const key = `${student.id}:${Object.keys(payload)[0]}`
    setStudentBusy(key)
    try {
      const res = await api.put(`/admin/students/${student.id}`, payload)
      toast(res.data.message, 'success', { duration: 2500 })
      setList((prev) => prev.map((s) => (s.id === student.id ? { ...s, ...payload } : s)))
      loadOverview({ silent: true })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not update this student.'), 'error')
    } finally {
      setStudentBusy('')
    }
  }

  /* ----------------------------- restaurants */
  const toggleRestaurant = async (r, payload) => {
    const key = `${r.id}:${Object.keys(payload)[0]}`
    setRestBusy(key)
    try {
      const res = await api.put(`/admin/restaurants/${r.id}`, payload)
      toast(res.data.message, 'success', { duration: 2500 })
      setList((prev) => prev.map((x) => (x.id === r.id ? { ...x, ...res.data.restaurant } : x)))
      loadOverview({ silent: true })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not update this restaurant.'), 'error')
    } finally {
      setRestBusy('')
    }
  }

  const openRestEdit = (r) => {
    setRestEdit(r)
    setRestForm({ student_discount_percent: String(r.student_discount_percent ?? 10), delivery_fee: String(r.delivery_fee ?? 29) })
    setRestFormError('')
  }

  const saveRestEdit = async (e) => {
    e.preventDefault()
    if (!restEdit) return
    const disc = Number(restForm.student_discount_percent)
    const fee = Number(restForm.delivery_fee)
    if (!Number.isFinite(disc) || disc < 0 || disc > 30) {
      setRestFormError('Student discount must be between 0% and 30%.')
      return
    }
    if (!Number.isFinite(fee) || fee < 0 || fee > 100) {
      setRestFormError('Delivery fee must be between ₹0 and ₹100.')
      return
    }
    setRestSaving(true)
    try {
      const res = await api.put(`/admin/restaurants/${restEdit.id}`, { student_discount_percent: Math.round(disc), delivery_fee: Math.round(fee) })
      toast(res.data.message, 'success', { duration: 3000 })
      setList((prev) => prev.map((x) => (x.id === restEdit.id ? { ...x, ...res.data.restaurant } : x)))
      setRestEdit(null)
      loadOverview({ silent: true })
    } catch (err) {
      setRestFormError(getErrorMessage(err, 'Could not save these terms.'))
    } finally {
      setRestSaving(false)
    }
  }

  /* ----------------------------- plans */
  const openPlanModal = (plan = null) => {
    setEditingPlan(plan)
    setPlanFormError('')
    if (plan) {
      setPlanForm({
        name: plan.name || '',
        tagline: plan.tagline || '',
        price: String(plan.price ?? ''),
        duration_days: String(plan.duration_days ?? 30),
        discount_percent: String(plan.discount_percent ?? 10),
        free_delivery_min: String(plan.free_delivery_min ?? 149),
        reward_multiplier: String(plan.reward_multiplier ?? 1),
        features: (plan.features || []).join('\n'),
        is_popular: Boolean(plan.is_popular),
        is_active: plan.is_active !== false,
        accent: plan.accent || 'orange',
        sort_order: String(plan.sort_order ?? 10),
      })
    } else {
      setPlanForm({ ...EMPTY_PLAN })
    }
    setPlanModalOpen(true)
  }

  const setPlanField = (key, value) => {
    setPlanForm((f) => ({ ...f, [key]: value }))
    setPlanFormError('')
  }

  const savePlan = async (e) => {
    e.preventDefault()
    setPlanFormError('')
    const name = planForm.name.trim()
    if (name.length < 2 || name.length > 40) return setPlanFormError('Plan name must be between 2 and 40 characters.')
    const nums = {
      price: [Number(planForm.price), 1, 5000, 'Price'],
      duration_days: [Number(planForm.duration_days), 1, 365, 'Duration'],
      discount_percent: [Number(planForm.discount_percent), 0, 30, 'Discount'],
      free_delivery_min: [Number(planForm.free_delivery_min), 0, 1000, 'Free delivery threshold'],
      reward_multiplier: [Number(planForm.reward_multiplier), 1, 5, 'Reward multiplier'],
      sort_order: [Number(planForm.sort_order), -10, 100, 'Sort order'],
    }
    const payload = {
      name,
      tagline: planForm.tagline.trim(),
      features: planForm.features,
      is_popular: planForm.is_popular,
      is_active: planForm.is_active,
      accent: planForm.accent,
    }
    for (const [key, [val, lo, hi, label]] of Object.entries(nums)) {
      if (!Number.isFinite(val) || val < lo || val > hi) return setPlanFormError(`${label} must be between ${lo} and ${hi}.`)
      payload[key] = Math.round(val)
    }
    setPlanSaving(true)
    try {
      const res = editingPlan ? await api.put(`/admin/plans/${editingPlan.id}`, payload) : await api.post('/admin/plans', payload)
      toast(res.data.message, 'success', { duration: 3500 })
      setPlanModalOpen(false)
      reloadList()
    } catch (err) {
      setPlanFormError(getErrorMessage(err, 'Could not save this plan.'))
    } finally {
      setPlanSaving(false)
    }
  }

  const archivePlan = async () => {
    if (!archivePlanTarget) return
    setArchivingPlan(true)
    try {
      const res = await api.delete(`/admin/plans/${archivePlanTarget.id}`)
      toast(res.data.message, 'success', { duration: 4500 })
      setArchivePlanTarget(null)
      reloadList()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not archive this plan.'), 'error')
    } finally {
      setArchivingPlan(false)
    }
  }

  /* ----------------------------- campaigns */
  const openCampModal = (campaign = null) => {
    setEditingCampaign(campaign)
    setCampFormError('')
    if (campaign) {
      setCampForm({
        title: campaign.title || '',
        code: campaign.code || '',
        discount_type: campaign.discount_type || 'percent',
        discount_value: String(campaign.discount_value ?? ''),
        min_order: String(campaign.min_order ?? 0),
        max_discount: String(campaign.max_discount ?? 100),
        restaurant_id: campaign.restaurant_id ? String(campaign.restaurant_id) : 'all',
        valid_days: '14',
        subtitle: campaign.subtitle || '',
        description: campaign.description || '',
        campus: campaign.campus || 'All campuses',
        badge: campaign.badge || 'Campus campaign',
        is_active: campaign.is_active !== false,
        is_sponsored: Boolean(campaign.is_sponsored),
        sponsor_name: campaign.sponsor_name || '',
      })
    } else {
      setCampForm({ ...EMPTY_CAMPAIGN })
    }
    setCampModalOpen(true)
  }

  const setCampField = (key, value) => {
    setCampForm((f) => ({ ...f, [key]: value }))
    setCampFormError('')
    if (key === 'discount_type') {
      setCampForm((f) => ({ ...f, discount_type: value, discount_value: value === 'flat' ? '40' : '20', max_discount: value === 'flat' ? '40' : '100' }))
    }
  }

  const saveCampaign = async (e) => {
    e.preventDefault()
    setCampFormError('')
    const title = campForm.title.trim()
    const code = campForm.code.toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (title.length < 4 || title.length > 100) return setCampFormError('Campaign title must be between 4 and 100 characters.')
    if (code.length < 3 || code.length > 20) return setCampFormError('Coupon code must be 3–20 letters or numbers.')
    const value = Number(campForm.discount_value)
    if (!Number.isFinite(value)) return setCampFormError('Discount value must be a number.')
    if (campForm.discount_type === 'percent' && (value < 1 || value > 60)) return setCampFormError('Percentage discount must be between 1% and 60%.')
    if (campForm.discount_type === 'flat' && (value < 5 || value > 500)) return setCampFormError('Flat discount must be between ₹5 and ₹500.')
    const minOrder = Number(campForm.min_order)
    if (!Number.isFinite(minOrder) || minOrder < 0 || minOrder > 5000) return setCampFormError('Minimum order must be between ₹0 and ₹5,000.')
    const maxDiscount = Number(campForm.max_discount)
    if (!Number.isFinite(maxDiscount) || maxDiscount < 0 || maxDiscount > 1000) return setCampFormError('Max discount must be between ₹0 and ₹1,000.')
    const validDays = Number(campForm.valid_days)
    if (!Number.isFinite(validDays) || validDays < 1 || validDays > 180) return setCampFormError('Validity must be between 1 and 180 days.')
    const payload = {
      title,
      code,
      discount_type: campForm.discount_type,
      discount_value: Math.round(value),
      min_order: Math.round(minOrder),
      max_discount: Math.round(maxDiscount),
      restaurant_id: campForm.restaurant_id === 'all' ? 'all' : Number(campForm.restaurant_id),
      valid_days: Math.round(validDays),
      subtitle: campForm.subtitle.trim(),
      description: campForm.description.trim(),
      campus: campForm.campus.trim() || 'All campuses',
      badge: campForm.badge.trim() || 'Campus campaign',
      is_active: campForm.is_active,
      is_sponsored: campForm.is_sponsored,
      sponsor_name: campForm.sponsor_name.trim(),
    }
    setCampSaving(true)
    try {
      const res = editingCampaign ? await api.put(`/admin/campaigns/${editingCampaign.id}`, payload) : await api.post('/admin/campaigns', payload)
      toast(res.data.message, 'success', { duration: 4000 })
      setCampModalOpen(false)
      reloadList()
    } catch (err) {
      setCampFormError(getErrorMessage(err, 'Could not save this campaign.'))
    } finally {
      setCampSaving(false)
    }
  }

  const toggleCampaign = async (campaign, key, value) => {
    setCampToggleBusy(`${campaign.id}:${key}`)
    try {
      const res = await api.put(`/admin/campaigns/${campaign.id}`, { [key]: value })
      setList((prev) => prev.map((c) => (c.id === campaign.id ? res.data.campaign : c)))
      toast(res.data.message, 'success', { duration: 2200 })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not update this campaign.'), 'error')
    } finally {
      setCampToggleBusy(null)
    }
  }

  const deleteCampaign = async () => {
    if (!deleteCampTarget) return
    setDeletingCamp(true)
    try {
      const res = await api.delete(`/admin/campaigns/${deleteCampTarget.id}`)
      toast(res.data.message, 'success')
      setDeleteCampTarget(null)
      reloadList()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not delete this campaign.'), 'error')
    } finally {
      setDeletingCamp(false)
    }
  }

  const planLegend = useMemo(() => {
    const total = (dash?.plan_distribution || []).reduce((a, b) => a + b.count, 0)
    return (dash?.plan_distribution || []).map((p) => ({ ...p, percent: total ? Math.round((p.count / total) * 100) : 0 }))
  }, [dash])

  if (loading && !dash) return <PageLoader label="Crunching platform numbers…" />
  if (error && !dash) return <ErrorState title="We couldn’t load platform analytics" message={error} onRetry={() => loadOverview()} />

  const s = dash.stats
  const moduleLoading = tab !== 'overview' && listLoading && list.length === 0

  return (
    <div className="space-y-6">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-ink-950 via-ink-950 to-[#2a1b10] p-6 text-white shadow-card sm:p-8">
        <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-amber-400/15 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.07]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-brand-300">
              <Landmark size={12} /> Admin command centre
            </span>
            <h1 className="mt-3 text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[36px]">Swiggy CampusPass · pilot analytics</h1>
            <p className="mt-1.5 max-w-xl text-sm font-medium leading-relaxed text-ink-300">
              One view of GMV, commission, CampusPass subscriptions, campus demand and the students and kitchens powering the pilot. Every number is
              computed live from the sandbox database.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button variant="outline" className="border-white/20 bg-white/10 text-white hover:border-white/40 hover:bg-white/20 hover:text-white" onClick={refreshAll} loading={refreshing}>
              <RefreshCw size={15} /> Refresh
            </Button>
            <Button className="bg-white text-ink-950 hover:bg-ink-100" onClick={() => setResetOpen(true)}>
              <RotateCcw size={15} /> Reset demo data
            </Button>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-soft ring-1 ring-inset ring-ink-100 sm:w-fit">
        {TABS.map((t) => {
          const active = tab === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-[12.5px] font-extrabold transition',
                active ? 'bg-ink-950 text-white shadow-sm' : 'text-ink-500 hover:bg-ink-50 hover:text-ink-900',
              )}
              aria-pressed={active}
            >
              <t.icon size={15} /> {t.label}
            </button>
          )
        })}
      </div>

      {/* ============================== OVERVIEW ============================== */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
            <StatCard icon={TrendingUp} label="Monthly GMV" value={inr(s.monthly_gmv)} hint={`${s.month_orders} orders · AOV ${inr(s.avg_order_value)}`} tone="brand" />
            <StatCard icon={IndianRupee} label="Platform revenue (month)" value={inr(s.monthly_revenue)} hint={`${inr(s.monthly_commission)} commission + ${inr(s.monthly_subscription_revenue)} passes`} tone="green" />
            <StatCard icon={GraduationCap} label="Verified students" value={`${s.verified_students}/${s.total_students}`} hint={s.pending_students ? `${s.pending_students} awaiting verification` : 'All students verified'} tone="purple" onClick={() => setTab('students')} />
            <StatCard icon={CreditCard} label="Active CampusPass" value={s.active_subscriptions} hint={`${s.total_subscriptions} total subscriptions`} tone="amber" onClick={() => setTab('plans')} />
          </div>

          {/* Secondary stat strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { label: 'Total orders', value: s.total_orders.toLocaleString('en-IN'), sub: `${inr(s.total_gmv)} lifetime GMV` },
              { label: 'Commission earned', value: inr(s.total_commission), sub: `${Math.round(s.commission_rate * 100)}% take rate on orders` },
              { label: 'Student savings delivered', value: inr(s.total_savings_distributed), sub: `${inr(s.monthly_savings_distributed)} this month` },
              { label: 'Active kitchens', value: `${s.active_restaurants}/${s.total_restaurants}`, sub: s.pending_restaurants ? `${s.pending_restaurants} pending approval` : 'All approved' },
            ].map((item) => (
              <div key={item.label} className="rounded-3xl border border-ink-100 bg-white/70 px-4 py-3.5 shadow-soft">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">{item.label}</p>
                <p className="mt-1 text-xl font-extrabold tracking-tight text-ink-950">{item.value}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-500">{item.sub}</p>
              </div>
            ))}
          </div>

          {/* GMV chart + plan distribution */}
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.55fr)]">
            <section className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="eyebrow">
                    <CalendarDays size={13} /> Last 6 months
                  </span>
                  <h2 className="mt-2 text-xl font-extrabold tracking-tight text-ink-950">GMV vs platform revenue</h2>
                  <p className="mt-1 text-[13px] font-medium text-ink-500">Order GMV (bars) against 12% commission plus CampusPass subscription revenue (line).</p>
                </div>
                <div className="rounded-2xl bg-ink-50 px-3.5 py-2.5 text-right">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Lifetime revenue</p>
                  <p className="text-lg font-extrabold leading-tight text-ink-950">{inr(s.total_commission + s.total_subscription_revenue)}</p>
                </div>
              </div>
              <div className="mt-5">
                <GmvTrendChart data={dash.monthly} height={280} />
              </div>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-950">
                <CreditCard size={17} className="text-brand-500" /> Active pass mix
              </h2>
              <p className="mt-0.5 text-[12px] font-medium text-ink-500">Share of active subscriptions by plan.</p>
              {planLegend.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-ink-50 px-4 py-8 text-center text-[12.5px] font-semibold text-ink-500">No active subscriptions yet.</p>
              ) : (
                <>
                  <div className="mt-2">
                    <DoughnutChart labels={planLegend.map((p) => p.name)} values={planLegend.map((p) => p.count)} colors={planLegend.map((p) => p.color)} height={190} />
                  </div>
                  <ul className="mt-3 space-y-2">
                    {planLegend.map((p) => (
                      <li key={p.name} className="flex items-center gap-2.5 text-[12.5px]">
                        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                        <span className="min-w-0 flex-1 truncate font-extrabold text-ink-800">{p.name}</span>
                        <span className="shrink-0 font-bold text-ink-500">{p.count} subs</span>
                        <span className="w-10 shrink-0 text-right font-extrabold text-ink-950">{p.percent}%</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </section>
          </div>

          {/* Campus demand + payment split + top kitchens */}
          <div className="grid items-start gap-6 lg:grid-cols-3">
            <section className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-950">
                <MapPin size={17} className="text-brand-500" /> Campus demand
              </h2>
              <p className="mt-0.5 text-[12px] font-medium text-ink-500">Orders and GMV by delivery campus.</p>
              <ul className="mt-4 space-y-3.5">
                {dash.campus_demand.map((c, i) => (
                  <li key={c.campus}>
                    <div className="flex items-center justify-between gap-2 text-[12.5px]">
                      <span className="min-w-0 truncate font-extrabold text-ink-800">
                        <span className="mr-1.5 text-ink-400">{i + 1}.</span>
                        {c.campus}
                      </span>
                      <span className="shrink-0 font-extrabold text-ink-950">{inr(c.gmv)}</span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-ink-100">
                      <div className="h-full rounded-full bg-gradient-to-r from-brand-500 to-amber-400" style={{ width: `${Math.max(8, Math.round((c.orders / Math.max(1, dash.campus_demand[0]?.orders || 1)) * 100))}%` }} />
                    </div>
                    <p className="mt-1 text-[11px] font-semibold text-ink-400">
                      {c.orders} orders · {c.students} students · {c.campus.split(',')[0]}
                    </p>
                  </li>
                ))}
                {dash.campus_demand.length === 0 && <p className="rounded-2xl bg-ink-50 px-4 py-6 text-center text-[12.5px] font-semibold text-ink-500">No campus orders yet.</p>}
              </ul>
            </section>

            <section className="card p-5 sm:p-6">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-950">
                <Wallet size={17} className="text-brand-500" /> Payment mix
              </h2>
              <p className="mt-0.5 text-[12px] font-medium text-ink-500">Sandbox payment methods by order value.</p>
              <div className="mt-2">
                <DoughnutChart labels={dash.payment_split.map((p) => p.method)} values={dash.payment_split.map((p) => p.gmv)} colors={['#FC8019', '#0E9F6E', '#1C1917', '#D99A00']} height={190} money />
              </div>
              <ul className="mt-3 space-y-2">
                {dash.payment_split.map((p, i) => (
                  <li key={p.method} className="flex items-center gap-2.5 text-[12.5px]">
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: ['#FC8019', '#0E9F6E', '#1C1917', '#D99A00'][i % 4] }} />
                    <span className="min-w-0 flex-1 truncate font-extrabold text-ink-800">{p.method}</span>
                    <span className="shrink-0 font-bold text-ink-500">{p.count} orders</span>
                    <span className="shrink-0 font-extrabold text-ink-950">{inr(p.gmv)}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-950">
                  <Store size={17} className="text-brand-500" /> Top kitchens
                </h2>
                <button type="button" onClick={() => setTab('restaurants')} className="text-[11.5px] font-extrabold text-brand-600 hover:underline">
                  Manage →
                </button>
              </div>
              <p className="mt-0.5 text-[12px] font-medium text-ink-500">Ranked by lifetime GMV.</p>
              <ul className="mt-4 space-y-3">
                {dash.top_restaurants.map((r) => (
                  <li key={r.id} className="flex items-center gap-3">
                    <span className="w-4 shrink-0 text-center text-[11px] font-extrabold text-ink-400">{dash.top_restaurants.indexOf(r) + 1}</span>
                    <img src={r.image} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-extrabold text-ink-900">{r.name}</p>
                      <p className="truncate text-[11px] font-semibold text-ink-500">
                        {r.orders} orders · {r.area}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[12.5px] font-extrabold text-ink-950">{inr(r.gmv)}</p>
                      <p className="text-[10.5px] font-bold text-leaf-600">{inr(r.commission)} comm.</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Recent orders + transactions */}
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
            <section>
              <SectionTitle
                title="Recent orders"
                subtitle="The latest orders across every campus kitchen."
                action={
                  <button type="button" onClick={() => setTab('orders')} className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-600 hover:underline">
                    All orders <ArrowRight size={13} />
                  </button>
                }
              />
              <TableWrap minWidth="min-w-[720px]">
                <thead>
                  <tr>
                    <Th>Order</Th>
                    <Th>Student</Th>
                    <Th>Kitchen</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Total</Th>
                    <Th className="text-right">Placed</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {dash.recent_orders.map((o) => (
                    <tr key={o.id} className="cursor-pointer transition hover:bg-ink-50/60" onClick={() => setDetailOrder(o)}>
                      <Td className="font-mono text-[11.5px] font-bold text-ink-600">#{o.order_no}</Td>
                      <Td>
                        <div className="flex items-center gap-2.5">
                          <Avatar initials={o.customer.initials} color={o.customer.avatar_color} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-extrabold text-ink-900">{o.customer.name}</p>
                            <p className="truncate text-[11px] font-semibold text-ink-400">{o.campus || o.customer.college}</p>
                          </div>
                        </div>
                      </Td>
                      <Td className="font-bold text-ink-800">{o.restaurant_name}</Td>
                      <Td>
                        <StatusPill status={o.status} />
                      </Td>
                      <Td className="text-right font-extrabold text-ink-950">{inr(o.total)}</Td>
                      <Td className="text-right text-[11.5px] font-semibold text-ink-500">{timeAgo(o.placed_at)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
            </section>

            <section className="card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-950">
                  <ReceiptText size={17} className="text-brand-500" /> Latest transactions
                </h2>
                <button type="button" onClick={() => setTab('transactions')} className="text-[11.5px] font-extrabold text-brand-600 hover:underline">
                  View all →
                </button>
              </div>
              <ul className="mt-4 divide-y divide-ink-100">
                {dash.recent_transactions.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 py-3 first:pt-0">
                    <span className={cn('grid h-9 w-9 shrink-0 place-items-center rounded-xl', t.type === 'order' ? 'bg-brand-50 text-brand-600' : 'bg-violet-50 text-violet-600')}>
                      {t.type === 'order' ? <UtensilsIcon /> : <CreditCard size={16} />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-extrabold text-ink-900">{t.user_name}</p>
                      <p className="truncate text-[11px] font-semibold text-ink-500">
                        {t.description}
                      </p>
                      <p className="text-[10.5px] font-bold text-ink-400">
                        {t.reference} · {timeAgo(t.date)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[13px] font-extrabold text-ink-950">{inr(t.amount)}</p>
                      <TxStatus status={t.status} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <div className="flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-white p-4 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
            <span>
              Pilot analytics model: GMV is the total value of non-cancelled sandbox orders. Platform revenue assumes a 12% restaurant commission plus
              CampusPass subscription fees. These figures come from the seeded prototype database, not from live Swiggy systems.
            </span>
          </div>
        </div>
      )}

      {/* ============================== ORDERS ============================== */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <SectionTitle
            icon={Package}
            title="All orders"
            subtitle="Every sandbox order across CampusPass, filterable by fulfilment stage and searchable by order number, student or kitchen."
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <SearchBox
                  value={orderSearchInput}
                  onChange={setOrderSearchInput}
                  onSubmit={() => setOrderSearch(orderSearchInput.trim())}
                  placeholder="Order #, student, kitchen"
                  loading={listLoading}
                />
                <Button variant="outline" size="md" onClick={() => { setOrderSearch(orderSearchInput.trim()); reloadList() }} disabled={listLoading}>
                  <RefreshCw size={15} className={cn(listLoading && 'animate-spin')} />
                </Button>
              </div>
            }
          />
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {ORDER_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOrderStatus(f.id)}
                className={cn(
                  'shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition',
                  orderStatus === f.id ? 'bg-ink-950 text-white shadow-sm' : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50',
                )}
              >
                {f.label}
              </button>
            ))}
            {orderSearch && (
              <button
                type="button"
                onClick={() => {
                  setOrderSearch('')
                  setOrderSearchInput('')
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-3 py-2 text-xs font-extrabold text-brand-700 ring-1 ring-inset ring-brand-200"
              >
                “{orderSearch}” <X size={12} />
              </button>
            )}
          </div>

          {listError && (
            <InlineNote tone="warn">
              {listError}{' '}
              <button type="button" onClick={reloadList} className="font-extrabold underline">
                Retry
              </button>
            </InlineNote>
          )}

          {moduleLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-16 rounded-2xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState icon={Package} title="No orders found" description="Try clearing the status filter or searching for a different student, kitchen or order number." />
          ) : (
            <div className={cn(listLoading && 'opacity-60')}>
              <TableWrap minWidth="min-w-[940px]">
                <thead>
                  <tr>
                    <Th>Order</Th>
                    <Th>Student</Th>
                    <Th>Kitchen</Th>
                    <Th>Items</Th>
                    <Th>Status</Th>
                    <Th>Payment</Th>
                    <Th className="text-right">Total</Th>
                    <Th className="text-right">Placed</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {list.map((o) => (
                    <tr key={o.id} className="cursor-pointer transition hover:bg-ink-50/60" onClick={() => setDetailOrder(o)}>
                      <Td className="font-mono text-[11.5px] font-bold text-ink-700">#{o.order_no}</Td>
                      <Td>
                        <p className="font-extrabold text-ink-900">{o.customer?.name || 'Student'}</p>
                        <p className="text-[11px] font-semibold text-ink-400">{o.campus || o.customer?.college || '—'}</p>
                      </Td>
                      <Td className="font-bold text-ink-800">{o.restaurant_name}</Td>
                      <Td className="max-w-[220px]">
                        <p className="truncate text-[11.5px] font-semibold text-ink-500">{o.items_summary}</p>
                      </Td>
                      <Td>
                        <StatusPill status={o.status} />
                      </Td>
                      <Td>
                        <p className="font-bold text-ink-700">{o.payment_method}</p>
                        <p className="text-[10.5px] font-bold capitalize text-ink-400">{o.payment_status}</p>
                      </Td>
                      <Td className="text-right font-extrabold text-ink-950">{inr(o.total)}</Td>
                      <Td className="whitespace-nowrap text-right text-[11.5px] font-semibold text-ink-500">{formatDateTime(o.placed_at)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              <p className="mt-3 text-[11.5px] font-semibold text-ink-400">
                Showing {list.length} order{list.length === 1 ? '' : 's'} · click any row to see items and bill breakdown.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ============================== TRANSACTIONS ============================== */}
      {tab === 'transactions' && (
        <div className="space-y-5">
          <SectionTitle
            icon={Wallet}
            title="Transactions ledger"
            subtitle="Every sandbox payment across food orders and CampusPass subscriptions, newest first."
            action={
              <Button variant="outline" size="md" onClick={reloadList} disabled={listLoading}>
                <RefreshCw size={15} className={cn(listLoading && 'animate-spin')} /> Refresh
              </Button>
            }
          />
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'All transactions' },
              { id: 'order', label: 'Food orders' },
              { id: 'subscription', label: 'CampusPass' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTxType(f.id)}
                className={cn(
                  'rounded-full px-4 py-2 text-xs font-extrabold transition',
                  txType === f.id ? 'bg-ink-950 text-white shadow-sm' : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {listError && (
            <InlineNote tone="warn">
              {listError}{' '}
              <button type="button" onClick={reloadList} className="font-extrabold underline">
                Retry
              </button>
            </InlineNote>
          )}

          {moduleLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-16 rounded-2xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState icon={Wallet} title="No transactions yet" description="Order payments and CampusPass purchases will show up here." />
          ) : (
            <div className={cn(listLoading && 'opacity-60')}>
              <TableWrap minWidth="min-w-[900px]">
                <thead>
                  <tr>
                    <Th>Reference</Th>
                    <Th>Type</Th>
                    <Th>Student</Th>
                    <Th>Description</Th>
                    <Th>Method</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Amount</Th>
                    <Th className="text-right">Date</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {list.map((t) => (
                    <tr key={t.id} className="transition hover:bg-ink-50/60">
                      <Td className="font-mono text-[11.5px] font-bold text-ink-700">{t.reference}</Td>
                      <Td>
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide', t.type === 'order' ? 'bg-brand-50 text-brand-700' : 'bg-violet-50 text-violet-700')}>
                          {t.type === 'order' ? <UtensilsIcon size={11} /> : <CreditCard size={11} />} {t.type}
                        </span>
                      </Td>
                      <Td>
                        <p className="font-extrabold text-ink-900">{t.user_name}</p>
                        <p className="text-[11px] font-semibold text-ink-400">{t.user_email}</p>
                      </Td>
                      <Td className="max-w-[240px]">
                        <p className="truncate font-semibold text-ink-600">{t.description}</p>
                      </Td>
                      <Td className="whitespace-nowrap font-semibold text-ink-600">{t.method}</Td>
                      <Td>
                        <TxStatus status={t.status} />
                      </Td>
                      <Td className="text-right font-extrabold tabular-nums text-ink-950">{inr(t.amount)}</Td>
                      <Td className="whitespace-nowrap text-right text-[11.5px] font-semibold text-ink-500">{formatDateTime(t.date)}</Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              <p className="mt-3 text-[11.5px] font-semibold text-ink-400">
                {list.length} transaction{list.length === 1 ? '' : 's'} · cancelled orders appear as refunded.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ============================== STUDENTS ============================== */}
      {tab === 'students' && (
        <div className="space-y-5">
          <SectionTitle
            icon={GraduationCap}
            title="Students"
            subtitle="Verify student IDs, suspend accounts and see who is ordering. Verification unlocks student pricing instantly."
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <SearchBox
                  value={studentSearchInput}
                  onChange={setStudentSearchInput}
                  onSubmit={() => setStudentSearch(studentSearchInput.trim())}
                  placeholder="Name, email, college, ID"
                  loading={listLoading}
                />
                <Button variant="outline" size="md" onClick={reloadList} disabled={listLoading}>
                  <RefreshCw size={15} className={cn(listLoading && 'animate-spin')} />
                </Button>
              </div>
            }
          />

          {listError && (
            <InlineNote tone="warn">
              {listError}{' '}
              <button type="button" onClick={reloadList} className="font-extrabold underline">
                Retry
              </button>
            </InlineNote>
          )}

          {moduleLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-16 rounded-2xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState icon={Users} title="No students match" description="Try a different name, email, college or student ID." />
          ) : (
            <div className={cn(listLoading && 'opacity-60')}>
              <TableWrap minWidth="min-w-[1040px]">
                <thead>
                  <tr>
                    <Th>Student</Th>
                    <Th>College & campus</Th>
                    <Th>Student ID</Th>
                    <Th>CampusPass</Th>
                    <Th className="text-right">Orders</Th>
                    <Th className="text-right">Spent</Th>
                    <Th className="text-center">Verified</Th>
                    <Th className="text-center">Active</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {list.map((st) => (
                    <tr key={st.id} className={cn('transition hover:bg-ink-50/60', !st.is_active && 'opacity-60')}>
                      <Td>
                        <div className="flex items-center gap-2.5">
                          <Avatar initials={st.initials} color={st.avatar_color} size="md" />
                          <div className="min-w-0">
                            <p className="flex items-center gap-1.5 font-extrabold text-ink-900">
                              {st.name}
                              {st.is_verified && <BadgeCheck size={14} className="shrink-0 text-leaf-600" />}
                            </p>
                            <p className="truncate text-[11px] font-semibold text-ink-400">{st.email}</p>
                            <p className="text-[10.5px] font-bold text-ink-400">
                              {st.reward_points?.toLocaleString('en-IN')} pts · {st.tier} tier
                            </p>
                          </div>
                        </div>
                      </Td>
                      <Td>
                        <p className="font-bold text-ink-800">{st.college || '—'}</p>
                        <p className="text-[11px] font-semibold text-ink-400">{st.campus || st.city || '—'}</p>
                      </Td>
                      <Td>
                        <p className="font-mono text-[11.5px] font-bold text-ink-700">{st.student_id || '—'}</p>
                        <p className="text-[10.5px] font-semibold capitalize text-ink-400">
                          {st.is_verified ? `via ${st.verification_method || 'id'}` : 'not submitted'}
                        </p>
                      </Td>
                      <Td>{st.active_plan ? <span className="rounded-full bg-ink-950 px-2.5 py-1 text-[10.5px] font-extrabold text-white">{st.active_plan}</span> : <span className="text-[11.5px] font-semibold text-ink-400">No pass</span>}</Td>
                      <Td className="text-right font-extrabold text-ink-900">{st.orders_count}</Td>
                      <Td className="text-right font-extrabold tabular-nums text-ink-950">{inr(st.total_spent)}</Td>
                      <Td>
                        <div className="flex justify-center">
                          <Switch checked={Boolean(st.is_verified)} onChange={(v) => toggleStudent(st, { is_verified: v })} busy={studentBusy === `${st.id}:is_verified`} label={`Verify ${st.name}`} />
                        </div>
                      </Td>
                      <Td>
                        <div className="flex justify-center">
                          <Switch checked={Boolean(st.is_active)} onChange={(v) => toggleStudent(st, { is_active: v })} busy={studentBusy === `${st.id}:is_active`} label={`Activate ${st.name}`} />
                        </div>
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </TableWrap>
              <p className="mt-3 text-[11.5px] font-semibold text-ink-400">
                {list.length} student{list.length === 1 ? '' : 's'} shown. Suspending a student blocks new logins; their order history is preserved.
              </p>
            </div>
          )}
        </div>
      )}

      {/* ============================== RESTAURANTS ============================== */}
      {tab === 'restaurants' && (
        <div className="space-y-5">
          <SectionTitle
            icon={Store}
            title="Campus kitchens"
            subtitle="Approve partners, toggle storefront visibility and tune the student discount or delivery fee each kitchen offers."
            action={
              <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
                <SearchBox
                  value={restSearchInput}
                  onChange={setRestSearchInput}
                  onSubmit={() => setRestSearch(restSearchInput.trim())}
                  placeholder="Name, cuisine, area"
                  loading={listLoading}
                />
                <Button variant="outline" size="md" onClick={reloadList} disabled={listLoading}>
                  <RefreshCw size={15} className={cn(listLoading && 'animate-spin')} />
                </Button>
              </div>
            }
          />

          {listError && (
            <InlineNote tone="warn">
              {listError}{' '}
              <button type="button" onClick={reloadList} className="font-extrabold underline">
                Retry
              </button>
            </InlineNote>
          )}

          {moduleLoading ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-64 rounded-3xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState icon={Store} title="No restaurants match" description="Try searching for another kitchen name, cuisine or area." />
          ) : (
            <div className={cn('grid gap-4 lg:grid-cols-2', listLoading && 'opacity-60')}>
              {list.map((r) => (
                <article key={r.id} className="card overflow-hidden p-0">
                  <div className="flex items-start gap-3.5 p-4 sm:p-5">
                    <img src={r.image} alt={r.name} className="h-[68px] w-[68px] shrink-0 rounded-2xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="truncate text-[16px] font-extrabold tracking-tight text-ink-950">{r.name}</h3>
                        {r.is_promo && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-brand-700">Promoted</span>}
                      </div>
                      <p className="mt-0.5 truncate text-[12px] font-semibold text-ink-500">
                        {r.cuisine} · {r.area} · {r.campus}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-bold text-ink-500">
                        <span className="inline-flex items-center gap-1 text-ink-900">
                          <Star size={12} className="fill-amber-400 text-amber-400" /> {Number(r.rating).toFixed(1)}
                        </span>
                        <span>Owner: {r.owner_name}</span>
                        <span>{r.menu_count} dishes</span>
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 divide-x divide-ink-100 border-y border-ink-100 bg-ink-50/40 text-center">
                    <div className="px-2 py-2.5">
                      <p className="text-[15px] font-extrabold leading-none text-ink-950">{r.orders_count}</p>
                      <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Orders</p>
                    </div>
                    <div className="px-2 py-2.5">
                      <p className="text-[15px] font-extrabold leading-none text-ink-950">{inr(r.gmv)}</p>
                      <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-400">GMV</p>
                    </div>
                    <div className="px-2 py-2.5">
                      <p className="text-[15px] font-extrabold leading-none text-leaf-700">{inr(r.commission)}</p>
                      <p className="mt-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Commission (12%)</p>
                    </div>
                  </div>

                  <div className="space-y-3 p-4 sm:p-5">
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      <LabeledSwitch label="Approved" checked={Boolean(r.is_approved)} onChange={(v) => toggleRestaurant(r, { is_approved: v })} busy={restBusy === `${r.id}:is_approved`} />
                      <LabeledSwitch label="Live" checked={Boolean(r.is_active)} onChange={(v) => toggleRestaurant(r, { is_active: v })} busy={restBusy === `${r.id}:is_active`} />
                      <LabeledSwitch label="Promoted" checked={Boolean(r.is_promo)} onChange={(v) => toggleRestaurant(r, { is_promo: v })} busy={restBusy === `${r.id}:is_promo`} tone="brand" />
                      <button
                        type="button"
                        onClick={() => openRestEdit(r)}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-ink-950 px-3 py-2 text-[11.5px] font-extrabold text-white transition hover:bg-ink-800"
                      >
                        <Edit3 size={13} /> Edit terms
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-ink-500">
                      <span className="rounded-full bg-leaf-50 px-2.5 py-1 text-leaf-700">{r.student_discount_percent}% student discount</span>
                      <span className="rounded-full bg-ink-100 px-2.5 py-1 text-ink-600">₹{r.delivery_fee} delivery fee</span>
                      <span className={cn('rounded-full px-2.5 py-1', r.is_active && r.is_approved ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-800')}>
                        {r.is_active && r.is_approved ? 'Visible to students' : r.is_approved ? 'Paused (offline)' : 'Awaiting approval'}
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================== PLANS ============================== */}
      {tab === 'plans' && (
        <div className="space-y-5">
          <SectionTitle
            icon={CreditCard}
            title="CampusPass plans"
            subtitle="Design the subscription tiers students can buy. Changes go live on the student CampusPass page immediately."
            action={
              <div className="flex items-center gap-2">
                <Button variant="outline" size="md" onClick={reloadList} disabled={listLoading}>
                  <RefreshCw size={15} className={cn(listLoading && 'animate-spin')} />
                </Button>
                <Button onClick={() => openPlanModal(null)}>
                  <Plus size={16} /> New plan
                </Button>
              </div>
            }
          />

          {listError && (
            <InlineNote tone="warn">
              {listError}{' '}
              <button type="button" onClick={reloadList} className="font-extrabold underline">
                Retry
              </button>
            </InlineNote>
          )}

          {moduleLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-80 rounded-3xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState
              icon={CreditCard}
              title="No plans yet"
              description="Create a CampusPass plan with a discount, free-delivery threshold and reward multiplier."
              action={
                <Button onClick={() => openPlanModal(null)}>
                  <Plus size={16} /> Create first plan
                </Button>
              }
            />
          ) : (
            <div className={cn('grid gap-4 md:grid-cols-2 xl:grid-cols-4', listLoading && 'opacity-60')}>
              {list.map((p) => {
                const accent = PLAN_ACCENTS[p.accent] || PLAN_ACCENTS.orange
                const perDay = Math.round((p.price / Math.max(1, p.duration_days)) * 10) / 10
                return (
                  <article key={p.id} className={cn('card flex flex-col overflow-hidden', !p.is_active && 'bg-ink-50/50')}>
                    <div className={cn('relative overflow-hidden bg-gradient-to-br p-4 text-white', accent.bar)}>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-white/75">{p.duration_days} days · {p.slug}</p>
                          <h3 className="mt-1 text-xl font-extrabold tracking-tight">{p.name}</h3>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          {p.is_popular && <span className="rounded-full bg-white px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-ink-950">Popular</span>}
                          <span className={cn('rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide', p.is_active ? 'bg-white/20 text-white' : 'bg-ink-950/60 text-white')}>
                            {p.is_active ? 'Active' : 'Archived'}
                          </span>
                        </div>
                      </div>
                      <p className="mt-2 text-[12px] font-semibold text-white/85">{p.tagline || 'CampusPass membership'}</p>
                      <div className="mt-3 flex items-baseline gap-1.5">
                        <span className="text-[30px] font-extrabold leading-none tracking-tight">{inr(p.price)}</span>
                        <span className="text-[11.5px] font-bold text-white/75">≈ {inr(perDay)}/day</span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="grid grid-cols-3 gap-1.5 text-center">
                        <div className="rounded-xl bg-ink-50 py-2">
                          <p className="text-[13px] font-extrabold leading-none text-ink-950">{p.discount_percent}%</p>
                          <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-ink-400">Extra off</p>
                        </div>
                        <div className="rounded-xl bg-ink-50 py-2">
                          <p className="text-[13px] font-extrabold leading-none text-ink-950">{p.reward_multiplier}×</p>
                          <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-ink-400">Points</p>
                        </div>
                        <div className="rounded-xl bg-ink-50 py-2">
                          <p className="text-[13px] font-extrabold leading-none text-ink-950">{p.free_delivery_min ? inr(p.free_delivery_min) : 'Free'}</p>
                          <p className="mt-1 text-[9px] font-extrabold uppercase tracking-wider text-ink-400">Free del. over</p>
                        </div>
                      </div>

                      <ul className="mt-3 space-y-1.5">
                        {(p.features || []).slice(0, 4).map((f) => (
                          <li key={f} className="flex items-start gap-1.5 text-[11.5px] font-semibold leading-snug text-ink-600">
                            <Check size={12} className="mt-0.5 shrink-0 text-leaf-600" strokeWidth={3} /> {f}
                          </li>
                        ))}
                      </ul>

                      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-dashed border-ink-100 pt-3 text-center">
                        <div>
                          <p className="text-sm font-extrabold text-ink-950">{p.active_subscribers}</p>
                          <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">Active subs</p>
                        </div>
                        <div>
                          <p className="text-sm font-extrabold text-ink-950">{inr(p.revenue)}</p>
                          <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">Revenue</p>
                        </div>
                      </div>

                      <div className="mt-auto flex items-center gap-1.5 pt-4">
                        <Button variant="outline" size="sm" className="flex-1" onClick={() => openPlanModal(p)}>
                          <Edit3 size={13} /> Edit
                        </Button>
                        {p.is_active ? (
                          <button
                            type="button"
                            onClick={() => setArchivePlanTarget(p)}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`Archive ${p.name}`}
                            title="Archive plan"
                          >
                            <Trash2 size={15} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await api.put(`/admin/plans/${p.id}`, { is_active: true })
                                toast(res.data.message, 'success', { duration: 2500 })
                                reloadList()
                              } catch (err) {
                                toast(getErrorMessage(err, 'Could not restore this plan.'), 'error')
                              }
                            }}
                            className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-leaf-600 transition hover:bg-leaf-50"
                            aria-label={`Restore ${p.name}`}
                            title="Restore plan"
                          >
                            <RotateCcw size={15} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-white p-4 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
            <span>
              Pricing logic: the plan’s extra discount stacks on top of the verified student discount, and free delivery applies once the item
              subtotal crosses the threshold. Archiving hides a plan from new sign-ups while keeping existing subscribers active until expiry.
            </span>
          </div>
        </div>
      )}

      {/* ============================== CAMPAIGNS ============================== */}
      {tab === 'campaigns' && (
        <div className="space-y-5">
          <SectionTitle
            icon={TicketPercent}
            title="Campaigns & coupon codes"
            subtitle="Campus-wide or kitchen-specific deals students can apply at checkout. Track usage, discount spend and GMV influenced."
            action={
              <div className="flex items-center gap-2">
                <Button variant="outline" size="md" onClick={reloadList} disabled={listLoading}>
                  <RefreshCw size={15} className={cn(listLoading && 'animate-spin')} />
                </Button>
                <Button onClick={() => openCampModal(null)}>
                  <Plus size={16} /> New campaign
                </Button>
              </div>
            }
          />

          {listError && (
            <InlineNote tone="warn">
              {listError}{' '}
              <button type="button" onClick={reloadList} className="font-extrabold underline">
                Retry
              </button>
            </InlineNote>
          )}

          {moduleLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-24 rounded-3xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <EmptyState
              icon={TicketPercent}
              title="No campaigns yet"
              description="Create your first coupon campaign — e.g. CAMPUS50 for 50% off up to ₹100 on orders above ₹199."
              action={
                <Button onClick={() => openCampModal(null)}>
                  <Plus size={16} /> Create campaign
                </Button>
              }
            />
          ) : (
            <div className={cn('space-y-3.5', listLoading && 'opacity-60')}>
              {list.map((c) => {
                const expired = c.valid_until && new Date(c.valid_until).getTime() < Date.now()
                const live = c.is_active && !expired
                return (
                  <article key={c.id} className={cn('card p-4 sm:p-5', !live && 'bg-ink-50/40')}>
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center">
                      <div className="flex min-w-0 flex-1 items-start gap-3.5">
                        <div className="flex h-16 w-[76px] shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-amber-500 text-white shadow-glow">
                          <span className="text-lg font-extrabold leading-none">{c.discount_type === 'percent' ? `${c.discount_value}%` : inr(c.discount_value)}</span>
                          <span className="mt-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white/80">off</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-lg border border-dashed border-brand-300 bg-brand-50/70 px-2 py-0.5 font-mono text-[11.5px] font-extrabold tracking-[0.12em] text-brand-700">{c.code}</span>
                            {c.is_sponsored && <span className="rounded-full bg-violet-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-violet-700">Sponsored{c.sponsor_name ? ` · ${c.sponsor_name}` : ''}</span>}
                            <span className={cn('rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide', expired ? 'bg-ink-200 text-ink-600' : c.is_active ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-800')}>
                              {expired ? 'Expired' : c.is_active ? 'Live' : 'Paused'}
                            </span>
                          </div>
                          <h3 className="mt-1.5 truncate text-[16px] font-extrabold tracking-tight text-ink-950">{c.title}</h3>
                          <p className="mt-0.5 line-clamp-1 text-[12px] font-medium text-ink-500">{c.subtitle || c.description}</p>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-bold text-ink-500">
                            <span className="inline-flex items-center gap-1">
                              <Store size={12} className="text-ink-400" /> {c.restaurant_name || 'All campus kitchens'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={12} className="text-ink-400" /> {c.campus || 'All campuses'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays size={12} className="text-ink-400" /> {c.valid_until ? `Till ${formatShortDate(c.valid_until)}` : 'No expiry'}
                            </span>
                            <span>Min order {inr(c.min_order)}</span>
                            {c.max_discount > 0 && <span>Max {inr(c.max_discount)}</span>}
                          </p>
                        </div>
                      </div>

                      <div className="grid shrink-0 grid-cols-3 gap-2 sm:w-[300px]">
                        <div className="rounded-xl bg-ink-50 px-2 py-2 text-center">
                          <p className="text-[15px] font-extrabold leading-none text-ink-950">{c.usage_count}</p>
                          <p className="mt-1 text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">Uses</p>
                        </div>
                        <div className="rounded-xl bg-ink-50 px-2 py-2 text-center">
                          <p className="text-[15px] font-extrabold leading-none text-ink-950">{inr(c.discount_given)}</p>
                          <p className="mt-1 text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">Discount</p>
                        </div>
                        <div className="rounded-xl bg-ink-50 px-2 py-2 text-center">
                          <p className="text-[15px] font-extrabold leading-none text-ink-950">{inr(c.gmv_influenced)}</p>
                          <p className="mt-1 text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">GMV</p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-dashed border-ink-100 pt-3 lg:justify-end lg:border-0 lg:pt-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-extrabold text-ink-500">Active</span>
                          <div className={cn(campToggleBusy === `${c.id}:is_active` && 'pointer-events-none opacity-50')}>
                            <Switch checked={Boolean(c.is_active)} onChange={(v) => toggleCampaign(c, 'is_active', v)} label={`Toggle ${c.code} active`} />
                          </div>
                        </div>
                        <Button variant="outline" size="sm" onClick={() => openCampModal(c)}>
                          <Edit3 size={13} /> Edit
                        </Button>
                        <button
                          type="button"
                          onClick={() => setDeleteCampTarget(c)}
                          className="grid h-9 w-9 place-items-center rounded-full text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                          aria-label={`Delete ${c.code}`}
                          title="Delete campaign"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-white p-4 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
            <span>
              Campaign codes stack with the student discount, CampusPass discount and reward redemptions at checkout. Deleting a campaign stops the code
              immediately; pausing keeps its history and lets you relaunch it later.
            </span>
          </div>
        </div>
      )}

      {/* ============================== ORDER DETAIL MODAL ============================== */}
      <Modal open={Boolean(detailOrder)} onClose={() => setDetailOrder(null)} size="lg" title={detailOrder ? `Order #${detailOrder.order_no}` : ''} subtitle={detailOrder ? `${detailOrder.restaurant_name} · ${formatDateTime(detailOrder.placed_at)}` : ''}>
        {detailOrder && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={detailOrder.status} />
              {detailOrder.group_order_id && <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide text-violet-700">Group order</span>}
              <span className="rounded-full bg-ink-100 px-2.5 py-1 text-[10.5px] font-extrabold text-ink-600">{detailOrder.payment_method}</span>
              <span className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide', detailOrder.payment_status === 'paid' ? 'bg-leaf-50 text-leaf-700' : 'bg-red-50 text-red-600')}>{detailOrder.payment_status}</span>
            </div>

            <div className="flex items-center gap-3 rounded-2xl bg-ink-50 p-3.5">
              <Avatar initials={detailOrder.customer?.initials || 'S'} color={detailOrder.customer?.avatar_color} size="md" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-extrabold text-ink-900">{detailOrder.customer?.name}</p>
                <p className="truncate text-[11.5px] font-semibold text-ink-500">
                  {detailOrder.customer?.email} · {detailOrder.customer?.college}
                </p>
                <p className="truncate text-[11px] font-semibold text-ink-400">{detailOrder.address || detailOrder.campus}</p>
              </div>
            </div>

            <div>
              <p className="text-[12.5px] font-extrabold text-ink-900">Items</p>
              <ul className="mt-2 divide-y divide-ink-100 rounded-2xl border border-ink-100">
                {(detailOrder.items || []).map((it) => (
                  <li key={it.id} className="flex items-center gap-3 px-3.5 py-2.5">
                    <VegMark isVeg={it.is_veg} size="sm" />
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
            </div>

            <div className="rounded-2xl border border-ink-100 p-4 text-[12.5px]">
              <div className="grid gap-2 sm:grid-cols-2 sm:gap-x-8">
                {[
                  ['Subtotal', inr(detailOrder.subtotal)],
                  ['Student discount', detailOrder.offer_discount ? `−${inr(detailOrder.offer_discount)}` : '—'],
                  ['CampusPass discount', detailOrder.pass_discount ? `−${inr(detailOrder.pass_discount)}` : '—'],
                  ['Coupon', detailOrder.coupon_discount ? `−${inr(detailOrder.coupon_discount)}${detailOrder.coupon_code ? ` (${detailOrder.coupon_code})` : ''}` : '—'],
                  ['Reward points', detailOrder.reward_discount ? `−${inr(detailOrder.reward_discount)}` : '—'],
                  ['Delivery fee', detailOrder.delivery_fee === 0 ? 'FREE' : inr(detailOrder.delivery_fee)],
                  ['GST & charges', inr(detailOrder.tax)],
                  ['Platform fee', inr(detailOrder.platform_fee)],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <span className="font-semibold text-ink-500">{k}</span>
                    <span className="font-extrabold tabular-nums text-ink-900">{v}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-dashed border-ink-200 pt-3">
                <span className="text-sm font-extrabold text-ink-950">Total</span>
                <span className="text-lg font-extrabold text-ink-950">{inr(detailOrder.total)}</span>
              </div>
              {detailOrder.savings > 0 && <p className="mt-2 text-[11.5px] font-extrabold text-leaf-700">Student saved {inr(detailOrder.savings)} · earned {detailOrder.points_earned || 0} pts</p>}
            </div>

            {detailOrder.special_instructions && (
              <p className="rounded-xl bg-amber-50 px-3.5 py-2.5 text-[12px] font-semibold text-amber-900">
                <span className="font-extrabold">Kitchen note:</span> {detailOrder.special_instructions}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* ============================== RESTAURANT TERMS MODAL ============================== */}
      <Modal
        open={Boolean(restEdit)}
        onClose={() => !restSaving && setRestEdit(null)}
        title={restEdit ? `Edit terms · ${restEdit.name}` : ''}
        subtitle="These values drive the student discount and delivery fee students see at checkout."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRestEdit(null)} disabled={restSaving}>
              Cancel
            </Button>
            <Button type="submit" form="rest-terms-form" loading={restSaving}>
              Save terms
            </Button>
          </div>
        }
      >
        <form id="rest-terms-form" onSubmit={saveRestEdit} className="space-y-4" noValidate>
          {restFormError && <InlineNote tone="warn">{restFormError}</InlineNote>}
          <Input
            label="Student discount (%)"
            type="number"
            min="0"
            max="30"
            value={restForm.student_discount_percent}
            onChange={(e) => setRestForm((f) => ({ ...f, student_discount_percent: e.target.value }))}
            hint="Applied to the item subtotal for verified students. Allowed: 0% – 30%. Capped at ₹100 per order."
          />
          <Input
            label="Delivery fee (₹)"
            type="number"
            min="0"
            max="100"
            value={restForm.delivery_fee}
            onChange={(e) => setRestForm((f) => ({ ...f, delivery_fee: e.target.value }))}
            hint="Regular delivery fee before any CampusPass free-delivery benefit. Allowed: ₹0 – ₹100."
          />
        </form>
      </Modal>

      {/* ============================== PLAN MODAL ============================== */}
      <Modal
        open={planModalOpen}
        onClose={() => !planSaving && setPlanModalOpen(false)}
        size="lg"
        title={editingPlan ? `Edit plan · ${editingPlan.name}` : 'Create a CampusPass plan'}
        subtitle="Plans appear on the student CampusPass page. Popular plans are highlighted and only one plan can carry the badge."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPlanModalOpen(false)} disabled={planSaving}>
              Cancel
            </Button>
            <Button type="submit" form="admin-plan-form" loading={planSaving}>
              {editingPlan ? 'Save plan' : 'Create plan'}
            </Button>
          </div>
        }
      >
        <form id="admin-plan-form" onSubmit={savePlan} className="space-y-4" noValidate>
          {planFormError && <InlineNote tone="warn">{planFormError}</InlineNote>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Plan name" value={planForm.name} onChange={(e) => setPlanField('name', e.target.value.slice(0, 40))} placeholder="e.g. Monsoon Pro" maxLength={40} />
            <Select label="Accent colour" value={planForm.accent} onChange={(e) => setPlanField('accent', e.target.value)}>
              <option value="orange">Orange (brand)</option>
              <option value="green">Green (value)</option>
              <option value="dark">Dark (premium)</option>
              <option value="gold">Gold (top tier)</option>
            </Select>
          </div>
          <Input label="Tagline" value={planForm.tagline} onChange={(e) => setPlanField('tagline', e.target.value.slice(0, 180))} placeholder="One line students see under the plan name" maxLength={180} />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Price (₹)" type="number" min="1" max="5000" value={planForm.price} onChange={(e) => setPlanField('price', e.target.value)} />
            <Input label="Duration (days)" type="number" min="1" max="365" value={planForm.duration_days} onChange={(e) => setPlanField('duration_days', e.target.value)} />
            <Input label="Extra discount (%)" type="number" min="0" max="30" value={planForm.discount_percent} onChange={(e) => setPlanField('discount_percent', e.target.value)} hint="0 – 30%" />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Free delivery above (₹)" type="number" min="0" max="1000" value={planForm.free_delivery_min} onChange={(e) => setPlanField('free_delivery_min', e.target.value)} hint="Item subtotal threshold" />
            <Input label="Reward multiplier" type="number" min="1" max="5" value={planForm.reward_multiplier} onChange={(e) => setPlanField('reward_multiplier', e.target.value)} hint="1× – 5× points" />
            <Input label="Sort order" type="number" min="-10" max="100" value={planForm.sort_order} onChange={(e) => setPlanField('sort_order', e.target.value)} hint="Lower shows first" />
          </div>

          <Textarea
            label="Features"
            rows={4}
            value={planForm.features}
            onChange={(e) => setPlanField('features', e.target.value)}
            placeholder={'One feature per line, e.g.\n10% extra off every order\nFree delivery above ₹99\n2× reward points on every order'}
            hint="Up to 10 lines, each shown with a tick on the plan card."
          />

          <div className="grid gap-3 rounded-2xl bg-ink-50/70 p-4 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink-800">Popular badge</p>
                <p className="text-xs font-medium text-ink-500">Highlights this plan as “Most popular”</p>
              </div>
              <Switch checked={planForm.is_popular} onChange={(v) => setPlanField('is_popular', v)} label="Popular badge" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink-800">Active for sign-ups</p>
                <p className="text-xs font-medium text-ink-500">Off hides the plan from students</p>
              </div>
              <Switch checked={planForm.is_active} onChange={(v) => setPlanField('is_active', v)} label="Active plan" />
            </div>
          </div>
        </form>
      </Modal>

      {/* Archive plan confirm */}
      <Modal
        open={Boolean(archivePlanTarget)}
        onClose={() => !archivingPlan && setArchivePlanTarget(null)}
        title="Archive this plan?"
        subtitle={archivePlanTarget ? `${archivePlanTarget.name} · ${archivePlanTarget.active_subscribers} active subscriber(s)` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setArchivePlanTarget(null)} disabled={archivingPlan}>
              Keep plan
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={archivePlan} loading={archivingPlan}>
              <Trash2 size={15} /> Archive plan
            </Button>
          </div>
        }
      >
        <p className="text-[13px] font-medium leading-relaxed text-ink-600">
          The plan is hidden from new sign-ups on the student CampusPass page. Students who already subscribed keep their benefits until the pass
          expires. You can restore it anytime from the plans list.
        </p>
      </Modal>

      {/* ============================== CAMPAIGN MODAL ============================== */}
      <Modal
        open={campModalOpen}
        onClose={() => !campSaving && setCampModalOpen(false)}
        size="lg"
        title={editingCampaign ? `Edit campaign · ${editingCampaign.code}` : 'Create a campaign'}
        subtitle="Campaigns become coupon codes students can apply at checkout on top of their student discount and CampusPass savings."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setCampModalOpen(false)} disabled={campSaving}>
              Cancel
            </Button>
            <Button type="submit" form="admin-camp-form" loading={campSaving}>
              {editingCampaign ? 'Save campaign' : 'Launch campaign'}
            </Button>
          </div>
        }
      >
        <form id="admin-camp-form" onSubmit={saveCampaign} className="space-y-4" noValidate>
          {campFormError && <InlineNote tone="warn">{campFormError}</InlineNote>}
          <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
            <Input label="Campaign title" value={campForm.title} onChange={(e) => setCampField('title', e.target.value.slice(0, 100))} placeholder="e.g. Midnight Maggi Fest — 25% off" maxLength={100} />
            <Input
              label="Coupon code"
              value={campForm.code}
              onChange={(e) => setCampField('code', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20))}
              placeholder="e.g. MAGGI25"
              className="font-mono uppercase tracking-[0.12em]"
              hint="3–20 letters/numbers"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Discount type" value={campForm.discount_type} onChange={(e) => setCampField('discount_type', e.target.value)}>
              <option value="percent">Percentage off</option>
              <option value="flat">Flat ₹ off</option>
            </Select>
            <Input
              label={campForm.discount_type === 'percent' ? 'Discount (%)' : 'Flat discount (₹)'}
              type="number"
              min={campForm.discount_type === 'percent' ? 1 : 5}
              max={campForm.discount_type === 'percent' ? 60 : 500}
              value={campForm.discount_value}
              onChange={(e) => setCampField('discount_value', e.target.value)}
              hint={campForm.discount_type === 'percent' ? '1% – 60%' : '₹5 – ₹500'}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Minimum order (₹)" type="number" min="0" max="5000" value={campForm.min_order} onChange={(e) => setCampField('min_order', e.target.value)} />
            <Input label="Max discount (₹)" type="number" min="0" max="1000" value={campForm.max_discount} onChange={(e) => setCampField('max_discount', e.target.value)} hint="Cap for % offers" />
            <Input
              label={editingCampaign ? 'Reset validity (days)' : 'Valid for (days)'}
              type="number"
              min="1"
              max="180"
              value={campForm.valid_days}
              onChange={(e) => setCampField('valid_days', e.target.value)}
              hint={editingCampaign ? 'Counts from today on save' : '1 – 180 days'}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Applies to" value={campForm.restaurant_id} onChange={(e) => setCampField('restaurant_id', e.target.value)}>
              <option value="all">All campus kitchens</option>
              {restaurantsForSelect.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} · {r.area}
                </option>
              ))}
            </Select>
            <Input label="Campus" value={campForm.campus} onChange={(e) => setCampField('campus', e.target.value.slice(0, 120))} placeholder="All campuses or e.g. Anna University" maxLength={120} />
          </div>

          <Input label="Subtitle" value={campForm.subtitle} onChange={(e) => setCampField('subtitle', e.target.value.slice(0, 200))} placeholder="Short line shown on the deal card" maxLength={200} />

          <Textarea label="Description" rows={2} value={campForm.description} onChange={(e) => setCampField('description', e.target.value.slice(0, 600))} placeholder="Terms and details students should know." maxLength={600} />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Badge label" value={campForm.badge} onChange={(e) => setCampField('badge', e.target.value.slice(0, 60))} placeholder="e.g. Student deal" maxLength={60} />
            <Input label="Sponsor name" value={campForm.sponsor_name} onChange={(e) => setCampField('sponsor_name', e.target.value.slice(0, 120))} placeholder="Optional — for sponsored campaigns" maxLength={120} />
          </div>

          <div className="grid gap-3 rounded-2xl bg-ink-50/70 p-4 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink-800">Active now</p>
                <p className="text-xs font-medium text-ink-500">Students can apply the code at checkout</p>
              </div>
              <Switch checked={campForm.is_active} onChange={(v) => setCampField('is_active', v)} label="Campaign active" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink-800">Sponsored</p>
                <p className="text-xs font-medium text-ink-500">Marks this as a brand-funded campaign</p>
              </div>
              <Switch checked={campForm.is_sponsored} onChange={(v) => setCampField('is_sponsored', v)} label="Sponsored campaign" />
            </div>
          </div>
        </form>
      </Modal>

      {/* Delete campaign confirm */}
      <Modal
        open={Boolean(deleteCampTarget)}
        onClose={() => !deletingCamp && setDeleteCampTarget(null)}
        title="Delete this campaign?"
        subtitle={deleteCampTarget ? `${deleteCampTarget.title} · ${deleteCampTarget.code}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteCampTarget(null)} disabled={deletingCamp}>
              Keep campaign
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={deleteCampaign} loading={deletingCamp}>
              <Trash2 size={15} /> Delete campaign
            </Button>
          </div>
        }
      >
        <p className="text-[13px] font-medium leading-relaxed text-ink-600">
          The coupon code stops working immediately and disappears from student Explore, checkout hints and the admin campaign list. Past orders that
          used it keep their discount record. Pause it instead if you may relaunch later.
        </p>
      </Modal>

      {/* ============================== RESET DEMO CONFIRM ============================== */}
      <Modal
        open={resetOpen}
        onClose={() => !resetting && setResetOpen(false)}
        title="Reset all demo data?"
        subtitle="This restores the showcase dataset for the judges."
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setResetOpen(false)} disabled={resetting}>
              Cancel
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={doReset} loading={resetting}>
              <RotateCcw size={15} /> Reset everything
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <InlineNote tone="warn">
            Every account, order, subscription, reward, group order, menu change and campaign you created during the demo will be replaced with the
            original seeded showcase data.
          </InlineNote>
          <ul className="space-y-1.5 text-[12.5px] font-semibold text-ink-600">
            {[
              '10 seeded students, 8 partner kitchens and 56 menu items restored',
              'Aarav’s dashboard, orders, rewards and the open group ROLLZ5 reset',
              'Demo passwords return to demo1234 for all demo accounts',
              'You stay signed in as the demo admin',
            ].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <Check size={14} className="mt-0.5 shrink-0 text-leaf-600" strokeWidth={3} /> {t}
              </li>
            ))}
          </ul>
        </div>
      </Modal>
    </div>
  )
}

function UtensilsIcon({ size = 16 }) {
  return <Zap size={size} />
}
