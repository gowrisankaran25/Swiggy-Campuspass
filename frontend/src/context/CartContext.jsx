import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'

const CartContext = createContext(null)
const CART_KEY = 'campuspass_cart'

const EMPTY_CART = { restaurant: null, items: [] }

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY)
    if (!raw) return EMPTY_CART
    const parsed = JSON.parse(raw)
    if (!parsed || !parsed.restaurant || !Array.isArray(parsed.items) || parsed.items.length === 0) {
      return EMPTY_CART
    }
    return parsed
  } catch {
    return EMPTY_CART
  }
}

function normalizeRestaurant(restaurant) {
  return {
    id: restaurant.id ?? restaurant.restaurant_id,
    name: restaurant.name ?? restaurant.restaurant_name,
    image: restaurant.image ?? restaurant.restaurant_image ?? '/images/rest-1.jpg',
    area: restaurant.area ?? restaurant.restaurant_area ?? '',
    cuisine: restaurant.cuisine ?? restaurant.cuisines?.join(', ') ?? '',
    delivery_time: restaurant.delivery_time ?? 30,
    delivery_fee: restaurant.delivery_fee ?? 29,
    student_discount_percent: restaurant.student_discount_percent ?? 10,
  }
}

function normalizeItem(item, qty = 1) {
  return {
    menu_item_id: item.menu_item_id ?? item.id,
    name: item.name,
    price: item.price,
    image: item.image,
    is_veg: item.is_veg !== false,
    qty,
  }
}

export function CartProvider({ children }) {
  const { user, loading } = useAuth()
  const [cart, setCart] = useState(loadCart)
  const [isOpen, setIsOpen] = useState(false)
  const [pendingConflict, setPendingConflict] = useState(null)
  const lastUserIdRef = useRef(undefined)

  useEffect(() => {
    try {
      if (cart.restaurant && cart.items.length) {
        localStorage.setItem(CART_KEY, JSON.stringify(cart))
      } else {
        localStorage.removeItem(CART_KEY)
      }
    } catch {
      // Storage can be unavailable in private mode — cart still works in memory.
    }
  }, [cart])

  // Clear the cart whenever the signed-in account changes (login/logout/switch).
  useEffect(() => {
    if (loading) return
    const current = user?.id ?? null
    if (lastUserIdRef.current === undefined) {
      lastUserIdRef.current = current
      return
    }
    if (lastUserIdRef.current !== current) {
      lastUserIdRef.current = current
      setCart(EMPTY_CART)
      setPendingConflict(null)
      setIsOpen(false)
    }
  }, [user, loading])

  const addItem = useCallback((restaurant, item, qty = 1) => {
    const normRest = normalizeRestaurant(restaurant)
    const normItem = normalizeItem(item, qty)
    if (cart.restaurant && cart.items.length && cart.restaurant.id !== normRest.id) {
      setPendingConflict({ restaurant: normRest, item: normItem })
      return 'conflict'
    }
    const existing = cart.items.find((i) => i.menu_item_id === normItem.menu_item_id)
    setCart((prev) => {
      if (prev.restaurant && prev.items.length && prev.restaurant.id !== normRest.id) return prev
      const current = prev.items.find((i) => i.menu_item_id === normItem.menu_item_id)
      const items = current
        ? prev.items.map((i) =>
            i.menu_item_id === normItem.menu_item_id ? { ...i, qty: Math.min(20, i.qty + qty) } : i,
          )
        : [...prev.items, normItem]
      return { restaurant: normRest, items }
    })
    return existing ? 'updated' : 'added'
  }, [cart])

  const confirmReplace = useCallback(() => {
    setPendingConflict((pending) => {
      if (pending) {
        setCart({ restaurant: pending.restaurant, items: [pending.item] })
      }
      return null
    })
  }, [])

  const cancelConflict = useCallback(() => setPendingConflict(null), [])

  const setQty = useCallback((menuItemId, qty) => {
    setCart((prev) => {
      const items = qty <= 0
        ? prev.items.filter((i) => i.menu_item_id !== menuItemId)
        : prev.items.map((i) => (i.menu_item_id === menuItemId ? { ...i, qty: Math.min(20, qty) } : i))
      if (!items.length) return EMPTY_CART
      return { ...prev, items }
    })
  }, [])

  const increment = useCallback((menuItemId) => {
    setCart((prev) => ({
      ...prev,
      items: prev.items.map((i) =>
        i.menu_item_id === menuItemId ? { ...i, qty: Math.min(20, i.qty + 1) } : i,
      ),
    }))
  }, [])

  const decrement = useCallback((menuItemId) => {
    setCart((prev) => {
      const items = prev.items
        .map((i) => (i.menu_item_id === menuItemId ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0)
      if (!items.length) return EMPTY_CART
      return { ...prev, items }
    })
  }, [])

  const removeItem = useCallback((menuItemId) => {
    setCart((prev) => {
      const items = prev.items.filter((i) => i.menu_item_id !== menuItemId)
      if (!items.length) return EMPTY_CART
      return { ...prev, items }
    })
  }, [])

  const replaceCart = useCallback((restaurant, items) => {
    const normRest = normalizeRestaurant(restaurant)
    const normalized = (items || [])
      .filter((i) => i.menu_item_id)
      .map((i) => normalizeItem(i, i.qty || 1))
    if (!normalized.length) return false
    setCart({ restaurant: normRest, items: normalized })
    setPendingConflict(null)
    return true
  }, [])

  const clearCart = useCallback(() => {
    setCart(EMPTY_CART)
    setPendingConflict(null)
  }, [])

  const cartCount = useMemo(() => cart.items.reduce((sum, i) => sum + i.qty, 0), [cart.items])
  const cartSubtotal = useMemo(() => cart.items.reduce((sum, i) => sum + i.price * i.qty, 0), [cart.items])

  const value = useMemo(() => ({
    cart,
    isOpen,
    openCart: () => setIsOpen(true),
    closeCart: () => setIsOpen(false),
    addItem,
    increment,
    decrement,
    removeItem,
    setQty,
    clearCart,
    replaceCart,
    cartCount,
    cartSubtotal,
    pendingConflict,
    confirmReplace,
    cancelConflict,
  }), [cart, isOpen, addItem, increment, decrement, removeItem, setQty, clearCart, replaceCart, cartCount, cartSubtotal, pendingConflict, confirmReplace, cancelConflict])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
