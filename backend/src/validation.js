// Pure validation helpers. No imports, so they can be unit-tested without installing anything.

export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed, length-limited string. Returns "" for non-strings. */
export const str = (value, max = 255) => (typeof value === "string" ? value.trim().slice(0, max) : "");
export const strList = (value, maxItems = 30, maxLen = 80) =>
  Array.isArray(value) ? [...new Set(value.map((v) => str(v, maxLen)).filter(Boolean))].slice(0, maxItems) : [];
export const numOrNull = (value) => (value === null || value === undefined || value === "" || !Number.isFinite(Number(value)) ? null : Number(value));
export const dateOrNull = (value) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);

const COMMON_PASSWORDS = new Set([
  "password", "password1", "password123", "12345678", "123456789", "1234567890", "qwertyuiop", "qwerty123",
  "iloveyou", "11111111", "abcdefgh", "letmein123", "skilllink", "skilllink123", "admin1234",
]);

/**
 * Returns an error message, or null when the password is acceptable.
 * bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently truncated.
 * Apply this when a password is CREATED (register / change / reset), never when one is checked at login.
 */
export function validatePassword(password, { email = "" } = {}) {
  if (typeof password !== "string" || password.length < 8) return "Password must be at least 8 characters.";
  if (Buffer.byteLength(password, "utf8") > 72) return "Password is too long (maximum 72 bytes).";
  if (COMMON_PASSWORDS.has(password.toLowerCase())) return "That password is too common. Choose something harder to guess.";
  const local = String(email).split("@")[0]?.toLowerCase();
  if (local && local.length >= 4 && password.toLowerCase() === local) return "Your password cannot be the same as your email name.";
  return null;
}

/** Roadmap ids chosen at sign-up (e.g. "web-dev"). Keeps only well-formed, de-duplicated ids, at most `max`. */
export function cleanInterests(value, max = 8) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v) => typeof v === "string" && /^[a-z0-9-]{1,40}$/.test(v)))].slice(0, max);
}

const BARE_DOMAIN = /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?([/?#]\S*)?$/i;

/**
 * Normalises a user-supplied web link. Returns "" for empty input, the cleaned link when valid,
 * or null when it is not an http(s) link (blocks javascript:, tel:, intent:, file: ...).
 * Bare domains ("github.com/me") are accepted; the app adds https:// when opening them.
 */
export function normalizeUrl(value, max = 255) {
  const v = str(value, max);
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) {
    try {
      const u = new URL(v);
      return (u.protocol === "http:" || u.protocol === "https:") && u.hostname.includes(".") ? v : null;
    } catch {
      return null;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(v)) return null;
  return BARE_DOMAIN.test(v) ? v : null;
}

/** Return URLs the payment bridge page may redirect to. exp:// (Expo Go) is only allowed outside production. */
export function isAllowedReturnUrl(url, allowExpo = false) {
  if (typeof url !== "string" || url.length > 500 || /\s/.test(url)) return false;
  return /^skilllink:\/\/\S*$/.test(url) || (allowExpo && /^exps?:\/\/\S*$/.test(url));
}
