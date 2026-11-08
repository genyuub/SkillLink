import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { api } from "@/api";
import type { QuizAnswerResult, QuizQuestion } from "@/api/types";
import { Banner, Button, Loading, T } from "@/components/ui";
import { useTheme } from "@/theme";

interface Props {
  visible: boolean;
  fieldId: string;
  skillId: string;
  skillName: string;
  onClose: () => void;
  /** Called once the student answered correctly and taps Continue. */
  onPassed: (result: Extract<QuizAnswerResult, { correct: true }>) => void;
}

/** One-question knowledge check shown before a roadmap tile can be ticked. The server holds the answer and grades it. */
export function QuizModal({ visible, fieldId, skillId, skillName, onClose, onPassed }: Props) {
  const { c } = useTheme();
  const [question, setQuestion] = useState<QuizQuestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QuizAnswerResult | null>(null);

  const load = () => {
    setQuestion(null); setError(null); setSelected(null); setResult(null);
    api.roadmapQuestion(fieldId, skillId).then(setQuestion).catch((e: Error) => setError(e.message));
  };
  useEffect(() => { if (visible) load(); }, [visible, fieldId, skillId]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (selected === null) return;
    setBusy(true);
    try { setResult(await api.answerRoadmapQuestion(fieldId, skillId, selected)); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28, maxHeight: "88%", gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="help-circle" size={22} color={c.green} />
            <T v="h3" style={{ flex: 1 }}>Quick check: {skillName}</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={24} color={c.textMuted} /></Pressable>
          </View>

          <ScrollView contentContainerStyle={{ gap: 12 }}>
            {!question && !error ? <Loading /> : null}

            {error ? <><Banner tone="warn">{error}</Banner><Button title="Close" variant="soft" onPress={onClose} /></> : null}

            {question && !result && !error ? (
              <>
                <T v="body" style={{ fontWeight: "700" }}>{question.question}</T>
                {question.options.map((o) => {
                  const on = selected === o.id;
                  return (
                    <Pressable key={o.id} onPress={() => setSelected(o.id)} accessibilityRole="radio" accessibilityState={{ selected: on }}
                      style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 14, borderRadius: 14, borderWidth: 1.5, borderColor: on ? c.green : c.border, backgroundColor: on ? c.greenLight : c.surface }}>
                      <Ionicons name={on ? "radio-button-on" : "radio-button-off"} size={22} color={on ? c.green : c.textFaint} />
                      <T v="body" style={{ flex: 1 }}>{o.text}</T>
                    </Pressable>
                  );
                })}
                <Button title="Check answer" disabled={selected === null} loading={busy} onPress={submit} />
                <T v="small">Not sure? Close this, use the Resources link, and come back. A wrong answer pauses this skill for a couple of minutes.</T>
              </>
            ) : null}

            {result?.correct === true ? (
              <>
                <Banner tone="success">Correct! {result.explanation}</Banner>
                <Button title={result.certificate ? "Finish roadmap 🎓" : "Continue"} onPress={() => onPassed(result)} />
              </>
            ) : null}
            {result?.correct === false ? (
              <>
                <Banner tone="error">{result.message}</Banner>
                <Button title="Close" variant="soft" onPress={onClose} />
              </>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
