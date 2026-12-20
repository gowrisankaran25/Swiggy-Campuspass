import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Bike,
  Bookmark,
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  IndianRupee,
  Info,
  Leaf,
  MapPin,
  Package,
  Plus,
  RefreshCw,
  Repeat,
  Search,
  Star,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import StatCard from '../components/StatCard'
import { RevenueBarChart } from '../components/Charts'
import { Avatar, Button, EmptyState, ErrorState, InlineNote, Input, Modal, PageLoader, Select, Skeleton, StatusPill, Textarea, Toggle, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage, getFieldErrors } from '../services/api'
import { ACTIVE_STATUSES, cn, formatDateTime, formatShortDate, inr, timeAgo } from '../lib/utils'

const TABS = [
  { id: 'overview', label: 'Overview', icon: TrendingUp },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'menu', label: 'Menu manager', icon: Bookmark },
  { id: 'offers', label: 'Offers', icon: Tag },
]

const ORDER_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Live' },
  { id: 'placed', label: 'New' },
  { id: 'preparing', label: 'Preparing' },
  { id: 'out_for_delivery', label: 'On the way' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'cancelled', label: 'Cancelled' },
]

const ADVANCE = {
  preparing: { label: 'Accept & start preparing', icon: ChefHat, className: 'bg-brand-500 text-white hover:bg-brand-600' },
  out_for_delivery: { label: 'Hand to rider', icon: Bike, className: 'bg-violet-600 text-white hover:bg-violet-700' },
  delivered: { label: 'Mark delivered', icon: CheckCircle2, className: 'bg-leaf-600 text-white hover:bg-leaf-700' },
}

const ITEM_IMAGES = [
  { src: '/images/dosa.jpg', label: 'Dosa' },
  { src: '/images/idli.jpg', label: 'Idli' },
  { src: '/images/pancake.jpg', label: 'Uttapam / pancake' },
  { src: '/images/pavbhaji.jpg', label: 'Pav bhaji' },
  { src: '/images/thali.jpg', label: 'Thali / meals' },
  { src: '/images/curry.jpg', label: 'Curry' },
  { src: '/images/paneer.jpg', label: 'Paneer' },
  { src: '/images/biryani.jpg', label: 'Biryani' },
  { src: '/images/burger.jpg', label: 'Burger' },
  { src: '/images/pizza.jpg', label: 'Pizza' },
  { src: '/images/momos.jpg', label: 'Momos' },
  { src: '/images/noodles.jpg', label: 'Noodles' },
  { src: '/images/friedrice.jpg', label: 'Fried rice' },
  { src: '/images/roll.jpg', label: 'Roll' },
  { src: '/images/shawarma.jpg', label: 'Shawarma / loaded wrap' },
  { src: '/images/wrap.jpg', label: 'Loaded burger' },
  { src: '/images/sandwich.jpg', label: 'Sandwich' },
  { src: '/images/pasta.jpg', label: 'Pasta' },
  { src: '/images/salad.jpg', label: 'Salad' },
  { src: '/images/bowl.jpg', label: 'Bowl' },
  { src: '/images/healthybowl.jpg', label: 'Healthy bowl' },
  { src: '/images/coffee.jpg', label: 'Coffee' },
  { src: '/images/juice.jpg', label: 'Juice / shake' },
  { src: '/images/dessert.jpg', label: 'Dessert' },
  { src: '/images/brownie.jpg', label: 'Brownie' },
  { src: '/images/mealprep.jpg', label: 'Generic meal' },
]

const MEAL_TYPE_OPTIONS = ['breakfast', 'lunch', 'snacks', 'dinner']

const EMPTY_MENU_FORM = {
  name: '',
  description: '',
  price: '',
  mrp: '',
  category: 'Recommended',
  image: '/images/mealprep.jpg',
  is_veg: true,
  is_vegan: false,
  calories: '350',
  protein: '12',
  spice_level: 1,
  tags: '',
  meal_types: ['lunch', 'dinner'],
  is_bestseller: false,
  is_available: true,
}

const EMPTY_OFFER_FORM = {
  title: '',
  discount_type: 'percent',
  discount_value: '15',
  min_order: '149',
  max_discount: '100',
  valid_days: '14',
  subtitle: '',
  description: '',
  is_active: true,
}

function Field({ label, error, hint, children }) {
  return (
    <div>
      <p className="label">{label}</p>
      {children}
      {error ? <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p> : hint ? <p className="mt-1.5 text-[11.5px] font-medium text-ink-500">{hint}</p> : null}
    </div>
  )
}

function DialogHeader({ icon: Icon, title, subtitle }) {
  return (
    <div className="mb-5 flex items-start gap-3.5">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon size={20} />
      </span>
      <div>
        <h3 className="text-lg font-extrabold tracking-tight text-ink-950">{title}</h3>
        <p className="mt-1 text-[12.5px] font-medium leading-relaxed text-ink-500">{subtitle}</p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ Order card */
function PartnerOrderCard({ order, onAdvance, onReject, busyKey, compact = false }) {
  const next = order.next_statuses || []
  const primary = next.find((s) => s !== 'cancelled')
  const canCancel = next.includes('cancelled')
  const advance = primary ? ADVANCE[primary] : null
  return (
    <article className={cn('rounded-3xl border border-ink-100 bg-white', compact ? 'p-4' : 'p-4 sm:p-5')}>
      <div className="flex flex-wrap items-start gap-3">
        <Avatar initials={order.customer?.initials || 'S'} color={order.customer?.avatar_color} size="md" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[14px] font-extrabold text-ink-950">{order.customer?.name || 'Student'}</p>
            <StatusPill status={order.status} />
            <span className="font-mono text-[11px] font-bold text-ink-400">#{order.order_no}</span>
          </div>
          <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink-500">
            {order.customer?.college || 'Campus'} · {order.placed_at ? timeAgo(order.placed_at) : ''}
            {order.group_order_id ? ' · Group order' : ''}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-lg font-extrabold leading-tight tracking-tight text-ink-950">{inr(order.total)}</p>
          <p className="text-[10.5px] font-bold text-ink-400">{order.item_count} item{order.item_count === 1 ? '' : 's'}</p>
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-1.5">
        {(order.items || []).map((it) => (
          <li key={it.id} className="inline-flex items-center gap-1.5 rounded-lg bg-ink-50 px-2 py-1 text-[11.5px] font-bold text-ink-700">
            <VegMark isVeg={it.is_veg} size="sm" /> {it.name} <span className="text-ink-400">× {it.qty}</span>
          </li>
        ))}
      </ul>

      {order.special_instructions && (
        <p className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] font-semibold text-amber-900">
          <span className="font-extrabold">Kitchen note:</span> {order.special_instructions}
        </p>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-ink-100 pt-3">
        <span className="text-[11px] font-semibold text-ink-400">
          {order.payment_method} · {order.placed_at ? formatDateTime(order.placed_at) : ''}
        </span>
        {(advance || canCancel) && (
          <div className="flex flex-wrap items-center gap-2">
            {canCancel && (
              <Button
                size="sm"
                variant="outline"
                className="border-red-200 text-red-600 hover:bg-red-50"
                onClick={() => onReject(order)}
                disabled={Boolean(busyKey) && busyKey.startsWith(`${order.id}:`)}
              >
                Reject
              </Button>
            )}
            {advance && primary && (
              <Button
                size="sm"
                className={cn(advance.className)}
                loading={busyKey === `${order.id}:${primary}`}
                disabled={Boolean(busyKey) && busyKey !== `${order.id}:${primary}`}
                onClick={() => onAdvance(order, primary)}
              >
                {busyKey !== `${order.id}:${primary}` && <advance.icon size={14} />} {advance.label}
              </Button>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

/* ------------------------------------------------------------------ Page */
export default function PartnerDashboard() {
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

  const [dash, setDash] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  // Orders tab
  const [orderFilter, setOrderFilter] = useState('all')
  const [orders, setOrders] = useState([])
  const [ordersLoading, setOrdersLoading] = useState(false)
  const [ordersError, setOrdersError] = useState('')
  const [busyKey, setBusyKey] = useState('')
  const [rejectTarget, setRejectTarget] = useState(null)

  // Menu tab
  const [menuSearch, setMenuSearch] = useState('')
  const [menuFilter, setMenuFilter] = useState('all')
  const [menuModalOpen, setMenuModalOpen] = useState(false)
  const [editingItem, setEditingItem] = useState(null)
  const [menuForm, setMenuForm] = useState(EMPTY_MENU_FORM)
  const [menuErrors, setMenuErrors] = useState({})
  const [menuFormError, setMenuFormError] = useState('')
  const [menuSaving, setMenuSaving] = useState(false)
  const [menuTogglingId, setMenuTogglingId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Offers tab
  const [offerModalOpen, setOfferModalOpen] = useState(false)
  const [editingOffer, setEditingOffer] = useState(null)
  const [offerForm, setOfferForm] = useState(EMPTY_OFFER_FORM)
  const [offerErrors, setOfferErrors] = useState({})
  const [offerFormError, setOfferFormError] = useState('')
  const [offerSaving, setOfferSaving] = useState(false)
  const [offerTogglingId, setOfferTogglingId] = useState(null)
  const [removeOfferTarget, setRemoveOfferTarget] = useState(null)
  const [removingOffer, setRemovingOffer] = useState(false)

  const loadDash = useCallback(async ({ silent = false } = {}) => {
    if (silent) setRefreshing(true)
    else setLoading(true)
    setError('')
    try {
      const res = await api.get('/partner/dashboard')
      setDash(res.data)
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load your kitchen dashboard.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    loadDash()
  }, [loadDash])

  const loadOrders = useCallback(
    async (status = orderFilter, { silent = false } = {}) => {
      if (!silent) setOrdersLoading(true)
      setOrdersError('')
      try {
        const res = await api.get('/partner/orders', { params: status === 'all' ? {} : { status } })
        setOrders(res.data.orders || [])
      } catch (err) {
        setOrdersError(getErrorMessage(err, 'Could not load orders.'))
      } finally {
        setOrdersLoading(false)
      }
    },
    [orderFilter],
  )

  useEffect(() => {
    if (tab === 'orders') loadOrders(orderFilter)
  }, [tab, orderFilter, loadOrders])

  const refreshAll = async () => {
    await loadDash({ silent: true })
    if (tab === 'orders') await loadOrders(orderFilter, { silent: true })
    toast('Dashboard refreshed.', 'info', { duration: 1800 })
  }

  /* ----------------------------- order actions */
  const changeStatus = async (order, status) => {
    setBusyKey(`${order.id}:${status}`)
    try {
      const res = await api.put(`/partner/orders/${order.id}/status`, { status })
      toast(res.data.message, 'success')
      setRejectTarget(null)
      setOrders((prev) => prev.map((o) => (o.id === order.id ? res.data.order : o)))
      loadDash({ silent: true })
      if (status === 'cancelled' || status === 'delivered') refresh()
    } catch (err) {
      toast(getErrorMessage(err, 'Could not update this order.'), 'error')
      setRejectTarget(null)
    } finally {
      setBusyKey('')
    }
  }

  /* ----------------------------- menu actions */
  const openMenuModal = (item = null) => {
    setEditingItem(item)
    setMenuErrors({})
    setMenuFormError('')
    if (item) {
      setMenuForm({
        name: item.name || '',
        description: item.description || '',
        price: String(item.price ?? ''),
        mrp: item.mrp ? String(item.mrp) : '',
        category: item.category || 'Recommended',
        image: item.image || '/images/mealprep.jpg',
        is_veg: Boolean(item.is_veg),
        is_vegan: Boolean(item.is_vegan),
        calories: String(item.calories ?? 350),
        protein: String(item.protein ?? 12),
        spice_level: Number(item.spice_level ?? 1),
        tags: (item.tags || []).join(', '),
        meal_types: item.meal_types?.length ? item.meal_types : ['lunch', 'dinner'],
        is_bestseller: Boolean(item.is_bestseller),
        is_available: item.is_available !== false,
      })
    } else {
      setMenuForm({ ...EMPTY_MENU_FORM, meal_types: ['lunch', 'dinner'] })
    }
    setMenuModalOpen(true)
  }

  const setMenuField = (key, value) => {
    setMenuForm((f) => ({ ...f, [key]: value }))
    setMenuErrors((e) => ({ ...e, [key]: undefined }))
    setMenuFormError('')
  }

  const toggleMealType = (mt) => {
    setMenuForm((f) => ({
      ...f,
      meal_types: f.meal_types.includes(mt) ? f.meal_types.filter((x) => x !== mt) : [...f.meal_types, mt],
    }))
  }

  const saveMenuItem = async (e) => {
    e.preventDefault()
    setMenuFormError('')
    const errs = {}
    const name = menuForm.name.trim()
    if (name.length < 2 || name.length > 100) errs.name = 'Name must be 2–100 characters.'
    const price = Number(menuForm.price)
    if (menuForm.price === '' || !Number.isFinite(price)) errs.price = 'Enter a price.'
    else if (price < 20 || price > 3000) errs.price = 'Price must be between ₹20 and ₹3,000.'
    let mrp = price
    if (menuForm.mrp !== '') {
      mrp = Number(menuForm.mrp)
      if (!Number.isFinite(mrp) || mrp < 20 || mrp > 4000) errs.mrp = 'MRP must be between ₹20 and ₹4,000.'
      else if (mrp < price) errs.mrp = 'MRP should be at least the selling price.'
    }
    const calories = Number(menuForm.calories)
    if (!Number.isFinite(calories) || calories < 50 || calories > 2000) errs.calories = 'Calories must be between 50 and 2,000.'
    const protein = Number(menuForm.protein)
    if (!Number.isFinite(protein) || protein < 0 || protein > 120) errs.protein = 'Protein must be between 0 and 120 g.'
    if (!menuForm.category.trim()) errs.category = 'Category is required.'
    if (menuForm.meal_types.length === 0) errs.meal_types = 'Pick at least one meal time.'
    if (Object.keys(errs).length) {
      setMenuErrors(errs)
      setMenuFormError('Please fix the highlighted fields.')
      return
    }
    const payload = {
      name,
      description: menuForm.description.trim(),
      price: Math.round(price),
      mrp: Math.round(mrp),
      category: menuForm.category.trim(),
      image: menuForm.image,
      is_veg: menuForm.is_veg,
      is_vegan: menuForm.is_vegan,
      calories: Math.round(calories),
      protein: Math.round(protein),
      spice_level: Number(menuForm.spice_level),
      tags: menuForm.tags,
      meal_types: menuForm.meal_types,
      is_bestseller: menuForm.is_bestseller,
      is_available: menuForm.is_available,
    }
    setMenuSaving(true)
    try {
      const res = editingItem ? await api.put(`/partner/menu/${editingItem.id}`, payload) : await api.post('/partner/menu', payload)
      toast(res.data.message, 'success', { duration: 3500 })
      setMenuModalOpen(false)
      await loadDash({ silent: true })
    } catch (err) {
      setMenuErrors(getFieldErrors(err))
      setMenuFormError(getErrorMessage(err, 'Could not save this dish. Please try again.'))
    } finally {
      setMenuSaving(false)
    }
  }

  const toggleAvailability = async (item) => {
    setMenuTogglingId(item.id)
    try {
      const res = await api.put(`/partner/menu/${item.id}`, { is_available: !item.is_available })
      toast(res.data.message, 'success', { duration: 2200 })
      setDash((d) => (d ? { ...d, menu: d.menu.map((m) => (m.id === item.id ? res.data.item : m)) } : d))
    } catch (err) {
      toast(getErrorMessage(err, 'Could not update availability.'), 'error')
    } finally {
      setMenuTogglingId(null)
    }
  }

  const confirmDeleteItem = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const res = await api.delete(`/partner/menu/${deleteTarget.id}`)
      toast(res.data.message, 'success', { duration: 4000 })
      setDeleteTarget(null)
      await loadDash({ silent: true })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not hide this dish.'), 'error')
    } finally {
      setDeleting(false)
    }
  }

  /* ----------------------------- offer actions */
  const openOfferModal = (offer = null) => {
    setEditingOffer(offer)
    setOfferErrors({})
    setOfferFormError('')
    if (offer) {
      setOfferForm({
        title: offer.title || '',
        discount_type: offer.discount_type || 'percent',
        discount_value: String(offer.discount_value ?? ''),
        min_order: String(offer.min_order ?? 0),
        max_discount: String(offer.max_discount ?? 100),
        valid_days: '14',
        subtitle: offer.subtitle || '',
        description: offer.description || '',
        is_active: offer.is_active !== false,
      })
    } else {
      setOfferForm({ ...EMPTY_OFFER_FORM })
    }
    setOfferModalOpen(true)
  }

  const setOfferField = (key, value) => {
    setOfferForm((f) => ({ ...f, [key]: value }))
    setOfferErrors((e) => ({ ...e, [key]: undefined }))
    setOfferFormError('')
    if (key === 'discount_type') {
      if (value === 'flat') setOfferForm((f) => ({ ...f, discount_type: 'flat', discount_value: '40', max_discount: '40', min_order: f.min_order || '149' }))
      else setOfferForm((f) => ({ ...f, discount_type: 'percent', discount_value: '15', max_discount: '100' }))
    }
  }

  const saveOffer = async (e) => {
    e.preventDefault()
    setOfferFormError('')
    const errs = {}
    const title = offerForm.title.trim()
    if (title.length < 4 || title.length > 90) errs.title = 'Title must be 4–90 characters.'
    const dtype = offerForm.discount_type
    const value = Number(offerForm.discount_value)
    if (!Number.isFinite(value)) errs.discount_value = 'Enter a number.'
    else if (dtype === 'percent' && (value < 5 || value > 40)) errs.discount_value = 'Percentage must be 5–40%.'
    else if (dtype === 'flat' && (value < 10 || value > 300)) errs.discount_value = 'Flat discount must be ₹10–₹300.'
    const minOrder = Number(offerForm.min_order)
    if (!Number.isFinite(minOrder) || minOrder < 0 || minOrder > 5000) errs.min_order = 'Minimum order must be ₹0–₹5,000.'
    const maxDiscount = Number(offerForm.max_discount)
    if (!Number.isFinite(maxDiscount) || maxDiscount < 0 || maxDiscount > 1000) errs.max_discount = 'Max discount must be ₹0–₹1,000.'
    const validDays = Number(offerForm.valid_days)
    if (!Number.isFinite(validDays) || validDays < 1 || validDays > 60) errs.valid_days = 'Validity must be 1–60 days.'
    if (Object.keys(errs).length) {
      setOfferErrors(errs)
      setOfferFormError('Please fix the highlighted fields.')
      return
    }
    setOfferSaving(true)
    try {
      let res
      if (editingOffer) {
        res = await api.put(`/partner/offers/${editingOffer.id}`, {
          title,
          discount_value: Math.round(value),
          min_order: Math.round(minOrder),
          max_discount: Math.round(maxDiscount),
          valid_days: Math.round(validDays),
          subtitle: offerForm.subtitle.trim(),
          description: offerForm.description.trim(),
          is_active: offerForm.is_active,
        })
      } else {
        res = await api.post('/partner/offers', {
          title,
          discount_type: dtype,
          discount_value: Math.round(value),
          min_order: Math.round(minOrder),
          max_discount: Math.round(maxDiscount),
          valid_days: Math.round(validDays),
          subtitle: offerForm.subtitle.trim(),
          description: offerForm.description.trim(),
          is_active: offerForm.is_active,
        })
      }
      toast(res.data.message, 'success', { duration: 4000 })
      setOfferModalOpen(false)
      await loadDash({ silent: true })
    } catch (err) {
      setOfferErrors(getFieldErrors(err))
      setOfferFormError(getErrorMessage(err, 'Could not save this offer. Please try again.'))
    } finally {
      setOfferSaving(false)
    }
  }

  const toggleOffer = async (offer) => {
    setOfferTogglingId(offer.id)
    try {
      const res = await api.put(`/partner/offers/${offer.id}`, { is_active: !offer.is_active })
      toast(res.data.message, 'success', { duration: 2200 })
      setDash((d) => (d ? { ...d, offers: d.offers.map((o) => (o.id === offer.id ? res.data.offer : o)) } : d))
    } catch (err) {
      toast(getErrorMessage(err, 'Could not update this offer.'), 'error')
    } finally {
      setOfferTogglingId(null)
    }
  }

  const confirmRemoveOffer = async () => {
    if (!removeOfferTarget) return
    setRemovingOffer(true)
    try {
      const res = await api.delete(`/partner/offers/${removeOfferTarget.id}`)
      toast(res.data.message || 'Offer removed.', 'success')
      setRemoveOfferTarget(null)
      await loadDash({ silent: true })
    } catch (err) {
      toast(getErrorMessage(err, 'Could not remove this offer.'), 'error')
    } finally {
      setRemovingOffer(false)
    }
  }

  const menuCategories = useMemo(() => Array.from(new Set((dash?.menu || []).map((m) => m.category).filter(Boolean))), [dash])

  const filteredMenu = useMemo(() => {
    const term = menuSearch.trim().toLowerCase()
    return (dash?.menu || []).filter((m) => {
      if (menuFilter === 'available' && !m.is_available) return false
      if (menuFilter === 'hidden' && m.is_available) return false
      if (menuFilter === 'bestsellers' && !m.is_bestseller) return false
      if (term && !`${m.name} ${m.category} ${m.description}`.toLowerCase().includes(term)) return false
      return true
    })
  }, [dash, menuSearch, menuFilter])

  if (loading && !dash) return <PageLoader label="Opening your kitchen dashboard…" />
  if (error && !dash)
    return (
      <ErrorState
        title="We couldn’t load your kitchen"
        message={error}
        onRetry={() => loadDash()}
      />
    )

  const r = dash.restaurant
  const s = dash.stats
  const liveOrders = dash.recent_orders.filter((o) => ACTIVE_STATUSES.includes(o.status))
  const menuPreview = [...dash.menu].sort((a, b) => Number(a.is_available) - Number(b.is_available)).slice(0, 6)
  const totalMenuAvailable = s.available_items
  const newOrders = s.new_orders || 0

  return (
    <div className="space-y-6">
      {/* Hero header */}
      <section className="relative overflow-hidden rounded-[32px] bg-ink-950 text-white shadow-card">
        <img src={r.cover_image || r.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/92 to-ink-950/55" />
        <div className="relative flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex min-w-0 items-start gap-4">
            <img src={r.image} alt={r.name} className="hidden h-20 w-20 shrink-0 rounded-3xl border-2 border-white/15 object-cover shadow-xl sm:block" />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-brand-300">
                <Store size={12} /> Partner workspace · Demo kitchen
              </span>
              <h1 className="mt-2.5 truncate text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[36px]">{r.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold text-ink-300">
                <span className="inline-flex items-center gap-1">
                  <Star size={13} className="fill-amber-400 text-amber-400" /> {s.rating} ({s.rating_count} ratings)
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin size={13} /> {r.area} · {r.campus}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock size={13} /> {r.delivery_time} mins
                </span>
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <span className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wide', r.is_active && r.is_approved ? 'bg-leaf-500/20 text-leaf-300' : 'bg-amber-400/20 text-amber-300')}>
                  {r.is_active && r.is_approved ? '● Live on campus' : '● Pending approval'}
                </span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-extrabold text-white">{r.student_discount_percent}% student discount funded</span>
                <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10.5px] font-extrabold text-white">₹{r.delivery_fee} delivery fee</span>
                {r.is_promo && <span className="rounded-full bg-brand-500/25 px-2.5 py-1 text-[10.5px] font-extrabold text-brand-200">Promoted kitchen</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="border-white/20 bg-white/10 text-white hover:border-white/40 hover:bg-white/20 hover:text-white" onClick={refreshAll} loading={refreshing}>
              <RefreshCw size={15} /> Refresh
            </Button>
            <Button onClick={() => setTab('orders')}>
              <Package size={16} /> {newOrders > 0 ? `${newOrders} new order${newOrders === 1 ? '' : 's'}` : 'Manage orders'}
            </Button>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-white p-1.5 shadow-soft ring-1 ring-inset ring-ink-100 sm:w-fit">
        {TABS.map((t) => {
          const active = tab === t.id
          const badge = t.id === 'orders' ? s.pending_orders : t.id === 'menu' ? s.menu_count : t.id === 'offers' ? s.active_offers : null
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={cn(
                'inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-[12.5px] font-extrabold transition',
                active ? 'bg-ink-950 text-white shadow-sm' : 'text-ink-500 hover:bg-ink-50 hover:text-ink-900',
              )}
              aria-pressed={active}
            >
              <t.icon size={15} /> {t.label}
              {badge !== null && badge !== undefined && (
                <span className={cn('grid h-[18px] min-w-[18px] place-items-center rounded-full px-1 text-[10px] font-extrabold', active ? 'bg-brand-500 text-white' : 'bg-ink-100 text-ink-600')}>
                  {badge}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* ------------------------------ OVERVIEW ------------------------------ */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
            <StatCard icon={IndianRupee} label="Today’s revenue" value={inr(s.today_revenue)} hint={`${s.today_orders} order${s.today_orders === 1 ? '' : 's'} today`} tone="brand" />
            <StatCard icon={TrendingUp} label="This month" value={inr(s.month_revenue)} hint={`${s.month_orders} orders · AOV ${inr(s.avg_order_value)}`} tone="green" />
            <StatCard icon={Package} label="Live orders" value={s.pending_orders} hint={newOrders > 0 ? `${newOrders} awaiting acceptance` : 'All caught up'} tone="purple" onClick={() => setTab('orders')} />
            <StatCard icon={Repeat} label="Repeat customers" value={`${s.repeat_customer_rate}%`} hint={`${s.month_customers} students this month`} tone="amber" />
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,0.65fr)]">
            {/* Revenue chart */}
            <section className="card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span className="eyebrow">
                    <CalendarDays size={13} /> Last 7 days
                  </span>
                  <h2 className="mt-2 text-xl font-extrabold tracking-tight text-ink-950">Revenue trend</h2>
                  <p className="mt-1 text-[13px] font-medium text-ink-500">
                    {dash.revenue_trend.reduce((a, b) => a + b.orders, 0)} orders in the last 7 days · {inr(dash.revenue_trend.reduce((a, b) => a + b.revenue, 0))} in sales
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-ink-50 px-3 py-1.5 text-[11px] font-extrabold text-ink-600">
                  <span className="h-1.5 w-1.5 rounded-full bg-leaf-500" /> Sandbox trading
                </span>
              </div>
              <div className="mt-5">
                <RevenueBarChart data={dash.revenue_trend} height={250} />
              </div>
            </section>

            {/* Top items */}
            <section className="card p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-950">
                  <Flame size={17} className="text-brand-500" /> Top sellers
                </h2>
                <button type="button" onClick={() => setTab('menu')} className="text-[11.5px] font-extrabold text-brand-600 hover:underline">
                  Full menu →
                </button>
              </div>
              {dash.top_items.length === 0 ? (
                <p className="mt-4 rounded-2xl bg-ink-50 px-4 py-6 text-center text-[12.5px] font-semibold text-ink-500">No sales yet — orders will start ranking dishes here.</p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {dash.top_items.map((it, i) => (
                    <li key={it.name} className="flex items-center gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-ink-950 text-[10.5px] font-extrabold text-white">{i + 1}</span>
                      <img src={it.image} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-extrabold text-ink-900">{it.name}</p>
                        <p className="text-[11px] font-semibold text-ink-500">{it.qty} sold · {inr(it.revenue)}</p>
                      </div>
                      <div className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-ink-100">
                        <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.max(12, Math.round((it.qty / Math.max(1, dash.top_items[0].qty)) * 100))}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-dashed border-ink-100 pt-4">
                <div className="rounded-2xl bg-ink-50/70 p-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Offer funded (month)</p>
                  <p className="mt-1 text-lg font-extrabold text-ink-950">{inr(s.month_offer_funded)}</p>
                  <p className="text-[10.5px] font-semibold text-ink-500">Student discounts you funded</p>
                </div>
                <div className="rounded-2xl bg-ink-50/70 p-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-400">Menu live</p>
                  <p className="mt-1 text-lg font-extrabold text-ink-950">
                    {totalMenuAvailable}/{s.menu_count}
                  </p>
                  <p className="text-[10.5px] font-semibold text-ink-500">Dishes available today</p>
                </div>
              </div>
            </section>
          </div>

          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)]">
            {/* Recent orders */}
            <section>
              <div className="mb-3 flex items-end justify-between gap-3">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Recent orders</h2>
                  <p className="mt-0.5 text-[13px] font-medium text-ink-500">Accept new orders and move them through the kitchen in one tap.</p>
                </div>
                <button type="button" onClick={() => setTab('orders')} className="inline-flex shrink-0 items-center gap-1 text-xs font-extrabold text-brand-600 hover:underline">
                  View all <ArrowRight size={13} />
                </button>
              </div>
              {dash.recent_orders.length === 0 ? (
                <EmptyState icon={Package} title="No orders yet" description="New student orders will appear here as soon as they’re placed." />
              ) : (
                <div className="space-y-3.5">
                  {dash.recent_orders.slice(0, 4).map((o) => (
                    <PartnerOrderCard key={o.id} order={o} onAdvance={changeStatus} onReject={setRejectTarget} busyKey={busyKey} compact />
                  ))}
                </div>
              )}
            </section>

            {/* Menu availability quick view */}
            <aside className="space-y-5">
              <section className="card p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-950">
                    <Utensils size={16} className="text-brand-500" /> Menu availability
                  </h2>
                  <button type="button" onClick={() => setTab('menu')} className="text-[11.5px] font-extrabold text-brand-600 hover:underline">
                    Manage →
                  </button>
                </div>
                <ul className="mt-3.5 space-y-2.5">
                  {menuPreview.map((m) => (
                    <li key={m.id} className="flex items-center gap-3">
                      <img src={m.image} alt="" className="h-10 w-10 shrink-0 rounded-xl object-cover" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12.5px] font-extrabold text-ink-900">{m.name}</p>
                        <p className="text-[11px] font-semibold text-ink-500">
                          {inr(m.price)} · {m.category}
                        </p>
                      </div>
                      <div className={cn(menuTogglingId === m.id && 'pointer-events-none opacity-50')}>
                        <Toggle checked={m.is_available} onChange={() => toggleAvailability(m)} label="" />
                      </div>
                    </li>
                  ))}
                </ul>
                {liveOrders.length > 0 && (
                  <p className="mt-4 flex items-center gap-2 rounded-2xl bg-brand-50 px-3.5 py-2.5 text-[11.5px] font-extrabold text-brand-800 ring-1 ring-inset ring-brand-100">
                    <Zap size={14} /> {liveOrders.length} live order{liveOrders.length === 1 ? '' : 's'} in the kitchen right now
                  </p>
                )}
                <div className="mt-4 flex items-start gap-2 rounded-2xl bg-ink-50 px-3.5 py-2.5 text-[11px] font-semibold leading-relaxed text-ink-500">
                  <Info size={14} className="mt-0.5 shrink-0 text-brand-500" /> Toggling availability instantly hides or shows a dish on the student storefront.
                </div>
              </section>

              <section className="rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50 via-white to-brand-50 p-5">
                <p className="flex items-center gap-2 text-[13px] font-extrabold text-violet-900">
                  <Users size={15} /> Why partners love CampusPass
                </p>
                <ul className="mt-3 space-y-2 text-[12px] font-semibold leading-relaxed text-violet-900/80">
                  <li className="flex gap-2">
                    <Check size={13} className="mt-0.5 shrink-0 text-violet-600" strokeWidth={3} /> Predictable batch demand from hostels and study groups.
                  </li>
                  <li className="flex gap-2">
                    <Check size={13} className="mt-0.5 shrink-0 text-violet-600" strokeWidth={3} /> Student discounts and offers are visible up-front before you fund them.
                  </li>
                  <li className="flex gap-2">
                    <Check size={13} className="mt-0.5 shrink-0 text-violet-600" strokeWidth={3} /> Group orders mean one delivery for 3–5 students on one bill.
                  </li>
                </ul>
                <p className="mt-3 border-t border-violet-100 pt-3 text-[10.5px] font-semibold text-violet-900/55">
                  Prototype note: fulfilment status is advanced manually from this dashboard — there is no live rider or Swiggy integration.
                </p>
              </section>
            </aside>
          </div>
        </div>
      )}

      {/* ------------------------------ ORDERS ------------------------------ */}
      {tab === 'orders' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Kitchen orders</h2>
              <p className="mt-1 text-[13px] font-medium text-ink-500">
                New orders arrive as “Order placed”. Accept, prepare, hand to the rider and mark delivered — students get notified at every step.
              </p>
            </div>
            <Button variant="outline" size="md" onClick={() => loadOrders(orderFilter)} disabled={ordersLoading}>
              <RefreshCw size={15} className={cn(ordersLoading && 'animate-spin')} /> Refresh
            </Button>
          </div>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1">
            {ORDER_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOrderFilter(f.id)}
                className={cn(
                  'shrink-0 rounded-full px-4 py-2 text-xs font-extrabold transition',
                  orderFilter === f.id ? 'bg-ink-950 text-white shadow-sm' : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50',
                )}
                aria-pressed={orderFilter === f.id}
              >
                {f.label}
              </button>
            ))}
          </div>

          {ordersError && (
            <InlineNote tone="warn">
              {ordersError}{' '}
              <button type="button" onClick={() => loadOrders(orderFilter)} className="font-extrabold underline">
                Retry
              </button>
            </InlineNote>
          )}

          {ordersLoading && orders.length === 0 ? (
            <div className="space-y-3.5">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-40 rounded-3xl" />
              ))}
            </div>
          ) : orders.length === 0 ? (
            <EmptyState
              icon={Package}
              title={orderFilter === 'all' ? 'No orders yet' : `No ${ORDER_FILTERS.find((f) => f.id === orderFilter)?.label.toLowerCase()} orders`}
              description={
                orderFilter === 'placed'
                  ? 'New orders will show up here the moment a student checks out. Try placing a demo order as a student to see it arrive.'
                  : 'Switch to another filter to see more of your kitchen’s orders.'
              }
              action={
                orderFilter !== 'all' ? (
                  <Button variant="outline" onClick={() => setOrderFilter('all')}>
                    View all orders
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className={cn('grid gap-3.5 xl:grid-cols-2', ordersLoading && 'opacity-60')}>
              {orders.map((o) => (
                <PartnerOrderCard key={o.id} order={o} onAdvance={changeStatus} onReject={setRejectTarget} busyKey={busyKey} />
              ))}
            </div>
          )}

          <div className="flex items-start gap-2.5 rounded-2xl border border-ink-100 bg-white p-4 text-[11.5px] font-semibold leading-relaxed text-ink-500">
            <Info size={15} className="mt-0.5 shrink-0 text-brand-500" />
            <span>
              Prototype fulfilment: statuses are simulated and advanced manually from this dashboard. Rejecting an order marks the sandbox payment as
              refunded and reverses the student’s reward points.
            </span>
          </div>
        </div>
      )}

      {/* ------------------------------ MENU ------------------------------ */}
      {tab === 'menu' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Menu manager</h2>
              <p className="mt-1 text-[13px] font-medium text-ink-500">
                {s.menu_count} dishes · {s.available_items} live right now. Prices, macros and availability update on the student storefront instantly.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 sm:flex-none">
                <Search size={15} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  placeholder="Search dishes…"
                  className="h-10 w-full rounded-full border border-ink-200 bg-white pl-9 pr-4 text-[13px] font-medium text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
                  aria-label="Search menu items"
                />
              </div>
              <Button onClick={() => openMenuModal(null)}>
                <Plus size={16} /> Add dish
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All (${dash.menu.length})` },
              { id: 'available', label: `Available (${dash.menu.filter((m) => m.is_available).length})` },
              { id: 'hidden', label: `Hidden (${dash.menu.filter((m) => !m.is_available).length})` },
              { id: 'bestsellers', label: `Bestsellers (${dash.menu.filter((m) => m.is_bestseller).length})` },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setMenuFilter(f.id)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-xs font-extrabold transition',
                  menuFilter === f.id ? 'bg-ink-950 text-white' : 'bg-white text-ink-600 ring-1 ring-inset ring-ink-200 hover:bg-ink-50',
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredMenu.length === 0 ? (
            <EmptyState
              icon={Utensils}
              title={dash.menu.length === 0 ? 'Your menu is empty' : 'No dishes match those filters'}
              description={dash.menu.length === 0 ? 'Add your first dish so students can start ordering from your kitchen.' : 'Try a different search or switch the filter back to All.'}
              action={
                dash.menu.length === 0 ? (
                  <Button onClick={() => openMenuModal(null)}>
                    <Plus size={16} /> Add your first dish
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setMenuSearch('')
                      setMenuFilter('all')
                    }}
                  >
                    Clear filters
                  </Button>
                )
              }
            />
          ) : (
            <div className="card overflow-hidden">
              <ul className="divide-y divide-ink-100">
                {filteredMenu.map((item) => (
                  <li key={item.id} className={cn('flex flex-col gap-3 px-4 py-4 transition sm:flex-row sm:items-center sm:gap-4 sm:px-5', !item.is_available && 'bg-ink-50/40')}>
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      <div className="relative shrink-0">
                        <img src={item.image} alt={item.name} loading="lazy" className={cn('h-16 w-16 rounded-2xl object-cover sm:h-[68px] sm:w-[68px]', !item.is_available && 'opacity-50 grayscale')} />
                        {!item.is_available && (
                          <span className="absolute inset-x-1 bottom-1 rounded-md bg-ink-950/85 py-0.5 text-center text-[8.5px] font-extrabold uppercase tracking-wide text-white">Hidden</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[14.5px] font-extrabold leading-snug text-ink-950">
                          <VegMark isVeg={item.is_veg} size="sm" className="shrink-0" />
                          <span className="truncate">{item.name}</span>
                          {item.is_bestseller && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-amber-800">Bestseller</span>}
                          {item.is_vegan && <span className="rounded-full bg-leaf-50 px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-leaf-700">Vegan</span>}
                        </p>
                        <p className="mt-1 line-clamp-1 text-[12px] font-medium text-ink-500">{item.description}</p>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-bold text-ink-500">
                          <span className="text-[13px] font-extrabold text-ink-950">{inr(item.price)}</span>
                          {item.mrp > item.price && <span className="text-ink-400 line-through">{inr(item.mrp)}</span>}
                          <span className="rounded-md bg-ink-50 px-1.5 py-0.5 text-[10.5px] text-ink-500">{item.category}</span>
                          <span>{item.protein}g protein</span>
                          <span>{item.calories} kcal</span>
                          {item.spice_level > 0 && <span>{'🌶️'.repeat(item.spice_level)}</span>}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center justify-between gap-2 border-t border-dashed border-ink-100 pt-3 sm:justify-end sm:border-0 sm:pt-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] font-extrabold text-ink-500">{item.is_available ? 'Live' : 'Hidden'}</span>
                        <div className={cn(menuTogglingId === item.id && 'pointer-events-none opacity-50')}>
                          <Toggle checked={item.is_available} onChange={() => toggleAvailability(item)} label="" />
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Button variant="outline" size="sm" onClick={() => openMenuModal(item)}>
                          <Edit3 size={13} /> Edit
                        </Button>
                        {item.is_available ? (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            className="grid h-9 w-9 place-items-center rounded-full text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`Hide ${item.name}`}
                            title="Hide dish"
                          >
                            <Trash2 size={15} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => toggleAvailability(item)}
                            className="grid h-9 w-9 place-items-center rounded-full text-leaf-600 transition hover:bg-leaf-50"
                            aria-label={`Restore ${item.name}`}
                            title="Restore dish"
                          >
                            <Eye size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* ------------------------------ OFFERS ------------------------------ */}
      {tab === 'offers' && (
        <div className="space-y-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-xl font-extrabold tracking-tight text-ink-950 sm:text-2xl">Partner offers</h2>
              <p className="mt-1 max-w-2xl text-[13px] font-medium text-ink-500">
                Launch coupon codes that appear on your storefront and in Explore. {s.active_offers} active offer{s.active_offers === 1 ? '' : 's'} right now ·{' '}
                {inr(s.month_offer_funded)} funded this month.
              </p>
            </div>
            <Button onClick={() => openOfferModal(null)}>
              <Plus size={16} /> Create offer
            </Button>
          </div>

          {dash.offers.length === 0 ? (
            <EmptyState
              icon={Tag}
              title="No offers running"
              description="Create a student offer to stand out on campus. Try “15% off on orders above ₹149” or “₹40 off on ₹249”."
              action={
                <Button onClick={() => openOfferModal(null)}>
                  <Plus size={16} /> Create your first offer
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {dash.offers.map((offer) => {
                const expired = offer.valid_until && new Date(offer.valid_until).getTime() < Date.now()
                return (
                  <article key={offer.id} className={cn('card flex flex-col overflow-hidden transition', !offer.is_active || expired ? 'opacity-80' : 'hover:shadow-card-hover')}>
                    <div className="relative overflow-hidden bg-gradient-to-br from-brand-500 via-brand-500 to-amber-500 p-5 text-white">
                      <div className="pointer-events-none absolute -right-6 -top-8 h-28 w-28 rounded-full bg-white/20 blur-2xl" />
                      <div className="relative flex items-start justify-between gap-3">
                        <div>
                          <span className="rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.14em] backdrop-blur">
                            {offer.badge || 'Partner offer'}
                          </span>
                          <h3 className="mt-2 text-xl font-extrabold leading-tight tracking-tight">{offer.title}</h3>
                          <p className="mt-1 text-[12px] font-semibold text-white/85">{offer.subtitle}</p>
                        </div>
                        <div className="shrink-0 rounded-2xl bg-white/95 px-3 py-2 text-center text-ink-950 shadow-md">
                          <p className="text-[9px] font-extrabold uppercase tracking-wider text-ink-400">Code</p>
                          <p className="font-mono text-[15px] font-extrabold tracking-[0.12em]">{offer.code}</p>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-[12.5px] font-medium leading-relaxed text-ink-600">{offer.description}</p>
                      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                        <div className="rounded-xl bg-ink-50 py-2.5">
                          <p className="text-sm font-extrabold leading-none text-ink-950">{offer.discount_type === 'percent' ? `${offer.discount_value}%` : inr(offer.discount_value)}</p>
                          <p className="mt-1 text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">Discount</p>
                        </div>
                        <div className="rounded-xl bg-ink-50 py-2.5">
                          <p className="text-sm font-extrabold leading-none text-ink-950">{inr(offer.min_order)}</p>
                          <p className="mt-1 text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">Min order</p>
                        </div>
                        <div className="rounded-xl bg-ink-50 py-2.5">
                          <p className="text-sm font-extrabold leading-none text-ink-950">{offer.max_discount ? inr(offer.max_discount) : '—'}</p>
                          <p className="mt-1 text-[9.5px] font-extrabold uppercase tracking-wider text-ink-400">Max off</p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                        <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1', expired ? 'bg-ink-100 text-ink-600' : offer.is_active ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-800')}>
                          <span className="h-1.5 w-1.5 rounded-full bg-current" /> {expired ? 'Expired' : offer.is_active ? 'Live for students' : 'Paused'}
                        </span>
                        <span className="text-ink-400">{offer.valid_until ? `Valid till ${formatShortDate(offer.valid_until)}` : 'No expiry'}</span>
                      </div>

                      <div className="mt-auto flex items-center justify-between gap-2 border-t border-dashed border-ink-100 pt-4">
                        <Toggle
                          checked={Boolean(offer.is_active)}
                          onChange={() => toggleOffer(offer)}
                          disabled={offerTogglingId === offer.id}
                          label={offer.is_active ? 'Active' : 'Paused'}
                        />
                        <div className="flex items-center gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => openOfferModal(offer)}>
                            <Edit3 size={13} /> Edit
                          </Button>
                          <button
                            type="button"
                            onClick={() => setRemoveOfferTarget(offer)}
                            className="grid h-9 w-9 place-items-center rounded-full text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${offer.title}`}
                            title="Delete offer"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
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
              Offers are funded by the kitchen: the coupon discount is deducted from the student’s bill and counted as your monthly offer funding.
              Editing an offer’s validity resets the 14-day clock from today.
            </span>
          </div>
        </div>
      )}

      {/* ------------------------------ MENU MODAL ------------------------------ */}
      <Modal
        open={menuModalOpen}
        onClose={() => !menuSaving && setMenuModalOpen(false)}
        size="lg"
        hideHeader
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-semibold text-ink-400">{editingItem ? `Editing “${editingItem.name}”` : 'New dish · goes live immediately'}</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setMenuModalOpen(false)} disabled={menuSaving}>
                Cancel
              </Button>
              <Button type="submit" form="menu-item-form" loading={menuSaving}>
                {editingItem ? 'Save changes' : 'Add to menu'} {!menuSaving && <Check size={15} />}
              </Button>
            </div>
          </div>
        }
      >
        <DialogHeader
          icon={editingItem ? Edit3 : Plus}
          title={editingItem ? 'Edit dish' : 'Add a new dish'}
          subtitle="Students see these details on your storefront, and CampusAI uses the macros and meal types to rank it in meal plans."
        />
        <form id="menu-item-form" onSubmit={saveMenuItem} className="space-y-4" noValidate>
          {menuFormError && <InlineNote tone="warn">{menuFormError}</InlineNote>}

          <Input
            label="Dish name"
            value={menuForm.name}
            onChange={(e) => setMenuField('name', e.target.value.slice(0, 100))}
            error={menuErrors.name}
            placeholder="e.g. Ghee Podi Masala Dosa"
            maxLength={100}
          />
          <Textarea
            label="Description"
            rows={2}
            value={menuForm.description}
            onChange={(e) => setMenuField('description', e.target.value)}
            placeholder="What makes it special? Preparation, portion, chutneys…"
            maxLength={500}
            error={menuErrors.description}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Selling price (₹)" type="number" min="20" max="3000" value={menuForm.price} onChange={(e) => setMenuField('price', e.target.value)} error={menuErrors.price} placeholder="120" />
            <Input label="MRP (₹)" type="number" min="20" max="4000" value={menuForm.mrp} onChange={(e) => setMenuField('mrp', e.target.value)} error={menuErrors.mrp} placeholder="Same as price" hint="Optional strike-through price" />
            <Field label="Category" error={menuErrors.category}>
              <input
                list="partner-menu-categories"
                value={menuForm.category}
                onChange={(e) => setMenuField('category', e.target.value)}
                className={cn('input', menuErrors.category && 'input-error')}
                placeholder="e.g. Dosa"
                maxLength={50}
              />
              <datalist id="partner-menu-categories">
                {Array.from(new Set(['Recommended', 'Bestsellers', 'Combos', 'Beverages', 'Desserts', ...menuCategories])).map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Dish photo" error={menuErrors.image}>
              <div className="flex items-center gap-3">
                <img src={menuForm.image} alt="" className="h-12 w-12 shrink-0 rounded-xl object-cover ring-1 ring-inset ring-ink-100" />
                <select value={menuForm.image} onChange={(e) => setMenuField('image', e.target.value)} className="input appearance-none py-2.5 pr-8 text-[13px]">
                  {!ITEM_IMAGES.some((img) => img.src === menuForm.image) && <option value={menuForm.image}>Current photo</option>}
                  {ITEM_IMAGES.map((img) => (
                    <option key={img.src} value={img.src}>
                      {img.label}
                    </option>
                  ))}
                </select>
              </div>
            </Field>
            <div>
              <p className="label">Spice level</p>
              <div className="flex gap-1.5">
                {[
                  { v: 0, label: 'Mild' },
                  { v: 1, label: 'Medium' },
                  { v: 2, label: 'Spicy' },
                  { v: 3, label: 'Fiery' },
                ].map((o) => (
                  <button
                    key={o.v}
                    type="button"
                    onClick={() => setMenuField('spice_level', o.v)}
                    className={cn(
                      'flex-1 rounded-xl px-2 py-2 text-[11.5px] font-extrabold transition',
                      Number(menuForm.spice_level) === o.v ? 'bg-ink-950 text-white' : 'bg-ink-50 text-ink-600 hover:bg-ink-100',
                    )}
                  >
                    {o.v > 0 ? '🌶️'.repeat(o.v) : '—'} {o.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Calories (kcal)" type="number" min="50" max="2000" value={menuForm.calories} onChange={(e) => setMenuField('calories', e.target.value)} error={menuErrors.calories} />
            <Input label="Protein (g)" type="number" min="0" max="120" value={menuForm.protein} onChange={(e) => setMenuField('protein', e.target.value)} error={menuErrors.protein} />
          </div>

          <Field label="Tags" hint="Comma separated — used by search and AI matching, e.g. crispy, budget, high-protein, jain-friendly">
            <input value={menuForm.tags} onChange={(e) => setMenuField('tags', e.target.value)} className="input" placeholder="crispy, budget, high-protein" maxLength={250} />
          </Field>

          <Field label="Available for meals" error={menuErrors.meal_types}>
            <div className="flex flex-wrap gap-2">
              {MEAL_TYPE_OPTIONS.map((mt) => {
                const active = menuForm.meal_types.includes(mt)
                return (
                  <button
                    key={mt}
                    type="button"
                    onClick={() => toggleMealType(mt)}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold capitalize transition',
                      active ? 'bg-brand-500 text-white shadow-sm' : 'bg-ink-50 text-ink-600 hover:bg-brand-50 hover:text-brand-700',
                    )}
                    aria-pressed={active}
                  >
                    {active && <Check size={12} strokeWidth={3} />} {mt}
                  </button>
                )
              })}
            </div>
          </Field>

          <div className="grid gap-3 rounded-2xl bg-ink-50/70 p-4 sm:grid-cols-2">
            <Toggle checked={menuForm.is_veg} onChange={(v) => setMenuForm((f) => ({ ...f, is_veg: v, is_vegan: v ? f.is_vegan : false }))} label="Vegetarian" description="Shows the green veg mark" />
            <Toggle
              checked={menuForm.is_vegan}
              onChange={(v) => setMenuForm((f) => ({ ...f, is_vegan: v, is_veg: v ? true : f.is_veg }))}
              disabled={!menuForm.is_veg}
              label="Vegan"
              description="No dairy, eggs or honey"
            />
            <Toggle checked={menuForm.is_bestseller} onChange={(v) => setMenuForm((f) => ({ ...f, is_bestseller: v }))} label="Bestseller" description="Highlighted badge on the menu" />
            <Toggle checked={menuForm.is_available} onChange={(v) => setMenuForm((f) => ({ ...f, is_available: v }))} label="Available now" description="Off hides it from students" />
          </div>
        </form>
      </Modal>

      {/* Hide dish confirm */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hide this dish from students?"
        subtitle={deleteTarget?.name}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              Keep it live
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={confirmDeleteItem} loading={deleting}>
              <EyeOff size={15} /> Hide dish
            </Button>
          </div>
        }
      >
        <p className="text-[13px] font-medium leading-relaxed text-ink-600">
          The dish is hidden from the storefront and from new orders, but past orders keep their snapshot. You can restore it anytime by switching
          “Available now” back on from the Edit form.
        </p>
      </Modal>

      {/* ------------------------------ OFFER MODAL ------------------------------ */}
      <Modal
        open={offerModalOpen}
        onClose={() => !offerSaving && setOfferModalOpen(false)}
        size="lg"
        hideHeader
        footer={
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-[11px] font-semibold text-ink-400">{editingOffer ? `Code ${editingOffer.code} · discount type can’t be changed` : 'A unique coupon code is generated automatically'}</span>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setOfferModalOpen(false)} disabled={offerSaving}>
                Cancel
              </Button>
              <Button type="submit" form="partner-offer-form" loading={offerSaving}>
                {editingOffer ? 'Save changes' : 'Launch offer'} {!offerSaving && <Check size={15} />}
              </Button>
            </div>
          </div>
        }
      >
        <DialogHeader
          icon={editingOffer ? Edit3 : Tag}
          title={editingOffer ? 'Edit offer' : 'Create a partner offer'}
          subtitle="Offers appear as coupon codes on your storefront and on the student Explore page. Minimum order and max discount protect your margins."
        />
        <form id="partner-offer-form" onSubmit={saveOffer} className="space-y-4" noValidate>
          {offerFormError && <InlineNote tone="warn">{offerFormError}</InlineNote>}

          <Input
            label="Offer title"
            value={offerForm.title}
            onChange={(e) => setOfferField('title', e.target.value.slice(0, 90))}
            error={offerErrors.title}
            placeholder="e.g. Tiffin Tuesdays — 20% off"
            maxLength={90}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Discount type" value={offerForm.discount_type} onChange={(e) => setOfferField('discount_type', e.target.value)} disabled={Boolean(editingOffer)} hint={editingOffer ? 'Discount type is fixed after creation.' : undefined}>
              <option value="percent">Percentage off</option>
              <option value="flat">Flat ₹ off</option>
            </Select>
            <Input
              label={offerForm.discount_type === 'percent' ? 'Discount (%)' : 'Flat discount (₹)'}
              type="number"
              min={offerForm.discount_type === 'percent' ? 5 : 10}
              max={offerForm.discount_type === 'percent' ? 40 : 300}
              value={offerForm.discount_value}
              onChange={(e) => setOfferField('discount_value', e.target.value)}
              error={offerErrors.discount_value}
              hint={offerForm.discount_type === 'percent' ? 'Allowed: 5% – 40%' : 'Allowed: ₹10 – ₹300'}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input label="Minimum order (₹)" type="number" min="0" max="5000" value={offerForm.min_order} onChange={(e) => setOfferField('min_order', e.target.value)} error={offerErrors.min_order} />
            <Input label="Max discount (₹)" type="number" min="0" max="1000" value={offerForm.max_discount} onChange={(e) => setOfferField('max_discount', e.target.value)} error={offerErrors.max_discount} hint="Cap for % offers" />
            <Input
              label={editingOffer ? 'Reset validity (days)' : 'Valid for (days)'}
              type="number"
              min="1"
              max="60"
              value={offerForm.valid_days}
              onChange={(e) => setOfferField('valid_days', e.target.value)}
              error={offerErrors.valid_days}
              hint={editingOffer ? 'Counts from today on save' : '1 – 60 days'}
            />
          </div>

          <Input label="Subtitle" value={offerForm.subtitle} onChange={(e) => setOfferField('subtitle', e.target.value.slice(0, 200))} placeholder="Short line shown under the title" maxLength={200} />

          <Textarea label="Description" rows={2} value={offerForm.description} onChange={(e) => setOfferField('description', e.target.value.slice(0, 600))} placeholder="Terms students should know — e.g. valid on all dosas, dine-in not applicable." maxLength={600} />

          <div className="rounded-2xl bg-ink-50/70 p-4">
            <Toggle checked={offerForm.is_active} onChange={(v) => setOfferField('is_active', v)} label="Launch as active" description="Students can apply this coupon right away" />
          </div>
        </form>
      </Modal>

      {/* Remove offer confirm */}
      <Modal
        open={Boolean(removeOfferTarget)}
        onClose={() => !removingOffer && setRemoveOfferTarget(null)}
        title="Delete this offer?"
        subtitle={removeOfferTarget ? `${removeOfferTarget.title} · ${removeOfferTarget.code}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRemoveOfferTarget(null)} disabled={removingOffer}>
              Keep offer
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" onClick={confirmRemoveOffer} loading={removingOffer}>
              <Trash2 size={15} /> Delete offer
            </Button>
          </div>
        }
      >
        <p className="text-[13px] font-medium leading-relaxed text-ink-600">
          The coupon code stops working immediately and is removed from your storefront. Past orders that used it keep their discount record. If you
          only want to pause it, use the Active toggle instead.
        </p>
      </Modal>

      {/* Reject order confirm */}
      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => !busyKey && setRejectTarget(null)}
        title="Reject this order?"
        subtitle={rejectTarget ? `${rejectTarget.customer?.name} · #${rejectTarget.order_no} · ${inr(rejectTarget.total)}` : ''}
        size="sm"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setRejectTarget(null)} disabled={Boolean(busyKey)}>
              Keep order
            </Button>
            <Button className="bg-red-600 hover:bg-red-700" loading={Boolean(busyKey)} onClick={() => changeStatus(rejectTarget, 'cancelled')}>
              Yes, reject order
            </Button>
          </div>
        }
      >
        <p className="text-[13px] font-medium leading-relaxed text-ink-600">
          The student is notified immediately, their sandbox payment is marked refunded and any reward points earned are reversed. This is meant for
          items you can’t fulfil or are out of stock.
        </p>
      </Modal>
    </div>
  )
}
