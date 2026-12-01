# AGENTS.md — Read This First (On-Park Capstone Project)

Project: **On-Park — Smart Parking Reservation Platform** (Group 1: Geovani, Kesya, Vanya, Vince).  
One shared Express backend (`https://on-park-backend.onrender.com`) serves both a React web application (`https://kesyaaaxd.github.io/On-Park/`, Administrator + Client) and an Expo React Native mobile application (Client on iPhone & Android).

---

## 1. Non-Negotiable Stack & Language Rules

- **JavaScript only (`.js` / `.jsx`).** Do NOT introduce TypeScript (`.ts` / `.tsx`), Next.js, Tailwind, Redux, Prisma, or external UI component frameworks.
- **Keep code simple and readable.** Every team member must be able to explain every function line-by-line during the Week 16 live Q&A.
- **Folder layout & ownership** (do not rename or merge folders; cross-folder edits require a reviewed Pull Request):
  - `backend/` — **Owner: Geovani** (AI route by **Kesya**): Node.js + Express (`commonjs`), `better-sqlite3` locally (`database.sqlite`) and `@libsql/client` for hosted **Turso** in production when `TURSO_DATABASE_URL` is set, idempotent `ALTER TABLE` auto-migrations in `db.js`, JWT (`jsonwebtoken` + `bcryptjs`), QRIS code generator (`qrcode`), cloud image upload proxy (`routes/uploadRoutes.js`), OpenStreetMap Nominatim geocoding proxy, and OpenRouter AI (`openai` SDK).
  - `web/` — **Owner: Vince**: React 19 + Vite (`type: "module"`), `HashRouter` + `base: './'` for GitHub Pages deployment, `leaflet` + OpenStreetMap real interactive map, `lucide-react` icons, custom Warm Neumorphism CSS variables in `src/index.css` with Light/Dark theme (`data-theme="light"` / `"dark"`) persisted in `localStorage`, and custom brand `public/favicon.svg`.
  - `mobile-app/` — **Owner: Vanya**: Expo SDK 58 + Expo Router (`main: "expo-router/entry"`), routes inside `app/` at `mobile-app/` root (`index.js`, `login.js`, `register.js`, `location/[id].js`, `book/[id].js`, `my-reservations.js`, `profile.js`), `components/AIWidget.jsx` & `components/MobileMap.js` (`react-native-webview` Leaflet OpenStreetMap), `expo-image-picker` for avatar upload, `expo-secure-store` for JWT storage, and `@react-native-async-storage/async-storage` for theme preference.
  - `docs/` — **Owner: Kesya**: `On-Park_Design_Document.docx` (§1–§8) and `Weekly_Progress.docx`, plus root `AGENTS.md` and `PROGRESS.md`.

---

## 2. Environment Variables & Security Rules

- **Never commit `.env`, API keys, JWT secrets, or SQLite files (`*.sqlite*`, `*.db`).** Commit only `.env.example` with variable names.
- **Never commit or copy images from `../Redesign/`.** Those files are local visual references only.
- **No public demo credentials in UI:** Login screens must never show `admin01` / `client01` quick-fill buttons. Clients self-register via `/api/auth/register`; prospective administrators are directed to contact `official.onpark7@gmail.com`.
- **Cloud file storage only for uploads:** Uploaded location photos and profile avatars are forwarded via `POST /api/upload` to external cloud image storage (`PixelVault` / `x0.at` / `put.icu` / optional Cloudinary or ImgBB). Only the resulting `https://` URL string is saved in `parking_locations.image_url` or `users.photo_url` — never write uploaded files to Render's ephemeral disk or store blobs in SQLite/Turso.
- **Web API URL:** read ONLY in `web/src/config.js` from `import.meta.env.VITE_API_URL`.
- **Mobile API URL:** read ONLY in `mobile-app/lib/config.js` from `process.env.EXPO_PUBLIC_API_URL` using dot notation. Never write `localhost` inside any mobile screen.
- **Server-only secrets:** `JWT_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `OPENROUTER_API_KEY`, and optional cloud storage keys (`CLOUDINARY_*`, `IMGBB_API_KEY`, `PIXELVAULT_API_KEY`) live ONLY on the backend.
- **Production database safety:** Schema updates use idempotent `ALTER TABLE` migrations inside `backend/db.js` (`runMigrations()`), never re-seeding production Turso.

---

## 3. API Contract & UX Rules

- **Parameterized SQL only:** Always use `?` placeholders in SQL queries (`db.get`, `db.all`, `db.run`).
- **Per-user data filtering & ownership:** `GET /api/reservations/my`, `PUT /api/reservations/:id/cancel`, and `DELETE /api/reservations/:id` strictly verify `r.user_id = req.user.id` from the JWT.
- **Vehicle type enforcement:** Slots and reservations enforce `vehicle_type` in `('motor', 'mobil')`.
- **Realistic QRIS payment verification:** `POST /api/reservations/:id/payments` generates `qr_code_url`, unique `payment_code`, and 30-minute `expires_at` (`pending`). `POST /api/reservations/:id/payments/verify` validates `payment_code` and expiry before marking the payment & reservation `paid`.
- **401 handling:** Any `401` session response clears the stored token and redirects to Login.
- **Every data screen requires 3 states:** Loading, Empty, and Error (with Retry).
- **Floating AI Assistant (`POST /api/ai/suggest-spot`):** Rendered as a small floating corner widget on both Web and Mobile with a visible `AI-generated` badge, answering both parking spot recommendations and nearby landmarks/places to visit.
