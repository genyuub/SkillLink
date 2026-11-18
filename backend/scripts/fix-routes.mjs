#!/usr/bin/env node
// Checks that the server's app.js connects the catalog and study routes, adds any missing lines, and reports missing files.
//   node scripts/fix-routes.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const appPath = process.argv[2] ?? path.join(root, "backend/src/app.js");
const backend = path.dirname(path.dirname(appPath));

const imports = ['import catalogRoutes from "./routes/catalog.js";', 'import studyRoutes from "./routes/study.js";'];
const uses = ['app.use("/api/catalog", catalogRoutes); // public roadmap catalog', 'app.use("/api", studyRoutes); // study videos + watch tracking'];
const anchor = 'app.use("/api", roadmapQuizRoutes);';

let s = fs.readFileSync(appPath, "utf8");
const had = (line) => s.includes(line.split(" //")[0]);
const added = [];

for (const line of imports) {
  if (had(line)) continue;
  const all = [...s.matchAll(/^import .* from "\.\/routes\/[^"]+";$/gm)];
  if (!all.length) { console.error("Could not find the route imports in app.js. Add this line by hand near the other imports:\n  " + line); process.exit(1); }
  const last = all[all.length - 1]; const at = last.index + last[0].length;
  s = `${s.slice(0, at)}\n${line}${s.slice(at)}`; added.push(line);
}
for (const line of uses) {
  if (had(line)) continue;
  if (!s.includes(anchor)) { console.error(`Could not find "${anchor}" in app.js. Add this line by hand, above the other app.use("/api", ...) lines:\n  ${line}`); process.exit(1); }
  s = s.replace(anchor, `${line}\n${anchor}`); added.push(line);
}
if (added.length) { fs.writeFileSync(appPath, s); console.log(`Fixed app.js. Added ${added.length} line(s):\n  ` + added.join("\n  ")); } else console.log("app.js already connects the catalog and study routes. Nothing to change.");

const need = ["src/routes/catalog.js", "src/routes/study.js", "src/catalog.js", "src/study-progress.js", "src/watch-rules.js", "data/roadmap-catalog.json", "data/study-videos.json", "migrations/007_study_watch_progress.sql"];
const missing = need.filter((f) => !fs.existsSync(path.join(backend, f)));
if (missing.length) { console.error("\nThese files are MISSING from backend/. Copy them from the new zip:\n  " + missing.map((f) => "backend/" + f).join("\n  ")); process.exit(1); }
console.log("All required backend files are present.");

