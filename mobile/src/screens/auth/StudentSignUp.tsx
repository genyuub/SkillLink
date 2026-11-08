import { useState } from "react";
import { View } from "react-native";
import { Banner, Button, ChipRow, Input, PasswordInput, Screen, SwitchRow, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { COURSES, YEAR_LEVELS } from "@/data/constants";
import { openUrl } from "@/utils";
import { PRIVACY_URL, TERMS_URL } from "@/config";
import { useTheme } from "@/theme";

export default function StudentSignUp() {
  const { signUp } = useAuth();
  const { c } = useTheme();
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", password: "", confirm: "", course: "", yearLevel: "" });
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!f.firstName.trim() || !f.lastName.trim()) return setError("Enter your first and last name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return setError("Enter a valid email address.");
    if (f.password.length < 8) return setError("Password must be at least 8 characters.");
    if (f.password !== f.confirm) return setError("Passwords do not match.");
    if (!f.course) return setError("Select your course.");
    if (!f.yearLevel) return setError("Select your year level.");
    if (!agreed) return setError("Please accept the terms to continue.");
    setBusy(true); setError(null);
    try { await signUp({ role: "student", firstName: f.firstName, lastName: f.lastName, email: f.email, password: f.password, course: f.course, yearLevel: f.yearLevel }); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  };

  return (
    <Screen keyboard>
      <Input label="First name" value={f.firstName} onChangeText={set("firstName")} autoComplete="given-name" />
      <Input label="Last name" value={f.lastName} onChangeText={set("lastName")} autoComplete="family-name" />
      <Input label="Email" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      <PasswordInput label="Password" value={f.password} onChangeText={set("password")} hint="At least 8 characters" textContentType="newPassword" />
      <PasswordInput label="Confirm password" value={f.confirm} onChangeText={set("confirm")} textContentType="newPassword" />
      <View style={{ gap: 6 }}>
        <T v="label">Course</T>
        <ChipRow options={COURSES.filter((x) => x.eligible).map((x) => x.value)} value={f.course} onChange={set("course")} />
        <T v="small">SkillLink currently supports IT-related programs.</T>
      </View>
      <View style={{ gap: 6 }}><T v="label">Year level</T><ChipRow options={YEAR_LEVELS} value={f.yearLevel} onChange={set("yearLevel")} /></View>
      <SwitchRow label="I agree to the Terms and Privacy Policy" value={agreed} onChange={setAgreed} />
      {TERMS_URL || PRIVACY_URL ? (
        <T v="muted" color={c.green} style={{ fontWeight: "700" }} onPress={() => openUrl(TERMS_URL || PRIVACY_URL)}>Read the terms</T>
      ) : null}
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Button title="Create account" onPress={submit} loading={busy} />
    </Screen>
  );
}
