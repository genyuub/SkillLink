import { Router } from "express";
import { query, tx } from "../db.js";
import { HttpError, authenticate, requireRole } from "../lib.js";
import { assertWatched } from "../study-progress.js";
import { CODE_PATTERN, generateCertificateCode, isCorrect, lockSeconds, shuffledOptions } from "../roadmap-quiz.js";

const router = Router();
const student = [authenticate, requireRole("student")];

const toCertificate = (r) => ({ code: r.code, fieldId: r.field_id, fieldTitle: r.field_title, holderName: r.holder_name, tilesCount: r.tiles_count, issuedAt: r.issued_at });

const minutes = (s) => (s >= 120 ? `${Math.round(s / 60)} minutes` : `${s} seconds`);

async function loadQuestion(fieldId, skillId) {
  const row = (await query("SELECT question, options, correct_index, explanation FROM roadmap_questions WHERE field_id = $1 AND skill_id = $2", [fieldId, skillId])).rows[0];
  if (!row) throw new HttpError(404, "There is no quick check for this tile.");
  return row;
}

async function assertNotCompleted(userId, fieldId, skillId) {
  const done = (await query("SELECT 1 FROM roadmap_progress WHERE user_id = $1 AND field_id = $2 AND skill_id = $3", [userId, fieldId, skillId])).rowCount;
  if (done) throw new HttpError(409, "You've already completed this tile.");
}

async function assertNotLocked(userId, fieldId, skillId) {
  const lock = (await query("SELECT CEIL(EXTRACT(EPOCH FROM (locked_until - NOW())))::int AS secs FROM roadmap_quiz_attempts WHERE user_id = $1 AND field_id = $2 AND skill_id = $3 AND locked_until > NOW()", [userId, fieldId, skillId])).rows[0];
  if (lock) throw new HttpError(429, `Take another look at the resources first. You can try this tile again in ${minutes(lock.secs)}.`, "quiz_locked");
}

/** The question and its (shuffled) options. The correct answer is never sent to the app. */
router.get("/roadmaps/:fieldId/skills/:skillId/question", ...student, async (req, res) => {
  const { fieldId, skillId } = req.params;
  const q = await loadQuestion(fieldId, skillId);
  await assertNotCompleted(req.auth.sub, fieldId, skillId);
  await assertWatched(req.auth.sub, fieldId, skillId);
  await assertNotLocked(req.auth.sub, fieldId, skillId);
  res.json({ question: q.question, options: shuffledOptions(q.options) });
});

/** Grades an answer. Only a correct answer marks the tile complete; finishing the last tile issues the certificate. */
router.post("/roadmaps/:fieldId/skills/:skillId/answer", ...student, async (req, res) => {
  const { fieldId, skillId } = req.params;
  const userId = req.auth.sub;
  const choice = req.body?.choice;
  if (!Number.isInteger(choice)) throw new HttpError(400, "Choose one of the answers.");
  const q = await loadQuestion(fieldId, skillId);
  await assertNotCompleted(userId, fieldId, skillId);
  await assertWatched(userId, fieldId, skillId);
  await assertNotLocked(userId, fieldId, skillId);

  if (!isCorrect(q.correct_index, choice)) {
    const previous = (await query("SELECT wrong_count FROM roadmap_quiz_attempts WHERE user_id = $1 AND field_id = $2 AND skill_id = $3", [userId, fieldId, skillId])).rows[0]?.wrong_count ?? 0;
    const secs = lockSeconds(previous + 1);
    await query(
      `INSERT INTO roadmap_quiz_attempts (user_id, field_id, skill_id, wrong_count, locked_until) VALUES ($1,$2,$3,$4, NOW() + make_interval(secs => $5))
       ON CONFLICT (user_id, field_id, skill_id) DO UPDATE SET wrong_count = EXCLUDED.wrong_count, locked_until = EXCLUDED.locked_until`,
      [userId, fieldId, skillId, previous + 1, secs]);
    return res.json({ correct: false, lockedForSeconds: secs, message: `Not quite. Review the resources, then try again in ${minutes(secs)}.` });
  }

  const certificate = await tx(async (c) => {
    await c.query("INSERT INTO roadmap_progress (user_id, field_id, skill_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [userId, fieldId, skillId]);
    await c.query("INSERT INTO roadmap_follows (user_id, field_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [userId, fieldId]);
    await c.query("DELETE FROM roadmap_quiz_attempts WHERE user_id = $1 AND field_id = $2 AND skill_id = $3", [userId, fieldId, skillId]);

    // Done when every tile of the roadmap that has a question is completed.
    const { total, done } = (await c.query(
      `SELECT (SELECT COUNT(*)::int FROM roadmap_questions WHERE field_id = $2) AS total,
              (SELECT COUNT(*)::int FROM roadmap_progress p JOIN roadmap_questions rq ON rq.field_id = p.field_id AND rq.skill_id = p.skill_id WHERE p.user_id = $1 AND p.field_id = $2) AS done`, [userId, fieldId])).rows[0];
    if (done < total) return null;

    const existing = (await c.query("SELECT * FROM roadmap_certificates WHERE user_id = $1 AND field_id = $2", [userId, fieldId])).rows[0];
    if (existing) return toCertificate(existing);
    const info = (await c.query("SELECT f.title, TRIM(p.first_name || ' ' || p.last_name) AS name FROM roadmap_fields f, profiles p WHERE f.field_id = $2 AND p.user_id = $1", [userId, fieldId])).rows[0];
    for (let attempt = 0; attempt < 5; attempt++) {
      const inserted = (await c.query(
        `INSERT INTO roadmap_certificates (code, user_id, field_id, field_title, holder_name, tiles_count) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (code) DO NOTHING RETURNING *`,
        [generateCertificateCode(), userId, fieldId, info.title, info.name, total])).rows[0];
      if (inserted) return toCertificate(inserted);
    }
    throw new Error("Could not generate a unique certificate code.");
  });

  res.json({ correct: true, explanation: q.explanation, certificate });
});

router.get("/certificates", ...student, async (req, res) => {
  const { rows } = await query("SELECT * FROM roadmap_certificates WHERE user_id = $1 ORDER BY issued_at DESC", [req.auth.sub]);
  res.json({ certificates: rows.map(toCertificate) });
});

router.get("/certificates/:code", ...student, async (req, res) => {
  const row = (await query("SELECT * FROM roadmap_certificates WHERE code = $1 AND user_id = $2", [req.params.code, req.auth.sub])).rows[0];
  if (!row) throw new HttpError(404, "Certificate not found.");
  res.json({ certificate: toCertificate(row) });
});

/** Public: lets anyone (for example an employer) check that a certificate code is genuine. */
export const publicVerifyRouter = Router();
publicVerifyRouter.get("/verify/:code", async (req, res) => {
  const row = CODE_PATTERN.test(req.params.code) ? (await query("SELECT * FROM roadmap_certificates WHERE code = $1", [req.params.code])).rows[0] : null;
  if (!row) throw new HttpError(404, "No certificate matches this code.");
  const c = toCertificate(row);
  res.json({ valid: true, holderName: c.holderName, fieldTitle: c.fieldTitle, issuedAt: c.issuedAt, tilesCount: c.tilesCount, code: c.code });
});

export default router;
