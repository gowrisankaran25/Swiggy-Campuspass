import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Gift,
  GraduationCap,
  Hash,
  Lock,
  Mail,
  Phone,
  User,
  Wallet,
} from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { Button, InlineNote, Input, Select, Spinner } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useMeta } from '../hooks/useMeta'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { cn, inr } from '../lib/utils'

const DIETS = [
  { id: 'any', label: 'Anything' },
  { id: 'veg', label: 'Vegetarian' },
  { id: 'egg', label: 'Eggitarian' },
  { id: 'non_veg', label: 'Non-veg' },
  { id: 'vegan', label: 'Vegan' },
]

export default function Register() {
  const { user, register, loading: bootLoading } = useAuth()
  const { meta } = useMeta()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirm: '',
    college: '',
    campus: '',
    student_id: '',
    phone: '',
    monthly_budget: 5000,
    diet_preference: 'any',
    favorite_cuisines: [],
    referral_code: searchParams.get('ref') || '',
    terms: false,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!bootLoading && user) {
      navigate(user.role === 'student' && !user.is_verified ? '/verify' : '/dashboard', { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, bootLoading])

  const colleges = meta.colleges || []
  const cuisines = meta.cuisines || []
  const selectedCollege = useMemo(() => colleges.find((c) => c.name === form.college), [colleges, form.college])

  const update = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const handleCollege = (name) => {
    const college = colleges.find((c) => c.name === name)
    setForm((f) => ({ ...f, college: name, campus: college?.campus || f.campus }))
    setErrors((e) => ({ ...e, college: undefined, campus: undefined }))
  }

  const toggleCuisine = (c) => {
    setForm((f) => ({
      ...f,
      favorite_cuisines: f.favorite_cuisines.includes(c)
        ? f.favorite_cuisines.filter((x) => x !== c)
        : f.favorite_cuisines.length >= 5
          ? f.favorite_cuisines
          : [...f.favorite_cuisines, c],
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    const next = {}
    if (form.name.trim().length < 2) next.name = 'Please enter your full name.'
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) next.email = 'Enter a valid email address.'
    if (form.password.length < 6) next.password = 'Use at least 6 characters.'
    if (form.confirm !== form.password) next.confirm = 'Passwords do not match.'
    if (!form.college) next.college = 'Select your college.'
    if (!form.campus.trim()) next.campus = 'Select or enter your campus.'
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone.trim())) next.phone = 'Enter a valid 10-digit mobile number.'
    if (!form.terms) next.terms = 'Please accept the demo terms to continue.'
    setErrors(next)
    if (Object.keys(next).length) {
      setFormError('Please fix the highlighted fields.')
      return
    }

    setSubmitting(true)
    try {
      const data = await register({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        college: form.college,
        campus: form.campus.trim(),
        student_id: form.student_id.trim(),
        phone: form.phone.trim(),
        monthly_budget: Number(form.monthly_budget) || 5000,
        diet_preference: form.diet_preference,
        favorite_cuisines: form.favorite_cuisines,
        referral_code: form.referral_code.trim(),
      })
      sessionStorage.setItem('campuspass_demo_otp', data.demo_otp || '')
      toast('Account created! Verify your student status to unlock pricing.', 'success')
      navigate('/verify', { replace: true })
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not create your account. Please try again.'))
      setErrors(getFieldErrors(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      image="/images/campus.jpg"
      badge="Join CampusPass"
      heading="Student life is expensive. Lunch doesn’t have to be."
      subheading="Verify your student status once and unlock exclusive pricing, a CampusPass membership, AI meal planning, group orders and rewards on every order."
    >
      <div className="rounded-[32px] border border-ink-100 bg-white p-6 shadow-card sm:p-8">
        <span className="eyebrow">
          <GraduationCap size={13} /> Create student account
        </span>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-ink-950">Get your CampusPass</h1>
        <p className="mt-1.5 text-sm font-medium text-ink-500">
          Already have an account?{' '}
          <Link to="/login" className="link">
            Log in
          </Link>
        </p>

        {form.referral_code && (
          <div className="mt-4">
            <InlineNote tone="success">
              <span className="inline-flex items-center gap-1.5">
                <Gift size={13} /> Referral code <span className="font-extrabold">{form.referral_code.toUpperCase()}</span> applied — get 50 bonus points when you verify.
              </span>
            </InlineNote>
          </div>
        )}

        {formError && (
          <div className="mt-4">
            <InlineNote tone="warn">{formError}</InlineNote>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <Input
            label="Full name"
            icon={User}
            placeholder="e.g. Ananya Iyer"
            value={form.name}
            onChange={(e) => update('name', e.target.value)}
            error={errors.name}
            autoComplete="name"
          />
          <Input
            label="College email"
            type="email"
            icon={Mail}
            placeholder="you@college.edu"
            value={form.email}
            onChange={(e) => update('email', e.target.value)}
            error={errors.email}
            hint="Use any email for the demo — OTP verification is simulated."
            autoComplete="email"
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              icon={Lock}
              placeholder="Min. 6 characters"
              value={form.password}
              onChange={(e) => update('password', e.target.value)}
              error={errors.password}
              autoComplete="new-password"
              rightElement={
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="grid h-9 w-9 place-items-center rounded-full text-ink-400 hover:bg-ink-100 hover:text-ink-700"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              }
            />
            <Input
              label="Confirm password"
              type={showPassword ? 'text' : 'password'}
              icon={Lock}
              placeholder="Repeat password"
              value={form.confirm}
              onChange={(e) => update('confirm', e.target.value)}
              error={errors.confirm}
              autoComplete="new-password"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="College / university"
              value={form.college}
              onChange={(e) => handleCollege(e.target.value)}
              error={errors.college}
            >
              <option value="">Select your college</option>
              {colleges.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.short || c.name}
                </option>
              ))}
            </Select>
            <Input
              label="Campus"
              placeholder="e.g. Guindy Campus, Chennai"
              value={form.campus}
              onChange={(e) => update('campus', e.target.value)}
              error={errors.campus}
              readOnly={Boolean(selectedCollege)}
              hint={selectedCollege ? `${selectedCollege.city} · auto-filled from college` : undefined}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Student ID (optional)"
              icon={Hash}
              placeholder="e.g. AU2024CS1042"
              value={form.student_id}
              onChange={(e) => update('student_id', e.target.value)}
              error={errors.student_id}
            />
            <Input
              label="Mobile number (optional)"
              icon={Phone}
              inputMode="numeric"
              maxLength={10}
              placeholder="10-digit number"
              value={form.phone}
              onChange={(e) => update('phone', e.target.value.replace(/[^\d]/g, ''))}
              error={errors.phone}
              autoComplete="tel"
            />
          </div>

          {/* Budget slider */}
          <div className="rounded-2xl border border-ink-100 bg-ink-50/60 p-4">
            <div className="flex items-center justify-between">
              <label htmlFor="reg-budget" className="flex items-center gap-1.5 text-[13px] font-bold text-ink-800">
                <Wallet size={15} className="text-brand-600" /> Monthly food budget
              </label>
              <span className="rounded-full bg-white px-3 py-1 text-sm font-extrabold text-brand-700 shadow-sm">{inr(form.monthly_budget)}</span>
            </div>
            <input
              id="reg-budget"
              type="range"
              min="1500"
              max="12000"
              step="250"
              value={form.monthly_budget}
              onChange={(e) => update('monthly_budget', Number(e.target.value))}
              className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-ink-200 accent-brand-500"
            />
            <div className="mt-1.5 flex justify-between text-[11px] font-bold text-ink-400">
              <span>₹1,500</span>
              <span>≈ {inr(Math.round(form.monthly_budget / 30))}/day · {inr(Math.round((form.monthly_budget / 30) * 0.85))} per meal target</span>
              <span>₹12,000</span>
            </div>
          </div>

          {/* Diet */}
          <div>
            <p className="label">Food preference</p>
            <div className="flex flex-wrap gap-2">
              {DIETS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => update('diet_preference', d.id)}
                  className={cn(
                    'rounded-full px-3.5 py-2 text-xs font-bold transition',
                    form.diet_preference === d.id
                      ? 'bg-ink-900 text-white shadow-sm'
                      : 'bg-ink-50 text-ink-600 hover:bg-ink-100',
                  )}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>

          {/* Cuisines */}
          <div>
            <div className="flex items-center justify-between">
              <p className="label">Favourite cuisines <span className="font-medium text-ink-400">(pick up to 5)</span></p>
              <span className="text-[11px] font-bold text-ink-400">{form.favorite_cuisines.length}/5</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {cuisines.map((c) => {
                const active = form.favorite_cuisines.includes(c)
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => toggleCuisine(c)}
                    className={cn(
                      'chip ring-1 ring-inset transition',
                      active ? 'bg-brand-500 text-white ring-brand-500' : 'bg-white text-ink-600 ring-ink-200 hover:bg-brand-50 hover:text-brand-700 hover:ring-brand-200',
                    )}
                  >
                    {active && <Check size={12} strokeWidth={3} />}
                    {c}
                  </button>
                )
              })}
            </div>
          </div>

          <Input
            label="Referral code (optional)"
            icon={Gift}
            placeholder="e.g. AARAV100"
            value={form.referral_code}
            onChange={(e) => update('referral_code', e.target.value.toUpperCase())}
            error={errors.referral_code}
            hint="Got a friend’s code? You both earn bonus points after verification."
          />

          <label className="flex cursor-pointer items-start gap-2.5 text-xs font-semibold leading-relaxed text-ink-600">
            <input
              type="checkbox"
              checked={form.terms}
              onChange={(e) => update('terms', e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-ink-300 accent-brand-500"
            />
            <span>
              I understand this is a <span className="font-extrabold text-ink-900">prototype demo</span> for the Swiggy Food for Thought Challenge 2.0. No
              real payments are processed and data is stored locally for demonstration.
            </span>
          </label>
          {errors.terms && <p className="-mt-2 text-xs font-semibold text-red-600">{errors.terms}</p>}

          <Button type="submit" size="lg" className="w-full" loading={submitting}>
            Create my account <ArrowRight size={17} />
          </Button>
        </form>

        {submitting && (
          <p className="mt-3 flex items-center justify-center gap-2 text-xs font-semibold text-ink-500">
            <Spinner size={13} /> Setting up your student wallet…
          </p>
        )}
      </div>
    </AuthShell>
  )
}
