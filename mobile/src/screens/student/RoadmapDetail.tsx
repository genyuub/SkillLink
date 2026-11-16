import { Ionicons } from "@expo/vector-icons";
import { useLayoutEffect, useState } from "react";
import { Pressable, View } from "react-native";
import { api } from "@/api";
import { Banner, Button, Card, EmptyState, ErrorState, Loading, ProgressBar, Row, Screen, T } from "@/components/ui";
import { QuizModal } from "@/components/QuizModal";
import { CERTIFICATION_CATALOG } from "@/data/certifications";
import { getRoadmap, totalSkills } from "@/data/roadmaps";
import { useFetch } from "@/hooks/useFetch";
import type { QuizAnswerResult } from "@/api/types";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { confirm, notify, openUrl } from "@/utils";

export default function RoadmapDetail({ route, navigation }: Props<"RoadmapDetail">) {
  const { c } = useTheme();
  const field = getRoadmap(route.params.fieldId);
  const { data, loading, error, reload, setData } = useFetch(() => api.roadmapProgress(), []);
  const [tab, setTab] = useState<"roadmap" | "certs">("roadmap");
  const [open, setOpen] = useState<string | null>("Beginner");
  const [quiz, setQuiz] = useState<{ skillId: string; name: string } | null>(null);
  const followed = data?.followed.includes(route.params.fieldId) ?? false;

  const toggleFollow = async () => {
    if (!data) return;
    const next = !followed;
    setData({ ...data, followed: next ? [...data.followed, route.params.fieldId] : data.followed.filter((f) => f !== route.params.fieldId) });
    try { await api.followRoadmap(route.params.fieldId, next); } catch (e) { notify("Couldn't update", (e as Error).message); void reload(); }
  };
  useLayoutEffect(() => {
    if (field) navigation.setOptions({ title: field.title, headerRight: () => <Pressable onPress={toggleFollow} hitSlop={10}><Ionicons name={followed ? "bookmark" : "bookmark-outline"} size={22} color={c.green} /></Pressable> });
  });

  if (!field) return <EmptyState title="Roadmap not found" />;
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Unable to load progress"} onRetry={reload} />;

  const done = new Set(data.completed[field.id] ?? []);
  const pct = Math.round((done.size / totalSkills(field)) * 100);

  const toggle = async (skillId: string) => {
    const nowDone = !done.has(skillId);
    const list = nowDone ? [...done, skillId] : [...done].filter((s) => s !== skillId);
    setData({ ...data, completed: { ...data.completed, [field.id]: list }, followed: nowDone && !followed ? [...data.followed, field.id] : data.followed });
    try { await api.setRoadmapSkill(field.id, skillId, nowDone); } catch (e) { notify("Couldn't save progress", (e as Error).message); void reload(); }
  };

  // On quiz-gated roadmaps a tile is completed by passing its quick check; other roadmaps keep the plain tick.
  const gated = (data.quizFields ?? []).includes(field.id);
  const certCode = data.certificates?.[field.id];
  // Skills with a study video: the video has to be watched (at least 90%) before the quick check unlocks.
  const hasVideo = (id: string) => data.study !== undefined && `${field.id}/${id}` in data.study;
  const watched = (id: string) => data.study?.[`${field.id}/${id}`] === true;
  const openStudy = (skillId: string, name: string) => navigation.navigate("Study", { fieldId: field.id, skillId, skillName: name });
  const onTile = (skillId: string, name: string) => {
    if (!gated) return void toggle(skillId);
    if (done.has(skillId)) {
      confirm("Untick this skill?", "You'll need to pass the quick check again to complete it. Your certificate (if you have one) is not affected.", () => void toggle(skillId), "Untick");
    } else if (hasVideo(skillId) && !watched(skillId)) {
      confirm("Watch the video first", "This skill has a study video. Watch at least 90% of it to unlock the quick check. Skipping ahead doesn't count.", () => openStudy(skillId, name), "Open video");
    } else setQuiz({ skillId, name });
  };
  const onPassed = (result: Extract<QuizAnswerResult, { correct: true }>) => {
    const skillId = quiz?.skillId;
    setQuiz(null);
    if (!skillId) return;
    setData({
      ...data,
      completed: { ...data.completed, [field.id]: [...new Set([...done, skillId])] },
      followed: followed ? data.followed : [...data.followed, field.id],
      certificates: result.certificate ? { ...data.certificates, [field.id]: result.certificate.code } : data.certificates,
    });
    const earned = result.certificate;
    if (earned) confirm("Roadmap complete! 🎓", `You finished ${field.title}. Your certificate is ready.`, () => navigation.navigate("RoadmapCertificate", { code: earned.code }), "View certificate");
  };

  const certs = CERTIFICATION_CATALOG.filter((x) => field.certCategories.includes(x.category));

  return (
    <Screen footer={<Button title={`Find jobs in ${field.title}`} icon="briefcase-outline" onPress={() => navigation.navigate("StudentTabs", { screen: "Jobs", params: { category: field.jobCategory } })} />}>
      <Card>
        <Row style={{ justifyContent: "space-between" }}><T v="h3">Overall progress</T><T v="h3" color={field.color}>{pct}%</T></Row>
        <ProgressBar pct={pct} color={field.color} />
        <T v="small">{done.size} of {totalSkills(field)} skills completed</T>
        {gated && !certCode ? <T v="small">Tap a skill to take a 1-question quick check. Complete them all to earn a certificate.</T> : null}
      </Card>
      {certCode ? <><Banner tone="success">You've completed this roadmap and earned a certificate.</Banner><Button title="View my certificate" icon="ribbon-outline" variant="soft" onPress={() => navigation.navigate("RoadmapCertificate", { code: certCode })} /></> : null}
      <Row style={{ backgroundColor: c.surface2, borderRadius: 12, padding: 3 }}>
        {(["roadmap", "certs"] as const).map((t) => (
          <Pressable key={t} onPress={() => setTab(t)} style={{ flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: "center", backgroundColor: tab === t ? c.surface : "transparent" }}>
            <T v="h3" color={tab === t ? c.green : c.textFaint} style={{ fontSize: 13 }}>{t === "roadmap" ? "Roadmap" : "Certificates"}</T>
          </Pressable>
        ))}
      </Row>

      {tab === "roadmap" ? field.stages.map((stage) => {
        const count = stage.skills.filter((s) => done.has(s.id)).length;
        return (
          <Card key={stage.level}>
            <Pressable onPress={() => setOpen(open === stage.level ? null : stage.level)} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: stage.color }} />
              <T v="h3" style={{ flex: 1 }}>{stage.level}</T><T v="small">{count}/{stage.skills.length}</T>
              <Ionicons name={open === stage.level ? "chevron-up" : "chevron-down"} size={18} color={c.textFaint} />
            </Pressable>
            {open === stage.level ? stage.skills.map((s) => (
              <Row key={s.id} style={{ paddingVertical: 4 }}>
                <Pressable onPress={() => onTile(s.id, s.name)} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: done.has(s.id) }}>
                  <Ionicons name={done.has(s.id) ? "checkbox" : "square-outline"} size={24} color={done.has(s.id) ? c.green : c.textFaint} />
                </Pressable>
                <T v="body" style={[{ flex: 1 }, done.has(s.id) ? { textDecorationLine: "line-through", opacity: 0.6 } : null]}>{s.name}</T>
                {hasVideo(s.id)
                  ? <T v="small" color={c.green} style={{ fontWeight: "700" }} onPress={() => openStudy(s.id, s.name)}>{watched(s.id) ? "Watched ✓" : "▶ Watch"}</T>
                  : <T v="small" color={c.green} onPress={() => openUrl(`https://www.google.com/search?q=${encodeURIComponent(`learn ${s.name} ${field.title} tutorial`)}`)}>Resources</T>}
              </Row>
            )) : null}
          </Card>
        );
      }) : certs.length === 0 ? <EmptyState title="No certificates listed yet" /> : certs.map((x) => (
        <Card key={x.id} onPress={() => navigation.navigate("CertDetail", { catalogId: x.id })}>
          <T v="h3">{x.title}</T><T v="muted">{x.provider}</T><T v="small">{x.costLabel ?? "Check provider for pricing"}</T>
        </Card>
      ))}
      {quiz ? <QuizModal visible fieldId={field.id} skillId={quiz.skillId} skillName={quiz.name} onClose={() => setQuiz(null)} onPassed={onPassed} /> : null}
    </Screen>
  );
}
