# PROGRESS.md — On-Park Hand-Over & Status Log

Last updated: **1 December 2026**  
Default branch: `master` (deployed to Render + GitHub Pages)

---

## Done (Complete Capstone + Full Evaluation Revision 1–7)

- **Evaluation 1 — Warm Neumorphism + Location Cloud Images + Real Map + Floating AI Widget (`backend/`, `web/`, `mobile-app/`)**
  - Preserved cohesive **Warm Neumorphism** (Light & Dark mode persisted in `localStorage` on Web and `AsyncStorage` on Mobile) across every screen.
  - Added `image_url`, `latitude`, and `longitude` columns to `parking_locations` via automatic idempotent `ALTER TABLE` migrations in `backend/db.js` (zero re-seeding).
  - Implemented `POST /api/upload` (`backend/routes/uploadRoutes.js`) uploading images to external cloud file storage (returning `https://` URLs stored in DB, zero Render ephemeral disk usage) with automatic default placeholder images when unset.
  - Integrated **Leaflet + OpenStreetMap** real interactive maps on Web (`ParkingMap.jsx`) and Mobile (`MobileMap.js`) plus OpenStreetMap Nominatim reverse geocoding & search (`/api/geocode/reverse`, `/api/geocode/search`) so admins pick real addresses on the map and clients inspect real pins.
  - Replaced full-width inline AI cards with a compact **Floating Corner AI Widget** (`web/src/components/AIWidget.jsx` & `mobile-app/components/AIWidget.jsx`) supporting both optimal spot suggestions and nearby places/culinary recommendations around On-Park locations.

- **Evaluation 2 — Public Login Cleanup, Client Self-Registration & Admin Onboarding (`Login.jsx`, `login.js`, `register.js`)**
  - Removed all demo account quick-fill chips and `admin01` / `client01` hints from public Web and Mobile screens and documentation.
  - Enabled clean Client self-registration (`POST /api/auth/register`, dedicated `mobile-app/app/register.js` + Web register mode).
  - Added official Administrator onboarding instructions on Login (`To be administrator you can contact official.onpark7@gmail.com`) explaining internal verification and post-login password customization.

- **Evaluation 3 — Realistic QRIS Payment + Unique Payment Code + Expiry Countdown + Verification (`paymentRoutes.js`, `Payment.jsx`, `my-reservations.js`)**
  - Extended `payments` table with `payment_code`, `qr_code_url`, `expires_at`, and `payment_verified`.
  - `POST /api/reservations/:id/payments` now generates a scannable QRIS QR image (`qrcode`), a unique 10-character alphanumeric `payment_code` (e.g. `ONP8K4M9X2`), and a 30-minute expiration window (`pending` status).
  - Added `POST /api/reservations/:id/payments/verify` & `POST /api/payments/:id/verify` authenticating the `payment_code` and checking expiration before transitioning the reservation to `paid`.

- **Evaluation 4 — Custom On-Park Browser Tab Logo (`web/public/favicon.svg`, `web/index.html`)**
  - Replaced generic default icon with custom On-Park warm espresso & gold location-pin `P` SVG mark (`./favicon.svg?v=2`).

- **Evaluation 5 — Account Personalization for Admin & Client (`authRoutes.js`, `Profile.jsx`, `app/profile.js`, `Navigation.jsx`)**
  - Added `email`, `photo_url`, and `must_change_password` to `users` table; implemented `PUT /api/auth/profile` and `PUT /api/auth/password`.
  - Built **Profile & Settings** screens on both Web (`/profile`) and Mobile (`/profile` with `expo-image-picker`) and personalized sidebar/header avatars with user photos & display names.

- **Evaluation 6 — Client Self-Service Reservation Management (`reservationRoutes.js`, `MyReservations.jsx`, `my-reservations.js`)**
  - Implemented `DELETE /api/reservations/:id` alongside `PUT /api/reservations/:id/cancel` with strict JWT ownership checks (`r.user_id = req.user.id`) and automatic slot availability synchronization.

- **Evaluation 7 — Vehicle Type (`motor` / `mobil`) Across Slots & Reservations**
  - Added `vehicle_type` (`'motor'` | `'mobil'`) to `parking_slots` and `reservations`.
  - Updated Admin Location & Slot Managers, Occupancy Grid, Client Find Parking, Web Reservation Manager, and Mobile Booking flow to display, filter, and strictly validate `motor` vs `mobil` compatibility.

- **Quality Assurance & Production Deployment**
  - Passed `eslint .` (`0` errors, `0` warnings), `vite build`, Expo Android Hermes bundle export, and 9-step end-to-end API & migration verification.
  - Updated `README.md`, `AGENTS.md`, `PROGRESS.md`, `docs/On-Park_Design_Document.docx`, and `docs/Weekly_Progress.docx`.

---

## Operational Notes for Week 16 Live Demo

1. **Wake Render 5 Minutes Before Presenting:** Visit `https://on-park-backend.onrender.com/api/health` 5 minutes prior to presentation so the free Render instance is warm (`<1s` response).
2. **Expo Go Mobile Demo on Cellular Data:** In `mobile-app/`, run `npx expo start --tunnel -c` with `EXPO_PUBLIC_API_URL=https://on-park-backend.onrender.com` and turn Wi-Fi OFF on iPhone & Android.
3. **Never Re-Seed Production Turso:** `backend/db.js` automatically applies schema migrations safely via `ALTER TABLE` whenever Render boots.
