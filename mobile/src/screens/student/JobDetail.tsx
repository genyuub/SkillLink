import { Ionicons } from "@expo/vector-icons";
import { useLayoutEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { api } from "@/api";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Input, Loading, Row, Screen, T } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { notify, salaryLabel, timeAgo } from "@/utils";

export default function JobDetail({ route, navigation }: Props<"JobDetail">) {
  const { c } = useTheme();
  const { data, loading, error, reload } = useFetch(() => api.job(route.params.jobId), [route.params.jobId]);
  const job = data?.job;
  const [saved, setSaved] = useState<boolean | null>(null);
  const [applying, setApplying] = useState(false);
  const [cover, setCover] = useState("");
  const [busy, setBusy] = useState(false);
  const isSaved = saved ?? job?.saved ?? false;

  const toggleSave = async () => {
    if (!job) return;
    setSaved(!isSaved);
    try { isSaved ? await api.unsaveJob(job.id) : await api.saveJob(job.id); } catch (e) { setSaved(isSaved); notify("Couldn't update", (e as Error).message); }
  };
  useLayoutEffect(() => {
    navigation.setOptions({ headerRight: () => job ? <Pressable onPress={toggleSave} hitSlop={10}><Ionicons name={isSaved ? "bookmark" : "bookmark-outline"} size={22} color={c.green} /></Pressable> : null });
  });

  const apply = async () => {
    if (!job) return;
    setBusy(true);
    try { await api.apply(job.id, cover); setApplying(false); notify("Application sent!", "The employer will review your profile. Track it under My applications."); await reload(); }
    catch (e) { notify("Couldn't apply", (e as Error).message); } finally { setBusy(false); }
  };

  const messageEmployer = async () => {
    if (!job) return;
    try { const r = await api.startConversation(job.employerId); navigation.navigate("Chat", { conversationId: r.id, title: job.company }); } catch (e) { notify("Couldn't open chat", (e as Error).message); }
  };

  if (loading) return <Loading />;
  if (error || !job) return error ? <ErrorState message={error} onRetry={reload} /> : <EmptyState title="Job unavailable" />;

  return (
    <Screen footer={job.applied ? <Button title="Message employer" icon="chatbubble-outline" variant="outline" onPress={messageEmployer} /> : applying ? undefined : (job.status === "active" ? <Button title="Apply now" onPress={() => setApplying(true)} /> : undefined)}>
      <Row gap={8}>{job.featured ? <Badge label="FEATURED" tone="gold" /> : null}<Badge label={job.jobType} tone="gray" /><Badge label={job.workMode} tone="blue" />{job.applied ? <Badge label="Applied" tone="green" /> : null}</Row>
      <T v="title">{job.title}</T>
      <T v="h3" color={c.green}>{job.company}</T>
      <Card>
        <Row><Ionicons name="cash-outline" size={18} color={c.green} /><T v="body">{salaryLabel(job)}</T></Row>
        <Row><Ionicons name="location-outline" size={18} color={c.green} /><T v="body">{job.workMode === "Remote" ? "Remote" : job.locationLabel || job.workMode}</T></Row>
        <Row><Ionicons name="time-outline" size={18} color={c.green} /><T v="body">Posted {timeAgo(job.createdAt)}</T></Row>
      </Card>
      <T v="h3">Job description</T>
      <T v="body">{job.description}</T>
      {job.requirements.length ? <><T v="h3">Requirements</T>{job.requirements.map((r, i) => <Row key={i} style={{ alignItems: "flex-start" }}><Ionicons name="checkmark-circle" size={16} color={c.green} style={{ marginTop: 2 }} /><T v="body" style={{ flex: 1 }}>{r}</T></Row>)}</> : null}
      {job.tags.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{job.tags.map((t) => <Badge key={t} label={t} tone="purple" />)}</View> : null}
      {job.status !== "active" && !job.applied ? <Banner tone="warn">This job is no longer accepting applications.</Banner> : null}
      {applying ? (
        <Card>
          <T v="h3">Your application</T>
          <T v="muted">Your SkillLink profile, skills and shared documents are sent with your application.</T>
          <Input label="Cover letter (optional)" value={cover} onChangeText={setCover} multiline placeholder="Tell the employer why you're a great fit…" maxLength={3000} />
          <Button title="Submit application" onPress={apply} loading={busy} />
          <Button title="Cancel" variant="ghost" onPress={() => setApplying(false)} />
        </Card>
      ) : null}
    </Screen>
  );
}
