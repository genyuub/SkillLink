import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Pressable } from "react-native";
import { api } from "@/api";
import { Banner, Button, ChipRow, Input, Row, Screen, T } from "@/components/ui";
import type { Props } from "@/navigation/types";
import { notify } from "@/utils";

export default function GiveFeedback({ navigation }: Props<"GiveFeedback">) {
  const [category, setCategory] = useState("General");
  const [rating, setRating] = useState(0);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (message.trim().length < 5) return notify("Add a few more words", "Tell us a little more so we can act on it.");
    setBusy(true);
    try { await api.feedback({ category, rating: rating || undefined, message: message.trim() }); notify("Thank you!", "Your feedback was sent to the SkillLink team."); navigation.goBack(); }
    catch (e) { notify("Couldn't send feedback", (e as Error).message); setBusy(false); }
  };
  return (
    <Screen keyboard footer={<Button title="Send feedback" onPress={submit} loading={busy} />}>
      <T v="label">Topic</T>
      <ChipRow options={["General", "Bug report", "Feature idea", "Jobs", "Payments"]} value={category} onChange={setCategory} />
      <T v="label">How's your experience?</T>
      <Row>{[1, 2, 3, 4, 5].map((n) => <Pressable key={n} onPress={() => setRating(n === rating ? 0 : n)} hitSlop={6}><Ionicons name={n <= rating ? "star" : "star-outline"} size={32} color="#F59E0B" /></Pressable>)}</Row>
      <Input label="Your feedback" value={message} onChangeText={setMessage} multiline maxLength={2000} placeholder="What's working? What could be better?" />
      <Banner>Your account is attached to this feedback so we can follow up if needed.</Banner>
    </Screen>
  );
}
