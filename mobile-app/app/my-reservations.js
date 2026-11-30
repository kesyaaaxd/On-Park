// app/my-reservations.js — Client Reservations + Inline Payment & Cancellation (Week 13 S49).
// Per-user filtering happens on the server via JWT (GET /api/reservations/my).
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Redirect, router } from "expo-router";
import {
  AuthError,
  apiFetch,
  calculateHours,
  formatDateTimeRange,
} from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  getNeuCardStyle,
  getNeuInsetStyle,
  radius,
  spacing,
  touchTarget,
  useTheme,
} from "../lib/theme";

const PAYMENT_METHODS = ["E-Wallet", "Bank Transfer", "Virtual Account", "Cash"];

export default function MyReservationsScreen() {
  const { colors } = useTheme();
  const { token, isRestoring, signOut } = useAuth();

  const [reservations, setReservations] = useState([]);
  const [selectedMethods, setSelectedMethods] = useState({});
  const [busyReservationId, setBusyReservationId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const loadMyReservations = useCallback(async () => {
    if (!token) return;
    setError(null);
    try {
      const data = await apiFetch("/api/reservations/my", { token });
      setReservations(data);
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace({
          pathname: "/login",
          params: { next: "/my-reservations" },
        });
        return;
      }
      setError(err.message);
    }
  }, [token, signOut]);

  useEffect(() => {
    if (isRestoring || !token) return;
    let active = true;
    setIsLoading(true);
    loadMyReservations().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isRestoring, token, loadMyReservations]);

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
          params: { next: "/my-reservations" },
        }}
      />
    );
  }

  async function handleRefresh() {
    setIsRefreshing(true);
    await loadMyReservations();
    setIsRefreshing(false);
  }

  async function handlePay(reservationId) {
    if (busyReservationId) return;
    const method = selectedMethods[reservationId] || "E-Wallet";
    setBusyReservationId(reservationId);
    setError(null);

    try {
      await apiFetch(`/api/reservations/${reservationId}/payments`, {
        method: "POST",
        token,
        body: { payment_method: method },
      });
      await loadMyReservations();
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace({
          pathname: "/login",
          params: { next: "/my-reservations" },
        });
        return;
      }
      setError(err.message || "Payment failed.");
    } finally {
      setBusyReservationId(null);
    }
  }

  async function handleCancel(reservationId) {
    if (busyReservationId) return;
    setBusyReservationId(reservationId);
    setError(null);

    try {
      await apiFetch(`/api/reservations/${reservationId}/cancel`, {
        method: "PUT",
        token,
      });
      await loadMyReservations();
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace({
          pathname: "/login",
          params: { next: "/my-reservations" },
        });
        return;
      }
      setError(err.message || "Could not cancel reservation.");
    } finally {
      setBusyReservationId(null);
    }
  }

  function statusStyle(status) {
    const s = String(status).toLowerCase();
    if (s === "paid") return { bg: colors.successSoft, fg: colors.success };
    if (s === "confirmed")
      return { bg: colors.warningSoft, fg: colors.warning };
    if (s === "completed") return { bg: colors.infoSoft, fg: colors.info };
    return { bg: colors.dangerSoft, fg: colors.danger };
  }

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.accentStrong} />
        <Text style={{ color: colors.textMuted }}>
          Loading your reservations…
        </Text>
      </View>
    );
  }

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      {error && (
        <View
          style={[styles.errorBanner, { backgroundColor: colors.dangerSoft }]}
        >
          <Text style={{ color: colors.danger, fontWeight: "700" }}>
            {error}
          </Text>
        </View>
      )}

      <FlatList
        data={reservations}
        keyExtractor={(item) => String(item.id)}
        renderItem={({ item }) => {
          const st = String(item.status).toLowerCase();
          const badge = statusStyle(st);
          const isBusy = busyReservationId === item.id;
          const hours = calculateHours(item.start_time, item.end_time);
          const estTotal = Math.round(
            hours * Number(item.price_per_hour || 0)
          );
          const chosenMethod = selectedMethods[item.id] || "E-Wallet";

          return (
            <View style={[cardStyle, styles.card]}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.locationName, { color: colors.text }]}>
                    {item.parking_name}
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.textMuted }}>
                    📍 {item.parking_address}
                  </Text>
                </View>

                <View
                  style={[styles.statusBadge, { backgroundColor: badge.bg }]}
                >
                  <Text style={[styles.statusText, { color: badge.fg }]}>
                    {item.status}
                  </Text>
                </View>
              </View>

              <View style={[insetStyle, styles.detailsBox]}>
                <Text style={{ color: colors.text, fontWeight: "700" }}>
                  🅿️ Slot {item.slot_number} · 🚗 {item.vehicle_number}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                  🕒 {formatDateTimeRange(item.start_time, item.end_time)} (
                  {hours}h)
                </Text>
              </View>

              {(st === "paid" || st === "completed") &&
                item.payment_amount != null && (
                  <View
                    style={[
                      styles.paidBox,
                      { backgroundColor: colors.successSoft },
                    ]}
                  >
                    <Text style={{ color: colors.success, fontWeight: "800" }}>
                      ✓ Paid Rp{" "}
                      {Number(item.payment_amount).toLocaleString("id-ID")} via{" "}
                      {item.payment_method || "E-Wallet"}
                    </Text>
                  </View>
                )}

              {st === "confirmed" && (
                <View style={styles.paySection}>
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: "700",
                      color: colors.textMuted,
                    }}
                  >
                    Select Payment Method (Total: Rp{" "}
                    {estTotal.toLocaleString("id-ID")})
                  </Text>

                  <View style={styles.methodChips}>
                    {PAYMENT_METHODS.map((m) => {
                      const active = chosenMethod === m;
                      return (
                        <Pressable
                          key={m}
                          onPress={() =>
                            setSelectedMethods((prev) => ({
                              ...prev,
                              [item.id]: m,
                            }))
                          }
                          style={[
                            styles.methodChip,
                            {
                              backgroundColor: active
                                ? colors.accent
                                : colors.surfaceInset,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "700",
                              color: active
                                ? colors.accentText
                                : colors.textMuted,
                            }}
                          >
                            {m}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <View style={styles.actionRow}>
                    <Pressable
                      disabled={isBusy}
                      onPress={() => handleCancel(item.id)}
                      style={({ pressed }) => [
                        styles.cancelBtn,
                        { backgroundColor: colors.dangerSoft },
                        (pressed || isBusy) && styles.pressed,
                      ]}
                    >
                      <Text
                        style={{ color: colors.danger, fontWeight: "700" }}
                      >
                        Cancel
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={isBusy}
                      onPress={() => handlePay(item.id)}
                      style={({ pressed }) => [
                        styles.payBtn,
                        { backgroundColor: colors.accentStrong },
                        (pressed || isBusy) && styles.pressed,
                      ]}
                    >
                      {isBusy ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={styles.payBtnText}>
                          Pay Rp {estTotal.toLocaleString("id-ID")}
                        </Text>
                      )}
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          );
        }}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
              No reservations yet
            </Text>
            <Text style={{ color: colors.textMuted, textAlign: "center" }}>
              Browse parking locations and reserve an available slot to see it
              here.
            </Text>
            <Pressable
              onPress={() => router.replace("/")}
              style={[styles.browseBtn, { backgroundColor: colors.accent }]}
            >
              <Text style={{ color: colors.accentText, fontWeight: "800" }}>
                Find Parking
              </Text>
            </Pressable>
          </View>
        }
        contentContainerStyle={styles.listContent}
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  errorBanner: {
    margin: spacing.md,
    marginBottom: 0,
    padding: spacing.md,
    borderRadius: radius.sm,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.lg * 2,
  },
  card: {
    padding: spacing.md,
    gap: spacing.sm + 4,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  locationName: {
    fontSize: 17,
    fontWeight: "800",
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "800",
    textTransform: "capitalize",
  },
  detailsBox: {
    padding: spacing.sm + 4,
    gap: 4,
  },
  paidBox: {
    padding: spacing.sm + 4,
    borderRadius: radius.sm,
  },
  paySection: {
    gap: spacing.sm,
    marginTop: 4,
  },
  methodChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs + 2,
  },
  methodChip: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  actionRow: {
    flexDirection: "row",
    gap: spacing.sm,
    marginTop: 4,
  },
  cancelBtn: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtn: {
    flex: 1,
    minHeight: touchTarget,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  emptyWrap: {
    alignItems: "center",
    padding: spacing.lg,
    gap: spacing.sm,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
  },
  browseBtn: {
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
