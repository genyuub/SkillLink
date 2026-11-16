#!/usr/bin/env node
// Checks every video in backend/data/study-videos.json against YouTube (needs internet; no key).
//   node scripts/check-videos.mjs            report only
//   node scripts/check-videos.mjs --update   also replace titles/channels with the real ones from YouTube
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LABELS, checkAll } from "../backend/src/video-check.js";

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), "../backend/data/study-videos.json");
const videos = JSON.parse(fs.readFileSync(file, "utf8"));
const results = await checkAll(videos, { base: process.env.YT_OEMBED_BASE });
let bad = 0;
for (const [key, list] of Object.entries(videos)) {
  for (const v of list) {
    const r = results.get(v.youtubeId);
    if (r.status !== "ok") bad++;
    console.log(`${r.status === "ok" ? "OK  " : "FAIL"}  ${key.padEnd(44)} ${v.youtubeId}  ${r.status === "ok" ? (r.title ?? "").slice(0, 60) : LABELS[r.status]}`);
    if (r.status === "ok" && process.argv.includes("--update")) { v.title = r.title ?? v.title; v.channel = r.channel ?? v.channel; }
  }
}
if (process.argv.includes("--update")) { fs.writeFileSync(file, JSON.stringify(videos, null, 2) + "\n"); console.log("\nTitles and channels updated from YouTube."); }
const total = [...results.values()].length;
console.log(`\n${total - bad} of ${total} distinct video(s) are OK.${bad ? ` ${bad} need attention (see FAIL lines).` : ""}`);
process.exit(bad ? 1 : 0);
