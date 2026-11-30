import { useEffect, useState } from 'react'
import {
  Banknote,
  Clock,
  Copy,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import {
  calculateHours,
  formatDateTimeRange,
  formatVehicleLabel,
} from '../api'

function formatCountdown(msRemaining) {
  if (msRemaining <= 0) return '00:00 (Expired)'
  const totalSecs = Math.floor(msRemaining / 1000)
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function Payment({
  reservationData,
  initialReservationId,
  onGeneratePayment,
  onVerifyPayment,
  onNavigate,
}) {
  const unpaidReservations = reservationData.filter(
    (r) => String(r.status).toLowerCase() === 'confirmed'
  )

  const [userSelectedId, setUserSelectedId] = useState('')
  const [paymentMethod, setPaymentMethod] = useState('QRIS')
  const [activeInvoice, setActiveInvoice] = useState(null)
  const [verificationCode, setVerificationCode] = useState('')
  const [nowTick, setNowTick] = useState(() => Date.now())

  const [isGenerating, setIsGenerating] = useState(false)
  const [isVerifying, setIsVerifying] = useState(false)
  const [copied, setCopied] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [infoMessage, setInfoMessage] = useState('')

  const selectedReservationId =
    userSelectedId ||
    (initialReservationId &&
    unpaidReservations.some(
      (r) => Number(r.id) === Number(initialReservationId)
    )
      ? String(initialReservationId)
      : unpaidReservations[0]?.id
        ? String(unpaidReservations[0].id)
        : '')

  const selectedReservation = unpaidReservations.find(
    (r) => Number(r.id) === Number(selectedReservationId)
  )

  // Live 1-second countdown timer for QRIS expiry
  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  // Restore existing pending QRIS invoice if reservation already has one
  const invoiceForSelected =
    activeInvoice &&
    Number(activeInvoice.reservation_id) === Number(selectedReservation?.id)
      ? activeInvoice
      : selectedReservation?.payment_code &&
          selectedReservation?.qr_code_url &&
          selectedReservation?.payment_status === 'pending'
        ? {
            id: selectedReservation.payment_id,
            reservation_id: selectedReservation.id,
            amount: selectedReservation.payment_amount,
            payment_method: selectedReservation.payment_method || 'QRIS',
            payment_code: selectedReservation.payment_code,
            qr_code_url: selectedReservation.qr_code_url,
            expires_at: selectedReservation.payment_expires_at,
          }
        : null

  const expiresMs = invoiceForSelected?.expires_at
    ? Date.parse(invoiceForSelected.expires_at) - nowTick
    : 0
  const isExpired = Boolean(invoiceForSelected) && expiresMs <= 0

  const pricePerHour = Number(selectedReservation?.price_per_hour || 0)
  const durationHours = selectedReservation
    ? calculateHours(
        selectedReservation.start_time,
        selectedReservation.end_time
      )
    : 0
  const totalAmount = Math.max(1000, Math.round(pricePerHour * durationHours))

  async function handleGenerateQris(forceNew = false) {
    if (!selectedReservation) return
    setErrorMessage('')
    setInfoMessage('')
    setIsGenerating(true)

    try {
      const payment = await onGeneratePayment(
        selectedReservation.id,
        paymentMethod,
        forceNew
      )
      setActiveInvoice(payment)
      setVerificationCode('')
      setInfoMessage(
        'Scan the QRIS code below, then enter your unique 10-character Payment Code to verify the transaction.'
      )
    } catch (err) {
      setErrorMessage(err.message || 'Could not generate QRIS payment code.')
    } finally {
      setIsGenerating(false)
    }
  }

  async function handleVerifySubmit(event) {
    event.preventDefault()
    if (!selectedReservation || !invoiceForSelected) return
    setErrorMessage('')
    setInfoMessage('')

    if (!verificationCode.trim()) {
      setErrorMessage('Please enter the Payment Code shown on your QRIS card.')
      return
    }

    setIsVerifying(true)
    try {
      await onVerifyPayment(
        selectedReservation.id,
        verificationCode.trim().toUpperCase()
      )
    } catch (err) {
      setErrorMessage(err.message || 'Payment verification failed.')
    } finally {
      setIsVerifying(false)
    }
  }

  async function handleCopyCode() {
    if (!invoiceForSelected?.payment_code) return
    try {
      await navigator.clipboard.writeText(invoiceForSelected.payment_code)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // Fallback: fill verification input directly
    }
  }

  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <h2>QRIS Payment &amp; Verification</h2>
          <p>
            Generate your QRIS invoice, scan the QR code within the validity
            window, and verify using your unique payment code.
          </p>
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
        <div className="dashboard-analytics-grid">
          {/* Left Pane: Booking Summary & Method */}
          <div className="form-card" style={{ marginBottom: 0 }}>
            <h3>1. Select Reservation &amp; Method</h3>

            <div className="form-field">
              <label htmlFor="pay-reservation">Unpaid Reservation</label>
              <select
                id="pay-reservation"
                value={selectedReservationId}
                onChange={(e) => {
                  setErrorMessage('')
                  setInfoMessage('')
                  setVerificationCode('')
                  setUserSelectedId(e.target.value)
                }}
              >
                {unpaidReservations.map((res) => (
                  <option key={res.id} value={res.id}>
                    {res.parking_name} · Slot {res.slot_number} (
                    {formatVehicleLabel(res.vehicle_type)})
                  </option>
                ))}
              </select>
            </div>

            {selectedReservation && (
              <div className="payment-summary" style={{ marginTop: '14px' }}>
                <h3 style={{ marginBottom: '10px', fontSize: '15px' }}>
                  <Banknote size={15} style={{ verticalAlign: '-2px' }} />{' '}
                  Booking Summary
                </h3>
                <p>
                  Location: <strong>{selectedReservation.parking_name}</strong>{' '}
                  ({selectedReservation.parking_address})
                </p>
                <p>
                  Slot: <strong>{selectedReservation.slot_number}</strong> ·{' '}
                  <strong>
                    {formatVehicleLabel(selectedReservation.vehicle_type)}
                  </strong>{' '}
                  ({selectedReservation.vehicle_number})
                </p>
                <p>
                  Schedule:{' '}
                  {formatDateTimeRange(
                    selectedReservation.start_time,
                    selectedReservation.end_time
                  )}
                </p>
                <p>
                  Rate: Rp {pricePerHour.toLocaleString('id-ID')}/hr ×{' '}
                  {durationHours} hour(s)
                </p>

                <div className="total-line">
                  Total Amount: Rp {totalAmount.toLocaleString('id-ID')}
                </div>
              </div>
            )}

            <div className="form-field" style={{ marginTop: '12px' }}>
              <label htmlFor="pay-method">Payment Channel</label>
              <select
                id="pay-method"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
              >
                <option value="QRIS">QRIS (All E-Wallets &amp; Mobile Banking)</option>
                <option value="E-Wallet">E-Wallet (GoPay / OVO / DANA)</option>
                <option value="Virtual Account">Virtual Account</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>

            <button
              type="button"
              className="btn-primary"
              disabled={!selectedReservation || isGenerating}
              onClick={() => handleGenerateQris(Boolean(invoiceForSelected))}
              style={{ marginTop: '16px', width: '100%' }}
            >
              {invoiceForSelected ? (
                <RefreshCw size={16} />
              ) : (
                <QrCode size={16} />
              )}
              {isGenerating
                ? 'Generating QRIS...'
                : invoiceForSelected
                  ? 'Generate Fresh QRIS Code'
                  : 'Pay Now · Generate QRIS'}
            </button>
          </div>

          {/* Right Pane: QRIS Code, Payment Code, Expiry Countdown & Verification */}
          <div className="form-card" style={{ marginBottom: 0 }}>
            <h3>2. Scan QRIS &amp; Authenticate Payment</h3>

            {infoMessage && <p className="success-message">{infoMessage}</p>}
            {errorMessage && (
              <p className="error-message" style={{ marginBottom: '12px' }}>
                {errorMessage}
              </p>
            )}

            {!invoiceForSelected ? (
              <div className="empty-card" style={{ padding: '32px 16px' }}>
                <div className="icon-badge brand lg">
                  <QrCode size={32} />
                </div>
                <h3>QRIS Ready to Generate</h3>
                <p>
                  Click <strong>Pay Now · Generate QRIS</strong> on the left to
                  create your scannable QR code, unique payment code, and
                  30-minute validity timer.
                </p>
              </div>
            ) : (
              <div className="qris-invoice-box">
                <div className="qris-header-strip">
                  <strong>QRIS · ON-PARK MERCHANT</strong>
                  <span
                    className={`qris-timer-pill ${isExpired ? 'expired' : ''}`}
                  >
                    <Clock size={13} />
                    {formatCountdown(expiresMs)}
                  </span>
                </div>

                <div className="qris-image-frame">
                  <img
                    src={invoiceForSelected.qr_code_url}
                    alt="On-Park QRIS Code"
                    className="qris-qr-img"
                  />
                </div>

                <div className="qris-code-banner">
                  <div>
                    <small>UNIQUE PAYMENT CODE</small>
                    <strong>{invoiceForSelected.payment_code}</strong>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '7px 11px', fontSize: '12px' }}
                      onClick={handleCopyCode}
                    >
                      <Copy size={13} />
                      {copied ? 'Copied!' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      style={{ padding: '7px 11px', fontSize: '12px' }}
                      onClick={() =>
                        setVerificationCode(invoiceForSelected.payment_code)
                      }
                    >
                      Use Code
                    </button>
                  </div>
                </div>

                <p className="qris-expiry-caption">
                  Valid until:{' '}
                  <strong>
                    {new Date(invoiceForSelected.expires_at).toLocaleTimeString(
                      'en-GB',
                      {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      }
                    )}
                  </strong>{' '}
                  · Amount:{' '}
                  <strong>
                    Rp{' '}
                    {Number(
                      invoiceForSelected.amount || totalAmount
                    ).toLocaleString('id-ID')}
                  </strong>
                </p>

                {isExpired ? (
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => handleGenerateQris(true)}
                    style={{ width: '100%', marginTop: '10px' }}
                  >
                    <RefreshCw size={15} />
                    QRIS Expired — Generate New QRIS Code
                  </button>
                ) : (
                  <form
                    onSubmit={handleVerifySubmit}
                    style={{ marginTop: '14px' }}
                  >
                    <div className="form-field">
                      <label htmlFor="verify-code-input">
                        Enter Payment Code to Verify Transaction
                      </label>
                      <input
                        id="verify-code-input"
                        type="text"
                        placeholder={`Type ${invoiceForSelected.payment_code}`}
                        value={verificationCode}
                        onChange={(e) =>
                          setVerificationCode(e.target.value.toUpperCase())
                        }
                        style={{
                          letterSpacing: '0.1em',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                        }}
                        required
                      />
                    </div>

                    <button
                      type="submit"
                      className="btn-cta-bronze"
                      disabled={isVerifying}
                      style={{ width: '100%', marginTop: '8px' }}
                    >
                      {isVerifying ? (
                        'Verifying Payment...'
                      ) : (
                        <>
                          <ShieldCheck size={16} />
                          Verify &amp; Confirm QRIS Payment
                        </>
                      )}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default Payment
