import { useState } from 'react'
import {
  CalendarCheck,
  Car,
  Lock,
  MapPin,
  Moon,
  Sun,
  User,
} from 'lucide-react'
import { apiFetch } from '../api'

export function OnParkMark({ size = 34 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M11 33V15C11 9.477 15.477 5 21 5C26.523 5 31 9.477 31 15C31 20.523 26.523 25 21 25H15"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M27.5 22.5L33.5 28.5"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
      />
      <circle cx="21" cy="15" r="3.6" fill="#DFBD69" />
    </svg>
  )
}

function Login({ onLoginSuccess, theme, onToggleTheme }) {
  const [isRegister, setIsRegister] = useState(false)
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    fullName: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')

    if (!formData.username.trim() || !formData.password) {
      setErrorMessage('Please enter both username and password.')
      return
    }

    setIsSubmitting(true)
    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login'
      const payload = isRegister
        ? {
            username: formData.username.trim(),
            password: formData.password,
            fullName: formData.fullName.trim() || formData.username.trim(),
          }
        : {
            username: formData.username.trim(),
            password: formData.password,
          }

      const data = await apiFetch(endpoint, {
        method: 'POST',
        body: payload,
      })

      localStorage.setItem('token', data.token)
      localStorage.setItem('onpark_user', JSON.stringify(data.user))
      onLoginSuccess(data.user, data.token)
    } catch (error) {
      setErrorMessage(
        error.message === 'Failed to fetch'
          ? 'Cannot reach the On-Park server. Please verify the backend is running.'
          : error.message || 'Authentication failed.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  function fillDemo(username, password) {
    setIsRegister(false)
    setErrorMessage('')
    setFormData({ username, password, fullName: '' })
  }

  return (
    <div className="login-container">
      <div className="login-theme-floating">
        <button
          type="button"
          className="neu-icon-btn"
          onClick={onToggleTheme}
          title={
            theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'
          }
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>

      <div className="login-split-shell">
        <div className="login-showcase">
          <div className="login-logo-box">
            <OnParkMark size={44} />
          </div>

          <h1>ON PARK</h1>
          <p className="login-subtitle">Smart Parking Platform</p>

          <h2>Your Parking, Made Smarter</h2>
          <p className="login-showcase-desc">
            Find available parking spaces, book your spot, and manage your
            reservations easily with On-Park.
          </p>

          <div className="login-feature-row">
            <div className="login-feature-tile">
              <MapPin size={20} />
              <span>Find Parking</span>
            </div>
            <div className="login-feature-tile">
              <CalendarCheck size={20} />
              <span>Easy Booking</span>
            </div>
            <div className="login-feature-tile">
              <Car size={20} />
              <span>Smart Parking</span>
            </div>
          </div>
        </div>

        <div className="login-form-pane">
          <div className="login-form-header">
            <h2>Welcome to On Park</h2>
            <p>Your smart parking experience starts here</p>
          </div>

          <div className="login-mode-title">
            {isRegister ? 'Create Account' : 'Sign In'}
          </div>

          <form onSubmit={handleSubmit}>
            {isRegister && (
              <>
                <label htmlFor="login-fullname">Full Name</label>
                <div className="input-icon-wrap">
                  <input
                    id="login-fullname"
                    type="text"
                    placeholder="Enter your full name"
                    value={formData.fullName}
                    onChange={(e) => {
                      setErrorMessage('')
                      setFormData({ ...formData, fullName: e.target.value })
                    }}
                  />
                  <User size={16} className="input-icon" />
                </div>
              </>
            )}

            <label htmlFor="login-username">Username</label>
            <div className="input-icon-wrap">
              <input
                id="login-username"
                type="text"
                placeholder="Enter your username (e.g. admin01 or client01)"
                value={formData.username}
                onChange={(e) => {
                  setErrorMessage('')
                  setFormData({ ...formData, username: e.target.value })
                }}
                autoComplete="username"
              />
              <User size={16} className="input-icon" />
            </div>

            <label htmlFor="login-password">Password</label>
            <div className="input-icon-wrap">
              <input
                id="login-password"
                type="password"
                placeholder="Enter your password"
                value={formData.password}
                onChange={(e) => {
                  setErrorMessage('')
                  setFormData({ ...formData, password: e.target.value })
                }}
                autoComplete={isRegister ? 'new-password' : 'current-password'}
              />
              <Lock size={16} className="input-icon" />
            </div>

            {errorMessage && <p className="error-message">{errorMessage}</p>}

            {!isRegister && (
              <div className="demo-credentials-box">
                <span>Demo quick fill:</span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="demo-chip-btn"
                    onClick={() => fillDemo('admin01', 'admin123')}
                  >
                    Admin (admin01)
                  </button>
                  <button
                    type="button"
                    className="demo-chip-btn"
                    onClick={() => fillDemo('client01', 'client123')}
                  >
                    Client (client01)
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="btn-cta-bronze"
              disabled={isSubmitting}
              style={{ marginTop: '8px', width: '100%' }}
            >
              {isSubmitting
                ? isRegister
                  ? 'Creating Account...'
                  : 'Signing In...'
                : isRegister
                  ? 'Create Account'
                  : 'Sign In'}
            </button>
          </form>

          <p className="register-text">
            {isRegister ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => {
                setIsRegister(!isRegister)
                setErrorMessage('')
              }}
            >
              {isRegister ? 'Sign In' : 'Create Account'}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Login
