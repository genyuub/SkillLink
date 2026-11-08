import crypto from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { PaymentService } from "../../src/payment-service.js";

const secret = "whsk_test_secret";
const svc = new PaymentService({ provider: "paymongo", secretKey: "sk_test_x", webhookSecret: secret });
const sign = (t, body, key = secret) => crypto.createHmac("sha256", key).update(`${t}.${body}`).digest("hex");
const body = Buffer.from(JSON.stringify({ data: { attributes: { type: "checkout_session.payment.paid", data: { id: "cs_123", attributes: { payments: [{ attributes: { paid_at: 1700000000 } }] } } } } }));

test("verifyWebhook accepts a correctly signed payload (test-mode `te` and live-mode `li` slots)", () => {
  const t = "1700000000";
  assert.equal(svc.verifyWebhook(body, `t=${t},te=${sign(t, body)},li=`), true);
  assert.equal(svc.verifyWebhook(body, `t=${t},te=,li=${sign(t, body)}`), true);
});

test("verifyWebhook rejects tampered body, wrong secret, missing parts and garbage", () => {
  const t = "1700000000";
  assert.equal(svc.verifyWebhook(Buffer.from(body.toString() + " "), `t=${t},te=${sign(t, body)}`), false);
  assert.equal(svc.verifyWebhook(body, `t=${t},te=${sign(t, body, "other-secret")}`), false);
  assert.equal(svc.verifyWebhook(body, `te=${sign(t, body)}`), false); // no timestamp
  assert.equal(svc.verifyWebhook(body, `t=${t},te=abc`), false); // wrong length
  assert.equal(svc.verifyWebhook(body, undefined), false);
  assert.equal(svc.verifyWebhook(undefined, `t=${t},te=x`), false);
  assert.equal(new PaymentService({ secretKey: "k" }).verifyWebhook(body, `t=${t},te=${sign(t, body)}`), false); // secret not configured
});

test("parseWebhook maps the paid event and ignores everything else", () => {
  const ev = svc.parseWebhook(JSON.parse(body.toString()));
  assert.equal(ev.providerTransactionId, "cs_123");
  assert.equal(ev.status, "Paid");
  assert.equal(ev.paidAt.getTime(), 1700000000 * 1000);
  assert.equal(svc.parseWebhook({ data: { attributes: { type: "payment.failed" } } }), null);
  assert.equal(svc.parseWebhook(null), null);
});
