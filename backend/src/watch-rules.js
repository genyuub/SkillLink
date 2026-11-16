// Rules for counting video watching. Pure, so they are unit-tested without a database.
export const REQUIRED_FRACTION = 0.9; // a video counts as watched at 90%
export const MIN_WATCH_SECONDS = 30; // ...but never less than this (or the whole part, if it is shorter)
export const MAX_REPORT_SECONDS = 120; // most watching one report may add
const MAX_LENGTH = 12 * 3600;

/**
 * Length in seconds of the part that has to be watched.
 * A duration stored with the video (trusted) wins over what the player reports, so a student cannot shrink a video by lying.
 */
export function partLength({ reportedDuration, trustedDuration, startSeconds, endSeconds }) {
  const total = Number.isFinite(trustedDuration) && trustedDuration > 0 ? trustedDuration : reportedDuration;
  if (!Number.isFinite(total) || total <= 0) return 0;
  const length = Math.min(endSeconds ?? total, total) - (startSeconds ?? 0);
  return length > 0 ? Math.min(Math.round(length), MAX_LENGTH) : 0;
}

/**
 * Seconds of watching to credit for one report. The player counts seconds that really played; the server then caps that by the real time
 * since the previous report (the fastest playback is 2x), so a forged or jumpy report cannot add more than the clock allows.
 * `secondsSinceLastReport` is null for the first report, which can only add a few seconds.
 * `totalElapsedSeconds` / `alreadyCredited` apply the overall limit described below.
 */
export function creditFor({ claimedSeconds, secondsSinceLastReport, totalElapsedSeconds = null, alreadyCredited = 0 }) {
  const claimed = Number.isFinite(claimedSeconds) ? Math.max(0, claimedSeconds) : 0;
  const perReport = secondsSinceLastReport === null || !Number.isFinite(secondsSinceLastReport) ? 20 : Math.max(0, secondsSinceLastReport) * 2 + 3;
  // Overall limit: everything credited so far plus this report cannot exceed 2x the time since watching began (plus a small allowance).
  // This stops a script from sending many tiny reports to collect each one's allowance.
  const overall = Number.isFinite(totalElapsedSeconds) ? Math.max(0, Math.max(0, totalElapsedSeconds) * 2 + 20 - alreadyCredited) : Infinity;
  return Math.floor(Math.min(claimed, MAX_REPORT_SECONDS, perReport, overall));
}

export const requiredSeconds = (length) => (length > 0 ? Math.min(length, Math.max(MIN_WATCH_SECONDS, Math.ceil(length * REQUIRED_FRACTION))) : Infinity);
export const isComplete = (watched, length) => length > 0 && watched >= requiredSeconds(length);
export const percentOf = (watched, length) => (length > 0 ? Math.min(100, Math.floor((watched * 100) / length)) : 0);
