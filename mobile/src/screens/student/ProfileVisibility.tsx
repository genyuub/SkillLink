import { useState } from "react";
import { api } from "@/api";
import type { Visibility } from "@/api/types";
import { Banner, Button, Card, Row, Screen, SwitchRow, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { notify } from "@/utils";
import type { Props } from "@/navigation/types";
import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme";

const LEVELS: { id: Visibility["level"]; title: string; desc: string }[] = [
  { id: "public", title: "Public", desc: "Employers can find you for recruitment opportunities and see your full profile." },
  { id: "limited", title: "Limited", desc: "Employers see your name, course and skills only — no bio, links or documents." },
  { id: "private", title: "Private", desc: "You won't be matched to recruitment opportunities. Employers you apply to can still see your application." },
];

export default function ProfileVisibility({ navigation }: Props<"ProfileVisibility">) {
  const { user, setUser } = useAuth();
  const { c } = useTheme();
  const [v, setV] = useState<Visibility>(user!.visibility);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Visibility>(k: K, val: Visibility[K]) => setV((p) => ({ ...p, [k]: val }));
  const save = async () => {
    setBusy(true);
    try { setUser((await api.updateProfile({ visibility: v })).user); navigation.goBack(); } catch (e) { notify("Couldn't save", (e as Error).message); setBusy(false); }
  };
  return (
    <Screen footer={<Button title="Save" onPress={save} loading={busy} />}>
      <T v="h3">Who can see your profile</T>
      {LEVELS.map((l) => (
        <Pressable key={l.id} onPress={() => set("level", l.id)}>
          <Card style={v.level === l.id ? { borderColor: c.green, borderWidth: 2 } : undefined}>
            <Row><Ionicons name={v.level === l.id ? "radio-button-on" : "radio-button-off"} size={20} color={c.green} /><T v="h3">{l.title}</T></Row>
            <T v="muted">{l.desc}</T>
          </Card>
        </Pressable>
      ))}
      <T v="h3">What employers can see</T>
      <Card>
        <SwitchRow label="Completed certifications" value={v.showCertifications} onChange={(x) => set("showCertifications", x)} />
        <SwitchRow label="Documents you've marked visible" value={v.showResume} onChange={(x) => set("showResume", x)} />
        <SwitchRow label="GitHub, LinkedIn & portfolio links" value={v.showProfessionalLinks} onChange={(x) => set("showProfessionalLinks", x)} />
        <SwitchRow label="Career goal" value={v.showCareerGoal} onChange={(x) => set("showCareerGoal", x)} />
      </Card>
      <Banner>When you apply to a job, that employer can see your profile, skills and any documents you've shared — regardless of these settings.</Banner>
    </Screen>
  );
}
