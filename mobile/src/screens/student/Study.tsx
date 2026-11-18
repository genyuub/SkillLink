import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { api } from "@/api";
import type { StudyInfo, StudyVideo } from "@/api/types";
import { Banner, Button, Card, EmptyState, ErrorState, Loading, ProgressBar, Screen, T } from "@/components/ui";
import { API_URL } from "@/config";
import { useFetch } from "@/hooks/useFetch";
import type { Props } from "@/navigation/types";
import { useTheme } from "@/theme";
import { openUrl } from "@/utils";
import { describePlayerError, formatClock } from "@/utils/studyFormat";
import { studyPlayerHtml, type PlayerMessage } from "@/utils/studyPlayerHtml";

// YouTube will not play an embedded video for a page without a proper https address, so a local http server address is never used here.
const ORIGIN = API_URL.startsWith("https://") ? API_URL : "https://skilllink.app";

export default function Study({ route, navigation }: Props<"Study">) {
  const { fieldId, skillId, skillName } = route.params;
  const { c, isDark } = useTheme();
  const { data, loading, error, reload, setData } = useFetch(() => api.studyInfo(fieldId, skillId), [fieldId, skillId]);
  const [index, setIndex] = useState(0);
  const [playerError, setPlayerError] = useState<number | string | null>(null);
  const [attempt, setAttempt] = useState(0); // bumping this rebuilds the player (the Try again button)
  const queue = useRef<Promise<unknown>>(Promise.resolve()); // reports are sent one at a time, in order
  const dataRef = useRef<StudyInfo | null>(null);
  dataRef.current = data;

  const video: StudyVideo | undefined = data?.videos[index];
  const videoId = video?.youtubeId;
  // The page is built once per video (not on every progress update), so playback is never interrupted.
  const html = useMemo(() => (video ? studyPlayerHtml({ videoId: video.youtubeId, startSeconds: video.startSeconds, endSeconds: video.endSeconds, resumeSeconds: video.lastPosition, dark: isDark, origin: ORIGIN }) : ""),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [videoId, isDark]);

  useEffect(() => { setPlayerError(null); }, [videoId]);

  const report = useCallback((m: Extract<PlayerMessage, { type: "tick" }>) => {
    if (!videoId) return;
    queue.current = queue.current.then(async () => {
      try {
        const r = await api.reportWatch(fieldId, skillId, { videoId, deltaSeconds: m.deltaSeconds, position: m.position, duration: m.duration });
        const current = dataRef.current;
        if (!current) return;
        setData({ ...current, allCompleted: r.allCompleted, videos: current.videos.map((v) => (v.youtubeId === r.youtubeId ? { ...v, watchedSeconds: r.watchedSeconds, durationSeconds: r.durationSeconds, percent: r.percent, completed: r.completed, lastPosition: m.position } : v)) });
      } catch { /* a missed report is fine: the next one carries on, and the server never counts more than the clock allows */ }
    });
  }, [fieldId, skillId, videoId, setData]);

  const onMessage = useCallback((e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data) as PlayerMessage;
      if (m.type === "tick") report(m);
      else if (m.type === "error") setPlayerError(m.code);
    } catch { /* ignore malformed messages */ }
  }, [report]);

  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error ?? "Couldn't load the study video"} onRetry={reload} />;
  if (!video) {
    return (
      <Screen>
        <EmptyState icon="videocam-off-outline" title="No study video for this skill yet" message="Use a web search to find a course, or come back later." action="Search the web" onAction={() => openUrl(`https://www.google.com/search?q=${encodeURIComponent(`learn ${skillName} tutorial`)}`)} />
      </Screen>
    );
  }

  const need = data.requiredPercent;
  const shown = video.durationSeconds > 0 ? `${formatClock(video.watchedSeconds)} of ${formatClock(video.durationSeconds)} watched (${video.percent}%)` : "Press play. Progress starts counting as you watch.";

  return (
    <Screen>
      <T v="h2">{skillName}</T>
      {video.completed ? null : <Banner>Watch at least {need}% of the video to unlock the quick check. Skipping ahead doesn't count.</Banner>}

      {playerError === null ? (
        <View style={{ aspectRatio: 16 / 9, borderRadius: 14, overflow: "hidden", backgroundColor: "#000" }}>
          <WebView
            key={`${videoId}-${attempt}`}
            originWhitelist={["*"]}
            source={{ html, baseUrl: ORIGIN }}
            onMessage={onMessage}
            javaScriptEnabled
            domStorageEnabled
            thirdPartyCookiesEnabled
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            mediaPlaybackRequiresUserAction={false}
            setSupportMultipleWindows={false}
            // Only the page itself and YouTube may load here; anything else is refused.
            onShouldStartLoadWithRequest={(req) => /^(about:blank|data:)/.test(req.url) || req.url.startsWith(ORIGIN) || /^https:\/\/(www\.)?youtube(-nocookie)?\.com\//.test(req.url)}
            style={{ flex: 1, backgroundColor: "#000" }}
          />
        </View>
      ) : (
        <View style={{ gap: 8 }}>
          <Banner tone="warn">{describePlayerError(playerError).message} You can still open it on YouTube, but watching there is not counted.</Banner>
          <T v="small">Error code: {String(playerError)}</T>
          {describePlayerError(playerError).canRetry ? <Button title="Try again" variant="soft" onPress={() => { setPlayerError(null); setAttempt((a) => a + 1); }} /> : null}
        </View>
      )}

      <Card>
        <T v="h3">{video.title}</T>
        {video.channel ? <T v="muted">{video.channel}</T> : null}
        <ProgressBar pct={video.percent} color={video.completed ? c.green : "#2563EB"} />
        <T v="small">{shown}</T>
        {video.startSeconds !== null || video.endSeconds !== null ? <T v="small">Watch from {formatClock(video.startSeconds ?? 0)}{video.endSeconds !== null ? ` to ${formatClock(video.endSeconds)}` : ""}.</T> : null}
      </Card>

      {data.videos.length > 1 ? (
        <View style={{ gap: 8 }}>
          <T v="label">Videos for this skill</T>
          {data.videos.map((v, i) => (
            <Pressable key={v.youtubeId} onPress={() => setIndex(i)} style={{ padding: 12, borderRadius: 12, borderWidth: 1.5, borderColor: i === index ? c.green : c.border, backgroundColor: c.surface }}>
              <T v="body" style={{ fontWeight: "700" }}>{v.completed ? "✓ " : ""}{v.title}</T>
              <T v="small">{v.percent}% watched</T>
            </Pressable>
          ))}
        </View>
      ) : null}

      {data.allCompleted ? (
        <>
          <Banner tone="success">You've watched it all. Go back to the roadmap and tap this skill to take the quick check.</Banner>
          <Button title="Back to roadmap" onPress={() => navigation.goBack()} />
        </>
      ) : null}
      <Pressable onPress={() => openUrl(video.url)} hitSlop={8} style={{ alignItems: "center", paddingVertical: 6 }}><T v="small" color={c.green}>Open on YouTube (not counted)</T></Pressable>
    </Screen>
  );
}
