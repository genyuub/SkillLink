import { useNavigation } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";
import { api } from "@/api";
import { Avatar, Button, MenuGroup, MenuItem, Screen, T, TabHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useFetch } from "@/hooks/useFetch";
import type { Nav } from "@/navigation/types";
import { BRAND_GRADIENT, useTheme } from "@/theme";
import { confirm } from "@/utils";

export default function StudentProfile() {
  const nav = useNavigation<Nav>();
  const { user, signOut } = useAuth();
  const { c } = useTheme();
  const opp = useFetch(() => api.opportunities());
  const chats = useFetch(() => api.conversations());
  const notifs = useFetch(() => api.notifications());
  const u = user!;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title="My account" />
      <Screen edges={[]}>
        <LinearGradient colors={[...BRAND_GRADIENT]} style={{ borderRadius: 20, padding: 18, flexDirection: "row", alignItems: "center", gap: 14 }}>
          <Avatar uri={u.photoUrl} name={u.fullName} size={64} />
          <View style={{ flex: 1 }}>
            <T v="h2" color="#fff">{u.fullName}</T>
            <T v="muted" color="#A7F3D0">{u.email}</T>
            <T v="small" color="#D1FAE5">{[u.course, u.yearLevel ? `${u.yearLevel} year` : ""].filter(Boolean).join(" • ")}</T>
          </View>
        </LinearGradient>
        <Button variant="soft" title="Edit profile" icon="create-outline" onPress={() => nav.navigate("EditProfile")} />
        <MenuGroup>
          <MenuItem icon="paper-plane-outline" label="My applications" onPress={() => nav.navigate("MyApplications")} />
          <MenuItem icon="bookmark-outline" label="Saved jobs" onPress={() => nav.navigate("SavedJobs")} />
          <MenuItem icon="sparkles-outline" label="Recruitment opportunities" badge={opp.data?.unread} onPress={() => nav.navigate("Opportunities")} />
          <MenuItem icon="chatbubbles-outline" label="Messages" badge={chats.data?.unreadTotal} onPress={() => nav.navigate("StudentTabs", { screen: "Messages" })} />
          <MenuItem icon="notifications-outline" label="Notifications" badge={notifs.data?.unread} onPress={() => nav.navigate("Notifications")} />
        </MenuGroup>
        <MenuGroup>
          <MenuItem icon="construct-outline" label="My skills" value={String(u.skills.length)} onPress={() => nav.navigate("MySkills")} />
          <MenuItem icon="school-outline" label="Roadmap certificates" onPress={() => nav.navigate("RoadmapCertificates")} />
          <MenuItem icon="ribbon-outline" label="My certifications" onPress={() => nav.navigate("MyCertifications")} />
          <MenuItem icon="document-text-outline" label="My documents" onPress={() => nav.navigate("MyDocuments")} />
          <MenuItem icon="eye-outline" label="Profile visibility" value={u.visibility.level} onPress={() => nav.navigate("ProfileVisibility")} />
        </MenuGroup>
        <MenuGroup>
          <MenuItem icon="chatbox-ellipses-outline" label="Give feedback" onPress={() => nav.navigate("GiveFeedback")} />
          <MenuItem icon="settings-outline" label="Settings" onPress={() => nav.navigate("Settings")} />
          <MenuItem icon="log-out-outline" label="Log out" danger onPress={() => confirm("Log out?", "You'll need to sign in again.", signOut, "Log out", true)} />
        </MenuGroup>
      </Screen>
    </View>
  );
}
