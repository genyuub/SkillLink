import crypto from "node:crypto";
import { Router } from "express";
import { FEATURED_TIERS, config } from "../config.js";
import { pool, query, tx } from "../db.js";
import { HttpError, authenticate, requireRole } from "../lib.js";
import { createOpportunitiesFor } from "../matching.js";
import { paymentService } from "../payment-service.js";
import { isAllowedReturnUrl } from "../validation.js";

const router = Router();
export const webhookRouter = Router();
const METHODS = ["gcash", "maya", "card", "online_banking"];

const toPayment = (r) => ({
  id: r.payment_id, receiptNumber: r.receipt_number, purpose: r.purpose, recruitmentRequestId: r.recruitment_request_id, jobId: r.job_id,
  description: r.purpose === "featured" ? `Featured job - ${r.job_title ?? "Job post"} (${r.featured_days} days)` : r.job_position ?? "Recruitment service",
  amount: Number(r.amount), currency: r.currency, paymentMethod: r.payment_method, paymentStatus: r.payment_status, provider: r.provider,
  createdAt: r.created_at, paidAt: r.paid_at, failedAt: r.failed_at, featuredDays: r.featured_days,
});

const PAYMENT_SQL = `SELECT p.*, rr.job_position, j.title AS job_title FROM payments p
  LEFT JOIN recruitment_requests rr ON rr.id = p.recruitment_request_id LEFT JOIN jobs j ON j.id = p.job_id`;

/** Applies a final provider result inside a transaction, including business side-effects. Idempotent. */
export async function applyPaymentResult(providerTransactionId, status, paidAt) {
  if (!["Paid", "Failed", "Cancelled"].includes(status)) return;
  await tx(async (c) => {
    const p = (await c.query("SELECT * FROM payments WHERE provider_transaction_id = $1 FOR UPDATE", [providerTransactionId])).rows[0];
    if (!p || p.payment_status === "Paid" || p.payment_status.startsWith("Refund")) return;
    await c.query(
      `UPDATE payments SET payment_status = $1, paid_at = CASE WHEN $1 = 'Paid' THEN COALESCE($2, NOW()) ELSE paid_at END,
         failed_at = CASE WHEN $1 = 'Failed' THEN NOW() ELSE failed_at END,
         receipt_number = CASE WHEN $1 = 'Paid' THEN COALESCE(receipt_number, $4) ELSE receipt_number END WHERE payment_id = $3`,
      [status, paidAt ?? null, p.payment_id, `SL-RCPT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`]);
    if (p.purpose === "recruitment" && p.recruitment_request_id) {
      if (status === "Paid") {
        await c.query("UPDATE recruitment_requests SET status = 'Recruitment In Progress', updated_at = NOW() WHERE id = $1", [p.recruitment_request_id]);
        await createOpportunitiesFor(c, p.recruitment_request_id);
      } else {
        await c.query("UPDATE recruitment_requests SET status = $2, updated_at = NOW() WHERE id = $1 AND status = 'Payment Processing'",
          [p.recruitment_request_id, status === "Failed" ? "Payment Failed" : "Approved - Payment Required"]);
      }
    }
    if (p.purpose === "featured" && p.job_id && status === "Paid") {
      await c.query("UPDATE jobs SET featured_until = GREATEST(COALESCE(featured_until, NOW()), NOW()) + make_interval(days => $2) WHERE id = $1", [p.job_id, p.featured_days]);
    }
  });
}

/**
 * Resolves a Pending payment the user abandoned or cancelled. Asks the provider first: if it was actually paid we apply that;
 * otherwise the hosted checkout is expired (so it can no longer be paid) and the payment is marked Cancelled.
 * If the provider can't be reached we refuse to guess, because cancelling a payment that was really made could cause a double charge.
 * Returns the final status ("Paid" | "Cancelled").
 */
async function settlePending(row) {
  if (paymentService.isConfigured() && row.provider_transaction_id) {
    let live;
    try {
      live = await paymentService.fetchStatus(row.provider_transaction_id);
    } catch (e) {
      console.error("[payments] status check failed:", e.message);
      throw new HttpError(502, "We couldn't confirm your payment status with the provider. Please try again in a moment.");
    }
    if (live.status === "Paid") {
      await applyPaymentResult(row.provider_transaction_id, "Paid", live.paidAt);
      return "Paid";
    }
    if (live.status !== "Cancelled") {
      try {
        await paymentService.expireCheckout(row.provider_transaction_id);
      } catch (e) {
        console.error("[payments] expire failed:", e.message);
        throw new HttpError(502, "We couldn't close the earlier checkout. Please try again in a moment.");
      }
    }
  }
  await applyPaymentResult(row.provider_transaction_id, "Cancelled");
  return "Cancelled";
}

router.post("/payments/checkout", authenticate, requireRole("employer"), async (req, res) => {
  if (!paymentService.isConfigured()) throw new HttpError(503, "Online payments are not configured on the server yet.");
  const { purpose, recruitmentRequestId, jobId, paymentMethod } = req.body ?? {};
  if (!METHODS.includes(paymentMethod)) throw new HttpError(400, "Choose a payment method.");
  const returnUrl = isAllowedReturnUrl(req.body?.returnUrl, config.allowExpoReturnUrls) ? req.body.returnUrl : "skilllink://payments/return";

  let amount, name, description, requestId = null, job = null, days = null;
  if (purpose === "recruitment") {
    // An abandoned checkout leaves the request in "Payment Processing". Settle it (paid? cancel?) before allowing a new attempt.
    const stale = (await query("SELECT * FROM payments WHERE recruitment_request_id = $1 AND employer_id = $2 AND payment_status = 'Pending'", [recruitmentRequestId ?? null, req.auth.sub])).rows;
    for (const p of stale) await settlePending(p);
    const r = (await query("SELECT id, job_position, commission_amount FROM recruitment_requests WHERE id = $1 AND employer_id = $2 AND status IN ('Approved - Payment Required','Payment Failed')", [recruitmentRequestId, req.auth.sub])).rows[0];
    if (!r) throw new HttpError(404, "This request is not ready for payment.");
    amount = Number(r.commission_amount); requestId = r.id; name = "SkillLink recruitment service"; description = `Recruitment: ${r.job_position}`;
  } else if (purpose === "featured") {
    days = Number(req.body?.days);
    if (!FEATURED_TIERS[days]) throw new HttpError(400, "Choose 7, 14 or 30 days.");
    job = (await query("SELECT id, title FROM jobs WHERE id = $1 AND employer_id = $2 AND status = 'active'", [jobId, req.auth.sub])).rows[0];
    if (!job) throw new HttpError(404, "Only active jobs can be featured.");
    amount = FEATURED_TIERS[days]; name = `Featured job (${days} days)`; description = `Feature: ${job.title}`;
  } else throw new HttpError(400, "Invalid payment purpose.");

  const paymentId = `SL-PAY-${crypto.randomUUID()}`;
  const enc = encodeURIComponent(returnUrl);
  let checkout;
  try {
    checkout = await paymentService.createCheckout({
      amount, currency: "PHP", paymentMethod, name, description, referenceNumber: paymentId,
      successUrl: `${config.baseUrl}/payments/return?result=success&payment=${paymentId}&redirect=${enc}`,
      cancelUrl: `${config.baseUrl}/payments/return?result=cancelled&payment=${paymentId}&redirect=${enc}`,
      metadata: { payment_id: paymentId, employer_id: req.auth.sub, purpose },
    });
  } catch (e) {
    console.error(`[payments] ${paymentService.provider} checkout failed:`, e.message);
    throw new HttpError(502, "The payment provider could not start the checkout. Please try again.");
  }
  await tx(async (c) => {
    await c.query(
      `INSERT INTO payments (payment_id, recruitment_request_id, employer_id, amount, currency, payment_method, payment_status, provider, provider_transaction_id, purpose, job_id, featured_days)
       VALUES ($1,$2,$3,$4,'PHP',$5,'Pending',$6,$7,$8,$9,$10)`,
      [paymentId, requestId, req.auth.sub, amount, paymentMethod, paymentService.provider, checkout.providerTransactionId, purpose, job?.id ?? null, days]);
    if (requestId) await c.query("UPDATE recruitment_requests SET status = 'Payment Processing', updated_at = NOW() WHERE id = $1", [requestId]);
  });
  res.status(201).json({ paymentId, checkoutUrl: checkout.checkoutUrl });
});

/** The app calls this when the user closes or cancels the hosted checkout, so the request becomes payable again. */
router.post("/payments/:id/cancel", authenticate, requireRole("employer"), async (req, res) => {
  const row = (await query("SELECT * FROM payments WHERE payment_id = $1 AND employer_id = $2", [req.params.id, req.auth.sub])).rows[0];
  if (!row) throw new HttpError(404, "Payment not found.");
  if (row.payment_status !== "Pending") return res.json({ status: row.payment_status }); // already final: nothing to do
  res.json({ status: await settlePending(row) });
});

router.get("/payments", authenticate, requireRole("employer"), async (req, res) => {
  const { rows } = await query(`${PAYMENT_SQL} WHERE p.employer_id = $1 ORDER BY p.created_at DESC`, [req.auth.sub]);
  res.json({ payments: rows.map(toPayment) });
});

router.get("/payments/:id", authenticate, requireRole("employer"), async (req, res) => {
  let row = (await query(`${PAYMENT_SQL} WHERE p.payment_id = $1 AND p.employer_id = $2`, [req.params.id, req.auth.sub])).rows[0];
  if (!row) throw new HttpError(404, "Payment not found.");
  // The webhook can lag (or be unreachable in local dev) - ask the provider directly while pending.
  if (["Pending", "Processing"].includes(row.payment_status) && row.provider_transaction_id && paymentService.isConfigured()) {
    try {
      const live = await paymentService.fetchStatus(row.provider_transaction_id);
      if (live.status !== "Pending") {
        await applyPaymentResult(row.provider_transaction_id, live.status, live.paidAt);
        row = (await query(`${PAYMENT_SQL} WHERE p.payment_id = $1`, [req.params.id])).rows[0];
      }
    } catch (e) {
      console.error("Payment status sync failed:", e.message);
    }
  }
  res.json({ payment: toPayment(row) });
});

router.post("/payments/:id/refund", authenticate, requireRole("employer"), async (req, res) => {
  const r = await query("UPDATE payments SET payment_status = 'Refund Requested', refund_requested_at = NOW(), refund_decided_at = NULL, refund_admin_note = '' WHERE payment_id = $1 AND employer_id = $2 AND payment_status = 'Paid' RETURNING payment_id", [req.params.id, req.auth.sub]);
  if (!r.rowCount) throw new HttpError(409, "This payment is not eligible for a refund request.");
  res.json({ status: "Refund Requested" });
});

// ── Provider webhook (no auth; verified by signature) ────────────────────
webhookRouter.post("/payments/webhook", async (req, res) => {
  const received = req.headers[paymentService.webhookHeader];
  const configured = paymentService.isConfigured();
  if (!configured || !paymentService.verifyWebhook(req.rawBody, received)) {
    // Facts only, never the token itself.
    const expected = paymentService.webhookSecret ?? "";
    console.warn(`[payments] webhook rejected: provider=${paymentService.provider} configured=${configured} headerPresent=${Boolean(received)} receivedLength=${received?.length ?? 0} expectedLength=${expected.length} endsMatch=${Boolean(received) && String(received).slice(-4) === expected.slice(-4)}`);
    throw new HttpError(401, "Invalid webhook signature.");
  }
  const event = paymentService.parseWebhook(req.body);
  if (event?.providerTransactionId) await applyPaymentResult(event.providerTransactionId, event.status, event.paidAt);
  res.json({ received: true });
});

export default router;
