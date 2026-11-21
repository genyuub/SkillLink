#!/usr/bin/env node
// READ-ONLY check: is this project ready to deploy the study-video feature? It changes nothing and needs no internet or database.
//   node scripts/preflight-deploy.mjs            (run from the project folder)
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), ".."));
const read = (rel) => (fs.existsSync(path.join(root, rel)) ? fs.readFileSync(path.join(root, rel), "utf8") : null);
let failures = 0, warnings = 0;
const ok = (name, detail = "") => console.log(`  PASS  ${name}${detail ? `  (${detail})` : ""}`);
const bad = (name, fix) => { failures++; console.log(`  FAIL  ${name}\n          -> ${fix}`); };
const warn = (name, note) => { warnings++; console.log(`  WARN  ${name}\n          -> ${note}`); };
const check = (cond, name, fix, detail) => (cond ? ok(name, detail) : bad(name, fix));

console.log(`\nProject: ${root}\n\n1. Files that must be in the project`);
const files = ["backend/src/app.js", "backend/src/catalog.js", "backend/src/study-progress.js", "backend/src/watch-rules.js", "backend/src/routes/catalog.js", "backend/src/routes/study.js", "backend/src/routes/roadmap-quiz.js",
  "backend/data/roadmap-catalog.json", "backend/data/study-videos.json", "backend/data/roadmap-quiz.js", "backend/migrations/007_study_watch_progress.sql",
  "mobile/src/screens/student/Study.tsx", "mobile/src/utils/studyPlayerHtml.ts", "mobile/src/utils/studyFormat.ts", "mobile/src/api/services/certificationsApi.ts"];
const missing = files.filter((f) => read(f) === null);
check(!missing.length, "all required files exist", `Copy these from the new zip: ${missing.join(", ")}`, `${files.length} files`);

console.log("\n2. Is the server wired up? (a missing line here makes the live server answer \"Not found.\")");
const app = read("backend/src/app.js") ?? "";
check(/import catalogRoutes from/.test(app) && /app\.use\("\/api\/catalog", catalogRoutes\)/.test(app), "catalog routes are connected in app.js", "Run: node scripts/fix-routes.mjs");
check(/import studyRoutes from/.test(app) && /app\.use\("\/api", studyRoutes\)/.test(app), "study routes are connected in app.js", "Run: node scripts/fix-routes.mjs");
check(/assertWatched/.test(read("backend/src/routes/roadmap-quiz.js") ?? ""), "the quick check is locked until the video is watched", "backend/src/routes/roadmap-quiz.js is the old version: copy the new one");
check(/loadStudyStatus/.test(read("backend/src/routes/profile.js") ?? ""), "roadmap progress reports watched videos", "backend/src/routes/profile.js is the old version: copy the new one");
check(/seed-quiz/.test(read("backend/package.json") ?? ""), "npm run migrate also loads the quiz questions", "backend/package.json: the migrate script must end with && node scripts/seed-quiz.js");

console.log("\n3. Video list and catalog");
try {
  const { catalog } = await import(pathToFileURL(path.join(root, "backend/src/catalog.js")).href + `?t=${Date.now()}`);
  const withVideo = catalog.skills().filter((k) => k.videos.length);
  const byRoadmap = Object.entries(withVideo.reduce((m, k) => ((m[k.roadmapId] = (m[k.roadmapId] ?? 0) + 1), m), {})).map(([r, n]) => `${r}: ${n}`).join(", ");
  check(catalog.problems.length === 0, "every video entry matches a real roadmap skill and has a valid YouTube id and title", `Fix backend/data/study-videos.json:\n            ${catalog.problems.join("\n            ")}`, `${withVideo.length} tiles with a video (${byRoadmap})`);
  const quiz = (await import(pathToFileURL(path.join(root, "backend/data/roadmap-quiz.js")).href + `?t=${Date.now()}`)).ROADMAP_QUIZ;
  const mismatches = quiz.flatMap((q) => { const ids = new Set(catalog.skills({ roadmap: q.fieldId }).map((s) => s.id)); return [...ids].filter((i) => !q.tiles[i]).map((i) => `${q.fieldId}/${i} has no question`).concat(Object.keys(q.tiles).filter((i) => !ids.has(i)).map((i) => `${q.fieldId}/${i} is not a real tile`)); });
  check(!mismatches.length, "every quiz-gated roadmap has a question for every tile", mismatches.join("; "), quiz.map((q) => q.fieldId).join(", "));
} catch (e) { bad("the catalog loads", `${e.message}. Check backend/data/*.json and backend/src/catalog.js`); }

console.log("\n4. Mobile app");
const api = read("mobile/src/api/services/certificationsApi.ts") ?? "";
check(api.includes("/api/roadmaps/${fieldId}/skills/${skillId}/study") && api.includes("/api/roadmaps/${fieldId}/skills/${skillId}/watch"), "the app calls the real study endpoints", "mobile/src/api/services/certificationsApi.ts needs studyInfo and reportWatch");
check(/name="Study"/.test(read("mobile/src/navigation/RootNavigator.tsx") ?? ""), "the Study screen is registered in navigation", "Copy the new mobile/src/navigation/RootNavigator.tsx");
check(/react-native-webview/.test(read("mobile/package.json") ?? ""), "react-native-webview is installed", "In mobile run: npx expo install react-native-webview");

console.log("\n5. Production safety");
const scan = ["mobile/eas.json", "mobile/app.config.ts", ...["backend/src", "mobile/src"].flatMap((d) => (fs.existsSync(path.join(root, d)) ? fs.readdirSync(path.join(root, d), { recursive: true }).filter((f) => /\.(ts|tsx|js|json)$/.test(f)).map((f) => path.join(d, f)) : []))];
// Real local-network addresses only (192.168.x.x, 172.16-31.x.x, 10.x.x.x). 10.0.2.2 is the Android emulator's built-in alias and is a normal development default.
const LOCAL_IP = /(^|[^\d.])(192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}|10\.(?!0\.2\.2)\d{1,3}\.\d{1,3}\.\d{1,3})/;
const hardcoded = scan.filter((f) => LOCAL_IP.test(read(f) ?? "") && !/resolve\.ts$|\.test\./.test(f));
check(!hardcoded.length, "no local IP address is hard-coded in the app or server", `Remove the local address from: ${hardcoded.join(", ")}`);
const eas = read("mobile/eas.json") ?? "";
check(/EXPO_PUBLIC_API_URL_PRODUCTION/.test(eas) ? /"https:\/\//.test(eas.match(/EXPO_PUBLIC_API_URL_PRODUCTION"\s*:\s*"[^"]*"/)?.[0] ?? "") : true, "APK builds point at an https production address", "mobile/eas.json: EXPO_PUBLIC_API_URL_PRODUCTION must start with https://");
let tracked = null; try { tracked = execSync("git ls-files", { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n"); } catch { /* not a git repo */ }
if (tracked) check(!tracked.some((f) => /(^|\/)\.env$/.test(f)), "no .env file is tracked by Git", "Run: git rm --cached backend/.env mobile/.env  (then commit). Rotate any secret that was uploaded");
else warn("could not run git here", "Run `git status` yourself and make sure no .env file is listed");

console.log(`\n${failures ? `NOT READY: ${failures} problem(s) to fix above.` : "READY: nothing blocks the deploy."}${warnings ? ` (${warnings} warning(s))` : ""}`);
console.log(`
WHAT DEPLOYING WILL DO TO YOUR PRODUCTION DATABASE (Render runs "npm run migrate" on every deploy)
  - Migrations are tracked: one that already ran is NOT run again. All of them only ADD things:
      005  new tables for quiz questions, attempts and certificates
      006  3 new columns on payments (refund dates and note), 1 index. Existing payment rows are not changed
      007  1 new table: roadmap_watch_progress (video watching)
  - The quiz seed step loads the questions. For a roadmap that is quiz-gated for the FIRST time on your database,
    it DELETES the old plain ticks (roadmap_progress rows) of that roadmap once, because they were never verified.
    Roadmaps in the quiz file: ${(() => { try { return fs.readFileSync(path.join(root, "backend/data/roadmap-quiz.js"), "utf8").match(/fieldId: "([^"]+)"/g)?.map((m) => m.slice(10, -1)).join(", "); } catch { return "?"; } })()}
    Before you deploy, take a Neon backup (Neon console > Branches > create a branch from production) so nothing is lost.
  - No user, job, payment or authentication table is dropped or replaced.
`);
process.exit(failures ? 1 : 0);
