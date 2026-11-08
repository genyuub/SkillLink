import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable } from "react-native";
import { Badge, Banner, Button, Card, Row, Screen, T } from "@/components/ui";
import { FEATURED_TIERS } from "@/data/constants";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { peso } from "@/utils";

export default function FeaturedUpgrade({ route, navigation }: Props<"FeaturedUpgrade">) {
  const { c } = useTheme();
  const [days, setDays] = useState<number>(7);
  const tier = FEATURED_TIERS.find((t) => t.days === days)!;
  return (
    <Screen footer={<Button title={`Continue — ${peso(tier.price)}`} onPress={() => navigation.navigate("Checkout", { purpose: "featured", jobId: route.params.jobId, days, label: `Featured job — ${days} days`, amount: tier.price })} />}>
      <T v="title">Make your job stand out</T>
      <Card style={{ backgroundColor: c.greenLight }}>{["Top placement in the job feed", "Highlighted FEATURED badge", "More views and applicants"].map((b) => <Row key={b}><Ionicons name="checkmark-circle" size={18} color={c.green} /><T v="body">{b}</T></Row>)}</Card>
      {FEATURED_TIERS.map((t) => (
        <Pressable key={t.days} onPress={() => setDays(t.days)}>
          <Card style={days === t.days ? { borderColor: c.green, borderWidth: 2 } : undefined}>
            <Row><Ionicons name={days === t.days ? "radio-button-on" : "radio-button-off"} size={20} color={c.green} /><T v="h3" style={{ flex: 1 }}>{t.days} days</T>{t.label ? <Badge label={t.label} tone="gold" /> : null}<T v="h3">{peso(t.price)}</T></Row>
          </Card>
        </Pressable>
      ))}
      <Banner>If you feature a job that's already featured, the new days are added to the end of the current period.</Banner>
    </Screen>
  );
}
