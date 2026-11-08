import { api } from "@/api";
import { Badge, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, T, statusTone } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { confirm, fmtDate, notify, openUrl } from "@/utils";

export default function MyCertifications({ navigation }: Props<"MyCertifications">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.certifications());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data?.certifications ?? [];
  const remove = (id: string) => confirm("Delete certification?", "This removes it from your profile.", async () => {
    try { await api.deleteCertification(id); void reload(); } catch (e) { notify("Couldn't delete", (e as Error).message); }
  }, "Delete", true);
  return (
    <Screen onRefresh={refresh} refreshing={refreshing} footer={<Button title="Add certification" icon="add" onPress={() => navigation.navigate("AddCertification")} />}>
      <T v="small">These records are entered by you. Completed certifications can be shown to employers depending on your profile visibility.</T>
      {list.length === 0 ? <EmptyState icon="ribbon-outline" title="No certifications yet" message="Add courses you're taking or credentials you've earned." /> : null}
      {list.map((x) => (
        <Card key={x.id}>
          <Row style={{ justifyContent: "space-between", alignItems: "flex-start" }}><T v="h3" style={{ flex: 1 }}>{x.name}</T><Badge label={x.status} tone={x.status === "Completed" ? "green" : statusTone(x.status)} /></Row>
          <T v="muted">{x.issuer}{x.completionDate ? ` • Completed ${fmtDate(x.completionDate)}` : ""}</T>
          {x.associatedSkills.length ? <T v="small">Skills: {x.associatedSkills.join(", ")}</T> : null}
          <Row>
            {x.credentialUrl ? <Button small variant="soft" title="View credential" onPress={() => openUrl(x.credentialUrl)} /> : null}
            <Button small variant="ghost" title="Edit" onPress={() => navigation.navigate("AddCertification", { certification: x })} />
            <Button small variant="ghost" title="Delete" onPress={() => remove(x.id)} />
          </Row>
        </Card>
      ))}
    </Screen>
  );
}
