# RenalCare Mobile (Expo Native + Expo Web)

Companion mobile application for **RenalCare**, connected to the Node/Express SQLite backend (`server.ts` -> `server/app.ts`).

## Modular Architecture

- `src/config/serverConfig.ts` — Automatic platform-aware server resolution (Expo Web browser origin / hostname auto-detection, Android Emulator `10.0.2.2:3000`, `EXPO_PUBLIC_API_BASE_URL`, plus persisted runtime Server URL override) and connection diagnostics.
- `src/services/sessionStorage.ts` — Cross-platform session & server override persistence (`expo-secure-store` on iOS/Android, `sessionStorage` + memory fallback on Web).
- `src/services/fcmNotifications.ts` — FCM device token registration, Android notification channels (`medication_reminders` & `dialysis_reminders`), and local backup reminders.
- `src/state/MobileAuthContext.tsx` — Unified auth, server health diagnostics, workspace record sync (`/api/workspace/:profileId`), account updates, and care profile management.
- `src/components/` — Reusable UI primitives (`UiPrimitives.tsx`), `ServerConnectionCard.tsx`, `AccountManagementCard.tsx`, `CareProfileModal.tsx`, and `QuickLogModal.tsx`.
- `src/screens/` — `AuthScreen.tsx`, `DashboardScreen.tsx`, `MealScanScreen.tsx`, and `CareChatScreen.tsx`.

## Setup & Connecting Mobile / Expo Web to the Backend

1. **Start the RenalCare server** from the repository root (runs on port `3000`):
   ```bash
   npm run dev
   ```
   If you host Expo Web on a custom origin (other than `localhost`, `127.0.0.1`, LAN IP, or same-host Cloud Run proxy), add it to `EXPO_WEB_URL` or `CORS_ALLOWED_ORIGINS` in the root `.env`:
   ```env
   EXPO_WEB_URL=https://your-expo-web-origin.example
   ```
2. **Configure `Mobile/.env`**:
   ```bash
   cd Mobile
   cp .env.example .env
   ```
   - **Expo Web (`npm run web`)**: Leave `EXPO_PUBLIC_API_BASE_URL` blank for automatic browser-origin detection, or set `EXPO_PUBLIC_API_BASE_URL=https://<your-dev-app-url>` (or `http://localhost:3000` locally).
   - **iOS Simulator**: `http://localhost:3000`
   - **Android Emulator**: `http://10.0.2.2:3000` (auto-selected when no override is set)
   - **Physical Phone**: `http://<YOUR_LAN_IP>:3000` or your HTTPS Cloud Run preview URL. You can also edit and test the Server URL directly in the **Backend Server** card inside the app.
3. **Install dependencies and launch Expo Web or Native**:
   ```bash
   cd Mobile
   npm install
   npm run web   # Expo Web (requires react-dom & react-native-web, included in package.json)
   ```
