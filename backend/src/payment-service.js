import crypto from "node:crypto";
import { XenditService } from "./payment-xendit.js";

const API = "https://api.paymongo.com/v1";
// SkillLink method -> PayMongo checkout payment_method_types value
const METHOD_MAP = { gcash: "gcash", maya: "paymaya", card: "card", online_banking: "dob" };

/**
 * PayMongo adapter (Philippines: GCash, Maya, cards, online banking).
 * Docs: https://developers.paymongo.com/docs/checkout-implementation
 */
export class PaymentService {
  constructor({ provider, secretKey, webhookSecret }) {
    this.provider = provider || "paymongo";
    this.secretKey = secretKey;
    this.webhookSecret = webhookSecret;
    this.webhookHeader = "paymongo-signature";
  }

  isConfigured() {
    return Boolean(this.secretKey);
  }

  async #request(method, path, body) {
    const response = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Basic ${Buffer.from(`${this.secretKey}:`).toString("base64")}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const json = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = json?.errors?.[0]?.detail || `PayMongo responded with ${response.status}`;
      const error = new Error(detail);
      error.providerStatus = response.status;
      throw error;
    }
    return json;
  }

  async createCheckout({ amount, currency, paymentMethod, name, description, referenceNumber, successUrl, cancelUrl, metadata }) {
    const type = METHOD_MAP[paymentMethod];
    if (!type) throw new Error("Unsupported payment method.");
    const json = await this.#request("POST", "/checkout_sessions", {
      data: {
        attributes: {
          line_items: [{ currency, amount: Math.round(amount * 100), name, description, quantity: 1 }],
          payment_method_types: [type],
          description,
          reference_number: referenceNumber,
          success_url: successUrl,
          cancel_url: cancelUrl,
          send_email_receipt: false,
          show_description: true,
          show_line_items: true,
          metadata,
        },
      },
    });
    return { providerTransactionId: json.data.id, checkoutUrl: json.data.attributes.checkout_url };
  }

  /** Asks PayMongo for the current state of a checkout session (used when the webhook has not arrived yet). */
  async fetchStatus(providerTransactionId) {
    const json = await this.#request("GET", `/checkout_sessions/${encodeURIComponent(providerTransactionId)}`);
    const a = json.data.attributes;
    const payment = a.payments?.[0]?.attributes;
    if (payment?.status === "paid" || a.payment_intent?.attributes?.status === "succeeded") {
      return { status: "Paid", paidAt: payment?.paid_at ? new Date(payment.paid_at * 1000) : new Date() };
    }
    if (a.status === "expired") return { status: "Cancelled" };
    return { status: "Pending" };
  }

  /** Expires a hosted checkout session so it can no longer be paid (used when the user cancels or retries). */
  async expireCheckout(providerTransactionId) {
    await this.#request("POST", `/checkout_sessions/${encodeURIComponent(providerTransactionId)}/expire`);
  }

  /** PayMongo signs `${timestamp}.${rawBody}` with HMAC-SHA256; header: t=...,te=<test sig>,li=<live sig> */
  verifyWebhook(rawBody, header) {
    if (!this.webhookSecret || !header || !rawBody) return false;
    const parts = Object.fromEntries(String(header).split(",").map((p) => p.split("=")));
    if (!parts.t) return false;
    const expected = crypto.createHmac("sha256", this.webhookSecret).update(`${parts.t}.${rawBody.toString("utf8")}`).digest("hex");
    return [parts.te, parts.li].filter(Boolean).some((sig) => sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)));
  }

  /** Normalises a PayMongo event. Returns { providerTransactionId, status } or null for events we ignore. */
  parseWebhook(payload) {
    const event = payload?.data?.attributes;
    if (event?.type === "checkout_session.payment.paid") {
      const session = event.data;
      const paidAt = session?.attributes?.payments?.[0]?.attributes?.paid_at;
      return { providerTransactionId: session?.id, status: "Paid", paidAt: paidAt ? new Date(paidAt * 1000) : new Date() };
    }
    return null;
  }
}

const credentials = { secretKey: process.env.PAYMENT_SECRET_KEY, webhookSecret: process.env.PAYMENT_WEBHOOK_SECRET };
const selected = (process.env.PAYMENT_PROVIDER || "paymongo").toLowerCase();
if (!["paymongo", "xendit"].includes(selected)) throw new Error(`PAYMENT_PROVIDER must be "paymongo" or "xendit" (got "${selected}").`);

export const paymentService = selected === "xendit" ? new XenditService(credentials) : new PaymentService({ provider: "paymongo", ...credentials });