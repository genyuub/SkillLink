import nodemailer from "nodemailer";
import { BrevoMailer } from "./mailer-brevo.js";

// EMAIL_PROVIDER=brevo  -> Brevo HTTPS API (works on Render's free plan, which blocks SMTP). Needs BREVO_API_KEY and EMAIL_FROM.
// EMAIL_PROVIDER=smtp   -> classic SMTP (default; fine on your own computer or a paid host). Needs SMTP_* variables.
const provider = (process.env.EMAIL_PROVIDER || "smtp").toLowerCase();
if (!["smtp", "brevo"].includes(provider)) throw new Error(`EMAIL_PROVIDER must be "smtp" or "brevo" (got "${provider}").`);

const smtpConfigured = ["SMTP_HOST", "SMTP_PORT", "SMTP_USER", "SMTP_PASSWORD", "SMTP_FROM"].every((k) => Boolean(process.env[k]));
const brevoConfigured = Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);

export const mailConfigured = provider === "brevo" ? brevoConfigured : smtpConfigured;

export const mailer = !mailConfigured
  ? null
  : provider === "brevo"
    ? new BrevoMailer({ apiKey: process.env.BREVO_API_KEY, from: process.env.EMAIL_FROM })
    : nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT),
        secure: Number(process.env.SMTP_PORT) === 465,
        requireTLS: Number(process.env.SMTP_PORT) !== 465,
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD },
      });
