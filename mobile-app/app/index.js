// app/index.js — Main Parking Location List ("/"): Image Previews + Real Map + City Chips.
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, router } from "expo-router";
import MobileMap from "../components/MobileMap";
import { API_URL } from "../lib/config";
import {
  DEFAULT_LOCATION_IMAGE,
  apiFetch,
  extractCityLabel,
  getInitials,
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
  const { token, user } = useAuth();

  const [locations, setLocations] = useState([]);
  const [selectedCity, setSelectedCity] = useState("");
  const [searchText, setSearchText] = useState("");
  const [showMap, setShowMap] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState("");
  const [error, setError] = useState(null);

  const loadLocations = useCallback(async () => {
    setError(null);
    try {
      const data = await apiFetch("/api/parking-locations");
      setLocations(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
    }
  }, []);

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

  const cities = [
    "",
    ...Array.from(
      new Set(locations.map((loc) => extractCityLabel(loc.address)))
    ),
  ];

  const filteredLocations = locations.filter((loc) => {
    const cityMatch =
      !selectedCity || extractCityLabel(loc.address) === selectedCity;
    const q = searchText.trim().toLowerCase();
    const searchMatch =
      !q ||
      String(loc.name).toLowerCase().includes(q) ||
      String(loc.address).toLowerCase().includes(q);
    return cityMatch && searchMatch;
  });

  const cardStyle = getNeuCardStyle(colors);
  const insetStyle = getNeuInsetStyle(colors);
  const displayName = user?.fullName || user?.username || "";

  const headerRight = (
    <View style={styles.headerActions}>
      <Pressable
        hitSlop={12}
        onPress={toggleTheme}
        style={[styles.headerPill, { backgroundColor: colors.surface }]}
      >
        <Text style={{ fontSize: 15 }}>{mode === "dark" ? "☀️" : "🌙"}</Text>
      </Pressable>

      {token && user ? (
        <>
          <Pressable
            hitSlop={12}
            onPress={() => router.push("/my-reservations")}
            style={[styles.headerPill, { backgroundColor: colors.accent }]}
          >
            <Text style={[styles.headerPillText, { color: colors.accentText }]}>
              Bookings
            </Text>
          </Pressable>

          <Pressable
            hitSlop={12}
            onPress={() => router.push("/profile")}
            style={[
              styles.profileAvatarPill,
              { backgroundColor: colors.surface },
            ]}
          >
            {user.photoUrl && user.photoUrl !== failedAvatarUrl ? (
              <Image
                source={{ uri: user.photoUrl }}
                style={styles.headerAvatarImg}
                onError={() => setFailedAvatarUrl(user.photoUrl)}
              />
            ) : (
              <View
                style={[
                  styles.headerAvatarInitials,
                  { backgroundColor: colors.accent },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: "800",
                    color: colors.accentText,
                  }}
                >
                  {getInitials(displayName)}
                </Text>
              </View>
            )}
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
        data={filteredLocations}
        keyExtractor={(item) => String(item.id)}
        ListHeaderComponent={
          <View style={styles.listHeaderWrap}>
            {user && (
              <Text style={[styles.greeting, { color: colors.text }]}>
                Welcome, {displayName}! 👋
              </Text>
            )}

            <View style={styles.searchAndMapRow}>
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Search location or street…"
                placeholderTextColor={colors.textSoft}
                style={[insetStyle, styles.searchInput, { color: colors.text }]}
              />

              <Pressable
                onPress={() => setShowMap((v) => !v)}
                style={[
                  styles.mapToggleBtn,
                  {
                    backgroundColor: showMap ? colors.accent : colors.surface,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: "800",
                    color: showMap ? colors.accentText : colors.text,
                  }}
                >
                  {showMap ? "Hide Map" : "Show Map"}
                </Text>
              </Pressable>
            </View>

            {showMap && filteredLocations.length > 0 && (
              <MobileMap
                locations={filteredLocations}
                height={205}
                onSelectLocation={(locId) => router.push(`/location/${locId}`)}
              />
            )}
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
            <Image
              source={{ uri: item.image_url || DEFAULT_LOCATION_IMAGE }}
              style={styles.cardImage}
              resizeMode="cover"
            />

            <View style={styles.cardBody}>
              <View style={styles.cardTopRow}>
                <Text style={[styles.cardName, { color: colors.text }]}>
                  {item.name}
                </Text>
                <View
                  style={[
                    styles.cityBadge,
                    { backgroundColor: colors.surfaceInset },
                  ]}
                >
                  <Text
                    style={[styles.cityBadgeText, { color: colors.textMuted }]}
                  >
                    {extractCityLabel(item.address)}
                  </Text>
                </View>
              </View>

              <Text
                numberOfLines={2}
                style={{ fontSize: 12.5, color: colors.textMuted }}
              >
                📍 {item.address}
              </Text>

              <View style={styles.vehicleRow}>
                <View
                  style={[
                    styles.vehiclePill,
                    { backgroundColor: colors.surfaceInset },
                  ]}
                >
                  <Text style={[styles.vehiclePillText, { color: colors.text }]}>
                    🚗 {item.available_mobil_slots ?? 0} Mobil open
                  </Text>
                </View>
                <View
                  style={[
                    styles.vehiclePill,
                    { backgroundColor: colors.surfaceInset },
                  ]}
                >
                  <Text style={[styles.vehiclePillText, { color: colors.text }]}>
                    🏍️ {item.available_motor_slots ?? 0} Motor open
                  </Text>
                </View>
              </View>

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
                  ● {item.available_slots} /{" "}
                  {item.slot_count ?? item.total_slots} total open
                </Text>
                <Text style={[styles.priceText, { color: colors.text }]}>
                  Rp {Number(item.price_per_hour).toLocaleString("id-ID")}/hr
                </Text>
              </View>
            </View>
          </Pressable>
        )}
        ItemSeparatorComponent={() => <View style={{ height: spacing.md }} />}
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={[styles.statusText, { color: colors.textMuted }]}>
              No parking locations match your filter yet.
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
    gap: spacing.xs + 2,
  },
  headerPill: {
    minHeight: 36,
    paddingHorizontal: 11,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  headerPillText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  profileAvatarPill: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  headerAvatarImg: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
  },
  headerAvatarInitials: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    alignItems: "center",
    justifyContent: "center",
  },
  chipsWrapper: {
    paddingVertical: spacing.xs + 2,
  },
  chipsScroll: {
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  chip: {
    minHeight: 40,
    paddingHorizontal: 15,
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
    paddingBottom: spacing.lg * 4,
  },
  listHeaderWrap: {
    marginBottom: spacing.md,
    gap: spacing.sm + 2,
  },
  greeting: {
    fontSize: 18,
    fontWeight: "800",
  },
  searchAndMapRow: {
    flexDirection: "row",
    gap: spacing.sm,
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  mapToggleBtn: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  locationCard: {
    overflow: "hidden",
  },
  cardImage: {
    width: "100%",
    height: 148,
  },
  cardBody: {
    padding: spacing.md,
    gap: spacing.xs + 4,
  },
  cardTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: spacing.sm,
  },
  cardName: {
    flex: 1,
    fontSize: 17,
    fontWeight: "800",
  },
  cityBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  cityBadgeText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  vehicleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: 2,
  },
  vehiclePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  vehiclePillText: {
    fontSize: 12,
    fontWeight: "700",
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
