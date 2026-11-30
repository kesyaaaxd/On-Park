// app/location/[id].js — Parking Location Detail + Live Slot Grid + Sticky Thumb-Zone Bar.
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { apiFetch } from "../../lib/api";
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
    const slotQuery = selectedSlotId ? `?slotId=${selectedSlotId}` : "";
    if (!token) {
      router.push({
        pathname: "/login",
        params: { next: `/book/${id}${slotQuery}` },
      });
      return;
    }
    router.push(`/book/${id}${slotQuery}`);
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

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ title: location.name }} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={[cardStyle, styles.heroCard]}>
          <View style={styles.heroTop}>
            <Text style={[styles.cityTag, { color: colors.accentStrong }]}>
              📍 {location.address}
            </Text>
            <Text style={[styles.availPill, { color: colors.success }]}>
              {availableCount} / {slots.length} open
            </Text>
          </View>

          <Text style={[styles.title, { color: colors.text }]}>
            {location.name}
          </Text>
          <Text style={[styles.rate, { color: colors.textMuted }]}>
            Hourly Rate:{" "}
            <Text style={{ color: colors.text, fontWeight: "800" }}>
              Rp {Number(location.price_per_hour).toLocaleString("id-ID")}/hour
            </Text>
          </Text>
        </View>

        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Tap an Open Slot (Green = Available)
        </Text>

        {slots.length === 0 ? (
          <View style={[cardStyle, { padding: spacing.lg }]}>
            <Text style={{ color: colors.textMuted, textAlign: "center" }}>
              No parking slots configured for this location yet.
            </Text>
          </View>
        ) : (
          <View style={styles.slotGrid}>
            {slots.map((slot) => {
              const isAvail = slot.status === "available";
              const isPicked = selectedSlotId === slot.id;
              const palette = getSlotColors(slot.status);

              return (
                <Pressable
                  key={slot.id}
                  disabled={!isAvail}
                  onPress={() =>
                    setSelectedSlotId(isPicked ? null : slot.id)
                  }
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
                  <Text style={[styles.slotCode, { color: colors.text }]}>
                    {slot.slot_number}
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

      {/* Sticky Bottom Bar in Thumb Zone with Safe Area Inset (Week 13 Slide 9 & 19) */}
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
    paddingBottom: spacing.lg * 2,
    gap: spacing.md,
  },
  heroCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cityTag: {
    fontSize: 13,
    fontWeight: "700",
  },
  availPill: {
    fontSize: 13,
    fontWeight: "800",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
  },
  rate: {
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    marginTop: spacing.xs,
  },
  slotGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  slotTile: {
    width: "31%",
    minHeight: 74,
    borderRadius: radius.sm,
    padding: spacing.sm,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  slotCode: {
    fontSize: 16,
    fontWeight: "800",
  },
  slotStatus: {
    fontSize: 11.5,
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
