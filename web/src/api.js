import { API_URL } from './config'

export const DEFAULT_LOCATION_IMAGE =
  'https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=900&q=80'

export class AuthError extends Error {
  constructor(message = 'Session expired. Please sign in again.') {
    super(message)
    this.name = 'AuthError'
  }
}

export async function apiFetch(path, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const data = await response.json().catch(() => ({}))

  if (response.status === 401) {
    throw new AuthError(
      data.error || data.message || 'Authentication required.'
    )
  }

  if (!response.ok) {
    throw new Error(
      data.error || data.message || `Request failed (${response.status})`
    )
  }

  return data
}

// Compresses an uploaded File on an HTML5 canvas before sending to /api/upload
export function readAndCompressImage(file, maxDimension = 1000) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, WEBP).'))
      return
    }

    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read the selected file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Invalid image file.'))
      img.onload = () => {
        let { width, height } = img
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width)
            width = maxDimension
          } else {
            width = Math.round((width * maxDimension) / height)
            height = maxDimension
          }
        }
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#FFFFFF'
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
        const dataUrl = canvas.toDataURL('image/jpeg', 0.84)
        resolve(dataUrl)
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}

export async function uploadImageFile(file, token) {
  const imageData = await readAndCompressImage(file)
  const rawStem = String(file?.name || 'onpark-image').replace(/\.[^.]+$/, '')
  const res = await apiFetch('/api/upload', {
    method: 'POST',
    token,
    body: {
      imageData,
      fileName: `${rawStem || 'onpark-image'}.jpg`,
    },
  })
  return res.url
}

export function extractCityLabel(address) {
  if (!address) return 'Other'
  const knownCities = [
    'Jakarta',
    'Tangerang',
    'Bekasi',
    'Depok',
    'Bogor',
    'Bandung',
    'Surabaya',
    'Semarang',
    'Yogyakarta',
    'Medan',
    'Bali',
  ]
  const lower = String(address).toLowerCase()
  for (const city of knownCities) {
    if (lower.includes(city.toLowerCase())) {
      return city
    }
  }
  const parts = String(address)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const candidate = parts[parts.length - 1] || parts[0] || 'Other'
  return candidate.length > 22 ? `${candidate.slice(0, 20)}…` : candidate
}

export function getInitials(nameOrUsername) {
  const clean = String(nameOrUsername || 'OP').trim()
  const parts = clean.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return clean.slice(0, 2).toUpperCase()
}

export function formatDateTimeRange(startIso, endIso) {
  const start = new Date(startIso)
  const end = new Date(endIso)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startIso || ''} - ${endIso || ''}`
  }
  const dateStr = start.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
  const startStr = start.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })
  const endStr = end.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${dateStr} · ${startStr} - ${endStr}`
}

export function calculateHours(startIso, endIso) {
  const start = Date.parse(startIso)
  const end = Date.parse(endIso)
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 1
  }
  return Math.round(((end - start) / 3600000) * 100) / 100
}

export function formatLabelStatus(status) {
  if (!status) return ''
  const s = String(status).toLowerCase()
  if (s === 'confirmed') return 'Pending Payment'
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function formatVehicleLabel(vehicleType) {
  const v = String(vehicleType || 'mobil').toLowerCase()
  return v === 'motor' ? 'Motor' : 'Mobil'
}
