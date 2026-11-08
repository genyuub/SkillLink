import assert from "node:assert/strict";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { after, before, describe, it } from "node:test";
import { PASSWORD, api, db, lib, registerUser, skip, start, stop } from "./helpers.js";

describe("authentication & sessions (real API + real database)", { skip }, () => {
  before(start);
  after(stop);

  it("registers a student, returns a token, and /me works with it", async () => {
    const { token, user } = await registerUser("student");
    assert.equal(user.role, "student");
    const me = await api("GET", "/api/auth/me", { token });
    assert.equal(me.status, 200);
    assert.equal(me.json.user.id, user.id);
    assert.equal(me.json.user.password_hash, undefined);
  });

  it("never stores a plaintext password", async () => {
    const { user } = await registerUser("student");
    const { rows } = await db.query("SELECT password_hash FROM auth_accounts WHERE user_id = $1", [user.id]);
    assert.ok(!rows[0].password_hash.includes(PASSWORD));
    assert.match(rows[0].password_hash, /^\$(2[aby]|argon2id)\$/);
  });

  it("rejects duplicate emails (409), weak and too-long passwords (400), and bad websites", async () => {
    const a = await registerUser("student");
    const dup = await api("POST", "/api/auth/register", { body: { role: "student", email: a.email, password: PASSWORD, firstName: "A", lastName: "B" } });
    assert.equal(dup.status, 409);
    const weak = await api("POST", "/api/auth/register", { body: { role: "student", email: "weak@skilllink-test.example", password: "Password123", firstName: "A", lastName: "B" } });
    assert.equal(weak.status, 400);
    const long = await api("POST", "/api/auth/register", { body: { role: "student", email: "long@skilllink-test.example", password: "x".repeat(80), firstName: "A", lastName: "B" } });
    assert.equal(long.status, 400);
    const site = await api("POST", "/api/auth/register", { body: { role: "employer", email: "site@skilllink-test.example", password: PASSWORD, firstName: "A", lastName: "B", company: "C", companyWebsite: "javascript:alert(1)" } });
    assert.equal(site.status, 400);
  });

  it("login: wrong password and unknown email give the same 401 message", async () => {
    const { email } = await registerUser("student");
    const wrong = await api("POST", "/api/auth/login", { body: { email, password: "definitely-wrong-1" } });
    const unknown = await api("POST", "/api/auth/login", { body: { email: "nobody@skilllink-test.example", password: "definitely-wrong-1" } });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.json.message, unknown.json.message);
  });

  it("requires a token for protected routes and rejects garbage tokens with code session_invalid", async () => {
    assert.equal((await api("GET", "/api/jobs")).status, 401);
    const bad = await api("GET", "/api/auth/me", { token: "not.a.jwt" });
    assert.equal(bad.status, 401);
    assert.equal(bad.json.code, "session_invalid");
  });

  it("a wrong current password is 403, NOT 401, so the app does not log the user out", async () => {
    const { token } = await registerUser("student");
    const r = await api("POST", "/api/auth/change-password", { token, body: { currentPassword: "wrong-password-1", newPassword: "An0ther-passphrase!" } });
    assert.equal(r.status, 403);
    assert.equal((await api("GET", "/api/auth/me", { token })).status, 200); // session still valid
  });

  it("changing the password revokes old tokens everywhere and returns a fresh token for this device", async () => {
    const { token: oldToken, email } = await registerUser("student");
    const r = await api("POST", "/api/auth/change-password", { token: oldToken, body: { currentPassword: PASSWORD, newPassword: "An0ther-passphrase!" } });
    assert.equal(r.status, 200);
    assert.ok(r.json.token);
    const stale = await api("GET", "/api/auth/me", { token: oldToken });
    assert.equal(stale.status, 401);
    assert.equal(stale.json.code, "session_invalid");
    assert.equal((await api("GET", "/api/auth/me", { token: r.json.token })).status, 200);
    assert.equal((await api("POST", "/api/auth/login", { body: { email, password: PASSWORD } })).status, 401); // old password dead
    assert.equal((await api("POST", "/api/auth/login", { body: { email, password: "An0ther-passphrase!" } })).status, 200);
  });

  it("password reset (token seeded in the DB, as SMTP is not configured in tests) revokes sessions and consumes the token", async () => {
    const { token, user, email } = await registerUser("student");
    const raw = crypto.randomBytes(32).toString("base64url");
    await db.query("INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES ($1,$2,NOW() + interval '10 minutes')", [user.id, crypto.createHash("sha256").update(raw).digest("hex")]);
    assert.equal((await api("GET", `/api/auth/reset-password/validate?token=${raw}`)).status, 200);
    const weak = await api("POST", "/api/auth/reset-password", { body: { token: raw, password: "Password123" } });
    assert.equal(weak.status, 400); // weak password must not consume the token
    const ok = await api("POST", "/api/auth/reset-password", { body: { token: raw, password: "Brand-new-pass-9" } });
    assert.equal(ok.status, 200);
    assert.equal((await api("GET", "/api/auth/me", { token })).status, 401);
    assert.equal((await api("POST", "/api/auth/reset-password", { body: { token: raw, password: "Yet-another-one-9" } })).status, 400); // single use
    assert.equal((await api("POST", "/api/auth/login", { body: { email, password: "Brand-new-pass-9" } })).status, 200);
  });

  it("forgot-password answers 503 when email is not configured (and never reveals whether the account exists)", async () => {
    const { email } = await registerUser("student");
    assert.equal((await api("POST", "/api/auth/forgot-password", { body: { email } })).status, 503);
    assert.equal((await api("POST", "/api/auth/forgot-password", { body: { email: "ghost@skilllink-test.example" } })).status, 503);
  });

  it("a signed-document link token cannot be used as a login token", async () => {
    const link = lib.signFileToken(crypto.randomUUID());
    const r = await api("GET", "/api/auth/me", { token: link });
    assert.equal(r.status, 401);
  });

  it("tokens issued before this release (no typ/tv claims) still work, so existing users stay signed in", async () => {
    const { user } = await registerUser("student");
    const legacy = jwt.sign({ sub: user.id, role: "student" }, process.env.JWT_SECRET, { expiresIn: "1h" });
    assert.equal((await api("GET", "/api/auth/me", { token: legacy })).status, 200);
  });

  it("tokens signed with another algorithm or secret are rejected", async () => {
    const { user } = await registerUser("student");
    const wrongSecret = jwt.sign({ sub: user.id, role: "student", typ: "access", tv: 0 }, "x".repeat(40));
    assert.equal((await api("GET", "/api/auth/me", { token: wrongSecret })).status, 401);
    const none = `${Buffer.from('{"alg":"none","typ":"JWT"}').toString("base64url")}.${Buffer.from(JSON.stringify({ sub: user.id, role: "student" })).toString("base64url")}.`;
    assert.equal((await api("GET", "/api/auth/me", { token: none })).status, 401);
  });

  it("deleting the account invalidates its token; wrong password on delete is 403 and deletes nothing", async () => {
    const { token } = await registerUser("student");
    assert.equal((await api("DELETE", "/api/auth/account", { token, body: { password: "wrong-password-1" } })).status, 403);
    assert.equal((await api("GET", "/api/auth/me", { token })).status, 200);
    assert.equal((await api("DELETE", "/api/auth/account", { token, body: { password: PASSWORD } })).status, 200);
    assert.equal((await api("GET", "/api/auth/me", { token })).status, 401);
  });

  it("the 11th failed sign-in for one account is rate limited with a JSON message the app can show", async () => {
    const { email } = await registerUser("student");
    let last;
    for (let i = 0; i < 11; i++) last = await api("POST", "/api/auth/login", { body: { email, password: `wrong-password-${i}` } });
    assert.equal(last.status, 429);
    assert.ok(last.json.message);
  });
});
