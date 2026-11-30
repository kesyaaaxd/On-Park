# On-Park — Smart Parking Reservation Platform

On-Park is a production full-stack Smart Parking Reservation Platform that connects parking facility administrators with drivers in one unified system. Administrators manage parking locations (with real OpenStreetMap coordinates and cloud-hosted facility images), `motor` and `mobil` slots, reservations, and live occupancy from the **React Web Dashboard**, while drivers discover available spots on an interactive map, ask the floating **On-Park AI** assistant for spot & nearby landmark suggestions, book `motor` or `mobil` slots, manage/cancel/delete their bookings, and authenticate **QRIS** payments with unique time-limited payment codes from either the **Web App** or the **Expo Mobile App (iPhone & Android)** — all powered by **one shared Express + SQLite/Turso API**.

---

## Team — Group 1

| Name | Student ID | Role & Folder Ownership |
|------|------------|-------------------------|
| **Geovani Ariel Puntodewo Isliko** | `01881250011` | Backend API, SQLite/Turso Migrations, Cloud Upload, QRIS & Render Deployment (`backend/`) |
| **Vince Christiant Wiejaya** | `01881250060` | Web Frontend, Warm Neumorphism Light/Dark UI, Leaflet Map, QRIS, Profile & AI Widget (`web/`) |
| **Vanya Ester Bano** | `01881250032` | Mobile App (Expo SDK 58), Secure Auth, Warm Neumorphism, Map, QRIS, Profile & AI Widget (`mobile-app/`) |
| **Kesya Adelia Madarani Elenled** | `01881250018` | OpenRouter AI Route, Design Document & Weekly Progress, QA (`docs/`, `AGENTS.md`, `PROGRESS.md`) |

---

## Live Production Links & Repository

- **GitHub Repository:** https://github.com/kesyaaaxd/On-Park
- **Live Web App (GitHub Pages):** https://kesyaaaxd.github.io/On-Park/
- **Live Backend API (Render):** https://on-park-backend.onrender.com
- **Health Check Endpoint:** https://on-park-backend.onrender.com/api/health
- **Mobile Client:** Runs in **Expo Go** (SDK 58) on iPhone & Android connected to `https://on-park-backend.onrender.com`

### Account Access & Administrator Onboarding

- **Drivers (Clients):** Register directly from the **Create Account** screen on the Web App or Mobile App (`POST /api/auth/register`).
- **Facility Administrators:** Administrator self-registration is disabled for security. To request a verified administrator account, contact **official.onpark7@gmail.com** with your facility details. Once issued by the On-Park team, sign in and personalize your profile & password in **Profile & Settings**.

---

## Key Platform Capabilities

1. **Warm Neumorphism UI (Light & Dark Mode):** Cohesive tactile surfaces across Web (`localStorage`) and Mobile (`AsyncStorage`), plus custom On-Park brand browser tab icon (`favicon.svg`).
2. **Facility Image Previews & Cloud Storage (`POST /api/upload`):** Administrators upload parking facility photos directly to external cloud storage (storing only `image_url` in Turso/SQLite — zero ephemeral disk writes on Render), with automatic fallback placeholder images.
3. **Real Interactive Map (Leaflet + OpenStreetMap):** Administrators pick facility coordinates on the map with automatic Nominatim reverse geocoding (`latitude`, `longitude`, `address`); drivers browse live pins and inspect nearby facilities on both Web and Mobile.
4. **Floating Corner AI Assistant (`POST /api/ai/suggest-spot`):** Compact, non-intrusive floating assistant in the corner of Web & Mobile screens recommending optimal spots and nearby places/dining around On-Park facilities (`OPENROUTER_API_KEY` kept strictly on the server).
5. **Vehicle Type Matching (`motor` & `mobil`):** Slots are designated for `motor` or `mobil`; client bookings filter and validate slot compatibility on both client and server.
6. **Realistic QRIS Payment + Unique Code + Expiry Timer:** Generating a payment creates a scannable QRIS QR code, a unique 10-character alphanumeric `payment_code`, and a 30-minute countdown timer (`expires_at`), requiring code verification before marking the reservation `paid`.
7. **Account Personalization & Self-Service Reservation Management:** Both Administrators and Clients customize their avatar photo, display name, email, and password in **Profile & Settings**; clients can cancel or delete their own unpaid/completed/cancelled reservations.

---

## System Architecture

```text
┌────────────────────────┐         HTTPS + JWT         ┌──────────────────────────┐
│      Web Frontend      │ ──────────────────────────▶ │       Backend API        │
│  React 19 + Vite       │                             │  Node.js + Express 5     │
│  Leaflet + OSM Map     │                             │  Hosted on Render        │
│  GitHub Pages          │ ◀────────────────────────── │  QRIS + Geocode + AI     │
└────────────────────────┘                             └──────┬──────┬─────┬──────┘
                                                              │      │     │
┌────────────────────────┐         HTTPS + JWT                │      │     │ HTTPS
│     Mobile Client      │ ───────────────────────────────────┘      │     ▼
│  React Native + Expo   │                                           │  ┌────────────────────┐
│  Expo Router (SDK 58)  │                                           │  │  OpenRouter LLM +  │
│  iPhone & Android      │                                           │  │  Cloud Image CDN   │
└────────────────────────┘                                           │  └────────────────────┘
                                                                     ▼ SQL / libSQL
                                                              ┌────────────────────┐
                                                              │  SQLite (Local) /  │
                                                              │  Turso (Hosted DB) │
                                                              └────────────────────┘
```

---

## Repository Structure

```text
On-Park/
├── backend/          # Express API + SQLite/Turso Auto-Migrations + QRIS + Geocoding + OpenRouter AI
├── web/              # React 19 + Vite + Leaflet Map + Warm Neumorphism Light/Dark Web App
├── mobile-app/       # Expo SDK 58 + Expo Router Mobile App for iPhone & Android
├── docs/             # On-Park_Design_Document.docx & Weekly_Progress.docx
├── AGENTS.md         # Project stack, ownership & security rules
├── PROGRESS.md       # Status log, completed evaluations & operational notes
├── .gitignore        # Blocks node_modules, .env, *.sqlite*, dist, .expo, Redesign/
└── README.md
```

---

## How to Run Locally (Step by Step)

### 1. Start the Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env and set JWT_SECRET (and optional OPENROUTER_API_KEY)
npm run seed          # Run ONCE only for a brand-new local database.sqlite
npm run dev           # Runs at http://localhost:5000
```

### 2. Start the Web App (`web/`)
```bash
cd web
npm install
cp .env.example .env
# Ensure web/.env has: VITE_API_URL=http://localhost:5000
npm run dev           # Runs at http://localhost:5173
```

### 3. Start the Mobile App (`mobile-app/`)
```bash
cd mobile-app
npm install
cp .env.example .env
# Set EXPO_PUBLIC_API_URL=http://<YOUR_LAPTOP_LAN_IP>:5000 (or https://on-park-backend.onrender.com)
npx expo start --tunnel
```

---

## Production Deployment

1. **Database (Turso):** Schema upgrades run automatically via idempotent `ALTER TABLE` checks in `backend/db.js` on server startup — never re-seed production.
2. **Backend (Render):** Root Directory `backend`, Build Command `npm install`, Start Command `npm start`, URL: `https://on-park-backend.onrender.com`.
3. **Web (GitHub Pages):** Build `web/` with `VITE_API_URL=https://on-park-backend.onrender.com` and run `npm run deploy` to publish `web/dist` to `gh-pages` (`https://kesyaaaxd.github.io/On-Park/`).
4. **Mobile (Expo Go):** Set `EXPO_PUBLIC_API_URL=https://on-park-backend.onrender.com` in `mobile-app/.env` and launch `npx expo start --tunnel`.

---

## License

Developed for educational purposes in the **Web & Mobile Application Development** course (Semester 3).
