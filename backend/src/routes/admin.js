import { Router } from "express";
import { config } from "../config.js";
import { query } from "../db.js";
import { HttpError, requireAdmin, signFileToken, str } from "../lib.js";

const router = Router();
router.use(requireAdmin);

router.get("/employers", async (req, res) => {
  const status = ["pending", "verified", "rejected", "unsubmitted"].includes(req.query.status) ? req.query.status : "pending";
  const { rows } = await query(
    `SELECT a.user_id, a.email, p.first_name, p.last_name, p.company, p.company_address, p.company_website, p.industry, p.verification_status,
            COALESCE((SELECT json_agg(json_build_object('id', d.id, 'type', d.type, 'name', d.name)) FROM documents d WHERE d.user_id = a.user_id AND d.type IN ('business_registration','company_verification','employer_id','company_certificate')), '[]') AS documents
     FROM auth_accounts a JOIN profiles p ON p.user_id = a.user_id WHERE a.role = 'employer' AND p.verification_status = $1 ORDER BY p.updated_at`, [status]);
  res.json({ employers: rows });
});

router.get("/documents/:id/link", async (req, res) => {
  const ok = (await query("SELECT 1 FROM documents WHERE id = $1", [req.params.id])).rowCount;
  if (!ok) throw new HttpError(404, "Document not found.");
  res.json({ url: `${config.baseUrl}/api/files/${signFileToken(req.params.id)}` });
});

router.post("/employers/:userId/verify", async (req, res) => {
  const approved = req.body?.approved === true;
  const r = await query(
    `UPDATE profiles SET verification_status = $2, verification_note = $3, verified_at = CASE WHEN $2 = 'verified' THEN NOW() ELSE NULL END, updated_at = NOW()
     WHERE user_id = $1 AND verification_status = 'pending' RETURNING user_id`, [req.params.userId, approved ? "verified" : "rejected", str(req.body?.note, 500)]);
  if (!r.rowCount) throw new HttpError(404, "No pending verification for that employer.");
  res.json({ success: true });
});

router.get("/recruitment-requests", async (req, res) => {
  const { rows } = await query("SELECT * FROM recruitment_requests WHERE status = $1 ORDER BY created_at", [str(req.query.status, 60) || "Pending Review"]);
  res.json({ requests: rows });
});

router.post("/recruitment-requests/:id/decision", async (req, res) => {
  const approve = req.body?.approve === true;
  const r = await query(
    `UPDATE recruitment_requests SET status = $2, admin_note = $3, updated_at = NOW() WHERE id = $1 AND status IN ('Pending Review','Under Review') RETURNING id`,
    [req.params.id, approve ? "Approved - Payment Required" : "Declined", str(req.body?.note, 500)]);
  if (!r.rowCount) throw new HttpError(404, "No reviewable request with that id.");
  res.json({ success: true });
});

/** After refunding in the PayMongo dashboard, mark it complete here. */
router.post("/payments/:id/refund-complete", async (req, res) => {
  const r = await query("UPDATE payments SET payment_status = 'Refunded' WHERE payment_id = $1 AND payment_status IN ('Refund Requested','Refund Processing') RETURNING payment_id", [req.params.id]);
  if (!r.rowCount) throw new HttpError(404, "No refund request with that id.");
  res.json({ success: true });
});

export default router;
