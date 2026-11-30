import { useRef, useState } from 'react'
import {
  ArrowRight,
  Bike,
  Car,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import {
  AuthError,
  DEFAULT_LOCATION_IMAGE,
  extractCityLabel,
  uploadImageFile,
} from '../api'
import ParkingMap from './ParkingMap'

function ParkingLocationManager({
  token,
  parkingData,
  onAdd,
  onEdit,
  onDelete,
  onViewSlots,
  onAuthExpired,
}) {
  const fileInputRef = useRef(null)

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [selectedCity, setSelectedCity] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [feedbackError, setFeedbackError] = useState('')

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    latitude: -6.195,
    longitude: 106.823,
    imageUrl: '',
    totalSlots: '12',
    motorSlots: '4',
    pricePerHour: '5000',
  })

  function resetForm() {
    setFormData({
      name: '',
      address: '',
      latitude: -6.195,
      longitude: 106.823,
      imageUrl: '',
      totalSlots: '12',
      motorSlots: '4',
      pricePerHour: '5000',
    })
    setEditingId(null)
    setShowForm(false)
    setFeedbackError('')
  }

  async function handleImageFileSelected(event) {
    const file = event.target.files?.[0]
    if (!file) return

    setFeedbackError('')
    setIsUploadingImage(true)
    try {
      const cloudUrl = await uploadImageFile(file, token)
      setFormData((prev) => ({ ...prev, imageUrl: cloudUrl }))
    } catch (err) {
      if (err instanceof AuthError) {
        onAuthExpired()
        return
      }
      setFeedbackError(
        err.message || 'Could not upload location photo to cloud storage.'
      )
    } finally {
      setIsUploadingImage(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setFeedbackError('')

    const totalSlotsNum = Number(formData.totalSlots)
    const motorSlotsNum = Math.max(
      0,
      Math.min(totalSlotsNum, Number(formData.motorSlots) || 0)
    )

    const payload = {
      name: formData.name.trim(),
      address: formData.address.trim(),
      latitude:
        formData.latitude !== '' && formData.latitude !== null
          ? Number(formData.latitude)
          : null,
      longitude:
        formData.longitude !== '' && formData.longitude !== null
          ? Number(formData.longitude)
          : null,
      image_url: formData.imageUrl.trim() || null,
      total_slots: totalSlotsNum,
      motor_slots: motorSlotsNum,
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
      latitude: parking.latitude ?? -6.195,
      longitude: parking.longitude ?? 106.823,
      imageUrl: parking.has_custom_image ? parking.image_url : '',
      totalSlots: String(parking.total_slots),
      motorSlots: String(parking.motor_slots ?? 0),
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

  const cities = Array.from(
    new Set(parkingData.map((loc) => extractCityLabel(loc.address)))
  )

  const filteredLocations = parkingData.filter((loc) => {
    const cityLabel = extractCityLabel(loc.address)
    const matchCity = selectedCity === 'All' || cityLabel === selectedCity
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
          <p>
            Manage facilities, upload location photos, and select addresses
            directly on the OpenStreetMap.
          </p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setEditingId(null)
            setFormData({
              name: '',
              address: '',
              latitude: -6.195,
              longitude: 106.823,
              imageUrl: '',
              totalSlots: '12',
              motorSlots: '4',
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
          const inCity = parkingData.filter(
            (p) => extractCityLabel(p.address) === city
          )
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
                  placeholder="e.g. Central Mall Parking"
                  value={formData.name}
                  onChange={(e) =>
                    setFormData({ ...formData, name: e.target.value })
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

            {/* Interactive Map Picker (Evaluasi 1C) */}
            <div className="form-field">
              <label>
                Select Location on Real Map (Click map or search place)
              </label>
              <ParkingMap
                mode="picker"
                token={token}
                pickerLat={formData.latitude}
                pickerLng={formData.longitude}
                onPickCoordinates={({ latitude, longitude, address }) => {
                  setFormData((prev) => ({
                    ...prev,
                    latitude,
                    longitude,
                    address: address || prev.address,
                  }))
                }}
                height={270}
              />
            </div>

            <div className="form-field">
              <label htmlFor="loc-address">
                Full Street Address (Auto-filled from map or editable)
              </label>
              <input
                id="loc-address"
                type="text"
                placeholder="Click on map above or type street & city address"
                value={formData.address}
                onChange={(e) =>
                  setFormData({ ...formData, address: e.target.value })
                }
                required
              />
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <label htmlFor="loc-lat">Latitude</label>
                <input
                  id="loc-lat"
                  type="number"
                  step="any"
                  value={formData.latitude}
                  onChange={(e) =>
                    setFormData({ ...formData, latitude: e.target.value })
                  }
                />
              </div>
              <div className="form-field">
                <label htmlFor="loc-lng">Longitude</label>
                <input
                  id="loc-lng"
                  type="number"
                  step="any"
                  value={formData.longitude}
                  onChange={(e) =>
                    setFormData({ ...formData, longitude: e.target.value })
                  }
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

              {!editingId && (
                <div className="form-field">
                  <label htmlFor="loc-motor">
                    Motor Slots (Remaining will be Mobil Slots)
                  </label>
                  <input
                    id="loc-motor"
                    type="number"
                    min="0"
                    max={Number(formData.totalSlots) || 200}
                    value={formData.motorSlots}
                    onChange={(e) =>
                      setFormData({ ...formData, motorSlots: e.target.value })
                    }
                  />
                </div>
              )}
            </div>

            {/* Location Image Upload & Preview (Evaluasi 1B) */}
            <div className="form-field">
              <label>
                Parking Location Image (Upload to Cloud Storage or Leave Empty
                for Default Image)
              </label>
              <div className="image-upload-row">
                <img
                  src={formData.imageUrl || DEFAULT_LOCATION_IMAGE}
                  alt="Location preview"
                  className="location-upload-preview"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_LOCATION_IMAGE
                  }}
                />
                <div style={{ flex: 1, display: 'grid', gap: '8px' }}>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileSelected}
                      style={{ display: 'none' }}
                    />
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={isUploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <ImagePlus size={15} />
                      {isUploadingImage
                        ? 'Uploading to Cloud...'
                        : 'Upload Image File'}
                    </button>
                    {formData.imageUrl && (
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        onClick={() =>
                          setFormData((prev) => ({ ...prev, imageUrl: '' }))
                        }
                      >
                        Use Default Image
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    placeholder="Or paste hosted https:// image URL..."
                    value={formData.imageUrl}
                    onChange={(e) =>
                      setFormData({ ...formData, imageUrl: e.target.value })
                    }
                  />
                </div>
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-primary"
                disabled={isSubmitting || isUploadingImage}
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

      {/* Network Overview Map */}
      {parkingData.length > 0 && !showForm && (
        <div
          className="neu-card"
          style={{ padding: '16px', marginBottom: '22px' }}
        >
          <ParkingMap
            mode="browse"
            token={token}
            locations={filteredLocations}
            onSelectLocation={(locId) => onViewSlots(locId)}
            height={250}
          />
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
            const count = parkingData.filter(
              (p) => extractCityLabel(p.address) === city
            ).length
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
              <div className="location-card-media">
                <img
                  src={parking.image_url || DEFAULT_LOCATION_IMAGE}
                  alt={parking.name}
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_LOCATION_IMAGE
                  }}
                />
                <span className="location-city-overlay">
                  {extractCityLabel(parking.address)}
                </span>
              </div>

              <h3>{parking.name}</h3>
              <p className="location-address-line">
                <MapPin size={14} />
                <span>{parking.address}</span>
              </p>

              <div className="vehicle-count-row">
                <span className="vehicle-pill">
                  <Car size={13} />
                  {parking.available_mobil_slots ?? 0}/{parking.mobil_slots ?? 0}{' '}
                  Mobil
                </span>
                <span className="vehicle-pill">
                  <Bike size={13} />
                  {parking.available_motor_slots ?? 0}/{parking.motor_slots ?? 0}{' '}
                  Motor
                </span>
              </div>

              <p className="parking-price">
                Rp {Number(parking.price_per_hour).toLocaleString('id-ID')}/hour
              </p>

              <div className="parking-card-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => onViewSlots(parking.id)}
                >
                  Slots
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
