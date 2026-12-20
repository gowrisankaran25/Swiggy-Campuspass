import { useEffect, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import {
  ArrowRight,
  BadgeCheck,
  GraduationCap,
  Hash,
  KeyRound,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import AuthShell from '../components/AuthShell'
import { Button, InlineNote, Input } from '../components/UI'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import api, { getErrorMessage } from '../services/api'
import { cn } from '../lib/utils'

export default function Verify() {
  const { user, verify, refresh, loading: bootLoading } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [method, setMethod] = useState('otp')
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [studentId, setStudentId] = useState(user?.student_id || '')
  const [demoOtp, setDemoOtp] = useState(() => sessionStorage.getItem('campuspass_demo_otp') || '')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [resending, setResending] = useState(false)
  const inputsRef = useRef([])

  useEffect(() => {
    if (!bootLoading && !user) navigate('/login', { replace: true })
    else if (!bootLoading && user && user.role !== 'student') navigate(user.role === 'partner' ? '/partner' : '/admin', { replace: true })
    else if (!bootLoading && user?.is_verified) navigate('/dashboard', { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, bootLoading])

  useEffect(() => {
    if (user?.student_id) setStudentId(user.student_id)
  }, [user?.student_id])

  const setDigit = (idx, val) => {
    const clean = val.replace(/\D/g, '')
    setError('')
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('')
      const next = [...digits]
      chars.forEach((c, i) => {
        if (idx + i < 6) next[idx + i] = c
      })
      setDigits(next)
      inputsRef.current[Math.min(5, idx + chars.length)]?.focus()
      return
    }
    const next = [...digits]
    next[idx] = clean
    setDigits(next)
    if (clean && idx < 5) inputsRef.current[idx + 1]?.focus()
  }

  const onKeyDown = (idx, e) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputsRef.current[idx - 1]?.focus()
    }
    if (e.key === 'ArrowLeft' && idx > 0) inputsRef.current[idx - 1]?.focus()
    if (e.key === 'ArrowRight' && idx < 5) inputsRef.current[idx + 1]?.focus()
  }

  const handleResend = async () => {
    setResending(true)
    setError('')
    try {
      const { data } = await api.post('/auth/resend-otp')
      setDemoOtp(data.demo_otp || '')
      sessionStorage.setItem('campuspass_demo_otp', data.demo_otp || '')
      setDigits(['', '', '', '', '', ''])
      setInfo(data.message || 'A new OTP has been sent.')
      toast('New demo OTP generated.', 'success')
      inputsRef.current[0]?.focus()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setResending(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    let payload
    if (method === 'otp') {
      const otp = digits.join('')
      if (otp.length !== 6) {
        setError('Enter the full 6-digit OTP.')
        return
      }
      payload = { method: 'otp', otp }
    } else {
      if (studentId.trim().length < 6) {
        setError('Enter a valid student ID (at least 6 letters or numbers).')
        return
      }
      payload = { method: 'student_id', student_id: studentId.trim() }
    }
    setSubmitting(true)
    try {
      const data = await verify(payload)
      sessionStorage.removeItem('campuspass_demo_otp')
      await refresh()
      toast(data.message || 'Student status verified!', 'success', { duration: 5000 })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(getErrorMessage(err, 'Verification failed. Please try again.'))
    } finally {
      setSubmitting(false)
    }
  }

  const fillDemoOtp = () => {
    if (!demoOtp) return
    setDigits(demoOtp.split('').slice(0, 6))
    setError('')
    inputsRef.current[5]?.focus()
  }

  return (
    <AuthShell
      image="/images/campus.jpg"
      badge="Student verification"
      heading="One quick check. A whole year of student prices."
      subheading="We verify that you're a real student so partner kitchens can confidently offer campus-only pricing. It takes less than a minute."
    >
      <div className="rounded-[32px] border border-ink-100 bg-white p-6 shadow-card sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <ShieldCheck size={24} />
          </span>
          <div>
            <h1 className="text-[24px] font-extrabold leading-tight tracking-[-0.03em] text-ink-950">Verify your student status</h1>
            <p className="text-sm font-medium text-ink-500">
              Hi {user?.name?.split(' ')[0] || 'there'} · {user?.email}
            </p>
          </div>
        </div>

        <div className="mt-5 flex items-center gap-2 rounded-2xl bg-leaf-50 px-3.5 py-3 text-xs font-bold text-leaf-700 ring-1 ring-inset ring-leaf-100">
          <Sparkles size={15} className="shrink-0" />
          Get 100 welcome points + 50 extra if you joined with a referral code.
        </div>

        {/* Method tabs */}
        <div className="mt-6 grid grid-cols-2 gap-1.5 rounded-2xl bg-ink-50 p-1.5">
          {[
            { id: 'otp', label: 'College email OTP', icon: MailCheck },
            { id: 'id', label: 'Student ID', icon: Hash },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setMethod(t.id)
                setError('')
                setInfo('')
              }}
              className={cn(
                'inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-extrabold transition',
                method === t.id ? 'bg-white text-ink-900 shadow-sm' : 'text-ink-500 hover:text-ink-800',
              )}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4">
            <InlineNote tone="warn">{error}</InlineNote>
          </div>
        )}
        {info && !error && (
          <div className="mt-4">
            <InlineNote tone="success">{info}</InlineNote>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5">
          {method === 'otp' ? (
            <>
              <p className="text-[13px] font-semibold leading-relaxed text-ink-600">
                We’ve sent a 6-digit code to your college email. In this prototype, the OTP is shown below instead of being emailed.
              </p>

              {demoOtp ? (
                <div className="mt-4 rounded-3xl border border-dashed border-brand-300 bg-brand-50/70 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[10.5px] font-extrabold uppercase tracking-[0.16em] text-brand-700">Demo OTP · sandbox</p>
                      <p className="mt-1 font-display text-[32px] font-semibold leading-none tracking-[0.28em] text-ink-950">{demoOtp}</p>
                    </div>
                    <button
                      type="button"
                      onClick={fillDemoOtp}
                      className="shrink-0 rounded-full bg-white px-4 py-2.5 text-xs font-extrabold text-brand-700 shadow-sm ring-1 ring-inset ring-brand-200 transition hover:bg-brand-500 hover:text-white"
                    >
                      Auto-fill code
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  <InlineNote>
                    Didn’t get a code? Use <span className="font-extrabold">Resend OTP</span> below and the demo code will appear here.
                  </InlineNote>
                </div>
              )}

              <div className="mt-5 flex justify-between gap-2" onPaste={(e) => {
                const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
                if (text) {
                  e.preventDefault()
                  setDigits(text.split('').concat(Array(6 - text.length).fill('')))
                }
              }}>
                {digits.map((d, i) => (
                  <input
                    key={i}
                    ref={(el) => (inputsRef.current[i] = el)}
                    value={d}
                    onChange={(e) => setDigit(i, e.target.value)}
                    onKeyDown={(e) => onKeyDown(i, e)}
                    inputMode="numeric"
                    maxLength={1}
                    aria-label={`OTP digit ${i + 1}`}
                    className="h-14 w-full min-w-0 rounded-2xl border border-ink-200 bg-white text-center text-2xl font-extrabold text-ink-900 transition focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100"
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={handleResend}
                disabled={resending}
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-600 transition hover:text-brand-700 disabled:opacity-50"
              >
                <RefreshCw size={13} className={cn(resending && 'animate-spin')} /> Resend OTP
              </button>
            </>
          ) : (
            <>
              <p className="text-[13px] font-semibold leading-relaxed text-ink-600">
                Enter your college ID card number. During the pilot, IDs are cross-checked against the campus registry (simulated instantly in this demo).
              </p>
              <div className="mt-4">
                <Input
                  label="Student ID number"
                  icon={GraduationCap}
                  placeholder="e.g. AU2024CS1042"
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value.toUpperCase())
                    setError('')
                  }}
                  hint="At least 6 letters/numbers. Letters, digits, / and - are accepted."
                />
              </div>
              <div className="mt-4 rounded-2xl bg-ink-50 px-3.5 py-2.5 text-xs font-semibold text-ink-500">
                <KeyRound size={13} className="mr-1 inline" /> Demo tip: any valid-looking ID is accepted instantly.
              </div>
            </>
          )}

          <Button type="submit" size="lg" className="mt-6 w-full" loading={submitting}>
            <BadgeCheck size={18} /> Verify me & claim 100 points
          </Button>
        </form>

        <div className="mt-5 flex items-center justify-between gap-2 text-xs font-semibold text-ink-400">
          <Link to="/" className="hover:text-ink-700">
            ← Back to home
          </Link>
          <span className="inline-flex items-center gap-1 font-bold text-ink-400">
            <Sparkles size={12} className="text-brand-400" /> Demo mode: verification is instant
          </span>
        </div>
      </div>
    </AuthShell>
  )
}
