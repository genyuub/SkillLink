// Loads backend/data/roadmap-quiz.js into the database. Safe to run repeatedly (upsert). Runs automatically after `npm run migrate`.
import "dotenv/config";
import pg from "pg";
import { ROADMAP_QUIZ } from "../data/roadmap-quiz.js";
import { validateQuizData } from "../src/roadmap-quiz.js";

const problems = validateQuizData(ROADMAP_QUIZ);
if (problems.length) { console.error("Quiz data problems:\n - " + problems.join("\n - ")); process.exit(1); }
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set."); process.exit(1); }

const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined });
await db.connect();
try {
  await db.query("BEGIN");
  for (const field of ROADMAP_QUIZ) {
    const added = await db.query("INSERT INTO roadmap_fields (field_id, title) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING field_id", [field.fieldId, field.title]);
    if (added.rowCount) {
      // The roadmap just became quiz-gated. Ticks made before the quiz existed were never verified, so they must not count towards a certificate.
      const cleared = await db.query("DELETE FROM roadmap_progress WHERE field_id = $1", [field.fieldId]);
      if (cleared.rowCount) console.log(`  ${field.fieldId}: cleared ${cleared.rowCount} unverified tick(s) made before the quiz existed.`);
    } else {
      await db.query("UPDATE roadmap_fields SET title = $2 WHERE field_id = $1", [field.fieldId, field.title]);
    }
    for (const [skillId, t] of Object.entries(field.tiles)) {
      await db.query(
        `INSERT INTO roadmap_questions (field_id, skill_id, question, options, correct_index, explanation) VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (field_id, skill_id) DO UPDATE SET question = EXCLUDED.question, options = EXCLUDED.options, correct_index = EXCLUDED.correct_index, explanation = EXCLUDED.explanation`,
        [field.fieldId, skillId, t.q, JSON.stringify(t.options), t.correct, t.why]);
    }
    console.log(`  ${field.fieldId}: ${Object.keys(field.tiles).length} questions loaded`);
  }
  await db.query("COMMIT");
} catch (e) { await db.query("ROLLBACK"); console.error("Seeding failed:", e.message); process.exitCode = 1; } finally { await db.end(); }
