import { useEffect, useState } from "react";
import { View } from "react-native";
import { api } from "@/api";
import type { RecruitmentInput } from "@/api";
import { Avatar, Badge, Banner, Button, Card, Chip, ChipRow, EmptyState, ErrorState, Input, Loading, Row, Screen, SwitchRow, T, statusTone } from "@/components/ui";
import { COURSES, TAG_GROUPS, YEAR_LEVELS } from "@/data/constants";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { confirm, fmtDate, notify, peso } from "@/utils";

export function RecruitmentHub({ navigation }: Props<"RecruitmentHub">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.recruitmentRequests());
  const fee = useFetch(() => api.recruitmentFee());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data?.requests ?? [];
  return (
    <Screen onRefresh={refresh} refreshing={refreshing} footer={<Button title="New recruitment request" icon="add" onPress={() => navigation.navigate("RecruitmentForm")} />}>
      <Banner>Tell us who you need. After review and payment, SkillLink matches your requirements to students and invites them to express interest. {fee.data ? `Fee: ${peso(fee.data.perCandidate)} per candidate needed.` : ""}</Banner>
      {list.length === 0 ? <EmptyState icon="people-outline" title="No requests yet" message="Create a request to be matched with student talent." /> : null}
      {list.map((r) => (
        <Card key={r.id} onPress={() => navigation.navigate("RecruitmentDetail", { id: r.id })}>
          <Row style={{ justifyContent: "space-between" }}><T v="h3" style={{ flex: 1 }}>{r.jobPosition}</T><Badge label={r.status} tone={statusTone(r.status)} /></Row>
          <T v="muted">{r.candidatesNeeded} candidate{r.candidatesNeeded > 1 ? "s" : ""} • {peso(r.commissionAmount)} • {fmtDate(r.createdAt)}</T>
          {r.matched !== undefined && r.matched > 0 ? <T v="small">{r.interested} interested of {r.matched} matched</T> : null}
        </Card>
      ))}
    </Screen>
  );
}

export function RecruitmentForm({ navigation }: Props<"RecruitmentForm">) {
  const fee = useFetch(() => api.recruitmentFee());
  const [f, setF] = useState<RecruitmentInput>({ jobPosition: "", candidatesNeeded: 1, requiredSkills: [], requirements: "", preferredCourse: "", preferredYearLevel: "", workType: "Freelance", jobType: "Student-friendly", availability: "Flexible", experienceLevel: "Beginner / Student-friendly", projectType: "Remote", estimatedCommitment: "Part-time", certificationsRequired: [], portfolioRequired: false, termsAccepted: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setError(null); }, [f]);
  const set = <K extends keyof RecruitmentInput>(k: K) => (v: RecruitmentInput[K]) => setF((p) => ({ ...p, [k]: v }));
  const toggleSkill = (s: string) => set("requiredSkills")(f.requiredSkills.includes(s) ? f.requiredSkills.filter((x) => x !== s) : [...f.requiredSkills, s]);
  const total = (fee.data?.perCandidate ?? 0) * f.candidatesNeeded;

  const submit = async () => {
    setBusy(true);
    try { const r = await api.createRecruitmentRequest(f); notify("Request submitted", "We'll review it and notify you when it's ready for payment."); navigation.replace("RecruitmentDetail", { id: r.request.id }); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  };
  return (
    <Screen keyboard footer={<Button title="Submit request" onPress={submit} loading={busy} />}>
      <Input label="Position to recruit for" value={f.jobPosition} onChangeText={set("jobPosition")} placeholder="e.g. Technical Writing assistant" />
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}><Input label="Candidates needed" value={String(f.candidatesNeeded)} onChangeText={(t) => set("candidatesNeeded")(Math.max(1, Math.min(50, Number(t.replace(/\D/g, "")) || 1)))} keyboardType="number-pad" /></View>
        <T v="h3" style={{ marginBottom: 14 }}>{peso(total)}</T>
      </Row>
      <T v="label">Required skills</T>
      {f.requiredSkills.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{f.requiredSkills.map((s) => <Chip key={s} label={s} selected onRemove={() => toggleSkill(s)} />)}</View> : null}
      {TAG_GROUPS.map((g) => <View key={g.cat} style={{ gap: 6 }}><T v="small">{g.cat}</T><View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>{g.tags.map((t) => <Chip key={t} label={t} selected={f.requiredSkills.includes(t)} onPress={() => toggleSkill(t)} />)}</View></View>)}
      <View style={{ gap: 6 }}><T v="label">Preferred course (optional)</T><ChipRow options={COURSES.filter((c) => c.eligible).map((c) => c.value)} value={f.preferredCourse} onChange={(v) => set("preferredCourse")(f.preferredCourse === v ? "" : v)} /></View>
      <View style={{ gap: 6 }}><T v="label">Preferred year level (optional)</T><ChipRow options={YEAR_LEVELS} value={f.preferredYearLevel} onChange={(v) => set("preferredYearLevel")(f.preferredYearLevel === v ? "" : v)} /></View>
      <View style={{ gap: 6 }}><T v="label">Work type</T><ChipRow options={["Freelance", "Internship", "Part-time", "Full-time"]} value={f.workType} onChange={set("workType")} /></View>
      <View style={{ gap: 6 }}><T v="label">Setup</T><ChipRow options={["Remote", "On-site", "Hybrid"]} value={f.projectType} onChange={set("projectType")} /></View>
      <View style={{ gap: 6 }}><T v="label">Commitment</T><ChipRow options={["Part-time", "Full-time", "Project-based"]} value={f.estimatedCommitment} onChange={set("estimatedCommitment")} /></View>
      <SwitchRow label="Portfolio required" value={f.portfolioRequired} onChange={set("portfolioRequired")} />
      <Input label="Other requirements" value={f.requirements} onChangeText={set("requirements")} multiline maxLength={2000} />
      <SwitchRow label="I accept the recruitment service terms" description="The fee is due after SkillLink approves your request. Prices are set by SkillLink." value={f.termsAccepted} onChange={set("termsAccepted")} />
      {error ? <Banner tone="error">{error}</Banner> : null}
    </Screen>
  );
}

export function RecruitmentDetail({ route, navigation }: Props<"RecruitmentDetail">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.recruitmentRequest(route.params.id), [route.params.id]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Not found"} onRetry={reload} />;
  const { request: r, candidates } = data;
  const payable = r.status === "Approved - Payment Required" || r.status === "Payment Failed" || r.status === "Payment Processing";
  const cancellable = ["Pending Review", "Under Review", "Approved - Payment Required", "Payment Failed"].includes(r.status);
  const message = async (id: string, name: string) => { try { const c = await api.startConversation(id); navigation.navigate("Chat", { conversationId: c.id, title: name }); } catch (e) { notify("Couldn't open chat", (e as Error).message); } };
  const cancel = () => confirm("Cancel this request?", "You won't be charged.", async () => { try { await api.cancelRecruitmentRequest(r.id); void reload(); } catch (e) { notify("Couldn't cancel", (e as Error).message); } }, "Cancel request", true);
  const contact = async (opportunityId: string) => { try { await api.contactCandidate(r.id, opportunityId); void reload(); } catch (e) { notify("Couldn't update", (e as Error).message); } };
  const hire = (opportunityId: string, name: string) => confirm(`Hire ${name}?`, "They'll be notified that they were selected for this position.", async () => {
    try { await api.hireCandidate(r.id, opportunityId); void reload(); } catch (e) { notify("Couldn't hire", (e as Error).message); }
  }, "Hire", false);
  const hired = candidates.filter((cd) => cd.status === "Completed").length;

  return (
    <Screen onRefresh={refresh} refreshing={refreshing} footer={payable ? <Button title={`Pay ${peso(r.commissionAmount)}`} icon="card-outline" onPress={() => navigation.navigate("Checkout", { purpose: "recruitment", recruitmentRequestId: r.id, label: r.jobPosition, amount: r.commissionAmount })} /> : undefined}>
      <T v="title">{r.jobPosition}</T>
      <Row gap={8}><Badge label={r.status} tone={statusTone(r.status)} /><T v="muted">{r.candidatesNeeded} candidate{r.candidatesNeeded > 1 ? "s" : ""} • {peso(r.commissionAmount)}</T></Row>
      {r.status === "Pending Review" ? <Banner>Your request is waiting for review. You'll be able to pay once it's approved.</Banner> : null}
      {r.status === "Declined" ? <Banner tone="error">{r.adminNote || "This request was declined."}</Banner> : null}
      {payable && r.adminNote ? <Banner>{r.adminNote}</Banner> : null}
      {r.status === "Payment Processing" ? <Banner>A payment is in progress. If you closed the payment page, tap Pay to start again — we'll check the earlier attempt first so you aren't charged twice.</Banner> : null}
      {r.status === "Payment Failed" ? <Banner tone="error">Your last payment didn't go through. You can try again.</Banner> : null}
      <Card>
        <T v="h3">Requirements</T>
        <T v="body">Skills: {r.requiredSkills.join(", ")}</T>
        {r.preferredCourse ? <T v="body">Course: {r.preferredCourse}</T> : null}
        {r.preferredYearLevel ? <T v="body">Year level: {r.preferredYearLevel}</T> : null}
        <T v="body">{r.workType} • {r.projectType} • {r.estimatedCommitment}</T>
        {r.requirements ? <T v="body">{r.requirements}</T> : null}
      </Card>
      {["Recruitment In Progress", "Recruitment Completed"].includes(r.status) ? (<>
        <T v="h3">Interested candidates ({candidates.length})</T>
        <T v="muted">{hired} of {r.candidatesNeeded} position{r.candidatesNeeded > 1 ? "s" : ""} filled</T>
        {candidates.length === 0 ? <T v="muted">No students have responded yet. {r.matched ? `${r.matched} students were matched.` : ""}</T> : null}
        {candidates.map((cd) => (
          <Card key={cd.opportunityId}>
            <Row><Avatar uri={cd.student.photoUrl} name={cd.student.fullName} /><View style={{ flex: 1 }}><T v="h3">{cd.student.fullName}</T><T v="muted">{cd.student.course} • {cd.matchScore}% match</T></View><Badge label={cd.status === "Completed" ? "Hired" : cd.status === "Employer Contacted" ? "Contacted" : "Interested"} tone={cd.status === "Completed" ? "green" : cd.status === "Employer Contacted" ? "blue" : "gold"} /></Row>
            <T v="small">Skills: {cd.student.skills.join(", ")}</T>
            <Row style={{ flexWrap: "wrap" }}>
              <Button small variant="soft" icon="chatbubble-outline" title="Message" onPress={() => message(cd.student.id, cd.student.fullName)} />
              {cd.status === "Interested" ? <Button small variant="soft" icon="checkmark-outline" title="Mark contacted" onPress={() => contact(cd.opportunityId)} /> : null}
              {cd.status !== "Completed" ? <Button small icon="checkmark-done-outline" title="Hire" onPress={() => hire(cd.opportunityId, cd.student.fullName)} /> : null}
            </Row>
          </Card>
        ))}
      </>) : null}
      {cancellable ? <Button variant="ghost" title="Cancel request" onPress={cancel} /> : null}
    </Screen>
  );
}
