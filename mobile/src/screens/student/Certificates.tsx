import { useState } from "react";
import { ScrollView, TextInput } from "react-native";
import { Badge, Card, Chip, EmptyState, Row, Screen, T } from "@/components/ui";
import { CERTIFICATION_CATALOG, CERTIFICATION_CATEGORIES } from "@/data/certifications";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";

export default function Certificates({ navigation, route }: Props<"Certificates">) {
  const { c } = useTheme();
  const [cat, setCat] = useState(route.params?.category ?? "All");
  const [q, setQ] = useState("");
  const list = CERTIFICATION_CATALOG.filter((x) => (cat === "All" || x.category === cat) && `${x.title} ${x.provider} ${x.skills.join(" ")}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <Screen>
      <TextInput value={q} onChangeText={setQ} placeholder="Search certifications, courses, providers…" placeholderTextColor={c.textFaint} style={{ backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 13, color: c.text }} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {CERTIFICATION_CATEGORIES.map((x) => <Chip key={x} label={x} selected={cat === x} onPress={() => setCat(x)} />)}
      </ScrollView>
      <T v="small">Courses and certificates are offered by the providers listed. Tapping one opens the provider's official site.</T>
      {list.length === 0 ? <EmptyState icon="school-outline" title="Nothing matches" message="Try another category or search term." /> : null}
      {list.map((x) => (
        <Card key={x.id} onPress={() => navigation.navigate("CertDetail", { catalogId: x.id })}>
          <T v="h3">{x.title}</T><T v="muted">{x.provider}</T>
          <Row gap={6}><Badge label={x.category} tone="blue" />{x.costLabel ? <Badge label={x.costLabel} tone="green" /> : <Badge label="See provider" tone="gray" />}</Row>
        </Card>
      ))}
    </Screen>
  );
}
