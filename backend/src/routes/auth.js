import crypto from "node:crypto";
import { Router } from "express";
import { config } from "../config.js";
import { query, tx } from "../db.js";
import { HttpError, authenticate, emailPattern, loadUser, signToken, str } from "../lib.js";
import { authIpLimiter, loginEmailLimiter, resetLimiter } from "../limits.js";
import { mailConfigured, mailer } from "../mailer.js";
import { passwords } from "../password.js";
import { removeStoredFiles } from "../uploads.js";
import { cleanInterests, normalizeUrl, validatePassword } from "../validation.js";

const router = Router();
const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");
const neutral = "If an account with that email exists, a password reset link has been sent.";

/** Wrong passwords answer 403 (not 401) so the mobile app does not mistake them for an expired session. */
async function assertPassword(userId, plain, message) {
  const { rows } = await query("SELECT password_hash FROM auth_accounts WHERE user_id = $1", [userId]);
  const ok = rows[0] && typeof plain === "string" && plain.length > 0 && (await passwords.verify(plain, rows[0].password_hash)).ok;
  if (!ok) throw new HttpError(403, message);
}

router.post("/register", authIpLimiter, async (req, res) => {
  const b = req.body ?? {};
  const email = str(b.email, 254).toLowerCase();
  const password = typeof b.password === "string" ? b.password : "";
  const role = b.role;
  if (!emailPattern.test(email)) throw new HttpError(400, "Enter a valid email address.");
  const passwordError = validatePassword(password, { email });
  if (passwordError) throw new HttpError(400, passwordError);
  if (!["student", "employer"].includes(role)) throw new HttpError(400, "Choose a student or employer account.");
  const firstName = str(b.firstName, 80);
  const lastName = str(b.lastName, 80);
  if (!firstName || !lastName) throw new HttpError(400, "First and last name are required.");
  if (role === "student" && config.studentEmailDomain && !email.endsWith(`@${config.studentEmailDomain}`)) {
    throw new HttpError(400, `Student accounts must use your @${config.studentEmailDomain} email address.`);
  }
  if (role === "employer" && !str(b.company, 120)) throw new HttpError(400, "Company name is required.");
  const website = normalizeUrl(b.companyWebsite);
  if (website === null) throw new HttpError(400, "Enter a valid company website (https://…).");

  // Roadmaps the student picked as career interests become their followed roadmaps, ready on the Roadmap tab.
  const interests = role === "student" ? cleanInterests(b.interests) : [];
  const userId = crypto.randomUUID();
  const hash = await passwords.hash(password);
  try {
    await tx(async (c) => {
      await c.query("INSERT INTO auth_accounts (user_id, email, password_hash, role) VALUES ($1,$2,$3,$4)", [userId, email, hash, role]);
      await c.query(
        `INSERT INTO profiles (user_id, first_name, last_name, course, year_level, company, position, company_address, contact_number, company_website, industry)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
        [userId, firstName, lastName, str(b.course, 120), str(b.yearLevel, 30), str(b.company, 120), str(b.position, 120), str(b.companyAddress, 255), str(b.contactNumber, 40), website, str(b.industry, 120)]
      );
      for (const fieldId of interests) await c.query("INSERT INTO roadmap_follows (user_id, field_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [userId, fieldId]);
    });
  } catch (error) {
    if (error?.code === "23505") throw new HttpError(409, "An account already uses this email address.");
    throw error;
  }
  res.status(201).json({ token: signToken(userId, role, 0), user: await loadUser(userId) });
});

router.post("/login", authIpLimiter, loginEmailLimiter, async (req, res) => {
  const email = str(req.body?.email, 254).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!emailPattern.test(email) || !password) throw new HttpError(400, "Enter your email and password.");
  const { rows } = await query("SELECT user_id, password_hash, role, token_version FROM auth_accounts WHERE email = $1", [email]);
  const account = rows[0];
  let check = { ok: false, needsRehash: false };
  if (account) check = await passwords.verify(password, account.password_hash);
  else await passwords.dummyVerify(password); // same cost as a real check: no account enumeration by timing
  if (!check.ok) throw new HttpError(401, "Invalid email or password.", "bad_credentials");
  if (check.needsRehash) {
    // Transparent upgrade to the preferred algorithm; does NOT revoke existing sessions.
    await query("UPDATE auth_accounts SET password_hash = $1 WHERE user_id = $2", [await passwords.hash(password), account.user_id])
      .catch((e) => console.error("[auth] password rehash failed:", e.code ?? e.message));
  }
  res.json({ token: signToken(account.user_id, account.role, account.token_version), user: await loadUser(account.user_id) });
});

router.get("/me", authenticate, async (req, res) => {
  const user = await loadUser(req.auth.sub);
  if (!user) throw new HttpError(401, "Account no longer exists.", "session_invalid");
  res.json({ user });
});

router.post("/change-password", authIpLimiter, authenticate, async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  const me = (await query("SELECT email FROM auth_accounts WHERE user_id = $1", [req.auth.sub])).rows[0];
  const passwordError = validatePassword(newPassword, { email: me?.email });
  if (passwordError) throw new HttpError(400, passwordError.replace("Password", "New password"));
  await assertPassword(req.auth.sub, currentPassword, "Your current password is incorrect.");
  // Bumping token_version signs out every other device; this device receives a fresh token so it stays signed in.
  const { rows } = await query(
    "UPDATE auth_accounts SET password_hash = $1, token_version = token_version + 1, updated_at = NOW() WHERE user_id = $2 RETURNING token_version, role",
    [await passwords.hash(newPassword), req.auth.sub]
  );
  res.json({ success: true, token: signToken(req.auth.sub, rows[0].role, rows[0].token_version) });
});

router.delete("/account", authIpLimiter, authenticate, async (req, res) => {
  await assertPassword(req.auth.sub, req.body?.password, "Password is incorrect.");
  const files = (await query("SELECT storage_name FROM documents WHERE user_id = $1", [req.auth.sub])).rows.map((r) => r.storage_name);
  try {
    await query("DELETE FROM auth_accounts WHERE user_id = $1", [req.auth.sub]);
  } catch (error) {
    // payments / recruitment requests use ON DELETE RESTRICT to protect financial records
    if (error?.code === "23503") throw new HttpError(409, "This account has payment or recruitment records that must be retained. Contact support to close it.");
    throw error;
  }
  await removeStoredFiles([...files, `avatar-${req.auth.sub}`]);
  res.json({ success: true });
});

router.post("/forgot-password", resetLimiter, async (req, res) => {
  const email = str(req.body?.email, 254).toLowerCase();
  if (!emailPattern.test(email)) throw new HttpError(400, "Enter a valid email address.");
  // Answered the same way for every address, so this does not reveal which emails have accounts.
  if (!mailConfigured) throw new HttpError(503, "Password reset emails are not available right now. Please contact support.");
  const account = (await query("SELECT user_id FROM auth_accounts WHERE email = $1", [email])).rows[0];
  if (account) {
    const raw = crypto.randomBytes(48).toString("base64url");
    await query("UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL", [account.user_id]);
    await query("INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,$3)", [account.user_id, hashToken(raw), new Date(Date.now() + 45 * 60 * 1000)]);
    const link = `${config.baseUrl}/reset-password?token=${encodeURIComponent(raw)}`;
    try {
      await mailer.sendMail({
        from: process.env.SMTP_FROM,
        to: email,
        subject: "Reset your SkillLink password",
        text: `We received a request to reset your SkillLink password.\n\nOpen this link on your phone to choose a new password:\n${link}\n\nThis link expires in 45 minutes. If you did not request this, you can ignore this email.\n\nSkillLink - Your Skills. Our Future.`,
        html: `<div style="font-family:Arial,sans-serif;color:#183126;max-width:560px;margin:auto"><h1 style="color:#1B5E3C">SkillLink</h1><p>We received a request to reset your SkillLink password.</p><p><a href="${link}" style="display:inline-block;background:#1B5E3C;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:bold">Reset password</a></p><p>Open this on the phone where SkillLink is installed. The link expires in 45 minutes. If you didn't request it, ignore this email.</p></div>`,
      });
    } catch (e) {
      console.error("[auth] reset email failed:", e.code ?? e.message);
      throw new HttpError(503, "We couldn't send the reset email right now. Please try again later.");
    }
  }
  res.json({ message: neutral });
});

router.get("/reset-password/validate", resetLimiter, async (req, res) => {
  const token = String(req.query.token ?? "");
  const ok = token && (await query("SELECT 1 FROM password_reset_tokens WHERE token_hash = $1 AND used_at IS NULL AND expires_at > NOW()", [hashToken(token)])).rowCount;
  if (!ok) throw new HttpError(400, "Invalid or expired reset link.");
  res.json({ valid: true });
});

router.post("/reset-password", resetLimiter, async (req, res) => {
  const { token, password } = req.body ?? {};
  if (typeof token !== "string" || !token) throw new HttpError(400, "Invalid or expired reset link.");
  await tx(async (c) => {
    const found = (await c.query(
      `SELECT t.user_id, a.email FROM password_reset_tokens t JOIN auth_accounts a ON a.user_id = t.user_id
       WHERE t.token_hash = $1 AND t.used_at IS NULL AND t.expires_at > NOW() FOR UPDATE OF t`, [hashToken(token)])).rows[0];
    if (!found) throw new HttpError(400, "Invalid or expired reset link.");
    const passwordError = validatePassword(password, { email: found.email });
    if (passwordError) throw new HttpError(400, passwordError);
    await c.query("UPDATE auth_accounts SET password_hash = $1, token_version = token_version + 1, updated_at = NOW() WHERE user_id = $2", [await passwords.hash(password), found.user_id]);
    await c.query("UPDATE password_reset_tokens SET used_at = NOW() WHERE user_id = $1 AND used_at IS NULL", [found.user_id]);
  });
  res.json({ success: true });
});

export default router;
