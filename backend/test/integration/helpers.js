// Integration-test harness. Talks to the REAL Express app and a REAL PostgreSQL database.
//
//   TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/skilllink_test npm run test:integration
//
// Use a dedicated database whose name contains "test": the suite creates users/jobs/payments and never cleans them up.
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const TEST_DB = process.env.TEST_DATABASE_URL ?? "";
export const enabled = Boolean(TEST_DB);
export const skip = enabled ? false : "TEST_DATABASE_URL is not set (see test/integration/helpers.js)";
export const WEBHOOK_SECRET = "whsk_test_secret";
export const ADMIN_KEY = "test-admin-key-0123456789abcdef";
export const PASSWORD = "Tr1cky-passphrase!";

const backendDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), "skilllink-test-"));

if (enabled) {
  if (!/test/i.test(new URL(TEST_DB).pathname)) throw new Error("Refusing to run: TEST_DATABASE_URL must point at a database whose name contains 'test'.");
  Object.assign(process.env, {
    DATABASE_URL: TEST_DB, JWT_SECRET: crypto.randomBytes(48).toString("base64url"), APP_BASE_URL: "http://localhost:4000", UPLOAD_DIR: uploadDir,
    NODE_ENV: "test", REQUIRE_EMPLOYER_VERIFICATION: "true", ADMIN_API_KEY: ADMIN_KEY, PAYMENT_SECRET_KEY: "sk_test_dummy", PAYMENT_WEBHOOK_SECRET: WEBHOOK_SECRET,
    API_RATE_LIMIT_PER_MIN: "1000000", AUTH_RATE_LIMIT_PER_IP: "1000000", PASSWORD_HASH: "bcrypt",
    // Empty (not deleted) so a developer's .env cannot switch real email / payment settings on during tests.
    SMTP_HOST: "", SMTP_PORT: "", SMTP_USER: "", SMTP_PASSWORD: "", SMTP_FROM: "",
  });
}

let server;
export let base = "";
export let db; // pg pool, for seeding rows the API intentionally cannot create (verification, payments)
export let lib; // src/lib.js (token helpers)

export async function start() {
  execFileSync(process.execPath, ["scripts/migrate.js"], { cwd: backendDir, env: process.env, stdio: "pipe" });
  const { default: app } = await import("../../src/app.js");
  ({ pool: db } = await import("../../src/db.js"));
  lib = await import("../../src/lib.js");
  await new Promise((resolve) => { server = app.listen(0, "127.0.0.1", resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
}

export async function stop() {
  await new Promise((resolve) => (server ? server.close(resolve) : resolve()));
  await db?.end();
  fs.rmSync(uploadDir, { recursive: true, force: true });
}

export const uploadCount = () => fs.readdirSync(uploadDir).length;

/** @returns {{status:number, json:any, headers:Headers, body:Buffer}} */
export async function api(method, route, { token, body, form, headers = {} } = {}) {
  const res = await fetch(`${base}${route}`, {
    method,
    headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  let json = null;
  try { json = JSON.parse(buf.toString("utf8")); } catch { /* binary or empty body */ }
  return { status: res.status, json, headers: res.headers, body: buf };
}

const uniq = () => crypto.randomBytes(5).toString("hex");

export async function registerUser(role, overrides = {}) {
  const email = `${role}-${uniq()}@skilllink-test.example`;
  const payload = role === "student"
    ? { role, email, password: PASSWORD, firstName: "Test", lastName: "Student", course: "BS Information Technology", yearLevel: "3rd", ...overrides }
    : { role, email, password: PASSWORD, firstName: "Test", lastName: "Employer", company: `Acme ${uniq()}`, companyAddress: "Cebu City", ...overrides };
  const r = await api("POST", "/api/auth/register", { body: payload });
  if (r.status !== 201) throw new Error(`register failed: ${r.status} ${JSON.stringify(r.json)}`);
  return { token: r.json.token, user: r.json.user, email, password: payload.password };
}

export const verifyEmployer = (userId) => db.query("UPDATE profiles SET verification_status = 'verified', verified_at = NOW() WHERE user_id = $1", [userId]);

export async function createActiveJob(employer, overrides = {}) {
  const r = await api("POST", "/api/employer/jobs", {
    token: employer.token,
    body: { title: `Job ${uniq()}`, description: "Build things.", jobType: "Internship", workMode: "Remote", category: "Web Development", status: "active", ...overrides },
  });
  if (r.status !== 201) throw new Error(`create job failed: ${r.status} ${JSON.stringify(r.json)}`);
  return r.json.job;
}

export const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);

export function fileForm(field, bytes, filename, declaredType, fields = {}) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.append(k, v);
  form.append(field, new Blob([bytes], { type: declaredType }), filename);
  return form;
}
