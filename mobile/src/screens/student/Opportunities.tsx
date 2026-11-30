import { api } from "@/api";
import { Badge, Banner, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, T, statusTone } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { fmtDate, notify } from "@/utils";
import { useState } from "react";

export function Opportunities({ navigation }: Props<"Opportunities">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.opportunities());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data?.opportunities ?? [];
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <Banner>Employers who use the recruitment service are matched to students by skills and profile. You decide whether to share your interest.</Banner>
      {list.length === 0 ? <EmptyState icon="sparkles-outline" title="No opportunities yet" message="Add skills and certifications to your profile and keep it public or limited to be matched." /> : null}
      {list.map((o) => (
        <Card key={o.id} onPress={() => navigation.navigate("OpportunityDetail", { id: o.id })}>
          <Row style={{ justifyContent: "space-between" }}><T v="h3" style={{ flex: 1 }}>{o.title}</T>{o.unread ? <Badge label="NEW" tone="blue" /> : <Badge label={o.status} tone={statusTone(o.status)} />}</Row>
          <T v="muted">{o.company} • {o.matchScore}% match • {fmtDate(o.createdAt)}</T>
          <T v="small">Matched skills: {o.matchedSkills.join(", ")}</T>
        </Card>
      ))}
    </Screen>
  );
}

export function OpportunityDetail({ route, navigation }: Props<"OpportunityDetail">) {
  const { data, loading, error, reload } = useFetch(() => api.opportunity(route.params.id), [route.params.id]);
  const [busy, setBusy] = useState(false);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Not found"} onRetry={reload} />;
  const o = data.opportunity;

  const respond = async (status: "Interested" | "Not Interested") => {
    setBusy(true);
    try { await api.respondToOpportunity(o.id, status); await reload(); } catch (e) { notify("Couldn't send response", (e as Error).message); } finally { setBusy(false); }
  };
  const message = async () => {
    try { const r = await api.startConversation(o.employerId); navigation.navigate("Chat", { conversationId: r.id, title: o.company }); } catch (e) { notify("Couldn't open chat", (e as Error).message); }
  };
  const hired = o.status === "Completed";
  const canMessage = ["Interested", "Employer Contacted", "Completed"].includes(o.status);
  const rows: [string, string][] = [["Work type", o.workType], ["Commitment", o.estimatedCommitment], ["Availability", o.availability], ["Experience", o.experienceLevel], ["Setup", o.projectType], ["Preferred course", o.preferredCourse], ["Year level", o.preferredYearLevel]];

  return (
    <Screen footer={
      canMessage ? <Button title="Message employer" icon="chatbubble-outline" onPress={message} /> :
      o.status === "Not Interested" ? <Button title="Change my mind — I'm interested" variant="outline" onPress={() => respond("Interested")} loading={busy} /> :
      <><Button title="I'm interested" onPress={() => respond("Interested")} loading={busy} /><Button title="Not interested" variant="ghost" onPress={() => respond("Not Interested")} /></>
    }>
      <T v="title">{o.title}</T>
      <Row gap={8}><Badge label={`${o.matchScore}% match`} tone="green" /><Badge label={o.status} tone={statusTone(o.status)} /></Row>
      <T v="h3">{o.company}</T>
      <Card>{rows.filter(([, v]) => v).map(([k, v]) => <Row key={k} style={{ justifyContent: "space-between" }}><T v="muted">{k}</T><T v="h3" style={{ fontSize: 13 }}>{v}</T></Row>)}</Card>
      <T v="h3">Required skills</T><T v="body">{o.requiredSkills.join(", ")}</T>
      <T v="h3">Why you matched</T><T v="body">Skills: {o.matchedSkills.join(", ")}{o.signals.length ? `\nSignals: ${o.signals.join(", ")}` : ""}</T>
      {o.requirements ? <><T v="h3">Details</T><T v="body">{o.requirements}</T></> : null}
      {hired ? <Banner tone="success">You were selected for this position. Message {o.company} to get started.</Banner> : null}
      {!canMessage && !hired ? <Banner>Choosing "I'm interested" lets this employer view your profile and message you.</Banner> : null}
    </Screen>
  );
}
