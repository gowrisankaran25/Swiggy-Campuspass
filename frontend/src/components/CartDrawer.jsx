import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowRight, Minus, Plus, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react'
import { useCart } from '../context/CartContext'
import { useToast } from '../context/ToastContext'
import { cn, inr } from '../lib/utils'
import { buttonCls, EmptyState, Modal, VegMark } from './UI'

export function CartDrawer() {
  const {
    cart, isOpen, closeCart, increment, decrement, removeItem, cartCount, cartSubtotal, clearCart,
  } = useCart()
  const navigate = useNavigate()
  const { toast } = useToast()

  useEffect(() => {
    if (!isOpen) return undefined
    const onKey = (e) => e.key === 'Escape' && closeCart()
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      window.removeEventListener('keydown', onKey)
    }
  }, [isOpen, closeCart])

  if (!isOpen) return null

  const goCheckout = () => {
    closeCart()
    navigate('/checkout')
  }

  return (
    <div className="fixed inset-0 z-[100] flex justify-end" role="dialog" aria-modal="true" aria-label="Your cart">
      <div className="absolute inset-0 animate-fade-in bg-ink-950/50 backdrop-blur-[2px]" onClick={closeCart} />
      <aside className="relative flex h-full w-full max-w-md animate-slide-in-right flex-col bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-ink-100 px-5 py-5">
          <div className="flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-2xl bg-brand-50 text-brand-600">
              <ShoppingBag size={20} />
            </span>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink-900">Your cart</h2>
              <p className="text-xs font-semibold text-ink-500">
                {cart.restaurant ? `${cart.restaurant.name} · ${cartCount} item${cartCount === 1 ? '' : 's'}` : 'Nothing here yet'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeCart}
            className="grid h-9 w-9 place-items-center rounded-full text-ink-500 transition hover:bg-ink-100 hover:text-ink-900"
            aria-label="Close cart"
          >
            <X size={19} />
          </button>
        </div>

        {!cart.items.length || !cart.restaurant ? (
          <div className="flex flex-1 items-center justify-center p-6">
            <EmptyState
              icon={ShoppingBag}
              title="Your cart is feeling light"
              description="Add a dosa, a bowl or a burger from campus favourites and your student savings will show up at checkout."
              action={
                <Link to="/explore" onClick={closeCart} className={buttonCls('primary', 'md')}>
                  Explore restaurants <ArrowRight size={15} />
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="thin-scrollbar flex-1 overflow-y-auto px-5 py-4">
              <div className="mb-4 flex items-center gap-3 rounded-2xl bg-ink-50 p-3">
                <img
                  src={cart.restaurant.image}
                  alt={cart.restaurant.name}
                  className="h-12 w-12 rounded-xl object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-extrabold text-ink-900">{cart.restaurant.name}</p>
                  <p className="truncate text-xs font-semibold text-ink-500">
                    {cart.restaurant.area} · {cart.restaurant.delivery_time} mins
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearCart()
                    toast('Cart cleared.', 'info')
                  }}
                  className="text-xs font-bold text-ink-500 underline-offset-2 hover:text-red-600 hover:underline"
                >
                  Clear
                </button>
              </div>

              <ul className="space-y-3">
                {cart.items.map((item) => (
                  <li key={item.menu_item_id} className="flex gap-3 rounded-2xl border border-ink-100 bg-white p-3">
                    <img src={item.image} alt={item.name} className="h-[68px] w-[68px] shrink-0 rounded-xl object-cover" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <VegMark isVeg={item.is_veg} size="sm" />
                            <p className="truncate text-sm font-bold text-ink-900">{item.name}</p>
                          </div>
                          <p className="mt-0.5 text-xs font-semibold text-ink-500">{inr(item.price)} each</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.menu_item_id)}
                          className="rounded-lg p-1 text-ink-400 transition hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-full border border-ink-200 bg-white">
                          <button
                            type="button"
                            onClick={() => decrement(item.menu_item_id)}
                            className="grid h-8 w-8 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50"
                            aria-label={`Decrease ${item.name}`}
                          >
                            <Minus size={14} strokeWidth={2.8} />
                          </button>
                          <span className="w-7 text-center text-sm font-extrabold">{item.qty}</span>
                          <button
                            type="button"
                            onClick={() => increment(item.menu_item_id)}
                            className="grid h-8 w-8 place-items-center rounded-full text-brand-600 transition hover:bg-brand-50"
                            aria-label={`Increase ${item.name}`}
                          >
                            <Plus size={14} strokeWidth={2.8} />
                          </button>
                        </div>
                        <span className="text-sm font-extrabold text-ink-900">{inr(item.price * item.qty)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-5 rounded-2xl bg-brand-50/70 p-4 ring-1 ring-inset ring-brand-100">
                <div className="flex items-center justify-between text-sm font-bold text-ink-800">
                  <span>Item subtotal</span>
                  <span className="text-base font-extrabold">{inr(cartSubtotal)}</span>
                </div>
                <p className="mt-1.5 flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-brand-800">
                  <Sparkles size={13} className="mt-0.5 shrink-0" />
                  Student deal{cart.restaurant.student_discount_percent ? ` (${cart.restaurant.student_discount_percent}% off)` : ''}, CampusPass
                  savings, coupons, delivery and taxes are calculated at checkout.
                </p>
              </div>
            </div>

            <div className="safe-bottom border-t border-ink-100 bg-white px-5 pb-5 pt-4">
              <button type="button" onClick={goCheckout} className={buttonCls('primary', 'lg', 'w-full')}>
                Proceed to checkout <ArrowRight size={17} />
              </button>
              <p className="mt-2.5 text-center text-[11px] font-semibold text-ink-400">
                Sandbox payment · No real money is charged
              </p>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

export function CartConflictModal() {
  const { pendingConflict, confirmReplace, cancelConflict } = useCart()
  const { toast } = useToast()
  if (!pendingConflict) return null
  const { restaurant: newRest, item } = pendingConflict
  return (
    <Modal
      open
      onClose={cancelConflict}
      title="Start a fresh cart?"
      subtitle="One order, one kitchen — that's how we keep delivery fast and fees low."
      size="sm"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={cancelConflict} className={buttonCls('outline', 'md')}>
            Keep current cart
          </button>
          <button
            type="button"
            onClick={() => {
              confirmReplace()
              toast(`Fresh cart started with ${item.name} from ${newRest.name}.`, 'success')
            }}
            className={buttonCls('primary', 'md')}
          >
            Start fresh cart
          </button>
        </div>
      }
    >
      <div className="flex items-center gap-3 rounded-2xl bg-brand-50/70 p-4 ring-1 ring-inset ring-brand-100">
        <img src={newRest.image} alt={newRest.name} className="h-14 w-14 rounded-xl object-cover" />
        <div className="min-w-0">
          <p className="text-sm font-extrabold text-ink-900">{item.name}</p>
          <p className="text-xs font-semibold text-ink-600">
            from {newRest.name} · {inr(item.price)}
          </p>
        </div>
      </div>
      <p className="mt-4 text-sm font-medium leading-relaxed text-ink-600">
        Your current cart has items from another restaurant. Replacing it will remove those items and add{' '}
        <span className="font-bold text-ink-900">{item.name}</span> instead.
      </p>
    </Modal>
  )
}
