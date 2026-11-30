import { config } from "./config.js";
import express from "express";
import helmet from "helmet";
import { pool, query } from "./db.js";
import { HttpError, authenticate, str } from "./lib.js";
import crypto from "node:crypto";
import fs from "node:fs";
import { adminLimiter, apiLimiter } from "./limits.js";
import { isAllowedReturnUrl } from "./validation.js";
import adminRoutes from "./routes/admin.js";
import authRoutes from "./routes/auth.js";
import jobRoutes from "./routes/jobs.js";
import messageRoutes from "./routes/messages.js";
import notificationRoutes from "./routes/notifications.js";
import paymentRoutes, { webhookRouter } from "./routes/payments.js";
import profileRoutes, { publicRouter } from "./routes/profile.js";
import recruitmentRoutes from "./routes/recruitment.js";
import roadmapQuizRoutes, { publicVerifyRouter } from "./routes/roadmap-quiz.js";
import catalogRoutes from "./routes/catalog.js";
import studyRoutes from "./routes/study.js";
import { CODE_PATTERN } from "./roadmap-quiz.js";
import { verifyPageHtml } from "./verify-page.js";


const app = express();
app.set("trust proxy", config.trustProxy);
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(express.json({ limit: "100kb", verify: (req, _res, buf) => { req.rawBody = buf; } }));

// ── Public ───────────────────────────────────────────────────────────────
app.get("/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch {
    res.status(503).json({ status: "error", database: "unavailable" });
  }
});

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
function bridgePage(res, { title, message, target, buttonLabel }) {
  res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'");
  res.type("html").send(`<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title>
<style>body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#F4F8F5;color:#183126;display:flex;min-height:100vh;align-items:center;justify-content:center;margin:0}
.c{background:#fff;border-radius:20px;padding:32px;max-width:380px;margin:16px;text-align:center;box-shadow:0 8px 30px rgba(10,46,26,.12)}
h1{color:#1B5E3C;font-size:22px;margin:0 0 8px}p{line-height:1.5;color:#4a6355}a{display:inline-block;margin-top:12px;background:#1B5E3C;color:#fff;padding:14px 24px;border-radius:14px;text-decoration:none;font-weight:700}</style></head>
<body><div class="c"><h1>${esc(title)}</h1><p>${esc(message)}</p><a id="open" href="${esc(target)}">${esc(buttonLabel)}</a></div>
<script>setTimeout(function(){location.href=${JSON.stringify(target)}},400)</script></body></html>`);
}

// Password-reset emails link here; this page hands the token to the installed app.
app.get("/reset-password", (req, res) => {
  const token = str(String(req.query.token ?? ""), 200);
  bridgePage(res, { title: "Reset your password", message: "Opening SkillLink so you can choose a new password. If nothing happens, tap the button below.", target: `skilllink://reset-password?token=${encodeURIComponent(token)}`, buttonLabel: "Open SkillLink" });
});

// Payment providers redirect here after checkout; this page returns the user to the app.
app.get("/payments/return", (req, res) => {
  const redirect = isAllowedReturnUrl(String(req.query.redirect ?? ""), config.allowExpoReturnUrls) ? String(req.query.redirect) : "skilllink://payments/return";
  const result = req.query.result === "success" ? "success" : "cancelled";
  const sep = redirect.includes("?") ? "&" : "?";
  const target = `${redirect}${sep}result=${result}&payment=${encodeURIComponent(str(String(req.query.payment ?? ""), 80))}`;
  bridgePage(res, { title: result === "success" ? "Payment submitted" : "Payment cancelled", message: "Returning you to SkillLink…", target, buttonLabel: "Back to SkillLink" });
});

// Admin dashboard (static page; every data call it makes needs the admin key). Scripts/styles run only with this response's nonce.
const adminHtml = fs.readFileSync(new URL("./admin/index.html", import.meta.url), "utf8");
app.get("/admin", (_req, res) => {
  const nonce = crypto.randomBytes(16).toString("base64");
  res.setHeader("Content-Security-Policy", `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`);
  res.setHeader("Cache-Control", "no-store");
  res.type("html").send(adminHtml.replaceAll("__NONCE__", nonce));
});

// Public certificate check page, e.g. https://server/verify/SL-CERT-XXXXXXXXXX (linked from the certificate PDF).
app.get("/verify/:code", apiLimiter, async (req, res) => {
  const code = String(req.params.code ?? "").slice(0, 40);
  const row = CODE_PATTERN.test(code) ? (await query("SELECT * FROM roadmap_certificates WHERE code = $1", [code])).rows[0] : null;
  const nonce = crypto.randomBytes(16).toString("base64");
  res.setHeader("Content-Security-Policy", `default-src 'none'; style-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`);
  res.status(row ? 200 : 404).type("html").send(verifyPageHtml(row ? { code: row.code, holderName: row.holder_name, fieldTitle: row.field_title, issuedAt: row.issued_at, tilesCount: row.tiles_count } : null, code, nonce));
});

app.use("/api", publicRouter); // avatars + signed file links (not rate limited: lists load many avatars)
app.use("/api", webhookRouter); // verified by signature

// ── API (rate limited) ───────────────────────────────────────────────────
app.use("/api", apiLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminLimiter, adminRoutes);
app.use("/api", profileRoutes);
app.use("/api/catalog", catalogRoutes); // public roadmap catalog
app.use("/api", studyRoutes); // study videos + watch tracking
app.use("/api", roadmapQuizRoutes);
app.use("/api", publicVerifyRouter);
app.use("/api", jobRoutes);
app.use("/api", messageRoutes);
app.use("/api", notificationRoutes);
app.use("/api", recruitmentRoutes);
app.use("/api", paymentRoutes);

app.post("/api/feedback", authenticate, async (req, res) => {
  const message = str(req.body?.message, 2000);
  if (message.length < 5) throw new HttpError(400, "Please write a little more detail.");
  const rating = Number.isInteger(req.body?.rating) && req.body.rating >= 1 && req.body.rating <= 5 ? req.body.rating : null;
  await query("INSERT INTO feedback (user_id, category, rating, message) VALUES ($1,$2,$3,$4)", [req.auth.sub, str(req.body?.category, 40) || "General", rating, message]);
  res.status(201).json({ success: true });
});

app.use("/api", (_req, _res, next) => next(new HttpError(404, "Not found.")));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, _next) => {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message, ...(err.code ? { code: err.code } : {}) });
  if (err?.code === "LIMIT_FILE_SIZE") return res.status(413).json({ message: "That file is too large." });
  if (err?.type === "entity.parse.failed") return res.status(400).json({ message: "Malformed request." });
  if (err?.code === "22P02") return res.status(400).json({ message: "Invalid identifier." }); // bad uuid text etc.
  // Log what is needed to debug, but never request bodies or database error `detail` (it can contain emails and other values).
  console.error(`[error] ${req.method} ${req.path} code=${err?.code ?? "-"} ${err?.message ?? err}\n${String(err?.stack ?? "").split("\n").slice(1, 4).join("\n")}`);
  res.status(500).json({ message: "Something went wrong on our side. Please try again." });
});

export default app;
