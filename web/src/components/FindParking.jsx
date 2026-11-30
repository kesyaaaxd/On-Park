import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Bike,
  Car,
  MapPin,
  Search,
  SquareParking,
} from 'lucide-react'
import {
  AuthError,
  DEFAULT_LOCATION_IMAGE,
  apiFetch,
  extractCityLabel,
  formatLabelStatus,
  formatVehicleLabel,
} from '../api'
import ParkingMap from './ParkingMap'

function FindParking({
  token,
  parkingData,
  initialLocationId,
  onSelectSlotForBooking,
  onAuthExpired,
}) {
  const [selectedCity, setSelectedCity] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [vehicleFilter, setVehicleFilter] = useState('all')
  const [userLocationId, setUserLocationId] = useState('')
  const [slotData, setSlotData] = useState({
    forId: null,
    items: [],
    error: '',
  })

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

  const cities = [
    'All',
    ...Array.from(
      new Set(parkingData.map((item) => extractCityLabel(item.address)))
    ),
  ]

  const filteredLocations = parkingData.filter((loc) => {
    const cityLabel = extractCityLabel(loc.address)
    const matchesCity = selectedCity === 'All' || cityLabel === selectedCity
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

  const filteredSlots = slots.filter((slot) => {
    if (vehicleFilter === 'all') return true
    return String(slot.vehicle_type || 'mobil').toLowerCase() === vehicleFilter
  })

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Find Parking &amp; Live Map</h2>
          <p>
            Explore parking locations on the interactive map, inspect facility
            photos, and select an available Motor or Mobil slot.
          </p>
        </div>
      </div>

      {/* Real Interactive OpenStreetMap (Evaluasi 1C) */}
      <div className="neu-card" style={{ padding: '18px', marginBottom: '24px' }}>
        <ParkingMap
          mode="browse"
          token={token}
          locations={filteredLocations}
          selectedLocationId={selectedLocationId}
          onSelectLocation={(locId) => setUserLocationId(locId)}
          height={310}
        />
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
            placeholder="Search by name or street address..."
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
                <div className="location-card-media">
                  <img
                    src={loc.image_url || DEFAULT_LOCATION_IMAGE}
                    alt={loc.name}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = DEFAULT_LOCATION_IMAGE
                    }}
                  />
                  <span className="location-city-overlay">
                    {extractCityLabel(loc.address)}
                  </span>
                </div>

                <h3>{loc.name}</h3>
                <p className="location-address-line">
                  <MapPin size={14} />
                  <span>{loc.address}</span>
                </p>

                <div className="vehicle-count-row">
                  <span className="vehicle-pill">
                    <Car size={13} />
                    {loc.available_mobil_slots ?? 0} Mobil open
                  </span>
                  <span className="vehicle-pill">
                    <Bike size={13} />
                    {loc.available_motor_slots ?? 0} Motor open
                  </span>
                </div>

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
                      onSelectSlotForBooking({
                        locationId: loc.id,
                        slotId: '',
                        vehicleType: 'mobil',
                      })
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

      {/* Selected Location Detail + Live Slot Grid */}
      {selectedLocation && (
        <div className="neu-card analytics-card">
          <div className="location-detail-banner">
            <img
              src={selectedLocation.image_url || DEFAULT_LOCATION_IMAGE}
              alt={selectedLocation.name}
              className="location-detail-img"
              onError={(e) => {
                e.currentTarget.src = DEFAULT_LOCATION_IMAGE
              }}
            />
            <div style={{ flex: 1 }}>
              <span className="pill-tag">
                {selectedLocation.available_slots} /{' '}
                {selectedLocation.slot_count ?? selectedLocation.total_slots}{' '}
                open
              </span>
              <h3 style={{ fontSize: '20px', marginTop: '8px' }}>
                {selectedLocation.name}
              </h3>
              <p
                style={{
                  margin: '4px 0 10px',
                  color: 'var(--text-muted)',
                  fontSize: '13.5px',
                }}
              >
                <MapPin size={14} style={{ verticalAlign: '-2px' }} />{' '}
                {selectedLocation.address}
                {selectedLocation.latitude != null &&
                  selectedLocation.longitude != null &&
                  ` (${Number(selectedLocation.latitude).toFixed(4)}, ${Number(selectedLocation.longitude).toFixed(4)})`}
              </p>

              <div className="chip-row">
                {[
                  { key: 'all', label: `All Slots (${slots.length})` },
                  {
                    key: 'mobil',
                    label: `Mobil (${slots.filter((s) => (s.vehicle_type || 'mobil') === 'mobil').length})`,
                  },
                  {
                    key: 'motor',
                    label: `Motor (${slots.filter((s) => s.vehicle_type === 'motor').length})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    className={`filter-chip ${vehicleFilter === tab.key ? 'active' : ''}`}
                    onClick={() => setVehicleFilter(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {slotsLoading ? (
            <p style={{ color: 'var(--text-muted)' }}>Loading slots...</p>
          ) : slotsError ? (
            <p className="error-message">{slotsError}</p>
          ) : filteredSlots.length === 0 ? (
            <div className="empty-card">
              <div className="icon-badge neutral lg">
                <SquareParking size={26} />
              </div>
              <h3>No Slots Matching Filter</h3>
              <p>Try switching between All, Mobil, and Motor filters.</p>
            </div>
          ) : (
            <div className="slot-grid">
              {filteredSlots.map((slot) => {
                const isAvailable = slot.status === 'available'
                const vType = String(slot.vehicle_type || 'mobil').toLowerCase()
                return (
                  <button
                    key={slot.id}
                    type="button"
                    disabled={!isAvailable}
                    onClick={() =>
                      onSelectSlotForBooking({
                        locationId: selectedLocation.id,
                        slotId: slot.id,
                        vehicleType: vType,
                      })
                    }
                    className={`occupancy-slot status-${slot.status.toLowerCase()} ${
                      isAvailable ? 'selectable' : ''
                    }`}
                  >
                    {vType === 'motor' ? <Bike size={16} /> : <Car size={16} />}
                    <strong>{slot.slot_number}</strong>
                    <small className="slot-vehicle-tag">
                      {formatVehicleLabel(vType)}
                    </small>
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
