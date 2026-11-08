import { api } from "@/api";
import { Card, EmptyState, ErrorState, IconBox, Loading, Row, Screen, T } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { fmtDate } from "@/utils";

export default function RoadmapCertificates({ navigation }: Props<"RoadmapCertificates">) {
  const { c } = useTheme();
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.roadmapCertificates());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data?.certificates ?? [];
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <T v="small">You earn a certificate by completing every skill in a roadmap and passing each quick check.</T>
      {list.length === 0 ? <EmptyState icon="school-outline" title="No roadmap certificates yet" message="Finish all the skills in a roadmap to earn your first one." /> : null}
      {list.map((x) => (
        <Card key={x.code} onPress={() => navigation.navigate("RoadmapCertificate", { code: x.code })}>
          <Row>
            <IconBox icon="ribbon-outline" color={c.green} />
            <Row style={{ flex: 1 }}><T v="h3" style={{ flex: 1 }}>{x.fieldTitle}</T></Row>
          </Row>
          <T v="muted">Issued {fmtDate(x.issuedAt)} • {x.code}</T>
        </Card>
      ))}
    </Screen>
  );
}
