// Turns the team's filled-in "Video List" sheet (saved as CSV) into backend/data/study-videos.json. Pure: no files, no network.

/** Minimal CSV reader: quotes, "" escapes, commas and line breaks inside quotes, CRLF, and a leading BOM. */
export function parseCsv(text) {
  const rows = []; let row = [], cell = "", quoted = false;
  const src = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') { if (src[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && src[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const ID = /^[A-Za-z0-9_-]{11}$/;
/** The 11-character YouTube id from a bare id or a watch / youtu.be / embed / shorts / live link. Null when there is none. */
export function extractYoutubeId(input) {
  const t = String(input ?? "").trim();
  if (ID.test(t)) return t;
  const m = /(?:[?&]v=|youtu\.be\/|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})(?![A-Za-z0-9_-])/.exec(t);
  return m ? m[1] : null;
}

/** "1:55:00" -> 6900, "12:30" -> 750, "90" -> 90, "" -> null (not given), anything else -> NaN (invalid). */
export function parseTime(text) {
  const t = String(text ?? "").trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) return Number(t);
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})(?:\.\d+)?$/.exec(t);
  if (!m) return NaN;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

const COLS = { num: "#", roadmap: "Roadmap", tile: "Tile ID (do not change)", link: "YouTube link or video id", title: "Video title", channel: "Channel", start: "Start (optional)", end: "End (optional)", embeds: "Embeds?" };

/**
 * @param {string} csvText
 * @param {Record<string,string>} roadmapIdByTitle e.g. { "Web Development": "web-dev" }
 * @returns {{ videos: Record<string, object[]>, problems: string[], missing: number, total: number }}
 */
export function buildStudyVideos(csvText, roadmapIdByTitle) {
  const rows = parseCsv(csvText);
  const headerAt = rows.findIndex((r) => r.map((c) => c.trim()).includes(COLS.link));
  if (headerAt < 0) throw new Error(`Could not find the header row (a column named "${COLS.link}"). Save the "Video List" sheet as CSV.`);
  const head = rows[headerAt].map((c) => c.trim());
  const at = Object.fromEntries(Object.entries(COLS).map(([k, name]) => [k, head.indexOf(name)]));
  for (const k of ["roadmap", "tile", "link", "title", "embeds"]) if (at[k] < 0) throw new Error(`Missing column "${COLS[k]}".`);
  const get = (r, k) => (at[k] >= 0 ? String(r[at[k]] ?? "").trim() : "");

  const videos = {}, problems = []; let missing = 0, total = 0;
  rows.slice(headerAt + 1).forEach((r, n) => {
    const tile = get(r, "tile"); if (!tile) return; // blank or note rows
    total++;
    const where = `tile #${get(r, "num") || n + 1} (${get(r, "roadmap")} / ${tile})`; // "#" is the number in the first column of the sheet
    const link = get(r, "link");
    if (!link) { missing++; return; }
    const roadmapId = roadmapIdByTitle[get(r, "roadmap")];
    if (!roadmapId) return void problems.push(`${where}: unknown roadmap name "${get(r, "roadmap")}"`);
    const youtubeId = extractYoutubeId(link);
    if (!youtubeId) return void problems.push(`${where}: "${link.slice(0, 60)}" is not a YouTube link or video id`);
    if (get(r, "embeds") !== "Yes") return void problems.push(`${where}: Embeds? is not "Yes" (check the video allows embedding)`);
    const title = get(r, "title");
    if (!title) return void problems.push(`${where}: add the video title`);
    const startSeconds = parseTime(get(r, "start")), endSeconds = parseTime(get(r, "end"));
    if (Number.isNaN(startSeconds) || Number.isNaN(endSeconds)) return void problems.push(`${where}: Start/End must look like 1:55:00 or 12:30`);
    if (endSeconds !== null && endSeconds <= (startSeconds ?? 0)) return void problems.push(`${where}: End must be later than Start`);
    (videos[`${roadmapId}/${tile}`] ??= []).push({ youtubeId, title, channel: get(r, "channel") || null, startSeconds, endSeconds });
  });
  return { videos, problems, missing, total };
}
