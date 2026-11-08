import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { useState } from "react";
import { Share, View } from "react-native";
import { api } from "@/api";
import { Button, Card, ErrorState, Loading, Screen, T } from "@/components/ui";
import { API_URL } from "@/config";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { certificateDate, certificateHtml } from "@/utils/certificateHtml";
import { notify, openUrl } from "@/utils";

export default function RoadmapCertificate({ route }: Props<"RoadmapCertificate">) {
  const { c } = useTheme();
  const { code } = route.params;
  const { data, loading, error, reload } = useFetch(() => api.roadmapCertificate(code), [code]);
  const [busy, setBusy] = useState(false);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Certificate not found"} onRetry={reload} />;
  const cert = data.certificate;
  const verifyUrl = `${API_URL}/verify/${cert.code}`;

  const savePdf = async () => {
    setBusy(true);
    try {
      const { uri } = await Print.printToFileAsync({ html: certificateHtml({ ...cert, verifyUrl }), width: 842, height: 595 });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Share your SkillLink certificate", UTI: "com.adobe.pdf" });
      else notify("Certificate saved", uri);
    } catch (e) { notify("Couldn't create the PDF", (e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Screen footer={<Button title="Save or share as PDF" icon="download-outline" loading={busy} onPress={savePdf} />}>
      <View style={{ borderWidth: 3, borderColor: c.green, borderRadius: 18, padding: 6, backgroundColor: c.surface }}>
        <View style={{ borderWidth: 1, borderColor: c.greenMid, borderRadius: 12, padding: 20, alignItems: "center", gap: 8 }}>
          <Ionicons name="ribbon" size={36} color={c.green} />
          <T v="small" color={c.green} style={{ letterSpacing: 2, fontWeight: "800" }}>SKILLLINK</T>
          <T v="h2" style={{ textAlign: "center" }}>Certificate of Completion</T>
          <T v="muted">This certifies that</T>
          <T v="h2" color={c.green} style={{ textAlign: "center" }}>{cert.holderName}</T>
          <T v="body" style={{ textAlign: "center" }}>has completed the {cert.fieldTitle} roadmap, finishing all {cert.tilesCount} skills and passing a quick knowledge check for each.</T>
          <T v="small" style={{ marginTop: 6 }}>Issued {certificateDate(cert.issuedAt)}</T>
          <T v="small" style={{ fontWeight: "700" }}>{cert.code}</T>
        </View>
      </View>
      <Card>
        <T v="h3">Share and verify</T>
        <T v="small">Anyone can check this certificate is genuine using its code. Employers who view your profile can see it too when you share your certifications.</T>
        <Button small variant="soft" title="Share verification link" icon="share-social-outline" onPress={() => Share.share({ message: `My SkillLink certificate (${cert.fieldTitle}): ${verifyUrl}` })} />
        <Button small variant="ghost" title="Open verification page" icon="open-outline" onPress={() => openUrl(verifyUrl)} />
        <T v="small">This is a SkillLink certificate of completion, not an accredited qualification.</T>
      </Card>
    </Screen>
  );
}
