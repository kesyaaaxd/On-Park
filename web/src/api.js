import { API_URL } from './config'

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
    throw new AuthError(data.error || data.message || 'Authentication required.')
  }

  if (!response.ok) {
    throw new Error(
      data.error || data.message || `Request failed (${response.status})`
    )
  }

  return data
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
  const s = String(status)
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase()
}
