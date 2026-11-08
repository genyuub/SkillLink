import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";

export const BRAND_DARK = "#0A2E1A";
export const BRAND_MID = "#1B5E3C";
export const BRAND_LIGHT = "#2D7A56";
export const BRAND_GRADIENT = [BRAND_DARK, BRAND_MID] as const;

export const ACCENTS = { blue: "#3B82F6", teal: "#0D9488", purple: "#8B5CF6", pink: "#EC4899", orange: "#EA580C", red: "#EF4444", indigo: "#6366F1", gold: "#D97706" } as const;

const LIGHT = {
  bg: "#F9FAFB", surface: "#FFFFFF", surface2: "#F1F5F9", border: "#E8EDF2", text: "#0F172A", textSub: "#374151", textMuted: "#64748B", textFaint: "#94A3B8",
  green: "#1B5E3C", greenMid: "#2D7A56", greenLight: "#F0FDF4", greenBorder: "#D1FAE5", greenText: "#166534", input: "#F9FAFB", danger: "#DC2626", dangerBg: "#FEF2F2",
  warnBg: "#FFFBEB", warnText: "#92400E", onGreen: "#FFFFFF",
};
export type Colors = typeof LIGHT;
const DARK: Colors = {
  bg: "#101714", surface: "#18211D", surface2: "#202B26", border: "#304039", text: "#F5F7F6", textSub: "#E5EAE8", textMuted: "#B8C5BF", textFaint: "#84928B",
  green: "#35B878", greenMid: "#3ECF89", greenLight: "#0D2018", greenBorder: "#1A3A28", greenText: "#9BE0BE", input: "#18211D", danger: "#F87171", dangerBg: "#2A1517",
  warnBg: "#2A2410", warnText: "#FCD34D", onGreen: "#06220F",
};

export type ThemeMode = "system" | "light" | "dark";
interface Ctx { c: Colors; isDark: boolean; mode: ThemeMode; setMode: (m: ThemeMode) => void }
const ThemeContext = createContext<Ctx>({ c: LIGHT, isDark: false, mode: "system", setMode: () => {} });
const KEY = "skilllink.themeMode";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>("system");
  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => { if (v === "light" || v === "dark" || v === "system") setModeState(v); }).catch(() => {});
  }, []);
  const setMode = useCallback((m: ThemeMode) => { setModeState(m); AsyncStorage.setItem(KEY, m).catch(() => {}); }, []);
  const isDark = mode === "system" ? system === "dark" : mode === "dark";
  const value = useMemo(() => ({ c: isDark ? DARK : LIGHT, isDark, mode, setMode }), [isDark, mode, setMode]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);
