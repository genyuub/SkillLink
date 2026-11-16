import { useNavigation } from "@react-navigation/native";
import { View } from "react-native";
import { api } from "@/api";
import { Card, ErrorState, IconBox, Loading, ProgressBar, Row, Screen, SectionTitle, T, TabHeader } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { ROADMAPS, totalSkills } from "@/data/roadmaps";
import { useFetch } from "@/hooks/useFetch";
import type { Nav } from "@/navigation/types";
import { useTheme } from "@/theme";

export default function RoadmapHub() {
  const nav = useNavigation<Nav>();
  const { user } = useAuth();
  const { c } = useTheme();
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.roadmapProgress());

  const pct = (id: string) => {
    const r = ROADMAPS.find((x) => x.id === id)!;
    return Math.round(((data?.completed[id]?.length ?? 0) / totalSkills(r)) * 100);
  };
  // Recommend roadmaps whose title/category matches the student's career goal or skills.
  const terms = [user?.careerGoal ?? "", ...(user?.skills ?? [])].map((s) => s.toLowerCase()).filter(Boolean);
  const recommended = ROADMAPS.filter((r) => terms.some((t) => r.title.toLowerCase().includes(t) || t.includes(r.title.toLowerCase().split(" ")[0]) || r.stages.some((s) => s.skills.some((k) => k.name.toLowerCase().includes(t))))).slice(0, 3);

  const followed = new Set(data?.followed ?? []);
  const mine = ROADMAPS.filter((r) => followed.has(r.id));
  const others = ROADMAPS.filter((r) => !followed.has(r.id));

  const card = (id: string) => {
    const r = ROADMAPS.find((x) => x.id === id)!;
    return (
      <Card key={r.id} onPress={() => nav.navigate("RoadmapDetail", { fieldId: r.id })}>
        <Row><IconBox icon={r.icon} color={r.color} /><View style={{ flex: 1 }}><T v="h3">{r.title}</T><T v="muted" numberOfLines={2}>{r.description}</T></View></Row>
        <Row><View style={{ flex: 1 }}><ProgressBar pct={pct(r.id)} color={r.color} /></View><T v="small" color={r.color} style={{ fontWeight: "800" }}>{pct(r.id)}%</T></Row>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title="Career roadmaps" subtitle="Explore your path, IT warriors!" />
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <Screen edges={[]} onRefresh={refresh} refreshing={refreshing}>
          <Row gap={10}>
            <Card style={{ flex: 1 }} onPress={() => nav.navigate("Certificates")}><T v="h3">Certificates & courses</T><T v="small">Browse official providers</T></Card>
            <Card style={{ flex: 1 }} onPress={() => nav.navigate("MyCertifications")}><T v="h3">My certifications</T><T v="small">Track achievements</T></Card>
          </Row>
          {mine.length ? <><SectionTitle title="Your roadmaps" />{mine.map((r) => card(r.id))}</> : null}
          {recommended.filter((r) => !followed.has(r.id)).length ? <><SectionTitle title="Recommended for you" />{recommended.filter((r) => !followed.has(r.id)).map((r) => card(r.id))}</> : null}
          <SectionTitle title={mine.length ? "Other fields" : "All fields"} />
          {others.map((r) => card(r.id))}
        </Screen>
      )}
    </View>
  );
}
