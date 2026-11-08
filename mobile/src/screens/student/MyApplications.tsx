import { api } from "@/api";
import { Badge, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, T, statusTone } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { confirm, fmtDate, notify } from "@/utils";

const HINT: Record<string, string> = {
  Submitted: "Waiting for the employer to open your application.",
  "Under Review": "The employer is reviewing your profile.",
  Shortlisted: "You're on the shortlist — keep an eye on your messages.",
  Accepted: "Congratulations! The employer accepted your application.",
  Rejected: "The employer chose not to move forward this time.",
};

export default function MyApplications({ navigation }: Props<"MyApplications">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.myApplications());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const apps = data?.applications ?? [];

  const message = async (employerId: string, company: string) => {
    try { const r = await api.startConversation(employerId); navigation.navigate("Chat", { conversationId: r.id, title: company }); } catch (e) { notify("Couldn't open chat", (e as Error).message); }
  };
  const withdraw = (id: string) => confirm("Withdraw application?", "The employer will no longer see it.", async () => {
    try { await api.withdrawApplication(id); void reload(); } catch (e) { notify("Couldn't withdraw", (e as Error).message); }
  }, "Withdraw", true);

  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      {apps.length === 0 ? <EmptyState icon="paper-plane-outline" title="No applications yet" message="Apply to a job and track its progress here." /> : null}
      {apps.map((a) => (
        <Card key={a.id} onPress={() => navigation.navigate("JobDetail", { jobId: a.jobId })}>
          <Row style={{ justifyContent: "space-between" }}><T v="h3" style={{ flex: 1 }}>{a.jobTitle}</T><Badge label={a.status} tone={statusTone(a.status)} /></Row>
          <T v="muted">{a.company} • Applied {fmtDate(a.createdAt)}</T>
          <T v="body">{HINT[a.status]}</T>
          <Row>
            <Button small variant="soft" title="Message" icon="chatbubble-outline" onPress={() => message(a.employerId, a.company)} />
            {["Submitted", "Under Review"].includes(a.status) ? <Button small variant="ghost" title="Withdraw" onPress={() => withdraw(a.id)} /> : null}
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
