import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, AppState } from "react-native";
import { api } from "@/api";
import { clearToken, loadStoredToken, saveToken, setUnauthorizedHandler } from "@/api/client";
import type { User } from "@/api/types";

interface AuthCtx {
  user: User | null;
  booting: boolean;
  /** A saved session exists but the server could not be reached to confirm it (e.g. phone is offline). */
  sessionUnverified: boolean;
  signIn: (email: string, password: string) => Promise<User>;
  signUp: (data: Record<string, unknown>) => Promise<User>;
  signOut: () => Promise<void>;
  /** Re-reads the account from the server (e.g. after an admin verifies an employer). Errors are swallowed. */
  refresh: () => Promise<void>;
  retrySession: () => Promise<void>;
  /** Saves the replacement token returned by change-password (the old one stops working). */
  replaceToken: (token: string) => Promise<void>;
  setUser: (u: User) => void;
}

const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [booting, setBooting] = useState(true);
  const [sessionUnverified, setSessionUnverified] = useState(false);
  const signingOut = useRef(false);

  const signOut = useCallback(async () => { await clearToken(); setUser(null); setSessionUnverified(false); }, []);

  const verifyStoredSession = useCallback(async () => {
    try {
      if (await loadStoredToken()) setUser((await api.me()).user);
      setSessionUnverified(false);
    } catch (e) {
      const status = (e as { status?: number }).status;
      // A rejected session is dropped; a network failure keeps the saved token and offers a retry instead of a confusing login screen.
      if (status === 401) { await clearToken(); setSessionUnverified(false); } else setSessionUnverified(true);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (signingOut.current) return; // several requests can fail at once; only react once
      signingOut.current = true;
      void signOut().then(() => {
        Alert.alert("Signed out", "Your session has ended. Please sign in again.");
        signingOut.current = false;
      });
    });
    void verifyStoredSession().finally(() => setBooting(false));
  }, [signOut, verifyStoredSession]);

  const refresh = useCallback(async () => {
    try { setUser((await api.me()).user); } catch { /* offline or session handler already ran */ }
  }, []);

  // Coming back to the app is when admin decisions (verification) most likely changed: re-read the account.
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => { if (s === "active" && user) void refresh(); });
    return () => sub.remove();
  }, [user, refresh]);

  const value = useMemo<AuthCtx>(() => ({
    user, booting, sessionUnverified, signOut, setUser, refresh,
    retrySession: async () => { setBooting(true); await verifyStoredSession(); setBooting(false); },
    replaceToken: saveToken,
    signIn: async (email, password) => { const r = await api.login(email.trim(), password); await saveToken(r.token); setUser(r.user); return r.user; },
    signUp: async (data) => { const r = await api.register(data); await saveToken(r.token); setUser(r.user); return r.user; },
  }), [user, booting, sessionUnverified, signOut, refresh, verifyStoredSession]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
