import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { Pressable, View } from "react-native";
import { api } from "@/api";
import { Avatar, Banner, Button, ChipRow, Input, Screen, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { COURSES, YEAR_LEVELS } from "@/data/constants";
import { ROADMAPS } from "@/data/roadmaps";
import type { Props } from "@/navigation/types";
import { notify } from "@/utils";

export default function EditProfile({ navigation }: Props<"EditProfile">) {
  const { user, setUser } = useAuth();
  const u = user!;
  const [f, setF] = useState({ firstName: u.firstName, lastName: u.lastName, bio: u.bio, course: u.course, yearLevel: u.yearLevel, careerGoal: u.careerGoal, github: u.github, linkedin: u.linkedin, portfolioUrl: u.portfolioUrl, otherWebsite: u.otherWebsite });
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const pickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return notify("Permission needed", "Allow photo access in Settings to choose a profile picture.");
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (r.canceled) return;
    const a = r.assets[0];
    setPhotoBusy(true);
    try { setUser((await api.uploadPhoto(a.uri, a.mimeType ?? "image/jpeg")).user); } catch (e) { notify("Couldn't upload photo", (e as Error).message); } finally { setPhotoBusy(false); }
  };

  const save = async () => {
    if (!f.firstName.trim() || !f.lastName.trim()) return setError("Name cannot be empty.");
    setBusy(true); setError(null);
    try { setUser((await api.updateProfile(f)).user); navigation.goBack(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };

  return (
    <Screen keyboard footer={<Button title="Save changes" onPress={save} loading={busy} />}>
      <View style={{ alignItems: "center", gap: 8 }}>
        <Pressable onPress={pickPhoto}><Avatar uri={u.photoUrl} name={u.fullName} size={96} /></Pressable>
        <Button small variant="soft" title="Change photo" icon="camera-outline" onPress={pickPhoto} loading={photoBusy} />
      </View>
      <Input label="First name" value={f.firstName} onChangeText={set("firstName")} />
      <Input label="Last name" value={f.lastName} onChangeText={set("lastName")} />
      <Input label="Bio" value={f.bio} onChangeText={set("bio")} multiline maxLength={1000} placeholder="Tell employers about yourself" />
      <View style={{ gap: 6 }}><T v="label">Course</T><ChipRow options={COURSES.filter((c) => c.eligible).map((c) => c.value)} value={f.course} onChange={set("course")} /></View>
      <View style={{ gap: 6 }}><T v="label">Year level</T><ChipRow options={YEAR_LEVELS} value={f.yearLevel} onChange={set("yearLevel")} /></View>
      <View style={{ gap: 6 }}><T v="label">Career goal</T><ChipRow options={ROADMAPS.map((r) => r.title)} value={f.careerGoal} onChange={(v) => set("careerGoal")(f.careerGoal === v ? "" : v)} /></View>
      <Input label="GitHub" value={f.github} onChangeText={set("github")} autoCapitalize="none" placeholder="github.com/username" />
      <Input label="LinkedIn" value={f.linkedin} onChangeText={set("linkedin")} autoCapitalize="none" placeholder="linkedin.com/in/username" />
      <Input label="Portfolio" value={f.portfolioUrl} onChangeText={set("portfolioUrl")} autoCapitalize="none" keyboardType="url" />
      <Input label="Other website" value={f.otherWebsite} onChangeText={set("otherWebsite")} autoCapitalize="none" keyboardType="url" />
      {error ? <Banner tone="error">{error}</Banner> : null}
    </Screen>
  );
}
