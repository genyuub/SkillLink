import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { useCallback, useEffect, useState } from "react";
import { FlatList, Pressable, RefreshControl, Text, TextInput, View } from "react-native";
import { api } from "@/api";
import type { Job } from "@/api/types";
import JobCard from "@/components/JobCard";
import { JobFilterSheet } from "@/components/JobFilterSheet";
import { Chip, EmptyState, ErrorState, Loading, Row, TabHeader } from "@/components/ui";
import type { Nav, StudentTabParams } from "@/navigation/types";
import { useTheme } from "@/theme";
import { NO_FILTER, activeChips, activeCount, toParams, type JobFilter } from "@/utils/jobFilters";
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";

export default function Jobs({ route }: BottomTabScreenProps<StudentTabParams, "Jobs">) {
  const nav = useNavigation<Nav>();
  const { c } = useTheme();
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<JobFilter>(NO_FILTER);
  const [sheet, setSheet] = useState(false);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { if (route.params?.category) setFilter((f) => ({ ...f, category: route.params!.category as string })); if (route.params?.search) { setSearch(route.params.search); setQuery(route.params.search); } }, [route.params]);
  useEffect(() => { const t = setTimeout(() => setQuery(search), 400); return () => clearTimeout(t); }, [search]);

  const load = useCallback(async (pull = false) => {
    if (pull) setRefreshing(true);
    try {
      const r = await api.jobs({ search: query, ...toParams(filter), limit: 50 });
      setJobs(r.jobs); setError(null);
    } catch (e) { setError((e as Error).message); } finally { setLoading(false); setRefreshing(false); }
  }, [query, filter]);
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
          <Pressable onPress={() => setSheet(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Filters, ${activeCount(filter)} active`}
            style={{ marginLeft: 4, paddingLeft: 10, borderLeftWidth: 1, borderLeftColor: c.border, paddingVertical: 8 }}>
            <View>
              <Ionicons name="options" size={22} color={activeCount(filter) ? c.green : c.textMuted} />
              {activeCount(filter) ? (
                <View style={{ position: "absolute", top: -6, right: -8, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: c.green, alignItems: "center", justifyContent: "center", paddingHorizontal: 3 }}>
                  <Text style={{ color: "#fff", fontSize: 10, fontWeight: "800" }}>{activeCount(filter)}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        </Row>
        {activeCount(filter) ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            {activeChips(filter).map((chip) => <Chip key={chip.key} label={chip.label} selected onRemove={() => setFilter({ ...filter, [chip.key]: NO_FILTER[chip.key] })} />)}
            <Pressable onPress={() => setFilter(NO_FILTER)} hitSlop={8}><Text style={{ color: c.green, fontWeight: "700", fontSize: 12.5 }}>Clear all</Text></Pressable>
          </View>
        ) : null}
      </View>
      <JobFilterSheet visible={sheet} value={filter} onClose={() => setSheet(false)} onApply={(f) => { setFilter(f); setSheet(false); }} />
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={() => load()} /> : (
        <FlatList data={jobs} keyExtractor={(j) => j.id} contentContainerStyle={{ padding: 16, paddingTop: 6, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load(true)} tintColor={c.green} />}
          ListEmptyComponent={<EmptyState icon="search-outline" title="No jobs found" message="Try different filters or search terms." />}
          renderItem={({ item }) => <JobCard job={item} onPress={() => nav.navigate("JobDetail", { jobId: item.id })} onToggleSave={() => toggleSave(item)} />} />
      )}
    </View>
  );
}
