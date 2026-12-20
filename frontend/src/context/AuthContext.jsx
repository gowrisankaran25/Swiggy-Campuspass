import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import api, { TOKEN_KEY } from '../services/api'

const AuthContext = createContext(null)

export function homeForRole(user) {
  if (!user) return '/login'
  if (user.role === 'partner') return '/partner'
  if (user.role === 'admin') return '/admin'
  return user.is_verified ? '/dashboard' : '/verify'
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [subscription, setSubscription] = useState(null)
  const [unread, setUnread] = useState(0)
  const [loading, setLoading] = useState(true)

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
    setSubscription(null)
    setUnread(0)
  }, [])

  const refresh = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY)
    if (!token) {
      setUser(null)
      setSubscription(null)
      return null
    }
    try {
      const { data } = await api.get('/auth/me')
      setUser(data.user)
      setSubscription(data.subscription || null)
      setUnread(data.unread_notifications || 0)
      return data.user
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        clearSession()
      }
      return null
    }
  }, [clearSession])

  useEffect(() => {
    let active = true
    ;(async () => {
      await refresh()
      if (active) setLoading(false)
    })()
    const onUnauthorized = () => clearSession()
    window.addEventListener('campuspass:unauthorized', onUnauthorized)
    return () => {
      active = false
      window.removeEventListener('campuspass:unauthorized', onUnauthorized)
    }
  }, [refresh, clearSession])

  const adoptSession = useCallback(async (data) => {
    if (data.token) localStorage.setItem(TOKEN_KEY, data.token)
    setUser(data.user)
    if (data.subscription !== undefined) setSubscription(data.subscription)
    // Pull subscription + notification counts (login response is intentionally light).
    await refresh()
    return data.user
  }, [refresh])

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password })
    return adoptSession(data)
  }, [adoptSession])

  const demoLogin = useCallback(async (role) => {
    const { data } = await api.post('/auth/demo-login', { role })
    return adoptSession(data)
  }, [adoptSession])

  const register = useCallback(async (payload) => {
    const { data } = await api.post('/auth/register', payload)
    localStorage.setItem(TOKEN_KEY, data.token)
    setUser(data.user)
    setSubscription(null)
    setUnread(1)
    return data
  }, [])

  const verify = useCallback(async (payload) => {
    const { data } = await api.post('/auth/verify', payload)
    setUser(data.user)
    if (data.subscription !== undefined) setSubscription(data.subscription)
    return data
  }, [])

  const updateProfile = useCallback(async (payload) => {
    const { data } = await api.put('/auth/profile', payload)
    setUser(data.user)
    return data
  }, [])

  const logout = useCallback(() => {
    clearSession()
  }, [clearSession])

  const value = useMemo(() => ({
    user,
    subscription,
    unread,
    loading,
    isAuthenticated: Boolean(user),
    login,
    demoLogin,
    register,
    verify,
    updateProfile,
    logout,
    refresh,
    setSubscription,
    setUser,
    setUnread,
  }), [user, subscription, unread, loading, login, demoLogin, register, verify, updateProfile, logout, refresh])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
