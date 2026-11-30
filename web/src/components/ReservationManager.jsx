import { useEffect, useState } from 'react'
import { CalendarCheck, Car, CheckCircle2, XCircle } from 'lucide-react'
import {
  AuthError,
  apiFetch,
  calculateHours,
  formatDateTimeRange,
  formatLabelStatus,
} from '../api'

function getDefaultBookingTimes() {
  const now = new Date()
  const start = new Date(now.getTime() + 60 * 60 * 1000)
  start.setMinutes(0, 0, 0)
  const end = new Date(start.getTime() + 2 * 60 * 60 * 1000)

  const dateStr = start.toISOString().slice(0, 10)
  const pad = (n) => String(n).padStart(2, '0')
  return {
    date: dateStr,
    startTime: `${pad(start.getHours())}:00`,
    endTime: `${pad(end.getHours())}:00`,
  }
}

function ReservationManager({
  token,
  currentUser,
  parkingData,
  reservationData,
  bookingDraft,
  onReservationCreated,
  onAdminUpdateStatus,
  onAuthExpired,
}) {
  const isAdmin = currentUser.role === 'admin'
  const defaults = getDefaultBookingTimes()

  const [userParkingId, setUserParkingId] = useState('')
  const [userSlotId, setUserSlotId] = useState(null)
  const [formData, setFormData] = useState({
    date: defaults.date,
    startTime: defaults.startTime,
    endTime: defaults.endTime,
    vehicleNumber: '',
  })

  const [reloadSlotsCount, setReloadSlotsCount] = useState(0)
  const [slotState, setSlotState] = useState({ key: '', items: [] })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const activeParkingId =
    userParkingId || bookingDraft?.locationId || parkingData[0]?.id || ''
  const activeSlotId =
    userSlotId !== null
      ? userSlotId
      : bookingDraft?.slotId
        ? String(bookingDraft.slotId)
        : ''

  const slotRequestKey = `${activeParkingId}:${reloadSlotsCount}`

  useEffect(() => {
    if (isAdmin || !activeParkingId) return
    let active = true

    apiFetch(`/api/parking-locations/${activeParkingId}/slots`, { token })
      .then((data) => {
        if (!active) return
        setSlotState({ key: slotRequestKey, items: data })
      })
      .catch((err) => {
        if (!active) return
        if (err instanceof AuthError) {
          onAuthExpired()
          return
        }
        setErrorMessage(err.message || 'Could not load slots for location.')
        setSlotState({ key: slotRequestKey, items: [] })
      })

    return () => {
      active = false
    }
  }, [isAdmin, activeParkingId, slotRequestKey, token, onAuthExpired])

  const slotsLoading =
    !isAdmin && Boolean(activeParkingId) && slotState.key !== slotRequestKey
  const slots = slotState.items

  if (isAdmin) {
    const filteredReservations = reservationData.filter(
      (r) => statusFilter === 'all' || r.status === statusFilter
    )

    return (
      <div className="page-container">
        <div className="page-header">
          <div>
            <h2>Reservations</h2>
            <p>View, monitor, and update client parking reservations.</p>
          </div>

          <div className="chip-row">
            {['all', 'confirmed', 'paid', 'completed', 'cancelled'].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  className={`filter-chip ${statusFilter === st ? 'active' : ''}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st === 'all'
                    ? `All (${reservationData.length})`
                    : formatLabelStatus(st)}
                </button>
              )
            )}
          </div>
        </div>

        {errorMessage && (
          <div style={{ marginBottom: '16px' }}>
            <p className="error-message">{errorMessage}</p>
          </div>
        )}

        {filteredReservations.length === 0 ? (
          <div className="form-card empty-card">
            <div className="icon-badge neutral lg">
              <CalendarCheck size={28} />
            </div>
            <h3>No Reservations Found</h3>
            <p>No client reservations match the current filter.</p>
          </div>
        ) : (
          <div className="reservation-table">
            <div className="reservation-table-header">
              <span>Parking</span>
              <span>Client</span>
              <span>Slot</span>
              <span>Schedule</span>
              <span>Vehicle</span>
              <span>Status</span>
              <span>Actions</span>
            </div>

            {filteredReservations.map((reservation) => (
              <div className="reservation-table-row" key={reservation.id}>
                <span>
                  <strong>{reservation.parking_name}</strong>
                </span>
                <span>{reservation.client_name || reservation.username}</span>
                <span>{reservation.slot_number}</span>
                <span>
                  {formatDateTimeRange(
                    reservation.start_time,
                    reservation.end_time
                  )}
                </span>
                <span>{reservation.vehicle_number}</span>
                <span>
                  <span
                    className={`table-badge status-${String(reservation.status).toLowerCase()}`}
                  >
                    {formatLabelStatus(reservation.status)}
                  </span>
                </span>
                <span style={{ display: 'flex', gap: '6px' }}>
                  {(reservation.status === 'confirmed' ||
                    reservation.status === 'paid') && (
                    <>
                      <button
                        type="button"
                        className="btn-ghost"
                        style={{ padding: '6px 10px', fontSize: '12px' }}
                        onClick={async () => {
                          setErrorMessage('')
                          try {
                            await onAdminUpdateStatus(
                              reservation.id,
                              'completed'
                            )
                          } catch (err) {
                            setErrorMessage(err.message)
                          }
                        }}
                        title="Mark Completed"
                      >
                        <CheckCircle2 size={13} />
                        Done
                      </button>
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        style={{ padding: '6px 10px', fontSize: '12px' }}
                        onClick={async () => {
                          setErrorMessage('')
                          try {
                            await onAdminUpdateStatus(
                              reservation.id,
                              'cancelled'
                            )
                          } catch (err) {
                            setErrorMessage(err.message)
                          }
                        }}
                        title="Cancel Reservation"
                      >
                        <XCircle size={13} />
                      </button>
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  const availableSlots = slots.filter((slot) => slot.status === 'available')
  const selectedParking = parkingData.find(
    (p) => Number(p.id) === Number(activeParkingId)
  )

  const startIso =
    formData.date && formData.startTime
      ? new Date(`${formData.date}T${formData.startTime}:00`).toISOString()
      : ''
  const endIso =
    formData.date && formData.endTime
      ? new Date(`${formData.date}T${formData.endTime}:00`).toISOString()
      : ''

  const estHours =
    startIso && endIso && Date.parse(endIso) > Date.parse(startIso)
      ? calculateHours(startIso, endIso)
      : 0
  const estTotal = selectedParking
    ? Math.round(estHours * Number(selectedParking.price_per_hour || 0))
    : 0

  async function handleSubmit(event) {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')

    if (!activeSlotId) {
      setErrorMessage('Please select an available parking slot.')
      return
    }
    if (!formData.vehicleNumber.trim()) {
      setErrorMessage('Please enter your vehicle plate number.')
      return
    }
    if (!startIso || !endIso || Date.parse(endIso) <= Date.parse(startIso)) {
      setErrorMessage('End time must be later than start time.')
      return
    }

    setIsSubmitting(true)
    try {
      await onReservationCreated({
        parking_slot_id: Number(activeSlotId),
        start_time: startIso,
        end_time: endIso,
        vehicle_number: formData.vehicleNumber.trim(),
      })

      setSuccessMessage(
        'Reservation confirmed! You can complete payment now or view it in My Reservations.'
      )
      setUserSlotId('')
      setFormData((prev) => ({ ...prev, vehicleNumber: '' }))
      setReloadSlotsCount((c) => c + 1)
    } catch (err) {
      setErrorMessage(err.message || 'Failed to create reservation.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Make a Reservation</h2>
          <p>Reserve an available parking slot for your vehicle.</p>
        </div>
      </div>

      {successMessage && <p className="success-message">{successMessage}</p>}

      <div className="form-card" style={{ maxWidth: '720px' }}>
        <form onSubmit={handleSubmit}>
          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="res-parking">Parking Location</label>
              <select
                id="res-parking"
                value={activeParkingId}
                onChange={(e) => {
                  setErrorMessage('')
                  setUserParkingId(e.target.value)
                  setUserSlotId('')
                }}
                required
              >
                {parkingData.map((parking) => (
                  <option key={parking.id} value={parking.id}>
                    {parking.name} ({parking.address} · Rp{' '}
                    {Number(parking.price_per_hour).toLocaleString('id-ID')}/hr)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="res-slot">Available Parking Slot</label>
              <select
                id="res-slot"
                value={activeSlotId}
                onChange={(e) => {
                  setErrorMessage('')
                  setUserSlotId(e.target.value)
                }}
                disabled={slotsLoading || availableSlots.length === 0}
                required
              >
                <option value="">
                  {slotsLoading ? 'Loading slots...' : 'Select an open slot'}
                </option>
                {availableSlots.map((slot) => (
                  <option key={slot.id} value={slot.id}>
                    {slot.slot_number} (Available)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!slotsLoading && availableSlots.length === 0 && (
            <p className="form-message">
              No available slots for this parking location. Please choose
              another location.
            </p>
          )}

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="res-date">Reservation Date</label>
              <input
                id="res-date"
                type="date"
                value={formData.date}
                onChange={(e) => {
                  setErrorMessage('')
                  setFormData({ ...formData, date: e.target.value })
                }}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="res-vehicle">Vehicle Plate Number</label>
              <input
                id="res-vehicle"
                type="text"
                placeholder="Example: B 1234 ABC"
                value={formData.vehicleNumber}
                onChange={(e) => {
                  setErrorMessage('')
                  setFormData({ ...formData, vehicleNumber: e.target.value })
                }}
                required
              />
            </div>
          </div>

          <div className="form-grid-2">
            <div className="form-field">
              <label htmlFor="res-start">Start Time</label>
              <input
                id="res-start"
                type="time"
                value={formData.startTime}
                onChange={(e) => {
                  setErrorMessage('')
                  setFormData({ ...formData, startTime: e.target.value })
                }}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="res-end">End Time</label>
              <input
                id="res-end"
                type="time"
                value={formData.endTime}
                onChange={(e) => {
                  setErrorMessage('')
                  setFormData({ ...formData, endTime: e.target.value })
                }}
                required
              />
            </div>
          </div>

          {estHours > 0 && selectedParking && (
            <div className="payment-summary">
              <p>
                <strong>Estimated Duration:</strong> {estHours} hour(s) at Rp{' '}
                {Number(selectedParking.price_per_hour).toLocaleString('id-ID')}
                /hour
              </p>
              <p className="total-line">
                Estimated Total: Rp {estTotal.toLocaleString('id-ID')}
              </p>
            </div>
          )}

          {errorMessage && <p className="error-message">{errorMessage}</p>}

          <button
            type="submit"
            className="btn-primary"
            disabled={isSubmitting || availableSlots.length === 0}
            style={{ marginTop: '6px' }}
          >
            <Car size={16} />
            {isSubmitting ? 'Confirming Reservation...' : 'Confirm Reservation'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ReservationManager
