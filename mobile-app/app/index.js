// app/index.js — Main Parking Location List ("/"), FlatList + City Chips + AI Spot Assistant.
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Stack, router } from "expo-router";
import { API_URL } from "../lib/config";
import { AuthError, apiFetch } from "../lib/api";
import { useAuth } from "../lib/auth";
import {
  getNeuCardStyle,
  getNeuInsetStyle,
  radius,
  spacing,
  touchTarget,
  useTheme,
} from "../lib/theme";

function SlowServerHint() {
  const { colors } = useTheme();
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 4000);
    return () => clearTimeout(timer);
  }, []);

  if (!isSlow) return null;
  return (
    <Text style={[styles.hint, { color: colors.textMuted }]}>
      The server may be waking up from sleep. First load can take up to a
      minute.
    </Text>
  );
}

export default function LocationListScreen() {
  const { colors, mode, toggleTheme } = useTheme();
  const { token, user, signOut } = useAuth();

  const [locations, setLocations] = useState([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);

  // AI Spot Assistant state (empty | loading | success | error)
  const [aiState, setAiState] = useState("empty");
  const [aiSuggestion, setAiSuggestion] = useState("");
  const [aiError, setAiError] = useState("");

  const loadLocations = useCallback(async () => {
    setError(null);
    try {
      const query = selectedCity
        ? `?city=${encodeURIComponent(selectedCity)}`
        : "";
      const data = await apiFetch(`/api/parking-locations${query}`);
      setLocations(data);
    } catch (err) {
      setError(err.message);
    }
  }, [selectedCity]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    loadLocations().finally(() => {
      if (active) setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [loadLocations]);

  async function handleRefresh() {
    setIsRefreshing(true);
    await loadLocations();
    setIsRefreshing(false);
  }

  async function handleAskAi() {
    if (!token) {
      router.push("/login");
      return;
    }
    setAiState("loading");
    setAiError("");
    try {
      const data = await apiFetch("/api/ai/suggest-spot", {
        method: "POST",
        token,
        body: {
          preference: selectedCity
            ? `Recommend the best available parking spot in ${selectedCity}.`
            : "Recommend the best available parking spot right now.",
          duration_hours: 2,
        },
      });
      setAiSuggestion(data.suggestion);
      setAiState("success");
    } catch (err) {
      if (err instanceof AuthError) {
        await signOut();
        router.push("/login");
        return;
      }
      setAiError(
        err.message || "Could not generate AI suggestion right now."
      );
      setAiState("error");
    }
  }

  const cities = ["", "Jakarta", "Tangerang", "Bekasi"];
  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);

  const headerRight = (
    <View style={styles.headerActions}>
      <Pressable
        hitSlop={12}
        onPress={toggleTheme}
        style={[styles.headerPill, { backgroundColor: colors.surface }]}
      >
        <Text style={{ fontSize: 15 }}>{mode === "dark" ? "☀️" : "🌙"}</Text>
      </Pressable>

      {token ? (
        <>
          <Pressable
            hitSlop={12}
            onPress={() => router.push("/my-reservations")}
            style={[styles.headerPill, { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.headerPillText, { color: colors.accentText }]}>
              My Bookings
            </Text>
          </Pressable>
          <Pressable
            hitSlop={12}
            onPress={signOut}
            style={[styles.headerPill, { backgroundColor: colors.surface }]}
          >
            <Text style={[styles.headerPillText, { color: colors.text }]}>
              Logout
            </Text>
          </Pressable>
        </>
      ) : (
        <Pressable
          hitSlop={12}
          onPress={() => router.push("/login")}
          style={[styles.headerPill, { backgroundColor: colors.accent }]}
        >
          <Text style={[styles.headerPillText, { color: colors.accentText }]}>
            Log in
          </Text>
        </Pressable>
      )}
    </View>
  );

  let content;
  if (isLoading) {
    content = (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.accentStrong} />
        <Text style={[styles.statusText, { color: colors.textMuted }]}>
          Loading parking locations…
        </Text>
        <SlowServerHint />
      </View>
    );
  } else if (error) {
    content = (
      <View style={styles.center}>
        <Text style={[styles.errorTitle, { color: colors.danger }]}>
          Can&apos;t reach the On-Park server
        </Text>
        <Text style={[styles.errorDetail, { color: colors.textMuted }]}>
          {error}
        </Text>
        <Text style={[styles.errorDetail, { color: colors.textSoft }]}>
          Trying: {API_URL || "(EXPO_PUBLIC_API_URL not set)"}
        </Text>
        <Pressable
          onPress={handleRefresh}
          style={({ pressed }) => [
            styles.primaryBtn,
            { backgroundColor: colors.accentStrong },
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.primaryBtnWhiteText}>Try again</Text>
        </Pressable>
      </View>
    );
  } else {
    content = (
      <FlatList
        data={locations}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <View style={styles.listHeaderWrap}>
            {user && (
              <Text style={[styles.greeting, { color: colors.text }]}>
                Welcome, {user.username}! 👋
              </Text>
            )}

            {/* AI Spot Recommender Card */}
            <View style={[cardStyle, styles.aiCard]}>
              <View style={styles.aiHeaderRow}>
                <Text style={[styles.aiTitle, { color: colors.text }]}>
                  ✨ Smart Spot Recommender
                </Text>
                <View
                  style={[
                    styles.aiBadge,
                    { backgroundColor: colors.aiSoft },
                  ]}
                >
                  <Text
                    style={[styles.aiBadgeText, { color: colors.aiAccent }]}
                  >
                    AI-generated
                  </Text>
                </View>
              </View>

              <Text style={[styles.aiSub, { color: colors.textMuted }]}>
                Get a quick parking recommendation from live occupancy &amp;
                rates.
              </Text>

              <Pressable
                disabled={aiState === "loading"}
                onPress={handleAskAi}
                style={({ pressed }) => [
                  styles.aiBtn,
                  { backgroundColor: colors.accent },
                  (pressed || aiState === "loading") && styles.pressed,
                ]}
              >
                {aiState === "loading" ? (
                  <ActivityIndicator color={colors.accentText} />
                ) : (
                  <Text
                    style={[styles.aiBtnText, { color: colors.accentText }]}
                  >
                    {token ? "Suggest Best Spot" : "Log in for AI Suggestion"}
                  </Text>
                )}
              </Pressable>

              {aiState === "error" && (
                <Text style={[styles.aiError, { color: colors.danger }]}>
                  {aiError}
                </Text>
              )}

              {aiState === "success" && Boolean(aiSuggestion) && (
                <View style={[insetStyle, styles.aiResultBox]}>
                  <Text
                    style={[styles.aiResultLabel, { color: colors.aiAccent }]}
                  >
                    AI-generated recommendation:
                  </Text>
                  <Text style={[styles.aiResultText, { color: colors.text }]}>
                    {aiSuggestion}
                  </Text>
                </View>
              )}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push(`/location/${item.id}`)}
            style={({ pressed }) => [
              cardStyle,
              styles.locationCard,
              pressed && styles.pressed,
            ]}
          >
            <View style={styles.cardTopRow}>
              <View
                style={[
                  styles.iconTile,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Text style={{ fontSize: 20 }}>🅿️</Text>
              </View>
              <View
                style={[
                  styles.cityBadge,
                  { backgroundColor: colors.surfaceInset },
                ]}
              >
                <Text style={[styles.cityBadgeText, { color: colors.textMuted }]}>
                  {item.address}
                </Text>
              </View>
            </View>

            <Text style={[styles.cardName, { color: colors.text }]}>
              {item.name}
            </Text>

            <View style={styles.cardMetaRow}>
              <Text
                style={[
                  styles.availText,
                  {
                    color:
                      Number(item.available_slots) > 0
                        ? colors.success
                        : colors.danger,
                  },
                ]}
              >
                ● {item.available_slots} / {item.slot_count ?? item.total_slots}{" "}
                slots open
              </Text>
              <Text style={[styles.priceText, { color: colors.text }]}>
                Rp {Number(item.price_per_hour).toLocaleString("id-ID")}/hr
              </Text>
            </View>
          </Pressable>
        )}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={[styles.statusText, { color: colors.textMuted }]}>
              No parking locations found in this city yet.
            </Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        refreshing={isRefreshing}
        onRefresh={handleRefresh}
      />
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.bg }]}>
      <Stack.Screen options={{ headerRight: () => headerRight }} />

      {/* Tappable City Filter Chips (Week 12 S48 thumb-friendly chips) */}
      <View style={styles.chipsWrapper}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {cities.map((city) => {
            const isSelected = selectedCity === city;
            return (
              <Pressable
                key={city || "all"}
                onPress={() => setSelectedCity(city)}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    backgroundColor: isSelected
                      ? colors.accent
                      : colors.surface,
                    borderColor: colors.border,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: isSelected
                        ? colors.accentText
                        : colors.textMuted,
                    },
                  ]}
                >
                  {city || "All Cities"}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  headerPill: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  headerPillText: {
    fontSize: 13,
    fontWeight: "700",
  },
  chipsWrapper: {
    paddingVertical: spacing.sm,
  },
  chipsScroll: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: radius.full,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: {
    fontSize: 13,
    fontWeight: "700",
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.lg * 2,
  },
  listHeaderWrap: {
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  greeting: {
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 4,
  },
  aiCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  aiHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.sm,
  },
  aiTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  aiBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  aiBadgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  aiSub: {
    fontSize: 13,
  },
  aiBtn: {
    minHeight: touchTarget,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  aiBtnText: {
    fontSize: 14,
    fontWeight: "700",
  },
  aiError: {
    fontSize: 13,
    fontWeight: "600",
  },
  aiResultBox: {
    padding: spacing.md,
    marginTop: 4,
    gap: 4,
  },
  aiResultLabel: {
    fontSize: 12,
    fontWeight: "700",
  },
  aiResultText: {
    fontSize: 14,
    lineHeight: 20,
  },
  locationCard: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  iconTile: {
    width: 44,
    height: 44,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  cityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.full,
  },
  cityBadgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  cardName: {
    fontSize: 17,
    fontWeight: "800",
    marginTop: 2,
  },
  cardMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
  },
  availText: {
    fontSize: 13,
    fontWeight: "700",
  },
  priceText: {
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
  statusText: {
    fontSize: 15,
    textAlign: "center",
  },
  hint: {
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: "800",
    textAlign: "center",
  },
  errorDetail: {
    fontSize: 13,
    textAlign: "center",
  },
  primaryBtn: {
    minHeight: touchTarget,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    marginTop: spacing.sm,
  },
  primaryBtnWhiteText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 15,
  },
  pressed: {
    opacity: 0.75,
  },
});
