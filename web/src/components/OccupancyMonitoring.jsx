import { useEffect, useState } from 'react'
import {
  CalendarCheck,
  Car,
  CircleCheck,
  Clock,
  MapPin,
  Sparkles,
  Wrench,
} from 'lucide-react'
import { AuthError, apiFetch, formatLabelStatus } from '../api'

function OccupancyMonitoring({ token, parkingData, onAuthExpired }) {
  const [userParkingId, setUserParkingId] = useState('')
  const [slotData, setSlotData] = useState({
    forId: null,
    items: [],
    error: '',
  })

  // Admin AI Operational Insights (3-state pattern)
  const [aiState, setAiState] = useState('empty')
  const [aiInsight, setAiInsight] = useState('')
  const [aiError, setAiError] = useState('')

  const selectedParkingId = userParkingId || parkingData[0]?.id || ''

  useEffect(() => {
    if (!selectedParkingId) return
    let active = true
    const targetId = Number(selectedParkingId)

    apiFetch(`/api/parking-locations/${targetId}/slots`, { token })
      .then((data) => {
        if (active) {
          setSlotData({ forId: targetId, items: data, error: '' })
        }
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof AuthError) {
          onAuthExpired()
          return
        }
        setSlotData({
          forId: targetId,
          items: [],
          error: err.message || 'Could not fetch occupancy data.',
        })
      })

    return () => {
      active = false
    }
  }, [selectedParkingId, token, onAuthExpired])

  const isLoading =
    Boolean(selectedParkingId) && slotData.forId !== Number(selectedParkingId)
  const slots = slotData.items
  const errorMessage = slotData.error

  async function handleGenerateInsight() {
    setAiState('loading')
    setAiError('')
    try {
      const data = await apiFetch('/api/ai/suggest-spot', {
        method: 'POST',
        token,
        body: {
          preference:
            'Summarize occupancy across locations and suggest operational action.',
        },
      })
      setAiInsight(data.suggestion)
      setAiState('success')
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setAiError(
        err.message ||
          'AI service is currently unavailable. Please try again shortly.'
      )
      setAiState('error')
    }
  }

  const selectedParking = parkingData.find(
    (p) => Number(p.id) === Number(selectedParkingId)
  )

  const countBy = (st) => slots.filter((s) => s.status === st).length

  const summaryCards = [
    {
      key: 'available',
      label: 'Available',
      count: countBy('available'),
      badge: 'success',
      icon: CircleCheck,
    },
    {
      key: 'held',
      label: 'Held',
      count: countBy('held'),
      badge: 'warning',
      icon: Clock,
    },
    {
      key: 'reserved',
      label: 'Reserved',
      count: countBy('reserved'),
      badge: 'info',
      icon: CalendarCheck,
    },
    {
      key: 'occupied',
      label: 'Occupied',
      count: countBy('occupied'),
      badge: 'danger',
      icon: Car,
    },
    {
      key: 'maintenance',
      label: 'Maintenance',
      count: countBy('maintenance'),
      badge: 'neutral',
      icon: Wrench,
    },
  ]

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Occupancy Monitoring</h2>
          <p>Monitor live status of every parking slot across your facilities.</p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={handleGenerateInsight}
          disabled={aiState === 'loading'}
        >
          <Sparkles size={15} />
          {aiState === 'loading'
            ? 'Generating AI Insight...'
            : 'AI Occupancy Insight'}
        </button>
      </div>

      {aiState !== 'empty' && (
        <div className="ai-assistant-card">
          <div className="ai-header-row" style={{ marginBottom: '6px' }}>
            <strong style={{ fontSize: '14px' }}>
              Operational Occupancy Analysis
            </strong>
            <span className="ai-badge">
              <Sparkles size={12} />
              AI-generated
            </span>
          </div>
          {aiState === 'loading' && (
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>
              Analyzing live occupancy across all parking locations...
            </p>
          )}
          {aiState === 'error' && <p className="error-message">{aiError}</p>}
          {aiState === 'success' && (
            <p style={{ margin: 0, lineHeight: 1.6 }}>{aiInsight}</p>
          )}
        </div>
      )}

      <div className="parking-selector">
        <label htmlFor="occupancy-parking-select">
          Select Parking Location
        </label>
        <select
          id="occupancy-parking-select"
          value={selectedParkingId}
          onChange={(e) => setUserParkingId(e.target.value)}
        >
          {parkingData.map((parking) => (
            <option key={parking.id} value={parking.id}>
              {parking.name} ({parking.address})
            </option>
          ))}
        </select>
      </div>

      {errorMessage && (
        <div style={{ marginBottom: '18px' }}>
          <p className="error-message">{errorMessage}</p>
        </div>
      )}

      {isLoading ? (
        <div className="state-banner">
          <h3>Loading Occupancy Grid...</h3>
          <p>Fetching real-time slot states.</p>
        </div>
      ) : (
        selectedParking && (
          <>
            <div className="occupancy-summary">
              {summaryCards.map((card) => {
                const Icon = card.icon
                return (
                  <div className="occupancy-card" key={card.key}>
                    <div className={`icon-badge sm ${card.badge}`}>
                      <Icon size={16} />
                    </div>
                    <span>{card.label}</span>
                    <strong>{card.count}</strong>
                  </div>
                )
              })}
            </div>

            <div className="occupancy-header">
              <div>
                <h3>{selectedParking.name}</h3>
                <p>
                  <MapPin size={13} />
                  {selectedParking.address}
                </p>
              </div>
              <div>
                <strong>{slots.length}</strong> slots monitored
              </div>
            </div>

            {slots.length === 0 ? (
              <div className="form-card empty-card">
                <div className="icon-badge neutral lg">
                  <CircleCheck size={28} />
                </div>
                <h3>No Slots</h3>
                <p>No slots configured for this location yet.</p>
              </div>
            ) : (
              <div className="slot-grid">
                {slots.map((slot) => (
                  <div
                    className={`occupancy-slot status-${slot.status.toLowerCase()}`}
                    key={slot.id}
                  >
                    <strong>{slot.slot_number}</strong>
                    <span>{formatLabelStatus(slot.status)}</span>
                  </div>
                ))}
              </div>
            )}
          </>
        )
      )}
    </div>
  )
}

export default OccupancyMonitoring
