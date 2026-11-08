import { useState } from "react";
import { View } from "react-native";
import { api } from "@/api";
import type { Certification } from "@/api/types";
import { Banner, Button, ChipRow, Input, Screen, SwitchRow, T } from "@/components/ui";
import { CERTIFICATION_CATALOG } from "@/data/certifications";
import type { Props } from "@/navigation/types";

const STATUSES = ["Not Started", "In Progress", "Completed", "Expired"] as const;

export default function AddCertification({ route, navigation }: Props<"AddCertification">) {
  const existing = route.params?.certification;
  const cat = CERTIFICATION_CATALOG.find((x) => x.id === route.params?.catalogId);
  const [f, setF] = useState({
    name: existing?.name ?? cat?.title ?? "", issuer: existing?.issuer ?? cat?.provider ?? "", category: existing?.category ?? cat?.category ?? "",
    status: (existing?.status ?? "In Progress") as Certification["status"], completionDate: existing?.completionDate ?? "", credentialId: existing?.credentialId ?? "",
    credentialUrl: existing?.credentialUrl ?? "", skills: (existing?.associatedSkills ?? cat?.skills ?? []).join(", "), external: existing?.recordType === "External Credential",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  const save = async () => {
    if (!f.name.trim() || !f.issuer.trim()) return setError("Name and issuer are required.");
    if (f.completionDate && !/^\d{4}-\d{2}-\d{2}$/.test(f.completionDate)) return setError("Use the date format YYYY-MM-DD.");
    if (f.status === "Completed" && !f.completionDate) return setError("Add the completion date (YYYY-MM-DD).");
    setBusy(true); setError(null);
    const body = {
      name: f.name.trim(), issuer: f.issuer.trim(), category: f.category, status: f.status, recordType: (f.external ? "External Credential" : "Self-Added") as Certification["recordType"],
      completionDate: f.completionDate, startDate: existing?.startDate ?? "", expirationDate: existing?.expirationDate ?? "", credentialId: f.credentialId.trim(),
      credentialUrl: f.credentialUrl.trim(), associatedSkills: f.skills.split(",").map((s) => s.trim()).filter(Boolean), description: existing?.description ?? "", catalogId: existing?.catalogId ?? cat?.id ?? null,
    };
    try { existing ? await api.updateCertification(existing.id, body) : await api.addCertification(body); navigation.goBack(); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  };

  return (
    <Screen keyboard footer={<Button title="Save" onPress={save} loading={busy} />}>
      <Input label="Certification name" value={f.name} onChangeText={set("name")} />
      <Input label="Issuer / provider" value={f.issuer} onChangeText={set("issuer")} />
      <View style={{ gap: 6 }}><T v="label">Status</T><ChipRow options={STATUSES} value={f.status} onChange={(v) => set("status")(v as Certification["status"])} /></View>
      <Input label="Completion date" value={f.completionDate} onChangeText={set("completionDate")} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
      <Input label="Skills (comma separated)" value={f.skills} onChangeText={set("skills")} />
      <SwitchRow label="Issued by an external provider" description="Turn on if you have a credential ID or link from the provider." value={f.external} onChange={set("external")} />
      {f.external ? <><Input label="Credential ID" value={f.credentialId} onChangeText={set("credentialId")} autoCapitalize="none" /><Input label="Credential link" value={f.credentialUrl} onChangeText={set("credentialUrl")} autoCapitalize="none" keyboardType="url" placeholder="https://" /></> : null}
      <Banner>SkillLink doesn't verify third-party credentials. Employers see them as self-reported.</Banner>
      {error ? <Banner tone="error">{error}</Banner> : null}
    </Screen>
  );
}
