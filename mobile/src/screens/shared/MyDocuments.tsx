import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@/api";
import type { DocType } from "@/api/types";
import { Badge, Banner, Button, Card, ChipRow, EmptyState, ErrorState, Input, Loading, Row, Screen, SwitchRow, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useFetch } from "@/hooks/useFetch";
import { confirm, fmtDate, notify, openUrl } from "@/utils";

const STUDENT_TYPES: Record<string, DocType> = { Resume: "resume", "Cover letter": "cover_letter", Portfolio: "portfolio", Certificate: "certificate", Other: "other" };
export const EMPLOYER_TYPES: Record<string, DocType> = { "Business registration": "business_registration", "Company verification": "company_verification", "Employer ID": "employer_id", "Company certificate": "company_certificate" };
const label = (t: DocType) => ([...Object.entries(STUDENT_TYPES), ...Object.entries(EMPLOYER_TYPES)].find(([, v]) => v === t)?.[0] ?? t);

/** Document manager. Students choose what employers may see; employers use it for verification files. */
export function DocumentManager({ verification = false }: { verification?: boolean }) {
  const { user } = useAuth();
  const isStudent = user?.role === "student";
  const types = isStudent ? STUDENT_TYPES : EMPLOYER_TYPES;
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.documents());
  const [picked, setPicked] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [type, setType] = useState(Object.keys(types)[0]);
  const [name, setName] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  const pick = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "image/*"], copyToCacheDirectory: true });
    if (r.canceled) return;
    if ((r.assets[0].size ?? 0) > 10 * 1024 * 1024) return notify("File too large", "Choose a file under 10 MB.");
    setPicked(r.assets[0]); setName(r.assets[0].name);
  };
  const upload = async () => {
    if (!picked) return;
    setBusy(true);
    try {
      await api.uploadDocument({ uri: picked.uri, name: picked.name, mimeType: picked.mimeType ?? "application/pdf" }, { name, type: types[type], visibleToEmployers: isStudent && visible });
      setPicked(null); setName(""); setVisible(false); await reload();
    } catch (e) { notify("Upload failed", (e as Error).message); } finally { setBusy(false); }
  };
  const open = async (id: string) => { try { await openUrl((await api.documentLink(id)).url); } catch (e) { notify("Couldn't open file", (e as Error).message); } };
  const remove = (id: string) => confirm("Delete document?", "This permanently removes the file.", async () => { try { await api.deleteDocument(id); void reload(); } catch (e) { notify("Couldn't delete", (e as Error).message); } }, "Delete", true);
  const toggleVisible = async (id: string, v: boolean) => { try { await api.updateDocument(id, { visibleToEmployers: v }); void reload(); } catch (e) { notify("Couldn't update", (e as Error).message); } };

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const docs = (data?.documents ?? []).filter((d) => (verification ? d.type in { business_registration: 1, company_verification: 1, employer_id: 1, company_certificate: 1 } : true));

  return (
    <Screen keyboard onRefresh={refresh} refreshing={refreshing}>
      <Card>
        <T v="h3">Add a document</T>
        <T v="small">PDF, Word, PNG, JPG or WebP • up to 10 MB</T>
        <ChipRow options={Object.keys(types)} value={type} onChange={setType} />
        <Button variant="outline" icon="attach" title={picked ? picked.name : "Choose file"} onPress={pick} />
        {picked ? (<>
          <Input label="Display name" value={name} onChangeText={setName} />
          {isStudent ? <SwitchRow label="Visible to employers" description="Employers you apply to or match with can open it." value={visible} onChange={setVisible} /> : null}
          <Button title="Upload" onPress={upload} loading={busy} />
        </>) : null}
      </Card>
      {docs.length === 0 ? <EmptyState icon="document-outline" title="No documents yet" message={isStudent ? "Upload your resume or portfolio." : "Upload your business registration or ID."} /> : null}
      {docs.map((d) => (
        <Card key={d.id}>
          <Row style={{ justifyContent: "space-between" }}><T v="h3" style={{ flex: 1 }}>{d.name}</T><Badge label={label(d.type)} tone="blue" /></Row>
          <T v="small">{d.fileName} • {(d.sizeBytes / 1024).toFixed(0)} KB • {fmtDate(d.addedAt)}</T>
          {isStudent ? <SwitchRow label="Visible to employers" value={d.visibleToEmployers} onChange={(v) => toggleVisible(d.id, v)} /> : null}
          <View style={{ flexDirection: "row", gap: 8 }}><Button small variant="soft" title="Open" icon="open-outline" onPress={() => open(d.id)} /><Button small variant="ghost" title="Delete" onPress={() => remove(d.id)} /></View>
        </Card>
      ))}
      {isStudent ? <Banner>Only documents you mark visible can be opened by employers.</Banner> : null}
    </Screen>
  );
}

export default function MyDocuments() {
  return <DocumentManager />;
}
