import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Car,
  MapPin,
  Search,
  Sparkles,
  SquareParking,
} from 'lucide-react'
import { AuthError, apiFetch, formatLabelStatus } from '../api'

function FindParking({
  token,
  parkingData,
  initialLocationId,
  onSelectSlotForBooking,
  onAuthExpired,
}) {
  const [selectedCity, setSelectedCity] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [userLocationId, setUserLocationId] = useState('')
  const [slotData, setSlotData] = useState({
    forId: null,
    items: [],
    error: '',
  })

  // AI Parking Assistant 3-state pattern (empty, loading, success, error)
  const [aiPreference, setAiPreference] = useState('')
  const [aiState, setAiState] = useState('empty')
  const [aiSuggestion, setAiSuggestion] = useState('')
  const [aiError, setAiError] = useState('')

  const selectedLocationId =
    userLocationId || initialLocationId || parkingData[0]?.id || ''

  useEffect(() => {
    if (!selectedLocationId) return
    let active = true
    const targetId = Number(selectedLocationId)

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
          error: err.message || 'Could not load parking slots.',
        })
      })

    return () => {
      active = false
    }
  }, [selectedLocationId, token, onAuthExpired])

  const slotsLoading =
    Boolean(selectedLocationId) &&
    slotData.forId !== Number(selectedLocationId)
  const slots = slotData.items
  const slotsError = slotData.error

  async function handleAskAi(event) {
    event.preventDefault()
    setAiState('loading')
    setAiError('')

    try {
      const data = await apiFetch('/api/ai/suggest-spot', {
        method: 'POST',
        token,
        body: {
          preference: aiPreference,
          duration_hours: 2,
        },
      })
      setAiSuggestion(data.suggestion)
      setAiState('success')
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setAiError(
        err.message ||
          'Could not generate parking recommendation right now. Please try again.'
      )
      setAiState('error')
    }
  }

  const cities = [
    'All',
    ...Array.from(new Set(parkingData.map((item) => item.address))),
  ]

  const filteredLocations = parkingData.filter((loc) => {
    const matchesCity = selectedCity === 'All' || loc.address === selectedCity
    const q = searchQuery.trim().toLowerCase()
    const matchesSearch =
      !q ||
      loc.name.toLowerCase().includes(q) ||
      loc.address.toLowerCase().includes(q)
    return matchesCity && matchesSearch
  })

  const selectedLocation = parkingData.find(
    (loc) => Number(loc.id) === Number(selectedLocationId)
  )

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Find Parking</h2>
          <p>
            Browse live parking availability across locations and pick an open
            slot.
          </p>
        </div>
      </div>

      {/* AI Spot Recommender (Week 11 pattern with honest AI-generated badge) */}
      <div className="ai-assistant-card">
        <div className="ai-header-row">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="icon-badge sm brand">
              <Sparkles size={17} />
            </div>
            <div>
              <h3 style={{ fontSize: '16px', fontWeight: 800 }}>
                Smart Parking Spot Assistant
              </h3>
              <p
                style={{
                  margin: 0,
                  fontSize: '12.5px',
                  color: 'var(--text-muted)',
                }}
              >
                Ask for the best location or budget-friendly spot based on live
                availability.
              </p>
            </div>
          </div>
          <span className="ai-badge">
            <Sparkles size={12} />
            AI-generated
          </span>
        </div>

        <form className="ai-input-row" onSubmit={handleAskAi}>
          <input
            type="text"
            className="neu-input"
            placeholder="Optional: e.g. Cheapest parking near Jakarta for 3 hours..."
            value={aiPreference}
            onChange={(e) => setAiPreference(e.target.value)}
          />
          <button
            type="submit"
            className="btn-primary"
            disabled={aiState === 'loading'}
          >
            <Sparkles size={15} />
            {aiState === 'loading' ? 'Analyzing live spots...' : 'Suggest Best Spot'}
          </button>
        </form>

        {aiState === 'error' && (
          <div style={{ marginTop: '12px' }}>
            <p className="error-message">{aiError}</p>
          </div>
        )}

        {aiState === 'success' && aiSuggestion && (
          <div className="ai-output-box">
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '6px',
              }}
            >
              <strong style={{ fontSize: '12.5px' }}>
                Recommended Parking Option
              </strong>
              <span className="ai-badge">AI-generated</span>
            </div>
            <p style={{ margin: 0 }}>{aiSuggestion}</p>
          </div>
        )}
      </div>

      <div className="toolbar-row">
        <div className="chip-row">
          {cities.map((city) => (
            <button
              key={city}
              type="button"
              className={`filter-chip ${selectedCity === city ? 'active' : ''}`}
              onClick={() => setSelectedCity(city)}
            >
              {city === 'All' ? `All locations · ${parkingData.length}` : city}
            </button>
          ))}
        </div>

        <div className="search-box">
          <Search size={15} />
          <input
            type="text"
            placeholder="Search locations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {filteredLocations.length === 0 ? (
        <div className="form-card empty-card">
          <div className="icon-badge neutral lg">
            <MapPin size={28} />
          </div>
          <h3>No Matching Locations</h3>
          <p>Try clearing your search or choosing another city filter.</p>
        </div>
      ) : (
        <div className="parking-list">
          {filteredLocations.map((loc) => {
            const isSelected = Number(loc.id) === Number(selectedLocationId)
            return (
              <div
                key={loc.id}
                className="parking-card"
                style={
                  isSelected
                    ? { outline: '2px solid var(--accent-strong)' }
                    : undefined
                }
              >
                <div className="parking-card-top">
                  <div className="icon-badge brand">
                    <MapPin size={20} />
                  </div>
                  <span className="pill-tag">{loc.address}</span>
                </div>

                <small>Parking Location</small>
                <h3>{loc.name}</h3>
                <p>
                  <strong>{loc.available_slots}</strong> /{' '}
                  {loc.slot_count ?? loc.total_slots} slots available
                </p>
                <p className="parking-price">
                  Rp {Number(loc.price_per_hour).toLocaleString('id-ID')}/hour
                </p>

                <div className="parking-card-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setUserLocationId(loc.id)}
                  >
                    Inspect Slots
                  </button>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() =>
                      onSelectSlotForBooking({ locationId: loc.id, slotId: '' })
                    }
                  >
                    Book Here
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {selectedLocation && (
        <div className="neu-card analytics-card">
          <div className="occupancy-header">
            <div>
              <h3>Slots at {selectedLocation.name}</h3>
              <p>
                <MapPin size={14} />
                {selectedLocation.address} · Click any green Available slot to
                reserve immediately
              </p>
            </div>
            <span className="pill-tag">
              {selectedLocation.available_slots} open
            </span>
          </div>

          {slotsLoading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading slots...</p>
          ) : slotsError ? (
            <p className="error-message">{slotsError}</p>
          ) : slots.length === 0 ? (
            <div className="empty-card">
              <div className="icon-badge neutral lg">
                <SquareParking size={26} />
              </div>
              <h3>No Slots Configured</h3>
              <p>This location does not have individual slots listed yet.</p>
            </div>
          ) : (
            <div className="slot-grid">
              {slots.map((slot) => {
                const isAvailable = slot.status === 'available'
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() =>
                      onSelectSlotForBooking({
                        locationId: selectedLocation.id,
                        slotId: slot.id,
                      })
                    }
                    className={`occupancy-slot status-${slot.status.toLowerCase()} ${
                      isAvailable ? 'selectable' : ''
                    }`}
                  >
                    <Car size={16} />
                    <strong>{slot.slot_number}</strong>
                    <span>{formatLabelStatus(slot.status)}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default FindParking
