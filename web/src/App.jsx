import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertTriangle, KeyRound, RefreshCw, ShieldAlert } from 'lucide-react'
import { AuthError, apiFetch } from './api'
import { API_URL } from './config'
import LoginPage from './pages/LoginPage'
import Navigation from './components/Navigation'
import Dashboard from './components/Dashboard'
import FindParking from './components/FindParking'
import ParkingLocationManager from './components/ParkingLocationManager'
import ParkingSlotManager from './components/ParkingSlotManager'
import ReservationManager from './components/ReservationManager'
import MyReservations from './components/MyReservations'
import Payment from './components/Payment'
import ReservationConfirmation from './components/ReservationConfirmation'
import OccupancyMonitoring from './components/OccupancyMonitoring'
import Profile from './components/Profile'
import AIWidget from './components/AIWidget'

const KNOWN_PAGES = [
  'dashboard',
  'locations',
  'slots',
  'reservations',
  'payment',
  'confirmation',
  'my-reservations',
  'occupancy',
  'find-parking',
  'profile',
]

const ADMIN_ONLY_PAGES = ['locations', 'slots', 'occupancy']
const CLIENT_ONLY_PAGES = [
  'find-parking',
  'my-reservations',
  'payment',
  'confirmation',
]

function App() {
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('onpark_theme')
    return saved === 'dark' ? 'dark' : 'light'
  })

  const [token, setToken] = useState(
    () => localStorage.getItem('token') || ''
  )
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('onpark_user')
      return saved ? JSON.parse(saved) : null
    } catch {
      return null
    }
  })
  const [verifiedToken, setVerifiedToken] = useState('')

  const [reloadTick, setReloadTick] = useState(0)
  const [workspaceState, setWorkspaceState] = useState({
    key: '',
    locations: [],
    reservations: [],
    error: '',
  })
  const [slowForKey, setSlowForKey] = useState('')

  // Contextual navigation state
  const [selectedSlotLocationId, setSelectedSlotLocationId] = useState(null)
  const [bookingDraft, setBookingDraft] = useState(null)
  const [selectedPaymentReservationId, setSelectedPaymentReservationId] =
    useState(null)
  const [confirmedReservationId, setConfirmedReservationId] = useState(null)

  const location = useLocation()
  const navigate = useNavigate()
  const currentPage = location.pathname.replace(/^\//, '')

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('onpark_theme', theme)
  }, [theme])

  function toggleTheme() {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
  }

  const clearAuthAndRedirect = useCallback(() => {
    localStorage.removeItem('token')
    localStorage.removeItem('onpark_user')
    setToken('')
    setVerifiedToken('')
    setCurrentUser(null)
    setWorkspaceState({ key: '', locations: [], reservations: [], error: '' })
    navigate('/dashboard', { replace: true })
  }, [navigate])

  const isVerifyingAuth = Boolean(token) && verifiedToken !== token

  // Verify stored token on startup
  useEffect(() => {
    if (!token || verifiedToken === token) return
    let active = true

    apiFetch('/api/auth/me', { token })
      .then((data) => {
        if (!active) return
        setCurrentUser(data.user)
        localStorage.setItem('onpark_user', JSON.stringify(data.user))
        setVerifiedToken(token)
      })
      .catch(() => {
        if (active) clearAuthAndRedirect()
      })

    return () => {
      active = false
    }
  }, [token, verifiedToken, clearAuthAndRedirect])

  const workspaceKey =
    token && currentUser && !isVerifyingAuth
      ? `${token}:${currentUser.role}:${reloadTick}`
      : ''

  useEffect(() => {
    if (!workspaceKey || !currentUser) return
    let active = true

    const reservationsPath =
      currentUser.role === 'admin'
        ? '/api/reservations'
        : '/api/reservations/my'

    Promise.all([
      apiFetch('/api/parking-locations', { token }),
      apiFetch(reservationsPath, { token }),
    ])
      .then(([locationsRes, reservationsRes]) => {
        if (!active) return
        setWorkspaceState({
          key: workspaceKey,
          locations: locationsRes,
          reservations: reservationsRes,
          error: '',
        })
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof AuthError) {
          clearAuthAndRedirect()
          return
        }
        setWorkspaceState((prev) => ({
          key: workspaceKey,
          locations: prev.locations,
          reservations: prev.reservations,
          error:
            err.message === 'Failed to fetch'
              ? `Cannot connect to backend API (${API_URL || 'VITE_API_URL not set'}).`
              : err.message || 'Failed to load workspace data.',
        }))
      })

    return () => {
      active = false
    }
  }, [workspaceKey, currentUser, token, clearAuthAndRedirect])

  const isLoadingData =
    Boolean(workspaceKey) && workspaceState.key !== workspaceKey
  const parkingData = workspaceState.locations
  const reservationData = workspaceState.reservations
  const dataError = workspaceState.error

  useEffect(() => {
    if (!isLoadingData || !workspaceKey) return
    const timer = setTimeout(() => setSlowForKey(workspaceKey), 4000)
    return () => clearTimeout(timer)
  }, [isLoadingData, workspaceKey])

  const isSlowServer = isLoadingData && slowForKey === workspaceKey

  useEffect(() => {
    if (currentUser && currentPage === '') {
      navigate('/dashboard', { replace: true })
    }
  }, [currentUser, currentPage, navigate])

  const refreshWorkspace = useCallback(() => {
    setReloadTick((t) => t + 1)
  }, [])

  function handleLoginSuccess(user, newToken) {
    setCurrentUser(user)
    setToken(newToken)
    setVerifiedToken(newToken)
    navigate('/dashboard')
  }

  function handleUserUpdated(updatedUser) {
    setCurrentUser(updatedUser)
    localStorage.setItem('onpark_user', JSON.stringify(updatedUser))
  }

  function onNavigatePage(page, context = {}) {
    if (context.locationId) {
      setBookingDraft({
        locationId: context.locationId,
        slotId: context.slotId || '',
        vehicleType: context.vehicleType || 'mobil',
      })
    }
    if (context.reservationId) {
      setSelectedPaymentReservationId(context.reservationId)
      setConfirmedReservationId(context.reservationId)
    }
    navigate('/' + page)
  }

  async function handleAddLocation(payload) {
    try {
      await apiFetch('/api/parking-locations', {
        method: 'POST',
        token,
        body: payload,
      })
      refreshWorkspace()
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleEditLocation(id, payload) {
    try {
      await apiFetch(`/api/parking-locations/${id}`, {
        method: 'PUT',
        token,
        body: payload,
      })
      refreshWorkspace()
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleDeleteLocation(id) {
    try {
      await apiFetch(`/api/parking-locations/${id}`, {
        method: 'DELETE',
        token,
      })
      refreshWorkspace()
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleCreateReservation(payload) {
    try {
      const res = await apiFetch('/api/reservations', {
        method: 'POST',
        token,
        body: payload,
      })
      refreshWorkspace()
      setSelectedPaymentReservationId(res.reservation.id)
      return res.reservation
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleCancelReservation(reservationId) {
    try {
      await apiFetch(`/api/reservations/${reservationId}/cancel`, {
        method: 'PUT',
        token,
      })
      refreshWorkspace()
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleDeleteReservation(reservationId) {
    try {
      await apiFetch(`/api/reservations/${reservationId}`, {
        method: 'DELETE',
        token,
      })
      refreshWorkspace()
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleAdminUpdateReservationStatus(reservationId, status) {
    try {
      await apiFetch(`/api/reservations/${reservationId}`, {
        method: 'PUT',
        token,
        body: { status },
      })
      refreshWorkspace()
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleGeneratePayment(
    reservationId,
    paymentMethod,
    forceNew = false
  ) {
    try {
      const res = await apiFetch(`/api/reservations/${reservationId}/payments`, {
        method: 'POST',
        token,
        body: {
          payment_method: paymentMethod,
          force_new: forceNew,
        },
      })
      refreshWorkspace()
      return res.payment
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleVerifyPayment(reservationId, paymentCode) {
    try {
      await apiFetch(`/api/reservations/${reservationId}/payments/verify`, {
        method: 'POST',
        token,
        body: { payment_code: paymentCode },
      })
      refreshWorkspace()
      setConfirmedReservationId(reservationId)
      navigate('/confirmation')
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  async function handleAdminVerifyPayment(reservationId) {
    try {
      await apiFetch(`/api/reservations/${reservationId}/payments/verify`, {
        method: 'POST',
        token,
        body: {},
      })
      refreshWorkspace()
    } catch (err) {
      if (err instanceof AuthError) clearAuthAndRedirect()
      throw err
    }
  }

  if (isVerifyingAuth) {
    return (
      <div className="login-container">
        <div className="state-banner" style={{ maxWidth: '420px' }}>
          <h3>Restoring Session...</h3>
          <p>Verifying your On-Park credentials with the server.</p>
        </div>
      </div>
    )
  }

  if (!currentUser || !token) {
    return (
      <LoginPage
        onLoginSuccess={handleLoginSuccess}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    )
  }

  function renderPage() {
    if (
      currentUser.role === 'client' &&
      ADMIN_ONLY_PAGES.includes(currentPage)
    ) {
      return (
        <div className="state-banner">
          <div className="icon-badge danger lg" style={{ margin: '0 auto' }}>
            <ShieldAlert size={30} />
          </div>
          <h3>Access Restricted — Administrator Only</h3>
          <p>
            Client accounts cannot access administrator management pages (
            <code>/{currentPage}</code>).
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate('/dashboard')}
          >
            Back to Client Dashboard
          </button>
        </div>
      )
    }

    if (
      currentUser.role === 'admin' &&
      CLIENT_ONLY_PAGES.includes(currentPage)
    ) {
      return (
        <div className="state-banner">
          <div className="icon-badge warning lg" style={{ margin: '0 auto' }}>
            <ShieldAlert size={30} />
          </div>
          <h3>Client Feature Only</h3>
          <p>
            This booking workflow page (<code>/{currentPage}</code>) is for
            client accounts.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => navigate('/dashboard')}
          >
            Back to Admin Dashboard
          </button>
        </div>
      )
    }

    if (currentPage === 'profile') {
      return (
        <Profile
          token={token}
          currentUser={currentUser}
          onUserUpdated={handleUserUpdated}
          onAuthExpired={clearAuthAndRedirect}
        />
      )
    }

    if (isLoadingData && parkingData.length === 0) {
      return (
        <div className="state-banner">
          <h3>Loading On-Park Data...</h3>
          <p>Fetching live parking locations and reservations.</p>
          {isSlowServer && (
            <p style={{ fontSize: '13px' }}>
              The server may be waking up from sleep. First load can take up to
              a minute.
            </p>
          )}
        </div>
      )
    }

    if (dataError && parkingData.length === 0) {
      return (
        <div className="state-banner">
          <div className="icon-badge danger lg" style={{ margin: '0 auto' }}>
            <AlertTriangle size={28} />
          </div>
          <h3>Could Not Reach Server</h3>
          <p>{dataError}</p>
          <button
            type="button"
            className="btn-primary"
            onClick={refreshWorkspace}
          >
            <RefreshCw size={15} />
            Try Again
          </button>
        </div>
      )
    }

    if (currentPage === 'dashboard' || currentPage === '') {
      return (
        <Dashboard
          currentUser={currentUser}
          parkingLocations={parkingData}
          reservations={reservationData}
          onNavigate={onNavigatePage}
        />
      )
    }

    if (currentPage === 'find-parking') {
      return (
        <FindParking
          token={token}
          parkingData={parkingData}
          initialLocationId={bookingDraft?.locationId}
          onSelectSlotForBooking={(draft) => {
            setBookingDraft(draft)
            navigate('/reservations')
          }}
          onAuthExpired={clearAuthAndRedirect}
        />
      )
    }

    if (currentPage === 'locations') {
      return (
        <ParkingLocationManager
          token={token}
          parkingData={parkingData}
          onAdd={handleAddLocation}
          onEdit={handleEditLocation}
          onDelete={handleDeleteLocation}
          onViewSlots={(locId) => {
            setSelectedSlotLocationId(locId)
            navigate('/slots')
          }}
          onAuthExpired={clearAuthAndRedirect}
        />
      )
    }

    if (currentPage === 'slots') {
      return (
        <ParkingSlotManager
          token={token}
          parkingData={parkingData}
          initialParkingId={selectedSlotLocationId}
          onSlotsChanged={refreshWorkspace}
          onAuthExpired={clearAuthAndRedirect}
        />
      )
    }

    if (currentPage === 'reservations') {
      return (
        <ReservationManager
          token={token}
          currentUser={currentUser}
          parkingData={parkingData}
          reservationData={reservationData}
          bookingDraft={bookingDraft}
          onReservationCreated={handleCreateReservation}
          onAdminUpdateStatus={handleAdminUpdateReservationStatus}
          onAdminVerifyPayment={handleAdminVerifyPayment}
          onNavigate={onNavigatePage}
          onAuthExpired={clearAuthAndRedirect}
        />
      )
    }

    if (currentPage === 'my-reservations') {
      return (
        <MyReservations
          reservationData={reservationData}
          onCancelReservation={handleCancelReservation}
          onDeleteReservation={handleDeleteReservation}
          onNavigate={onNavigatePage}
        />
      )
    }

    if (currentPage === 'payment') {
      return (
        <Payment
          reservationData={reservationData}
          initialReservationId={selectedPaymentReservationId}
          onGeneratePayment={handleGeneratePayment}
          onVerifyPayment={handleVerifyPayment}
          onNavigate={onNavigatePage}
        />
      )
    }

    if (currentPage === 'confirmation') {
      return (
        <ReservationConfirmation
          reservationData={reservationData}
          confirmedReservationId={confirmedReservationId}
          onNavigate={onNavigatePage}
        />
      )
    }

    if (currentPage === 'occupancy') {
      return (
        <OccupancyMonitoring
          token={token}
          parkingData={parkingData}
          onAuthExpired={clearAuthAndRedirect}
        />
      )
    }

    return (
      <div className="state-banner empty-state">
        <h2>Page Not Found</h2>
        <p>
          The page you are looking for does not exist (
          <code>{location.pathname}</code>).
        </p>
        <button
          type="button"
          className="btn-primary"
          onClick={() => navigate('/dashboard')}
        >
          Back to Dashboard
        </button>
      </div>
    )
  }

  return (
    <Navigation
      currentUser={currentUser}
      currentPage={KNOWN_PAGES.includes(currentPage) ? currentPage : ''}
      locationCount={parkingData.length}
      theme={theme}
      onToggleTheme={toggleTheme}
      onRefresh={refreshWorkspace}
      isRefreshing={isLoadingData}
      onLogout={clearAuthAndRedirect}
    >
      {currentUser.mustChangePassword && currentPage !== 'profile' && (
        <div className="password-prompt-banner">
          <div>
            <strong>Security Recommendation:</strong> Update your initial
            account password in Profile &amp; Settings.
          </div>
          <button
            type="button"
            className="btn-primary"
            style={{ padding: '7px 14px', fontSize: '12.5px' }}
            onClick={() => navigate('/profile')}
          >
            <KeyRound size={14} />
            Change Password
          </button>
        </div>
      )}

      {renderPage()}

      {/* Floating Small Corner AI Assistant Widget (Evaluasi 1D) */}
      <AIWidget
        token={token}
        currentUser={currentUser}
        onAuthExpired={clearAuthAndRedirect}
      />
    </Navigation>
  )
}

export default App
