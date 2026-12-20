import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  CalendarDays,
  Check,
  Clock,
  Coffee,
  Flame,
  Info,
  Moon,
  Plus,
  RefreshCw,
  Salad,
  Sandwich,
  Sparkles,
  Sun,
  Target,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react'
import { Button, EmptyState, ErrorState, InlineNote, PageLoader, Select, Spinner, VegMark } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { useMeta } from '../hooks/useMeta'
import api, { getErrorMessage } from '../services/api'
import { cn, inr } from '../lib/utils'

const MEAL_TYPES = [
  { id: 'breakfast', label: 'Breakfast', icon: Coffee, time: '8 – 11 am' },
  { id: 'lunch', label: 'Lunch', icon: Sun, time: '12 – 3 pm' },
  { id: 'snacks', label: 'Snacks', icon: Sandwich, time: '4 – 6 pm' },
  { id: 'dinner', label: 'Dinner', icon: Moon, time: '7 – 11 pm' },
]

const GOAL_META = {
  value: { icon: Wallet, blurb: 'Most food per rupee, comfortably inside budget' },
  high_protein: { icon: Zap, blurb: 'Maximise protein for gym days and long labs' },
  healthy: { icon: Salad, blurb: 'Balanced, fresh and not too heavy' },
  light: { icon: Flame, blurb: 'Calorie-conscious picks that still fill you up' },
  comfort: { icon: Sparkles, blurb: 'Craving-worthy classics for tough days' },
}

const DIETS = [
  { id: 'any', label: 'Anything' },
  { id: 'veg', label: 'Vegetarian' },
  { id: 'egg', label: 'Eggitarian' },
  { id: 'non_veg', label: 'Non-veg' },
  { id: 'vegan', label: 'Vegan' },
]

function defaultMealType() {
  const h = new Date().getHours()
  if (h < 11) return 'breakfast'
  if (h < 16) return 'lunch'
  if (h < 19) return 'snacks'
  return 'dinner'
}

function MatchRing({ score, size = 52 }) {
  const stroke = 5
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const offset = c - (Math.min(100, Math.max(0, score)) / 100) * c
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="fill-none stroke-ink-100" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          className="fill-none stroke-violet-500 transition-all duration-700"
        />
      </svg>
      <span className="absolute text-[12.5px] font-extrabold tracking-tight text-violet-700">{score}</span>
    </div>
  )
}

function MacroChip({ children }) {
  return <span className="rounded-md bg-ink-50 px-1.5 py-0.5 text-[10.5px] font-bold text-ink-600">{children}</span>
}

export default function AiMeals() {
  const { user, refresh } = useAuth()
  const { addItem, openCart } = useCart()
  const { toast } = useToast()
  const { meta } = useMeta()

  const [mealType, setMealType] = useState(defaultMealType)
  const [budget, setBudget] = useState(180)
  const [diet, setDiet] = useState(user?.diet_preference || 'any')
  const [goal, setGoal] = useState('value')
  const [cuisine, setCuisine] = useState('any')
  const [avoid, setAvoid] = useState(user?.allergies || '')
  const [showAdvanced, setShowAdvanced] = useState(false)

  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [planView, setPlanView] = useState('cards')
  const [addedIds, setAddedIds] = useState({})
  const firstLoad = useRef(true)

  const request = useCallback(
    async (prefs, { silent = false } = {}) => {
      if (!silent) {
        setLoading(true)
        setError('')
      }
      try {
        const res = await api.post('/ai/recommend', prefs)
        setResult(res.data)
        setError('')
      } catch (err) {
        setError(getErrorMessage(err, 'CampusAI could not build your recommendations. Please try again.'))
      } finally {
        setLoading(false)
      }
    },
    [],
  )

  // Auto-run on first load with the student's saved preferences.
  useEffect(() => {
    if (!firstLoad.current) return
    firstLoad.current = false
    request({
      budget: 180,
      meal_type: defaultMealType(),
      diet: user?.diet_preference || 'any',
      goal: 'value',
      cuisine: 'any',
      avoid: user?.allergies || '',
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  const prefsPayload = useMemo(
    () => ({
      budget: Number(budget) || 180,
      meal_type: mealType,
      diet,
      goal,
      cuisine,
      avoid: avoid.trim(),
    }),
    [budget, mealType, diet, goal, cuisine, avoid],
  )

  const run = (overrides = {}) => {
    const payload = { ...prefsPayload, ...overrides }
    request(payload)
    if (overrides.meal_type) setMealType(overrides.meal_type)
    if (overrides.goal) setGoal(overrides.goal)
  }

  const quickAdd = (pick) => {
    const resultAdd = addItem(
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
    if (resultAdd === 'conflict') {
      toast('Your cart has items from another kitchen. Confirm the switch in the cart popup.', 'info')
      return
    }
    setAddedIds((prev) => ({ ...prev, [pick.id]: true }))
    toast(`${pick.name} added — your ₹${pick.estimated_savings || 0} pass saving applies at checkout.`, 'success', { duration: 2600 })
    openCart()
  }

  const goals = meta.ai_goals || []
  const cuisines = meta.cuisines || []
  const picks = result?.picks || []
  const topPick = result?.top_pick || picks[0]
  const otherPicks = picks.filter((p) => p.id !== topPick?.id)
  const plan = result?.plan || []
  const insights = result?.insights || {}
  const prefs = result?.preferences || prefsPayload

  if (loading && !result) return <PageLoader label="CampusAI is reading the menus…" />

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-violet-700 via-indigo-700 to-ink-950 p-6 text-white sm:p-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-fuchsia-500/30 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-[0.08]" />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-violet-200 backdrop-blur">
              <BrainCircuit size={13} /> {result?.engine?.name || 'CampusAI'} · v{result?.engine?.version || '1.2'}
            </span>
            <h1 className="mt-3 text-[28px] font-extrabold leading-tight tracking-[-0.03em] sm:text-[36px]">Your AI meal planner</h1>
            <p className="mt-1.5 max-w-xl text-sm font-medium leading-relaxed text-violet-100/90">
              Tell CampusAI your budget, diet and goal. It ranks every available dish across campus kitchens, explains each pick, and plans
              your week — tuned to real menu prices and your pass savings.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['Budget fit', 'Goal macros', 'Campus popularity', 'Your history'].map((s) => (
              <span key={s} className="rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-bold text-white backdrop-blur">
                {s}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* LEFT: preference panel */}
        <aside className="space-y-4 xl:sticky xl:top-[88px]">
          <section className="card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <span className="grid h-8 w-8 place-items-center rounded-xl bg-violet-50 text-violet-600">
                  <Target size={16} />
                </span>
                Tune your meal
              </h2>
              {result?.generated_for && <span className="hidden text-[11px] font-bold text-ink-400 sm:block">for {result.generated_for.split(' ')[0]}</span>}
            </div>

            {/* Meal type */}
            <div className="mt-4">
              <p className="label">Meal</p>
              <div className="grid grid-cols-4 gap-1.5">
                {MEAL_TYPES.map((m) => {
                  const active = mealType === m.id
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMealType(m.id)}
                      className={cn(
                        'flex flex-col items-center gap-1 rounded-2xl px-1 py-2.5 text-[11px] font-extrabold transition',
                        active ? 'bg-violet-600 text-white shadow-sm' : 'bg-ink-50 text-ink-600 hover:bg-violet-50 hover:text-violet-700',
                      )}
                      aria-pressed={active}
                    >
                      <m.icon size={16} />
                      {m.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Budget */}
            <div className="mt-5">
              <div className="flex items-center justify-between">
                <label htmlFor="ai-budget" className="label mb-0">
                  Budget per meal
                </label>
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[13px] font-extrabold text-violet-700">{inr(budget)}</span>
              </div>
              <input
                id="ai-budget"
                type="range"
                min="60"
                max="600"
                step="10"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="mt-2.5 h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-violet-600"
              />
              <div className="mt-1.5 flex justify-between text-[10.5px] font-bold text-ink-400">
                <span>₹60</span>
                <span>₹600</span>
              </div>
            </div>

            {/* Diet */}
            <div className="mt-4">
              <p className="label">Diet</p>
              <div className="flex flex-wrap gap-1.5">
                {DIETS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setDiet(d.id)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-[11.5px] font-bold transition',
                      diet === d.id ? 'bg-ink-900 text-white' : 'bg-ink-50 text-ink-600 hover:bg-ink-100',
                    )}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Goal */}
            <div className="mt-4">
              <p className="label">Your goal</p>
              <div className="space-y-1.5">
                {goals.map((g) => {
                  const active = goal === g.id
                  const Icon = GOAL_META[g.id]?.icon || Target
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGoal(g.id)}
                      className={cn(
                        'flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition',
                        active ? 'border-violet-300 bg-violet-50/70' : 'border-ink-100 bg-white hover:border-violet-200',
                      )}
                      aria-pressed={active}
                    >
                      <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl', active ? 'bg-violet-600 text-white' : 'bg-ink-50 text-ink-500')}>
                        <Icon size={15} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13px] font-extrabold text-ink-900">{g.label}</span>
                        <span className="block truncate text-[11px] font-semibold text-ink-500">{GOAL_META[g.id]?.blurb}</span>
                      </span>
                      {active && <Check size={15} className="shrink-0 text-violet-600" strokeWidth={3} />}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Advanced */}
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="mt-4 flex w-full items-center justify-between text-xs font-extrabold text-ink-500 hover:text-ink-800"
              aria-expanded={showAdvanced}
            >
              Cuisine & allergies
              <span className="text-[11px] font-bold text-ink-400">{showAdvanced ? 'Hide' : 'Show'}</span>
            </button>
            {showAdvanced && (
              <div className="mt-3 animate-fade-in space-y-3">
                <Select label="Prefer a cuisine" value={cuisine} onChange={(e) => setCuisine(e.target.value)} className="py-2.5 text-[13px]">
                  <option value="any">No preference</option>
                  {cuisines.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
                <div>
                  <label htmlFor="ai-avoid" className="label">
                    Avoid ingredients <span className="font-medium text-ink-400">(comma separated)</span>
                  </label>
                  <input
                    id="ai-avoid"
                    value={avoid}
                    onChange={(e) => setAvoid(e.target.value)}
                    placeholder="e.g. peanuts, mushroom"
                    className="input py-2.5 text-[13px]"
                  />
                </div>
              </div>
            )}

            <Button className="mt-5 w-full bg-violet-600 hover:bg-violet-700" size="lg" onClick={() => run()} loading={loading}>
              {loading ? 'Thinking…' : 'Find my best meals'} <Sparkles size={16} />
            </Button>
            <div className="mt-3 flex items-center justify-between text-[11px] font-bold text-ink-400">
              <span className="inline-flex items-center gap-1">
                <Clock size={12} /> {LOAD_LABEL(result?.engine?.version)}
              </span>
              <button type="button" onClick={() => run()} className="inline-flex items-center gap-1 text-violet-600 hover:underline" disabled={loading}>
                <RefreshCw size={11} className={cn(loading && 'animate-spin')} /> Re-roll picks
              </button>
            </div>
          </section>

          {/* Engine card */}
          <section className="rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-5">
            <p className="flex items-center gap-2 text-[13px] font-extrabold text-violet-900">
              <Info size={15} /> How CampusAI ranks dishes
            </p>
            <p className="mt-1.5 text-[11.5px] font-medium leading-relaxed text-violet-900/70">
              A transparent hybrid scoring model — not a black box. Every pick shows the exact reasons it made the shortlist.
            </p>
            <ul className="mt-3 space-y-2">
              {(result?.engine?.signals || []).map((s) => (
                <li key={s} className="flex items-start gap-2 text-[12px] font-semibold text-violet-900/90">
                  <Check size={13} className="mt-0.5 shrink-0 text-violet-600" strokeWidth={3} /> {s}
                </li>
              ))}
            </ul>
            <p className="mt-3 border-t border-violet-100 pt-3 text-[10.5px] font-semibold leading-relaxed text-violet-900/60">
              Prototype note: recommendations are computed live from campus menus and your order history using rule-based scoring and
              collaborative signals. No model is trained on external data.
            </p>
          </section>
        </aside>

        {/* RIGHT: results */}
        <div className="min-w-0 space-y-6">
          {error && (
            <InlineNote tone="warn">
              {error}{' '}
              <button type="button" onClick={() => run()} className="font-extrabold underline">
                Try again
              </button>
            </InlineNote>
          )}

          {loading && result && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-violet-100 bg-violet-50/70 px-4 py-3 text-[13px] font-bold text-violet-800">
              <Spinner size={15} /> Re-ranking dishes for your new preferences…
            </div>
          )}

          {picks.length === 0 && !loading ? (
            <EmptyState
              icon={BrainCircuit}
              title="No dishes fit those filters — yet"
              description="Try nudging your budget up a little, widening the diet to “Anything”, or clearing the cuisine preference."
              action={
                <Button
                  className="bg-violet-600 hover:bg-violet-700"
                  onClick={() => {
                    setBudget(220)
                    setDiet('any')
                    setCuisine('any')
                    setAvoid('')
                    setGoal('value')
                    request({ budget: 220, meal_type: mealType, diet: 'any', goal: 'value', cuisine: 'any', avoid: '' })
                  }}
                >
                  Reset smart filters
                </Button>
              }
            />
          ) : (
            <div className={cn('space-y-6 transition-opacity', loading && result && 'opacity-60')}>
              {/* Insight strip */}
              <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: 'Match summary', value: `${picks.length} picks`, sub: `from ${insights.restaurant_count ?? '—'} kitchens` },
                  { label: 'Average price', value: inr(insights.avg_price || 0), sub: `${insights.within_budget_count ?? 0} within your budget` },
                  { label: 'Average protein', value: `${insights.avg_protein ?? 0}g`, sub: `goal: ${insights.goal_label || goal}` },
                  { label: '7-day plan', value: inr(insights.plan_total || 0), sub: `≈ ${inr(insights.plan_avg_day || 0)}/day` },
                ].map((s) => (
                  <div key={s.label} className="card p-4">
                    <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">{s.label}</p>
                    <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink-950">{s.value}</p>
                    <p className="mt-0.5 truncate text-[11.5px] font-semibold text-ink-500">{s.sub}</p>
                  </div>
                ))}
              </section>

              {insights.summary && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-violet-100 bg-white px-4 py-3 text-[13px] font-semibold text-ink-700 shadow-soft">
                  <Sparkles size={16} className="mt-0.5 shrink-0 text-violet-500" />
                  <span>{insights.summary}</span>
                </div>
              )}

              {/* Top pick */}
              {topPick && (
                <section className="overflow-hidden rounded-[32px] border border-violet-200 bg-white shadow-card">
                  <div className="grid md:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
                    <div className="relative h-56 md:h-full md:min-h-[340px]">
                      <img src={topPick.image} alt={topPick.name} className="absolute inset-0 h-full w-full object-cover" />
                      <div className="absolute inset-0 bg-gradient-to-t from-ink-950/70 via-transparent to-transparent md:bg-gradient-to-r md:from-transparent md:to-ink-950/20" />
                      <span className="absolute left-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-violet-600 px-3 py-1.5 text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-white shadow-lg">
                        <Sparkles size={12} /> Top pick for you
                      </span>
                      <span className="absolute bottom-4 left-4 inline-flex items-center gap-2 rounded-full bg-white/95 px-3 py-1.5 text-[11.5px] font-extrabold text-ink-900 shadow-sm backdrop-blur">
                        <VegMark isVeg={topPick.is_veg} size="sm" /> {topPick.restaurant_name} · {topPick.restaurant_area}
                      </span>
                    </div>
                    <div className="flex flex-col p-5 sm:p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-violet-600">Best match · {topPick.match_score}% fit</p>
                          <h2 className="mt-1 text-2xl font-extrabold leading-tight tracking-tight text-ink-950">{topPick.name}</h2>
                          <p className="mt-1.5 text-[13px] font-medium leading-relaxed text-ink-500">{topPick.description}</p>
                        </div>
                        <MatchRing score={topPick.match_score} size={58} />
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <MacroChip>{topPick.protein}g protein</MacroChip>
                        <MacroChip>{topPick.calories} kcal</MacroChip>
                        <MacroChip>{Number(topPick.rating).toFixed(1)}★</MacroChip>
                        <MacroChip>{topPick.restaurant_delivery_time} mins</MacroChip>
                        {topPick.is_bestseller && <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[10.5px] font-extrabold text-amber-700">Bestseller</span>}
                      </div>

                      <div className="mt-4 rounded-2xl bg-violet-50/70 p-3.5 ring-1 ring-inset ring-violet-100">
                        <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-violet-700">Why CampusAI picked this</p>
                        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                          {topPick.reasons.map((r) => (
                            <li key={r} className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug text-violet-900">
                              <Check size={12} className="mt-0.5 shrink-0 text-violet-600" strokeWidth={3} /> {r}
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
                        <div>
                          <div className="flex items-baseline gap-2">
                            <span className="text-[28px] font-extrabold leading-none tracking-tight text-ink-950">{inr(topPick.price)}</span>
                            {topPick.mrp > topPick.price && <span className="text-sm font-bold text-ink-400 line-through">{inr(topPick.mrp)}</span>}
                          </div>
                          {topPick.pass_price < topPick.price && (
                            <p className="mt-1 text-[11.5px] font-extrabold text-leaf-600">
                              ≈ {inr(topPick.pass_price)} with pass · save {inr(topPick.estimated_savings || 0)}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Button className="bg-violet-600 hover:bg-violet-700" onClick={() => quickAdd(topPick)}>
                            <Plus size={16} strokeWidth={3} /> Add to cart
                          </Button>
                          <Link
                            to={`/restaurants/${topPick.restaurant_id}`}
                            className="grid h-11 w-11 place-items-center rounded-full bg-ink-50 text-ink-600 transition hover:bg-ink-100 hover:text-ink-900"
                            aria-label={`View ${topPick.restaurant_name}`}
                          >
                            <ArrowUpRight size={18} />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* Other picks */}
              {otherPicks.length > 0 && (
                <section>
                  <div className="mb-3 flex items-end justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-extrabold tracking-tight text-ink-950">More strong matches</h2>
                      <p className="mt-0.5 text-[13px] font-medium text-ink-500">
                        Ranked by fit for {prefs.budget ? inr(prefs.budget) : 'your budget'} · {MEAL_TYPES.find((m) => m.id === prefs.meal_type)?.label || 'meal'} ·{' '}
                        {goals.find((g) => g.id === prefs.goal)?.label || prefs.goal}
                      </p>
                    </div>
                    <span className="hidden shrink-0 text-[11.5px] font-bold text-ink-400 sm:block">{picks.length} ranked picks</span>
                  </div>
                  <div className="grid gap-4 md:grid-cols-2">
                    {otherPicks.map((p, idx) => (
                      <article key={p.id} className="card group flex flex-col overflow-hidden transition duration-200 hover:-translate-y-1 hover:border-violet-200 hover:shadow-card-hover">
                        <div className="relative h-40 overflow-hidden">
                          <img src={p.image} alt={p.name} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" />
                          <div className="absolute inset-0 bg-gradient-to-t from-ink-950/65 via-ink-950/5 to-transparent" />
                          <span className="absolute left-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-xs font-extrabold text-ink-900 shadow-sm">#{idx + 2}</span>
                          <span className="absolute right-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-violet-700 shadow-sm">
                            {p.match_score}% match
                          </span>
                          <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between gap-2">
                            <span className="truncate text-[12px] font-extrabold text-white">{p.restaurant_name}</span>
                            <span className="shrink-0 rounded-full bg-white/15 px-2 py-0.5 text-[10.5px] font-bold text-white backdrop-blur">{p.restaurant_delivery_time} mins</span>
                          </div>
                        </div>
                        <div className="flex flex-1 flex-col p-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <h3 className="flex items-start gap-1.5 text-[15px] font-extrabold leading-snug tracking-tight text-ink-950">
                                <VegMark isVeg={p.is_veg} size="sm" className="mt-0.5" /> {p.name}
                              </h3>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                <MacroChip>{p.protein}g protein</MacroChip>
                                <MacroChip>{p.calories} kcal</MacroChip>
                                <MacroChip>{Number(p.rating).toFixed(1)}★</MacroChip>
                              </div>
                            </div>
                            <MatchRing score={p.match_score} size={46} />
                          </div>

                          <ul className="mt-3 space-y-1">
                            {p.reasons.slice(0, 3).map((r) => (
                              <li key={r} className="flex items-start gap-1.5 text-[12px] font-semibold leading-snug text-ink-600">
                                <Check size={12} className="mt-0.5 shrink-0 text-violet-500" strokeWidth={3} /> {r}
                              </li>
                            ))}
                          </ul>

                          <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                            <div>
                              <div className="flex items-baseline gap-1.5">
                                <span className="text-xl font-extrabold tracking-tight text-ink-950">{inr(p.price)}</span>
                                {p.mrp > p.price && <span className="text-[11.5px] font-bold text-ink-400 line-through">{inr(p.mrp)}</span>}
                              </div>
                              {p.pass_price < p.price && (
                                <p className="text-[11px] font-extrabold text-leaf-600">
                                  ≈ {inr(p.pass_price)} with pass · save {inr(p.estimated_savings || 0)}
                                </p>
                              )}
                            </div>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <Button size="sm" className="bg-violet-600 px-3.5 hover:bg-violet-700" onClick={() => quickAdd(p)}>
                                <Plus size={14} strokeWidth={3} /> Add
                              </Button>
                              <Link
                                to={`/restaurants/${p.restaurant_id}`}
                                className="grid h-9 w-9 place-items-center rounded-full bg-ink-50 text-ink-600 transition hover:bg-ink-100 hover:text-ink-900"
                                aria-label={`View ${p.restaurant_name}`}
                              >
                                <ArrowUpRight size={15} />
                              </Link>
                            </div>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              {/* 7-day plan */}
              {plan.length > 0 && (
                <section className="card overflow-hidden">
                  <div className="flex flex-col justify-between gap-4 border-b border-ink-100 p-5 sm:flex-row sm:items-center sm:p-6">
                    <div>
                      <span className="eyebrow">
                        <CalendarDays size={13} /> 7-day smart meal plan
                      </span>
                      <h2 className="mt-2 text-xl font-extrabold tracking-tight text-ink-950">Two meals a day, planned to your budget</h2>
                      <p className="mt-1 text-[13px] font-medium text-ink-500">
                        {inr(insights.plan_avg_day || 0)} average per day · {insights.plan_avg_protein || 0}g protein daily
                        {insights.plan_pass_savings > 0 && (
                          <>
                            {' '}
                            · <span className="font-extrabold text-leaf-600">saves {inr(insights.plan_pass_savings)} with your pass</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 rounded-full bg-ink-50 p-1">
                      {[
                        { id: 'cards', label: 'Cards' },
                        { id: 'table', label: 'Table' },
                      ].map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setPlanView(v.id)}
                          className={cn(
                            'rounded-full px-3.5 py-1.5 text-xs font-extrabold transition',
                            planView === v.id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800',
                          )}
                        >
                          {v.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {planView === 'cards' ? (
                    <div className="thin-scrollbar flex gap-3.5 overflow-x-auto p-5 sm:p-6">
                      {plan.map((d) => (
                        <div key={d.day} className="flex w-[248px] shrink-0 flex-col rounded-3xl border border-ink-100 bg-white p-4">
                          <div className="flex items-center justify-between">
                            <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink-950 text-xs font-extrabold text-white">{d.day}</span>
                            <span className={cn('rounded-full px-2.5 py-1 text-[10.5px] font-extrabold', d.within_budget ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-700')}>
                              {inr(d.day_total)}
                            </span>
                          </div>
                          {[
                            { label: 'Lunch', meal: d.lunch, icon: Sun },
                            { label: 'Dinner', meal: d.dinner, icon: Moon },
                          ].map(({ label, meal, icon: Icon }) =>
                            meal ? (
                              <div key={label} className="mt-3 rounded-2xl bg-ink-50/70 p-2.5">
                                <p className="flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-ink-400">
                                  <Icon size={11} /> {label}
                                </p>
                                <p className="mt-1 flex items-start gap-1.5 text-[12.5px] font-extrabold leading-snug text-ink-900">
                                  <VegMark isVeg={meal.is_veg} size="sm" className="mt-0.5" /> {meal.name}
                                </p>
                                <p className="mt-1 text-[11px] font-semibold text-ink-500">
                                  {inr(meal.pass_price ?? meal.price)} · {meal.protein}g protein
                                </p>
                                <p className="truncate text-[10.5px] font-bold text-ink-400">{meal.restaurant_name}</p>
                              </div>
                            ) : null,
                          )}
                          <div className="mt-auto flex items-center justify-between pt-3 text-[10.5px] font-bold text-ink-400">
                            <span>Budget {inr(d.budget)}</span>
                            <span className="text-violet-600">{Math.round(((d.lunch?.match_score || 0) + (d.dinner?.match_score || 0)) / 2)}% avg fit</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[680px] text-left text-[12.5px]">
                        <thead>
                          <tr className="border-b border-ink-100 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">
                            <th className="px-5 py-3 sm:px-6">Day</th>
                            <th className="px-3 py-3">Lunch</th>
                            <th className="px-3 py-3">Dinner</th>
                            <th className="px-5 py-3 text-right sm:px-6">Day total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-ink-100">
                          {plan.map((d) => (
                            <tr key={d.day} className="hover:bg-ink-50/50">
                              <td className="px-5 py-3.5 font-extrabold text-ink-900 sm:px-6">{d.day}</td>
                              <td className="px-3 py-3.5">
                                <p className="font-bold text-ink-800">{d.lunch?.name}</p>
                                <p className="text-[11px] font-semibold text-ink-400">
                                  {d.lunch?.restaurant_name} · {inr(d.lunch?.pass_price ?? d.lunch?.price ?? 0)}
                                </p>
                              </td>
                              <td className="px-3 py-3.5">
                                <p className="font-bold text-ink-800">{d.dinner?.name}</p>
                                <p className="text-[11px] font-semibold text-ink-400">
                                  {d.dinner?.restaurant_name} · {inr(d.dinner?.pass_price ?? d.dinner?.price ?? 0)}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 text-right sm:px-6">
                                <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-extrabold', d.within_budget ? 'bg-leaf-50 text-leaf-700' : 'bg-amber-50 text-amber-700')}>
                                  {inr(d.day_total)}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="border-t border-ink-100 bg-ink-50/60 font-extrabold text-ink-900">
                            <td className="px-5 py-3.5 sm:px-6">Week</td>
                            <td className="px-3 py-3.5 text-[12px] font-semibold text-ink-500" colSpan={2}>
                              14 meals planned across {insights.restaurant_count || 0} kitchens
                            </td>
                            <td className="px-5 py-3.5 text-right sm:px-6">{inr(insights.plan_total || 0)}</td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  )}
                  <div className="border-t border-ink-100 bg-ink-50/50 px-5 py-3.5 text-[11.5px] font-semibold text-ink-500 sm:px-6">
                    Plan prices reflect your verified student discount plus your active pass. Picks are suggestions — add any meal to your cart
                    and the final bill is always confirmed at checkout.
                  </div>
                </section>
              )}

              {!topPick && picks.length > 0 && (
                <EmptyState icon={Utensils} title="No top pick" description="Adjust your budget to see recommendations." />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function LOAD_LABEL(version) {
  return `Ranked live · v${version || '1.2'}`
}
