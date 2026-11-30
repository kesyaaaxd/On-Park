import { useState } from 'react'
import { Banknote, CreditCard } from 'lucide-react'
import { calculateHours, formatDateTimeRange } from '../api'

function Payment({
  reservationData,
  initialReservationId,
  onSubmitPayment,
  onNavigate,
}) {
  const unpaidReservations = reservationData.filter(
    (r) => String(r.status).toLowerCase() === 'confirmed'
  )

  const [userSelectedId, setUserSelectedId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('E-Wallet')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  // Derived selection: user choice -> navigation prop -> first unpaid reservation
  const selectedReservationId =
    userSelectedId ||
    (initialReservationId &&
    unpaidReservations.some((r) => Number(r.id) === Number(initialReservationId))
      ? String(initialReservationId)
      : unpaidReservations[0]?.id
        ? String(unpaidReservations[0].id)
        : '')

  const selectedReservation = unpaidReservations.find(
    (r) => Number(r.id) === Number(selectedReservationId)
  )

  const pricePerHour = Number(selectedReservation?.price_per_hour || 0)
  const durationHours = selectedReservation
    ? calculateHours(
        selectedReservation.start_time,
        selectedReservation.end_time
      )
    : 0
  const totalAmount = Math.round(pricePerHour * durationHours)

  async function handleSubmit(event) {
    event.preventDefault()
    if (!selectedReservation) return
    setErrorMessage('')
    setIsSubmitting(true)

    try {
      await onSubmitPayment(selectedReservation.id, paymentMethod)
    } catch (err) {
      setErrorMessage(err.message || 'Payment could not be completed.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>Payment</h2>
          <p>Complete your confirmed parking reservation payment.</p>
        </div>
      </div>

      {unpaidReservations.length === 0 ? (
        <div className="form-card empty-card">
          <div className="icon-badge neutral lg">
            <Banknote size={28} />
          </div>
          <h3>No Pending Payment</h3>
          <p>
            You don&apos;t have any unpaid confirmed reservations right now.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('reservations')}
          >
            Make a Reservation
          </button>
        </div>
      ) : (
        <div className="payment-layout">
          <div className="form-card">
            <h3>Select Reservation</h3>

            <form onSubmit={handleSubmit}>
              <label htmlFor="pay-reservation">Confirmed Reservation</label>
              <select
                id="pay-reservation"
                value={selectedReservationId}
                onChange={(e) => {
                  setErrorMessage('')
                  setUserSelectedId(e.target.value)
                }}
                required
              >
                <option value="">Select a reservation</option>
                {unpaidReservations.map((res) => (
                  <option key={res.id} value={res.id}>
                    {res.parking_name} · Slot {res.slot_number} (
                    {formatDateTimeRange(res.start_time, res.end_time)})
                  </option>
                ))}
              </select>

              {selectedReservation && (
                <div className="payment-summary">
                  <h3 style={{ marginBottom: '10px', fontSize: '15px' }}>
                    <Banknote size={15} style={{ verticalAlign: '-2px' }} />{' '}
                    Payment Summary
                  </h3>
                  <p>
                    Location: <strong>{selectedReservation.parking_name}</strong>{' '}
                    ({selectedReservation.parking_address})
                  </p>
                  <p>
                    Slot: <strong>{selectedReservation.slot_number}</strong>
                  </p>
                  <p>
                    Schedule:{' '}
                    {formatDateTimeRange(
                      selectedReservation.start_time,
                      selectedReservation.end_time
                    )}
                  </p>
                  <p>Vehicle: {selectedReservation.vehicle_number}</p>
                  <p>
                    Price per hour: Rp {pricePerHour.toLocaleString('id-ID')}
                  </p>
                  <p>Duration: {durationHours} hour(s)</p>

                  <div className="total-line">
                    Total: Rp {totalAmount.toLocaleString('id-ID')}
                  </div>
                </div>
              )}

              <label htmlFor="pay-method">Payment Method</label>
              <select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="E-Wallet">E-Wallet</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Virtual Account">Virtual Account</option>
                <option value="Cash">Cash</option>
              </select>

              {errorMessage && <p className="error-message">{errorMessage}</p>}

              <button
                type="submit"
                className="btn-primary"
                disabled={!selectedReservation || isSubmitting}
                style={{ marginTop: '8px' }}
              >
                <CreditCard size={16} />
                {isSubmitting ? 'Processing Payment...' : 'Pay Now'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Payment
