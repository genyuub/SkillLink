import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { Pressable, ScrollView, View } from "react-native";
import { api } from "@/api";
import JobCard from "@/components/JobCard";
import Logo from "@/components/Logo";
import { Avatar, Card, EmptyState, ErrorState, IconBox, Loading, Row, Screen, SectionTitle, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { categoryColor } from "@/data/constants";
import { ROADMAPS } from "@/data/roadmaps";
import { useFetch } from "@/hooks/useFetch";
import type { Nav } from "@/navigation/types";
import { useTheme } from "@/theme";
import { greeting, notify } from "@/utils";
import { TabHeader } from "@/components/ui";

const CATS = ["Web Development", "Software Engineering", "Data Engineering", "UX/UI Design", "Cybersecurity", "Cloud & DevOps", "Technical Writing"];

export default function Home() {
  const nav = useNavigation<Nav>();
  const { user } = useAuth();
  const { c } = useTheme();
  const jobs = useFetch(() => api.jobs({ limit: 20 }));
  const progress = useFetch(() => api.roadmapProgress());
  const opp = useFetch(() => api.opportunities());

  const toggleSave = async (id: string, saved?: boolean) => {
    try { saved ? await api.unsaveJob(id) : await api.saveJob(id); void jobs.reload(); } catch (e) { notify("Couldn't update", (e as Error).message); }
  };
  const list = jobs.data?.jobs ?? [];
  const featured = list.find((j) => j.featured);
  const latest = list.filter((j) => j.id !== featured?.id).slice(0, 6);
  const jumpToJobs = (params?: { category?: string; search?: string }) => nav.navigate("StudentTabs", { screen: "Jobs", params });

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title={`${greeting()}, ${user?.firstName ?? ""}!`} subtitle="New opportunities are waiting for you"
        right={<Row><Logo size={30} /><Pressable onPress={() => nav.navigate("StudentTabs", { screen: "Profile" })}><Avatar uri={user?.photoUrl} name={user?.fullName ?? "?"} size={38} /></Pressable></Row>} />
      <Screen edges={[]} onRefresh={() => { void jobs.refresh(); void opp.reload(); }} refreshing={jobs.refreshing}>
        <Pressable onPress={() => jumpToJobs()} style={{ flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, padding: 13 }}>
          <Ionicons name="search" size={18} color={c.textFaint} /><T v="muted">Search jobs, skills, or company…</T>
        </Pressable>

        <Row gap={10}>
          <Card style={{ flex: 1 }} onPress={() => nav.navigate("NearbyJobs")}><IconBox icon="location-outline" color="#0D9488" /><T v="h3">Jobs near you</T><T v="small">GPS-based map</T></Card>
          <Card style={{ flex: 1 }} onPress={() => nav.navigate("Opportunities")}><IconBox icon="sparkles-outline" color="#8B5CF6" /><T v="h3">Opportunities{opp.data?.unread ? ` (${opp.data.unread})` : ""}</T><T v="small">Matched to your skills</T></Card>
        </Row>

        {jobs.loading ? <Loading /> : jobs.error ? <ErrorState message={jobs.error} onRetry={jobs.reload} /> : (
          <>
            {featured ? <><SectionTitle title="Featured" /><JobCard job={featured} onPress={() => nav.navigate("JobDetail", { jobId: featured.id })} onToggleSave={() => toggleSave(featured.id, featured.saved)} /></> : null}
            <SectionTitle title="Popular categories" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {CATS.map((cat) => (
                <Pressable key={cat} onPress={() => jumpToJobs({ category: cat })} style={{ backgroundColor: `${categoryColor(cat)}22`, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14 }}>
                  <T v="h3" color={categoryColor(cat)} style={{ fontSize: 13 }}>{cat}</T>
                </Pressable>
              ))}
            </ScrollView>
            <SectionTitle title="Grow your career" action="All roadmaps" onAction={() => nav.navigate("StudentTabs", { screen: "Roadmap" })} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {[...ROADMAPS].sort((a, b) => Number((progress.data?.followed ?? []).includes(b.id)) - Number((progress.data?.followed ?? []).includes(a.id))).map((r) => (
                <Card key={r.id} style={{ width: 150 }} onPress={() => nav.navigate("RoadmapDetail", { fieldId: r.id })}><IconBox icon={r.icon} color={r.color} /><T v="h3" numberOfLines={2}>{r.title}</T></Card>
              ))}
            </ScrollView>
            <SectionTitle title="Latest jobs" action="See all" onAction={() => jumpToJobs()} />
            {latest.length === 0 && !featured ? <EmptyState icon="briefcase-outline" title="No jobs posted yet" message="Verified employers are adding opportunities. Pull down to refresh." /> : null}
            {latest.map((j) => <JobCard key={j.id} job={j} onPress={() => nav.navigate("JobDetail", { jobId: j.id })} onToggleSave={() => toggleSave(j.id, j.saved)} />)}
          </>
        )}
      </Screen>
    </View>
  );
}
