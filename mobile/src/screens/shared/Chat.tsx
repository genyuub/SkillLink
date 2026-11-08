import { Ionicons } from "@expo/vector-icons";
import { useCallback, useEffect, useRef, useState } from "react";
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { api } from "@/api";
import type { Message } from "@/api/types";
import { T } from "@/components/ui";
import { useAuth } from "@/context/AuthContext";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { notify, timeAgo } from "@/utils";

export default function Chat({ route }: Props<"Chat">) {
  const { user } = useAuth();
  const { c } = useTheme();
  const id = route.params.conversationId;
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const last = useRef(0);
  const list = useRef<FlatList<Message>>(null);

  const poll = useCallback(async () => {
    try {
      const r = await api.messages(id, last.current);
      if (r.messages.length) { last.current = r.messages[r.messages.length - 1].id; setMessages((p) => [...p, ...r.messages.filter((m) => !p.some((x) => x.id === m.id))]); }
    } catch { /* transient network errors are retried on the next tick */ }
  }, [id]);

  useEffect(() => { void poll(); const t = setInterval(poll, 4000); return () => clearInterval(t); }, [poll]);
  useEffect(() => { setTimeout(() => list.current?.scrollToEnd({ animated: true }), 50); }, [messages.length]);

  const send = async () => {
    const body = text.trim();
    if (!body) return;
    setSending(true);
    try { const r = await api.sendMessage(id, body); setText(""); last.current = Math.max(last.current, r.message.id); setMessages((p) => (p.some((x) => x.id === r.message.id) ? p : [...p, r.message])); }
    catch (e) { notify("Message not sent", (e as Error).message); } finally { setSending(false); }
  };

  return (
    <SafeAreaView edges={["bottom"]} style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={90}>
        <FlatList ref={list} data={messages} keyExtractor={(m) => String(m.id)} contentContainerStyle={{ padding: 14, gap: 8 }}
          ListEmptyComponent={<T v="muted" style={{ textAlign: "center", marginTop: 40 }}>Say hello 👋</T>}
          renderItem={({ item }) => {
            const mine = item.senderId === user?.id;
            return (
              <View style={{ alignSelf: mine ? "flex-end" : "flex-start", maxWidth: "80%", backgroundColor: mine ? c.green : c.surface, borderRadius: 16, borderWidth: mine ? 0 : 1, borderColor: c.border, padding: 10, gap: 2 }}>
                <T v="body" color={mine ? c.onGreen : c.text}>{item.body}</T>
                <T v="small" color={mine ? c.onGreen : c.textFaint} style={{ opacity: 0.8, alignSelf: "flex-end" }}>{timeAgo(item.createdAt)}</T>
              </View>
            );
          }} />
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10, borderTopWidth: 1, borderTopColor: c.border, backgroundColor: c.surface }}>
          <TextInput value={text} onChangeText={setText} placeholder="Write a message…" placeholderTextColor={c.textFaint} multiline maxLength={2000}
            style={{ flex: 1, maxHeight: 110, backgroundColor: c.input, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10, color: c.text, borderWidth: 1, borderColor: c.border }} />
          <Pressable onPress={send} disabled={sending || !text.trim()} style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: c.green, alignItems: "center", justifyContent: "center", opacity: sending || !text.trim() ? 0.5 : 1 }} accessibilityLabel="Send message">
            <Ionicons name="send" size={18} color={c.onGreen} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
