import { useEffect, useState } from "react";
import { api } from "@/api";
import { Banner, Button, Input, PasswordInput, Screen, T } from "@/components/ui";
import type { Props } from "@/navigation/types";

export function ForgotPassword({ navigation }: Props<"ForgotPassword">) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return setError("Enter a valid email address.");
    setBusy(true); setError(null);
    try { await api.forgotPassword(email.trim()); setSent(true); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <Screen keyboard>
      <T v="body">Enter the email you signed up with and we'll send you a link to choose a new password.</T>
      <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
      {error ? <Banner tone="error">{error}</Banner> : null}
      {sent ? <Banner tone="success">If an account exists for that email, a reset link is on its way. Open the email on this phone and tap the link — or paste it on the next screen.</Banner> : null}
      <Button title={sent ? "Send again" : "Send reset link"} onPress={submit} loading={busy} />
      {sent ? <Button title="I have my reset link" variant="outline" onPress={() => navigation.navigate("ResetPassword")} /> : null}
    </Screen>
  );
}

/** Accepts the token from the deep link, or a pasted link/token. */
export function ResetPassword({ navigation, route }: Props<"ResetPassword">) {
  const [token, setToken] = useState(route.params?.token ?? "");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [valid, setValid] = useState<boolean | null>(route.params?.token ? null : false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const extract = (raw: string) => { const m = raw.match(/[?&]token=([^&\s]+)/); return decodeURIComponent(m ? m[1] : raw.trim()); };

  useEffect(() => {
    if (route.params?.token) { setToken(route.params.token); validate(route.params.token); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [route.params?.token]);

  const validate = async (t: string) => {
    try { await api.validateResetToken(t); setValid(true); setError(null); } catch (e) { setValid(false); setError((e as Error).message); }
  };

  const submit = async () => {
    if (pw.length < 8) return setError("Password must be at least 8 characters.");
    if (pw !== confirm) return setError("Passwords do not match.");
    setBusy(true); setError(null);
    try { await api.resetPassword(token, pw); setDone(true); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  };

  if (done) return (
    <Screen><Banner tone="success">Your password has been updated. You can now sign in.</Banner><Button title="Go to sign in" onPress={() => navigation.navigate("Login")} /></Screen>
  );

  return (
    <Screen keyboard>
      {valid !== true ? (
        <>
          <T v="body">Paste the reset link from your email (or the code at the end of it).</T>
          <Input label="Reset link or code" value={token} onChangeText={(t) => setToken(extract(t))} autoCapitalize="none" autoCorrect={false} />
          <Button title="Continue" variant="outline" disabled={!token} onPress={() => validate(token)} />
        </>
      ) : (
        <>
          <PasswordInput label="New password" value={pw} onChangeText={setPw} hint="At least 8 characters" textContentType="newPassword" />
          <PasswordInput label="Confirm new password" value={confirm} onChangeText={setConfirm} textContentType="newPassword" />
          <Button title="Update password" onPress={submit} loading={busy} />
        </>
      )}
      {error ? <Banner tone="error">{error}</Banner> : null}
    </Screen>
  );
}
