import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Logo from "@/components/Logo";
import { Button, T } from "@/components/ui";
import type { Props } from "@/navigation/types";
import { BRAND_GRADIENT, useTheme } from "@/theme";

type IconName = keyof typeof Ionicons.glyphMap;
const FEATURES: { icon: IconName; title: string; text: string; color: string }[] = [
  { icon: "map-outline", title: "Career Roadmaps", text: "Step-by-step paths for every IT field", color: "#1B5E3C" },
  { icon: "briefcase-outline", title: "IT Opportunities", text: "Jobs, internships & freelance work", color: "#2563EB" },
  { icon: "school-outline", title: "Certifications", text: "Courses that strengthen your profile", color: "#7C3AED" },
  { icon: "location-outline", title: "Jobs Near Cebu", text: "Discover opportunities close to campus", color: "#DC2626" },
];

export default function Welcome({ navigation }: Props<"Welcome">) {
  const { c } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1 }}>
        <LinearGradient colors={[...BRAND_GRADIENT]} style={{ paddingBottom: 54 }}>
          <SafeAreaView edges={["top"]} style={{ alignItems: "center", paddingTop: 36, gap: 10 }}>
            <Logo size={112} />
            <Text style={{ color: "#fff", fontSize: 34, fontWeight: "800" }}>SkillLink</Text>
            <Text style={{ color: "#A7F3D0", fontSize: 12, fontWeight: "700", letterSpacing: 2.2 }}>LEARN · CONNECT · GET HIRED</Text>
          </SafeAreaView>
          {/* A wide page-coloured ellipse overlaps the bottom of the header, which gives the curved edge. */}
          <View style={{ position: "absolute", left: "-25%", right: "-25%", bottom: -1, height: 46, backgroundColor: c.bg, borderTopLeftRadius: 999, borderTopRightRadius: 999 }} />
        </LinearGradient>

        <View style={{ paddingHorizontal: 22, paddingBottom: 18, gap: 18 }}>
          <View style={{ gap: 8, alignItems: "center" }}>
            <T v="title" style={{ textAlign: "center" }}>Welcome to SkillLink</T>
            <T v="body" style={{ textAlign: "center" }}>Your career platform for discovering IT opportunities, building skills, and preparing for the future.</T>
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
            {FEATURES.map((f) => (
              <View key={f.title} style={{ flexBasis: "47%", flexGrow: 1, backgroundColor: c.surface2, borderRadius: 16, padding: 14, gap: 6 }}>
                <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: f.color + "22", alignItems: "center", justifyContent: "center" }}>
                  <Ionicons name={f.icon} size={20} color={f.color} />
                </View>
                <T v="h3">{f.title}</T>
                <T v="muted" style={{ fontSize: 12 }}>{f.text}</T>
              </View>
            ))}
          </View>

          <View style={{ gap: 12, marginTop: 4 }}>
            <Button title="Get Started — It's Free" onPress={() => navigation.navigate("ChooseAccountType")} />
            <Button title="I Already Have an Account" variant="outline" onPress={() => navigation.navigate("Login")} />
          </View>

          <SafeAreaView edges={["bottom"]}>
            <Pressable onPress={() => navigation.navigate("Login")} hitSlop={10} style={{ alignItems: "center", paddingVertical: 6 }} accessibilityRole="link">
              <T v="muted">Are you an employer? <Text style={{ color: c.green, fontWeight: "800" }}>Sign in as Employer</Text></T>
            </Pressable>
          </SafeAreaView>
        </View>
      </ScrollView>
    </View>
  );
}
