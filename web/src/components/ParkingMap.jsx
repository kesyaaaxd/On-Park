import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Crosshair, MapPin, Search } from 'lucide-react'
import { apiFetch } from '../api'

function createPinIcon(isActive = false) {
  const bg = isActive ? '#A9843B' : '#2B261F'
  const ring = isActive ? '#DFBD69' : '#EFECE3'
  const html = `
    <div style="
      width: 34px;
      height: 34px;
      border-radius: 50% 50% 50% 0;
      background: ${bg};
      border: 3px solid ${ring};
      transform: rotate(-45deg);
      box-shadow: 0 4px 10px rgba(0,0,0,0.32);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div style="
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #DFBD69;
        transform: rotate(45deg);
      "></div>
    </div>
  `
  return L.divIcon({
    className: 'onpark-leaflet-pin',
    html,
    iconSize: [34, 34],
    iconAnchor: [17, 34],
    popupAnchor: [0, -32],
  })
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/**
 * Interactive OpenStreetMap + Leaflet component (Evaluasi 1C).
 * - mode="browse": Displays live parking locations on a real interactive map.
 * - mode="picker": Lets admin search or click any spot on the map to reverse-geocode address + lat/lng.
 */
function ParkingMap({
  mode = 'browse',
  token,
  locations = [],
  selectedLocationId = null,
  onSelectLocation,
  pickerLat = null,
  pickerLng = null,
  onPickCoordinates,
  height = 320,
}) {
  const mapContainerRef = useRef(null)
  const mapInstanceRef = useRef(null)
  const markersLayerRef = useRef(null)
  const onPickRef = useRef(onPickCoordinates)
  const onSelectRef = useRef(onSelectLocation)

  const [searchText, setSearchText] = useState('')
  const [searchResults, setSearchResults] = useState([])
  const [isSearching, setIsSearching] = useState(false)
  const [isReverseLoading, setIsReverseLoading] = useState(false)
  const [mapNotice, setMapNotice] = useState('')

  useEffect(() => {
    onPickRef.current = onPickCoordinates
    onSelectRef.current = onSelectLocation
  }, [onPickCoordinates, onSelectLocation])

  async function resolveReverseAddress(lat, lng) {
    setIsReverseLoading(true)
    setMapNotice('')
    try {
      const res = await apiFetch(
        `/api/geocode/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`,
        { token }
      )
      if (onPickRef.current) {
        onPickRef.current({
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          address: res.address || res.displayName || '',
        })
      }
    } catch {
      // Fallback to coordinates if Nominatim is temporarily busy
      if (onPickRef.current) {
        onPickRef.current({
          latitude: Number(lat.toFixed(6)),
          longitude: Number(lng.toFixed(6)),
          address: '',
        })
      }
      setMapNotice(
        'Coordinates captured! You can refine the street address text manually.'
      )
    } finally {
      setIsReverseLoading(false)
    }
  }

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return

    const initialCenter =
      Number.isFinite(Number(pickerLat)) && Number.isFinite(Number(pickerLng))
        ? [Number(pickerLat), Number(pickerLng)]
        : [-6.2088, 106.8456] // Greater Jakarta default center

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 12,
      scrollWheelZoom: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapInstanceRef.current = map
    markersLayerRef.current = layerGroup

    if (mode === 'picker') {
      map.on('click', (event) => {
        const { lat, lng } = event.latlng
        resolveReverseAddress(lat, lng)
      })
    }

    return () => {
      map.remove()
      mapInstanceRef.current = null
      markersLayerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  // Render markers whenever locations / selectedLocationId / picker coordinates change
  useEffect(() => {
    const map = mapInstanceRef.current
    const layer = markersLayerRef.current
    if (!map || !layer) return

    layer.clearLayers()

    if (mode === 'picker') {
      const lat = Number(pickerLat)
      const lng = Number(pickerLng)
      if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
        const marker = L.marker([lat, lng], {
          icon: createPinIcon(true),
        }).addTo(layer)
        marker.bindPopup(
          `<strong>Selected Location</strong><br/>${lat.toFixed(5)}, ${lng.toFixed(5)}`
        )
        map.setView([lat, lng], Math.max(map.getZoom(), 15))
      }
      return
    }

    const validLocs = locations.filter(
      (loc) =>
        loc.latitude !== null &&
        loc.latitude !== undefined &&
        loc.longitude !== null &&
        loc.longitude !== undefined &&
        Number.isFinite(Number(loc.latitude)) &&
        Number.isFinite(Number(loc.longitude))
    )

    const bounds = []
    let selectedCoords = null

    validLocs.forEach((loc) => {
      const lat = Number(loc.latitude)
      const lng = Number(loc.longitude)
      const isSelected = Number(loc.id) === Number(selectedLocationId)
      bounds.push([lat, lng])
      if (isSelected) {
        selectedCoords = [lat, lng]
      }

      const marker = L.marker([lat, lng], {
        icon: createPinIcon(isSelected),
      }).addTo(layer)

      const popupHtml = `
        <div style="min-width: 190px; font-family: Inter, sans-serif;">
          <strong style="font-size: 14px; color: #2B261F;">${escapeHtml(loc.name)}</strong>
          <div style="font-size: 12px; color: #6E6659; margin: 3px 0 6px;">${escapeHtml(loc.address)}</div>
          <div style="font-size: 12px; font-weight: 700; color: #1F6E43;">
            ${Number(loc.available_slots || 0)} open (${Number(loc.available_mobil_slots ?? 0)} Mobil · ${Number(loc.available_motor_slots ?? 0)} Motor)
          </div>
          <div style="font-size: 12.5px; font-weight: 800; color: #2B261F; margin-top: 3px;">
            Rp ${Number(loc.price_per_hour || 0).toLocaleString('id-ID')}/hr
          </div>
        </div>
      `
      marker.bindPopup(popupHtml)
      marker.on('click', () => {
        if (onSelectRef.current) {
          onSelectRef.current(loc.id)
        }
      })

      if (isSelected) {
        marker.openPopup()
      }
    })

    if (selectedCoords) {
      map.flyTo(selectedCoords, 14, { duration: 0.6 })
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 14)
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [38, 38], maxZoom: 14 })
    }
  }, [mode, locations, selectedLocationId, pickerLat, pickerLng])

  async function handleSearchPlace() {
    if (!searchText.trim()) return
    setIsSearching(true)
    setMapNotice('')
    try {
      const results = await apiFetch(
        `/api/geocode/search?q=${encodeURIComponent(searchText.trim())}`,
        { token }
      )
      setSearchResults(Array.isArray(results) ? results : [])
      if (!results.length) {
        setMapNotice('No places found for that search query.')
      }
    } catch (err) {
      setMapNotice(err.message || 'Could not search map places right now.')
    } finally {
      setIsSearching(false)
    }
  }

  function handleSelectSearchResult(item) {
    setSearchResults([])
    setSearchText(item.displayName)
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([item.latitude, item.longitude], 16, {
        duration: 0.6,
      })
    }
    if (mode === 'picker' && onPickRef.current) {
      onPickRef.current({
        latitude: Number(item.latitude.toFixed(6)),
        longitude: Number(item.longitude.toFixed(6)),
        address: item.displayName,
      })
    }
  }

  function handleUseMyLocation() {
    if (!navigator.geolocation) {
      setMapNotice('Geolocation is not supported by your browser.')
      return
    }
    setMapNotice('Locating your position...')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        setMapNotice('')
        if (mapInstanceRef.current) {
          mapInstanceRef.current.flyTo([latitude, longitude], 15, {
            duration: 0.6,
          })
        }
        if (mode === 'picker') {
          resolveReverseAddress(latitude, longitude)
        }
      },
      () => {
        setMapNotice('Location permission was denied or unavailable.')
      },
      { enableHighAccuracy: true, timeout: 10000 }
    )
  }

  return (
    <div className="neu-map-wrapper">
      <div className="neu-map-toolbar">
        {mode === 'picker' ? (
          <div className="neu-map-search-row">
            <div className="search-box" style={{ flex: 1 }}>
              <Search size={15} />
              <input
                type="text"
                placeholder="Search street, mall, or city on OpenStreetMap..."
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleSearchPlace()
                  }
                }}
              />
            </div>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleSearchPlace}
              disabled={isSearching}
            >
              {isSearching ? 'Searching...' : 'Find on Map'}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={handleUseMyLocation}
              title="Use my current location"
            >
              <Crosshair size={15} />
              My Location
            </button>
          </div>
        ) : (
          <div className="neu-map-header-bar">
            <span className="neu-map-label">
              <MapPin size={15} />
              Live OpenStreetMap · Click any pin to inspect parking slots
            </span>
            <button
              type="button"
              className="btn-ghost"
              style={{ padding: '7px 12px', fontSize: '12.5px' }}
              onClick={handleUseMyLocation}
            >
              <Crosshair size={14} />
              Near Me
            </button>
          </div>
        )}

        {searchResults.length > 0 && (
          <div className="neu-map-results">
            {searchResults.map((item, idx) => (
              <button
                key={`${item.latitude}-${item.longitude}-${idx}`}
                type="button"
                className="neu-map-result-item"
                onClick={() => handleSelectSearchResult(item)}
              >
                <MapPin size={14} />
                <span>{item.displayName}</span>
              </button>
            ))}
          </div>
        )}

        {mode === 'picker' && (
          <p className="neu-map-hint">
            {isReverseLoading
              ? 'Fetching street address from OpenStreetMap...'
              : 'Tip: Click anywhere on the map to drop a pin and auto-fill coordinates & street address.'}
          </p>
        )}
        {mapNotice && <p className="neu-map-hint">{mapNotice}</p>}
      </div>

      <div
        ref={mapContainerRef}
        className="neu-map-canvas"
        style={{ height: `${height}px` }}
      />
    </div>
  )
}

export default ParkingMap
