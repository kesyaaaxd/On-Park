import { useRef, useState } from 'react'
import {
  Camera,
  CheckCircle2,
  KeyRound,
  Mail,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react'
import { AuthError, apiFetch, getInitials, uploadImageFile } from '../api'

function Profile({ token, currentUser, onUserUpdated, onAuthExpired }) {
  const fileInputRef = useRef(null)

  const [profileForm, setProfileForm] = useState({
    fullName: currentUser.fullName || currentUser.username || '',
    username: currentUser.username || '',
    email: currentUser.email || '',
    photoUrl: currentUser.photoUrl || '',
  })

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const [failedPhotoUrl, setFailedPhotoUrl] = useState('')
  const [isSavingProfile, setIsSavingProfile] = useState(false)
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordSuccess, setPasswordSuccess] = useState('')

  async function handlePhotoSelected(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setProfileError('')
    setProfileSuccess('')
    setIsUploadingPhoto(true)

    try {
      const uploadedUrl = await uploadImageFile(file, token)
      setProfileForm((prev) => ({ ...prev, photoUrl: uploadedUrl }))
      setProfileSuccess(
        'Photo uploaded to cloud storage! Click "Save Profile" to apply.'
      )
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setProfileError(err.message || 'Could not upload profile photo.')
    } finally {
      setIsUploadingPhoto(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleSaveProfile(event) {
    event.preventDefault()
    setProfileError('')
    setProfileSuccess('')

    if (!profileForm.fullName.trim()) {
      setProfileError('Display name is required.')
      return
    }

    setIsSavingProfile(true)
    try {
      const data = await apiFetch('/api/auth/profile', {
        method: 'PUT',
        token,
        body: {
          fullName: profileForm.fullName.trim(),
          username: profileForm.username.trim(),
          email: profileForm.email.trim(),
          photoUrl: profileForm.photoUrl.trim(),
        },
      })
      onUserUpdated(data.user)
      setProfileSuccess('Your profile has been updated!')
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setProfileError(err.message || 'Could not update profile.')
    } finally {
      setIsSavingProfile(false)
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault()
    setPasswordError('')
    setPasswordSuccess('')

    if (!passwordForm.currentPassword) {
      setPasswordError('Please enter your current password.')
      return
    }
    if (passwordForm.newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.')
      return
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }

    setIsSavingPassword(true)
    try {
      const data = await apiFetch('/api/auth/password', {
        method: 'PUT',
        token,
        body: {
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        },
      })
      if (data.user) {
        onUserUpdated(data.user)
      }
      setPasswordForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      })
      setPasswordSuccess('Password changed successfully!')
    } catch (err) {
      // Note: wrong currentPassword returns 401 from /api/auth/password, do NOT log user out
      setPasswordError(err.message || 'Could not update password.')
    } finally {
      setIsSavingPassword(false)
    }
  }

  const isAdmin = currentUser.role === 'admin'

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Profile &amp; Settings</h2>
          <p>
            Personalize your display name, profile photo, email, and account
            password.
          </p>
        </div>
      </div>

      {/* Personal Hero Banner */}
      <div className="neu-card profile-hero-card">
        <div className="profile-avatar-block">
          {profileForm.photoUrl && profileForm.photoUrl !== failedPhotoUrl ? (
            <img
              src={profileForm.photoUrl}
              alt={profileForm.fullName}
              className="profile-avatar-lg"
              onError={() => setFailedPhotoUrl(profileForm.photoUrl)}
            />
          ) : (
            <div className="profile-avatar-lg initials">
              {getInitials(profileForm.fullName || currentUser.username)}
            </div>
          )}

          <div>
            <h3>{profileForm.fullName || currentUser.username}</h3>
            <p style={{ margin: '2px 0 8px', color: 'var(--text-muted)' }}>
              @{currentUser.username}
              {profileForm.email ? ` · ${profileForm.email}` : ''}
            </p>
            <span className="table-badge status-paid">
              <ShieldCheck size={13} style={{ marginRight: '5px' }} />
              {isAdmin ? 'Verified Administrator' : 'Verified Client Account'}
            </span>
          </div>
        </div>

        <div className="profile-photo-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoSelected}
            style={{ display: 'none' }}
          />
          <button
            type="button"
            className="btn-primary"
            disabled={isUploadingPhoto}
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera size={15} />
            {isUploadingPhoto ? 'Uploading Photo...' : 'Upload Photo'}
          </button>

          {profileForm.photoUrl && (
            <button
              type="button"
              className="btn-danger-ghost"
              onClick={() =>
                setProfileForm((prev) => ({ ...prev, photoUrl: '' }))
              }
            >
              <Trash2 size={15} />
              Remove
            </button>
          )}
        </div>
      </div>

      <div className="dashboard-analytics-grid">
        {/* Edit Personal Details */}
        <div className="form-card" style={{ marginBottom: 0 }}>
          <h3>
            <User size={17} style={{ verticalAlign: '-3px', marginRight: '6px' }} />
            Personal Information
          </h3>

          {profileSuccess && (
            <p className="success-message">{profileSuccess}</p>
          )}
          {profileError && (
            <p className="error-message" style={{ marginBottom: '12px' }}>
              {profileError}
            </p>
          )}

          <form onSubmit={handleSaveProfile}>
            <div className="form-field">
              <label htmlFor="prof-fullname">Display / Full Name</label>
              <input
                id="prof-fullname"
                type="text"
                value={profileForm.fullName}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, fullName: e.target.value })
                }
                placeholder="Your full name"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-username">Username</label>
              <input
                id="prof-username"
                type="text"
                value={profileForm.username}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, username: e.target.value })
                }
                placeholder="Username"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-email">
                <Mail size={13} style={{ verticalAlign: '-2px' }} /> Email
                Address
              </label>
              <input
                id="prof-email"
                type="email"
                value={profileForm.email}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, email: e.target.value })
                }
                placeholder="name@example.com"
              />
            </div>

            <div className="form-field">
              <label htmlFor="prof-photo-url">
                Profile Photo URL (auto-filled on upload)
              </label>
              <input
                id="prof-photo-url"
                type="url"
                value={profileForm.photoUrl}
                onChange={(e) =>
                  setProfileForm({ ...profileForm, photoUrl: e.target.value })
                }
                placeholder="https://..."
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={isSavingProfile || isUploadingPhoto}
              >
                <CheckCircle2 size={15} />
                {isSavingProfile ? 'Saving Changes...' : 'Save Profile'}
              </button>
            </div>
          </form>
        </div>

        {/* Change Password */}
        <div className="form-card" style={{ marginBottom: 0 }}>
          <h3>
            <KeyRound
              size={17}
              style={{ verticalAlign: '-3px', marginRight: '6px' }}
            />
            Change Password
          </h3>
          <p
            style={{
              margin: '-8px 0 14px',
              fontSize: '13px',
              color: 'var(--text-muted)',
            }}
          >
            {isAdmin
              ? 'Administrators issued an account by the On-Park team can update their password here anytime.'
              : 'Keep your client account secure by updating your password regularly.'}
          </p>

          {passwordSuccess && (
            <p className="success-message">{passwordSuccess}</p>
          )}
          {passwordError && (
            <p className="error-message" style={{ marginBottom: '12px' }}>
              {passwordError}
            </p>
          )}

          <form onSubmit={handleChangePassword}>
            <div className="form-field">
              <label htmlFor="pwd-current">Current Password</label>
              <input
                id="pwd-current"
                type="password"
                value={passwordForm.currentPassword}
                onChange={(e) =>
                  setPasswordForm({
                    ...passwordForm,
                    currentPassword: e.target.value,
                  })
                }
                placeholder="Enter current password"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="pwd-new">New Password</label>
              <input
                id="pwd-new"
                type="password"
                value={passwordForm.newPassword}
                onChange={(e) =>
                  setPasswordForm({
                    ...passwordForm,
                    newPassword: e.target.value,
                  })
                }
                placeholder="At least 6 characters"
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="pwd-confirm">Confirm New Password</label>
              <input
                id="pwd-confirm"
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(e) =>
                  setPasswordForm({
                    ...passwordForm,
                    confirmPassword: e.target.value,
                  })
                }
                placeholder="Repeat new password"
                required
              />
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-cta-bronze"
                disabled={isSavingPassword}
              >
                <KeyRound size={15} />
                {isSavingPassword ? 'Updating Password...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}

export default Profile
