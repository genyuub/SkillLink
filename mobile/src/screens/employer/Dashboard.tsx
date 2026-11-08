import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useCallback } from "react";
import { View } from "react-native";
import { api } from "@/api";
import Logo from "@/components/Logo";
import { Avatar, Badge, Banner, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, SectionTitle, T, TabHeader, statusTone } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import { useFetch } from "@/hooks/useFetch";
import type { Nav } from "@/navigation/types";
import { useTheme } from "@/theme";
import { greeting, timeAgo } from "@/utils";

export default function Dashboard() {
  const nav = useNavigation<Nav>();
  const { user, refresh: refreshUser } = useAuth();
  // Verification is decided by an admin elsewhere: re-read the account whenever this screen is shown.
  useFocusEffect(useCallback(() => { void refreshUser(); }, [refreshUser]));
  const { c } = useTheme();
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.employerDashboard());
  const stat = (label: string, value: number) => <Card style={{ flex: 1, alignItems: "center" }}><T v="title" color={c.green}>{value}</T><T v="small">{label}</T></Card>;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title={`${greeting()}, ${user?.firstName}!`} subtitle={user?.company} right={<Logo size={32} />} />
      {loading ? <Loading /> : error || !data ? <ErrorState message={error ?? "Unable to load"} onRetry={reload} /> : (
        <Screen edges={[]} onRefresh={refresh} refreshing={refreshing}>
          {user?.isVerified ? <Badge label="✓ Verified employer" tone="green" /> : (
            <Banner tone="warn">{user?.verificationStatus === "pending" ? "Your verification is under review. You'll be able to publish jobs once it's approved." : "Verify your company to publish jobs. Upload your documents to get started."}</Banner>
          )}
          {!user?.isVerified && user?.verificationStatus !== "pending" ? <Button small title="Start verification" onPress={() => nav.navigate("Verification")} /> : null}
          <Row gap={10}>{stat("Active jobs", data.activeJobs)}{stat("Applications", data.applications)}{stat("Job views", data.views)}</Row>
          <Button title="Post a job" icon="add" onPress={() => nav.navigate("EmployerTabs", { screen: "PostJob" })} />
          <Row gap={10}>
            <Button style={{ flex: 1 }} small variant="soft" icon="people-outline" title="Recruitment" onPress={() => nav.navigate("RecruitmentHub")} />
            <Button style={{ flex: 1 }} small variant="soft" icon="card-outline" title="Payments" onPress={() => nav.navigate("PaymentHistory")} />
          </Row>
          <SectionTitle title="Active job posts" action="View all" onAction={() => nav.navigate("EmployerTabs", { screen: "JobPosts" })} />
          {data.jobs.length === 0 ? <EmptyState icon="briefcase-outline" title="No active jobs" message="Publish your first job to start receiving applications." /> : null}
          {data.jobs.map((j) => (
            <Card key={j.id} onPress={() => nav.navigate("JobManagement", { jobId: j.id })}>
              <Row style={{ justifyContent: "space-between" }}><T v="h3" style={{ flex: 1 }}>{j.title}</T><Badge label="Active" tone="green" /></Row>
              <T v="muted">{j.applicants} applicants • {j.views} views • {j.saves} saves</T>
              <Row><Button small variant="soft" title="Manage" onPress={() => nav.navigate("JobManagement", { jobId: j.id })} /><Button small variant="ghost" title="Edit" onPress={() => nav.navigate("JobForm", { jobId: j.id })} /></Row>
            </Card>
          ))}
          <SectionTitle title="Recent applications" />
          {data.recentApplications.length === 0 ? <T v="muted">No applications yet.</T> : null}
          {data.recentApplications.map((a) => (
            <Card key={a.id} onPress={() => nav.navigate("ApplicationDetail", { applicationId: a.id })}>
              <Row><Avatar uri={a.photoUrl} name={a.studentName} size={40} /><View style={{ flex: 1 }}><T v="h3">{a.studentName}</T><T v="muted">{a.jobTitle} • {timeAgo(a.createdAt)}</T></View><Badge label={a.status === "Submitted" ? "New" : a.status} tone={statusTone(a.status)} /></Row>
            </Card>
          ))}
        </Screen>
      )}
    </View>
  );
}
