// Pure resolver for the backend URL. No imports, so it runs under plain Node for tests.
// Resolution order: EXPO_PUBLIC_API_URL (explicit override)  >  the URL of the selected EXPO_PUBLIC_API_PROFILE.

export type ApiProfile = "local" | "emulator" | "device" | "production";
export interface ApiEnv {
  profile?: string;
  url?: string;
  local?: string;
  emulator?: string;
  device?: string;
  production?: string;
}
export interface ApiConfig {
  profile: ApiProfile;
  baseUrl: string; // no trailing slash; "" when misconfigured
  cleartext: boolean; // true for http:// (needs usesCleartextTraffic on Android)
  error: string | null; // human-readable problem, shown by the app instead of failing silently
}

const PROFILES: ApiProfile[] = ["local", "emulator", "device", "production"];
// Defaults only for addresses that are the same for everyone; a LAN IP or production URL can never be guessed.
const DEFAULTS: Partial<Record<ApiProfile, string>> = { local: "http://localhost:4000", emulator: "http://10.0.2.2:4000" };

export function resolveApiConfig(env: ApiEnv): ApiConfig {
  const requested = (env.profile ?? "").trim().toLowerCase();
  const profile = (PROFILES as string[]).includes(requested) ? (requested as ApiProfile) : "device";
  const picked = (env.url ?? "").trim() || (env[profile] ?? "").trim() || DEFAULTS[profile] || "";
  const fail = (error: string): ApiConfig => ({ profile, baseUrl: "", cleartext: false, error });

  if (requested && !(PROFILES as string[]).includes(requested)) return fail(`EXPO_PUBLIC_API_PROFILE must be one of: ${PROFILES.join(", ")}.`);
  if (!picked) {
    return fail(profile === "device"
      ? "No backend URL set. Put your computer's LAN address in EXPO_PUBLIC_API_URL_DEVICE (for example http://192.168.1.20:4000) and restart Expo."
      : `No backend URL set for the "${profile}" profile. Set EXPO_PUBLIC_API_URL_${profile.toUpperCase()} (or EXPO_PUBLIC_API_URL).`);
  }
  let url: URL;
  try { url = new URL(picked); } catch { return fail(`The backend URL "${picked}" is not a valid URL.`); }
  if (url.protocol !== "http:" && url.protocol !== "https:") return fail("The backend URL must start with http:// or https://.");
  if (profile === "production" && url.protocol !== "https:") return fail("The production backend must use https:// so tokens and passwords are encrypted in transit.");
  return { profile, baseUrl: picked.replace(/\/+$/, ""), cleartext: url.protocol === "http:", error: null };
}
