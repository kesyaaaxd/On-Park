import { useEffect, useState } from 'react'
import {
  Bike,
  CalendarCheck,
  Car,
  CircleCheck,
  Clock,
  MapPin,
  Wrench,
} from 'lucide-react'
import {
  AuthError,
  apiFetch,
  formatLabelStatus,
  formatVehicleLabel,
} from '../api'

function OccupancyMonitoring({ token, parkingData, onAuthExpired }) {
  const [userParkingId, setUserParkingId] = useState('')
  const [vehicleFilter, setVehicleFilter] = useState('all')
  const [slotData, setSlotData] = useState({
    forId: null,
    items: [],
    error: '',
  })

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

  const selectedParking = parkingData.find(
    (p) => Number(p.id) === Number(selectedParkingId)
  )

  const filteredSlots = slots.filter((s) => {
    if (vehicleFilter === 'all') return true
    return String(s.vehicle_type || 'mobil').toLowerCase() === vehicleFilter
  })

  const countBy = (st) => filteredSlots.filter((s) => s.status === st).length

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
          <p>
            Monitor real-time status and vehicle designation (Motor / Mobil) of
            every slot across your facilities.
          </p>
        </div>
      </div>

      <div className="toolbar-row">
        <div className="parking-selector" style={{ marginBottom: 0 }}>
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

        <div className="chip-row">
          {[
            { key: 'all', label: `All (${slots.length})` },
            {
              key: 'mobil',
              label: `Mobil (${slots.filter((s) => (s.vehicle_type || 'mobil') === 'mobil').length})`,
            },
            {
              key: 'motor',
              label: `Motor (${slots.filter((s) => s.vehicle_type === 'motor').length})`,
            },
          ].map((vt) => (
            <button
              key={vt.key}
              type="button"
              className={`filter-chip ${vehicleFilter === vt.key ? 'active' : ''}`}
              onClick={() => setVehicleFilter(vt.key)}
            >
              {vt.label}
            </button>
          ))}
        </div>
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
                <strong>{filteredSlots.length}</strong> slots monitored
              </div>
            </div>

            {filteredSlots.length === 0 ? (
              <div className="form-card empty-card">
                <div className="icon-badge neutral lg">
                  <CircleCheck size={28} />
                </div>
                <h3>No Slots</h3>
                <p>No slots match the selected vehicle type filter.</p>
              </div>
            ) : (
              <div className="slot-grid">
                {filteredSlots.map((slot) => {
                  const vType = String(
                    slot.vehicle_type || 'mobil'
                  ).toLowerCase()
                  return (
                    <div
                      className={`occupancy-slot status-${slot.status.toLowerCase()}`}
                      key={slot.id}
                    >
                      {vType === 'motor' ? (
                        <Bike size={16} />
                      ) : (
                        <Car size={16} />
                      )}
                      <strong>{slot.slot_number}</strong>
                      <small className="slot-vehicle-tag">
                        {formatVehicleLabel(vType)}
                      </small>
                      <span>{formatLabelStatus(slot.status)}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )
      )}
    </div>
  )
}

export default OccupancyMonitoring
