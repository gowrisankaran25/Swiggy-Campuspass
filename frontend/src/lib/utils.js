import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

export function inr(value, withDecimals = false) {
  const n = Number(value || 0)
  return `₹${n.toLocaleString('en-IN', {
    minimumFractionDigits: withDecimals ? 2 : 0,
    maximumFractionDigits: withDecimals ? 2 : 0,
  })}`
}

export function compactNumber(value) {
  const n = Number(value || 0)
  if (n >= 100000) return `${(n / 100000).toFixed(1)}L`
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`
  return `${n}`
}

export function formatDate(iso, opts = {}) {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', ...opts })
}

export function formatShortDate(iso) {
  return formatDate(iso, { year: undefined })
}

export function formatDateTime(iso) {
  if (!iso) return '—'
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${d.toLocaleTimeString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
  })}`
}

export function timeAgo(iso) {
  if (!iso) return ''
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  return formatShortDate(iso)
}

export function addDays(date, days) {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

export function expiresIn(iso) {
  if (!iso) return { text: 'No expiry', expired: true, urgent: false, ms: 0 }
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 0) return { text: 'Expired', expired: true, urgent: true, ms: 0 }
  const totalMins = Math.floor(ms / 60000)
  const h = Math.floor(totalMins / 60)
  const m = totalMins % 60
  let text = h > 0 ? `${h}h ${m}m left` : `${Math.max(1, m)}m left`
  if (h >= 24) {
    const d = Math.floor(h / 24)
    text = `${d}d ${h % 24}h left`
  }
  return { text, expired: false, urgent: totalMins < 20, ms }
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fall through to legacy fallback
  }
  try {
    const el = document.createElement('textarea')
    el.value = text
    el.style.position = 'fixed'
    el.style.opacity = '0'
    document.body.appendChild(el)
    el.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(el)
    return ok
  } catch {
    return false
  }
}

export const ORDER_STATUS = {
  placed: { label: 'Order placed', short: 'Placed', tone: 'bg-blue-50 text-blue-700 ring-blue-100' },
  preparing: { label: 'Being prepared', short: 'Preparing', tone: 'bg-amber-50 text-amber-700 ring-amber-100' },
  out_for_delivery: { label: 'Out for delivery', short: 'On the way', tone: 'bg-violet-50 text-violet-700 ring-violet-100' },
  delivered: { label: 'Delivered', short: 'Delivered', tone: 'bg-leaf-50 text-leaf-700 ring-leaf-100' },
  cancelled: { label: 'Cancelled', short: 'Cancelled', tone: 'bg-red-50 text-red-600 ring-red-100' },
}

export const ACTIVE_STATUSES = ['placed', 'preparing', 'out_for_delivery']

export const ORDER_STEPS = [
  { key: 'placed', label: 'Placed', desc: 'We received your order' },
  { key: 'preparing', label: 'Preparing', desc: 'The kitchen is firing it up' },
  { key: 'out_for_delivery', label: 'On the way', desc: 'Your rider is heading over' },
  { key: 'delivered', label: 'Delivered', desc: 'Enjoy your meal!' },
]

export const DIET_LABELS = {
  any: 'Anything',
  veg: 'Vegetarian',
  vegan: 'Vegan',
  egg: 'Eggitarian',
  non_veg: 'Non-vegetarian',
}

export function dietLabel(value) {
  return DIET_LABELS[value] || 'Anything'
}

export function imageUrl(path, fallback = '/images/mealprep.jpg') {
  return path || fallback
}

// Absolute URL for an in-app path, respecting the deploy base
// ("/" locally / on Railway, "/Swiggy-Campuspass/" on GitHub Pages).
export function appUrl(path = '/') {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
  const suffix = path.startsWith('/') ? path : `/${path}`
  return `${window.location.origin}${base}${suffix}`
}

export function initialsOf(name = '') {
  return (
    name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('') || 'S'
  )
}

export function scrollToId(id) {
  const el = document.getElementById(id)
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
