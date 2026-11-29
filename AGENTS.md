# AGENTS.md — Read This First (On-Park Capstone Project)

Project: **On-Park — Smart Parking Reservation Platform** (Group 1: Geovani, Kesya, Vanya, Vince).  
One shared Express backend serves both a React web application (Administrator + Client) and an Expo React Native mobile application (Client on iPhone & Android).

---

## 1. Non-Negotiable Stack & Language Rules

- **JavaScript only (`.js` / `.jsx`).** Do NOT introduce TypeScript (`.ts` / `.tsx`), Next.js, Tailwind, Redux, Prisma, or extra UI libraries not taught in class.
- **Keep code simple and readable.** Every team member must be able to explain every function line-by-line during the Week 16 live Q&A.
- **Folder layout & ownership** (do not rename or merge folders; cross-folder edits require a reviewed Pull Request):
  - `backend/` — **Owner: Geovani** (AI route by **Kesya**): Node.js + Express (`commonjs`), `better-sqlite3` locally (`database.sqlite`) and `@libsql/client` for hosted **Turso** in production when `TURSO_DATABASE_URL` is set, JWT (`jsonwebtoken` + `bcryptjs`), OpenRouter AI (`openai` SDK).
  - `web/` — **Owner: Vince**: React 19 + Vite (`type: "module"`), `HashRouter` + `base: './'` for GitHub Pages deployment, `lucide-react` icons, custom Warm Neumorphism CSS variables in `src/index.css` with Light/Dark theme (`data-theme="light"` / `"dark"`) persisted in `localStorage`.
  - `mobile-app/` — **Owner: Vanya**: Expo SDK 58 + Expo Router (`main: "expo-router/entry"`), routes inside `app/` at `mobile-app/` root (never `src/app/`), `expo-secure-store` for JWT storage, `@react-native-async-storage/async-storage` for theme preference, emoji icons inside `<Text>`.
  - `docs/` — **Owner: Kesya**: `On-Park_Design_Document.docx` (§1–§8) and `Weekly_Progress.docx`, plus root `AGENTS.md` and `PROGRESS.md`.

---

## 2. Environment Variables & Security Rules

- **Never commit `.env`, API keys, JWT secrets, or SQLite files (`*.sqlite*`, `*.db`).** Commit only `.env.example` with variable names.
- **Never commit or copy images from `../Redesign/`.** Those PNG files are local visual references only.
- **Web API URL:** read ONLY in `web/src/config.js` from `import.meta.env.VITE_API_URL`. Never hardcode `http://localhost:5000` inside components. Remember Vite bakes `VITE_API_URL` at build time — redeploy after changing it.
- **Mobile API URL:** read ONLY in `mobile-app/lib/config.js` from `process.env.EXPO_PUBLIC_API_URL` using dot notation (no destructuring). Never write `localhost` inside any mobile screen.
- **Server-only secrets:** `JWT_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and `OPENROUTER_API_KEY` live ONLY on the backend (Render Environment in production). Never expose them in `web/` or `mobile-app/`.
- **Production database safety:** run `npm run seed` **only once** when initializing a brand-new Turso database. Remove `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` from local laptop `.env` immediately after seeding production so local commands only touch `database.sqlite`. Schema changes in production must use `ALTER TABLE`, never re-seeding.

---

## 3. API Contract & UX Rules

- **API Contract (`docs/On-Park_Design_Document.docx` §5):** Do not rename routes or JSON fields (`parking_location_id`, `slot_number`, `price_per_hour`, `available_slots`, `parking_slot_id`, `start_time`, `end_time`, `vehicle_number`, `payment_method`) without agreement from all four members.
- **Parameterized SQL only:** Always use `?` placeholders in SQL queries (`db.get`, `db.all`, `db.run`). Never concatenate user input into SQL strings.
- **Per-user data filtering happens on the server:** `GET /api/reservations/my` filters by `req.user.id` decoded from the JWT — never trust a user ID sent in query params or body.
- **401 handling:** Any `401` response clears the stored token (`localStorage` on web, `expo-secure-store` on mobile) and returns the user to the Login screen.
- **Every data screen requires 3 states:** Loading, Empty, and Error (with a Retry action). Never render a blank screen.
- **Phone UX essentials (`mobile-app/`):**
  - Minimum touch target `48` points (`touchTarget` in `lib/theme.js`) or `hitSlop={12}` on small links.
  - Disable submit buttons (`isSubmitting` + `ActivityIndicator`) while requests run to prevent double-booking.
  - Keep bottom action bars clear of the iPhone home indicator using `useSafeAreaInsets().bottom`.
  - Keep inputs visible above the keyboard (`KeyboardAvoidingView` + `ScrollView` with `keyboardShouldPersistTaps="handled"` and `automaticallyAdjustKeyboardInsets`).
  - Show form validation errors inline below fields (not blocking pop-up alerts).
- **AI Feature (`POST /api/ai/suggest-spot`):** Protected with `authenticateToken`, calls OpenRouter from Express only, uses XML delimiters against prompt injection, handles empty/loading/error states gracefully, and always displays an **`AI-generated`** badge in the UI.
