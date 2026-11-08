import { useFocusEffect, useNavigation, useRoute, type RouteProp } from "@react-navigation/native";
import * as Location from "expo-location";
import { useCallback, useEffect, useState } from "react";
import { View } from "react-native";
import { api, type JobInput } from "@/api";
import type { JobType, WorkMode } from "@/api/types";
import { Banner, Button, Chip, ChipRow, Input, Loading, Row, Screen, T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { JOB_CATEGORIES, JOB_TYPES, SALARY_PERIODS, TAG_GROUPS, WORK_MODES } from "@/data/constants";
import type { AppParams, Nav } from "@/navigation/types";
import { notify } from "@/utils";

const blank = { title: "", description: "", requirements: "", tags: [] as string[], category: "Web Development", jobType: "Full-time" as JobType, workMode: "Remote" as WorkMode, salaryMin: "", salaryMax: "", salaryPeriod: "month" as (typeof SALARY_PERIODS)[number], locationLabel: "" };

/** Used both as the "Post Job" tab (create) and as a pushed screen (edit, with jobId). */
export default function JobForm() {
  const nav = useNavigation<Nav>();
  const route = useRoute<RouteProp<AppParams, "JobForm">>();
  const jobId = route.params?.jobId;
  const { user, refresh: refreshUser } = useAuth();
  useFocusEffect(useCallback(() => { void refreshUser(); }, [refreshUser]));
  const [f, setF] = useState(blank);
  const [loading, setLoading] = useState(Boolean(jobId));
  const [busy, setBusy] = useState<"draft" | "active" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof typeof f>(k: K) => (v: (typeof f)[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    if (!jobId) { setF(blank); return; }
    api.employerJob(jobId).then(({ job }) => setF({
      title: job.title, description: job.description, requirements: job.requirements.join("\n"), tags: job.tags, category: job.category, jobType: job.jobType, workMode: job.workMode,
      salaryMin: job.salaryMin?.toString() ?? "", salaryMax: job.salaryMax?.toString() ?? "", salaryPeriod: job.salaryPeriod, locationLabel: job.locationLabel,
    })).catch((e) => setError((e as Error).message)).finally(() => setLoading(false));
  }, [jobId]);

  const toggleTag = (t: string) => setF((p) => ({ ...p, tags: p.tags.includes(t) ? p.tags.filter((x) => x !== t) : p.tags.length < 15 ? [...p.tags, t] : p.tags }));

  const save = async (status: "draft" | "active") => {
    if (!f.title.trim() || !f.description.trim()) return setError("Title and description are required.");
    const min = f.salaryMin ? Number(f.salaryMin) : null, max = f.salaryMax ? Number(f.salaryMax) : null;
    if ((min !== null && !Number.isFinite(min)) || (max !== null && !Number.isFinite(max))) return setError("Salary must be a number.");
    setBusy(status); setError(null);
    try {
      let lat: number | null = null, lng: number | null = null;
      if (f.workMode !== "Remote") {
        if (!f.locationLabel.trim()) { setBusy(null); return setError("Enter the job location so students nearby can find it."); }
        const g = await Location.geocodeAsync(f.locationLabel.trim()).catch(() => []);
        if (!g[0]) { setBusy(null); return setError("We couldn't find that address on the map. Try adding the city and province."); }
        lat = g[0].latitude; lng = g[0].longitude;
      }
      const body: JobInput = {
        title: f.title.trim(), description: f.description.trim(), company: user?.company, category: f.category, jobType: f.jobType, workMode: f.workMode, tags: f.tags,
        requirements: f.requirements.split("\n").map((r) => r.trim()).filter(Boolean), salaryMin: min, salaryMax: max, salaryPeriod: f.salaryPeriod, currency: "PHP", locationLabel: f.locationLabel.trim(), lat, lng,
      };
      if (jobId) { await api.updateJob(jobId, body); if (status === "active") await api.setJobStatus(jobId, "active"); nav.goBack(); }
      else {
        await api.createJob({ ...body, status });
        notify(status === "active" ? "Job published!" : "Draft saved");
        setF(blank);
        nav.navigate("EmployerTabs", { screen: "JobPosts" });
      }
    } catch (e) { setError((e as Error).message); } finally { setBusy(null); }
  };

  if (loading) return <Loading />;
  return (
    <Screen keyboard edges={jobId ? ["bottom"] : ["top", "bottom"]}
      footer={<><Button title={jobId ? "Save & publish" : "Publish job"} onPress={() => save("active")} loading={busy === "active"} disabled={!user?.isVerified} /><Button variant="outline" title={jobId ? "Save changes" : "Save as draft"} onPress={() => save("draft")} loading={busy === "draft"} /></>}>
      {!jobId ? <T v="title">Post a job</T> : null}
      {!user?.isVerified ? <Banner tone="warn">Your company must be verified before you can publish. You can still save drafts.</Banner> : null}
      <Input label="Job title" value={f.title} onChangeText={set("title")} placeholder="e.g. Technical Writer" />
      <Input label="Description" value={f.description} onChangeText={set("description")} multiline maxLength={6000} />
      <Input label="Requirements (one per line)" value={f.requirements} onChangeText={set("requirements")} multiline />
      <View style={{ gap: 6 }}><T v="label">Job type</T><ChipRow options={JOB_TYPES} value={f.jobType} onChange={(v) => set("jobType")(v as JobType)} /></View>
      <View style={{ gap: 6 }}><T v="label">Work setup</T><ChipRow options={WORK_MODES} value={f.workMode} onChange={(v) => set("workMode")(v as WorkMode)} /></View>
      {f.workMode !== "Remote" ? <Input label="Location" value={f.locationLabel} onChangeText={set("locationLabel")} placeholder="Street, City, Province" hint="We place this on the map for students searching nearby." /> : null}
      <View style={{ gap: 6 }}><T v="label">Category</T><ChipRow options={JOB_CATEGORIES} value={f.category} onChange={set("category")} /></View>
      <T v="label">Salary (PHP)</T>
      <Row><View style={{ flex: 1 }}><Input value={f.salaryMin} onChangeText={set("salaryMin")} keyboardType="numeric" placeholder="Min" /></View><View style={{ flex: 1 }}><Input value={f.salaryMax} onChangeText={set("salaryMax")} keyboardType="numeric" placeholder="Max" /></View></Row>
      <ChipRow options={SALARY_PERIODS} value={f.salaryPeriod} onChange={(v) => set("salaryPeriod")(v as typeof f.salaryPeriod)} />
      <T v="label">Skill tags</T>
      {f.tags.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{f.tags.map((t) => <Chip key={t} label={t} selected onRemove={() => toggleTag(t)} />)}</View> : null}
      {TAG_GROUPS.map((g) => <View key={g.cat} style={{ gap: 6 }}><T v="small">{g.cat}</T><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{g.tags.map((t) => <Chip key={t} label={t} selected={f.tags.includes(t)} onPress={() => toggleTag(t)} />)}</View></View>)}
      {error ? <Banner tone="error">{error}</Banner> : null}
    </Screen>
  );
}
