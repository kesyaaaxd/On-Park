// app/location/[id].js — Location Detail: Hero Image + Real Map + Vehicle Type Slot Grid.
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MobileMap from "../../components/MobileMap";
import {
  DEFAULT_LOCATION_IMAGE,
  apiFetch,
  formatVehicleLabel,
} from "../../lib/api";
import { useAuth } from "../../lib/auth";
import {
  getNeuCardStyle,
  radius,
  spacing,
  touchTarget,
  useTheme,
} from "../../lib/theme";

export default function LocationDetailScreen() {
  const { id } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { token } = useAuth();

  const [location, setLocation] = useState(null);
  const [slots, setSlots] = useState([]);
  const [vehicleFilter, setVehicleFilter] = useState("all");
  const [selectedSlotId, setSelectedSlotId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDetail = useCallback(async () => {
    setError(null);
    try {
      const [locData, slotsData] = await Promise.all([
        apiFetch(`/api/parking-locations/${id}`),
        apiFetch(`/api/parking-locations/${id}/slots`),
      ]);
      setLocation(locData);
      setSlots(slotsData);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    loadDetail().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadDetail]);

  function handleBookPress() {
    const pickedSlot = slots.find((s) => s.id === selectedSlotId);
    const chosenVehicle = pickedSlot
      ? String(pickedSlot.vehicle_type || "mobil").toLowerCase()
      : vehicleFilter !== "all"
        ? vehicleFilter
        : "mobil";

    const params = [];
    if (selectedSlotId) params.push(`slotId=${selectedSlotId}`);
    if (chosenVehicle) params.push(`vehicleType=${chosenVehicle}`);
    const queryStr = params.length ? `?${params.join("&")}` : "";

    if (!token) {
      router.push({
        pathname: "/login",
        params: { next: `/book/${id}${queryStr}` },
      });
      return;
    }
    router.push(`/book/${id}${queryStr}`);
  }

  function getSlotColors(status) {
    const st = String(status).toLowerCase();
    if (st === "available")
      return { bg: colors.successSoft, fg: colors.success };
    if (st === "reserved") return { bg: colors.infoSoft, fg: colors.info };
    if (st === "occupied") return { bg: colors.dangerSoft, fg: colors.danger };
    if (st === "held") return { bg: colors.warningSoft, fg: colors.warning };
    return { bg: colors.neutralSoft, fg: colors.neutral };
  }

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.accentStrong} />
        <Text style={{ color: colors.textMuted, fontSize: 15 }}>
          Loading parking details…
        </Text>
      </View>
    );
  }

  if (error || !location) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={[styles.errorTitle, { color: colors.danger }]}>
          Could not load location
        </Text>
        <Text style={{ color: colors.textMuted, textAlign: "center" }}>
          {error || "Parking location not found."}
        </Text>
        <Pressable
          onPress={loadDetail}
          style={[styles.retryBtn, { backgroundColor: colors.accentStrong }]}
        >
          <Text style={{ color: "#FFF", fontWeight: "700" }}>Try again</Text>
        </Pressable>
      </View>
    );
  }

  const cardStyle = getNeuCardStyle(colors);
  const availableCount = slots.filter((s) => s.status === "available").length;
  const filteredSlots = slots.filter((s) => {
    if (vehicleFilter === "all") return true;
    return String(s.vehicle_type || "mobil").toLowerCase() === vehicleFilter;
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ title: location.name }} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Hero Card with Location Image Preview (Evaluasi 1B) */}
        <View style={[cardStyle, styles.heroCard]}>
          <Image
            source={{ uri: location.image_url || DEFAULT_LOCATION_IMAGE }}
            style={styles.heroImage}
            resizeMode="cover"
          />

          <View style={styles.heroBody}>
            <View style={styles.heroTop}>
              <Text style={[styles.availPill, { color: colors.success }]}>
                ● {availableCount} / {slots.length} open
              </Text>
              <Text style={[styles.ratePill, { color: colors.text }]}>
                Rp {Number(location.price_per_hour).toLocaleString("id-ID")}/hr
              </Text>
            </View>

            <Text style={[styles.title, { color: colors.text }]}>
              {location.name}
            </Text>
            <Text style={[styles.cityTag, { color: colors.textMuted }]}>
              📍 {location.address}
            </Text>
          </View>
        </View>

        {/* Real Map of Selected Location (Evaluasi 1C) */}
        <MobileMap
          locations={[location]}
          selectedId={location.id}
          height={185}
        />

        {/* Vehicle Type Filter Chips (Evaluasi 7) */}
        <View style={styles.filterRow}>
          {[
            { key: "all", label: `All (${slots.length})` },
            {
              key: "mobil",
              label: `🚗 Mobil (${slots.filter((s) => (s.vehicle_type || "mobil") === "mobil").length})`,
            },
            {
              key: "motor",
              label: `🏍️ Motor (${slots.filter((s) => s.vehicle_type === "motor").length})`,
            },
          ].map((tab) => {
            const active = vehicleFilter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setVehicleFilter(tab.key)}
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: active ? colors.accent : colors.surface,
                    borderColor: colors.border,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: "700",
                    color: active ? colors.accentText : colors.textMuted,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Tap an Open Slot (Green = Available)
        </Text>

        {filteredSlots.length === 0 ? (
          <View style={[cardStyle, { padding: spacing.lg }]}>
            <Text style={{ color: colors.textMuted, textAlign: "center" }}>
              No parking slots match this vehicle filter.
            </Text>
          </View>
        ) : (
          <View style={styles.slotGrid}>
            {filteredSlots.map((slot) => {
              const isAvail = slot.status === "available";
              const isPicked = selectedSlotId === slot.id;
              const palette = getSlotColors(slot.status);
              const vType = String(slot.vehicle_type || "mobil").toLowerCase();

              return (
                <Pressable
                  key={slot.id}
                  disabled={!isAvail}
                  onPress={() => setSelectedSlotId(isPicked ? null : slot.id)}
                  style={({ pressed }) => [
                    styles.slotTile,
                    {
                      backgroundColor: palette.bg,
                      borderColor: isPicked
                        ? colors.accentStrong
                        : "transparent",
                      borderWidth: isPicked ? 2.5 : 1,
                    },
                    pressed && isAvail && styles.pressed,
                  ]}
                >
                  <Text style={{ fontSize: 14 }}>
                    {vType === "motor" ? "🏍️" : "🚗"}
                  </Text>
                  <Text style={[styles.slotCode, { color: colors.text }]}>
                    {slot.slot_number}
                  </Text>
                  <Text
                    style={{
                      fontSize: 10.5,
                      fontWeight: "700",
                      color: colors.textMuted,
                    }}
                  >
                    {formatVehicleLabel(vType)}
                  </Text>
                  <Text style={[styles.slotStatus, { color: palette.fg }]}>
                    {slot.status}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Sticky Bottom Bar in Thumb Zone with Safe Area Inset */}
      <View
        style={[
          styles.bottomBar,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.borderSubtle,
            paddingBottom: spacing.md + insets.bottom,
          },
        ]}
      >
        <View>
          <Text style={{ fontSize: 12, color: colors.textMuted }}>
            {selectedSlotId
              ? `Selected: ${
                  slots.find((s) => s.id === selectedSlotId)?.slot_number || ""
                }`
              : "Hourly Rate"}
          </Text>
          <Text style={[styles.bottomPrice, { color: colors.text }]}>
            Rp {Number(location.price_per_hour).toLocaleString("id-ID")}/hr
          </Text>
        </View>

        <Pressable
          disabled={availableCount === 0}
          onPress={handleBookPress}
          style={({ pressed }) => [
            styles.bookBtn,
            {
              backgroundColor:
                availableCount === 0 ? colors.neutralSoft : colors.accent,
            },
            pressed && styles.pressed,
          ]}
        >
          <Text
            style={[
              styles.bookBtnText,
              {
                color:
                  availableCount === 0 ? colors.textMuted : colors.accentText,
              },
            ]}
          >
            {availableCount === 0
              ? "Full"
              : token
                ? "Reserve a Slot"
                : "Log in to Book"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.lg * 4,
    gap: spacing.md,
  },
  heroCard: {
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: 170,
  },
  heroBody: {
    padding: spacing.md,
    gap: 6,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  availPill: {
    fontSize: 13,
    fontWeight: "800",
  },
  ratePill: {
    fontSize: 15,
    fontWeight: "800",
  },
  title: {
    fontSize: 21,
    fontWeight: "800",
  },
  cityTag: {
    fontSize: 13,
    lineHeight: 18,
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  filterChip: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: "800",
  },
  slotGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  slotTile: {
    width: "31%",
    minHeight: 88,
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  slotCode: {
    fontSize: 15.5,
    fontWeight: "800",
  },
  slotStatus: {
    fontSize: 11,
    fontWeight: "700",
    textTransform: "capitalize",
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    gap: spacing.md,
  },
  bottomPrice: {
    fontSize: 18,
    fontWeight: "800",
  },
  bookBtn: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  bookBtnText: {
    fontSize: 15,
    fontWeight: "800",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "800",
  },
  retryBtn: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
});
