import { View } from "react-native";
import { api } from "@/api";
import { Avatar, Badge, Card, EmptyState, ErrorState, Loading, Row, Screen, T, statusTone } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { timeAgo } from "@/utils";

export default function Applicants({ route, navigation }: Props<"Applicants">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.jobApplicants(route.params.jobId), [route.params.jobId]);
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data?.applications ?? [];
  return (
    <Screen onRefresh={refresh} refreshing={refreshing}>
      <T v="h3">{route.params.title}</T>
      {list.length === 0 ? <EmptyState icon="people-outline" title="No applicants yet" message="Applications will appear here as students apply." /> : null}
      {list.map((a) => (
        <Card key={a.id} onPress={() => navigation.navigate("ApplicationDetail", { applicationId: a.id })}>
          <Row><Avatar uri={a.photoUrl} name={a.studentName} /><View style={{ flex: 1 }}><T v="h3">{a.studentName}</T><T v="muted">{a.course} {a.yearLevel ? `• ${a.yearLevel} year` : ""}</T></View><Badge label={a.status === "Submitted" ? "New" : a.status} tone={statusTone(a.status)} /></Row>
          {a.skills.length ? <T v="small" numberOfLines={1}>{a.skills.join(" • ")}</T> : null}
          <T v="small">Applied {timeAgo(a.createdAt)}</T>
        </Card>
      ))}
    </Screen>
  );
}
