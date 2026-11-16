import { catalog } from "./catalog.js";
import { query } from "./db.js";
import { HttpError } from "./lib.js";

/** The videos of a tile, or null when the roadmap/skill does not exist. */
export function tileVideos(fieldId, skillId) {
  try { return catalog.skills({ roadmap: fieldId }).find((k) => k.id === skillId)?.videos ?? null; } catch { return null; }
}

/** { "roadmap/skill": allVideosWatched } for every tile that has a study video. Sent to the app with the roadmap progress. */
export async function loadStudyStatus(userId) {
  const done = new Set((await query("SELECT field_id, skill_id, youtube_id FROM roadmap_watch_progress WHERE user_id = $1 AND completed_at IS NOT NULL", [userId])).rows
    .map((r) => `${r.field_id}/${r.skill_id}/${r.youtube_id}`));
  const out = {};
  for (const s of catalog.skills()) if (s.videos.length) out[`${s.roadmapId}/${s.id}`] = s.videos.every((v) => done.has(`${s.roadmapId}/${s.id}/${v.youtubeId}`));
  return out;
}

/** The quick check stays locked until every study video of the tile has been watched. Tiles without a video are not affected. */
export async function assertWatched(userId, fieldId, skillId) {
  const videos = tileVideos(fieldId, skillId);
  if (!videos?.length) return;
  const rows = (await query("SELECT youtube_id FROM roadmap_watch_progress WHERE user_id = $1 AND field_id = $2 AND skill_id = $3 AND completed_at IS NOT NULL", [userId, fieldId, skillId])).rows;
  const done = new Set(rows.map((r) => r.youtube_id));
  if (!videos.every((v) => done.has(v.youtubeId))) throw new HttpError(409, "Watch the study video first. The quick check unlocks after you've watched at least 90% of it.", "watch_required");
}
