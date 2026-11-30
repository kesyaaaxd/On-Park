// app/my-reservations.js — Client Reservations + QRIS Payment/Verification + Cancel/Delete.
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Redirect, router } from "expo-router";
import {
  AuthError,
  apiFetch,
  calculateHours,
  formatDateTimeRange,
  formatVehicleLabel,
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

const PAYMENT_METHODS = ["QRIS", "E-Wallet", "Virtual Account", "Bank Transfer"];

function formatCountdown(msRemaining) {
  if (msRemaining <= 0) return "Expired";
  const totalSecs = Math.floor(msRemaining / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function MyReservationsScreen() {
  const { colors } = useTheme();
  const { token, isRestoring, signOut } = useAuth();

  const [reservations, setReservations] = useState([]);
  const [selectedMethods, setSelectedMethods] = useState({});
  const [invoicesByResId, setInvoicesByResId] = useState({});
  const [verifyCodeInputs, setVerifyCodeInputs] = useState({});
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [busyReservationId, setBusyReservationId] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [successBanner, setSuccessBanner] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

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

  async function handleGenerateQris(reservationId, forceNew = false) {
    if (busyReservationId) return;
    const method = selectedMethods[reservationId] || "QRIS";
    setBusyReservationId(reservationId);
    setError(null);
    setSuccessBanner(null);

    try {
      const res = await apiFetch(
        `/api/reservations/${reservationId}/payments`,
        {
          method: "POST",
          token,
          body: { payment_method: method, force_new: forceNew },
        }
      );
      setInvoicesByResId((prev) => ({
        ...prev,
        [reservationId]: res.payment,
      }));
      await loadMyReservations();
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace("/login");
        return;
      }
      setError(err.message || "Could not generate QRIS payment.");
    } finally {
      setBusyReservationId(null);
    }
  }

  async function handleVerifyQris(reservationId) {
    if (busyReservationId) return;
    const typedCode = String(verifyCodeInputs[reservationId] || "")
      .trim()
      .toUpperCase();
    if (!typedCode) {
      setError("Enter your 10-character Payment Code to verify QRIS payment.");
      return;
    }

    setBusyReservationId(reservationId);
    setError(null);
    setSuccessBanner(null);

    try {
      await apiFetch(`/api/reservations/${reservationId}/payments/verify`, {
        method: "POST",
        token,
        body: { payment_code: typedCode },
      });
      setSuccessBanner("QRIS payment verified! Your reservation is now Paid.");
      await loadMyReservations();
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace("/login");
        return;
      }
      setError(err.message || "Payment verification failed.");
    } finally {
      setBusyReservationId(null);
    }
  }

  async function handleCancel(reservationId) {
    if (busyReservationId) return;
    setBusyReservationId(reservationId);
    setError(null);
    setSuccessBanner(null);

    try {
      await apiFetch(`/api/reservations/${reservationId}/cancel`, {
        method: "PUT",
        token,
      });
      await loadMyReservations();
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace("/login");
        return;
      }
      setError(err.message || "Could not cancel reservation.");
    } finally {
      setBusyReservationId(null);
    }
  }

  async function handleDelete(reservationId) {
    if (busyReservationId) return;
    setBusyReservationId(reservationId);
    setError(null);
    setSuccessBanner(null);

    try {
      await apiFetch(`/api/reservations/${reservationId}`, {
        method: "DELETE",
        token,
      });
      await loadMyReservations();
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.replace("/login");
        return;
      }
      setError(err.message || "Could not delete reservation.");
    } finally {
      setBusyReservationId(null);
    }
  }

  function statusStyle(status) {
    const s = String(status).toLowerCase();
    if (s === "paid")
      return { bg: colors.successSoft, fg: colors.success, label: "Paid" };
    if (s === "confirmed")
      return {
        bg: colors.warningSoft,
        fg: colors.warning,
        label: "Pending Payment",
      };
    if (s === "completed")
      return { bg: colors.infoSoft, fg: colors.info, label: "Completed" };
    return { bg: colors.dangerSoft, fg: colors.danger, label: "Cancelled" };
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

      {successBanner && (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: colors.successSoft },
          ]}
        >
          <Text style={{ color: colors.success, fontWeight: "800" }}>
            ✓ {successBanner}
          </Text>
        </View>
      )}

      <FlatList
        data={reservations}
        keyExtractor={(item) => String(item.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => {
          const st = String(item.status).toLowerCase();
          const badge = statusStyle(st);
          const isBusy = busyReservationId === item.id;
          const hours = calculateHours(item.start_time, item.end_time);
          const estTotal = Math.max(
            1000,
            Math.round(hours * Number(item.price_per_hour || 0))
          );
          const chosenMethod = selectedMethods[item.id] || "QRIS";
          const vType = String(item.vehicle_type || "mobil").toLowerCase();

          const pendingInvoice =
            invoicesByResId[item.id] ||
            (item.payment_status === "pending" &&
            item.qr_code_url &&
            item.payment_code
              ? {
                  id: item.payment_id,
                  payment_code: item.payment_code,
                  qr_code_url: item.qr_code_url,
                  expires_at: item.payment_expires_at,
                  amount: item.payment_amount,
                }
              : null);

          const remainingMs = pendingInvoice?.expires_at
            ? Date.parse(pendingInvoice.expires_at) - nowTick
            : 0;
          const isQrExpired = Boolean(pendingInvoice) && remainingMs <= 0;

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
                    {badge.label}
                  </Text>
                </View>
              </View>

              <View style={[insetStyle, styles.detailsBox]}>
                <Text style={{ color: colors.text, fontWeight: "700" }}>
                  🅿️ Slot {item.slot_number} ·{" "}
                  {vType === "motor" ? "🏍️" : "🚗"} {formatVehicleLabel(vType)}{" "}
                  ({item.vehicle_number})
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
                      {item.payment_method || "QRIS"}
                      {item.payment_code ? ` · Code: ${item.payment_code}` : ""}
                    </Text>
                  </View>
                )}

              {st === "confirmed" && (
                <View style={styles.paySection}>
                  {!pendingInvoice ? (
                    <>
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: "700",
                          color: colors.textMuted,
                        }}
                      >
                        Payment Channel · Total Rp{" "}
                        {estTotal.toLocaleString("id-ID")}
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
                    </>
                  ) : (
                    /* QRIS Card + Unique Payment Code + Expiry Countdown + Verification */
                    <View style={[insetStyle, styles.qrisBox]}>
                      <View style={styles.qrisHeader}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "800",
                            color: colors.text,
                          }}
                        >
                          QRIS · ON-PARK
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "800",
                            color: isQrExpired
                              ? colors.danger
                              : colors.warning,
                          }}
                        >
                          ⏱ {formatCountdown(remainingMs)}
                        </Text>
                      </View>

                      <View style={styles.qrWhiteFrame}>
                        <Image
                          source={{ uri: pendingInvoice.qr_code_url }}
                          style={styles.qrImage}
                        />
                      </View>

                      <View
                        style={[
                          styles.codeRow,
                          { backgroundColor: colors.surface },
                        ]}
                      >
                        <View>
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: "700",
                              color: colors.textMuted,
                            }}
                          >
                            PAYMENT CODE
                          </Text>
                          <Text
                            style={{
                              fontSize: 17,
                              fontWeight: "800",
                              letterSpacing: 1.5,
                              color: colors.accentStrong,
                            }}
                          >
                            {pendingInvoice.payment_code}
                          </Text>
                        </View>

                        <Pressable
                          onPress={() =>
                            setVerifyCodeInputs((prev) => ({
                              ...prev,
                              [item.id]: pendingInvoice.payment_code,
                            }))
                          }
                          style={[
                            styles.useCodeBtn,
                            { backgroundColor: colors.accent },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: "800",
                              color: colors.accentText,
                            }}
                          >
                            Use Code
                          </Text>
                        </Pressable>
                      </View>

                      {isQrExpired ? (
                        <Pressable
                          disabled={isBusy}
                          onPress={() => handleGenerateQris(item.id, true)}
                          style={[
                            styles.payBtn,
                            { backgroundColor: colors.accentStrong },
                          ]}
                        >
                          <Text style={styles.payBtnText}>
                            Regenerate New QRIS Code
                          </Text>
                        </Pressable>
                      ) : (
                        <View style={{ gap: spacing.sm }}>
                          <TextInput
                            value={verifyCodeInputs[item.id] || ""}
                            onChangeText={(txt) =>
                              setVerifyCodeInputs((prev) => ({
                                ...prev,
                                [item.id]: txt.toUpperCase(),
                              }))
                            }
                            placeholder={`Enter ${pendingInvoice.payment_code}`}
                            placeholderTextColor={colors.textSoft}
                            autoCapitalize="characters"
                            autoCorrect={false}
                            style={[
                              styles.codeInput,
                              {
                                backgroundColor: colors.surface,
                                color: colors.text,
                                borderColor: colors.borderSubtle,
                              },
                            ]}
                          />
                          <Pressable
                            disabled={isBusy}
                            onPress={() => handleVerifyQris(item.id)}
                            style={[
                              styles.payBtn,
                              { backgroundColor: colors.accentStrong },
                            ]}
                          >
                            {isBusy ? (
                              <ActivityIndicator color="#FFFFFF" />
                            ) : (
                              <Text style={styles.payBtnText}>
                                Verify QRIS Payment
                              </Text>
                            )}
                          </Pressable>
                        </View>
                      )}
                    </View>
                  )}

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
                      <Text style={{ color: colors.danger, fontWeight: "700" }}>
                        Cancel
                      </Text>
                    </Pressable>

                    <Pressable
                      disabled={isBusy}
                      onPress={() => handleDelete(item.id)}
                      style={({ pressed }) => [
                        styles.cancelBtn,
                        { backgroundColor: colors.surfaceInset },
                        (pressed || isBusy) && styles.pressed,
                      ]}
                    >
                      <Text
                        style={{ color: colors.textMuted, fontWeight: "700" }}
                      >
                        Delete
                      </Text>
                    </Pressable>

                    {!pendingInvoice && (
                      <Pressable
                        disabled={isBusy}
                        onPress={() => handleGenerateQris(item.id, false)}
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
                            Pay · QRIS Rp {estTotal.toLocaleString("id-ID")}
                          </Text>
                        )}
                      </Pressable>
                    )}
                  </View>
                </View>
              )}

              {(st === "cancelled" || st === "completed") && (
                <Pressable
                  disabled={isBusy}
                  onPress={() => handleDelete(item.id)}
                  style={[
                    styles.cancelBtn,
                    {
                      backgroundColor: colors.dangerSoft,
                      alignSelf: "flex-end",
                    },
                  ]}
                >
                  <Text style={{ color: colors.danger, fontWeight: "700" }}>
                    {isBusy ? "Removing…" : "Delete from History"}
                  </Text>
                </Pressable>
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
              Browse parking locations and reserve an available Mobil or Motor
              slot to see it here.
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
    paddingBottom: spacing.lg * 4,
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
    fontSize: 11.5,
    fontWeight: "800",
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
    marginTop: 2,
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
  qrisBox: {
    padding: spacing.md,
    gap: spacing.sm + 2,
  },
  qrisHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  qrWhiteFrame: {
    backgroundColor: "#FFFFFF",
    padding: 12,
    borderRadius: radius.sm,
    alignSelf: "center",
  },
  qrImage: {
    width: 185,
    height: 185,
  },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: spacing.sm + 4,
    borderRadius: radius.sm,
  },
  useCodeBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  codeInput: {
    minHeight: touchTarget,
    borderRadius: radius.sm,
    borderWidth: 1,
    paddingHorizontal: spacing.md,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  actionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: 4,
  },
  cancelBtn: {
    minHeight: touchTarget,
    paddingHorizontal: 14,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  payBtn: {
    flex: 1,
    minWidth: 160,
    minHeight: touchTarget,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
  },
  payBtnText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 13.5,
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
