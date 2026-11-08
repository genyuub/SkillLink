import { useState } from "react";
import { View } from "react-native";
import { Banner, Button, ChipRow, Input, PasswordInput, Screen, SwitchRow, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { INDUSTRIES } from "@/data/constants";

export default function EmployerSignUp() {
  const { signUp } = useAuth();
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", password: "", confirm: "", company: "", position: "", industry: "", companyAddress: "", contactNumber: "", companyWebsite: "" });
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (!f.firstName.trim() || !f.lastName.trim()) return setError("Enter your first and last name.");
    if (!f.company.trim()) return setError("Enter your company name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) return setError("Enter a valid work email.");
    if (f.password.length < 8) return setError("Password must be at least 8 characters.");
    if (f.password !== f.confirm) return setError("Passwords do not match.");
    if (!agreed) return setError("Please accept the terms to continue.");
    setBusy(true); setError(null);
    try { const { confirm: _c, ...rest } = f; await signUp({ role: "employer", ...rest }); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  };

  return (
    <Screen keyboard>
      <Banner>After signing up you'll submit company documents for verification. Verified employers can publish jobs.</Banner>
      <Input label="First name" value={f.firstName} onChangeText={set("firstName")} />
      <Input label="Last name" value={f.lastName} onChangeText={set("lastName")} />
      <Input label="Work email" value={f.email} onChangeText={set("email")} keyboardType="email-address" autoCapitalize="none" />
      <PasswordInput label="Password" value={f.password} onChangeText={set("password")} hint="At least 8 characters" textContentType="newPassword" />
      <PasswordInput label="Confirm password" value={f.confirm} onChangeText={set("confirm")} textContentType="newPassword" />
      <Input label="Company name" value={f.company} onChangeText={set("company")} />
      <Input label="Your position" value={f.position} onChangeText={set("position")} placeholder="e.g. Recruiter" />
      <View style={{ gap: 6 }}><T v="label">Industry</T><ChipRow options={INDUSTRIES} value={f.industry} onChange={set("industry")} /></View>
      <Input label="Company address" value={f.companyAddress} onChangeText={set("companyAddress")} placeholder="City, Province" />
      <Input label="Contact number" value={f.contactNumber} onChangeText={set("contactNumber")} keyboardType="phone-pad" />
      <Input label="Company website" value={f.companyWebsite} onChangeText={set("companyWebsite")} autoCapitalize="none" keyboardType="url" />
      <SwitchRow label="I agree to the Terms and Privacy Policy" value={agreed} onChange={setAgreed} />
      {error ? <Banner tone="error">{error}</Banner> : null}
      <Button title="Create employer account" onPress={submit} loading={busy} />
    </Screen>
  );
}
