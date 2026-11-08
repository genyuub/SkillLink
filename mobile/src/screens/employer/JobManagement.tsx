import { api } from "@/api";
import type { JobStatus } from "@/api/types";
import { Badge, Button, Card, ErrorState, Loading, Row, Screen, T, statusTone } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { confirm, fmtDate, notify } from "@/utils";

export default function JobManagement({ route, navigation }: Props<"JobManagement">) {
  const { c } = useTheme();
  const { data, loading, error, reload } = useFetch(() => api.employerJob(route.params.jobId), [route.params.jobId]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Not found"} onRetry={reload} />;
  const j = data.job;

  const setStatus = async (s: JobStatus) => { try { await api.setJobStatus(j.id, s); void reload(); } catch (e) { notify("Couldn't update job", (e as Error).message); } };
  const remove = () => confirm("Delete this job?", "Applications and statistics will be permanently deleted.", async () => { try { await api.deleteJob(j.id); navigation.goBack(); } catch (e) { notify("Couldn't delete", (e as Error).message); } }, "Delete", true);
  const stat = (l: string, v?: number) => <Card style={{ flex: 1, alignItems: "center" }}><T v="title" color={c.green}>{v ?? 0}</T><T v="small">{l}</T></Card>;

  return (
    <Screen>
      <T v="title">{j.title}</T>
      <T v="muted">{j.company}</T>
      <Row gap={8}><Badge label={j.status} tone={statusTone(j.status)} />{j.featured ? <Badge label={`Featured until ${fmtDate(j.featuredUntil)}`} tone="gold" /> : null}</Row>
      <Row gap={10}>{stat("Applicants", j.applicants)}{stat("Views", j.views)}{stat("Saves", j.saves)}</Row>
      <Button title="View applicants" icon="people-outline" onPress={() => navigation.navigate("Applicants", { jobId: j.id, title: j.title })} />
      <Button variant="outline" title="Edit job" icon="create-outline" onPress={() => navigation.navigate("JobForm", { jobId: j.id })} />
      {j.status === "active" ? <>
        <Button variant="soft" title="Feature this job" icon="star-outline" onPress={() => navigation.navigate("FeaturedUpgrade", { jobId: j.id })} />
        <Button variant="outline" title="Pause job" icon="pause-outline" onPress={() => setStatus("paused")} />
      </> : null}
      {j.status === "paused" || j.status === "draft" ? <Button title={j.status === "draft" ? "Publish job" : "Resume job"} icon="play-outline" onPress={() => setStatus("active")} /> : null}
      {j.status !== "closed" ? <Button variant="danger" title="Close job" onPress={() => confirm("Close this job?", "It will stop accepting applications.", () => setStatus("closed"), "Close job", true)} /> : <Button variant="outline" title="Reopen job" onPress={() => setStatus("active")} />}
      <Button variant="ghost" title="Delete job" onPress={remove} />
    </Screen>
  );
}
