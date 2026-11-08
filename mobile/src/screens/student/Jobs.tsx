import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, ScrollView, TextInput, View } from "react-native";
import { api } from "@/api";
import type { Job } from "@/api/types";
import JobCard from "@/components/JobCard";
import { Chip, EmptyState, ErrorState, Loading, Row, TabHeader } from "@/components/ui";
import { JOB_CATEGORIES, JOB_TYPES } from "@/data/constants";
import type { Nav, StudentTabParams } from "@/navigation/types";
import { useTheme } from "@/theme";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";

export default function Jobs({ route }: BottomTabScreenProps<StudentTabParams, "Jobs">) {
  const nav = useNavigation<Nav>();
  const { c } = useTheme();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [type, setType] = useState<string>("All");
  const [category, setCategory] = useState<string>("All");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (route.params?.category) setCategory(route.params.category); if (route.params?.search) { setSearch(route.params.search); setQuery(route.params.search); } }, [route.params]);
  useEffect(() => { const t = setTimeout(() => setQuery(search), 400); return () => clearTimeout(t); }, [search]);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      const r = await api.jobs({ search: query, type: type === "All" ? undefined : type, category: category === "All" ? undefined : category, limit: 50 });
      setJobs(r.jobs); setError(null);
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); setRefreshing(false); }
  }, [query, type, category]);
  useEffect(() => { setLoading(true); void load(); }, [load]);
  // refresh after returning from detail (save/apply state may have changed)
  useEffect(() => nav.addListener("focus", () => { void load(); }), [nav, load]);

  const toggleSave = async (j: Job) => {
    setJobs((p) => p.map((x) => (x.id === j.id ? { ...x, saved: !j.saved } : x)));
    try { j.saved ? await api.unsaveJob(j.id) : await api.saveJob(j.id); } catch { void load(); }
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title="Jobs" right={<Pressable onPress={() => nav.navigate("NearbyJobs")} hitSlop={8}><Ionicons name="location" size={24} color={c.green} /></Pressable>} />
      <View style={{ padding: 16, paddingBottom: 6, gap: 10 }}>
        <Row style={{ backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={18} color={c.textFaint} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search jobs, skills, or company…" placeholderTextColor={c.textFaint} style={{ flex: 1, paddingVertical: 12, color: c.text, fontSize: 15 }} returnKeyType="search" />
          {search ? <Pressable onPress={() => setSearch("")}><Ionicons name="close-circle" size={18} color={c.textFaint} /></Pressable> : null}
        </Row>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {["All", ...JOB_TYPES].map((t) => <Chip key={t} label={t} selected={type === t} onPress={() => setType(t)} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {["All", ...JOB_CATEGORIES].map((t) => <Chip key={t} label={t} selected={category === t} onPress={() => setCategory(t)} color="#0D9488" />)}
        </ScrollView>
      </View>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={() => load()} /> : (
        <FlatList data={jobs} keyExtractor={(j) => j.id} contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={c.green} />}
          ListEmptyComponent={<EmptyState icon="search-outline" title="No jobs found" message="Try different filters or search terms." />}
          renderItem={({ item }) => <JobCard job={item} onPress={() => nav.navigate("JobDetail", { jobId: item.id })} onToggleSave={() => toggleSave(item)} />} />
      )}
    </View>
  );
}
