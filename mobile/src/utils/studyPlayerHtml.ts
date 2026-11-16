// A page that plays one YouTube video with YouTube's official player and counts only the seconds that REALLY played.
// Pure (no React Native imports) so the page and its counting logic can be tested.
export interface PlayerConfig {
  videoId: string;
  startSeconds: number | null;
  endSeconds: number | null;
  /** Where the student stopped last time. */
  resumeSeconds: number;
  dark: boolean;
  /** The page's own origin (YouTube checks it before it will play an embedded video). */
  origin: string;
}

/** Messages the page sends to the app (as JSON). */
export type PlayerMessage =
  | { type: "ready" }
  | { type: "state"; state: number }
  | { type: "tick"; deltaSeconds: number; position: number; duration: number }
  | { type: "error"; code: number | string };

const REPORT_EVERY_SECONDS = 10;

export function studyPlayerHtml(cfg: PlayerConfig): string {
  const config = JSON.stringify(cfg).replace(/</g, "\\u003c"); // a value can never close the script tag
  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
<style>
  html, body { height: 100%; margin: 0; background: #000; overflow: hidden; }
  #player { position: absolute; inset: 0; width: 100%; height: 100%; }
  #fail { display: none; position: absolute; inset: 0; z-index: 10; align-items: center; justify-content: center; text-align: center; padding: 20px;
          font: 14px/1.4 system-ui, sans-serif; color: ${cfg.dark ? "#d7e3dc" : "#e5e7eb"}; background: #111; }
</style></head>
<body><div id="player"></div><div id="fail">The video couldn't load here. Check your internet connection, or use "Open on YouTube" below the player.</div>
<script>
var CFG = ${config};
var REPORT_EVERY = ${REPORT_EVERY_SECONDS};
var PLAYING = 1;
var post = function (o) { if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(o)); };
var player = null, state = -1, pending = 0, lastPos = 0, lastTs = 0, sinceReport = 0;

function fail(code) { document.getElementById("fail").style.display = "flex"; post({ type: "error", code: code }); }

// Tell the app how many seconds really played since the last report.
function flush() {
  if (!player || !player.getCurrentTime) return;
  var d = Math.floor(pending);
  if (d <= 0) return;
  pending -= d; sinceReport = 0;
  post({ type: "tick", deltaSeconds: d, position: Math.floor(player.getCurrentTime()), duration: Math.floor(player.getDuration() || 0) });
}
window.flush = flush;

// Once a second while playing: count the media time that advanced naturally. A jump (the student dragged the bar) is NOT counted.
function sample() {
  if (!player || state !== PLAYING) return;
  var now = Date.now(), dt = (now - lastTs) / 1000;
  var pos = player.getCurrentTime(), rate = player.getPlaybackRate ? (player.getPlaybackRate() || 1) : 1;
  var advanced = pos - lastPos;
  if (advanced >= 0 && advanced <= dt * rate + 1.5) pending += advanced;
  lastPos = pos; lastTs = now; sinceReport += dt;
  if (sinceReport >= REPORT_EVERY) flush();
}
setInterval(sample, 1000);

function onYouTubeIframeAPIReady() {
  var startAt = Math.max(CFG.startSeconds || 0, CFG.resumeSeconds || 0);
  if (CFG.endSeconds && startAt >= CFG.endSeconds - 5) startAt = CFG.startSeconds || 0; // finished before: start the part again
  var vars = { playsinline: 1, rel: 0, modestbranding: 1, controls: 1, enablejsapi: 1, origin: CFG.origin, start: Math.floor(startAt) };
  if (CFG.endSeconds) vars.end = Math.floor(CFG.endSeconds);
  player = new YT.Player("player", {
    width: "100%", height: "100%", videoId: CFG.videoId, playerVars: vars,
    events: {
      onReady: function () { post({ type: "ready" }); },
      onStateChange: function (e) {
        sample(); // count the last stretch before the state changes
        state = e.data;
        if (state === PLAYING) { lastPos = player.getCurrentTime(); lastTs = Date.now(); } else { flush(); }
        post({ type: "state", state: state });
      },
      onError: function (e) { fail(e.data); }
    }
  });
}
document.addEventListener("visibilitychange", function () { if (document.hidden) { sample(); flush(); } });
window.addEventListener("pagehide", function () { sample(); flush(); });
setTimeout(function () { if (!player) fail("load"); }, 12000); // the YouTube script never loaded (offline)
</script>
<script src="https://www.youtube.com/iframe_api" onerror="fail('load')"></script>
</body></html>`;
}
