#!/usr/bin/env node
// Usage:  node scripts/import-video-csv.mjs "C:\path\to\skilllink-video-list.csv"
// In Excel: open the Video List sheet, then File > Save As > "CSV UTF-8". This writes backend/data/study-videos.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildStudyVideos } from "../backend/src/video-import.js";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const file = process.argv[2];
if (!file) { console.error('Usage: node scripts/import-video-csv.mjs "path/to/video-list.csv"'); process.exit(2); }
const catalog = JSON.parse(fs.readFileSync(path.join(root, "backend/data/roadmap-catalog.json"), "utf8"));
const { videos, problems, missing, total } = buildStudyVideos(fs.readFileSync(file, "utf8"), Object.fromEntries(catalog.roadmaps.map((r) => [r.title, r.id])));
fs.writeFileSync(path.join(root, "backend/data/study-videos.json"), JSON.stringify(videos, null, 2) + "\n");
const count = Object.values(videos).reduce((n, v) => n + v.length, 0);
console.log(`Imported ${count} video(s) for ${Object.keys(videos).length} of ${total} tile(s). Still missing a link: ${missing}.`);
if (problems.length) { console.error(`\n${problems.length} row(s) were skipped:\n - ` + problems.join("\n - ")); process.exit(1); }
