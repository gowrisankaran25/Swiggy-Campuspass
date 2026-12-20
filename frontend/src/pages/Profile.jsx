import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BadgeCheck,
  Check,
  Coins,
  Copy,
  GraduationCap,
  Info,
  Leaf,
  Mail,
  MapPin,
  Phone,
  Save,
  ShieldCheck,
  Sparkles,
  User,
  UserRound,
  Utensils,
  Wallet,
} from 'lucide-react'
import { Avatar, Button, CopyButton, InlineNote, Input, PageLoader, Select, Textarea } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useMeta } from '../hooks/useMeta'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { cn, formatShortDate, inr } from '../lib/utils'

const DIETS = [
  { id: 'any', label: 'Anything', desc: 'No restrictions' },
  { id: 'veg', label: 'Vegetarian', desc: 'Pure veg' },
  { id: 'egg', label: 'Eggitarian', desc: 'Veg + eggs' },
  { id: 'non_veg', label: 'Non-veg', desc: 'Everything' },
  { id: 'vegan', label: 'Vegan', desc: 'Plant-based' },
]

const BUDGET_PRESETS = [3000, 4000, 5000, 7000, 9000]

function splitList(value) {
  if (Array.isArray(value)) return value.filter(Boolean)
  return String(value || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean)
}

export default function Profile() {
  const { user, updateProfile } = useAuth()
  const { meta } = useMeta()
  const { toast } = useToast()

  const [form, setForm] = useState(null)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (!user) return
    setForm({
      name: user.name || '',
      phone: user.phone || '',
      college: user.college || '',
      campus: user.campus || '',
      monthly_budget: user.monthly_budget || 5000,
      diet_preference: user.diet_preference || 'any',
      favorite_cuisines: splitList(user.favorite_cuisines),
      allergies: user.allergies || '',
      address: user.address || '',
    })
    setDirty(false)
    setErrors({})
    setFormError('')
  }, [user])

  const colleges = meta.colleges || []
  const cuisineOptions = meta.cuisines || []
  const selectedCollege = useMemo(() => colleges.find((c) => c.name === form?.college), [colleges, form?.college])

  if (!user || !form) return <PageLoader label="Loading your profile…" />

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setDirty(true)
    setErrors((e) => ({ ...e, [key]: undefined }))
    setFormError('')
  }

  const handleCollege = (name) => {
    const college = colleges.find((c) => c.name === name)
    setForm((f) => ({ ...f, college: name, campus: college?.campus || f.campus }))
    setDirty(true)
    setErrors((e) => ({ ...e, college: undefined, campus: undefined }))
  }

  const toggleCuisine = (cuisine) => {
    setForm((f) => {
      const has = f.favorite_cuisines.includes(cuisine)
      return {
        ...f,
        favorite_cuisines: has ? f.favorite_cuisines.filter((c) => c !== cuisine) : [...f.favorite_cuisines, cuisine],
      }
    })
    setDirty(true)
  }

  const validate = () => {
    const errs = {}
    if ((form.name || '').trim().length < 2) errs.name = 'Name must be at least 2 characters.'
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone.trim())) errs.phone = 'Enter a valid 10-digit Indian mobile number.'
    if (!form.college) errs.college = 'Select your college.'
    if (!form.campus.trim()) errs.campus = 'Campus / hostel block is required.'
    const b = Number(form.monthly_budget)
    if (!Number.isFinite(b) || b < 1000 || b > 30000) errs.monthly_budget = 'Monthly budget should be between ₹1,000 and ₹30,000.'
    return errs
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    const errs = validate()
    setErrors(errs)
    if (Object.keys(errs).length) {
      setFormError('Please fix the highlighted fields before saving.')
      return
    }
    setSaving(true)
    try {
      await updateProfile({
        name: form.name.trim(),
        phone: form.phone.trim(),
        college: form.college,
        campus: form.campus.trim(),
        monthly_budget: Number(form.monthly_budget),
        diet_preference: form.diet_preference,
        favorite_cuisines: form.favorite_cuisines,
        allergies: form.allergies.trim(),
        address: form.address.trim(),
      })
      toast('Profile saved. Your dashboards and AI picks now use these preferences.', 'success', { duration: 4000 })
      setDirty(false)
    } catch (err) {
      const fields = getFieldErrors(err)
      setErrors(fields)
      setFormError(getErrorMessage(err, 'Could not save your profile. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  const resetForm = () => {
    setForm({
      name: user.name || '',
      phone: user.phone || '',
      college: user.college || '',
      campus: user.campus || '',
      monthly_budget: user.monthly_budget || 5000,
      diet_preference: user.diet_preference || 'any',
      favorite_cuisines: splitList(user.favorite_cuisines),
      allergies: user.allergies || '',
      address: user.address || '',
    })
    setErrors({})
    setFormError('')
    setDirty(false)
  }

  const initials = user.initials || (user.name || 'S').split(' ').slice(0, 2).map((p) => p[0]?.toUpperCase()).join('')

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="eyebrow">
          <UserRound size={13} /> Profile & preferences
        </p>
        <h1 className="mt-1.5 text-[28px] font-extrabold leading-tight tracking-[-0.03em] text-ink-950 sm:text-[34px]">Your account</h1>
        <p className="mt-1 text-sm font-medium text-ink-500">
          Keep your campus details and food preferences fresh — CampusAI, deals and your monthly budget all adapt to them.
        </p>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* MAIN FORM */}
        <form onSubmit={handleSubmit} className="min-w-0 space-y-5" noValidate>
          {/* Identity card */}
          <section className="card overflow-hidden">
            <div className="relative h-24 bg-gradient-to-r from-brand-500 via-brand-500 to-amber-400 sm:h-28">
              <div className="pointer-events-none absolute inset-0 bg-dots opacity-20" />
            </div>
            <div className="px-5 pb-5 sm:px-6">
              <div className="-mt-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-end gap-4">
                  <span className="rounded-full ring-4 ring-white">
                    <Avatar initials={initials} color={user.avatar_color} size="2xl" />
                  </span>
                  <div className="pb-1">
                    <h2 className="flex flex-wrap items-center gap-2 text-xl font-extrabold tracking-tight text-ink-950">
                      {user.name}
                      {user.is_verified ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-leaf-50 px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-leaf-700 ring-1 ring-inset ring-leaf-100">
                          <BadgeCheck size={12} /> Verified student
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide text-amber-800 ring-1 ring-inset ring-amber-100">
                          <ShieldCheck size={12} /> Verification pending
                        </span>
                      )}
                    </h2>
                    <p className="mt-0.5 text-[12.5px] font-semibold text-ink-500">
                      {user.college} · {user.campus || 'Campus'}
                    </p>
                  </div>
                </div>
                {!user.is_verified && (
                  <Link to="/verify" className="btn btn-primary btn-sm shrink-0 self-start sm:self-auto">
                    Verify now
                  </Link>
                )}
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="profile-email">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                    <input id="profile-email" value={user.email} readOnly disabled className="input cursor-not-allowed bg-ink-50/70 pl-10 text-ink-500" />
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-ink-400">Email is your sign-in ID and can’t be changed in the demo.</p>
                </div>
                <div>
                  <label className="label" htmlFor="profile-role">
                    Account type
                  </label>
                  <div className="relative">
                    <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-400" />
                    <input
                      id="profile-role"
                      value={user.role === 'student' ? 'Student account' : user.role === 'partner' ? 'Restaurant partner' : 'Platform admin'}
                      readOnly
                      disabled
                      className="input cursor-not-allowed bg-ink-50/70 pl-10 capitalize text-ink-500"
                    />
                  </div>
                  <p className="mt-1.5 text-[11px] font-medium text-ink-400">Roles are managed by the CampusPass team.</p>
                </div>
              </div>
            </div>
          </section>

          {/* Basic info */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <User size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-ink-950">Basic information</h2>
                <p className="text-[12px] font-medium text-ink-500">How kitchens and delivery riders reach you.</p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Input
                label="Full name"
                icon={User}
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                error={errors.name}
                placeholder="e.g. Aarav Sharma"
                autoComplete="name"
              />
              <Input
                label="Mobile number"
                icon={Phone}
                value={form.phone}
                onChange={(e) => update('phone', e.target.value.replace(/[^\d]/g, '').slice(0, 10))}
                error={errors.phone}
                placeholder="10-digit mobile number"
                inputMode="numeric"
                hint="Used for order updates in the live pilot."
              />
              <Input
                label="Student ID"
                icon={GraduationCap}
                value={user.student_id || 'Not provided'}
                readOnly
                disabled
                className="cursor-not-allowed bg-ink-50/70 text-ink-500"
                hint={user.is_verified ? `Verified via ${user.verification_method || 'student ID'}` : 'Verify from the Verify page to lock this in.'}
              />
              <Input
                label="Member since"
                value={formatShortDate(user.created_at)}
                readOnly
                disabled
                className="cursor-not-allowed bg-ink-50/70 text-ink-500"
              />
            </div>
          </section>

          {/* Campus */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-violet-50 text-violet-600">
                <MapPin size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-ink-950">Campus & delivery</h2>
                <p className="text-[12px] font-medium text-ink-500">We only show kitchens that serve your campus.</p>
              </div>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <Select label="College / university" value={form.college} onChange={(e) => handleCollege(e.target.value)} error={errors.college}>
                <option value="">Select your college</option>
                {colleges.map((c) => (
                  <option key={c.name} value={c.name}>
                    {c.name} · {c.city}
                  </option>
                ))}
              </Select>
              <Input
                label="Campus / hostel block"
                icon={MapPin}
                value={form.campus}
                onChange={(e) => update('campus', e.target.value)}
                error={errors.campus}
                placeholder="e.g. Guindy Campus, Chennai"
                hint={selectedCollege && !form.campus ? `Suggested: ${selectedCollege.campus}` : 'Used to match your delivery zone.'}
              />
              <Textarea
                label="Default delivery address"
                containerClassName="sm:col-span-2"
                rows={2}
                value={form.address}
                onChange={(e) => update('address', e.target.value)}
                placeholder="Hostel / block name, room number, landmark"
                hint="Pre-fills the address field at checkout."
                maxLength={250}
              />
            </div>

            <div className="mt-5 border-t border-dashed border-ink-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="profile-budget" className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
                  <Wallet size={16} className="text-brand-500" /> Monthly food budget
                </label>
                <span className="rounded-full bg-brand-50 px-3 py-1 text-sm font-extrabold text-brand-700">{inr(Number(form.monthly_budget) || 0)}</span>
              </div>
              <input
                id="profile-budget"
                type="range"
                min="1000"
                max="20000"
                step="500"
                value={Number(form.monthly_budget) || 5000}
                onChange={(e) => update('monthly_budget', Number(e.target.value))}
                className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-brand-500"
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  {BUDGET_PRESETS.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => update('monthly_budget', b)}
                      className={cn(
                        'rounded-full px-3 py-1 text-[11.5px] font-extrabold transition',
                        Number(form.monthly_budget) === b ? 'bg-ink-900 text-white' : 'bg-ink-50 text-ink-600 hover:bg-ink-100',
                      )}
                    >
                      {inr(b)}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-bold text-ink-400">
                  ≈ {inr(Math.round((Number(form.monthly_budget) || 0) / 30))}/day
                </span>
              </div>
              {errors.monthly_budget ? (
                <p className="mt-2 text-xs font-semibold text-red-600">{errors.monthly_budget}</p>
              ) : (
                <p className="mt-2 text-[11.5px] font-medium text-ink-500">
                  Between ₹1,000 and ₹30,000. Your dashboard budget tracker and AI meal planner budget use this.
                </p>
              )}
            </div>
          </section>

          {/* Food preferences */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-leaf-50 text-leaf-600">
                <Utensils size={17} />
              </span>
              <div>
                <h2 className="text-base font-extrabold text-ink-950">Food preferences</h2>
                <p className="text-[12px] font-medium text-ink-500">CampusAI uses these as its starting point for every recommendation.</p>
              </div>
            </div>

            <div className="mt-5">
              <p className="label">Diet preference</p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                {DIETS.map((d) => {
                  const active = form.diet_preference === d.id
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => update('diet_preference', d.id)}
                      className={cn(
                        'rounded-2xl border px-3 py-2.5 text-left transition',
                        active ? 'border-leaf-400 bg-leaf-50/70 ring-1 ring-leaf-200' : 'border-ink-100 bg-white hover:border-leaf-200 hover:bg-leaf-50/30',
                      )}
                      aria-pressed={active}
                    >
                      <span className="flex items-center justify-between gap-1">
                        <span className={cn('text-[12.5px] font-extrabold', active ? 'text-leaf-800' : 'text-ink-800')}>{d.label}</span>
                        {active && <Check size={13} className="shrink-0 text-leaf-600" strokeWidth={3} />}
                      </span>
                      <span className="mt-0.5 block text-[10.5px] font-semibold text-ink-400">{d.desc}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="mt-5">
              <div className="flex items-center justify-between">
                <p className="label mb-0">Favourite cuisines</p>
                <span className="text-[11px] font-bold text-ink-400">{form.favorite_cuisines.length} selected</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {Array.from(new Set([...cuisineOptions, ...form.favorite_cuisines])).map((c) => {
                  const active = form.favorite_cuisines.includes(c)
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCuisine(c)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[12px] font-extrabold transition',
                        active ? 'bg-brand-500 text-white shadow-sm' : 'bg-ink-50 text-ink-600 hover:bg-brand-50 hover:text-brand-700',
                      )}
                      aria-pressed={active}
                    >
                      {active && <Check size={12} strokeWidth={3} />} {c}
                    </button>
                  )
                })}
              </div>
              <p className="mt-2 text-[11.5px] font-medium text-ink-500">Pick as many as you like — they boost matching kitchens in Explore and AI picks.</p>
            </div>

            <div className="mt-5">
              <Input
                label="Allergies & ingredients to avoid"
                icon={Leaf}
                value={form.allergies}
                onChange={(e) => update('allergies', e.target.value)}
                placeholder="e.g. peanuts, mushroom, dairy"
                hint="Comma-separated. CampusAI filters these out by default. Always double-check with the kitchen for severe allergies."
                maxLength={250}
              />
            </div>
          </section>

          {/* Sticky action bar */}
          <div className="sticky bottom-[76px] z-20 flex flex-col gap-3 rounded-3xl border border-ink-100 bg-white/95 p-3.5 shadow-card-hover backdrop-blur sm:flex-row sm:items-center sm:justify-between lg:bottom-4">
            <div className="min-w-0">
              {formError ? (
                <p className="text-xs font-extrabold text-red-600">{formError}</p>
              ) : dirty ? (
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-amber-700">
                  <Info size={14} /> You have unsaved changes
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-xs font-bold text-ink-400">
                  <Check size={14} className="text-leaf-500" /> Everything is saved
                </p>
              )}
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="outline" onClick={resetForm} disabled={saving || !dirty}>
                Discard
              </Button>
              <Button type="submit" loading={saving} disabled={!dirty && !saving}>
                {!saving && <Save size={15} />} Save changes
              </Button>
            </div>
          </div>
        </form>

        {/* RAIL */}
        <aside className="space-y-5 xl:sticky xl:top-[88px]">
          {/* Loyalty snapshot */}
          <section className="overflow-hidden rounded-3xl bg-ink-950 p-5 text-white shadow-card">
            <div className="pointer-events-none absolute" />
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-brand-300">Your CampusPass snapshot</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/[0.06] p-3.5">
                <Coins size={17} className="text-amber-300" />
                <p className="mt-2 text-2xl font-extrabold leading-none tracking-tight">{(user.reward_points || 0).toLocaleString('en-IN')}</p>
                <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">Reward points</p>
              </div>
              <div className="rounded-2xl bg-white/[0.06] p-3.5">
                <Sparkles size={17} className="text-brand-300" />
                <p className="mt-2 text-2xl font-extrabold leading-none tracking-tight">{user.tier || 'Bronze'}</p>
                <p className="mt-1 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-400">Loyalty tier</p>
              </div>
            </div>
            <div className="mt-4 space-y-2">
              <Link to="/rewards" className="flex items-center justify-between rounded-2xl bg-white/[0.06] px-3.5 py-3 text-[12.5px] font-extrabold transition hover:bg-white/[0.12]">
                View rewards & challenges <span aria-hidden="true">→</span>
              </Link>
              <Link to="/campuspass" className="flex items-center justify-between rounded-2xl bg-white/[0.06] px-3.5 py-3 text-[12.5px] font-extrabold transition hover:bg-white/[0.12]">
                Manage CampusPass <span aria-hidden="true">→</span>
              </Link>
            </div>
          </section>

          {/* Referral */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Copy size={16} className="text-brand-500" /> Invite your batchmates
            </h2>
            <p className="mt-1 text-[12px] font-medium leading-relaxed text-ink-500">
              Share your code — friends get 50 bonus points on verification and you earn 100.
            </p>
            <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl border border-dashed border-brand-300 bg-brand-50/60 px-3.5 py-3">
              <div className="min-w-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-brand-600">Referral code</p>
                <p className="truncate font-display text-xl font-semibold tracking-[0.14em] text-ink-950">{user.referral_code}</p>
              </div>
              <CopyButton text={user.referral_code} label="Copy" className="shrink-0" toastText="Referral code copied!" />
            </div>
            <CopyButton
              text={`${window.location.origin}/register?ref=${user.referral_code}`}
              label="Copy invite link"
              variant="secondary"
              className="mt-2 w-full justify-center"
              toastText="Invite link copied — share it with your friends!"
            />
          </section>

          <InlineNote>
            This is a prototype profile. Changes save to the local CampusPass database and take effect immediately across the app.
          </InlineNote>
        </aside>
      </div>
    </div>
  )
}
