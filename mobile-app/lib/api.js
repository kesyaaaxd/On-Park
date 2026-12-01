// lib/api.js — centralized fetch helper with Bearer token and 401 AuthError (Week 13 S49).
import { API_URL } from "./config";

export const DEFAULT_LOCATION_IMAGE =
  "https://images.unsplash.com/photo-1506521781263-d8422e82f27a?auto=format&fit=crop&w=900&q=80";

export class AuthError extends Error {
  constructor(message = "Session expired. Please log in again.") {
    super(message);
    this.name = "AuthError";
  }
}

export async function apiFetch(path, { method = "GET", token, body } = {}) {
  const headers = {};
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));

  if (response.status === 401) {
    throw new AuthError(
      data.error || data.message || "Authentication required."
    );
  }

  if (!response.ok) {
    throw new Error(
      data.error ||
        data.message ||
        `Server responded with status ${response.status}`
    );
  }

  return data;
}

export async function uploadBase64Image(
  base64,
  mimeType = "image/jpeg",
  token
) {
  const cleanMime =
    mimeType && mimeType.startsWith("image/") ? mimeType : "image/jpeg";
  const raw = String(base64 || "").trim();
  const dataUri = raw.startsWith("data:")
    ? raw
    : `data:${cleanMime};base64,${raw.replace(/\s+/g, "")}`;

  const res = await apiFetch("/api/upload", {
    method: "POST",
    token,
    body: {
      imageData: dataUri,
      fileName: "mobile-profile.jpg",
    },
  });
  return res.url;
}

export function extractCityLabel(address) {
  if (!address) return "Other";
  const knownCities = [
    "Jakarta",
    "Tangerang",
    "Bekasi",
    "Depok",
    "Bogor",
    "Bandung",
    "Surabaya",
    "Semarang",
    "Yogyakarta",
    "Medan",
    "Bali",
  ];
  const lower = String(address).toLowerCase();
  for (const city of knownCities) {
    if (lower.includes(city.toLowerCase())) {
      return city;
    }
  }
  const parts = String(address)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const candidate = parts[parts.length - 1] || parts[0] || "Other";
  return candidate.length > 20 ? `${candidate.slice(0, 18)}…` : candidate;
}

export function getInitials(nameOrUsername) {
  const clean = String(nameOrUsername || "OP").trim();
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function formatVehicleLabel(vehicleType) {
  return String(vehicleType || "mobil").toLowerCase() === "motor"
    ? "Motor"
    : "Mobil";
}

export function formatDateTimeRange(startIso, endIso) {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startIso || ""} - ${endIso || ""}`;
  }
  const dateStr = start.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  });
  const startStr = start.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const endStr = end.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
  return `${dateStr} · ${startStr}–${endStr}`;
}

export function calculateHours(startIso, endIso) {
  const start = Date.parse(startIso);
  const end = Date.parse(endIso);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return 1;
  }
  return Math.round(((end - start) / 3600000) * 100) / 100;
}
