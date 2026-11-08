import { useState } from "react";
import { Alert } from "react-native";
import { api } from "@/api";
import { Banner, Button, Card, ChipRow, Input, MenuGroup, MenuItem, PasswordInput, Screen, T } from "@/components/ui";
import { PRIVACY_URL, SUPPORT_EMAIL, TERMS_URL } from "@/config";
import { useAuth } from "@/context/AuthContext";
import { useTheme, type ThemeMode } from "@/theme";
import { confirm, notify, openExternal, openUrl } from "@/utils";

const MODES: Record<string, ThemeMode> = { "Match system": "system", Light: "light", Dark: "dark" };

export default function Settings() {
  const { signOut, replaceToken } = useAuth();
  const { mode, setMode } = useTheme();
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [delPw, setDelPw] = useState("");
  const [showDelete, setShowDelete] = useState(false);

  const changePw = async () => {
    if (next.length < 8) return setMsg({ tone: "error", text: "New password must be at least 8 characters." });
    if (next === cur) return setMsg({ tone: "error", text: "Choose a password different from your current one." });
    setBusy(true); setMsg(null);
    try { const r = await api.changePassword(cur, next); await replaceToken(r.token); setCur(""); setNext(""); setMsg({ tone: "success", text: "Password updated." }); } catch (e) { setMsg({ tone: "error", text: (e as Error).message }); } finally { setBusy(false); }
  };
  const deleteAccount = () => Alert.alert("Delete your account?", "This permanently removes your profile, applications, documents and messages. This can't be undone.", [
    { text: "Cancel", style: "cancel" },
    { text: "Delete forever", style: "destructive", onPress: async () => { try { await api.deleteAccount(delPw); await signOut(); } catch (e) { notify("Couldn't delete account", (e as Error).message); } } },
  ]);

  return (
    <Screen keyboard>
      <T v="label">Appearance</T>
      <ChipRow options={Object.keys(MODES)} value={Object.keys(MODES).find((k) => MODES[k] === mode) ?? "Match system"} onChange={(k) => setMode(MODES[k])} />

      <T v="label" style={{ marginTop: 8 }}>Change password</T>
      <Card>
        <PasswordInput label="Current password" value={cur} onChangeText={setCur} />
        <PasswordInput label="New password" value={next} onChangeText={setNext} hint="At least 8 characters" />
        {msg ? <Banner tone={msg.tone}>{msg.text}</Banner> : null}
        <Button title="Update password" variant="outline" onPress={changePw} loading={busy} disabled={!cur || !next} />
      </Card>

      <T v="label" style={{ marginTop: 8 }}>About</T>
      <MenuGroup>
        {PRIVACY_URL ? <MenuItem icon="shield-checkmark-outline" label="Privacy policy" onPress={() => openUrl(PRIVACY_URL)} /> : null}
        {TERMS_URL ? <MenuItem icon="document-text-outline" label="Terms of service" onPress={() => openUrl(TERMS_URL)} /> : null}
        {SUPPORT_EMAIL ? <MenuItem icon="mail-outline" label="Contact support" onPress={() => openExternal(`mailto:${SUPPORT_EMAIL}`)} /> : null}
        <MenuItem icon="log-out-outline" label="Log out" danger onPress={() => confirm("Log out?", "You'll need to sign in again.", signOut, "Log out", true)} />
      </MenuGroup>

      <T v="label" style={{ marginTop: 8 }}>Danger zone</T>
      {showDelete ? (
        <Card>
          <T v="muted">Enter your password to confirm.</T>
          <PasswordInput value={delPw} onChangeText={setDelPw} placeholder="Password" />
          <Button title="Permanently delete account" variant="danger" onPress={deleteAccount} disabled={!delPw} />
          <Button title="Cancel" variant="ghost" onPress={() => setShowDelete(false)} />
        </Card>
      ) : <Button title="Delete account" variant="danger" onPress={() => setShowDelete(true)} />}
    </Screen>
  );
}
