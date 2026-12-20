import { useEffect, useState } from 'react'
import api from '../services/api'

const FALLBACK_META = {
  colleges: [
    { name: 'Anna University', campus: 'Guindy Campus, Chennai', city: 'Chennai', short: 'Anna University' },
    { name: 'IIT Madras', campus: 'IIT Campus, Chennai', city: 'Chennai', short: 'IIT Madras' },
    { name: 'VIT', campus: 'Vellore Campus', city: 'Vellore', short: 'VIT Vellore' },
    { name: 'SRM Institute of Science & Technology', campus: 'Kattankulathur Campus', city: 'Chennai', short: 'SRM KTR' },
    { name: 'Christ University', campus: 'Central Campus, Bengaluru', city: 'Bengaluru', short: 'Christ University' },
    { name: 'BITS Pilani', campus: 'Hyderabad Campus', city: 'Hyderabad', short: 'BITS Hyderabad' },
    { name: 'NIT Tiruchirappalli', campus: 'Main Campus', city: 'Tiruchirappalli', short: 'NIT Trichy' },
    { name: 'Delhi University', campus: 'North Campus', city: 'New Delhi', short: 'Delhi University' },
  ],
  cuisines: ['South Indian', 'North Indian', 'Burgers', 'Pizza', 'Healthy', 'Chinese', 'Rolls', 'Cafe', 'Biryani', 'Desserts'],
  diet_options: ['any', 'veg', 'vegan', 'egg', 'non_veg'],
  meal_types: ['breakfast', 'lunch', 'snacks', 'dinner'],
  ai_goals: [
    { id: 'value', label: 'Best value' },
    { id: 'high_protein', label: 'High protein' },
    { id: 'healthy', label: 'Healthy & light' },
    { id: 'light', label: 'Light on calories' },
    { id: 'comfort', label: 'Comfort food' },
  ],
  demo_mode: true,
  demo_accounts: [
    { role: 'student', label: 'Aarav Sharma · Student', email: 'aarav@campuspass.in', password: 'demo1234' },
    { role: 'partner', label: 'Madras Tiffin House · Partner', email: 'partner@campuspass.in', password: 'demo1234' },
    { role: 'admin', label: 'CampusPass Ops · Admin', email: 'admin@campuspass.in', password: 'demo1234' },
  ],
  integration_notice:
    "CampusPass is an independent prototype built for the Swiggy Food for Thought Challenge 2.0. It is not integrated with Swiggy's live services; payments, delivery tracking and maps are simulated.",
}

let cache = null
let inflight = null

export async function loadMeta() {
  if (cache) return cache
  if (!inflight) {
    inflight = api
      .get('/meta')
      .then((res) => {
        cache = { ...FALLBACK_META, ...res.data }
        return cache
      })
      .catch(() => ({ ...FALLBACK_META, offlineFallback: true }))
      .finally(() => {
        inflight = null
      })
  }
  return inflight
}

export function useMeta() {
  const [meta, setMeta] = useState(cache || FALLBACK_META)
  const [loading, setLoading] = useState(!cache)

  useEffect(() => {
    let mounted = true
    loadMeta().then((data) => {
      if (mounted) {
        setMeta(data)
        setLoading(false)
      }
    })
    return () => {
      mounted = false
    }
  }, [])

  return { meta, loading }
}

export { FALLBACK_META }
