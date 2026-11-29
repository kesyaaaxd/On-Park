# On-Park — Smart Parking Reservation Platform

On-Park is a full-stack Smart Parking Reservation Platform that connects parking facility administrators with drivers in one unified system. Administrators manage parking locations, slots, reservations, and live occupancy from the **React Web Dashboard**, while drivers discover available spots, get AI-powered parking recommendations, book slots, and complete simulated payments from either the **Web App** or the **Expo Mobile App (iPhone & Android)** — all powered by **one shared Express + SQLite/Turso API**.

---

## Team — Group 1

| Name | Student ID | Role & Folder Ownership |
|------|------------|-------------------------|
| **Geovani Ariel Puntodewo Isliko** | `01881250011` | Backend API, SQLite/Turso & Render Deployment (`backend/`) |
| **Vince Christiant Wiejaya** | `01881250060` | Web Frontend, API Integration, Neumorphism & Dark/Light UI (`web/`) |
| **Vanya Ester Bano** | `01881250032` | Mobile App (Expo SDK 58), Secure Auth, Neumorphism & Dark/Light UI (`mobile-app/`) |
| **Kesya Adelia Madarani Elenled** | `01881250018` | OpenRouter AI Route, Design Document & Weekly Progress, QA (`docs/`, `AGENTS.md`, `PROGRESS.md`) |

---

## Live Links & Repository

- **GitHub Repository:** https://github.com/kesyaaaxd/On-Park
- **Deployed Web App (GitHub Pages):** https://kesyaaaxd.github.io/On-Park/
- **Deployed Backend API (Render):** *(Update with Render URL once deployed, e.g. `https://onpark-backend.onrender.com`)*
- **Mobile Client:** Runs in **Expo Go** (SDK 58) on iPhone & Android

### Demo Accounts (Seeded)

| Role | Username | Password |
|------|----------|----------|
| Administrator | `admin01` | `admin123` |
| Client | `client01` | `client123` |

---

## System Architecture

```text
┌────────────────────────┐         HTTPS + JWT         ┌──────────────────────────┐
│      Web Frontend      │ ──────────────────────────▶ │       Backend API        │
│  React 19 + Vite       │                             │  Node.js + Express 5     │
│  Admin & Client Roles  │                             │  Hosted on Render        │
│  GitHub Pages          │ ◀────────────────────────── │  Holds JWT & AI Secrets  │
└────────────────────────┘                             └──────┬────────────┬──────┘
                                                              │            │
┌────────────────────────┐         HTTPS + JWT                │            │ HTTPS
│     Mobile Client      │ ───────────────────────────────────┘            ▼
│  React Native + Expo   │                                      ┌────────────────────┐
│  Client Role (SDK 58)  │                                      │   OpenRouter API   │
│  iPhone & Android      │                                      │   LLM Suggestions  │
└────────────────────────┘                                      └────────────────────┘
                                                              │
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
├── backend/          # Express API + SQLite/Turso + JWT Auth + OpenRouter AI (Geovani & Kesya)
├── web/              # React 19 + Vite Web App with Warm Neumorphism & Dark/Light Mode (Vince)
├── mobile-app/       # Expo SDK 58 + Expo Router Mobile App for iPhone & Android (Vanya)
├── docs/             # On-Park_Design_Document.docx & Weekly_Progress.docx (Kesya)
├── AGENTS.md         # Project stack & rules for AI coding agents
├── PROGRESS.md       # Hand-over log: completed work, next tasks, known notes, decisions
├── .gitignore        # Blocks node_modules, .env, *.sqlite, dist, .expo, Redesign/
└── README.md
```

---

## How to Run Locally (Step by Step)

### Prerequisites
- **Node.js** v18+ and **npm**
- **Git**
- **Expo Go** installed on your iPhone (App Store) or Android phone (Play Store)

### 1. Start the Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env
# Edit backend/.env and set a private JWT_SECRET (and optional OPENROUTER_API_KEY)
npm run seed          # Run ONCE to seed demo accounts & 3 parking locations into local database.sqlite
npm run dev           # Or: node server.js (runs at http://localhost:5000)
```
Open `http://localhost:5000/` in a browser — you should see `{"message":"OnPark Backend is running!","version":"1.0.0","database":"sqlite"}`.

### 2. Start the Web App (`web/`)
Open a **second terminal**:
```bash
cd web
npm install
cp .env.example .env
# Verify web/.env has: VITE_API_URL=http://localhost:5000
npm run dev
```
Open `http://localhost:5173/` and sign in with `admin01` / `admin123` or `client01` / `client123`.

### 3. Start the Mobile App (`mobile-app/`)
Open a **third terminal**:
```bash
cd mobile-app
npm install
cp .env.example .env
# Edit mobile-app/.env:
# - For local Wi-Fi testing: EXPO_PUBLIC_API_URL=http://<YOUR_LAPTOP_LAN_IP>:5000
# - For mobile data / production testing: EXPO_PUBLIC_API_URL=https://<YOUR_RENDER_API>.onrender.com
npx expo start --tunnel
```
Scan the QR code with the **Camera app** (iPhone) or **Expo Go** (Android). Remember: never use `localhost` in `mobile-app/.env` when testing on a physical phone.

---

## Deployment Summary

1. **Turso Database:** Create database (Singapore region), copy `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`, run `npm run seed` **once** against Turso, then remove both `TURSO_*` variables from your laptop's `backend/.env`.
2. **Render Backend:** Create a Web Service pointing to Root Directory `backend`, Build Command `npm install`, Start Command `npm start`. Add `JWT_SECRET`, `JWT_EXPIRES_IN=1d`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `OPENROUTER_API_KEY`, and `FRONTEND_ORIGIN=http://localhost:5173,https://kesyaaaxd.github.io`.
3. **GitHub Pages Web App:** Build `web/` with `VITE_API_URL=https://<your-render-service>.onrender.com npm run build` and publish `web/dist` to the `gh-pages` branch.

---

## License

Developed for educational purposes in the **Web & Mobile Application Development** course (Semester 3).
