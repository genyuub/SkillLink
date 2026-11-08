import { Alert, Linking, Platform } from "react-native";
import * as WebBrowser from "expo-web-browser";
import type { Job } from "@/api/types";

export const notify = (title: string, message?: string) => Alert.alert(title, message);
export const confirm = (title: string, message: string, onConfirm: () => void, confirmLabel = "Confirm", destructive = false) =>
  Alert.alert(title, message, [{ text: "Cancel", style: "cancel" }, { text: confirmLabel, style: destructive ? "destructive" : "default", onPress: onConfirm }]);

export const openUrl = async (url: string) => {
  const full = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  try { await WebBrowser.openBrowserAsync(full); } catch { notify("Couldn't open link", full); }
};
export const openExternal = (url: string) => Linking.openURL(url).catch(() => notify("Couldn't open link", url));

export const peso = (n: number) => `₱${n.toLocaleString("en-PH", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;

export function salaryLabel(j: Pick<Job, "salaryMin" | "salaryMax" | "salaryPeriod" | "currency">) {
  const { salaryMin: a, salaryMax: b } = j;
  if (a === null && b === null) return "Salary not specified";
  const sym = j.currency === "PHP" ? "₱" : `${j.currency} `;
  const fmt = (n: number) => `${sym}${n.toLocaleString("en-PH")}`;
  const per = j.salaryPeriod === "project" ? " / project" : ` / ${j.salaryPeriod}`;
  return a !== null && b !== null ? `${fmt(a)} – ${fmt(b)}${per}` : `${fmt((a ?? b) as number)}${per}`;
}

export const timeAgo = (iso: string | null) => {
  if (!iso) return "";
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 604800) return `${Math.floor(s / 86400)}d ago`;
  return new Date(iso).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });
};
export const fmtDate = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" }) : "");

export const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
export const kmLabel = (km: number) => (km < 1 ? `${Math.round(km * 1000)} m away` : `${km.toFixed(1)} km away`);
export const isAndroid = Platform.OS === "android";
export const initials = (name: string) => name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";
export const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
