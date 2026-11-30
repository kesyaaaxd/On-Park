import { useEffect, useState } from 'react'
import {
  Bike,
  CalendarCheck,
  Car,
  CheckCircle2,
  QrCode,
  XCircle,
} from 'lucide-react'
import {
  AuthError,
  apiFetch,
  calculateHours,
  formatDateTimeRange,
  formatLabelStatus,
  formatVehicleLabel,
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
  onAdminVerifyPayment,
  onNavigate,
  onAuthExpired,
}) {
  const isAdmin = currentUser.role === 'admin'
  const defaults = getDefaultBookingTimes()

  const [userParkingId, setUserParkingId] = useState('')
  const [userVehicleType, setUserVehicleType] = useState('')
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
  const [statusFilter, setStatusFilter] = useState('all')

  const activeParkingId =
    userParkingId || bookingDraft?.locationId || parkingData[0]?.id || ''
  const activeVehicleType =
    userVehicleType || bookingDraft?.vehicleType || 'mobil'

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
            <p>
              View, monitor, verify QRIS payments, and update client parking
              reservations.
            </p>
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
              <span>Status / Code</span>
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
                <span>
                  <strong>
                    {formatVehicleLabel(reservation.vehicle_type)}
                  </strong>
                  <br />
                  <small style={{ color: 'var(--text-muted)' }}>
                    {reservation.vehicle_number}
                  </small>
                </span>
                <span>
                  <span
                    className={`table-badge status-${String(reservation.status).toLowerCase()}`}
                  >
                    {formatLabelStatus(reservation.status)}
                  </span>
                  {reservation.payment_code && (
                    <small
                      style={{
                        display: 'block',
                        fontSize: '11px',
                        marginTop: '3px',
                        color: 'var(--text-muted)',
                      }}
                    >
                      {reservation.payment_code}
                    </small>
                  )}
                </span>
                <span style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                  {reservation.status === 'confirmed' &&
                    reservation.payment_id &&
                    !reservation.payment_verified && (
                      <button
                        type="button"
                        className="btn-primary"
                        style={{ padding: '6px 10px', fontSize: '11.5px' }}
                        onClick={async () => {
                          setErrorMessage('')
                          try {
                            await onAdminVerifyPayment(reservation.id)
                          } catch (err) {
                            setErrorMessage(err.message)
                          }
                        }}
                        title="Verify QRIS Payment"
                      >
                        <QrCode size={13} />
                        Verify
                      </button>
                    )}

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

  // Filter open slots strictly by selected vehicleType (Evaluasi 7B & 7C)
  const availableMatchingSlots = slots.filter(
    (slot) =>
      slot.status === 'available' &&
      String(slot.vehicle_type || 'mobil').toLowerCase() === activeVehicleType
  )

  const resolvedSlotId =
    userSlotId !== null &&
    availableMatchingSlots.some((s) => String(s.id) === String(userSlotId))
      ? String(userSlotId)
      : bookingDraft?.slotId &&
          availableMatchingSlots.some(
            (s) => String(s.id) === String(bookingDraft.slotId)
          )
        ? String(bookingDraft.slotId)
        : availableMatchingSlots[0]
          ? String(availableMatchingSlots[0].id)
          : ''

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

    if (!resolvedSlotId) {
      setErrorMessage(
        `Please select an available ${formatVehicleLabel(activeVehicleType)} parking slot.`
      )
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
      const created = await onReservationCreated({
        parking_slot_id: Number(resolvedSlotId),
        start_time: startIso,
        end_time: endIso,
        vehicle_number: formData.vehicleNumber.trim(),
        vehicle_type: activeVehicleType,
      })

      setReloadSlotsCount((c) => c + 1)
      if (onNavigate && created?.id) {
        onNavigate('payment', { reservationId: created.id })
      }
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
          <p>
            Choose your vehicle type (Mobil or Motor), pick a matching open
            slot, and proceed to QRIS payment.
          </p>
        </div>
      </div>

      <div className="form-card" style={{ maxWidth: '760px' }}>
        <form onSubmit={handleSubmit}>
          {/* Vehicle Type Selector (Evaluasi 7B) */}
          <div className="form-field">
            <label>Vehicle Type</label>
            <div className="vehicle-type-toggle">
              <button
                type="button"
                className={`vehicle-type-option ${activeVehicleType === 'mobil' ? 'active' : ''}`}
                onClick={() => {
                  setErrorMessage('')
                  setUserVehicleType('mobil')
                  setUserSlotId('')
                }}
              >
                <Car size={18} />
                <div>
                  <strong>Mobil (Car)</strong>
                  <span>Standard four-wheel bay</span>
                </div>
              </button>

              <button
                type="button"
                className={`vehicle-type-option ${activeVehicleType === 'motor' ? 'active' : ''}`}
                onClick={() => {
                  setErrorMessage('')
                  setUserVehicleType('motor')
                  setUserSlotId('')
                }}
              >
                <Bike size={18} />
                <div>
                  <strong>Motor (Motorcycle)</strong>
                  <span>Dedicated two-wheel bay</span>
                </div>
              </button>
            </div>
          </div>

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
                    {parking.name} (Rp{' '}
                    {Number(parking.price_per_hour).toLocaleString('id-ID')}/hr)
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="res-slot">
                Available {formatVehicleLabel(activeVehicleType)} Slot
              </label>
              <select
                id="res-slot"
                value={resolvedSlotId}
                onChange={(e) => {
                  setErrorMessage('')
                  setUserSlotId(e.target.value)
                }}
                disabled={slotsLoading || availableMatchingSlots.length === 0}
                required
              >
                {slotsLoading ? (
                  <option value="">Loading slots...</option>
                ) : availableMatchingSlots.length === 0 ? (
                  <option value="">
                    No open {formatVehicleLabel(activeVehicleType)} slots
                  </option>
                ) : (
                  availableMatchingSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.slot_number} ({formatVehicleLabel(slot.vehicle_type)}{' '}
                      · Available)
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          {!slotsLoading && availableMatchingSlots.length === 0 && (
            <p className="form-message">
              No available {formatVehicleLabel(activeVehicleType)} slots at this
              location right now. Try switching vehicle type or choosing another
              location.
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
                placeholder={
                  activeVehicleType === 'motor'
                    ? 'Example: B 4567 XYZ'
                    : 'Example: B 1234 ABC'
                }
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
                <strong>Vehicle Type:</strong>{' '}
                {formatVehicleLabel(activeVehicleType)}
              </p>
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
            disabled={isSubmitting || availableMatchingSlots.length === 0}
            style={{ marginTop: '6px' }}
          >
            <QrCode size={16} />
            {isSubmitting
              ? 'Creating Reservation...'
              : 'Reserve & Continue to QRIS Payment'}
          </button>
        </form>
      </div>
    </div>
  )
}

export default ReservationManager
