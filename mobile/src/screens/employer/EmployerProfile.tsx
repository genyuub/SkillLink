import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";
import { Avatar, Badge, Banner, Button, MenuGroup, MenuItem, Screen, T, TabHeader } from "@/components/ui";
import { api } from "@/api";
import { useAuth } from "@/context/AuthContext";
import { useFetch } from "@/hooks/useFetch";
import type { Nav } from "@/navigation/types";
import { BRAND_GRADIENT, useTheme } from "@/theme";
import { confirm } from "@/utils";

export default function EmployerProfile() {
  const nav = useNavigation<Nav>();
  const { user, signOut } = useAuth();
  const { c } = useTheme();
  const u = user!;
  const notifs = useFetch(() => api.notifications());
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title="Company profile" />
      <Screen edges={[]}>
        <LinearGradient colors={[...BRAND_GRADIENT]} style={{ borderRadius: 20, padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar uri={u.photoUrl} name={u.company || u.fullName} size={64} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="h2" color="#fff">{u.fullName}</T>
            <T v="muted" color="#A7F3D0">{u.email}</T>
            <T v="h3" color="#fff">{u.company}</T>
            <Badge label={u.isVerified ? "✓ Verified employer" : u.verificationStatus === "pending" ? "Verification pending" : "Not verified"} tone={u.isVerified ? "green" : "gold"} />
          </View>
        </LinearGradient>
        {u.isVerified ? <Banner tone="success">Your company has been verified.</Banner>
          : u.verificationStatus === "rejected" ? <Banner tone="error">{u.verificationNote || "Your verification was not approved. Update your documents and resubmit."}</Banner>
          : u.verificationStatus === "pending" ? <Banner>Your documents are being reviewed.</Banner>
          : <Banner tone="warn">Verify your company to publish jobs and use the recruitment service.</Banner>}
        <Button variant="soft" icon="create-outline" title="Edit company profile" onPress={() => nav.navigate("EditCompanyProfile")} />
        <MenuGroup>
          {[["Industry", u.industry], ["Website", u.companyWebsite], ["Location", u.companyAddress], ["Contact", u.contactNumber]].map(([k, v]) => v ? <View key={k} style={{ padding: 14 }}><T v="small">{k}</T><T v="body">{v}</T></View> : null)}
          {u.companyAbout ? <View style={{ padding: 14 }}><T v="small">About</T><T v="body">{u.companyAbout}</T></View> : null}
        </MenuGroup>
        <MenuGroup>
          <MenuItem icon="briefcase-outline" label="My job posts" onPress={() => nav.navigate("EmployerTabs", { screen: "JobPosts" })} />
          <MenuItem icon="people-outline" label="Recruitment service" onPress={() => nav.navigate("RecruitmentHub")} />
          <MenuItem icon="card-outline" label="Payment history" onPress={() => nav.navigate("PaymentHistory")} />
          <MenuItem icon="shield-checkmark-outline" label="Verification" value={u.verificationStatus} onPress={() => nav.navigate("Verification")} />
        </MenuGroup>
        <MenuGroup>
          <MenuItem icon="notifications-outline" label="Notifications" badge={notifs.data?.unread} onPress={() => nav.navigate("Notifications")} />
          <MenuItem icon="chatbox-ellipses-outline" label="Give feedback" onPress={() => nav.navigate("GiveFeedback")} />
          <MenuItem icon="settings-outline" label="Settings" onPress={() => nav.navigate("Settings")} />
          <MenuItem icon="log-out-outline" label="Log out" danger onPress={() => confirm("Log out?", "You'll need to sign in again.", signOut, "Log out", true)} />
        </MenuGroup>
      </Screen>
    </View>
  );
}
