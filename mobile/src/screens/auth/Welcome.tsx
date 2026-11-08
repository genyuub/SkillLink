import { LinearGradient } from "expo-linear-gradient";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Logo from "@/components/Logo";
import { Button, T } from "@/components/ui";
import type { Props } from "@/navigation/types";
import { BRAND_GRADIENT } from "@/theme";

export default function Welcome({ navigation }: Props<"Welcome">) {
  return (
    <LinearGradient colors={[...BRAND_GRADIENT]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1, padding: 24, justifyContent: "space-between" }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14 }}>
          <Logo size={120} />
          <T v="title" color="#fff" style={{ fontSize: 34 }}>SkillLink</T>
          <T v="h3" color="#A7F3D0">Your Skills. Our Future.</T>
          <T v="body" color="#D1FAE5" style={{ textAlign: "center", maxWidth: 300 }}>Remote jobs, internships and freelance opportunities for students — plus career roadmaps to grow your skills.</T>
        </View>
        <View style={{ gap: 12 }}>
          <Button title="Sign in" onPress={() => navigation.navigate("Login")} style={{ backgroundColor: "#fff", borderColor: "#fff" }} />
          <Button title="Create an account" variant="outline" onPress={() => navigation.navigate("ChooseAccountType")} style={{ borderColor: "#fff" }} />
          <T v="small" color="#86EFAC" style={{ textAlign: "center" }}>Students • Employers • Opportunities</T>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}
