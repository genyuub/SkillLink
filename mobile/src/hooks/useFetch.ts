import { useFocusEffect } from "@react-navigation/native";
import { useCallback, useRef, useState } from "react";

/**
 * Loads data when a screen gains focus (so lists are fresh after edits) and exposes pull-to-refresh.
 * Responses from an outdated request (e.g. after switching a filter tab quickly) are ignored, and switching
 * `deps` shows the loading state again instead of the previous tab's data.
 */
export function useFetch<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const alive = useRef(true);
  const latest = useRef(0);
  const lastRun = useRef<unknown>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);

  const load = useCallback(async (pull = false) => {
    const id = ++latest.current;
    if (pull) setRefreshing(true);
    else if (lastRun.current !== run) { setLoading(true); setData(null); }
    lastRun.current = run;
    try {
      const result = await run();
      if (alive.current && id === latest.current) { setData(result); setError(null); }
    } catch (e) {
      if (alive.current && id === latest.current) setError((e as Error).message);
    } finally {
      if (alive.current && id === latest.current) { setLoading(false); setRefreshing(false); }
    }
  }, [run]);

  useFocusEffect(useCallback(() => {
    alive.current = true;
    void load();
    return () => { alive.current = false; };
  }, [load]));

  return { data, setData, error, loading, refreshing, reload: () => load(false), refresh: () => load(true) };
}
