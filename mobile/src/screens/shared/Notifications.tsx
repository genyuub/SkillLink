import { View } from "react-native";
import { api } from "@/api";
import type { AppNotification } from "@/api/types";
import { Badge, Button, Card, EmptyState, ErrorState, Loading, Row, Screen, T } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { notify, timeAgo } from "@/utils";

export default function Notifications({ navigation }: Props<"Notifications">) {
  const { data, loading, error, reload, refresh, refreshing } = useFetch(() => api.notifications());
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const list = data?.notifications ?? [];

  const open = async (n: AppNotification) => {
    if (!n.read) {
      try { await api.markNotificationRead(n.id); } catch { /* the list is still readable; try again on refresh */ }
    }
    if (n.meta.opportunityId) { navigation.navigate("OpportunityDetail", { id: n.meta.opportunityId }); return; }
    if (n.meta.applicationId) { navigation.navigate("MyApplications"); return; }
    void reload();
  };

  const readAll = async () => {
    try { await api.markAllNotificationsRead(); void reload(); } catch (e) { notify("Couldn't update", (e as Error).message); }
  };

  return (
    <Screen onRefresh={refresh} refreshing={refreshing} footer={data?.unread ? <Button variant="soft" title="Mark all as read" onPress={readAll} /> : undefined}>
      {list.length === 0 ? <EmptyState icon="notifications-outline" title="No notifications yet" message="Application updates and recruitment news will appear here." /> : null}
      {list.map((n) => (
        <Card key={n.id} onPress={() => open(n)}>
          <Row style={{ justifyContent: "space-between" }}>
            <T v="h3" style={{ flex: 1 }}>{n.title}</T>
            {n.read ? null : <Badge label="New" tone="green" />}
          </Row>
          {n.body ? <T v="body">{n.body}</T> : null}
          <T v="muted">{timeAgo(n.createdAt)}</T>
        </Card>
      ))}
    </Screen>
  );
}
