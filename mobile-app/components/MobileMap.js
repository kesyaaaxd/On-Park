// components/MobileMap.js — Real interactive OpenStreetMap + Leaflet inside Expo Go (Evaluasi 1C).
import { Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView } from "react-native-webview";
import { radius, spacing, useTheme } from "../lib/theme";

function buildLeafletHtml(locations, selectedId) {
  const safeLocations = JSON.stringify(
    (locations || [])
      .filter(
        (l) =>
          l.latitude != null &&
          l.longitude != null &&
          Number.isFinite(Number(l.latitude)) &&
          Number.isFinite(Number(l.longitude))
      )
      .map((l) => ({
        id: l.id,
        name: l.name,
        address: l.address,
        lat: Number(l.latitude),
        lng: Number(l.longitude),
        open: Number(l.available_slots || 0),
        mobil: Number(l.available_mobil_slots ?? 0),
        motor: Number(l.available_motor_slots ?? 0),
        price: Number(l.price_per_hour || 0),
      }))
  );

  return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: -apple-system, BlinkMacSystemFont, sans-serif; }
    .pin {
      width: 28px; height: 28px;
      border-radius: 50% 50% 50% 0;
      background: #2B261F;
      border: 2.5px solid #DFBD69;
      transform: rotate(-45deg);
      box-shadow: 0 3px 8px rgba(0,0,0,0.35);
    }
    .pin.active { background: #A9843B; border-color: #FFFFFF; }
    .tap-btn {
      margin-top: 6px; padding: 6px 10px;
      background: #DFBD69; color: #2B261F;
      border: none; border-radius: 8px;
      font-weight: 700; font-size: 12px; width: 100%;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    const locs = ${safeLocations};
    const selectedId = ${selectedId ? Number(selectedId) : "null"};
    const defaultCenter = locs.length ? [locs[0].lat, locs[0].lng] : [-6.2088, 106.8456];
    const map = L.map('map', { zoomControl: true }).setView(defaultCenter, 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OSM'
    }).addTo(map);

    const bounds = [];
    locs.forEach((loc) => {
      bounds.push([loc.lat, loc.lng]);
      const isAct = selectedId === loc.id;
      const icon = L.divIcon({
        className: '',
        html: '<div class="pin ' + (isAct ? 'active' : '') + '"></div>',
        iconSize: [28, 28],
        iconAnchor: [14, 28],
        popupAnchor: [0, -26]
      });
      const marker = L.marker([loc.lat, loc.lng], { icon }).addTo(map);
      const html = '<div><strong>' + loc.name + '</strong><br/>' +
        '<span style="font-size:11px;color:#666;">' + loc.address + '</span><br/>' +
        '<span style="font-size:11.5px;color:#1F6E43;font-weight:700;">' + loc.open + ' open (' + loc.mobil + ' Mobil · ' + loc.motor + ' Motor)</span><br/>' +
        '<strong>Rp ' + loc.price.toLocaleString('id-ID') + '/hr</strong>' +
        (selectedId ? '' : '<button class="tap-btn" onclick="selectLoc(' + loc.id + ')">View Slots</button>') +
        '</div>';
      marker.bindPopup(html);
      if (isAct) marker.openPopup();
    });

    if (locs.length === 1) {
      map.setView([locs[0].lat, locs[0].lng], 15);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 14 });
    }

    function selectLoc(id) {
      if (window.ReactNativeWebView) {
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'select', id }));
      }
    }
  </script>
</body>
</html>`;
}

export default function MobileMap({
  locations = [],
  selectedId = null,
  height = 210,
  onSelectLocation,
}) {
  const { colors } = useTheme();
  const primary = locations[0];

  if (Platform.OS === "web") {
    const lat = Number(primary?.latitude || -6.2088);
    const lng = Number(primary?.longitude || 106.8456);
    const osmUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`;

    return (
      <View
        style={[
          styles.webFallback,
          {
            height,
            backgroundColor: colors.surfaceInset,
            borderColor: colors.borderSubtle,
          },
        ]}
      >
        <Text style={[styles.webTitle, { color: colors.text }]}>
          🗺️ Live OpenStreetMap ({locations.length} location
          {locations.length === 1 ? "" : "s"})
        </Text>
        <Text style={{ fontSize: 12.5, color: colors.textMuted, textAlign: "center" }}>
          {primary
            ? `${primary.name} · ${primary.address} (${lat.toFixed(4)}, ${lng.toFixed(4)})`
            : "Interactive Leaflet map active on iOS & Android Expo Go."}
        </Text>
        <Pressable
          onPress={() => Linking.openURL(osmUrl)}
          style={[styles.openMapsBtn, { backgroundColor: colors.accent }]}
        >
          <Text style={{ fontWeight: "700", fontSize: 12.5, color: colors.accentText }}>
            Open Interactive Map
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.container,
        { height, borderColor: colors.borderSubtle },
      ]}
    >
      <WebView
        originWhitelist={["*"]}
        source={{ html: buildLeafletHtml(locations, selectedId) }}
        style={{ flex: 1, backgroundColor: colors.surfaceInset }}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(event) => {
          try {
            const payload = JSON.parse(event.nativeEvent.data);
            if (payload?.type === "select" && payload.id && onSelectLocation) {
              onSelectLocation(payload.id);
            }
          } catch {
            // Ignore malformed postMessage
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: 1,
  },
  webFallback: {
    width: "100%",
    borderRadius: radius.md,
    borderWidth: 1,
    padding: spacing.md,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  webTitle: {
    fontSize: 14,
    fontWeight: "800",
  },
  openMapsBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.full,
  },
});
