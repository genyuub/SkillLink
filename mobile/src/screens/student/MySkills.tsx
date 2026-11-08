import { useState } from "react";
import { View } from "react-native";
import { api } from "@/api";
import { Banner, Button, Chip, Input, Row, Screen, SectionTitle, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { TAG_GROUPS } from "@/data/constants";
import { notify } from "@/utils";

export default function MySkills() {
  const { user, setUser } = useAuth();
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState(false);
  const skills = user?.skills ?? [];

  const save = async (next: string[]) => {
    setBusy(true);
    try { setUser((await api.setSkills(next)).user); } catch (e) { notify("Couldn't save skills", (e as Error).message); } finally { setBusy(false); }
  };
  const toggle = (s: string) => save(skills.some((k) => k.toLowerCase() === s.toLowerCase()) ? skills.filter((k) => k.toLowerCase() !== s.toLowerCase()) : [...skills, s]);
  const addCustom = () => { const s = custom.trim(); if (!s) return; setCustom(""); void toggle(s).then(() => undefined); };

  return (
    <Screen keyboard>
      <T v="body">Your skills power job matching and recruitment opportunities. Tap to add or remove.</T>
      <SectionTitle title={`Your skills (${skills.length})`} />
      {skills.length === 0 ? <Banner>You haven't added any skills yet.</Banner> : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{skills.map((s) => <Chip key={s} label={s} selected onRemove={() => toggle(s)} />)}</View>}
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Input label="Add a custom skill" value={custom} onChangeText={setCustom} onSubmitEditing={addCustom} placeholder="e.g. Kotlin" maxLength={60} /></View>
        <Button title="Add" small onPress={addCustom} loading={busy} style={{ marginBottom: 4 }} />
      </Row>
      {TAG_GROUPS.map((g) => (
        <View key={g.cat} style={{ gap: 8 }}>
          <T v="label">{g.cat}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{g.tags.map((t) => <Chip key={t} label={t} selected={skills.some((k) => k.toLowerCase() === t.toLowerCase())} onPress={() => toggle(t)} />)}</View>
        </View>
      ))}
    </Screen>
  );
}
