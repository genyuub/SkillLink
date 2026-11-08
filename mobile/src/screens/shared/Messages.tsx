import { useNavigation } from "@react-navigation/native";
import { FlatList, Pressable, RefreshControl, View } from "react-native";
import { api } from "@/api";
import { Avatar, EmptyState, ErrorState, Loading, Row, T, TabHeader } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Nav } from "@/navigation/types";
import { useTheme } from "@/theme";
import { timeAgo } from "@/utils";

export default function Messages() {
  const nav = useNavigation<Nav>();
  const { c } = useTheme();
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.conversations());
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <TabHeader title="Messages" />
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : (
        <FlatList data={data?.conversations ?? []} keyExtractor={(x) => x.id} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.green} />}
          ListEmptyComponent={<EmptyState icon="chatbubbles-outline" title="No conversations yet" message="Once you apply to a job, are shortlisted, or match with an employer, you can chat here." />}
          renderItem={({ item }) => (
            <Pressable onPress={() => nav.navigate("Chat", { conversationId: item.id, title: item.otherName })} style={{ backgroundColor: c.surface, borderBottomWidth: 1, borderBottomColor: c.border, padding: 14 }}>
              <Row>
                <Avatar uri={item.photoUrl} name={item.otherName} />
                <View style={{ flex: 1 }}>
                  <Row style={{ justifyContent: "space-between" }}><T v="h3" numberOfLines={1} style={{ flex: 1 }}>{item.otherName}</T><T v="small">{timeAgo(item.lastAt)}</T></Row>
                  <Row style={{ justifyContent: "space-between" }}>
                    <T v="muted" numberOfLines={1} style={{ flex: 1, fontWeight: item.unread ? "800" : "400" }}>{item.lastMessage || item.otherSubtitle}</T>
                    {item.unread ? <View style={{ backgroundColor: c.green, borderRadius: 10, minWidth: 20, height: 20, alignItems: "center", justifyContent: "center", paddingHorizontal: 5 }}><T v="small" color={c.onGreen} style={{ fontWeight: "800" }}>{item.unread}</T></View> : null}
                  </Row>
                </View>
              </Row>
            </Pressable>
          )} />
      )}
    </View>
  );
}
