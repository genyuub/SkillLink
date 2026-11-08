import crypto from "node:crypto";
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { PDF, PNG, WEBHOOK_SECRET, api, base, db, fileForm, registerUser, skip, start, stop, uploadCount, verifyEmployer } from "./helpers.js";

describe("file uploads are verified by content, not by declared type", { skip }, () => {
  let student;
  before(async () => { await start(); student = await registerUser("student"); });
  after(stop);

  it("accepts a real PDF and records the DETECTED type", async () => {
    const r = await api("POST", "/api/documents", { token: student.token, form: fileForm("file", PDF, "cv.pdf", "application/octet-stream", { type: "resume", name: "CV" }) });
    assert.equal(r.status, 201);
    assert.equal(r.json.document.mimeType, "application/pdf");
    const link = await api("GET", `/api/documents/${r.json.document.id}/link`, { token: student.token });
    const served = await fetch(`${base}${new URL(link.json.url).pathname}`);
    assert.equal(served.status, 200);
    assert.equal(served.headers.get("content-type"), "application/pdf");
    assert.equal(served.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(Buffer.from(await served.arrayBuffer()), PDF);
  });

  it("rejects HTML or executables disguised as PDF/PNG, and deletes what it stored", async () => {
    const before = uploadCount();
    const html = await api("POST", "/api/documents", { token: student.token, form: fileForm("file", Buffer.from("<html><script>alert(1)</script></html>"), "cv.pdf", "application/pdf", { type: "resume" }) });
    const exe = await api("POST", "/api/documents", { token: student.token, form: fileForm("file", Buffer.from("MZ\x90\x00\x03"), "photo.png", "image/png", { type: "other" }) });
    assert.equal(html.status, 400);
    assert.equal(exe.status, 400);
    assert.equal(uploadCount(), before);
  });

  it("rejects files over 10 MB with 413 and unknown document types with 400", async () => {
    const big = Buffer.concat([PDF, Buffer.alloc(10 * 1024 * 1024)]);
    assert.equal((await api("POST", "/api/documents", { token: student.token, form: fileForm("file", big, "big.pdf", "application/pdf", { type: "resume" }) })).status, 413);
    assert.equal((await api("POST", "/api/documents", { token: student.token, form: fileForm("file", PDF, "x.pdf", "application/pdf", { type: "business_registration" }) })).status, 400); // employer-only type
  });

  it("profile photo: real image accepted and served with the right type; script content rejected", async () => {
    const ok = await api("POST", "/api/profile/photo", { token: student.token, form: fileForm("photo", PNG, "me.png", "image/png") });
    assert.equal(ok.status, 200);
    const img = await fetch(`${base}${ok.json.user.photoUrl}`);
    assert.equal(img.headers.get("content-type"), "image/png");
    const bad = await api("POST", "/api/profile/photo", { token: student.token, form: fileForm("photo", Buffer.from("<svg onload=alert(1)>"), "me.png", "image/png") });
    assert.equal(bad.status, 400);
  });
});

describe("payments: webhook verification, idempotency, ownership", { skip }, () => {
  let employer, other, requestId, paymentId, providerId;
  const sign = (body, t = String(Math.floor(Date.now() / 1000)), key = WEBHOOK_SECRET) => `t=${t},te=${crypto.createHmac("sha256", key).update(`${t}.${body}`).digest("hex")},li=`;
  const paidEvent = () => JSON.stringify({ data: { attributes: { type: "checkout_session.payment.paid", data: { id: providerId, attributes: { payments: [{ attributes: { paid_at: Math.floor(Date.now() / 1000) } }] } } } } });
  const post = (body, signature) => fetch(`${base}/api/payments/webhook`, { method: "POST", headers: { "Content-Type": "application/json", ...(signature ? { "Paymongo-Signature": signature } : {}) }, body });

  before(async () => {
    await start();
    [employer, other] = await Promise.all([registerUser("employer"), registerUser("employer")]);
    await verifyEmployer(employer.user.id);
    // The API deliberately has no "mark as paid" endpoint, so seed a request that is mid-checkout directly in the database.
    const tag = crypto.randomBytes(4).toString("hex");
    requestId = `RR-test-${tag}`; paymentId = `SL-PAY-test-${tag}`; providerId = `cs_test_${tag}`;
    await db.query(`INSERT INTO recruitment_requests (id, employer_id, job_position, company, candidates_needed, commission_amount, status, required_skills) VALUES ($1,$2,'Dev','Acme',1,1500,'Payment Processing','{React}')`, [requestId, employer.user.id]);
    await db.query(`INSERT INTO payments (payment_id, recruitment_request_id, employer_id, amount, payment_method, payment_status, provider, provider_transaction_id, purpose) VALUES ($1,$2,$3,1500,'gcash','Pending','paymongo',$4,'recruitment')`, [paymentId, requestId, employer.user.id, providerId]);
  });
  after(stop);

  it("rejects webhooks with a missing, forged, or tampered signature (401) and changes nothing", async () => {
    const body = paidEvent();
    assert.equal((await post(body)).status, 401);
    assert.equal((await post(body, sign(body, undefined, "wrong-secret"))).status, 401);
    assert.equal((await post(body + " ", sign(body))).status, 401);
    const row = await db.query("SELECT payment_status FROM payments WHERE payment_id = $1", [paymentId]);
    assert.equal(row.rows[0].payment_status, "Pending");
  });

  it("a correctly signed 'paid' event marks the payment Paid, starts recruitment, issues one receipt, and is idempotent", async () => {
    const body = paidEvent();
    assert.equal((await post(body, sign(body))).status, 200);
    const first = await api("GET", `/api/payments/${paymentId}`, { token: employer.token });
    assert.equal(first.json.payment.paymentStatus, "Paid");
    assert.match(first.json.payment.receiptNumber, /^SL-RCPT-/);
    assert.equal((await post(body, sign(body))).status, 200); // provider retry
    const second = await api("GET", `/api/payments/${paymentId}`, { token: employer.token });
    assert.equal(second.json.payment.receiptNumber, first.json.payment.receiptNumber);
    const req = await api("GET", `/api/recruitment/requests/${requestId}`, { token: employer.token });
    assert.equal(req.json.request.status, "Recruitment In Progress");
  });

  it("cancelling an already-paid payment is a no-op that reports Paid", async () => {
    const r = await api("POST", `/api/payments/${paymentId}/cancel`, { token: employer.token });
    assert.equal(r.status, 200);
    assert.equal(r.json.status, "Paid");
  });

  it("other employers cannot see, cancel, or refund this payment", async () => {
    assert.equal((await api("GET", `/api/payments/${paymentId}`, { token: other.token })).status, 404);
    assert.equal((await api("POST", `/api/payments/${paymentId}/cancel`, { token: other.token })).status, 404);
    assert.equal((await api("POST", `/api/payments/${paymentId}/refund`, { token: other.token })).status, 409);
    assert.equal((await api("GET", "/api/payments", { token: other.token })).json.payments.length, 0);
  });

  it("checkout validates input before any provider call", async () => {
    const r = await api("POST", "/api/payments/checkout", { token: employer.token, body: { purpose: "recruitment", recruitmentRequestId: requestId, paymentMethod: "bitcoin" } });
    assert.equal(r.status, 400);
    const r2 = await api("POST", "/api/payments/checkout", { token: employer.token, body: { purpose: "gift", paymentMethod: "gcash" } });
    assert.equal(r2.status, 400);
  });
});
