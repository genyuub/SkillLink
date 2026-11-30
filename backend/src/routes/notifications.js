import { Router } from "express";
import { query } from "../db.js";
import { authenticate } from "../lib.js";

const router = Router();

const toNotification = (r) => ({
  id: Number(r.id), type: r.type, title: r.title, body: r.body, meta: r.meta, read: r.read_at !== null, createdAt: r.created_at,
});

router.get("/notifications", authenticate, async (req, res) => {
  const { rows } = await query(
    "SELECT id, type, title, body, meta, read_at, created_at FROM notifications WHERE user_id = $1 ORDER BY created_at DESC, id DESC LIMIT 100",
    [req.auth.sub]
  );
  res.json({ notifications: rows.map(toNotification), unread: rows.filter((r) => r.read_at === null).length });
});

router.post("/notifications/read-all", authenticate, async (req, res) => {
  await query("UPDATE notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL", [req.auth.sub]);
  res.json({ success: true });
});

router.post("/notifications/:id/read", authenticate, async (req, res) => {
  await query("UPDATE notifications SET read_at = COALESCE(read_at, NOW()) WHERE id = $1 AND user_id = $2", [req.params.id, req.auth.sub]);
  res.json({ success: true });
});

export default router;
