import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'

import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import Verify from './pages/Verify'
import Dashboard from './pages/Dashboard'
import Explore from './pages/Explore'
import RestaurantDetail from './pages/RestaurantDetail'
import Checkout from './pages/Checkout'
import CampusPass from './pages/CampusPass'
import AiMeals from './pages/AiMeals'
import GroupOrders from './pages/GroupOrders'
import GroupOrderDetail from './pages/GroupOrderDetail'
import Rewards from './pages/Rewards'
import Orders from './pages/Orders'
import Profile from './pages/Profile'
import PartnerDashboard from './pages/PartnerDashboard'
import AdminDashboard from './pages/AdminDashboard'
import NotFound from './pages/NotFound'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Public */}
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* Student onboarding (verification pending allowed) */}
        <Route element={<ProtectedRoute allowedRoles={['student']} allowUnverified />}>
          <Route path="/verify" element={<Verify />} />
        </Route>

        {/* Student app */}
        <Route element={<ProtectedRoute allowedRoles={['student']} />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/restaurants/:id" element={<RestaurantDetail />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/campuspass" element={<CampusPass />} />
            <Route path="/ai-meals" element={<AiMeals />} />
            <Route path="/group-orders" element={<GroupOrders />} />
            <Route path="/group-orders/:id" element={<GroupOrderDetail />} />
            <Route path="/rewards" element={<Rewards />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/home" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Route>

        {/* Partner workspace */}
        <Route element={<ProtectedRoute allowedRoles={['partner']} />}>
          <Route element={<AppLayout />}>
            <Route path="/partner" element={<PartnerDashboard />} />
            <Route path="/partner/:rest" element={<Navigate to="/partner" replace />} />
          </Route>
        </Route>

        {/* Admin console */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route element={<AppLayout />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/:rest" element={<Navigate to="/admin" replace />} />
          </Route>
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}
