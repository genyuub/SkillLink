import { Router } from "express";
import { query } from "../db.js";
import { HttpError, authenticate, str } from "../lib.js";

const router = Router();

/** Students may message employers they applied to or were matched with; employers may message their applicants / interested candidates. */
async function canMessage(studentId, employerId) {
  const applied = await query("SELECT 1 FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.student_id = $1 AND j.employer_id = $2 LIMIT 1", [studentId, employerId]);
  if (applied.rowCount) return true;
  const matched = await query(
    `SELECT 1 FROM recruitment_opportunities o JOIN recruitment_requests r ON r.id = o.request_id
     WHERE o.student_id = $1 AND r.employer_id = $2 AND o.status IN ('Interested','Employer Contacted','Completed') LIMIT 1`, [studentId, employerId]);
  return Boolean(matched.rowCount);
}

async function myConversation(id, userId) {
  const row = (await query("SELECT * FROM conversations WHERE id = $1 AND (student_id = $2 OR employer_id = $2)", [id, userId])).rows[0];
  if (!row) throw new HttpError(404, "Conversation not found.");
  return row;
}

router.get("/conversations", authenticate, async (req, res) => {
  const me = req.auth.sub;
  const { rows } = await query(
    `SELECT c.id, o.user_id AS other_id, o.first_name, o.last_name, o.has_photo, o.company,
            lm.body AS last_body, lm.created_at AS last_at,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id AND m.sender_id <> $1 AND m.read_at IS NULL) AS unread
     FROM conversations c
     JOIN profiles o ON o.user_id = CASE WHEN c.student_id = $1 THEN c.employer_id ELSE c.student_id END
     LEFT JOIN LATERAL (SELECT body, created_at FROM messages WHERE conversation_id = c.id ORDER BY id DESC LIMIT 1) lm ON TRUE
     WHERE c.student_id = $1 OR c.employer_id = $1 ORDER BY COALESCE(lm.created_at, c.created_at) DESC`, [me]);
  const out = rows.map((r) => ({
    id: r.id, otherId: r.other_id,
    otherName: req.auth.role === "student" && r.company ? r.company : `${r.first_name} ${r.last_name}`.trim(),
    otherSubtitle: req.auth.role === "student" ? `${r.first_name} ${r.last_name}`.trim() : "Student",
    photoUrl: r.has_photo ? `/api/avatars/${r.other_id}` : "",
    lastMessage: r.last_body ?? "", lastAt: r.last_at, unread: Number(r.unread),
  }));
  res.json({ conversations: out, unreadTotal: out.reduce((n, c) => n + c.unread, 0) });
});

/** Get or create a conversation with another user. */
router.post("/conversations", authenticate, async (req, res) => {
  const otherId = str(req.body?.userId, 80);
  const other = (await query("SELECT user_id, role FROM auth_accounts WHERE user_id = $1", [otherId])).rows[0];
  if (!other || other.role === req.auth.role) throw new HttpError(400, "You can only message the other side of the marketplace.");
  const studentId = req.auth.role === "student" ? req.auth.sub : other.user_id;
  const employerId = req.auth.role === "employer" ? req.auth.sub : other.user_id;
  if (!(await canMessage(studentId, employerId))) throw new HttpError(403, "You can message this person once an application or recruitment match exists.");
  const { rows } = await query(
    "INSERT INTO conversations (student_id, employer_id) VALUES ($1,$2) ON CONFLICT (student_id, employer_id) DO UPDATE SET student_id = EXCLUDED.student_id RETURNING id", [studentId, employerId]);
  res.status(201).json({ id: rows[0].id });
});

router.get("/conversations/:id/messages", authenticate, async (req, res) => {
  await myConversation(req.params.id, req.auth.sub);
  const after = Number(req.query.after) || 0;
  const { rows } = await query("SELECT id, sender_id, body, created_at FROM messages WHERE conversation_id = $1 AND id > $2 ORDER BY id ASC LIMIT 200", [req.params.id, after]);
  await query("UPDATE messages SET read_at = NOW() WHERE conversation_id = $1 AND sender_id <> $2 AND read_at IS NULL", [req.params.id, req.auth.sub]);
  res.json({ messages: rows.map((m) => ({ id: Number(m.id), senderId: m.sender_id, body: m.body, createdAt: m.created_at })) });
});

router.post("/conversations/:id/messages", authenticate, async (req, res) => {
  await myConversation(req.params.id, req.auth.sub);
  const body = str(req.body?.body, 2000);
  if (!body) throw new HttpError(400, "Message cannot be empty.");
  const { rows } = await query("INSERT INTO messages (conversation_id, sender_id, body) VALUES ($1,$2,$3) RETURNING id, sender_id, body, created_at", [req.params.id, req.auth.sub, body]);
  const m = rows[0];
  res.status(201).json({ message: { id: Number(m.id), senderId: m.sender_id, body: m.body, createdAt: m.created_at } });
});

export default router;
