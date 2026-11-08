import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { View } from "react-native";
import { api } from "@/api";
import type { JobStatus } from "@/api/types";
import { Badge, Button, Card, Chip, EmptyState, ErrorState, Loading, Row, Screen, T, TabHeader, statusTone } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Nav } from "@/navigation/types";
import { useTheme } from "@/theme";

const TABS: { label: string; status: JobStatus }[] = [{ label: "Active", status: "active" }, { label: "Drafts", status: "draft" }, { label: "Paused", status: "paused" }, { label: "Closed", status: "closed" }];

export default function JobPosts() {
  const nav = useNavigation<Nav>();
  const { c } = useTheme();
  const [status, setStatus] = useState<JobStatus>("active");
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.employerJobs(status), [status]);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title="Job posts" />
      <Row style={{ padding: 16, paddingBottom: 0 }}>{TABS.map((t) => <Chip key={t.status} label={t.label} selected={status === t.status} onPress={() => setStatus(t.status)} />)}</Row>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <Screen edges={[]} onRefresh={refresh} refreshing={refreshing}>
          {(data?.jobs ?? []).length === 0 ? <EmptyState icon="briefcase-outline" title={`No ${status} jobs`} action="Post a job" onAction={() => nav.navigate("EmployerTabs", { screen: "PostJob" })} /> : null}
          {(data?.jobs ?? []).map((j) => (
            <Card key={j.id} onPress={() => nav.navigate("JobManagement", { jobId: j.id })}>
              <Row style={{ justifyContent: "space-between" }}><T v="h3" style={{ flex: 1 }}>{j.title}</T><Badge label={j.status} tone={statusTone(j.status)} /></Row>
              <T v="muted">{j.company} • {j.workMode} • {j.jobType}</T>
              <T v="muted">{j.applicants} applicants • {j.views} views</T>
              {j.featured ? <Badge label="FEATURED" tone="gold" /> : null}
              <Row><Button small variant="soft" title="Manage" onPress={() => nav.navigate("JobManagement", { jobId: j.id })} /><Button small variant="ghost" title="Edit" onPress={() => nav.navigate("JobForm", { jobId: j.id })} /></Row>
            </Card>
          ))}
        </Screen>
      )}
    </View>
  );
}
