import type { ExpoConfig } from "expo/config";

// Expo evaluates this file with its own loader, which cannot import other project files, so the one rule needed here is repeated inline.
// It must match src/api/resolve.ts: explicit EXPO_PUBLIC_API_URL > the selected profile's URL > the emulator/local defaults.
const profile = (process.env.EXPO_PUBLIC_API_PROFILE ?? "device").trim().toLowerCase();
const profileUrls: Record<string, string | undefined> = {
  local: process.env.EXPO_PUBLIC_API_URL_LOCAL || "http://localhost:4000",
  emulator: process.env.EXPO_PUBLIC_API_URL_EMULATOR || "http://10.0.2.2:4000",
  device: process.env.EXPO_PUBLIC_API_URL_DEVICE,
  production: process.env.EXPO_PUBLIC_API_URL_PRODUCTION,
};
const apiUrl = (process.env.EXPO_PUBLIC_API_URL || profileUrls[profile] || "").trim();
// Android blocks http:// unless told otherwise: allow it only for non-production profiles whose URL actually is http://.
const cleartext = profile !== "production" && apiUrl.startsWith("http://");
const mapsKey = process.env.GOOGLE_MAPS_API_KEY ?? "";

const config: ExpoConfig = {
  name: "SkillLink",
  slug: "skilllink",
  scheme: "skilllink",
  version: "1.0.0",
  orientation: "portrait",
  icon: "./assets/icon.png",
  userInterfaceStyle: "automatic",
  splash: { image: "./assets/splash.png", resizeMode: "contain", backgroundColor: "#0A2E1A" },
  assetBundlePatterns: ["**/*"],
  ios: {
    supportsTablet: false,
    bundleIdentifier: "com.skilllink.app",
    config: mapsKey ? { googleMapsApiKey: mapsKey } : undefined,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: "com.skilllink.app",
    adaptiveIcon: { foregroundImage: "./assets/adaptive-icon.png", backgroundColor: "#0A2E1A" },
    config: mapsKey ? { googleMaps: { apiKey: mapsKey } } : undefined,
    // The app never needs these; block backups from copying the session token off the device.
    allowBackup: false,
  },
  web: { favicon: "./assets/favicon.png" },
  plugins: [
    "expo-secure-store",
    "expo-web-browser",
    ["expo-location", { locationWhenInUsePermission: "SkillLink uses your location to show jobs near you." }],
    ["expo-image-picker", { photosPermission: "SkillLink needs photo access so you can set a profile picture." }],
    ["expo-build-properties", { android: { usesCleartextTraffic: cleartext } }],
  ],
    extra: { apiProfile: profile, eas: { projectId: "a520b70c-2c5f-49ae-97cb-b79183820cf9" } },
};

export default config;
