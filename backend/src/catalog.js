// Read-only roadmap catalog served by /api/catalog/*. Built from the app's own data (see scripts/build-roadmap-catalog.mjs).
// Pure apart from reading two JSON files, so it can be unit-tested without a database or a web server.
import fs from "node:fs";

const read = (name, fallback) => {
  try { return JSON.parse(fs.readFileSync(new URL(`../data/${name}`, import.meta.url), "utf8")); }
  catch (e) { if (e.code === "ENOENT" && fallback !== undefined) return fallback; throw e; }
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const norm = (s) => String(s ?? "").trim().toLowerCase();

/**
 * @param {{roadmaps: any[], allCourses: any[]}} raw   contents of roadmap-catalog.json
 * @param {Record<string, any[]>} videos               contents of study-videos.json: { "roadmap-id/skill-id": [{ youtubeId, title, channel, startSeconds?, endSeconds? }] }
 */
export function createCatalog(raw, videos = {}) {
  const problems = [];
  const toVideo = (key, v) => {
    if (!v || !YOUTUBE_ID.test(v.youtubeId ?? "")) { problems.push(`${key}: invalid youtubeId "${v?.youtubeId}"`); return null; }
    if (!String(v.title ?? "").trim()) { problems.push(`${key}: ${v.youtubeId} has no title`); return null; }
    return { youtubeId: v.youtubeId, title: v.title, channel: v.channel ?? null, startSeconds: v.startSeconds ?? null, endSeconds: v.endSeconds ?? null, durationSeconds: Number.isFinite(v.durationSeconds) && v.durationSeconds > 0 ? v.durationSeconds : null, url: `https://www.youtube.com/watch?v=${v.youtubeId}` };
  };
  const knownKeys = new Set(raw.roadmaps.flatMap((r) => r.stages.flatMap((s) => s.skills.map((k) => `${r.id}/${k.id}`))));
  for (const key of Object.keys(videos)) if (!knownKeys.has(key)) problems.push(`${key}: no such roadmap skill`);

  const roadmaps = raw.roadmaps.map((r) => {
    let order = 0;
    const stages = r.stages.map((s) => ({
      level: s.level,
      skills: s.skills.map((k) => ({
        id: k.id, name: k.name, level: s.level, order: ++order,
        // the same web search the app opens from the "Resources" link, kept so every skill has something to open
        searchUrl: `https://www.google.com/search?q=${encodeURIComponent(`learn ${k.name} ${r.title} tutorial`)}`,
        videos: (videos[`${r.id}/${k.id}`] ?? []).map((v) => toVideo(`${r.id}/${k.id}`, v)).filter(Boolean),
      })),
    }));
    return { ...r, stages, skillCount: order };
  });

  const summary = (r) => ({ id: r.id, title: r.title, description: r.description, color: r.color, icon: r.icon, jobCategory: r.jobCategory,
    certificationCategories: r.certificationCategories, stageCount: r.stages.length, skillCount: r.skillCount, courseCount: r.courses.length });
  const byId = new Map(roadmaps.map((r) => [r.id, r]));
  const ids = roadmaps.map((r) => r.id);

  /** Returns the roadmap, or throws an error carrying `.valid` ids when the id is unknown. */
  const need = (id) => {
    const r = byId.get(norm(id));
    if (!r) { const e = new Error(`Unknown roadmap "${String(id).slice(0, 40)}".`); e.valid = ids; throw e; }
    return r;
  };

  return {
    problems, ids,
    listRoadmaps: () => roadmaps.map(summary),
    getRoadmap: (id) => { const r = need(id); return { ...summary(r), stages: r.stages, courses: r.courses }; },
    skills: ({ roadmap, level, q } = {}) => {
      const list = (roadmap ? [need(roadmap)] : roadmaps).flatMap((r) => r.stages.flatMap((s) => s.skills.map((k) => ({ roadmapId: r.id, roadmapTitle: r.title, ...k }))));
      return list.filter((k) => (!level || norm(k.level) === norm(level)) && (!q || norm(k.name).includes(norm(q))));
    },
    courses: ({ roadmap, category, q } = {}) => {
      const base = roadmap ? need(roadmap).courses : raw.allCourses;
      return base
        .map((c) => ({ ...c, roadmaps: roadmaps.filter((r) => r.certificationCategories.includes(c.category)).map((r) => r.id) }))
        .filter((c) => (!category || norm(c.category) === norm(category)) && (!q || norm(`${c.title} ${c.provider} ${c.description}`).includes(norm(q))));
    },
  };
}

export const catalog = createCatalog(read("roadmap-catalog.json"), read("study-videos.json", {}));
for (const p of catalog.problems) console.warn(`[catalog] study-videos.json: ${p}`);
