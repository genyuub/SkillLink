import { View } from "react-native";
import { api } from "@/api";
import { Avatar, Badge, Button, Card, ErrorState, Loading, Row, Screen, T, statusTone } from "@/components/ui";
import { API_URL } from "@/config";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { fmtDate, notify, openUrl } from "@/utils";
import type { ApplicationStatus } from "@/api/types";

export default function ApplicationDetail({ route, navigation }: Props<"ApplicationDetail">) {
  const { c } = useTheme();
  const { data, loading, error, reload } = useFetch(() => api.applicationDetail(route.params.applicationId), [route.params.applicationId]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Not found"} onRetry={reload} />;
  const { application: a, applicant: p } = data;

  const setStatus = async (s: ApplicationStatus) => { try { await api.setApplicationStatus(a.id, s); void reload(); } catch (e) { notify("Couldn't update", (e as Error).message); } };
  const message = async () => { try { const r = await api.startConversation(p.id); navigation.navigate("Chat", { conversationId: r.id, title: p.fullName }); } catch (e) { notify("Couldn't open chat", (e as Error).message); } };
  const openDoc = async (id: string) => { try { await openUrl((await api.documentLink(id)).url); } catch (e) { notify("Couldn't open file", (e as Error).message); } };
  const links = [["GitHub", p.github], ["LinkedIn", p.linkedin], ["Portfolio", p.portfolioUrl]].filter(([, v]) => v);

  return (
    <Screen footer={<>
      <Row gap={10}>
        <Button style={{ flex: 1 }} title="Accept" onPress={() => setStatus("Accepted")} disabled={a.status === "Accepted"} />
        <Button style={{ flex: 1 }} variant="danger" title="Decline" onPress={() => setStatus("Rejected")} disabled={a.status === "Rejected"} />
      </Row>
      <Button variant="outline" icon="chatbubble-outline" title="Message applicant" onPress={message} />
    </>}>
      <Row><Avatar uri={p.photoUrl} name={p.fullName} size={60} /><View style={{ flex: 1 }}><T v="h2">{p.fullName}</T><T v="muted">{p.course}{p.yearLevel ? ` • ${p.yearLevel} year` : ""}</T><T v="small">{p.email}</T></View></Row>
      <Card>
        <Row style={{ justifyContent: "space-between" }}><T v="h3">{a.jobTitle}</T><Badge label={a.status} tone={statusTone(a.status)} /></Row>
        <T v="small">Applied {fmtDate(a.createdAt)}</T>
        {a.status !== "Shortlisted" && a.status !== "Accepted" && a.status !== "Rejected" ? <Button small variant="soft" title="Shortlist" onPress={() => setStatus("Shortlisted")} /> : null}
      </Card>
      {a.coverLetter ? <><T v="h3">Cover letter</T><Card><T v="body">{a.coverLetter}</T></Card></> : null}
      {p.bio ? <><T v="h3">About</T><T v="body">{p.bio}</T></> : null}
      <T v="h3">Skills</T>
      {p.skills.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{p.skills.map((s) => <Badge key={s} label={s} tone="green" />)}</View> : <T v="muted">No skills listed.</T>}
      {p.careerGoal ? <T v="muted">Career goal: {p.careerGoal}</T> : null}
      {p.roadmapCertificates?.length ? <><T v="h3">SkillLink roadmap certificates</T>{p.roadmapCertificates.map((x) => <Card key={x.code}><T v="h3">{x.fieldTitle}</T><T v="muted">Completed all {x.tilesCount} skills with quick checks • {fmtDate(x.issuedAt)}</T><T v="small" color={c.green} onPress={() => openUrl(`${API_URL}/verify/${x.code}`)}>Verify this certificate</T></Card>)}</> : null}
      {p.certifications.length ? <><T v="h3">Certifications</T>{p.certifications.map((x) => <Card key={x.id}><T v="h3">{x.name}</T><T v="muted">{x.issuer} • {fmtDate(x.completionDate)}</T></Card>)}</> : null}
      {links.length ? <><T v="h3">Links</T>{links.map(([k, v]) => <T key={k} v="body" color={c.green} onPress={() => openUrl(v)}>{k}: {v}</T>)}</> : null}
      {p.documents.length ? <><T v="h3">Documents</T>{p.documents.map((d) => <Card key={d.id} onPress={() => openDoc(d.id)}><Row><T v="h3" style={{ flex: 1 }}>{d.name}</T><T v="small" color={c.green}>Open</T></Row></Card>)}</> : null}
    </Screen>
  );
}
