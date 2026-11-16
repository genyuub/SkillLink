// Asks YouTube's public oEmbed endpoint (no key needed) whether a video exists and may be played inside an app.
//   200 = fine (also returns the real title and channel)   401 = the owner disabled embedding
//   403/404 = private, removed or never existed             anything else = could not tell (network, rate limit)
const OEMBED = "https://www.youtube.com/oembed";

export async function checkVideo(id, { fetchImpl = fetch, base = OEMBED, timeoutMs = 10000 } = {}) {
  const url = `${base}?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`;
  try {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) { const j = await res.json().catch(() => ({})); return { id, status: "ok", title: j.title ?? null, channel: j.author_name ?? null }; }
    if (res.status === 401) return { id, status: "no-embed", httpStatus: 401 };
    if (res.status === 403 || res.status === 404) return { id, status: "unavailable", httpStatus: res.status };
    return { id, status: "unknown", httpStatus: res.status };
  } catch {
    return { id, status: "unknown", httpStatus: 0 };
  }
}

/** Checks every distinct video in a study-videos map ({ "roadmap/skill": [{ youtubeId, ... }] }), a few at a time. Returns Map(id -> result). */
export async function checkAll(videos, options = {}, concurrency = 4) {
  const ids = [...new Set(Object.values(videos).flat().map((v) => v.youtubeId))];
  const results = new Map(); let next = 0;
  await Promise.all(Array.from({ length: Math.min(concurrency, ids.length) }, async () => {
    while (next < ids.length) { const id = ids[next++]; results.set(id, await checkVideo(id, options)); }
  }));
  return results;
}

export const LABELS = { ok: "OK", "no-embed": "EMBEDDING DISABLED: pick another video", unavailable: "NOT FOUND or private: pick another video", unknown: "could not check (try again)" };
