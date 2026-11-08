import { del, get, post } from "../client";
import type { User } from "../types";

/** Backend: routes/auth.js, mounted at /api/auth */
export const authApi = {
  login: (email: string, password: string) => post<{ token: string; user: User }>("/api/auth/login", { email, password }),
  register: (data: Record<string, unknown>) => post<{ token: string; user: User }>("/api/auth/register", data),
  me: () => get<{ user: User }>("/api/auth/me"),
  forgotPassword: (email: string) => post<{ message: string }>("/api/auth/forgot-password", { email }),
  validateResetToken: (token: string) => get<{ valid: true }>(`/api/auth/reset-password/validate?token=${encodeURIComponent(token)}`),
  resetPassword: (token: string, password: string) => post<{ success: true }>("/api/auth/reset-password", { token, password }),
  /** Returns a fresh token: changing the password signs out every other device, so this one must switch to the new token. */
  changePassword: (currentPassword: string, newPassword: string) => post<{ success: true; token: string }>("/api/auth/change-password", { currentPassword, newPassword }),
  deleteAccount: (password: string) => del<{ success: true }>("/api/auth/account", { password }),
};
