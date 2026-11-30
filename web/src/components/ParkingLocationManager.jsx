import { useState } from 'react'
import {
  ArrowRight,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'

function ParkingLocationManager({
  parkingData,
  onAdd,
  onEdit,
  onDelete,
  onViewSlots,
}) {
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [selectedCity, setSelectedCity] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedbackError, setFeedbackError] = useState('')

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    totalSlots: '',
    pricePerHour: '',
  })

  function resetForm() {
    setFormData({
      name: '',
      address: '',
      totalSlots: '',
      pricePerHour: '',
    })
    setEditingId(null)
    setShowForm(false)
    setFeedbackError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFeedbackError('')

    const payload = {
      name: formData.name.trim(),
      address: formData.address.trim(),
      total_slots: Number(formData.totalSlots),
      price_per_hour: Number(formData.pricePerHour),
    }

    setIsSubmitting(true)
    try {
      if (editingId) {
        await onEdit(editingId, payload)
      } else {
        await onAdd(payload)
      }
      resetForm()
    } catch (error) {
      setFeedbackError(error.message || 'Could not save parking location.')
    } finally {
      setIsSubmitting(false)
    }
  }

  function handleEditClick(parking) {
    setFeedbackError('')
    setFormData({
      name: parking.name,
      address: parking.address,
      totalSlots: String(parking.total_slots),
      pricePerHour: String(parking.price_per_hour),
    })
    setEditingId(parking.id)
    setShowForm(true)
  }

  async function handleDeleteClick(id) {
    setFeedbackError('')
    try {
      await onDelete(id)
    } catch (error) {
      setFeedbackError(error.message || 'Could not delete parking location.')
    }
  }

  const cities = Array.from(new Set(parkingData.map((loc) => loc.address)))

  const filteredLocations = parkingData.filter((loc) => {
    const matchCity = selectedCity === 'All' || loc.address === selectedCity
    const q = searchQuery.trim().toLowerCase()
    const matchSearch =
      !q ||
      loc.name.toLowerCase().includes(q) ||
      loc.address.toLowerCase().includes(q)
    return matchCity && matchSearch
  })

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Parking Locations</h2>
          <p>Manage your parking locations.</p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setEditingId(null)
            setFormData({
              name: '',
              address: '',
              totalSlots: '10',
              pricePerHour: '5000',
            })
            setFeedbackError('')
            setShowForm(true)
          }}
        >
          <Plus size={16} />
          Add Location
        </button>
      </div>

      {/* Top city summary cards matching Redesign Light mode (2).png */}
      <div className="dashboard-cards">
        <div className="dashboard-card">
          <div>
            <h3>Total Parking Locations</h3>
            <p className="stat-number">{parkingData.length}</p>
            <p className="stat-caption">Your complete parking network</p>
          </div>
          <div className="icon-badge">
            <MapPin size={20} />
          </div>
        </div>

        {cities.slice(0, 2).map((city) => {
          const inCity = parkingData.filter((p) => p.address === city)
          return (
            <div className="dashboard-card" key={city}>
              <div>
                <h3>{city} Locations</h3>
                <p className="stat-number">{inCity.length}</p>
                <p className="stat-caption">
                  {inCity.map((p) => p.name).join(' · ')}
                </p>
              </div>
              <div className="icon-badge">
                <MapPin size={20} />
              </div>
            </div>
          )
        })}
      </div>

      {feedbackError && (
        <div style={{ marginBottom: '18px' }}>
          <p className="error-message">{feedbackError}</p>
        </div>
      )}

      {showForm && (
        <div className="form-card">
          <h3>{editingId ? 'Edit Parking Location' : 'Add Parking Location'}</h3>

          <form onSubmit={handleSubmit}>
            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="loc-name">Parking Name</label>
                <input
                  id="loc-name"
                  type="text"
                  placeholder="e.g. Campus North Plaza"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="loc-address">City / Address</label>
                <input
                  id="loc-address"
                  type="text"
                  placeholder="e.g. Jakarta"
                  value={formData.address}
                  onChange={(e) =>
                    setFormData({ ...formData, address: e.target.value })
                  }
                  required
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="loc-total">Total Slots</label>
                <input
                  id="loc-total"
                  type="number"
                  min="0"
                  max="200"
                  value={formData.totalSlots}
                  onChange={(e) =>
                    setFormData({ ...formData, totalSlots: e.target.value })
                  }
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="loc-price">Price per Hour (Rp)</label>
                <input
                  id="loc-price"
                  type="number"
                  min="0"
                  step="500"
                  value={formData.pricePerHour}
                  onChange={(e) =>
                    setFormData({ ...formData, pricePerHour: e.target.value })
                  }
                  required
                />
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
                    : 'Add Location'}
              </button>

              <button type="button" className="btn-ghost" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="toolbar-row">
        <div className="chip-row">
          <button
            type="button"
            className={`filter-chip ${selectedCity === 'All' ? 'active' : ''}`}
            onClick={() => setSelectedCity('All')}
          >
            All locations · {parkingData.length}
          </button>
          {cities.map((city) => {
            const count = parkingData.filter((p) => p.address === city).length
            return (
              <button
                key={city}
                type="button"
                className={`filter-chip ${selectedCity === city ? 'active' : ''}`}
                onClick={() => setSelectedCity(city)}
              >
                {city} · {count}
              </button>
            )
          })}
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
          <h3>No Locations Found</h3>
          <p>Add a new parking location or adjust your search filter.</p>
        </div>
      ) : (
        <div className="parking-list">
          {filteredLocations.map((parking) => (
            <div className="parking-card" key={parking.id}>
              <div className="parking-card-top">
                <div className="icon-badge">
                  <MapPin size={20} />
                </div>
                <span className="pill-tag">{parking.address}</span>
              </div>

              <small>Parking Location</small>
              <h3>{parking.name}</h3>
              <p>
                {parking.available_slots} /{' '}
                {parking.slot_count ?? parking.total_slots} slots available
              </p>
              <p className="parking-price">
                Rp {Number(parking.price_per_hour).toLocaleString('id-ID')}/hour
              </p>

              <div className="parking-card-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onViewSlots(parking.id)}
                >
                  View slots
                  <ArrowRight size={14} />
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => handleEditClick(parking)}
                >
                  <Pencil size={14} />
                  Edit
                </button>
                <button
                  type="button"
                  className="btn-danger-ghost"
                  onClick={() => handleDeleteClick(parking.id)}
                  title="Delete location"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default ParkingLocationManager
