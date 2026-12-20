import { Link } from 'react-router-dom'
import { ArrowLeft, BadgeCheck, BrainCircuit, CreditCard, Sparkles, Star, Users } from 'lucide-react'
import Logo from './Logo'

const HIGHLIGHTS = [
  { icon: BadgeCheck, title: 'Verified student pricing', body: 'Up to 15% off at every campus kitchen, automatically.' },
  { icon: CreditCard, title: 'CampusPass from ₹25/week', body: 'Extra discounts, free delivery and up to 3× reward points.' },
  { icon: BrainCircuit, title: 'CampusAI meal planner', body: 'Budget-first picks with reasons and a 7-day plan.' },
  { icon: Users, title: 'Group orders, split fairly', body: 'One cart, automatic per-head shares and group perks.' },
]

export default function AuthShell({ children, image = '/images/students.jpg', heading, subheading, badge = 'Swiggy CampusPass' }) {
  return (
    <div className="min-h-screen bg-cream lg:grid lg:grid-cols-[1.02fr_1fr]">
      {/* Left brand panel */}
      <aside className="relative hidden overflow-hidden bg-ink-950 lg:flex lg:flex-col lg:justify-between">
        <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        <div className="absolute inset-0 bg-gradient-to-b from-ink-950/70 via-ink-950/75 to-ink-950/95" />
        <div className="pointer-events-none absolute -right-24 top-10 h-80 w-80 rounded-full bg-brand-500/30 blur-3xl" />

        <div className="relative p-10 xl:p-12">
          <Logo variant="light" to="/" />
        </div>

        <div className="relative px-10 pb-10 xl:px-12 xl:pb-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-300 backdrop-blur">
            <Sparkles size={13} /> {badge}
          </span>
          <h2 className="mt-5 max-w-xl text-balance text-4xl font-extrabold leading-[1.08] tracking-[-0.035em] text-white xl:text-[46px]">{heading}</h2>
          <p className="mt-4 max-w-lg text-[15px] font-medium leading-relaxed text-ink-300">{subheading}</p>

          <div className="mt-9 grid max-w-xl gap-3 sm:grid-cols-2">
            {HIGHLIGHTS.map((h) => (
              <div key={h.title} className="rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/20 text-brand-300">
                  <h.icon size={17} />
                </span>
                <p className="mt-3 text-[13.5px] font-extrabold text-white">{h.title}</p>
                <p className="mt-0.5 text-xs font-medium leading-relaxed text-ink-400">{h.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-8 flex items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur">
            <div className="flex -space-x-2">
              {[
                ['AS', '#FC8019'],
                ['DP', '#DB2777'],
                ['RK', '#2563EB'],
              ].map(([ini, col]) => (
                <span key={ini} className="grid h-9 w-9 place-items-center rounded-full text-[10px] font-extrabold text-white ring-2 ring-ink-950" style={{ background: col }}>
                  {ini}
                </span>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 text-amber-400">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star key={i} size={12} fill="currentColor" strokeWidth={0} />
                ))}
              </div>
              <p className="mt-0.5 text-xs font-semibold text-ink-300">Loved by hungry students across 8 campus kitchens</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Right form panel */}
      <main className="flex min-h-screen flex-col">
        <div className="flex items-center justify-between px-4 py-4 sm:px-8">
          <div className="lg:hidden">
            <Logo to="/" size={36} />
          </div>
          <Link to="/" className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-bold text-ink-500 transition hover:bg-white hover:text-ink-900">
            <ArrowLeft size={15} /> Back to home
          </Link>
        </div>
        <div className="flex flex-1 items-start justify-center px-4 pb-12 pt-2 sm:items-center sm:px-8 sm:pt-0">
          <div className="w-full max-w-[460px] animate-fade-up">{children}</div>
        </div>
        <p className="px-6 pb-6 text-center text-[11px] font-semibold text-ink-400">
          Prototype for the Swiggy Food for Thought Challenge 2.0 · Not integrated with Swiggy’s live services
        </p>
      </main>
    </div>
  )
}
