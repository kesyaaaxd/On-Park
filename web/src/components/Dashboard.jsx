import {
  Bike,
  CalendarCheck,
  CalendarClock,
  Car,
  MapPin,
  Search,
} from 'lucide-react'
import {
  DEFAULT_LOCATION_IMAGE,
  extractCityLabel,
  formatDateTimeRange,
  formatLabelStatus,
  formatVehicleLabel,
} from '../api'

function Dashboard({
  currentUser,
  parkingLocations,
  reservations,
  onNavigate,
}) {
  const isAdmin = currentUser.role === 'admin'
  const displayName = currentUser.fullName || currentUser.username
  const todayStr = new Date().toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })

  if (isAdmin) {
    const totalLocations = parkingLocations.length
    const totalSlots = parkingLocations.reduce(
      (sum, loc) => sum + Number(loc.slot_count ?? loc.total_slots ?? 0),
      0
    )
    const availableSlots = parkingLocations.reduce(
      (sum, loc) => sum + Number(loc.available_slots ?? 0),
      0
    )
    const occupiedSlots = Math.max(0, totalSlots - availableSlots)
    const occupancyPct =
      totalSlots > 0 ? Math.round((occupiedSlots / totalSlots) * 100) : 0
    const totalReservations = reservations.length

    const radius = 54
    const circumference = 2 * Math.PI * radius
    const strokeDashoffset =
      circumference - (occupancyPct / 100) * circumference

    const roomiestLocation = [...parkingLocations].sort(
      (a, b) => Number(b.available_slots || 0) - Number(a.available_slots || 0)
    )[0]

    return (
      <div className="dashboard page-container">
        <div className="dashboard-welcome-row">
          <div>
            <h2>Welcome back, {displayName}!</h2>
            <p>Here&apos;s what&apos;s happening across your parking network.</p>
          </div>
          <div className="date-pill">{todayStr} · Today</div>
        </div>

        <div className="dashboard-cards">
          <div className="dashboard-card">
            <div>
              <h3>Total Parking Locations</h3>
              <p className="stat-number">{totalLocations}</p>
              <p className="stat-caption">All locations in one place</p>
            </div>
            <div className="icon-badge">
              <MapPin size={21} />
            </div>
          </div>

          <div className="dashboard-card">
            <div>
              <h3>Total Parking Slots</h3>
              <p className="stat-number">{totalSlots}</p>
              <p className="stat-caption">Mobil &amp; Motor network capacity</p>
            </div>
            <div className="icon-badge">
              <Car size={21} />
            </div>
          </div>

          <div className="dashboard-card">
            <div>
              <h3>Total Reservations</h3>
              <p className="stat-number">{totalReservations}</p>
              <p className="stat-caption">Manage every arrival</p>
            </div>
            <div className="icon-badge">
              <CalendarCheck size={21} />
            </div>
          </div>
        </div>

        <div className="dashboard-analytics-grid">
          <div className="neu-card analytics-card">
            <div className="analytics-card-header">
              <div>
                <h3>Parking Occupancy</h3>
                <p>A snapshot of your {totalSlots} parking spaces</p>
              </div>
              <span className="pill-tag">All locations</span>
            </div>

            {parkingLocations.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>
                No parking locations registered yet.
              </p>
            ) : (
              <div className="occupancy-visual-row">
                <div className="donut-wrap">
                  <svg width="136" height="136" viewBox="0 0 136 136">
                    <circle
                      cx="68"
                      cy="68"
                      r={radius}
                      fill="none"
                      stroke="var(--surface-inset)"
                      strokeWidth="12"
                    />
                    <circle
                      cx="68"
                      cy="68"
                      r={radius}
                      fill="none"
                      stroke="var(--accent)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      transform="rotate(-90 68 68)"
                    />
                  </svg>
                  <div className="donut-center">
                    <strong>{occupancyPct}%</strong>
                    <span>occupied</span>
                  </div>
                </div>

                <div className="location-bars">
                  <div
                    style={{
                      display: 'flex',
                      gap: '16px',
                      fontSize: '12.5px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <span>● {occupiedSlots} reserved/busy</span>
                    <span>○ {availableSlots} available</span>
                  </div>
                  {parkingLocations.slice(0, 4).map((loc) => {
                    const cap = Number(loc.slot_count ?? loc.total_slots ?? 0)
                    const avail = Number(loc.available_slots ?? 0)
                    const used = Math.max(0, cap - avail)
                    const pct = cap > 0 ? Math.round((used / cap) * 100) : 0
                    return (
                      <div key={loc.id}>
                        <div className="bar-row-label">
                          <span>{loc.name}</span>
                          <span>
                            {avail} / {cap} free
                          </span>
                        </div>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="neu-card analytics-card">
            <div className="analytics-card-header">
              <div>
                <h3>Capacity Insights</h3>
                <p>Make the most of every space.</p>
              </div>
            </div>

            <div>
              <span style={{ fontSize: '36px', fontWeight: 800 }}>
                {availableSlots}
              </span>{' '}
              <span style={{ color: 'var(--text-muted)', fontSize: '14px' }}>
                spaces available
              </span>
            </div>

            <div className="insight-inset-box">
              <small>Room to Park</small>
              <strong>
                {roomiestLocation
                  ? `Direct arrivals to ${roomiestLocation.name}`
                  : 'Add your first location'}
              </strong>
              <p>
                {roomiestLocation
                  ? `${roomiestLocation.available_slots} free spaces (${roomiestLocation.available_mobil_slots ?? 0} Mobil · ${roomiestLocation.available_motor_slots ?? 0} Motor) · Rp ${Number(roomiestLocation.price_per_hour).toLocaleString('id-ID')}/hour.`
                  : 'Create a parking location to start monitoring live capacity.'}
              </p>
            </div>
          </div>
        </div>

        <div className="dashboard-analytics-grid">
          <div className="neu-card analytics-card">
            <div className="analytics-card-header">
              <div>
                <h3>Recent Reservations</h3>
                <p>Latest bookings across all facilities</p>
              </div>
              <span className="pill-tag">
                {reservations.length} reservation
                {reservations.length === 1 ? '' : 's'}
              </span>
            </div>

            {reservations.length === 0 ? (
              <p style={{ color: 'var(--text-muted)' }}>
                No reservations recorded yet.
              </p>
            ) : (
              <div className="snapshot-list">
                {reservations.slice(0, 4).map((res) => (
                  <div className="snapshot-row" key={res.id}>
                    <div>
                      <strong style={{ color: 'var(--text)' }}>
                        {res.client_name || res.username}
                      </strong>
                      <div style={{ fontSize: '12px' }}>
                        {res.parking_name} · Slot {res.slot_number} ·{' '}
                        {formatVehicleLabel(res.vehicle_type)} (
                        {res.vehicle_number})
                      </div>
                    </div>
                    <span
                      className={`table-badge status-${String(res.status).toLowerCase()}`}
                    >
                      {formatLabelStatus(res.status)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="neu-card analytics-card">
            <div className="analytics-card-header">
              <div>
                <h3>Operations Snapshot</h3>
                <p>Live platform totals</p>
              </div>
            </div>

            <div className="snapshot-list">
              <div className="snapshot-row">
                <span>Location coverage</span>
                <strong>{totalLocations} locations</strong>
              </div>
              <div className="snapshot-row">
                <span>Parking capacity</span>
                <strong>{totalSlots} spaces</strong>
              </div>
              <div className="snapshot-row">
                <span>Available right now</span>
                <strong>{availableSlots} spaces</strong>
              </div>
              <div className="snapshot-row">
                <span>Reservations recorded</span>
                <strong>{totalReservations} bookings</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="dashboard page-container">
      <div className="dashboard-welcome-row">
        <div>
          <h2>Welcome back, {displayName}!</h2>
          <p>
            Discover available spots on the live map, reserve for motor or
            mobil, and pay via QRIS.
          </p>
        </div>
        <div className="date-pill">{todayStr}</div>
      </div>

      <div className="page-header" style={{ marginBottom: '16px' }}>
        <h3>Available Parking Locations</h3>
        <button
          type="button"
          className="btn-primary"
          onClick={() => onNavigate('find-parking')}
        >
          <Search size={15} />
          Explore Map &amp; Slots
        </button>
      </div>

      {parkingLocations.length === 0 ? (
        <div className="form-card empty-card">
          <h3>No Parking Locations Yet</h3>
          <p>
            Parking locations will appear here once added by an administrator.
          </p>
        </div>
      ) : (
        <div className="parking-list">
          {parkingLocations.map((parking) => (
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
                  {parking.available_mobil_slots ?? 0} Mobil open
                </span>
                <span className="vehicle-pill">
                  <Bike size={13} />
                  {parking.available_motor_slots ?? 0} Motor open
                </span>
              </div>

              <p className="parking-price">
                Rp {Number(parking.price_per_hour).toLocaleString('id-ID')}/hour
              </p>

              <div className="parking-card-actions">
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() =>
                    onNavigate('find-parking', { locationId: parking.id })
                  }
                >
                  <Search size={15} />
                  Map &amp; Slots
                </button>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() =>
                    onNavigate('reservations', { locationId: parking.id })
                  }
                >
                  Reserve
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="neu-card analytics-card">
        <div className="analytics-card-header">
          <div>
            <h3>My Recent Reservations</h3>
            <p>Your latest parking bookings</p>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => onNavigate('my-reservations')}
          >
            Manage All
          </button>
        </div>

        {reservations.length === 0 ? (
          <p style={{ color: 'var(--text-muted)' }}>
            You have no reservations yet. Choose a location above to reserve a
            slot!
          </p>
        ) : (
          <div className="snapshot-list">
            {reservations.slice(0, 4).map((reservation) => (
              <div className="snapshot-row" key={reservation.id}>
                <div
                  style={{ display: 'flex', gap: '12px', alignItems: 'center' }}
                >
                  <div className="icon-badge sm">
                    <CalendarClock size={16} />
                  </div>
                  <div>
                    <strong style={{ color: 'var(--text)' }}>
                      {reservation.parking_name} · Slot {reservation.slot_number}
                    </strong>
                    <div style={{ fontSize: '12.5px' }}>
                      {formatDateTimeRange(
                        reservation.start_time,
                        reservation.end_time
                      )}{' '}
                      · {formatVehicleLabel(reservation.vehicle_type)} (
                      {reservation.vehicle_number})
                    </div>
                  </div>
                </div>
                <span
                  className={`table-badge status-${String(reservation.status).toLowerCase()}`}
                >
                  {formatLabelStatus(reservation.status)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export default Dashboard
