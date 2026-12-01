import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  CalendarCheck,
  CalendarClock,
  Car,
  CreditCard,
  Gauge,
  LayoutDashboard,
  LogOut,
  MapPin,
  Moon,
  ReceiptText,
  RefreshCw,
  Search,
  Settings,
  Sun,
} from 'lucide-react'
import { getInitials } from '../api'
import { OnParkMark } from './Login'

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  locations: 'Parking Locations',
  slots: 'Parking Slots',
  reservations: 'Reservations',
  occupancy: 'Occupancy Monitoring',
  'find-parking': 'Find Parking',
  'my-reservations': 'My Reservations',
  payment: 'QRIS Payment',
  confirmation: 'Reservation Confirmation',
  profile: 'Profile & Settings',
}

function Navigation({
  currentUser,
  currentPage,
  locationCount = 0,
  theme,
  onToggleTheme,
  onRefresh,
  isRefreshing = false,
  onLogout,
  children,
}) {
  const [failedPhotoUrl, setFailedPhotoUrl] = useState('')
  const isAdmin = currentUser.role === 'admin'
  const displayName = currentUser.fullName || currentUser.username
  const hasValidPhoto =
    Boolean(currentUser.photoUrl) && currentUser.photoUrl !== failedPhotoUrl

  const adminLinks = [
    { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { to: '/locations', label: 'Parking Locations', Icon: MapPin },
    { to: '/slots', label: 'Parking Slots', Icon: Car },
    { to: '/reservations', label: 'Reservations', Icon: CalendarCheck },
    { to: '/occupancy', label: 'Occupancy Monitoring', Icon: Gauge },
    { to: '/profile', label: 'Profile & Settings', Icon: Settings },
  ]

  const clientLinks = [
    { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
    { to: '/find-parking', label: 'Find Parking & Map', Icon: Search },
    { to: '/reservations', label: 'Make Reservation', Icon: CalendarClock },
    { to: '/my-reservations', label: 'My Reservations', Icon: ReceiptText },
    { to: '/payment', label: 'QRIS Payment', Icon: CreditCard },
    { to: '/profile', label: 'Profile & Settings', Icon: Settings },
  ]

  const links = isAdmin ? adminLinks : clientLinks
  const headerTitle =
    currentPage === 'dashboard'
      ? isAdmin
        ? 'Admin Dashboard'
        : 'Client Dashboard'
      : PAGE_TITLES[currentPage] || 'On Park'

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-brand-icon">
            <OnParkMark size={26} />
          </div>
          <div>
            <h1>ON PARK</h1>
            <span>Smart Parking Platform</span>
          </div>
        </div>

        {/* Personalized User Card in Sidebar (Evaluasi 5A) */}
        <Link to="/profile" className="sidebar-profile-card">
          {hasValidPhoto ? (
            <img
              src={currentUser.photoUrl}
              alt={displayName}
              className="nav-avatar"
              onError={() => setFailedPhotoUrl(currentUser.photoUrl)}
            />
          ) : (
            <div className="nav-avatar initials">{getInitials(displayName)}</div>
          )}
          <div className="sidebar-profile-meta">
            <strong>{displayName}</strong>
            <span>{isAdmin ? 'Administrator' : 'Client'}</span>
          </div>
        </Link>

        <div className="sidebar-section-label">Menu</div>

        <nav className="sidebar-nav-links">
          {links.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              className={currentPage === to.replace('/', '') ? 'active' : ''}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <button
          type="button"
          className="sidebar-theme-toggle"
          onClick={onToggleTheme}
        >
          <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <div className="sidebar-workspace-card">
          <small>On Park Network</small>
          <strong>Live &amp; Synchronized</strong>
          <span className="sidebar-online-dot">
            {locationCount} location{locationCount === 1 ? '' : 's'} online
          </span>
        </div>
      </aside>

      <div className="workspace-main">
        <header className="topbar">
          <div className="topbar-title">{headerTitle}</div>

          <div className="user-section">
            {onRefresh && (
              <button
                type="button"
                className="neu-icon-btn"
                onClick={onRefresh}
                disabled={isRefreshing}
                title="Refresh live data"
                aria-label="Refresh live data"
              >
                <RefreshCw size={17} />
              </button>
            )}

            <button
              type="button"
              className="neu-icon-btn"
              onClick={onToggleTheme}
              title={
                theme === 'dark'
                  ? 'Switch to Light Mode'
                  : 'Switch to Dark Mode'
              }
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <Link to="/profile" className="user-chip" style={{ textDecoration: 'none' }}>
              {hasValidPhoto ? (
                <img
                  src={currentUser.photoUrl}
                  alt={displayName}
                  className="nav-avatar sm"
                  onError={() => setFailedPhotoUrl(currentUser.photoUrl)}
                />
              ) : (
                <div className="nav-avatar sm initials">
                  {getInitials(displayName)}
                </div>
              )}
              <div className="user-chip-text">
                <strong>{displayName}</strong>
                <span>{isAdmin ? 'Administrator' : 'Client'}</span>
              </div>
            </Link>

            <button type="button" className="btn-ghost" onClick={onLogout}>
              <LogOut size={15} />
              Logout
            </button>
          </div>
        </header>

        <main className="main-content">{children}</main>

        <footer className="app-footer">
          <span>Smart parking. Simply managed.</span>
          <span>ON PARK / {(currentPage || 'OVERVIEW').toUpperCase()}</span>
        </footer>
      </div>
    </div>
  )
}

export default Navigation
