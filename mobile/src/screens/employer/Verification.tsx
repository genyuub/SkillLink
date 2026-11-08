import { useState } from "react";
import { View } from "react-native";
import { api } from "@/api";
import { Banner, Button, Card, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { notify } from "@/utils";
import { DocumentManager } from "@/screens/shared/MyDocuments";
import { useTheme } from "@/theme";

export default function Verification() {
  const { user, setUser } = useAuth();
  const { c } = useTheme();
  const [busy, setBusy] = useState(false);
  const status = user!.verificationStatus;
  const submit = async () => {
    setBusy(true);
    try { setUser((await api.submitVerification()).user); notify("Submitted", "We'll review your documents and notify you in the app."); } catch (e) { notify("Couldn't submit", (e as Error).message); } finally { setBusy(false); }
  };
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Card style={{ margin: 16, marginBottom: 0 }}>
        <T v="h3">Status: {status === "unsubmitted" ? "Not submitted" : status[0].toUpperCase() + status.slice(1)}</T>
        {status === "verified" ? <Banner tone="success">Your company is verified. You can publish jobs.</Banner>
          : status === "pending" ? <Banner>Your documents are under review.</Banner>
          : <>
            {status === "rejected" ? <Banner tone="error">{user!.verificationNote || "Your last submission wasn't approved. Update your documents and resubmit."}</Banner> : <T v="muted">Upload at least one document proving your company exists (e.g. business registration or a valid employer ID), then submit for review.</T>}
            <Button title="Submit for verification" onPress={submit} loading={busy} />
          </>}
      </Card>
      <View style={{ flex: 1 }}><DocumentManager verification /></View>
    </View>
  );
}
