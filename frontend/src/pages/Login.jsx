import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  ChefHat,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { Button, InlineNote, Input, Spinner } from '../components/UI'
import { homeForRole, useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { getErrorMessage, getFieldErrors } from '../services/api'
import { cn } from '../lib/utils'

const DEMO_ROLES = [
  {
    role: 'student',
    title: 'Student',
    name: 'Aarav Sharma',
    desc: 'Anna University · Plus member · 520 pts',
    icon: GraduationCap,
    accent: 'from-brand-500 to-amber-500',
  },
  {
    role: 'partner',
    title: 'Restaurant partner',
    name: 'Madras Tiffin House',
    desc: 'Live orders, menu & offers',
    icon: ChefHat,
    accent: 'from-leaf-500 to-emerald-700',
  },
  {
    role: 'admin',
    title: 'Admin',
    name: 'CampusPass Ops',
    desc: 'GMV, users, plans & campaigns',
    icon: ShieldCheck,
    accent: 'from-ink-800 to-ink-950',
  },
]

export default function Login() {
  const { user, login, demoLogin, loading: bootLoading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('aarav@campuspass.in')
  const [password, setPassword] = useState('demo1234')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [demoLoading, setDemoLoading] = useState(null)

  const redirectTarget = (u) => {
    const from = location.state?.from
    if (from && from !== '/login' && from !== '/register') {
      if (u.role === 'student' && !u.is_verified) return '/verify'
      return from
    }
    return homeForRole(u)
  }

  useEffect(() => {
    if (!bootLoading && user) {
      navigate(homeForRole(user), { replace: true })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, bootLoading])

  const handleSubmit = async (e) => {
    e.preventDefault()
    setFormError('')
    const next = {}
    if (!email.trim()) next.email = 'Enter your college email.'
    else if (!/^\S+@\S+\.\S+$/.test(email.trim())) next.email = 'Enter a valid email address.'
    if (!password) next.password = 'Enter your password.'
    setErrors(next)
    if (Object.keys(next).length) return

    setSubmitting(true)
    try {
      const u = await login(email.trim(), password)
      toast(`Welcome back, ${u.name.split(' ')[0]}!`, 'success')
      navigate(redirectTarget(u), { replace: true })
    } catch (err) {
      setFormError(getErrorMessage(err, 'Could not log you in. Check your email and password.'))
      setErrors(getFieldErrors(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleDemo = async (role) => {
    setFormError('')
    setDemoLoading(role)
    try {
      const u = await demoLogin(role)
      toast(`Demo ${role} session started as ${u.name}.`, 'success')
      navigate(homeForRole(u), { replace: true })
    } catch (err) {
      setFormError(getErrorMessage(err, 'Demo login failed. Is the backend running?'))
    } finally {
      setDemoLoading(null)
    }
  }

  return (
    <AuthShell
      image="/images/students.jpg"
      badge="Welcome back"
      heading="Hungry? Your student prices are waiting."
      subheading="Log in to pick up where you left off — your pass, points, group carts and favourite kitchens are all here."
    >
      <div className="rounded-[32px] border border-ink-100 bg-white p-6 shadow-card sm:p-8">
        <span className="eyebrow">
          <Sparkles size={13} /> Log in
        </span>
        <h1 className="mt-2 text-[28px] font-extrabold tracking-[-0.03em] text-ink-950">Welcome back to CampusPass</h1>
        <p className="mt-1.5 text-sm font-medium text-ink-500">Use a demo account below or log in with your email.</p>

        {/* Demo quick logins */}
        <div className="mt-6 rounded-3xl bg-ink-50/80 p-3">
          <div className="mb-2 flex items-center justify-between px-1.5">
            <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-500">Judge demo · 1-click logins</p>
            <span className="rounded-full bg-leaf-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-leaf-700">Sandbox</span>
          </div>
          <div className="space-y-2">
            {DEMO_ROLES.map((d) => (
              <button
                key={d.role}
                type="button"
                onClick={() => handleDemo(d.role)}
                disabled={Boolean(demoLoading) || submitting}
                className="group flex w-full items-center gap-3 rounded-2xl border border-ink-100 bg-white p-2.5 text-left transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br text-white shadow-sm', d.accent)}>
                  <d.icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="text-sm font-extrabold text-ink-900">{d.title}</span>
                    <span className="text-[11px] font-bold text-ink-400">· {d.name}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-[11.5px] font-semibold text-ink-500">{d.desc}</span>
                </span>
                {demoLoading === d.role ? (
                  <Spinner size={16} className="mr-1 text-brand-500" />
                ) : (
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-ink-50 text-ink-500 transition group-hover:bg-brand-500 group-hover:text-white">
                    <ArrowRight size={15} />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="my-6 flex items-center gap-3">
          <span className="h-px flex-1 bg-ink-100" />
          <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-ink-400">or log in with email</span>
          <span className="h-px flex-1 bg-ink-100" />
        </div>

        {formError && (
          <div className="mb-4">
            <InlineNote tone="warn">{formError}</InlineNote>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <Input
            label="Email address"
            type="email"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@college.edu"
            error={errors.email}
            autoComplete="email"
          />
          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            error={errors.password}
            autoComplete="current-password"
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="grid h-9 w-9 place-items-center rounded-full text-ink-400 transition hover:bg-ink-100 hover:text-ink-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            }
          />

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-brand-50/70 px-3.5 py-2.5 text-xs font-semibold text-brand-800 ring-1 ring-inset ring-brand-100">
            <span className="inline-flex items-center gap-1.5">
              <KeyRound size={13} /> Demo password: <code className="rounded bg-white px-1.5 py-0.5 font-extrabold">demo1234</code>
            </span>
            <button
              type="button"
              onClick={() => {
                setEmail('aarav@campuspass.in')
                setPassword('demo1234')
              }}
              className="shrink-0 font-extrabold text-brand-700 underline-offset-2 hover:underline"
            >
              Fill student
            </button>
          </div>

          <Button type="submit" size="lg" className="w-full" loading={submitting}>
            Log in <ArrowRight size={17} />
          </Button>
        </form>

        <p className="mt-6 text-center text-sm font-semibold text-ink-500">
          New to CampusPass?{' '}
          <Link to="/register" state={location.state} className="link">
            Create a student account
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
