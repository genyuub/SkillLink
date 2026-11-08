import * as SecureStore from "expo-secure-store";
import { apiConfig } from "./config";
import { ApiError, createHttpClient } from "./http";

export { ApiError };

const TOKEN_KEY = "skilllink.token";
let token: string | null = null;
let sessionInvalidHandler: (() => void) | null = null;

export const setUnauthorizedHandler = (fn: () => void) => { sessionInvalidHandler = fn; };
export async function loadStoredToken() { token = await SecureStore.getItemAsync(TOKEN_KEY); return token; }
export async function saveToken(value: string) { token = value; await SecureStore.setItemAsync(TOKEN_KEY, value); }
export async function clearToken() { token = null; await SecureStore.deleteItemAsync(TOKEN_KEY); }
export const hasToken = () => token !== null;

/** Turns a server-relative path (/api/avatars/…) into an absolute URL. */
export const absoluteUrl = (path: string) => (!path ? "" : path.startsWith("http") ? path : `${apiConfig.baseUrl}${path}`);

const http = createHttpClient({
  baseUrl: apiConfig.baseUrl,
  configError: apiConfig.error,
  getToken: () => token,
  onSessionInvalid: () => sessionInvalidHandler?.(),
});

export const { request, get, post, put, patch, del, upload } = http;
