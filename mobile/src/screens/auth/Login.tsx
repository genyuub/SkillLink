import { useState } from "react";
import { View } from "react-native";
import { Button, Input, PasswordInput, Screen, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import Logo from "@/components/Logo";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";

export default function Login({ navigation }: Props<"Login">) {
  const { signIn } = useAuth();
  const { c } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.includes("@") || !password) return setError("Enter your email and password.");
    setBusy(true); setError(null);
    try { await signIn(email, password); } catch (e) { setError((e as Error).message); setBusy(false); }
  };

  return (
    <Screen keyboard>
      <View style={{ alignItems: "center", gap: 6, marginVertical: 12 }}><Logo size={64} /><T v="h2">Welcome back</T><T v="muted">Sign in as a student or employer</T></View>
      <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" placeholder="you@example.com" />
      <PasswordInput label="Password" value={password} onChangeText={setPassword} autoComplete="password" textContentType="password" placeholder="Your password" onSubmitEditing={submit} />
      <T v="muted" color={c.green} style={{ fontWeight: "700", textAlign: "right" }} onPress={() => navigation.navigate("ForgotPassword")}>Forgot password?</T>
      {error ? <T v="muted" color={c.danger}>{error}</T> : null}
      <Button title="Sign in" onPress={submit} loading={busy} />
      <T v="muted" style={{ textAlign: "center" }}>New to SkillLink? <T v="muted" color={c.green} style={{ fontWeight: "800" }} onPress={() => navigation.navigate("ChooseAccountType")}>Create an account</T></T>
    </Screen>
  );
}
