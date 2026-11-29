// lib/theme.js — single theme file with Neumorphism + Dark/Light Mode (Week 13 S49).
// Plain preference ("light" | "dark") is persisted in AsyncStorage (not SecureStore).
import { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

const THEME_KEY = "onpark.theme";

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
};

export const radius = {
  sm: 12,
  md: 18,
  lg: 24,
  full: 999,
};

// Minimum comfortable finger target for both iPhone (44pt) and Android (48dp)
export const touchTarget = 48;

export const lightPalette = {
  mode: "light",
  bg: "#ECE8DE",
  surface: "#EFECE3",
  surfaceInset: "#DED9CC",
  border: "rgba(255, 255, 255, 0.72)",
  borderSubtle: "#D1CABC",
  text: "#2B261F",
  textMuted: "#6E6659",
  textSoft: "#948B7C",
  accent: "#DFBD69",
  accentStrong: "#A9843B",
  accentText: "#2B261F",
  success: "#1F6E43",
  successSoft: "#DDECE2",
  warning: "#9A5B13",
  warningSoft: "#F3E6CE",
  info: "#235699",
  infoSoft: "#DCE7F5",
  danger: "#A62C2B",
  dangerSoft: "#F4DCDD",
  neutral: "#57524A",
  neutralSoft: "#E2DFD8",
  aiAccent: "#6B46C1",
  aiSoft: "#EBE4F8",
  shadowColor: "#9A917E",
};

export const darkPalette = {
  mode: "dark",
  bg: "#1E1C19",
  surface: "#26231F",
  surfaceInset: "#181613",
  border: "rgba(255, 255, 255, 0.08)",
  borderSubtle: "#38332D",
  text: "#F3EFE6",
  textMuted: "#B5ACA0",
  textSoft: "#857C70",
  accent: "#DFBD69",
  accentStrong: "#C8A24B",
  accentText: "#1F1C17",
  success: "#6EE7A0",
  successSoft: "#1F3B2C",
  warning: "#FBBF58",
  warningSoft: "#3D2B14",
  info: "#7DB4FF",
  infoSoft: "#1D2F47",
  danger: "#F88382",
  dangerSoft: "#3E1E1E",
  neutral: "#C8C1B6",
  neutralSoft: "#2E2B27",
  aiAccent: "#C4B5FD",
  aiSoft: "#2E2344",
  shadowColor: "#000000",
};

// Cross-platform Neumorphic extruded card style (iOS shadow* + Android elevation)
export function getNeuCardStyle(colors) {
  return {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadowColor,
    shadowOffset: { width: 4, height: 6 },
    shadowOpacity: colors.mode === "dark" ? 0.45 : 0.25,
    shadowRadius: 12,
    elevation: 4,
  };
}

export function getNeuInsetStyle(colors) {
  return {
    backgroundColor: colors.surfaceInset,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  };
}

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState("light");

  useEffect(() => {
    const loadSaved = async () => {
      try {
        const saved =
          Platform.OS === "web"
            ? localStorage.getItem(THEME_KEY)
            : await AsyncStorage.getItem(THEME_KEY);
        if (saved === "dark" || saved === "light") {
          setMode(saved);
        }
      } catch {
        // Keep default light mode if storage cannot be read
      }
    };
    loadSaved();
  }, []);

  async function toggleTheme() {
    const next = mode === "dark" ? "light" : "dark";
    setMode(next);
    try {
      if (Platform.OS === "web") {
        localStorage.setItem(THEME_KEY, next);
      } else {
        await AsyncStorage.setItem(THEME_KEY, next);
      }
    } catch {
      // Ignore persistence write error
    }
  }

  const colors = mode === "dark" ? darkPalette : lightPalette;

  return (
    <ThemeContext.Provider value={{ mode, colors, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
