import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Menu, X } from 'lucide-react'
import Logo from './Logo'
import { buttonCls } from './UI'
import { useAuth, homeForRole } from '../context/AuthContext'
import { cn } from '../lib/utils'

const LINKS = [
  { label: 'Explore', to: '/explore' },
  { label: 'CampusPass', to: '/#campuspass' },
  { label: 'Why CampusPass', to: '/#why' },
  { label: 'AI Meal Planner', to: '/#ai' },
  { label: 'For Restaurants', to: '/#partners' },
]

export default function Navbar({ transparent = false }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const { user } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const handleAnchor = (e, to) => {
    if (to.startsWith('/#')) {
      e.preventDefault()
      const id = to.slice(2)
      if (location.pathname === '/') {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        window.history.replaceState(null, '', to)
      } else {
        navigate('/' + '#' + id)
      }
      setOpen(false)
    }
  }

  return (
    <header
      className={cn(
        'sticky top-0 z-50 transition-all duration-300',
        transparent && !scrolled && location.pathname === '/'
          ? 'bg-transparent'
          : 'border-b border-ink-900/[0.06] bg-cream/85 backdrop-blur-xl',
        scrolled && 'shadow-[0_8px_30px_-18px_rgba(28,25,23,0.25)]',
      )}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo to="/" />

        <nav className="hidden items-center gap-1 lg:flex">
          {LINKS.map((link) => (
            <Link
              key={link.label}
              to={link.to}
              onClick={(e) => handleAnchor(e, link.to)}
              className="rounded-full px-3.5 py-2 text-[13.5px] font-bold text-ink-600 transition hover:bg-white hover:text-ink-900"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-2 sm:flex">
          {user ? (
            <>
              <span className="hidden text-xs font-bold text-ink-500 xl:inline">Hi, {user.name.split(' ')[0]}</span>
              <Link to={homeForRole(user)} className={buttonCls('primary', 'md')}>
                Open dashboard <ArrowRight size={15} />
              </Link>
            </>
          ) : (
            <>
              <Link to="/login" className={buttonCls('ghost', 'md')}>
                Log in
              </Link>
              <Link to="/register" className={buttonCls('primary', 'md')}>
                Get CampusPass <ArrowRight size={15} />
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          className="grid h-10 w-10 place-items-center rounded-full text-ink-800 transition hover:bg-white sm:hidden"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </div>

      {open && (
        <div className="animate-fade-in border-t border-ink-100 bg-white px-4 pb-5 pt-3 shadow-card-hover sm:hidden">
          <div className="flex flex-col">
            {LINKS.map((link) => (
              <Link
                key={link.label}
                to={link.to}
                onClick={(e) => handleAnchor(e, link.to)}
                className="rounded-xl px-3 py-3 text-sm font-bold text-ink-700 transition hover:bg-brand-50 hover:text-brand-700"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-ink-100 pt-4">
            {user ? (
              <Link to={homeForRole(user)} className={buttonCls('primary', 'md', 'col-span-2')}>
                Open dashboard <ArrowRight size={15} />
              </Link>
            ) : (
              <>
                <Link to="/login" className={buttonCls('outline', 'md')}>
                  Log in
                </Link>
                <Link to="/register" className={buttonCls('primary', 'md')}>
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
