import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  Bell,
  Bookmark,
  ChevronDown,
  Compass,
  CreditCard,
  Gift,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  TicketPercent,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react'
import Logo, { LogoMark } from './Logo'
import { Avatar, CountBadge } from './UI'
import { CartConflictModal, CartDrawer } from './CartDrawer'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import api from '../services/api'
import { cn, timeAgo, scrollToId } from '../lib/utils'

const STUDENT_NAV = [
  {
    title: 'Order',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
      { label: 'Explore', to: '/explore', icon: Compass },
      { label: 'AI Meal Planner', to: '/ai-meals', icon: Sparkles, badge: 'AI' },
      { label: 'Group Orders', to: '/group-orders', icon: Users },
    ],
  },
  {
    title: 'Save more',
    items: [
      { label: 'CampusPass', to: '/campuspass', icon: CreditCard },
      { label: 'Rewards', to: '/rewards', icon: Gift },
    ],
  },
  {
    title: 'You',
    items: [
      { label: 'My Orders', to: '/orders', icon: ReceiptText },
      { label: 'Profile', to: '/profile', icon: User },
    ],
  },
]

const PARTNER_NAV = [
  {
    title: 'Kitchen',
    items: [
      { label: 'Overview', tab: 'overview', icon: LayoutDashboard },
      { label: 'Orders', tab: 'orders', icon: ReceiptText },
      { label: 'Menu manager', tab: 'menu', icon: Bookmark },
      { label: 'Offers', tab: 'offers', icon: Tag },
    ],
  },
]

const ADMIN_NAV = [
  {
    title: 'Command centre',
    items: [
      { label: 'Overview', tab: 'overview', icon: LayoutDashboard },
      { label: 'Orders', tab: 'orders', icon: Package },
      { label: 'Transactions', tab: 'transactions', icon: Wallet },
    ],
  },
  {
    title: 'Manage',
    items: [
      { label: 'Students', tab: 'students', icon: Users },
      { label: 'Restaurants', tab: 'restaurants', icon: Store },
      { label: 'CampusPass plans', tab: 'plans', icon: CreditCard },
      { label: 'Campaigns', tab: 'campaigns', icon: TicketPercent },
    ],
  },
]

const MOBILE_NAV = [
  { label: 'Home', to: '/dashboard', icon: Home },
  { label: 'Explore', to: '/explore', icon: Compass },
  { label: 'AI Meals', to: '/ai-meals', icon: Sparkles },
  { label: 'Groups', to: '/group-orders', icon: Users },
  { label: 'Orders', to: '/orders', icon: ReceiptText },
]

const ROLE_LABEL = {
  student: 'Student',
  partner: 'Restaurant partner',
  admin: 'Platform admin',
}

function SidebarContent({ user, role, onNavigate }) {
  const [params] = useSearchParams()
  const activeTab = params.get('tab') || 'overview'

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-[72px] items-center px-5">
        <Logo to={role === 'student' ? '/dashboard' : role === 'partner' ? '/partner' : '/admin'} />
      </div>

      <div className="thin-scrollbar flex-1 overflow-y-auto px-3.5 pb-4">
        {role === 'student' && (
          <div className="mb-5 rounded-2xl bg-gradient-to-br from-brand-500 to-brand-600 p-4 text-white shadow-glow">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-white/75">Campus wallet</span>
              <Gift size={15} className="text-white/80" />
            </div>
            <p className="mt-1.5 text-2xl font-extrabold tracking-tight">{(user?.reward_points || 0).toLocaleString('en-IN')} pts</p>
            <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-white/85">
              <span>{user?.tier || 'Bronze'} tier</span>
              <Link to="/rewards" onClick={onNavigate} className="rounded-full bg-white/20 px-2.5 py-1 transition hover:bg-white/30">
                View rewards
              </Link>
            </div>
          </div>
        )}

        {role === 'student' &&
          STUDENT_NAV.map((group) => (
            <div key={group.title} className="mb-5">
              <p className="mb-1.5 px-3 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-ink-400">{group.title}</p>
              <nav className="space-y-0.5">
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={onNavigate}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13.5px] font-bold transition-all duration-200',
                        isActive
                          ? 'bg-brand-50 text-brand-700 shadow-[inset_0_0_0_1px_rgba(252,128,25,0.18)]'
                          : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <item.icon size={18} strokeWidth={isActive ? 2.5 : 2.1} className={isActive ? 'text-brand-600' : 'text-ink-400 group-hover:text-ink-700'} />
                        <span className="flex-1">{item.label}</span>
                        {item.badge && (
                          <span className="rounded-full bg-gradient-to-r from-brand-500 to-amber-400 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wide text-white">
                            {item.badge}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                ))}
              </nav>
            </div>
          ))}

        {role !== 'student' && (
          <div className="mb-5 rounded-2xl bg-ink-900 p-4 text-white">
            <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-brand-300">
              {role === 'partner' ? 'Partner hub' : 'Admin console'}
            </span>
            <p className="mt-1.5 text-sm font-extrabold leading-snug">
              {role === 'partner' ? user?.restaurant?.name || 'Your kitchen' : 'CampusPass operations'}
            </p>
            <p className="mt-1 text-[11px] font-semibold text-ink-400">
              {role === 'partner' ? 'Manage menu, offers & live orders.' : 'Platform health, users & campaigns.'}
            </p>
          </div>
        )}

        {(role === 'partner' ? PARTNER_NAV : role === 'admin' ? ADMIN_NAV : []).map((group) => (
          <div key={group.title} className="mb-5">
            <p className="mb-1.5 px-3 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-ink-400">{group.title}</p>
            <nav className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = activeTab === item.tab
                return (
                  <Link
                    key={item.tab}
                    to={`?tab=${item.tab}`}
                    onClick={onNavigate}
                    className={cn(
                      'group flex items-center gap-3 rounded-2xl px-3 py-2.5 text-[13.5px] font-bold transition-all duration-200',
                      isActive
                        ? 'bg-brand-50 text-brand-700 shadow-[inset_0_0_0_1px_rgba(252,128,25,0.18)]'
                        : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
                    )}
                  >
                    <item.icon size={18} strokeWidth={isActive ? 2.5 : 2.1} className={isActive ? 'text-brand-600' : 'text-ink-400 group-hover:text-ink-700'} />
                    {item.label}
                  </Link>
                )
              })}
            </nav>
          </div>
        ))}

        {role === 'student' && (
          <div className="mt-2 rounded-2xl border border-dashed border-brand-200 bg-brand-50/50 p-4">
            <div className="flex items-center gap-2 text-xs font-extrabold text-brand-800">
              <Users size={15} /> Ordering with friends?
            </div>
            <p className="mt-1 text-[11.5px] font-semibold leading-relaxed text-ink-600">
              Start a group order and split the bill automatically.
            </p>
            <Link to="/group-orders" onClick={onNavigate} className="mt-2.5 inline-flex text-[11.5px] font-extrabold text-brand-700 hover:underline">
              Start a group order →
            </Link>
          </div>
        )}
      </div>

      <div className="border-t border-ink-100 p-3.5">
        <div className="flex items-center gap-1.5 rounded-xl bg-ink-50 px-3 py-2 text-[10.5px] font-bold text-ink-500">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-leaf-500" />
          Demo mode · Sandbox payments
        </div>
      </div>
    </div>
  )
}

function NotificationBell({ onCountChange }) {
  const { unread, setUnread, user } = useAuth()
  const [open, setOpen] = useState(false)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(false)
  const ref = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/notifications')
      setItems(data.notifications || [])
      setUnread(data.unread || 0)
      onCountChange?.(data.unread || 0)
    } catch {
      // keep last list
    } finally {
      setLoading(false)
    }
  }, [setUnread, onCountChange])

  useEffect(() => {
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  // Refresh count when the route/account changes.
  useEffect(() => {
    if (!user) return
    api.get('/notifications').then(({ data }) => setUnread(data.unread || 0)).catch(() => {})
  }, [user?.id, setUnread, user])

  const toggle = async () => {
    const next = !open
    setOpen(next)
    if (next) {
      await load()
    }
  }

  const markAll = async () => {
    try {
      await api.post('/notifications/read-all')
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
      setUnread(0)
      onCountChange?.(0)
    } catch {
      // ignore
    }
  }

  const icons = { users: Users, 'shopping-bag': ShoppingBag, truck: Package, sparkles: Sparkles, gift: Gift }

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={toggle}
        className="relative grid h-10 w-10 place-items-center rounded-full text-ink-600 transition hover:bg-ink-100 hover:text-ink-900"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
      >
        <Bell size={19} />
        {unread > 0 && <CountBadge count={unread} className="absolute -right-0.5 -top-0.5 ring-2 ring-white" />}
      </button>

      {open && (
        <div className="absolute right-0 top-12 z-50 w-[min(92vw,360px)] animate-scale-in overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card-hover">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3.5">
            <div>
              <p className="text-sm font-extrabold text-ink-900">Notifications</p>
              <p className="text-[11px] font-semibold text-ink-500">{unread ? `${unread} unread` : "You're all caught up"}</p>
            </div>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="text-[11.5px] font-extrabold text-brand-600 hover:underline">
                Mark all read
              </button>
            )}
          </div>
          <div className="thin-scrollbar max-h-[360px] overflow-y-auto p-2">
            {loading && !items.length ? (
              <div className="space-y-2 p-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="skeleton h-14 rounded-2xl" />
                ))}
              </div>
            ) : items.length === 0 ? (
              <p className="px-3 py-8 text-center text-sm font-semibold text-ink-500">No notifications yet.</p>
            ) : (
              items.map((n) => {
                const Icon = icons[n.icon] || Bell
                return (
                  <div
                    key={n.id}
                    className={cn(
                      'flex gap-3 rounded-2xl p-3 transition',
                      n.is_read ? 'opacity-70' : 'bg-brand-50/60',
                    )}
                  >
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-sm">
                      <Icon size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-extrabold leading-snug text-ink-900">{n.title}</p>
                      <p className="mt-0.5 text-xs font-medium leading-relaxed text-ink-600">{n.body}</p>
                      <p className="mt-1 text-[10.5px] font-bold uppercase tracking-wide text-ink-400">{timeAgo(n.created_at)}</p>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AppLayout() {
  const { user, logout, subscription } = useAuth()
  const { cartCount, openCart } = useCart()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [search, setSearch] = useState('')
  const profileRef = useRef(null)
  const role = user?.role || 'student'
  const isStudent = role === 'student'

  useEffect(() => {
    setMobileOpen(false)
    setProfileOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    const onClick = (e) => {
      if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false)
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const submitSearch = (e) => {
    e.preventDefault()
    const q = search.trim()
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore')
  }

  const handleLogout = () => {
    logout()
    navigate('/')
  }

  const goSection = (id) => {
    const el = document.getElementById(id)
    if (el) scrollToId(id)
  }

  return (
    <div className="min-h-screen bg-cream">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] border-r border-ink-100 bg-white/90 backdrop-blur-xl lg:block">
        <SidebarContent user={user} role={role} onNavigate={() => setMobileOpen(false)} />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[90] lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 animate-fade-in bg-ink-950/55 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="relative h-full w-[286px] max-w-[85vw] animate-slide-in-left bg-white shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 z-10 grid h-9 w-9 place-items-center rounded-full text-ink-500 hover:bg-ink-100"
              aria-label="Close menu"
            >
              <X size={19} />
            </button>
            <SidebarContent user={user} role={role} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      <div className="lg:pl-[264px]">
        {/* Topbar */}
        <header className="sticky top-0 z-30 border-b border-ink-900/[0.06] bg-cream/85 backdrop-blur-xl">
          <div className="flex h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-700 transition hover:bg-white lg:hidden"
              aria-label="Open menu"
            >
              <Menu size={21} />
            </button>

            <Link to={isStudent ? '/dashboard' : role === 'partner' ? '/partner' : '/admin'} className="lg:hidden">
              <LogoMark size={34} />
            </Link>

            {isStudent ? (
              <form onSubmit={submitSearch} className="relative hidden max-w-md flex-1 md:block">
                <Search size={17} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-400" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search dosa, biryani, pizza, healthy bowls…"
                  className="h-11 w-full rounded-full border border-ink-200/80 bg-white pl-11 pr-4 text-sm font-medium text-ink-900 placeholder:text-ink-400 transition focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
                  aria-label="Search restaurants and dishes"
                />
              </form>
            ) : (
              <div className="hidden min-w-0 flex-1 md:block">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-600">
                  {role === 'partner' ? 'Partner workspace' : 'Admin workspace'}
                </p>
                <p className="truncate text-sm font-extrabold text-ink-900">
                  {role === 'partner' ? 'Live demo restaurant · Sandbox fulfilment' : 'Swiggy CampusPass · Pilot analytics'}
                </p>
              </div>
            )}

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              {isStudent && (
                <>
                  <span className="mr-1 hidden items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-ink-600 ring-1 ring-inset ring-ink-200/70 xl:inline-flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
                    {user?.college || 'Anna University'}
                  </span>

                  {subscription?.status === 'active' && (
                    <Link
                      to="/campuspass"
                      className="hidden items-center gap-1.5 rounded-full bg-ink-900 px-3 py-1.5 text-xs font-extrabold text-white transition hover:bg-ink-800 sm:inline-flex"
                    >
                      <Sparkles size={13} className="text-brand-400" /> {subscription.plan?.name}
                    </Link>
                  )}

                  <Link
                    to="/rewards"
                    className="hidden items-center gap-1.5 rounded-full bg-brand-50 px-3 py-2 text-xs font-extrabold text-brand-700 ring-1 ring-inset ring-brand-100 transition hover:bg-brand-100 sm:inline-flex"
                  >
                    <Gift size={14} /> {(user?.reward_points || 0).toLocaleString('en-IN')} pts
                  </Link>

                  <button
                    type="button"
                    onClick={openCart}
                    className="relative grid h-10 w-10 place-items-center rounded-full text-ink-700 transition hover:bg-white"
                    aria-label={`Open cart, ${cartCount} items`}
                  >
                    <ShoppingBag size={19} />
                    {cartCount > 0 && <CountBadge count={cartCount} className="absolute -right-0.5 -top-0.5 ring-2 ring-cream" />}
                  </button>
                </>
              )}

              <NotificationBell />

              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full p-1 pr-1.5 transition hover:bg-white"
                  aria-label="Account menu"
                >
                  <Avatar initials={user?.initials || 'U'} color={user?.avatar_color} size="md" />
                  <ChevronDown size={15} className="hidden text-ink-400 sm:block" />
                </button>

                {profileOpen && (
                  <div className="absolute right-0 top-12 z-50 w-64 animate-scale-in overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card-hover">
                    <div className="border-b border-ink-100 px-4 py-3.5">
                      <p className="truncate text-sm font-extrabold text-ink-900">{user?.name}</p>
                      <p className="truncate text-xs font-semibold text-ink-500">{user?.email}</p>
                      <span className="mt-2 inline-flex rounded-full bg-brand-50 px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-brand-700">
                        {ROLE_LABEL[role]}
                      </span>
                    </div>
                    <div className="p-1.5">
                      {isStudent && (
                        <>
                          <Link to="/profile" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-bold text-ink-700 transition hover:bg-ink-50">
                            <User size={16} className="text-ink-400" /> Profile & preferences
                          </Link>
                          <Link to="/orders" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-bold text-ink-700 transition hover:bg-ink-50">
                            <ReceiptText size={16} className="text-ink-400" /> My orders
                          </Link>
                          <Link to="/campuspass" className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-[13px] font-bold text-ink-700 transition hover:bg-ink-50">
                            <CreditCard size={16} className="text-ink-400" /> CampusPass
                          </Link>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-bold text-red-600 transition hover:bg-red-50"
                      >
                        <LogOut size={16} /> Log out
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {isStudent && !user?.is_verified && (
            <div className="border-t border-amber-100 bg-amber-50 px-4 py-2.5 text-center text-xs font-bold text-amber-900 sm:px-6">
              Verify your student ID to unlock student pricing.{' '}
              <Link to="/verify" className="underline">
                Verify now
              </Link>
            </div>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:px-8 lg:pb-12">
          <Outlet />
        </main>
      </div>

      {/* Student mobile bottom nav */}
      {isStudent && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 backdrop-blur-xl lg:hidden" aria-label="Mobile navigation">
          <div className="mx-auto grid max-w-lg grid-cols-5">
            {MOBILE_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex flex-col items-center gap-1 px-1 py-2.5 text-[10.5px] font-bold transition',
                    isActive ? 'text-brand-600' : 'text-ink-400 hover:text-ink-700',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className={cn('grid h-7 w-11 place-items-center rounded-full transition', isActive && 'bg-brand-50')}>
                      <item.icon size={19} strokeWidth={isActive ? 2.6 : 2} />
                    </span>
                    {item.label}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        </nav>
      )}

      {isStudent && (
        <>
          <CartDrawer />
          <CartConflictModal />
        </>
      )}
    </div>
  )
}
