// app/_layout.js — Root Expo Router Stack wrapped in ThemeProvider and AuthProvider.
import { View } from "react-native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AIWidget from "../components/AIWidget";
import { AuthProvider } from "../lib/auth";
import { ThemeProvider, useTheme } from "../lib/theme";

function ThemedStack() {
  const { mode, colors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style={mode === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: "800" },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: "ON PARK" }} />
        <Stack.Screen name="login" options={{ title: "Sign In" }} />
        <Stack.Screen name="register" options={{ title: "Create Account" }} />
        <Stack.Screen
          name="location/[id]"
          options={{ title: "Parking Detail" }}
        />
        <Stack.Screen
          name="book/[id]"
          options={{ title: "Reserve a Slot" }}
        />
        <Stack.Screen
          name="my-reservations"
          options={{ title: "My Reservations" }}
        />
        <Stack.Screen
          name="profile"
          options={{ title: "Profile & Settings" }}
        />
      </Stack>

      {/* Small Floating Corner AI Assistant (Evaluasi 1D) */}
      <AIWidget />
    </View>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AuthProvider>
          <ThemedStack />
        </AuthProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
