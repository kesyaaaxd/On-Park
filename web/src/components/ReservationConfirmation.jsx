import { ArrowLeft, CheckCircle2, ReceiptText } from 'lucide-react'
import {
  formatDateTimeRange,
  formatLabelStatus,
  formatVehicleLabel,
} from '../api'

function ReservationConfirmation({
  reservationData,
  confirmedReservationId,
  onNavigate,
}) {
  const paidReservations = reservationData.filter((r) =>
    ['paid', 'completed'].includes(String(r.status).toLowerCase())
  )

  const targetReservation =
    (confirmedReservationId &&
      paidReservations.find(
        (r) => Number(r.id) === Number(confirmedReservationId)
      )) ||
    paidReservations[0]

  if (!targetReservation) {
    return (
      <div className="page-container">
        <div className="confirmation-card">
          <div
            className="icon-badge neutral lg"
            style={{ margin: '0 auto 16px' }}
          >
            <ReceiptText size={30} />
          </div>
          <h2>No Confirmation Available</h2>
          <p className="confirmation-message">
            You don&apos;t have a verified paid reservation yet.
          </p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('reservations')}
          >
            Make a Reservation
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="page-container">
      <div className="confirmation-card">
        <div className="confirmation-icon">
          <CheckCircle2 size={38} />
        </div>

        <h2>Payment Verified &amp; Confirmed!</h2>
        <p className="confirmation-message">
          Your QRIS payment has been authenticated and your parking slot is
          ready.
        </p>

        <div className="confirmation-details">
          <div className="detail-row">
            <span>Parking Location</span>
            <strong>{targetReservation.parking_name}</strong>
          </div>

          <div className="detail-row">
            <span>Address</span>
            <strong>{targetReservation.parking_address}</strong>
          </div>

          <div className="detail-row">
            <span>Parking Slot</span>
            <strong>
              {targetReservation.slot_number} (
              {formatVehicleLabel(targetReservation.vehicle_type)})
            </strong>
          </div>

          <div className="detail-row">
            <span>Schedule</span>
            <strong>
              {formatDateTimeRange(
                targetReservation.start_time,
                targetReservation.end_time
              )}
            </strong>
          </div>

          <div className="detail-row">
            <span>Vehicle</span>
            <strong>
              {formatVehicleLabel(targetReservation.vehicle_type)} ·{' '}
              {targetReservation.vehicle_number}
            </strong>
          </div>

          <div className="detail-row">
            <span>Payment Method</span>
            <strong>{targetReservation.payment_method || 'QRIS'}</strong>
          </div>

          {targetReservation.payment_code && (
            <div className="detail-row">
              <span>Verified Payment Code</span>
              <strong>{targetReservation.payment_code}</strong>
            </div>
          )}

          <div className="detail-row">
            <span>Reservation Status</span>
            <strong>{formatLabelStatus(targetReservation.status)}</strong>
          </div>

          <div className="detail-row total-row">
            <span>Total Paid</span>
            <strong>
              Rp{' '}
              {Number(targetReservation.payment_amount || 0).toLocaleString(
                'id-ID'
              )}
            </strong>
          </div>
        </div>

        <div className="confirmation-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => onNavigate('my-reservations')}
          >
            <ReceiptText size={15} />
            My Reservations
          </button>

          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('dashboard')}
          >
            <ArrowLeft size={15} />
            Back to Dashboard
          </button>
        </div>
      </div>
    </div>
  )
}

export default ReservationConfirmation
