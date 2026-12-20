import { Link } from 'react-router-dom'
import { ArrowUpRight, GraduationCap, Instagram, Linkedin, Mail, Twitter } from 'lucide-react'
import Logo from './Logo'

const COLUMNS = [
  {
    title: 'For students',
    links: [
      { label: 'Student dashboard', to: '/dashboard' },
      { label: 'Explore restaurants', to: '/explore' },
      { label: 'AI meal planner', to: '/ai-meals' },
      { label: 'Smart group orders', to: '/group-orders' },
      { label: 'CampusPass plans', to: '/campuspass' },
      { label: 'Rewards & leaderboard', to: '/rewards' },
    ],
  },
  {
    title: 'For partners',
    links: [
      { label: 'Restaurant partner hub', to: '/partner' },
      { label: 'List your kitchen', to: '/partner' },
      { label: 'Campus campaigns', to: '/#deals' },
      { label: 'Admin console', to: '/admin' },
      { label: 'Pilot playbook', to: '/#partners' },
    ],
  },
  {
    title: 'The prototype',
    links: [
      { label: 'The problem', to: '/#problem' },
      { label: 'How it works', to: '/#how' },
      { label: 'AI recommender', to: '/#ai' },
      { label: 'Demo accounts', to: '/login' },
      { label: 'Business model', to: '/#impact' },
    ],
  },
]

export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-ink-950 text-ink-300">
      <div className="pointer-events-none absolute -left-24 top-0 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
      <div className="pointer-events-none absolute -right-16 bottom-0 h-80 w-80 rounded-full bg-brand-500/10 blur-3xl" />

      <div className="relative mx-auto max-w-7xl px-4 pb-10 pt-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_2fr]">
          <div>
            <Logo variant="light" to="/" />
            <p className="mt-5 max-w-sm text-sm font-medium leading-relaxed text-ink-400">
              Great food at student prices. One pass for exclusive campus deals, AI meal planning, shared group carts and
              rewards that actually pay for your next craving.
            </p>
            <div className="mt-6 flex items-center gap-2">
              {[Instagram, Twitter, Linkedin, Mail].map((Icon, i) => (
                <span
                  key={i}
                  className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-ink-300"
                  aria-hidden="true"
                >
                  <Icon size={16} />
                </span>
              ))}
            </div>
            <div className="mt-6 inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-xs font-bold text-ink-200">
              <GraduationCap size={16} className="text-brand-400" />
              Built for the Swiggy Food for Thought Challenge 2.0
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {COLUMNS.map((col) => (
              <div key={col.title}>
                <h4 className="text-xs font-extrabold uppercase tracking-[0.18em] text-white">{col.title}</h4>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.to}
                        className="group inline-flex items-center gap-1 text-[13px] font-semibold text-ink-400 transition hover:text-white"
                      >
                        {link.label}
                        <ArrowUpRight size={12} className="opacity-0 transition group-hover:opacity-100" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 rounded-2xl border border-white/10 bg-white/[0.035] p-4 text-[11.5px] font-medium leading-relaxed text-ink-400">
          <span className="font-extrabold text-ink-200">Prototype disclaimer:</span> Swiggy CampusPass is an independent
          concept prototype created for a student business-case competition. It is not affiliated with, endorsed by, or
          integrated with Swiggy&apos;s live services or APIs. Payments, delivery tracking, maps and OTP delivery are
          simulated in demo mode. All restaurants, people, orders and prices shown are fictional sample data.
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs font-semibold text-ink-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} CampusPass · Made with care for hungry students.</p>
          <p className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-leaf-500" />
            Demo mode · Sandbox payments only
          </p>
        </div>
      </div>
    </footer>
  )
}
