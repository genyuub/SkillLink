import { Ionicons } from "@expo/vector-icons";
import { Pressable, View } from "react-native";
import type { Job } from "@/api/types";
import { useTheme } from "@/theme";
import { kmLabel, salaryLabel, timeAgo } from "@/utils";
import { Badge, Card, IconBox, Row, T } from "./ui";
import { categoryColor } from "@/data/constants";

export default function JobCard({ job, onPress, onToggleSave }: { job: Job; onPress: () => void; onToggleSave?: () => void }) {
  const { c } = useTheme();
  return (
    <Card onPress={onPress} style={job.featured ? { borderColor: "#D97706", borderWidth: 1.5 } : undefined}>
      <Row style={{ alignItems: "flex-start" }}>
        <IconBox icon="briefcase-outline" color={categoryColor(job.category)} />
        <View style={{ flex: 1, gap: 2 }}>
          {job.featured ? <Badge label="FEATURED" tone="gold" /> : null}
          <T v="h3" numberOfLines={2}>{job.title}</T>
          <T v="muted" numberOfLines={1}>{job.company}</T>
        </View>
        {onToggleSave ? (
          <Pressable onPress={onToggleSave} hitSlop={10} accessibilityLabel={job.saved ? "Unsave job" : "Save job"}>
            <Ionicons name={job.saved ? "bookmark" : "bookmark-outline"} size={22} color={job.saved ? c.green : c.textFaint} />
          </Pressable>
        ) : null}
      </Row>
      <Row gap={14} style={{ flexWrap: "wrap" }}>
        <Meta icon="cash-outline" text={salaryLabel(job)} />
        <Meta icon="location-outline" text={job.workMode === "Remote" ? "Remote" : job.locationLabel || job.workMode} />
      </Row>
      <Row style={{ justifyContent: "space-between" }}>
        <Row gap={6}><Badge label={job.jobType} tone="gray" />{job.applied ? <Badge label="Applied" tone="green" /> : null}</Row>
        <T v="small">{job.distanceKm !== undefined ? kmLabel(job.distanceKm) : timeAgo(job.createdAt)}</T>
      </Row>
    </Card>
  );
}

function Meta({ icon, text }: { icon: React.ComponentProps<typeof Ionicons>["name"]; text: string }) {
  const { c } = useTheme();
  return <Row gap={4}><Ionicons name={icon} size={14} color={c.textFaint} /><T v="muted">{text}</T></Row>;
}
