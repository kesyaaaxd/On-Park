import { useState } from 'react'
import {
  Banknote,
  Bike,
  Car,
  CheckCircle2,
  Clock,
  Plus,
  QrCode,
  ReceiptText,
  SquareParking,
  Trash2,
  XCircle,
} from 'lucide-react'
import {
  formatDateTimeRange,
  formatLabelStatus,
  formatVehicleLabel,
} from '../api'

function MyReservations({
  reservationData,
  onCancelReservation,
  onDeleteReservation,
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

  async function handleDelete(reservationId) {
    setErrorMessage('')
    setBusyId(reservationId)
    try {
      await onDeleteReservation(reservationId)
    } catch (err) {
      setErrorMessage(err.message || 'Could not delete reservation.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>My Reservations</h2>
          <p>
            Manage your bookings, complete QRIS payments, or cancel/remove
            unpaid reservations.
          </p>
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
            const isBusy = busyId === reservation.id
            const vType = String(
              reservation.vehicle_type || 'mobil'
            ).toLowerCase()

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
                    <strong>
                      {reservation.slot_number} ({formatVehicleLabel(vType)})
                    </strong>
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
                      {vType === 'motor' ? (
                        <Bike size={14} />
                      ) : (
                        <Car size={14} />
                      )}
                      Vehicle
                    </span>
                    <strong>
                      {formatVehicleLabel(vType)} · {reservation.vehicle_number}
                    </strong>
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
                            {reservation.payment_method || 'QRIS'}
                          </strong>
                          {reservation.payment_code
                            ? ` · Code: ${reservation.payment_code}`
                            : ''}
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

                {normalizedStatus === 'confirmed' &&
                  reservation.payment_code &&
                  reservation.payment_status === 'pending' && (
                    <div
                      className="payment-info"
                      style={{
                        background: 'var(--warning-soft)',
                        borderColor: 'var(--warning-border)',
                      }}
                    >
                      <div className="icon-badge warning sm">
                        <QrCode size={16} />
                      </div>
                      <div>
                        <p>
                          Pending QRIS Code:{' '}
                          <strong>{reservation.payment_code}</strong>
                        </p>
                        <p>
                          Click <strong>Pay / Verify QRIS</strong> below to scan
                          the QR code and verify before it expires.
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
                        disabled={isBusy}
                        onClick={() => handleCancel(reservation.id)}
                      >
                        <XCircle size={15} />
                        {isBusy ? 'Working...' : 'Cancel Reservation'}
                      </button>

                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={isBusy}
                        onClick={() => handleDelete(reservation.id)}
                        title="Delete unpaid reservation"
                      >
                        <Trash2 size={15} />
                        Delete
                      </button>

                      <button
                        type="button"
                        className="btn-primary"
                        disabled={isBusy}
                        onClick={() =>
                          onNavigate('payment', {
                            reservationId: reservation.id,
                          })
                        }
                      >
                        <QrCode size={15} />
                        {reservation.payment_code
                          ? 'Pay / Verify QRIS'
                          : 'Pay with QRIS'}
                      </button>
                    </>
                  )}

                  {(normalizedStatus === 'cancelled' ||
                    normalizedStatus === 'completed') && (
                    <button
                      type="button"
                      className="btn-danger-ghost"
                      disabled={isBusy}
                      onClick={() => handleDelete(reservation.id)}
                    >
                      <Trash2 size={15} />
                      {isBusy ? 'Removing...' : 'Delete from History'}
                    </button>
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
                      View Receipt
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
