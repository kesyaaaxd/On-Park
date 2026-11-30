import { useEffect, useState } from 'react'
import { Bike, Car, Pencil, Plus, SquareParking, Trash2 } from 'lucide-react'
import {
  AuthError,
  apiFetch,
  formatLabelStatus,
  formatVehicleLabel,
} from '../api'

function ParkingSlotManager({
  token,
  parkingData,
  initialParkingId,
  onSlotsChanged,
  onAuthExpired,
}) {
  const [userParkingId, setUserParkingId] = useState('')
  const [reloadCounter, setReloadCounter] = useState(0)
  const [slotState, setSlotState] = useState({
    key: '',
    items: [],
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [vehicleFilter, setVehicleFilter] = useState('all')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [formData, setFormData] = useState({
    slotNumber: '',
    vehicleType: 'mobil',
    status: 'available',
  })

  const selectedParkingId =
    userParkingId || initialParkingId || parkingData[0]?.id || ''
  const requestKey = `${selectedParkingId}:${reloadCounter}`

  useEffect(() => {
    if (!selectedParkingId) return
    let active = true

    apiFetch(`/api/parking-locations/${selectedParkingId}/slots`, { token })
      .then((data) => {
        if (active) {
          setSlotState({ key: requestKey, items: data })
        }
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof AuthError) {
          onAuthExpired()
          return
        }
        setErrorMessage(err.message || 'Could not load parking slots.')
        setSlotState({ key: requestKey, items: [] })
      })

    return () => {
      active = false
    }
  }, [selectedParkingId, requestKey, token, onAuthExpired])

  const isLoading =
    Boolean(selectedParkingId) && slotState.key !== requestKey
  const slots = slotState.items

  function resetForm() {
    setFormData({ slotNumber: '', vehicleType: 'mobil', status: 'available' })
    setEditingId(null)
    setShowForm(false)
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      if (editingId) {
        await apiFetch(`/api/parking-slots/${editingId}`, {
          method: 'PUT',
          token,
          body: {
            slot_number: formData.slotNumber.trim(),
            vehicle_type: formData.vehicleType,
            status: formData.status,
          },
        })
      } else {
        await apiFetch('/api/parking-slots', {
          method: 'POST',
          token,
          body: {
            parking_location_id: Number(selectedParkingId),
            slot_number: formData.slotNumber.trim(),
            vehicle_type: formData.vehicleType,
            status: formData.status,
          },
        })
      }

      resetForm()
      setReloadCounter((c) => c + 1)
      if (onSlotsChanged) await onSlotsChanged()
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setErrorMessage(err.message || 'Failed to save parking slot.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleEdit(slot) {
    setErrorMessage('')
    setFormData({
      slotNumber: slot.slot_number,
      vehicleType: String(slot.vehicle_type || 'mobil').toLowerCase(),
      status: slot.status,
    })
    setEditingId(slot.id)
    setShowForm(true)
  }

  async function handleDelete(slotId) {
    setErrorMessage('')
    try {
      await apiFetch(`/api/parking-slots/${slotId}`, {
        method: 'DELETE',
        token,
      })
      setReloadCounter((c) => c + 1)
      if (onSlotsChanged) await onSlotsChanged()
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setErrorMessage(err.message || 'Failed to delete parking slot.')
    }
  }

  const filteredSlots = slots.filter((s) => {
    const matchStatus = statusFilter === 'all' || s.status === statusFilter
    const vType = String(s.vehicle_type || 'mobil').toLowerCase()
    const matchVehicle = vehicleFilter === 'all' || vType === vehicleFilter
    return matchStatus && matchVehicle
  })

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Parking Slots</h2>
          <p>
            Manage individual parking slots, vehicle types (Motor / Mobil), and
            operational statuses.
          </p>
        </div>

        <button
          type="button"
          className="btn-primary"
          disabled={!selectedParkingId}
          onClick={() => {
            setEditingId(null)
            setFormData({
              slotNumber: '',
              vehicleType: 'mobil',
              status: 'available',
            })
            setShowForm(true)
          }}
        >
          <Plus size={16} />
          Add Slot
        </button>
      </div>

      <div className="toolbar-row">
        <div className="parking-selector" style={{ marginBottom: 0 }}>
          <label htmlFor="slot-parking-select">Select Parking Location</label>
          <select
            id="slot-parking-select"
            value={selectedParkingId}
            onChange={(e) => {
              setErrorMessage('')
              setUserParkingId(e.target.value)
            }}
          >
            {parkingData.map((parking) => (
              <option key={parking.id} value={parking.id}>
                {parking.name} ({parking.address})
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div className="chip-row">
            {[
              { key: 'all', label: `All Vehicles (${slots.length})` },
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

          <div className="chip-row">
            {[
              'all',
              'available',
              'held',
              'reserved',
              'occupied',
              'maintenance',
            ].map((st) => (
              <button
                key={st}
                type="button"
                className={`filter-chip ${statusFilter === st ? 'active' : ''}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === 'all' ? 'All Status' : formatLabelStatus(st)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {errorMessage && (
        <div style={{ marginBottom: '18px' }}>
          <p className="error-message">{errorMessage}</p>
        </div>
      )}

      {showForm && (
        <div className="form-card">
          <h3>{editingId ? 'Edit Parking Slot' : 'Add Parking Slot'}</h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-3">
              <div className="form-field">
                <label htmlFor="slot-number">Slot Number</label>
                <input
                  id="slot-number"
                  type="text"
                  placeholder="Example: S-21 or M-01"
                  value={formData.slotNumber}
                  onChange={(e) =>
                    setFormData({ ...formData, slotNumber: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="slot-vehicle-type">Vehicle Type</label>
                <select
                  id="slot-vehicle-type"
                  value={formData.vehicleType}
                  onChange={(e) =>
                    setFormData({ ...formData, vehicleType: e.target.value })
                  }
                >
                  <option value="mobil">Mobil (Car)</option>
                  <option value="motor">Motor (Motorcycle)</option>
                </select>
              </div>

              <div className="form-field">
                <label htmlFor="slot-status">Status</label>
                <select
                  id="slot-status"
                  value={formData.status}
                  onChange={(e) =>
                    setFormData({ ...formData, status: e.target.value })
                  }
                >
                  <option value="available">Available</option>
                  <option value="held">Held</option>
                  <option value="reserved">Reserved</option>
                  <option value="occupied">Occupied</option>
                  <option value="maintenance">Maintenance</option>
                </select>
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting}
              >
                {editingId ? <Pencil size={15} /> : <Plus size={15} />}
                {isSubmitting
                  ? 'Saving...'
                  : editingId
                    ? 'Save Changes'
                    : 'Add Slot'}
              </button>
              <button type="button" className="btn-ghost" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {isLoading ? (
        <div className="state-banner">
          <h3>Loading Parking Slots...</h3>
          <p>Fetching live slot statuses from server.</p>
        </div>
      ) : filteredSlots.length === 0 ? (
        <div className="form-card empty-card">
          <div className="icon-badge neutral lg">
            <SquareParking size={28} />
          </div>
          <h3>No Slots Matching Filter</h3>
          <p>No parking slots match the selected filter at this location.</p>
        </div>
      ) : (
        <div className="slot-list">
          {filteredSlots.map((slot) => {
            const vType = String(slot.vehicle_type || 'mobil').toLowerCase()
            return (
              <div className="slot-card" key={slot.id}>
                <div className="slot-card-left">
                  <div
                    className={`icon-badge sm status-${slot.status.toLowerCase()}`}
                  >
                    {vType === 'motor' ? <Bike size={17} /> : <Car size={17} />}
                  </div>
                  <div>
                    <h3>
                      Slot {slot.slot_number}{' '}
                      <span className="vehicle-pill" style={{ marginLeft: '6px' }}>
                        {formatVehicleLabel(vType)}
                      </span>
                    </h3>
                    <p>Status: {formatLabelStatus(slot.status)}</p>
                  </div>
                </div>

                <div className="card-actions">
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => handleEdit(slot)}
                  >
                    <Pencil size={14} />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger-ghost"
                    onClick={() => handleDelete(slot.id)}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default ParkingSlotManager
