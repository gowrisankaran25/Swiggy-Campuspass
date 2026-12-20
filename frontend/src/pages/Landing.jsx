import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  BadgePercent,
  Banknote,
  BarChart3,
  BrainCircuit,
  Check,
  ChefHat,
  Clock,
  CreditCard,
  Flame,
  Gift,
  GraduationCap,
  HeartHandshake,
  MapPin,
  Quote,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Tag,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react'
import Navbar from '../components/Navbar'
import Footer from '../components/Footer'
import RestaurantCard, { RestaurantCardSkeleton } from '../components/RestaurantCard'
import { buttonCls, InlineNote } from '../components/UI'
import api from '../services/api'
import { useAuth, homeForRole } from '../context/AuthContext'
import { cn, inr } from '../lib/utils'

const POPULAR_SEARCHES = ['Ghee podi dosa', 'Biryani', 'Protein bowl', 'Late-night pizza', 'Filter coffee']

const PROBLEM_CARDS = [
  {
    icon: Wallet,
    stat: '₹4,500–6,000',
    label: 'typical monthly food budget',
    body: 'Hostel students eat 20+ meals a month outside the mess. Small fees and markups compound fast.',
  },
  {
    icon: ReceiptTextIcon,
    stat: '3–5 hidden add-ons',
    label: 'before the final bill',
    body: 'Delivery fee, surge, platform fee, packaging and GST make the “₹99 meal” cost ₹150+ at checkout.',
  },
  {
    icon: Users,
    stat: '25–40 mins',
    label: 'lost coordinating group orders',
    body: '“Who owes what?” over chat screenshots delays the order and kills half the group’s enthusiasm.',
  },
]

function ReceiptTextIcon(props) {
  return <Banknote {...props} />
}

const STEPS = [
  {
    n: '01',
    icon: BadgeCheck,
    title: 'Verify once, save all year',
    body: 'A college email OTP or student ID makes you a verified student. Every partner unlocks a student-only price.',
  },
  {
    n: '02',
    icon: CreditCard,
    title: 'Pick a CampusPass that pays for itself',
    body: 'From ₹25 a week to a full semester. Small discount, free delivery and up to 3× reward points on every order.',
  },
  {
    n: '03',
    icon: BrainCircuit,
    title: 'Let CampusAI plan the meal',
    body: 'Tell us your budget, diet and goal. Get explainable picks from campus kitchens — plus a 7-day meal plan.',
  },
  {
    n: '04',
    icon: Users,
    title: 'Order solo or split with friends',
    body: 'Group carts, automatic per-head bill splits and one-tap checkout. Rewards land in your wallet instantly.',
  },
]

const FEATURES = [
  {
    icon: Sparkles,
    eyebrow: 'CampusAI',
    title: 'A meal planner that explains itself',
    body: 'Hybrid scoring balances budget fit, protein, calories, diet, cuisine and campus popularity — every pick comes with reasons you can read.',
    points: ['Budget-aware picks', '7-day lunch & dinner plan', 'Macros on every card'],
    to: '/#ai',
    accent: 'from-violet-500 to-indigo-600',
  },
  {
    icon: Users,
    eyebrow: 'Smart Group Orders',
    title: 'Split the bill, not the friendship',
    body: 'Everyone adds their own picks to one shared cart. We split delivery, taxes and discounts fairly — with group-only discounts at 2+ and 3+ members.',
    points: ['Auto fair-share split', '10% group perk at 3+', 'One combined checkout'],
    to: '/#groups',
    accent: 'from-brand-500 to-amber-500',
  },
  {
    icon: Gift,
    eyebrow: 'Rewards that pay back',
    title: 'Points, streaks and campus pride',
    body: 'Earn up to 3× points per order, claim daily and weekly challenges, redeem for real ₹ off, and climb your campus leaderboard.',
    points: ['100 pts ≈ ₹20 off', 'Bronze → Platinum tiers', 'Refer friends for ₹100'],
    to: '/#rewards',
    accent: 'from-leaf-500 to-emerald-700',
  },
]

export default function Landing() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [query, setQuery] = useState('')
  const [restaurants, setRestaurants] = useState([])
  const [deals, setDeals] = useState([])
  const [plans, setPlans] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let mounted = true
    Promise.allSettled([api.get('/restaurants'), api.get('/deals'), api.get('/subscriptions/plans')]).then((res) => {
      if (!mounted) return
      if (res[0].status === 'fulfilled') setRestaurants(res[0].value.data.restaurants || [])
      if (res[1].status === 'fulfilled') setDeals(res[1].value.data.deals || [])
      if (res[2].status === 'fulfilled') setPlans(res[2].value.data.plans || [])
      setLoading(false)
    })
    return () => {
      mounted = false
    }
  }, [])

  const featured = useMemo(() => [...restaurants].sort((a, b) => Number(b.is_promo) - Number(a.is_promo) || b.rating - a.rating).slice(0, 4), [restaurants])
  const activePlans = useMemo(() => plans.filter((p) => p.is_active).sort((a, b) => a.sort_order - b.sort_order), [plans])

  const submitSearch = (e) => {
    e.preventDefault()
    const q = query.trim()
    navigate(q ? `/explore?q=${encodeURIComponent(q)}` : '/explore')
  }

  return (
    <div className="min-h-screen bg-cream">
      <Navbar transparent />

      {/* ================================================================ HERO */}
      <section className="bg-hero-glow relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-10 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:px-8 lg:pb-24 lg:pt-16">
          <div className="animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-brand-200/80 bg-white/80 py-1.5 pl-1.5 pr-4 text-xs font-extrabold text-brand-800 shadow-soft backdrop-blur">
              <span className="rounded-full bg-brand-500 px-2.5 py-1 text-[10px] uppercase tracking-wider text-white">Prototype</span>
              Built for Swiggy Food for Thought Challenge 2.0
            </div>

            <h1 className="mt-6 text-balance text-[40px] font-extrabold leading-[1.04] tracking-[-0.04em] text-ink-950 sm:text-6xl lg:text-[70px]">
              Great food.
              <br />
              <span className="relative inline-block text-brand-500">
                Student prices.
                <svg className="absolute -bottom-2 left-0 h-3 w-full text-brand-300" viewBox="0 0 260 12" preserveAspectRatio="none" fill="none" aria-hidden="true">
                  <path d="M2 9C60 3 160 2 258 7" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
                </svg>
              </span>
            </h1>

            <p className="mt-7 max-w-xl text-[17px] font-medium leading-relaxed text-ink-600 sm:text-lg">
              Swiggy <span className="font-extrabold text-ink-900">CampusPass</span> is a student-first food membership: verified student pricing, one pass for
              exclusive discounts and free delivery, an AI meal planner that respects your budget, and group ordering that splits the bill automatically.
            </p>

            <form onSubmit={submitSearch} className="mt-8 flex max-w-xl items-center gap-2 rounded-full border border-ink-200/80 bg-white p-2 pl-5 shadow-card">
              <Search size={19} className="shrink-0 text-ink-400" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="What are you craving today?"
                className="h-10 min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink-900 placeholder:font-medium placeholder:text-ink-400 focus:outline-none"
                aria-label="Search for dishes or restaurants"
              />
              <button type="submit" className={buttonCls('primary', 'md', 'shrink-0 px-5')}>
                <span className="hidden sm:inline">Find food</span>
                <ArrowRight size={16} />
              </button>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-ink-400">Popular:</span>
              {POPULAR_SEARCHES.map((s) => (
                <Link
                  key={s}
                  to={`/explore?q=${encodeURIComponent(s)}`}
                  className="rounded-full border border-ink-200/80 bg-white/70 px-3 py-1.5 text-xs font-bold text-ink-600 transition hover:border-brand-300 hover:text-brand-700"
                >
                  {s}
                </Link>
              ))}
            </div>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link to={user ? homeForRole(user) : '/register'} className={buttonCls('dark', 'lg')}>
                {user ? 'Open your dashboard' : 'Claim your CampusPass'} <ArrowRight size={17} />
              </Link>
              <Link to="/login" className={buttonCls('outline', 'lg', 'bg-white/80')}>
                <Sparkles size={16} className="text-brand-500" /> Try the 1-click demo
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-xs font-bold text-ink-500">
              {['No real payments — sandbox mode', 'Verified student pricing', 'Cancel anytime'].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <span className="grid h-5 w-5 place-items-center rounded-full bg-leaf-50 text-leaf-600">
                    <Check size={12} strokeWidth={3} />
                  </span>
                  {t}
                </span>
              ))}
            </div>
          </div>

          {/* Hero visual */}
          <div className="relative mx-auto w-full max-w-[560px] animate-fade-up [animation-delay:120ms]">
            <div className="relative">
              <div className="absolute -inset-6 rounded-[44px] bg-gradient-to-tr from-brand-200/60 via-amber-100/50 to-transparent blur-2xl" />
              <div className="relative overflow-hidden rounded-[40px] border-[6px] border-white bg-ink-100 shadow-[0_40px_80px_-30px_rgba(28,25,23,0.45)]">
                <img src="/images/dosa.jpg" alt="Ghee Podi Masala Dosa served with coconut chutney and sambar" className="h-[440px] w-full object-cover sm:h-[540px]" />
                <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent" />

                <div className="absolute left-5 top-5 inline-flex items-center gap-2 rounded-2xl bg-white/95 px-3.5 py-2.5 shadow-card backdrop-blur">
                  <span className="grid h-8 w-8 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <BadgeCheck size={17} />
                  </span>
                  <div className="leading-tight">
                    <p className="text-xs font-extrabold text-ink-900">Verified student</p>
                    <p className="text-[11px] font-semibold text-ink-500">Anna University · Guindy</p>
                  </div>
                </div>

                <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between gap-3">
                  <div className="text-white">
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-300">Today’s campus favourite</p>
                    <p className="mt-1 text-xl font-extrabold tracking-tight sm:text-2xl">Ghee Podi Masala Dosa</p>
                    <p className="mt-1 text-xs font-semibold text-white/75">Madras Tiffin House · 22 mins · 15% student discount applied</p>
                  </div>
                  <span className="hidden shrink-0 rounded-2xl bg-white/95 px-3 py-2 text-center shadow-card sm:block">
                    <span className="block text-[10px] font-extrabold uppercase tracking-wider text-ink-400">You save</span>
                    <span className="block text-lg font-extrabold text-leaf-600">₹46</span>
                  </span>
                </div>
              </div>

              <div className="absolute -left-3 top-1/2 hidden -translate-y-1/2 animate-float rounded-3xl border border-white bg-white/95 p-4 shadow-card-hover backdrop-blur sm:block lg:-left-10">
                <div className="flex items-center gap-2.5">
                  <span className="grid h-10 w-10 place-items-center rounded-2xl bg-violet-50 text-violet-600">
                    <BrainCircuit size={20} />
                  </span>
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-400">CampusAI match</p>
                    <p className="text-lg font-extrabold leading-tight text-ink-900">97% fit</p>
                  </div>
                </div>
                <p className="mt-2 max-w-[180px] text-[11.5px] font-semibold leading-snug text-ink-500">“Fits your ₹150 budget, 22g protein, 10% student deal applied.”</p>
              </div>

              <div className="absolute -right-2 bottom-24 hidden rounded-3xl border border-white bg-white/95 p-4 shadow-card-hover backdrop-blur sm:block lg:-right-8">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-400">Group order · 3 friends</p>
                <div className="mt-2 flex items-center gap-2">
                  <div className="flex -space-x-2">
                    {[
                      ['AS', '#FC8019'],
                      ['RK', '#2563EB'],
                      ['DP', '#DB2777'],
                    ].map(([ini, col]) => (
                      <span key={ini} className="grid h-8 w-8 place-items-center rounded-full text-[10px] font-extrabold text-white ring-2 ring-white" style={{ background: col }}>
                        {ini}
                      </span>
                    ))}
                  </div>
                  <div className="leading-tight">
                    <p className="text-sm font-extrabold text-ink-900">10% group perk</p>
                    <p className="text-[11px] font-semibold text-leaf-600">Bill split automatically</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Trust strip */}
        <div className="relative border-y border-ink-900/[0.06] bg-white/60 backdrop-blur">
          <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-6 sm:px-6 md:grid-cols-4 lg:px-8">
            {[
              { icon: Store, value: '8 campus kitchens', label: 'Curated around Anna University' },
              { icon: Utensils, value: '56 student-priced dishes', label: 'Every item shows macros & savings' },
              { icon: CreditCard, value: '4 flexible passes', label: 'From ₹25/week to a full semester' },
              { icon: HeartHandshake, value: '3 role-based dashboards', label: 'Student · Partner · Admin' },
            ].map((s) => (
              <div key={s.value} className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <s.icon size={19} />
                </span>
                <div>
                  <p className="text-sm font-extrabold text-ink-900">{s.value}</p>
                  <p className="text-[11.5px] font-semibold text-ink-500">{s.label}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ PROBLEM */}
      <section id="problem" className="section-pad mx-auto max-w-7xl scroll-mt-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
          <div>
            <span className="eyebrow">
              <Flame size={13} /> The problem
            </span>
            <h2 className="mt-4 text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[44px]">
              Campus hunger is expensive, fragmented and{' '}
              <span className="text-brand-600">quietly draining wallets.</span>
            </h2>
            <p className="mt-5 max-w-lg text-[15.5px] font-medium leading-relaxed text-ink-600">
              Students living in hostels and PG rooms order far more often than the average Swiggy user, yet they are the most price-sensitive
              cohort on the platform. Generic coupons and crowded group chats don’t solve their real problems.
            </p>
            <div className="mt-7">
              <InlineNote tone="warn">
                <span className="font-extrabold">Validation note:</span> the figures below are our working hypotheses from campus discovery
                conversations. They are framed as pilot targets and will be measured with a 4-week cohort study across 3 campuses.
              </InlineNote>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {PROBLEM_CARDS.map((c) => (
              <div key={c.label} className="card card-hover flex flex-col p-6">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-ink-900 text-brand-400">
                  <c.icon size={21} />
                </span>
                <p className="mt-5 text-[28px] font-extrabold leading-none tracking-tight text-ink-950">{c.stat}</p>
                <p className="mt-1.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-brand-600">{c.label}</p>
                <p className="mt-3 text-[13.5px] font-medium leading-relaxed text-ink-600">{c.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ HOW IT WORKS */}
      <section id="how" className="scroll-mt-20 bg-ink-950 py-20 text-white sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
            <div>
              <span className="eyebrow text-brand-400">How CampusPass works</span>
              <h2 className="mt-3 max-w-2xl text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-[42px]">
                Four steps between a hungry evening and a meal that fits your budget.
              </h2>
            </div>
            <Link to="/register" className="inline-flex items-center gap-2 text-sm font-extrabold text-brand-400 transition hover:text-brand-300">
              Create your account <ArrowRight size={16} />
            </Link>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <div
                key={s.n}
                className="group relative overflow-hidden rounded-3xl border border-white/10 bg-white/[0.04] p-6 transition duration-300 hover:-translate-y-1.5 hover:border-brand-500/40 hover:bg-white/[0.07]"
              >
                <div className="flex items-center justify-between">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-500 text-white shadow-glow">
                    <s.icon size={22} />
                  </span>
                  <span className="font-display text-4xl font-semibold italic text-white/15">{s.n}</span>
                </div>
                <h3 className="mt-6 text-lg font-extrabold tracking-tight">{s.title}</h3>
                <p className="mt-2 text-[13.5px] font-medium leading-relaxed text-ink-400">{s.body}</p>
                {i < STEPS.length - 1 && (
                  <span className="absolute right-5 top-[42px] hidden h-px w-10 bg-gradient-to-r from-brand-500/60 to-transparent lg:block" />
                )}
              </div>
            ))}
          </div>

          <div className="mt-12 grid gap-4 rounded-3xl border border-white/10 bg-gradient-to-r from-brand-500/15 via-white/[0.03] to-transparent p-6 sm:grid-cols-3 sm:p-8">
            {[
              { icon: TrendingUp, title: 'Students save 20–35%', body: 'Stacked student deals, pass discounts, free delivery and reward points on a typical order.' },
              { icon: Store, title: 'Partners get predictable demand', body: 'Campus-focused kitchens fill off-peak slots with high-frequency, loyal student cohorts.' },
              { icon: Banknote, title: 'Platform earns twice', body: 'Commission on growing order volume plus recurring subscription revenue from every pass.' },
            ].map((x) => (
              <div key={x.title} className="flex gap-3.5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white/10 text-brand-400">
                  <x.icon size={19} />
                </span>
                <div>
                  <p className="text-sm font-extrabold">{x.title}</p>
                  <p className="mt-1 text-[13px] font-medium leading-relaxed text-ink-400">{x.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ DEALS */}
      <section id="deals" className="section-pad mx-auto max-w-7xl scroll-mt-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <span className="eyebrow">
              <BadgePercent size={13} /> Live campus deals
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">Offers students actually use</h2>
          </div>
          <Link to="/explore" className="inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-600 hover:text-brand-700">
            Explore all kitchens <ArrowUpRight size={16} />
          </Link>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {loading
            ? [1, 2, 3].map((i) => (
                <div key={i} className="card overflow-hidden">
                  <div className="skeleton h-44 rounded-none" />
                  <div className="space-y-2 p-5">
                    <div className="skeleton h-4 w-1/3 rounded-lg" />
                    <div className="skeleton h-5 w-3/4 rounded-lg" />
                  </div>
                </div>
              ))
            : deals.slice(0, 6).map((deal, idx) => (
                <div
                  key={deal.id}
                  className={cn(
                    'group relative overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-soft transition duration-300 hover:-translate-y-1.5 hover:shadow-card-hover',
                    idx === 0 && 'sm:col-span-2 lg:col-span-1',
                  )}
                >
                  <div className="relative h-44 overflow-hidden">
                    <img src={deal.image} alt={deal.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950/80 via-ink-950/10 to-transparent" />
                    <span className="absolute left-4 top-4 rounded-full bg-white/95 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-brand-700 backdrop-blur">
                      {deal.badge}
                    </span>
                    {deal.is_sponsored && deal.sponsor_name && (
                      <span className="absolute right-4 top-4 rounded-full bg-ink-950/60 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur">
                        Sponsored · {deal.sponsor_name}
                      </span>
                    )}
                    <div className="absolute bottom-4 left-4 right-4">
                      <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-300">{deal.restaurant_name || 'All campuses'}</p>
                      <h3 className="mt-0.5 text-xl font-extrabold leading-snug tracking-tight text-white">{deal.title}</h3>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-3 p-4 pl-5">
                    <p className="text-[13px] font-semibold text-ink-600">{deal.subtitle}</p>
                    <span className="shrink-0 rounded-xl border border-dashed border-brand-300 bg-brand-50 px-3 py-1.5 text-xs font-extrabold tracking-wider text-brand-700">
                      {deal.code}
                    </span>
                  </div>
                </div>
              ))}
        </div>
      </section>

      {/* ================================================================ FEATURED RESTAURANTS */}
      <section className="pb-20 sm:pb-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="eyebrow">
                <MapPin size={13} /> Around campus
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">Kitchens near Anna University</h2>
              <p className="mt-2 max-w-xl text-sm font-medium text-ink-500">
                Student-verified favourites within 3.5 km of Guindy campus — every one offers a verified student discount.
              </p>
            </div>
            <Link to="/explore" className={buttonCls('outline', 'md', 'self-start sm:self-auto')}>
              View all 8 kitchens <ArrowRight size={15} />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {loading
              ? [1, 2, 3, 4].map((i) => <RestaurantCardSkeleton key={i} />)
              : featured.map((r) => <RestaurantCard key={r.id} restaurant={r} />)}
          </div>
        </div>
      </section>

      {/* ================================================================ FEATURE PILLARS */}
      <section className="bg-white py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow justify-center">
              <Zap size={13} /> The CampusPass difference
            </span>
            <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-[42px]">
              Four innovations working together, not four random features.
            </h2>
          </div>

          <div className="mt-12 grid gap-5 lg:grid-cols-2">
            {/* AI */}
            <div id="ai" className="card card-hover scroll-mt-24 overflow-hidden">
              <div className="grid sm:grid-cols-[1.05fr_0.95fr]">
                <div className="p-6 sm:p-8">
                  <span className={cn('inline-grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg', FEATURES[0].accent)}>
                    <BrainCircuit size={22} />
                  </span>
                  <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-violet-600">{FEATURES[0].eyebrow}</p>
                  <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink-950">{FEATURES[0].title}</h3>
                  <p className="mt-3 text-sm font-medium leading-relaxed text-ink-600">{FEATURES[0].body}</p>
                  <ul className="mt-5 space-y-2">
                    {FEATURES[0].points.map((p) => (
                      <li key={p} className="flex items-center gap-2 text-[13px] font-bold text-ink-700">
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-violet-50 text-violet-600">
                          <Check size={12} strokeWidth={3} />
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <Link to="/ai-meals" className="mt-6 inline-flex items-center gap-1.5 text-sm font-extrabold text-violet-600 hover:text-violet-700">
                    Plan my meals <ArrowRight size={15} />
                  </Link>
                </div>
                <div className="relative hidden bg-gradient-to-br from-violet-50 via-white to-indigo-50 p-6 sm:block">
                  <div className="rounded-2xl border border-violet-100 bg-white p-4 shadow-card">
                    <div className="flex items-center justify-between">
                      <span className="badge bg-violet-50 text-violet-700">Top pick · 97% match</span>
                      <span className="text-xs font-extrabold text-ink-900">₹149</span>
                    </div>
                    <div className="mt-3 flex items-center gap-3">
                      <img src="/images/thali.jpg" alt="South Indian full meals" className="h-14 w-14 rounded-xl object-cover" />
                      <div>
                        <p className="text-sm font-extrabold text-ink-900">South Indian Full Meals</p>
                        <p className="text-[11px] font-semibold text-ink-500">22g protein · 680 kcal · 4.5★</p>
                      </div>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {['Fits your ₹150 budget', 'High protein for the price', '10% student deal applied'].map((r) => (
                        <p key={r} className="flex items-center gap-1.5 rounded-lg bg-violet-50/70 px-2 py-1.5 text-[11px] font-bold text-violet-800">
                          <Sparkles size={11} /> {r}
                        </p>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2 rounded-2xl border border-violet-100 bg-white/80 px-3.5 py-3 shadow-soft">
                    <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-100 text-violet-700">
                      <Wallet size={15} />
                    </span>
                    <p className="text-[11.5px] font-bold text-ink-600">
                      7-day plan: <span className="text-ink-900">₹1,416 total</span> · saves ₹278 with Plus
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Groups */}
            <div id="groups" className="card card-hover scroll-mt-24 overflow-hidden">
              <div className="grid sm:grid-cols-[1.05fr_0.95fr]">
                <div className="p-6 sm:p-8">
                  <span className={cn('inline-grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg', FEATURES[1].accent)}>
                    <Users size={22} />
                  </span>
                  <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-brand-600">{FEATURES[1].eyebrow}</p>
                  <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink-950">{FEATURES[1].title}</h3>
                  <p className="mt-3 text-sm font-medium leading-relaxed text-ink-600">{FEATURES[1].body}</p>
                  <ul className="mt-5 space-y-2">
                    {FEATURES[1].points.map((p) => (
                      <li key={p} className="flex items-center gap-2 text-[13px] font-bold text-ink-700">
                        <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-50 text-brand-600">
                          <Check size={12} strokeWidth={3} />
                        </span>
                        {p}
                      </li>
                    ))}
                  </ul>
                  <Link to="/group-orders" className="mt-6 inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-600 hover:text-brand-700">
                    Start a group order <ArrowRight size={15} />
                  </Link>
                </div>
                <div className="relative hidden bg-gradient-to-br from-brand-50 via-white to-amber-50 p-6 sm:block">
                  <div className="rounded-2xl border border-brand-100 bg-white p-4 shadow-card">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-ink-900">Block C Dinner Squad</span>
                      <span className="badge bg-leaf-50 text-leaf-700">10% group perk</span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {[
                        ['AS', '#FC8019', 'Aarav', '₹191'],
                        ['RK', '#2563EB', 'Rohan', '₹259'],
                        ['DP', '#DB2777', 'Diya', '₹215'],
                      ].map(([ini, col, name, amt]) => (
                        <div key={name} className="flex items-center gap-2.5 rounded-xl bg-ink-50 px-2.5 py-2">
                          <span className="grid h-7 w-7 place-items-center rounded-full text-[10px] font-extrabold text-white" style={{ background: col }}>
                            {ini}
                          </span>
                          <span className="text-xs font-bold text-ink-700">{name}</span>
                          <span className="ml-auto text-xs font-extrabold text-ink-900">{amt}</span>
                        </div>
                      ))}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-dashed border-ink-200 pt-3">
                      <span className="text-[11px] font-bold text-ink-500">You saved together</span>
                      <span className="text-sm font-extrabold text-leaf-600">₹80 + free delivery</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Rewards */}
            <div id="rewards" className="card card-hover scroll-mt-24 overflow-hidden lg:col-span-2">
              <div className="grid items-center gap-6 p-6 sm:grid-cols-[1.1fr_0.9fr] sm:p-8">
                <div>
                  <span className={cn('inline-grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-lg', FEATURES[2].accent)}>
                    <Gift size={22} />
                  </span>
                  <p className="mt-5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-leaf-600">{FEATURES[2].eyebrow}</p>
                  <h3 className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink-950">{FEATURES[2].title}</h3>
                  <p className="mt-3 max-w-xl text-sm font-medium leading-relaxed text-ink-600">{FEATURES[2].body}</p>
                  <div className="mt-5 flex flex-wrap gap-2">
                    {FEATURES[2].points.map((p) => (
                      <span key={p} className="chip bg-leaf-50 text-leaf-700 ring-1 ring-inset ring-leaf-100">
                        <Check size={12} strokeWidth={3} /> {p}
                      </span>
                    ))}
                  </div>
                  <Link to="/rewards" className="mt-6 inline-flex items-center gap-1.5 text-sm font-extrabold text-leaf-700 hover:text-leaf-600">
                    Explore rewards <ArrowRight size={15} />
                  </Link>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { icon: Flame, title: 'Daily streak', value: '+20 pts', tone: 'bg-brand-50 text-brand-700' },
                    { icon: Star, title: 'Campus rank', value: '#4 of 10', tone: 'bg-amber-50 text-amber-700' },
                    { icon: Gift, title: 'Redeem ₹50 off', value: '220 pts', tone: 'bg-leaf-50 text-leaf-700' },
                    { icon: TrendingUp, title: 'Plus multiplier', value: '2× points', tone: 'bg-violet-50 text-violet-700' },
                  ].map((x) => (
                    <div key={x.title} className={cn('rounded-2xl p-4 ring-1 ring-inset ring-black/[0.03]', x.tone)}>
                      <x.icon size={18} />
                      <p className="mt-4 text-lg font-extrabold tracking-tight">{x.value}</p>
                      <p className="text-[11.5px] font-bold opacity-75">{x.title}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ CAMPUSPASS PLANS */}
      <section id="campuspass" className="section-pad mx-auto max-w-7xl scroll-mt-20">
        <div className="mx-auto max-w-2xl text-center">
          <span className="eyebrow justify-center">
            <CreditCard size={13} /> CampusPass membership
          </span>
          <h2 className="mt-3 text-balance text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-[42px]">
            A pass priced like a plate of samosas.
          </h2>
          <p className="mt-3 text-[15px] font-medium text-ink-600">
            One membership, stackable on every student deal. Most students recover the fee in the first 2–3 orders.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {loading
            ? [1, 2, 3, 4].map((i) => <div key={i} className="skeleton h-[420px] rounded-3xl" />)
            : activePlans.map((plan) => {
                const popular = plan.is_popular
                const perDay = Math.max(1, Math.round(plan.price / plan.duration_days))
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      'relative flex flex-col rounded-3xl border p-6 transition duration-300 hover:-translate-y-1.5',
                      popular
                        ? 'border-brand-500 bg-ink-950 text-white shadow-[0_28px_60px_-24px_rgba(252,128,25,0.55)]'
                        : 'border-ink-100 bg-white text-ink-900 shadow-soft hover:shadow-card-hover',
                    )}
                  >
                    {popular && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-brand-500 px-3.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-white shadow-glow">
                        Most popular
                      </span>
                    )}
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-extrabold tracking-tight">{plan.name}</h3>
                      <span className={cn('badge', popular ? 'bg-white/10 text-brand-300' : 'bg-brand-50 text-brand-700')}>{plan.duration_days} days</span>
                    </div>
                    <p className={cn('mt-2 min-h-[40px] text-[13px] font-medium leading-relaxed', popular ? 'text-ink-300' : 'text-ink-500')}>{plan.tagline}</p>
                    <div className="mt-5 flex items-end gap-1.5">
                      <span className="text-[40px] font-extrabold leading-none tracking-tight">{inr(plan.price)}</span>
                      <span className={cn('pb-1 text-xs font-bold', popular ? 'text-ink-400' : 'text-ink-400')}>≈ {inr(perDay)}/day</span>
                    </div>
                    <div className={cn('mt-5 rounded-2xl px-4 py-3', popular ? 'bg-white/[0.06]' : 'bg-brand-50/70')}>
                      <p className="text-[22px] font-extrabold leading-none tracking-tight text-brand-500">{plan.discount_percent}% extra off</p>
                      <p className={cn('mt-1 text-[11.5px] font-bold', popular ? 'text-ink-300' : 'text-ink-600')}>
                        + free delivery over {inr(plan.free_delivery_min)} · {plan.reward_multiplier}× points
                      </p>
                    </div>
                    <ul className="mt-5 flex-1 space-y-2.5">
                      {plan.features.slice(0, 5).map((f) => (
                        <li key={f} className="flex items-start gap-2 text-[12.5px] font-semibold leading-snug">
                          <span className={cn('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full', popular ? 'bg-brand-500 text-white' : 'bg-leaf-50 text-leaf-600')}>
                            <Check size={10} strokeWidth={3.4} />
                          </span>
                          <span className={popular ? 'text-ink-200' : 'text-ink-700'}>{f}</span>
                        </li>
                      ))}
                    </ul>
                    <Link to="/register" className={buttonCls(popular ? 'primary' : 'outline', 'md', 'mt-6 w-full')}>
                      Get {plan.name}
                    </Link>
                  </div>
                )
              })}
        </div>

        <p className="mt-5 text-center text-xs font-semibold text-ink-400">
          * Sandbox billing in this prototype — no real money is charged. Prices are illustrative.
        </p>
      </section>

      {/* ================================================================ TESTIMONIALS */}
      <section className="bg-white py-20 sm:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow justify-center">
              <Quote size={13} /> Student voices
            </span>
            <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.03em] text-ink-950 sm:text-4xl">Built around real campus routines</h2>
            <p className="mt-2 text-sm font-medium text-ink-500">Illustrative personas from our pilot design workshops.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                quote:
                  'I used to spend ₹250 on a “cheap” dinner after delivery fees. Plus gives me 10% off and free delivery, so my dosa night is genuinely under ₹100.',
                name: 'Aarav Sharma',
                role: '3rd year CSE · Anna University',
                color: '#FC8019',
                initials: 'AS',
              },
              {
                quote:
                  'The AI planner picks high-protein meals inside ₹150. I stopped opening five apps and just follow the 7-day plan before gym week.',
                name: 'Diya Patel',
                role: 'Hostel resident · VIT Vellore',
                color: '#DB2777',
                initials: 'DP',
              },
              {
                quote:
                  'Our project group orders every night. The group cart splits everything fairly, so no one is chasing screenshots for ₹30.',
                name: 'Rohan Kumar',
                role: 'Final year ECE · Anna University',
                color: '#2563EB',
                initials: 'RK',
              },
            ].map((t) => (
              <figure key={t.name} className="flex flex-col rounded-3xl border border-ink-100 bg-cream p-6">
                <div className="flex gap-0.5 text-amber-500">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} size={14} fill="currentColor" strokeWidth={0} />
                  ))}
                </div>
                <blockquote className="mt-4 flex-1 text-[14.5px] font-medium leading-relaxed text-ink-700">“{t.quote}”</blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="grid h-10 w-10 place-items-center rounded-full text-xs font-extrabold text-white" style={{ background: t.color }}>
                    {t.initials}
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-ink-900">{t.name}</p>
                    <p className="text-[11.5px] font-semibold text-ink-500">{t.role}</p>
                  </div>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ================================================================ IMPACT / BUSINESS MODEL */}
      <section id="impact" className="section-pad mx-auto max-w-7xl scroll-mt-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:items-center">
          <div>
            <span className="eyebrow">
              <BarChart3 size={13} /> Business model & measurable impact
            </span>
            <h2 className="mt-3 text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[42px]">
              A subscription flywheel that grows order frequency and campus density.
            </h2>
            <p className="mt-4 text-[15px] font-medium leading-relaxed text-ink-600">
              CampusPass makes money three ways — and every one of them gets stronger as more students on a campus join. Higher frequency means
              denser delivery routes, lower cost per order and better unit economics for everyone.
            </p>
            <div className="mt-7 space-y-3">
              {[
                { icon: Store, title: '12% partner commission', body: 'On every order placed with campus kitchens — unchanged from a standard marketplace model.' },
                { icon: CreditCard, title: 'Recurring pass revenue', body: '₹25–₹449 per student, renewed weekly, monthly or per semester. Pre-paid, high-margin, predictable.' },
                { icon: TrendingUp, title: 'Promoted campus campaigns', body: 'Optional sponsored placements for partner kitchens and campus brands, clearly labelled.' },
              ].map((x) => (
                <div key={x.title} className="flex gap-3.5 rounded-2xl border border-ink-100 bg-white p-4 shadow-soft">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <x.icon size={18} />
                  </span>
                  <div>
                    <p className="text-sm font-extrabold text-ink-900">{x.title}</p>
                    <p className="mt-0.5 text-[13px] font-medium leading-relaxed text-ink-600">{x.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card overflow-hidden p-0">
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 bg-ink-950 px-6 py-5 text-white">
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-400">Illustrative pilot model</p>
                <p className="mt-0.5 text-lg font-extrabold tracking-tight">One campus · 1,000 verified students · Month 6 target</p>
              </div>
              <span className="hidden rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold text-white sm:inline">Scenario</span>
            </div>
            <div className="grid grid-cols-2 gap-px bg-ink-100">
              {[
                { label: 'Pass attach rate', value: '22%', note: '220 active members' },
                { label: 'Orders per member / month', value: '14', note: 'vs. 5–6 non-members' },
                { label: 'Avg. order value', value: '₹185', note: 'Student-priced baskets' },
                { label: 'Monthly campus GMV', value: '₹8.4L', note: '~4,500 orders' },
                { label: 'Commission (12%)', value: '₹1.01L', note: 'Marketplace revenue' },
                { label: 'Pass revenue', value: '₹27k', note: 'Blended ~₹123 / member' },
                { label: 'Gross revenue / month', value: '₹1.28L', note: 'Per campus, at scale' },
                { label: 'Student savings unlocked', value: '₹1.6L', note: '~20% of GMV returned' },
              ].map((s) => (
                <div key={s.label} className="bg-white p-5">
                  <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-ink-400">{s.label}</p>
                  <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink-950">{s.value}</p>
                  <p className="mt-0.5 text-xs font-semibold text-ink-500">{s.note}</p>
                </div>
              ))}
            </div>
            <p className="bg-ink-50 px-6 py-3.5 text-[11.5px] font-semibold leading-relaxed text-ink-500">
              Scenario built from prototype assumptions, not measured results. Pilot KPIs: activation, pass attach rate, orders/member/month, CAC payback ≤ 1.5 months, repeat rate, NPS.
            </p>
          </div>
        </div>
      </section>

      {/* ================================================================ PARTNERS */}
      <section id="partners" className="scroll-mt-20 bg-ink-950 py-20 text-white sm:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-[1.05fr_0.95fr] lg:px-8">
          <div>
            <span className="eyebrow text-brand-400">
              <ChefHat size={13} /> For campus restaurants
            </span>
            <h2 className="mt-3 text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-[42px]">
              Fill your quiet hours with loyal, high-frequency student demand.
            </h2>
            <p className="mt-4 max-w-xl text-[15px] font-medium leading-relaxed text-ink-400">
              Campus kitchens get a dedicated partner dashboard: live order queue, menu and pricing controls, offer builder, and analytics that
              show exactly what students reorder. No new hardware, no dark-kitchen investment.
            </p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              {[
                { icon: Clock, text: 'Predictable 11 am–2 pm & 7–11 pm rushes' },
                { icon: Tag, text: 'Self-serve offers & campus-only combos' },
                { icon: BarChart3, text: 'Repeat-customer and top-item analytics' },
                { icon: ShieldCheck, text: 'Verified students only — less fraud' },
              ].map((x) => (
                <div key={x.text} className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[13px] font-bold text-ink-200">
                  <x.icon size={17} className="shrink-0 text-brand-400" /> {x.text}
                </div>
              ))}
            </div>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/login" className={buttonCls('primary', 'lg')}>
                Open partner demo <ArrowRight size={16} />
              </Link>
              <Link to="/register" className={buttonCls('outline', 'lg', 'border-white/15 bg-white/[0.04] text-white hover:bg-white/10 hover:ring-white/20')}>
                <GraduationCap size={16} /> Join as a student
              </Link>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.04] p-2">
            <img src="/images/chef.jpg" alt="A campus kitchen team preparing student meals" loading="lazy" className="h-[380px] w-full rounded-[26px] object-cover sm:h-[440px]" />
            <div className="absolute inset-x-6 bottom-6 flex items-center justify-between gap-3 rounded-2xl bg-white/95 p-4 text-ink-900 shadow-card-hover backdrop-blur">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600">
                  <Store size={20} />
                </span>
                <div>
                  <p className="text-sm font-extrabold">Madras Tiffin House</p>
                  <p className="text-[11.5px] font-semibold text-ink-500">Partner demo · Guindy, Chennai</p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-lg font-extrabold text-leaf-600">+38%</p>
                <p className="text-[10.5px] font-extrabold uppercase tracking-wide text-ink-400">Repeat orders</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================ FINAL CTA */}
      <section className="section-pad mx-auto max-w-7xl">
        <div className="relative overflow-hidden rounded-[36px] bg-gradient-to-br from-brand-500 via-brand-500 to-amber-500 px-6 py-12 text-center text-white shadow-glow sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute inset-0 bg-dots opacity-20" />
          <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/15 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-10 h-64 w-64 rounded-full bg-amber-900/20 blur-2xl" />
          <div className="relative">
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] backdrop-blur">
              <Sparkles size={13} /> Ready in under 30 seconds
            </span>
            <h2 className="mx-auto mt-5 max-w-2xl text-balance text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-5xl">
              Your next meal should not cost a week’s pocket money.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[15px] font-semibold text-white/85">
              Explore the full CampusPass prototype with a demo student, partner or admin account. No sign-up needed.
            </p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link to="/login" className={buttonCls('dark', 'lg', 'bg-ink-950 hover:bg-ink-900')}>
                Launch the demo <ArrowRight size={17} />
              </Link>
              <Link to="/register" className={buttonCls('outline', 'lg', 'border-white/40 bg-white/10 text-white hover:bg-white/20 hover:ring-white/50')}>
                Create a student account
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
