// Sends email through Brevo's HTTPS API (port 443). Needed on hosts that block SMTP ports (e.g. Render's free plan).
// Docs: https://developers.brevo.com  (POST /v3/smtp/email, header "api-key"). Free plan: 300 emails/day.
// Uses a single verified sender address (verify it in Brevo: Senders, Domains & Dedicated IPs -> Senders).

/** Accepts `Name <address@x.com>` or a bare address. */
export function parseFrom(value) {
  const text = String(value ?? "").trim();
  const m = /^"?([^"<]*?)"?\s*<([^>]+)>$/.exec(text);
  return m ? { name: m[1].trim() || "SkillLink", email: m[2].trim() } : { name: "SkillLink", email: text };
}

export class BrevoMailer {
  constructor({ apiKey, from, apiBase = "https://api.brevo.com", timeoutMs = 15000 }) {
    this.apiKey = apiKey;
    this.sender = parseFrom(from);
    this.apiBase = apiBase.replace(/\/$/, "");
    this.timeoutMs = timeoutMs;
  }

  /** Same shape as nodemailer's sendMail, so callers do not care which transport is active. `from` is ignored: the verified sender is used. */
  async sendMail({ to, subject, text, html }) {
    const response = await fetch(`${this.apiBase}/v3/smtp/email`, {
      method: "POST",
      headers: { "api-key": this.apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender: this.sender, to: [{ email: to }], subject, htmlContent: html, textContent: text }),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      const json = await response.json().catch(() => ({}));
      throw new Error(`Brevo ${response.status}: ${json.message || json.code || "request failed"}`);
    }
    return response.json().catch(() => ({}));
  }
}
