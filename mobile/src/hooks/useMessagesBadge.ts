import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "@/api";

/** Unread-message count for the tab badge; refreshed whenever a tab screen gains focus. */
export function useMessagesBadge() {
  const [count, setCount] = useState(0);
  useFocusEffect(useCallback(() => {
    api.conversations().then((r) => setCount(r.unreadTotal)).catch(() => {});
  }, []));
  return count;
}
