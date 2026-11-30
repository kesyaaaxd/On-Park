import { useState } from 'react'
import {
  Banknote,
  Car,
  CheckCircle2,
  Clock,
  CreditCard,
  Plus,
  ReceiptText,
  SquareParking,
  XCircle,
} from 'lucide-react'
import { formatDateTimeRange, formatLabelStatus } from '../api'

function MyReservations({
  reservationData,
  onCancelReservation,
  onNavigate,
}) {
  const [busyId, setBusyId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  async function handleCancel(reservationId) {
    setErrorMessage('')
    setBusyId(reservationId)
    try {
      await onCancelReservation(reservationId)
    } catch (err) {
      setErrorMessage(err.message || 'Could not cancel reservation.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>My Reservations</h2>
          <p>View, pay, or cancel your parking reservations.</p>
        </div>

        <button
          type="button"
          className="btn-primary"
          onClick={() => onNavigate('reservations')}
        >
          <Plus size={16} />
          New Reservation
        </button>
      </div>

      {errorMessage && (
        <div style={{ marginBottom: '18px' }}>
          <p className="error-message">{errorMessage}</p>
        </div>
      )}

      {reservationData.length === 0 ? (
        <div className="form-card empty-card">
          <div className="icon-badge neutral lg">
            <ReceiptText size={28} />
          </div>
          <h3>No Reservations Yet</h3>
          <p>You haven&apos;t made any parking reservations yet.</p>
          <button
            type="button"
            className="btn-primary"
            onClick={() => onNavigate('find-parking')}
          >
            <Plus size={16} />
            Find Parking
          </button>
        </div>
      ) : (
        <div className="my-reservation-list">
          {reservationData.map((reservation) => {
            const normalizedStatus = String(reservation.status).toLowerCase()
            const isCancelling = busyId === reservation.id

            return (
              <div className="my-reservation-card" key={reservation.id}>
                <div className="reservation-card-header">
                  <div>
                    <h3>{reservation.parking_name}</h3>
                    <p>{reservation.parking_address}</p>
                  </div>

                  <span
                    className={`reservation-status status-${normalizedStatus}`}
                  >
                    {formatLabelStatus(reservation.status)}
                  </span>
                </div>

                <div className="reservation-info">
                  <div>
                    <span>
                      <SquareParking size={14} />
                      Parking Slot
                    </span>
                    <strong>{reservation.slot_number}</strong>
                  </div>

                  <div>
                    <span>
                      <Clock size={14} />
                      Schedule
                    </span>
                    <strong>
                      {formatDateTimeRange(
                        reservation.start_time,
                        reservation.end_time
                      )}
                    </strong>
                  </div>

                  <div>
                    <span>
                      <Car size={14} />
                      Vehicle
                    </span>
                    <strong>{reservation.vehicle_number}</strong>
                  </div>
                </div>

                {(normalizedStatus === 'paid' ||
                  normalizedStatus === 'completed') &&
                  reservation.payment_amount !== null &&
                  reservation.payment_amount !== undefined && (
                    <div className="payment-info">
                      <div className="icon-badge success sm">
                        <Banknote size={16} />
                      </div>
                      <div>
                        <p>
                          Payment Method:{' '}
                          <strong>
                            {reservation.payment_method || 'Recorded'}
                          </strong>
                        </p>
                        <p>
                          Total Paid:{' '}
                          <strong>
                            Rp{' '}
                            {Number(reservation.payment_amount).toLocaleString(
                              'id-ID'
                            )}
                          </strong>
                        </p>
                      </div>
                    </div>
                  )}

                <div className="reservation-card-actions">
                  {normalizedStatus === 'confirmed' && (
                    <>
                      <button
                        type="button"
                        className="btn-danger-ghost"
                        disabled={isCancelling}
                        onClick={() => handleCancel(reservation.id)}
                      >
                        <XCircle size={15} />
                        {isCancelling ? 'Cancelling...' : 'Cancel Reservation'}
                      </button>

                      <button
                        type="button"
                        className="btn-primary"
                        disabled={isCancelling}
                        onClick={() =>
                          onNavigate('payment', {
                            reservationId: reservation.id,
                          })
                        }
                      >
                        <CreditCard size={15} />
                        Pay Now
                      </button>
                    </>
                  )}

                  {normalizedStatus === 'paid' && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() =>
                        onNavigate('confirmation', {
                          reservationId: reservation.id,
                        })
                      }
                    >
                      <CheckCircle2 size={15} />
                      View Confirmation
                    </button>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default MyReservations
