import { Card, IconBox, Row, Screen, T } from "@/components/ui";
import type { Props } from "@/navigation/types";
import { ACCENTS } from "@/theme";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "@/theme";

export default function ChooseAccountType({ navigation }: Props<"ChooseAccountType">) {
  const { c } = useTheme();
  return (
    <Screen>
      <T v="h2">How will you use SkillLink?</T>
      <Card onPress={() => navigation.navigate("StudentSignUp")}>
        <Row><IconBox icon="school-outline" color={ACCENTS.teal} /><T v="h3" style={{ flex: 1 }}>I'm a student</T><Ionicons name="chevron-forward" size={18} color={c.textFaint} /></Row>
        <T v="muted">Find jobs, internships and freelance work. Build your skills with career roadmaps and certificates.</T>
      </Card>
      <Card onPress={() => navigation.navigate("EmployerSignUp")}>
        <Row><IconBox icon="business-outline" color={ACCENTS.blue} /><T v="h3" style={{ flex: 1 }}>I'm an employer</T><Ionicons name="chevron-forward" size={18} color={c.textFaint} /></Row>
        <T v="muted">Post jobs, review applicants and use the recruitment service to find student talent. Companies are verified before posting.</T>
      </Card>
    </Screen>
  );
}
