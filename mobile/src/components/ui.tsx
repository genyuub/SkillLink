import { Ionicons } from "@expo/vector-icons";
import { useState, type ComponentProps, type ReactNode } from "react";
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Switch, Text, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { absoluteUrl } from "@/api/client";
import { BRAND_MID, useTheme } from "@/theme";
import { initials } from "@/utils";

type IconName = ComponentProps<typeof Ionicons>["name"];
export type { IconName };

// ── Text ─────────────────────────────────────────────────────────────────
type Variant = "title" | "h2" | "h3" | "body" | "muted" | "small" | "label";
export function T({ v = "body", style, children, color, ...rest }: { v?: Variant; color?: string; style?: StyleProp<TextStyle>; children?: ReactNode; numberOfLines?: number; onPress?: () => void }) {
  const { c } = useTheme();
  const map: Record<Variant, TextStyle> = {
    title: { fontSize: 24, fontWeight: "800", color: c.text },
    h2: { fontSize: 18, fontWeight: "800", color: c.text },
    h3: { fontSize: 15, fontWeight: "700", color: c.text },
    body: { fontSize: 14, lineHeight: 21, color: c.textSub },
    muted: { fontSize: 13, color: c.textMuted },
    small: { fontSize: 11, color: c.textFaint },
    label: { fontSize: 12, fontWeight: "700", color: c.textMuted, textTransform: "uppercase", letterSpacing: 0.4 },
  };
  return <Text {...rest} style={[map[v], color ? { color } : null, style]}>{children}</Text>;
}

// ── Layout ───────────────────────────────────────────────────────────────
interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  footer?: ReactNode;
  edges?: ("top" | "bottom")[];
  keyboard?: boolean;
}
export function Screen({ children, scroll = true, padded = true, onRefresh, refreshing = false, footer, edges = ["bottom"], keyboard = false }: ScreenProps) {
  const { c } = useTheme();
  const body = scroll ? (
    <ScrollView contentContainerStyle={[padded && { padding: 16, paddingBottom: 28, gap: 14 }]} keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={c.green} /> : undefined}>
      {children}
    </ScrollView>
  ) : <View style={[{ flex: 1 }, padded && { padding: 16, gap: 14 }]}>{children}</View>;
  const content = (<>{body}{footer ? <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface, gap: 8 }}>{footer}</View> : null}</>);
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: c.bg }}>
      {keyboard ? <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>{content}</KeyboardAvoidingView> : content}
    </SafeAreaView>
  );
}

/** Large in-screen title for tab screens (tabs hide the native header). */
export function TabHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const { c } = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border }}>
      <View style={{ flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, gap: 12 }}>
        <View style={{ flex: 1 }}>
          <T v="title" style={{ fontSize: 22 }}>{title}</T>
          {subtitle ? <T v="muted">{subtitle}</T> : null}
        </View>
        {right}
      </View>
    </SafeAreaView>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const { c } = useTheme();
  const base: ViewStyle = { backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, padding: 14, gap: 8 };
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => [base, style, pressed && { opacity: 0.85 }]}>{children}</Pressable> : <View style={[base, style]}>{children}</View>;
}

export const Row = ({ children, style, gap = 10 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => (
  <View style={[{ flexDirection: "row", alignItems: "center", gap }, style]}>{children}</View>
);

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ justifyContent: "space-between", marginTop: 4 }}>
      <T v="h3">{title}</T>
      {action ? <T v="muted" color={c.green} style={{ fontWeight: "700" }} onPress={onAction}>{action}</T> : null}
    </Row>
  );
}

// ── Controls ─────────────────────────────────────────────────────────────
interface ButtonProps { title: string; onPress?: () => void; variant?: "primary" | "outline" | "danger" | "ghost" | "soft"; loading?: boolean; disabled?: boolean; icon?: IconName; style?: StyleProp<ViewStyle>; small?: boolean }
export function Button({ title, onPress, variant = "primary", loading, disabled, icon, style, small }: ButtonProps) {
  const { c } = useTheme();
  const palette = {
    primary: { bg: c.green, fg: c.onGreen, border: c.green },
    outline: { bg: "transparent", fg: c.green, border: c.green },
    danger: { bg: c.dangerBg, fg: c.danger, border: c.danger },
    ghost: { bg: "transparent", fg: c.textMuted, border: "transparent" },
    soft: { bg: c.greenLight, fg: c.greenText, border: c.greenBorder },
  }[variant];
  const off = disabled || loading;
  return (
    <Pressable onPress={off ? undefined : onPress} accessibilityRole="button" accessibilityState={{ disabled: !!off }}
      style={({ pressed }) => [{ backgroundColor: palette.bg, borderColor: palette.border, borderWidth: 1.5, borderRadius: 14, paddingVertical: small ? 9 : 14, paddingHorizontal: small ? 14 : 18, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 8, opacity: off ? 0.5 : pressed ? 0.85 : 1 }, style]}>
      {loading ? <ActivityIndicator color={palette.fg} /> : icon ? <Ionicons name={icon} size={small ? 16 : 18} color={palette.fg} /> : null}
      <Text style={{ color: palette.fg, fontWeight: "800", fontSize: small ? 13 : 15 }}>{title}</Text>
    </Pressable>
  );
}

interface InputProps extends TextInputProps { label?: string; error?: string | null; hint?: string; right?: ReactNode }
export function Input({ label, error, hint, right, style, ...rest }: InputProps) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 6 }}>
      {label ? <T v="label">{label}</T> : null}
      <View style={{ flexDirection: "row", alignItems: "center", backgroundColor: c.input, borderWidth: 1.5, borderColor: error ? c.danger : c.border, borderRadius: 12 }}>
        <TextInput placeholderTextColor={c.textFaint} {...rest}
          style={[{ flex: 1, paddingHorizontal: 14, paddingVertical: Platform.OS === "ios" ? 13 : 10, fontSize: 15, color: c.text }, rest.multiline && { minHeight: 100, textAlignVertical: "top" }, style]} />
        {right}
      </View>
      {error ? <T v="small" color={c.danger}>{error}</T> : hint ? <T v="small">{hint}</T> : null}
    </View>
  );
}

export function PasswordInput(props: InputProps & { show?: never }) {
  const { c } = useTheme();
  const [show, setShow] = useState(false);
  return <Input {...props} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false}
    right={<Pressable onPress={() => setShow(!show)} hitSlop={10} style={{ paddingHorizontal: 12 }}><Ionicons name={show ? "eye-off-outline" : "eye-outline"} size={20} color={c.textFaint} /></Pressable>} />;
}

export function Chip({ label, selected, onPress, onRemove, color, icon }: { label: string; selected?: boolean; onPress?: () => void; onRemove?: () => void; color?: string; icon?: IconName }) {
  const { c } = useTheme();
  const active = selected ?? false;
  const tint = color ?? c.green;
  return (
    <Pressable onPress={onPress} disabled={!onPress}
      style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: active ? tint : c.surface2, borderWidth: 1, borderColor: active ? tint : c.border }}>
      {icon ? <Ionicons name={icon} size={14} color={active ? "#fff" : c.textMuted} /> : null}
      <Text style={{ fontSize: 12.5, fontWeight: "700", color: active ? "#fff" : c.textMuted }}>{label}</Text>
      {onRemove ? <Pressable onPress={onRemove} hitSlop={8}><Ionicons name="close" size={14} color={active ? "#fff" : c.textMuted} /></Pressable> : null}
    </Pressable>
  );
}

export function ChipRow({ options, value, onChange, multi }: { options: readonly string[]; value: string | string[]; onChange: (v: string) => void; multi?: boolean }) {
  const sel = (o: string) => (multi ? (value as string[]).includes(o) : value === o);
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{options.map((o) => <Chip key={o} label={o} selected={sel(o)} onPress={() => onChange(o)} />)}</View>;
}

export function Badge({ label, tone = "green" }: { label: string; tone?: "green" | "gold" | "red" | "blue" | "gray" | "purple" }) {
  const t = { green: ["#DCFCE7", "#166534"], gold: ["#FEF3C7", "#92400E"], red: ["#FEE2E2", "#991B1B"], blue: ["#DBEAFE", "#1E40AF"], gray: ["#E2E8F0", "#475569"], purple: ["#EDE9FE", "#5B21B6"] }[tone];
  return <View style={{ backgroundColor: t[0], paddingHorizontal: 9, paddingVertical: 3, borderRadius: 8, alignSelf: "flex-start" }}><Text style={{ color: t[1], fontSize: 11, fontWeight: "800" }}>{label}</Text></View>;
}

export const statusTone = (s: string): "green" | "gold" | "red" | "blue" | "gray" =>
  ["Accepted", "Paid", "active", "Interested", "verified", "Refunded"].includes(s) ? "green"
    : ["Rejected", "Failed", "Declined", "Cancelled", "closed", "rejected"].includes(s) ? "red"
    : ["Shortlisted", "Under Review", "Pending", "Processing", "pending", "paused", "Refund Requested", "Pending Review"].includes(s) ? "gold"
    : ["Submitted", "New"].includes(s) ? "blue" : "gray";

export function Avatar({ uri, name, size = 44 }: { uri?: string; name: string; size?: number }) {
  const { c } = useTheme();
  if (uri) return <Image source={{ uri: absoluteUrl(uri) }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.surface2 }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: BRAND_MID, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color: "#fff", fontWeight: "800", fontSize: size * 0.38 }}>{initials(name)}</Text>
    </View>
  );
}

export function ProgressBar({ pct, color }: { pct: number; color?: string }) {
  const { c } = useTheme();
  return <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surface2, overflow: "hidden" }}><View style={{ height: 8, width: `${Math.min(100, Math.max(0, pct))}%`, backgroundColor: color ?? c.green, borderRadius: 4 }} /></View>;
}

export function IconBox({ icon, color, size = 44 }: { icon: IconName; color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: 14, backgroundColor: `${color}22`, alignItems: "center", justifyContent: "center" }}><Ionicons name={icon} size={size * 0.5} color={color} /></View>;
}

export function Divider() {
  const { c } = useTheme();
  return <View style={{ height: 1, backgroundColor: c.border }} />;
}

export function MenuItem({ icon, label, onPress, badge, danger, value }: { icon: IconName; label: string; onPress: () => void; badge?: number; danger?: boolean; value?: string }) {
  const { c } = useTheme();
  const color = danger ? c.danger : c.text;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 14, paddingHorizontal: 14, opacity: pressed ? 0.6 : 1 })}>
      <Ionicons name={icon} size={20} color={danger ? c.danger : c.green} />
      <Text style={{ flex: 1, fontSize: 15, fontWeight: "600", color }}>{label}</Text>
      {value ? <T v="muted">{value}</T> : null}
      {badge ? <View style={{ backgroundColor: "#EF4444", borderRadius: 10, minWidth: 20, paddingHorizontal: 6, height: 20, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontSize: 11, fontWeight: "800" }}>{badge}</Text></View> : null}
      {!danger ? <Ionicons name="chevron-forward" size={18} color={c.textFaint} /> : null}
    </Pressable>
  );
}

export function MenuGroup({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <View style={{ backgroundColor: c.surface, borderRadius: 16, borderWidth: 1, borderColor: c.border, overflow: "hidden" }}>{children}</View>;
}

// ── States ───────────────────────────────────────────────────────────────
export function Loading() {
  const { c } = useTheme();
  return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 40 }}><ActivityIndicator size="large" color={c.green} /></View>;
}

export function EmptyState({ icon = "file-tray-outline", title, message, action, onAction }: { icon?: IconName; title: string; message?: string; action?: string; onAction?: () => void }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: "center", padding: 32, gap: 10 }}>
      <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: c.greenLight, alignItems: "center", justifyContent: "center" }}><Ionicons name={icon} size={32} color={c.green} /></View>
      <T v="h3" style={{ textAlign: "center" }}>{title}</T>
      {message ? <T v="muted" style={{ textAlign: "center" }}>{message}</T> : null}
      {action ? <Button title={action} onPress={onAction} small style={{ marginTop: 6 }} /> : null}
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return <EmptyState icon="cloud-offline-outline" title="Something went wrong" message={message} action="Try again" onAction={onRetry} />;
}

export function Banner({ tone = "info", children }: { tone?: "info" | "warn" | "success" | "error"; children: ReactNode }) {
  const { c } = useTheme();
  const t = { info: [c.greenLight, c.greenText, "information-circle"], warn: [c.warnBg, c.warnText, "warning"], success: [c.greenLight, c.greenText, "checkmark-circle"], error: [c.dangerBg, c.danger, "alert-circle"] }[tone] as [string, string, IconName];
  return <View style={{ flexDirection: "row", gap: 10, backgroundColor: t[0], padding: 12, borderRadius: 12 }}><Ionicons name={t[2]} size={18} color={t[1]} /><Text style={{ flex: 1, color: t[1], fontSize: 13, lineHeight: 19 }}>{children}</Text></View>;
}

export const styles = StyleSheet.create({ flex1: { flex: 1 } });

export function SwitchRow({ label, description, value, onChange }: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useTheme();
  return (
    <Row style={{ paddingVertical: 6 }}>
      <View style={{ flex: 1 }}><T v="h3">{label}</T>{description ? <T v="muted">{description}</T> : null}</View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.greenMid, false: c.border }} />
    </Row>
  );
}
