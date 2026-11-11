import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { Button, Chip, T } from "@/components/ui";
import { JOB_CATEGORIES, JOB_TYPES, WORK_MODES } from "@/data/constants";
import { useTheme } from "@/theme";
import { ANY, NO_FILTER, activeCount, type JobFilter } from "@/utils/jobFilters";

interface Props { visible: boolean; value: JobFilter; onApply: (f: JobFilter) => void; onClose: () => void }

function Section({ title, options, selected, onPick, color }: { title: string; options: readonly string[]; selected: string; onPick: (v: string) => void; color?: string }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label">{title}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {[ANY, ...options].map((o) => <Chip key={o} label={o === ANY ? "Any" : o} selected={selected === o} onPress={() => onPick(o)} color={color} />)}
      </View>
    </View>
  );
}

/** Bottom sheet with every job filter in one place: no sideways scrolling. Changes apply when "Show results" is tapped. */
export function JobFilterSheet({ visible, value, onApply, onClose }: Props) {
  const { c } = useTheme();
  const [draft, setDraft] = useState<JobFilter>(value);
  useEffect(() => { if (visible) setDraft(value); }, [visible, value]);
  const n = activeCount(draft);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" }}>
        <View style={{ backgroundColor: c.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28, maxHeight: "88%", gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Ionicons name="options" size={22} color={c.green} />
            <T v="h2" style={{ flex: 1 }}>Filter jobs</T>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close"><Ionicons name="close" size={24} color={c.textMuted} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ gap: 18, paddingBottom: 6 }} showsVerticalScrollIndicator={false}>
            <Section title="Job type" options={JOB_TYPES} selected={draft.type} onPick={(type) => setDraft({ ...draft, type })} />
            <Section title="Work mode" options={WORK_MODES} selected={draft.mode} onPick={(mode) => setDraft({ ...draft, mode })} color="#2563EB" />
            <Section title="Category" options={JOB_CATEGORIES} selected={draft.category} onPick={(category) => setDraft({ ...draft, category })} color="#0D9488" />
          </ScrollView>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}><Button title="Clear all" variant="soft" disabled={n === 0} onPress={() => setDraft(NO_FILTER)} /></View>
            <View style={{ flex: 2 }}><Button title={n ? `Show results (${n} filter${n > 1 ? "s" : ""})` : "Show results"} onPress={() => onApply(draft)} /></View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
