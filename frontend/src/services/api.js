import axios from 'axios'

export const TOKEN_KEY = 'campuspass_token'

// "/api" (proxied to Flask locally / served by Flask in Docker) unless a full
// API URL is provided at build time, e.g. GitHub Pages calling the Railway API.
const API_BASE = import.meta.env.VITE_API_URL || '/api'

// Deploy base path: "/" normally, "/Swiggy-Campuspass/" on GitHub Pages.
const ASSET_BASE = import.meta.env.BASE_URL || '/'

// When hosted under a sub-path, prefix "/images/..." paths returned by the API
// (dish, restaurant and order images) so they resolve inside the app folder.
function withAssetBase(value) {
  if (typeof value === 'string') {
    return value.startsWith('/images/') ? `${ASSET_BASE.replace(/\/$/, '')}${value}` : value
  }
  if (Array.isArray(value)) {
    for (let i = 0; i < value.length; i += 1) value[i] = withAssetBase(value[i])
    return value
  }
  if (value && typeof value === 'object') {
    for (const key of Object.keys(value)) value[key] = withAssetBase(value[key])
    return value
  }
  return value
}

const api = axios.create({
  baseURL: API_BASE,
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => {
    if (ASSET_BASE !== '/' && response.data) response.data = withAssetBase(response.data)
    return response
  },
  (error) => {
    const status = error.response?.status
    const url = error.config?.url || ''
    if (status === 401 && !url.includes('/auth/login') && !url.includes('/auth/register') && !url.includes('/auth/demo-login')) {
      window.dispatchEvent(new CustomEvent('campuspass:unauthorized'))
    }
    return Promise.reject(error)
  },
)

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback
  if (error.code === 'ECONNABORTED') return 'The request took too long. Please check that the backend server is running and try again.'
  if (!error.response) {
    return 'Cannot reach the CampusPass server. Make sure the Flask backend is running on port 5000.'
  }
  return error.response.data?.error || error.response.data?.message || fallback
}

export function getFieldErrors(error) {
  return error?.response?.data?.fields || {}
}

export default api
