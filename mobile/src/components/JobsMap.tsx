import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import type { Job } from "@/api/types";
import { API_URL } from "@/config";
import { useTheme } from "@/theme";
import { mapHtml, setDataScript, setSelectedScript } from "@/utils/mapHtml";

type Coords = { latitude: number; longitude: number };
interface Props {
  center: Coords;
  me: Coords | null;
  radiusKm: number;
  jobs: Job[];
  selectedId: string | null;
  /** id of the tapped job, or null when the empty map was tapped. */
  onSelect: (id: string | null) => void;
  /** Called when the map tiles/library could not load (offline). */
  onUnavailable?: () => void;
}

/** Live map of nearby jobs using OpenStreetMap tiles (no API key). Tapping a pin selects the job. */
export function JobsMap({ center, me, radiusKm, jobs, selectedId, onSelect, onUnavailable }: Props) {
  const { isDark } = useTheme();
  const web = useRef<WebView>(null);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => mapHtml({ dark: isDark }), [isDark]); // a theme change reloads the page; data is re-sent when it reports ready
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const mappable = useMemo(() => jobs.filter((j) => j.lat !== null && j.lng !== null).map((j) => ({ id: j.id, lat: j.lat as number, lng: j.lng as number })), [jobs]);

  // New centre, radius or results → redraw and re-fit. Selection changes only restyle the pins.
  useEffect(() => {
    if (!ready) return;
    web.current?.injectJavaScript(setDataScript({ center: { lat: center.latitude, lng: center.longitude }, me: me ? { lat: me.latitude, lng: me.longitude } : null, radiusKm, jobs: mappable, selectedId: null, fit: true }));
  }, [ready, center, me, radiusKm, mappable]);

  useEffect(() => { if (ready) web.current?.injectJavaScript(setSelectedScript(selectedId)); }, [ready, selectedId]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as { type: string; id?: string };
      if (m.type === "ready") setReady(true);
      else if (m.type === "select" && m.id) onSelectRef.current(m.id);
      else if (m.type === "deselect") onSelectRef.current(null);
      else if (m.type === "error") onUnavailable?.();
    } catch { /* ignore malformed messages */ }
  }, [onUnavailable]);

  return (
    <View style={{ flex: 1 }}>
      <WebView
        key={isDark ? "dark" : "light"}
        ref={web}
        originWhitelist={["*"]}
        source={{ html, baseUrl: API_URL || "https://skilllink.app" }} // a real base URL gives the tile server a Referer
        onMessage={onMessage}
        onLoadStart={() => setReady(false)}
        javaScriptEnabled
        domStorageEnabled={false}
        setSupportMultipleWindows={false}
        // The page only ever needs the map library and tiles: refuse to navigate anywhere else (e.g. a tapped attribution link opens nothing inside the app).
        onShouldStartLoadWithRequest={(req) => req.url === "about:blank" || req.url.startsWith(API_URL || "https://skilllink.app") || req.url.startsWith("data:")}
        style={{ flex: 1, backgroundColor: isDark ? "#101614" : "#e9efe9" }}
      />
    </View>
  );
}
