import { Ionicons } from "@expo/vector-icons";
import { Badge, Banner, Button, Card, EmptyState, Row, Screen, T } from "@/components/ui";
import { CERTIFICATION_CATALOG } from "@/data/certifications";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { openUrl } from "@/utils";

export default function CertDetail({ route, navigation }: Props<"CertDetail">) {
  const { c } = useTheme();
  const x = CERTIFICATION_CATALOG.find((i) => i.id === route.params.catalogId);
  if (!x) return <EmptyState title="Certificate not found" />;
  return (
    <Screen footer={<>
      <Button title={x.actionLabel} icon="open-outline" onPress={() => openUrl(x.officialUrl)} />
      <Button variant="outline" title="Record this in my certifications" onPress={() => navigation.navigate("AddCertification", { catalogId: x.id })} />
      <T v="small" style={{ textAlign: "center" }}>You'll be redirected to the provider's site to enroll.</T>
    </>}>
      <T v="title">{x.title}</T>
      <T v="h3" color={c.green}>{x.provider}</T>
      <Row gap={6}><Badge label={x.type} tone="blue" /><Badge label={x.costLabel ?? "Check pricing"} tone="green" /></Row>
      <T v="body">{x.description}</T>
      <Card>
        <T v="h3">Skills you'll build</T>
        {x.skills.map((s) => <Row key={s}><Ionicons name="checkmark-circle" size={16} color={c.green} /><T v="body">{s}</T></Row>)}
      </Card>
      <Banner tone="warn">{x.note}</Banner>
    </Screen>
  );
}
