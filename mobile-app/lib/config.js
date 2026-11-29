// lib/config.js — single source for API address (Week 12 S48).
// Uses dot notation on process.env.EXPO_PUBLIC_API_URL (never put secrets here).
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || "").replace(
  /\/+$/,
  ""
);
