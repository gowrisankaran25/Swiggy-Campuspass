import axios from 'axios'

export const TOKEN_KEY = 'campuspass_token'

const api = axios.create({
  baseURL: '/api',
  timeout: 25000,
  headers: { 'Content-Type': 'application/json' },
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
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
