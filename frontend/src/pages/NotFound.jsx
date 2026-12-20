import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Compass, Home, Search, UtensilsCrossed } from 'lucide-react'
import Logo from '../components/Logo'
import { Button } from '../components/UI'
import { useAuth, homeForRole } from '../context/AuthContext'

export default function NotFound() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const home = user ? homeForRole(user) : '/'

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-cream">
      <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-brand-200/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-amber-200/40 blur-3xl" />

      <header className="relative flex items-center justify-between px-5 py-5 sm:px-8">
        <Logo to="/" />
        <Link to={home} className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-bold text-ink-500 transition hover:bg-white hover:text-ink-900">
          <ArrowLeft size={15} /> {user ? 'Back to your dashboard' : 'Back to home'}
        </Link>
      </header>

      <main className="relative flex flex-1 items-center justify-center px-5 pb-16 pt-6 sm:px-8">
        <div className="w-full max-w-xl text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-brand-600 shadow-soft ring-1 ring-inset ring-brand-100">
            <UtensilsCrossed size={13} /> Error 404
          </span>
          <p className="mt-6 font-display text-[96px] font-semibold leading-none tracking-[-0.04em] text-ink-950 sm:text-[128px]">
            4<span className="text-brand-500">0</span>4
          </p>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-950 sm:text-3xl">This plate isn’t on the menu</h1>
          <p className="mx-auto mt-3 max-w-md text-sm font-medium leading-relaxed text-ink-500">
            The page you’re looking for may have been moved, or the link is a little undercooked. Let’s get you back to something delicious.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-2.5 sm:flex-row">
            <Link to={home} className="w-full sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto">
                <Home size={17} /> {user ? 'Go to dashboard' : 'Back to home'}
              </Button>
            </Link>
            {user?.role === 'student' ? (
              <Link to="/explore" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  <Compass size={17} /> Explore kitchens
                </Button>
              </Link>
            ) : (
              <Button size="lg" variant="outline" className="w-full sm:w-auto" onClick={() => navigate(-1)}>
                <ArrowLeft size={17} /> Go back
              </Button>
            )}
          </div>

          <div className="mx-auto mt-10 grid max-w-lg gap-2.5 text-left sm:grid-cols-3">
            {(user?.role === 'student'
              ? [
                  { label: 'Explore kitchens', to: '/explore', icon: Compass },
                  { label: 'AI Meal Planner', to: '/ai-meals', icon: Search },
                  { label: 'My orders', to: '/orders', icon: Home },
                ]
              : [
                  { label: 'Home', to: '/', icon: Home },
                  { label: 'Sign in', to: '/login', icon: ArrowLeft },
                  { label: 'Explore kitchens', to: '/explore', icon: Compass },
                ]
            ).map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-2 rounded-2xl border border-ink-100 bg-white px-3.5 py-3 text-[12.5px] font-extrabold text-ink-700 shadow-soft transition hover:-translate-y-0.5 hover:border-brand-200 hover:text-brand-700 hover:shadow-card"
              >
                <item.icon size={15} className="text-brand-500" /> {item.label}
              </Link>
            ))}
          </div>
        </div>
      </main>

      <footer className="relative px-6 pb-6 text-center text-[11px] font-semibold text-ink-400">
        Swiggy CampusPass prototype · Not affiliated with or integrated into Swiggy’s live services
      </footer>
    </div>
  )
}
