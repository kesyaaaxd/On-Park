// app/book/[id].js — Phone-comfortable Booking Form with Vehicle Type (Motor / Mobil).
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  Redirect,
  Stack,
  router,
  useLocalSearchParams,
} from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AuthError, apiFetch, formatVehicleLabel } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import {
  getNeuCardStyle,
  getNeuInsetStyle,
  radius,
  spacing,
  touchTarget,
  useTheme,
} from "../../lib/theme";

function buildDayOptions() {
  const options = [];
  const labels = ["Today", "Tomorrow", "In 2 Days"];
  for (let i = 0; i < 3; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const isoDate = d.toISOString().slice(0, 10);
    options.push({ key: isoDate, label: labels[i], offsetDays: i });
  }
  return options;
}

export default function BookSlotScreen() {
  const {
    id,
    slotId: preselectedSlotId,
    vehicleType: preselectedVehicleType,
  } = useLocalSearchParams();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { token, user, isRestoring, signOut } = useAuth();

  const dayOptions = buildDayOptions();
  const defaultHour = Math.min(22, new Date().getHours() + 1);

  const [location, setLocation] = useState(null);
  const [allOpenSlots, setAllOpenSlots] = useState([]);
  const [vehicleType, setVehicleType] = useState(
    preselectedVehicleType === "motor" ? "motor" : "mobil"
  );
  const [selectedSlotId, setSelectedSlotId] = useState(
    preselectedSlotId ? Number(preselectedSlotId) : null
  );
  const [dayIndex, setDayIndex] = useState(
    new Date().getHours() >= 22 ? 1 : 0
  );
  const [startHour, setStartHour] = useState(
    new Date().getHours() >= 22 ? 9 : defaultHour
  );
  const [durationHours, setDurationHours] = useState(2);
  const [vehicleNumber, setVehicleNumber] = useState("");

  const [slotError, setSlotError] = useState(null);
  const [vehicleError, setVehicleError] = useState(null);
  const [submitError, setSubmitError] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadBookingOptions = useCallback(async () => {
    setSubmitError(null);
    try {
      const [locData, slotsData] = await Promise.all([
        apiFetch(`/api/parking-locations/${id}`),
        apiFetch(`/api/parking-locations/${id}/slots`),
      ]);
      setLocation(locData);
      const openSlots = slotsData.filter((s) => s.status === "available");
      setAllOpenSlots(openSlots);

      if (preselectedSlotId) {
        const picked = openSlots.find((s) => s.id === Number(preselectedSlotId));
        if (picked) {
          setVehicleType(
            String(picked.vehicle_type || "mobil").toLowerCase()
          );
          setSelectedSlotId(picked.id);
        }
      }
    } catch (err) {
      setSubmitError(err.message);
    }
  }, [id, preselectedSlotId]);

  useEffect(() => {
    if (isRestoring || !token) return;
    let active = true;
    setIsLoading(true);
    loadBookingOptions().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isRestoring, token, loadBookingOptions]);

  // Filter open slots strictly by chosen vehicleType (Evaluasi 7B & 7C)
  const matchingSlots = allOpenSlots.filter(
    (s) => String(s.vehicle_type || "mobil").toLowerCase() === vehicleType
  );

  const activeSlotId =
    selectedSlotId && matchingSlots.some((s) => s.id === selectedSlotId)
      ? selectedSlotId
      : matchingSlots[0]?.id ?? null;

  if (isRestoring) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.accentStrong} />
      </View>
    );
  }

  if (!token) {
    return (
      <Redirect
        href={{
          pathname: "/login",
          params: { next: `/book/${id}` },
        }}
      />
    );
  }

  if (user && user.role === "admin") {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Client Booking Screen
        </Text>
        <Text style={{ color: colors.textMuted, textAlign: "center" }}>
          Reservations are created with a client account.
        </Text>
      </View>
    );
  }

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.accentStrong} />
        <Text style={{ color: colors.textMuted }}>Loading open slots…</Text>
      </View>
    );
  }

  function changeStartHour(step) {
    setStartHour((curr) => Math.min(22, Math.max(6, curr + step)));
  }

  function changeDuration(step) {
    setDurationHours((curr) => Math.min(12, Math.max(1, curr + step)));
  }

  function computeStartEndIso() {
    const chosenDay = dayOptions[dayIndex] || dayOptions[0];
    const start = new Date(`${chosenDay.key}T00:00:00`);
    start.setHours(startHour, 0, 0, 0);
    if (start.getTime() < Date.now()) {
      start.setTime(Date.now() + 5 * 60 * 1000);
    }
    const end = new Date(start.getTime() + durationHours * 3600000);
    return { startIso: start.toISOString(), endIso: end.toISOString() };
  }

  async function handleConfirmBooking() {
    if (isSubmitting) return;

    let invalid = false;
    if (!activeSlotId) {
      setSlotError(
        `Please select an available ${formatVehicleLabel(vehicleType)} slot.`
      );
      invalid = true;
    }
    if (!vehicleNumber.trim()) {
      setVehicleError("Please enter your vehicle plate number.");
      invalid = true;
    }
    if (invalid) return;

    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const { startIso, endIso } = computeStartEndIso();
      await apiFetch("/api/reservations", {
        method: "POST",
        token,
        body: {
          parking_slot_id: activeSlotId,
          start_time: startIso,
          end_time: endIso,
          vehicle_number: vehicleNumber.trim(),
          vehicle_type: vehicleType,
        },
      });
      router.replace("/my-reservations");
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace({
          pathname: "/login",
          params: { next: `/book/${id}` },
        });
        return;
      }
      setSubmitError(err.message || "Could not create reservation.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);
  const totalCost = Math.round(
    Number(location?.price_per_hour || 0) * durationHours
  );

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Stack.Screen
        options={{
          title: location ? `Book · ${location.name}` : "Reserve Slot",
        }}
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scrollPage}
      >
        {/* 1. Choose Vehicle Type (Evaluasi 7B) */}
        <View style={[cardStyle, styles.sectionCard]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            1. Choose Vehicle Type
          </Text>

          <View style={styles.dayRow}>
            {[
              { key: "mobil", label: "🚗 Mobil (Car)" },
              { key: "motor", label: "🏍️ Motor" },
            ].map((opt) => {
              const active = vehicleType === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => {
                    setVehicleType(opt.key);
                    setSelectedSlotId(null);
                    setSlotError(null);
                  }}
                  style={[
                    styles.vehicleTypeBtn,
                    {
                      backgroundColor: active
                        ? colors.accent
                        : colors.surfaceInset,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontWeight: "800",
                      fontSize: 14,
                      color: active ? colors.accentText : colors.text,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 2. Choose Matching Open Slot */}
        <View style={[cardStyle, styles.sectionCard]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            2. Pick an Open {formatVehicleLabel(vehicleType)} Slot
          </Text>

          {matchingSlots.length === 0 ? (
            <Text style={{ color: colors.danger, fontWeight: "600" }}>
              No available {formatVehicleLabel(vehicleType)} slots right now at
              this location.
            </Text>
          ) : (
            <View style={styles.chipWrap}>
              {matchingSlots.map((slot) => {
                const active = activeSlotId === slot.id;
                return (
                  <Pressable
                    key={slot.id}
                    onPress={() => {
                      setSelectedSlotId(slot.id);
                      setSlotError(null);
                    }}
                    style={[
                      styles.slotChip,
                      {
                        backgroundColor: active
                          ? colors.accent
                          : colors.surfaceInset,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontWeight: "800",
                        color: active ? colors.accentText : colors.text,
                      }}
                    >
                      {slot.slot_number}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {slotError && (
            <Text style={[styles.fieldError, { color: colors.danger }]}>
              {slotError}
            </Text>
          )}
        </View>

        {/* 3. Choose Date & Steppers */}
        <View style={[cardStyle, styles.sectionCard]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            3. Date &amp; Duration
          </Text>

          <View style={styles.dayRow}>
            {dayOptions.map((opt, idx) => {
              const active = dayIndex === idx;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setDayIndex(idx)}
                  style={[
                    styles.dayChip,
                    {
                      backgroundColor: active
                        ? colors.accent
                        : colors.surfaceInset,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontWeight: "700",
                      fontSize: 13,
                      color: active ? colors.accentText : colors.textMuted,
                    }}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.stepperRow}>
            <Text style={[styles.stepperLabel, { color: colors.textMuted }]}>
              Start Hour
            </Text>
            <View style={styles.stepperControls}>
              <Pressable
                hitSlop={12}
                disabled={startHour <= 6}
                onPress={() => changeStartHour(-1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>
                  –
                </Text>
              </Pressable>
              <Text style={[styles.stepValue, { color: colors.text }]}>
                {String(startHour).padStart(2, "0")}:00
              </Text>
              <Pressable
                hitSlop={12}
                disabled={startHour >= 22}
                onPress={() => changeStartHour(1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>
                  +
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.stepperRow}>
            <Text style={[styles.stepperLabel, { color: colors.textMuted }]}>
              Duration
            </Text>
            <View style={styles.stepperControls}>
              <Pressable
                hitSlop={12}
                disabled={durationHours <= 1}
                onPress={() => changeDuration(-1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>
                  –
                </Text>
              </Pressable>
              <Text style={[styles.stepValue, { color: colors.text }]}>
                {durationHours} hr
              </Text>
              <Pressable
                hitSlop={12}
                disabled={durationHours >= 12}
                onPress={() => changeDuration(1)}
                style={[
                  styles.stepBtn,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Text style={[styles.stepBtnText, { color: colors.text }]}>
                  +
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* 4. Vehicle Number */}
        <View style={[cardStyle, styles.sectionCard]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            4. {formatVehicleLabel(vehicleType)} Plate Number
          </Text>
          <TextInput
            value={vehicleNumber}
            onChangeText={(text) => {
              setVehicleNumber(text);
              setVehicleError(null);
            }}
            placeholder={
              vehicleType === "motor" ? "e.g. B 4567 XYZ" : "e.g. B 1234 ABC"
            }
            placeholderTextColor={colors.textSoft}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={handleConfirmBooking}
            style={[
              insetStyle,
              styles.input,
              { color: colors.text },
              vehicleError && { borderColor: colors.danger, borderWidth: 1.5 },
            ]}
          />
          {vehicleError && (
            <Text style={[styles.fieldError, { color: colors.danger }]}>
              {vehicleError}
            </Text>
          )}
        </View>

        {submitError && (
          <View
            style={[styles.errorBox, { backgroundColor: colors.dangerSoft }]}
          >
            <Text style={{ color: colors.danger, fontWeight: "700" }}>
              {submitError}
            </Text>
          </View>
        )}
      </ScrollView>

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
            {formatVehicleLabel(vehicleType)} · {durationHours}h
          </Text>
          <Text style={[styles.totalText, { color: colors.text }]}>
            Rp {totalCost.toLocaleString("id-ID")}
          </Text>
        </View>

        <Pressable
          disabled={isSubmitting || matchingSlots.length === 0}
          onPress={handleConfirmBooking}
          style={({ pressed }) => [
            styles.confirmBtn,
            { backgroundColor: colors.accentStrong },
            (pressed || isSubmitting) && styles.pressed,
          ]}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.confirmBtnText}>Confirm &amp; Pay QRIS</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollPage: {
    padding: spacing.md,
    paddingBottom: spacing.lg * 4,
    gap: spacing.md,
  },
  sectionCard: {
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
  },
  vehicleTypeBtn: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  slotChip: {
    minHeight: 44,
    minWidth: 72,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  dayRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  dayChip: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  stepperLabel: {
    fontSize: 14,
    fontWeight: "700",
  },
  stepperControls: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm + 4,
  },
  stepBtn: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnText: {
    fontSize: 22,
    fontWeight: "700",
  },
  stepValue: {
    minWidth: 62,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "800",
  },
  input: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    fontSize: 15,
  },
  fieldError: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  errorBox: {
    padding: spacing.md,
    borderRadius: radius.sm,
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
  totalText: {
    fontSize: 18,
    fontWeight: "800",
  },
  confirmBtn: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmBtnText: {
    color: "#FFFFFF",
    fontSize: 14.5,
    fontWeight: "800",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  pressed: {
    opacity: 0.75,
  },
});
