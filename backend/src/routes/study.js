import { Router } from "express";
import { query } from "../db.js";
import { HttpError, authenticate, requireRole } from "../lib.js";
import { REQUIRED_FRACTION, creditFor, isComplete, partLength, percentOf } from "../watch-rules.js";
import { tileVideos } from "../study-progress.js";

const router = Router();
const student = [authenticate, requireRole("student")];

const knownTile = (req) => {
  const videos = tileVideos(req.params.fieldId, req.params.skillId);
  if (videos === null) throw new HttpError(404, "Unknown roadmap skill.");
  return videos;
};
const lengthOf = (video, reported = 0) => partLength({ reportedDuration: reported, trustedDuration: video.durationSeconds, startSeconds: video.startSeconds, endSeconds: video.endSeconds });
const view = (video, row) => {
  const length = row?.duration_seconds || lengthOf(video);
  const watched = row?.watched_seconds ?? 0;
  return { ...video, watchedSeconds: watched, durationSeconds: length, percent: percentOf(watched, length), completed: Boolean(row?.completed_at), lastPosition: row?.last_position ?? 0 };
};

/** The tile's study videos with this student's progress on each. */
router.get("/roadmaps/:fieldId/skills/:skillId/study", ...student, async (req, res) => {
  const videos = knownTile(req);
  const rows = (await query("SELECT youtube_id, watched_seconds, duration_seconds, last_position, completed_at FROM roadmap_watch_progress WHERE user_id = $1 AND field_id = $2 AND skill_id = $3", [req.auth.sub, req.params.fieldId, req.params.skillId])).rows;
  const byId = new Map(rows.map((r) => [r.youtube_id, r]));
  const list = videos.map((v) => view(v, byId.get(v.youtubeId)));
  res.json({ videos: list, allCompleted: list.length > 0 && list.every((v) => v.completed), requiredPercent: Math.round(REQUIRED_FRACTION * 100) });
});

/** The player reports how many seconds it really played. The server credits at most what the clock allows. */
router.post("/roadmaps/:fieldId/skills/:skillId/watch", ...student, async (req, res) => {
  const videos = knownTile(req);
  const b = req.body ?? {};
  const video = videos.find((v) => v.youtubeId === b.videoId);
  if (!video) throw new HttpError(400, "That video is not part of this skill.");
  const { fieldId, skillId } = req.params;
  const row = (await query(
    `SELECT watched_seconds, duration_seconds, completed_at, EXTRACT(EPOCH FROM (NOW() - last_report_at)) AS since, EXTRACT(EPOCH FROM (NOW() - first_report_at)) AS total_elapsed
     FROM roadmap_watch_progress WHERE user_id = $1 AND field_id = $2 AND skill_id = $3 AND youtube_id = $4`, [req.auth.sub, fieldId, skillId, video.youtubeId])).rows[0];

  const credit = creditFor({ claimedSeconds: Number(b.deltaSeconds), secondsSinceLastReport: row?.since == null ? null : Number(row.since),
    totalElapsedSeconds: row?.total_elapsed == null ? null : Number(row.total_elapsed), alreadyCredited: row?.watched_seconds ?? 0 });
  // The length can only grow, and a length stored with the video cannot be overridden by the student.
  const length = Math.max(row?.duration_seconds ?? 0, lengthOf(video, Number(b.duration)));
  const watched = length > 0 ? Math.min((row?.watched_seconds ?? 0) + credit, length) : (row?.watched_seconds ?? 0) + credit;
  const position = Math.max(0, Math.min(Math.floor(Number(b.position)) || 0, 12 * 3600));
  const complete = Boolean(row?.completed_at) || isComplete(watched, length);

  await query(
    `INSERT INTO roadmap_watch_progress (user_id, field_id, skill_id, youtube_id, watched_seconds, duration_seconds, last_position, first_report_at, last_report_at, completed_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,NOW(),NOW(), CASE WHEN $8::boolean THEN NOW() END)
     ON CONFLICT (user_id, field_id, skill_id, youtube_id) DO UPDATE SET watched_seconds = EXCLUDED.watched_seconds, duration_seconds = EXCLUDED.duration_seconds,
       last_position = EXCLUDED.last_position, first_report_at = COALESCE(roadmap_watch_progress.first_report_at, NOW()), last_report_at = NOW(), updated_at = NOW(), completed_at = COALESCE(roadmap_watch_progress.completed_at, EXCLUDED.completed_at)`,
    [req.auth.sub, fieldId, skillId, video.youtubeId, watched, length, position, complete]);

  const done = new Set((await query("SELECT youtube_id FROM roadmap_watch_progress WHERE user_id = $1 AND field_id = $2 AND skill_id = $3 AND completed_at IS NOT NULL", [req.auth.sub, fieldId, skillId])).rows.map((r) => r.youtube_id));
  res.json({ youtubeId: video.youtubeId, watchedSeconds: watched, durationSeconds: length, percent: percentOf(watched, length), completed: complete, allCompleted: videos.every((v) => done.has(v.youtubeId)) });
});

export default router;
