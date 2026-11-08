import { useState } from "react";
import { View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Pressable } from "react-native";
import { api } from "@/api";
import { Avatar, Banner, Button, ChipRow, Input, Screen, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { INDUSTRIES } from "@/data/constants";
import type { Props } from "@/navigation/types";
import { notify } from "@/utils";

export default function EditCompanyProfile({ navigation }: Props<"EditCompanyProfile">) {
  const { user, setUser } = useAuth();
  const u = user!;
  const [f, setF] = useState({ firstName: u.firstName, lastName: u.lastName, position: u.position, company: u.company, industry: u.industry, companyAddress: u.companyAddress, contactNumber: u.contactNumber, companyWebsite: u.companyWebsite, companyAbout: u.companyAbout, linkedin: u.linkedin });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (v: string) => setF((p) => ({ ...p, [k]: v }));

  const pickLogo = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return notify("Permission needed", "Allow photo access to choose a logo.");
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (r.canceled) return;
    try { setUser((await api.uploadPhoto(r.assets[0].uri, r.assets[0].mimeType ?? "image/jpeg")).user); } catch (e) { notify("Couldn't upload", (e as Error).message); }
  };
  const save = async () => {
    if (!f.company.trim()) return setError("Company name is required.");
    setBusy(true); setError(null);
    try { setUser((await api.updateProfile(f)).user); navigation.goBack(); } catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <Screen keyboard footer={<Button title="Save changes" onPress={save} loading={busy} />}>
      <View style={{ alignItems: "center", gap: 8 }}><Pressable onPress={pickLogo}><Avatar uri={u.photoUrl} name={u.company || u.fullName} size={90} /></Pressable><Button small variant="soft" title="Change logo" icon="camera-outline" onPress={pickLogo} /></View>
      <Input label="Company name" value={f.company} onChangeText={set("company")} />
      <View style={{ gap: 6 }}><T v="label">Industry</T><ChipRow options={INDUSTRIES} value={f.industry} onChange={set("industry")} /></View>
      <Input label="Website" value={f.companyWebsite} onChangeText={set("companyWebsite")} autoCapitalize="none" keyboardType="url" />
      <Input label="Location" value={f.companyAddress} onChangeText={set("companyAddress")} />
      <Input label="Contact number" value={f.contactNumber} onChangeText={set("contactNumber")} keyboardType="phone-pad" />
      <Input label="About the company" value={f.companyAbout} onChangeText={set("companyAbout")} multiline maxLength={1500} />
      <T v="label">Your details</T>
      <Input label="First name" value={f.firstName} onChangeText={set("firstName")} />
      <Input label="Last name" value={f.lastName} onChangeText={set("lastName")} />
      <Input label="Position" value={f.position} onChangeText={set("position")} />
      <Input label="LinkedIn" value={f.linkedin} onChangeText={set("linkedin")} autoCapitalize="none" />
      {error ? <Banner tone="error">{error}</Banner> : null}
    </Screen>
  );
}
