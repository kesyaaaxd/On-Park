import { useState } from 'react'
import {
  CalendarCheck,
  Car,
  Lock,
  Mail,
  MapPin,
  Moon,
  ShieldCheck,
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
    email: '',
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

    if (isRegister && formData.username.trim().length < 3) {
      setErrorMessage('Username must be at least 3 characters.')
      return
    }

    if (isRegister && formData.password.length < 6) {
      setErrorMessage('Password must be at least 6 characters.')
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
            email: formData.email.trim(),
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
          ? 'Cannot reach the On-Park server. Please verify your internet connection.'
          : error.message || 'Authentication failed.'
      )
    } finally {
      setIsSubmitting(false)
    }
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

          <h2>Find a Slot Before You Leave</h2>
          <p className="login-showcase-desc">
            Explore real-time map availability, book motor or mobil parking
            slots, and settle payments securely via QRIS.
          </p>

          <div className="login-feature-row">
            <div className="login-feature-tile">
              <MapPin size={20} />
              <span>Live Map</span>
            </div>
            <div className="login-feature-tile">
              <CalendarCheck size={20} />
              <span>QRIS Checkout</span>
            </div>
            <div className="login-feature-tile">
              <Car size={20} />
              <span>Motor &amp; Mobil</span>
            </div>
          </div>

          {/* Administrator Contact Notice (Evaluasi 2C) */}
          <div className="admin-contact-box">
            <div className="admin-contact-title">
              <ShieldCheck size={16} />
              <span>Administrator Access</span>
            </div>
            <p>
              To be administrator you can contact{' '}
              <a href="mailto:official.onpark7@gmail.com">
                official.onpark7@gmail.com
              </a>
            </p>
            <small>
              1. Email your facility details to our team. 2. Receive a verified
              admin account after internal review. 3. Sign in and customize your
              password in Profile &amp; Settings.
            </small>
          </div>
        </div>

        <div className="login-form-pane">
          <div className="login-form-header">
            <h2>{isRegister ? 'Create Client Account' : 'Welcome Back'}</h2>
            <p>
              {isRegister
                ? 'Register as a driver to reserve parking spaces right away.'
                : 'Sign in to your On-Park workspace.'}
            </p>
          </div>

          <div className="login-mode-title">
            {isRegister ? 'Client Registration' : 'Sign In'}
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
                    required
                  />
                  <User size={16} className="input-icon" />
                </div>

                <label htmlFor="login-email">Email Address (Optional)</label>
                <div className="input-icon-wrap">
                  <input
                    id="login-email"
                    type="email"
                    placeholder="you@example.com"
                    value={formData.email}
                    onChange={(e) => {
                      setErrorMessage('')
                      setFormData({ ...formData, email: e.target.value })
                    }}
                  />
                  <Mail size={16} className="input-icon" />
                </div>
              </>
            )}

            <label htmlFor="login-username">Username</label>
            <div className="input-icon-wrap">
              <input
                id="login-username"
                type="text"
                placeholder="Enter your username"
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
                placeholder={
                  isRegister
                    ? 'Create a password (min. 6 characters)'
                    : 'Enter your password'
                }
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
                  ? 'Register as Client'
                  : 'Sign In'}
            </button>
          </form>

          <p className="register-text">
            {isRegister
              ? 'Already have an account?'
              : "Don't have a client account?"}{' '}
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
