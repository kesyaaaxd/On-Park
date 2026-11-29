# PROGRESS.md — On-Park Hand-Over & Status Log

Last updated: **29 November 2026**  
Default branch: `master` (must always run cleanly)

---

## Done

- **Repository 4-Folder Architecture (`backend/`, `web/`, `mobile-app/`, `docs/`)** — Coordinated by **Kesya**
  - Separated root prototype into dedicated folders per team owner, added `.env.example` and `.gitignore` per folder, ensured local `Redesign/` reference images are excluded from Git.
- **Backend API, Dual SQLite/Turso Adapter & Slot Sync (`backend/`)** — **Geovani**
  - Upgraded `backend/db.js` to use `better-sqlite3` (`database.sqlite`) locally and `@libsql/client` automatically when `TURSO_DATABASE_URL` is set on Render.
  - Verified JWT authentication (`POST /api/auth/login`, `POST /api/auth/register`, `GET /api/auth/me`) and role-based middleware (`authenticateToken`, `authorizeRoles("admin" | "client")`).
  - Implemented full CRUD on `/api/parking-locations` and `/api/parking-slots`, automatic slot availability synchronization when reservations are created (`reserved`), cancelled (`available`), or completed (`available`), and simulated payments (`POST /api/reservations/:id/payments` with `amount = price_per_hour × duration`).
  - Configured multi-origin CORS allowlist in `backend/server.js` (normalizing `FRONTEND_ORIGIN` origins for GitHub Pages + localhost).
- **OpenRouter AI Feature (`backend/routes/aiRoutes.js`)** — **Kesya**
  - Implemented protected `POST /api/ai/suggest-spot` using the `openai` SDK pointed at `https://openrouter.ai/api/v1` with `OPENROUTER_API_KEY` server-side only, 15s `AbortController` timeout, prompt-injection XML delimiters, structured latency/token logging, and graceful `502`/`504` fallback messages.
- **Web Application API Integration & Neumorphism Redesign (`web/`)** — **Vince**
  - Removed `src/data/mockData.js` and connected all components to `import.meta.env.VITE_API_URL` via `src/api.js`.
  - Built new `FindParking.jsx` screen (live slot inspection, city filter chips, search, AI Spot Assistant with `AI-generated` badge) and added `Cancel Reservation` action in `MyReservations.jsx`.
  - Enforced role-based URL guards (`/locations`, `/slots`, `/occupancy` restricted to `admin`; `/find-parking`, `/my-reservations`, `/payment`, `/confirmation` restricted to `client`) and automatic `401` logout redirect.
  - Restyled all 11 web screens in Warm Neumorphism with instant Light/Dark mode toggle persisted in `localStorage`. Passed `npm run lint` (0 errors) and `npm run build`.
- **Mobile Client Application & Neumorphism Redesign (`mobile-app/`)** — **Vanya**
  - Created Expo SDK 58 + Expo Router app (`app/_layout.js`, `app/index.js`, `app/login.js`, `app/location/[id].js`, `app/book/[id].js`, `app/my-reservations.js`).
  - Implemented `lib/config.js` (`EXPO_PUBLIC_API_URL`), `lib/session.js` (`expo-secure-store`), `lib/auth.js` (`AuthProvider` with `isRestoring`), `lib/api.js` (`apiFetch` + `AuthError` on `401`), and `lib/theme.js` (Neumorphism Light/Dark mode persisted in `AsyncStorage`).
  - Applied S49 Mobile UX rules: 48pt touch targets, `hitSlop={12}`, thumb-zone bottom bar with `useSafeAreaInsets().bottom`, tap-based slot/date/duration steppers, keyboard-safe forms, inline field errors, and busy-state buttons preventing double-booking.
- **Design Document & Weekly Progress (`docs/`)** — **Kesya**
  - Generated complete `docs/On-Park_Design_Document.docx` (Cover page + Sections 1–8 including Turso/Render architecture, ER tables, full API contract with AI route, activity flows, UI overview, and task log) and updated `docs/Weekly_Progress.docx` from Week 10 through current week.

---

## Next (Deployment & Final Demo Checklist — Track as GitHub Issues)

- [ ] **Issue #1 (Geovani):** Create Turso database (Singapore region), run `npm run seed` **once** against Turso, then remove `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from local `backend/.env`.
- [ ] **Issue #2 (Geovani):** Deploy `backend/` to Render Web Service (Root Directory: `backend`, Build: `npm install`, Start: `npm start`) and set `JWT_SECRET`, `JWT_EXPIRES_IN=1d`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `OPENROUTER_API_KEY`, and `FRONTEND_ORIGIN=http://localhost:5173,https://kesyaaaxd.github.io`.
- [ ] **Issue #3 (Geovani):** Verify the 5 Walking Skeleton checks — Render `/` returns JSON, `/api/parking-locations` returns 3 seeded locations, and a newly created record survives a Render service restart.
- [ ] **Issue #4 (Vince):** Build and deploy `web/` to GitHub Pages (`https://kesyaaaxd.github.io/On-Park/`) with `VITE_API_URL` set to the live Render URL; verify DevTools Network tab calls `onrender.com` with zero `localhost` requests and zero CORS errors.
- [ ] **Issue #5 (Vanya):** Set `EXPO_PUBLIC_API_URL` in `mobile-app/.env` to the live Render URL, run `npx expo start --tunnel`, and test login → browse → detail → book → pay/cancel + Dark/Light toggle on **both an iPhone and an Android phone** with **Wi-Fi turned OFF (mobile data)**.
- [ ] **Issue #6 (Kesya):** Verify AI Spot Assistant live on Render (`OPENROUTER_API_KEY` set on Render), take final production screenshots of Web (Light & Dark) and Mobile (iPhone & Android) to paste into `docs/On-Park_Design_Document.docx` §7, and record the 5-minute backup demo video.

---

## Known Bugs / Operational Notes

- **Render Free Tier Cold Start:** Render free instances spin down after 15 minutes of inactivity; the first request can take ~45–60 seconds. Both `web/` and `mobile-app/` show a friendly waking-up message after 4 seconds, and the team must open the Render URL 5 minutes before the live demo.
- **OpenRouter Free Model Rate Limits:** Free `:free` models on OpenRouter allow ~200 requests/day and can occasionally return `429`. `backend/routes/aiRoutes.js` automatically falls back across free models and returns a clean `502` message without crashing if all upstream models are busy.

---

## Architectural Decisions (Do Not Undo)

1. **No File Storage Service Needed (Checklist §B N/A):** On-Park stores only structured text and numbers (locations, slot codes, ISO timestamps, vehicle plates, Rupiah amounts). All persistent data lives in SQLite/Turso; nothing is written to Render's ephemeral disk.
2. **Timestamps Stored as ISO-8601 Strings (`TEXT`):** Reservation `start_time` and `end_time` use full ISO datetime strings (e.g. `2026-11-30T09:00:00.000Z`) so `Date.parse()` works identically across Node.js, web browsers, iOS JavaScriptCore/Hermes, and Android.
3. **JWT in `expo-secure-store`, Theme in `AsyncStorage`:** On mobile, authentication credentials (`onpark.token`) are encrypted in Keychain/Keystore via `expo-secure-store`, while non-sensitive UI preferences (`onpark.theme`) use `@react-native-async-storage/async-storage`.
4. **HashRouter on Web (`web/src/main.jsx`):** GitHub Pages is a static file host; `HashRouter` + `base: './'` ensures refreshing any route (`#/dashboard`, `#/locations`, `#/my-reservations`) never triggers a GitHub Pages 404.
