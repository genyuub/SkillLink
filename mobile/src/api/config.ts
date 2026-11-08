// ──────────────────────────────────────────────────────────────────────────────
//  WHERE TO CHANGE THE BACKEND URL
//  Edit mobile/.env (copy .env.example first), then restart Expo with `npx expo start -c`.
//
//    EXPO_PUBLIC_API_PROFILE   local | emulator | device | production
//    EXPO_PUBLIC_API_URL_*     the URL used by each profile
//    EXPO_PUBLIC_API_URL       optional override that beats the profile
//
//  For APK builds the same variables live in eas.json (see docs/SETUP_GUIDE.md).
//  Expo only inlines process.env.EXPO_PUBLIC_* when written out literally, hence the explicit list below.
// ──────────────────────────────────────────────────────────────────────────────
import { resolveApiConfig } from "./resolve";

export const apiConfig = resolveApiConfig({
  profile: process.env.EXPO_PUBLIC_API_PROFILE,
  url: process.env.EXPO_PUBLIC_API_URL,
  local: process.env.EXPO_PUBLIC_API_URL_LOCAL,
  emulator: process.env.EXPO_PUBLIC_API_URL_EMULATOR,
  device: process.env.EXPO_PUBLIC_API_URL_DEVICE,
  production: process.env.EXPO_PUBLIC_API_URL_PRODUCTION,
});
