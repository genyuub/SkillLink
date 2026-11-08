import { apiConfig } from "@/api/config";

/** Resolved backend base URL (no trailing slash). Configure it in src/api/config.ts's environment variables. */
export const API_URL = apiConfig.baseUrl;
export const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL ?? "";
export const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL ?? "";
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? "";
