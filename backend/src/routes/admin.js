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

const REFUND_FILTERS = {
  requested: "p.payment_status = 'Refund Requested'",
  processing: "p.payment_status = 'Refund Processing'",
  refunded: "p.payment_status = 'Refunded'",
  declined: "p.payment_status = 'Paid' AND p.refund_decided_at IS NOT NULL", // a declined refund returns to Paid with a decision date
  all: "(p.payment_status IN ('Refund Requested','Refund Processing','Refunded') OR (p.payment_status = 'Paid' AND p.refund_decided_at IS NOT NULL))",
};

/** Refund requests with who asked, what they paid for and the amount. The refund itself is made in the payment provider's dashboard. */
router.get("/refunds", async (req, res) => {
  const where = REFUND_FILTERS[req.query.status] ?? REFUND_FILTERS.requested;
  const { rows } = await query(
    `SELECT p.payment_id, p.receipt_number, p.amount, p.currency, p.payment_method, p.payment_status, p.provider, p.provider_transaction_id, p.purpose,
            p.paid_at, p.refund_requested_at, p.refund_decided_at, p.refund_admin_note,
            a.user_id AS employer_id, a.email, pr.first_name, pr.last_name, pr.company, rr.job_position, j.title AS job_title
     FROM payments p
     JOIN auth_accounts a ON a.user_id = p.employer_id
     JOIN profiles pr ON pr.user_id = p.employer_id
     LEFT JOIN recruitment_requests rr ON rr.id = p.recruitment_request_id
     LEFT JOIN jobs j ON j.id = p.job_id
     WHERE ${where} ORDER BY COALESCE(p.refund_decided_at, p.refund_requested_at, p.paid_at) DESC LIMIT 200`);
  res.json({ refunds: rows });
});

/** After refunding the payment in the provider's dashboard, mark it complete here. */
router.post("/payments/:id/refund-complete", async (req, res) => {
  const r = await query("UPDATE payments SET payment_status = 'Refunded', refund_decided_at = NOW(), refund_admin_note = $2 WHERE payment_id = $1 AND payment_status IN ('Refund Requested','Refund Processing') RETURNING payment_id", [req.params.id, str(req.body?.note, 500)]);
  if (!r.rowCount) throw new HttpError(404, "No refund request with that id.");
  res.json({ success: true });
});

/** Turn a refund request down: the payment goes back to Paid and the decision (with a note) is recorded. */
router.post("/payments/:id/refund-decline", async (req, res) => {
  const r = await query("UPDATE payments SET payment_status = 'Paid', refund_decided_at = NOW(), refund_admin_note = $2 WHERE payment_id = $1 AND payment_status = 'Refund Requested' RETURNING payment_id", [req.params.id, str(req.body?.note, 500)]);
  if (!r.rowCount) throw new HttpError(404, "No open refund request with that id.");
  res.json({ success: true });
});

/** Feedback from the app, newest first, with who sent it. Filter by category or by low ratings; page with ?before=<id>. */
router.get("/feedback", async (req, res) => {
  const where = [], vals = [];
  const category = str(req.query.category, 40);
  if (category) { vals.push(category); where.push(`f.category = $${vals.length}`); }
  const maxRating = Number(req.query.maxRating);
  if (Number.isInteger(maxRating) && maxRating >= 1 && maxRating <= 5) { vals.push(maxRating); where.push(`f.rating <= $${vals.length}`); }
  const before = Number(req.query.before);
  if (Number.isInteger(before) && before > 0) { vals.push(before); where.push(`f.id < $${vals.length}`); }
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 200);
  vals.push(limit);
  const { rows } = await query(
    `SELECT f.id, f.category, f.rating, f.message, f.created_at, a.user_id, a.email, a.role, pr.first_name, pr.last_name, pr.company
     FROM feedback f LEFT JOIN auth_accounts a ON a.user_id = f.user_id LEFT JOIN profiles pr ON pr.user_id = f.user_id
     ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY f.id DESC LIMIT $${vals.length}`, vals);
  const summary = (await query("SELECT COUNT(*)::int AS total, ROUND(AVG(rating)::numeric, 2)::float AS average FROM feedback")).rows[0];
  res.json({
    summary,
    feedback: rows.map((r) => ({
      id: Number(r.id), category: r.category, rating: r.rating, message: r.message, createdAt: r.created_at,
      // user is null when the account was deleted afterwards
      user: r.user_id ? { id: r.user_id, name: `${r.first_name ?? ""} ${r.last_name ?? ""}`.trim(), email: r.email, role: r.role, company: r.role === "employer" ? r.company : "" } : null,
    })),
  });
});

export default router;
