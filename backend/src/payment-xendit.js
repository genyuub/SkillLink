import crypto from "node:crypto";

export class XenditService {
  constructor({ secretKey, webhookSecret, apiBase = "https://api.xendit.co", invoiceDurationSeconds = 24 * 60 * 60 }) {
    this.provider = "xendit";
    this.secretKey = secretKey;
    this.webhookSecret = webhookSecret;
    this.apiBase = apiBase.replace(/\/$/, "");
    this.invoiceDurationSeconds = invoiceDurationSeconds;
    this.webhookHeader = "x-callback-token";
  }

  isConfigured() {
    return Boolean(this.secretKey);
  }

  async #request(method, path, body) {
    const response = await fetch(`${this.apiBase}${path}`, {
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
      const error = new Error(json?.message || json?.error_code || `Xendit responded with ${response.status}`);
      error.providerStatus = response.status;
      error.providerCode = json?.error_code;
      throw error;
    }
    return json;
  }

  async createCheckout({ amount, currency, description, referenceNumber, successUrl, cancelUrl }) {
    const json = await this.#request("POST", "/v2/invoices", {
      external_id: referenceNumber,
      amount: Math.round(amount * 100) / 100,
      currency,
      description,
      invoice_duration: this.invoiceDurationSeconds,
      success_redirect_url: successUrl,
      failure_redirect_url: cancelUrl,
    });
    return { providerTransactionId: json.id, checkoutUrl: json.invoice_url };
  }

  async fetchStatus(providerTransactionId) {
    const json = await this.#request("GET", `/v2/invoices/${encodeURIComponent(providerTransactionId)}`);
    if (json.status === "PAID" || json.status === "SETTLED") return { status: "Paid", paidAt: json.paid_at ? new Date(json.paid_at) : new Date() };
    if (json.status === "EXPIRED") return { status: "Cancelled" };
    return { status: "Pending" };
  }

  async expireCheckout(providerTransactionId) {
    await this.#request("POST", `/invoices/${encodeURIComponent(providerTransactionId)}/expire!`);
  }

  verifyWebhook(_rawBody, token) {
    if (!this.webhookSecret || typeof token !== "string" || !token) return false;
    const a = crypto.createHash("sha256").update(token).digest();
    const b = crypto.createHash("sha256").update(this.webhookSecret).digest();
    return crypto.timingSafeEqual(a, b);
  }

  parseWebhook(payload) {
    if (!payload || typeof payload !== "object" || !payload.id || !payload.external_id) return null;
    if (payload.status === "PAID" || payload.status === "SETTLED") return { providerTransactionId: payload.id, status: "Paid", paidAt: payload.paid_at ? new Date(payload.paid_at) : new Date() };
    if (payload.status === "EXPIRED") return { providerTransactionId: payload.id, status: "Cancelled" };
    return null;
  }
}