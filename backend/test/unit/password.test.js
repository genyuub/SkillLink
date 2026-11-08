import assert from "node:assert/strict";
import { test } from "node:test";
import { createPasswordService } from "../../src/password-core.js";

// These tests exercise the MIGRATION DECISION LOGIC with stand-in hashers (marked so you can see which one produced a hash).
// They do not exercise real bcrypt or Argon2id; run the integration tests (npm test with TEST_DATABASE_URL) for that.
const fakeBcrypt = { hash: async (p) => `$2b$12$fake:${p}`, compare: async (p, h) => h === `$2b$12$fake:${p}` };
const fakeArgon = { hash: async (p) => `$argon2id$fake:${p}`, verify: async (h, p) => h === `$argon2id$fake:${p}` };

test("bcrypt-preferred: verifies bcrypt, never asks for rehash", async () => {
  const svc = createPasswordService({ bcrypt: fakeBcrypt, preferred: "bcrypt" });
  const stored = await svc.hash("correct horse");
  assert.deepEqual(await svc.verify("correct horse", stored), { ok: true, needsRehash: false });
  assert.deepEqual(await svc.verify("wrong", stored), { ok: false, needsRehash: false });
});

test("argon2id-preferred: legacy bcrypt hashes verify and are flagged for rehash only on a correct password", async () => {
  const svc = createPasswordService({ bcrypt: fakeBcrypt, argon2: fakeArgon, preferred: "argon2id" });
  const legacy = await fakeBcrypt.hash("old password");
  assert.deepEqual(await svc.verify("old password", legacy), { ok: true, needsRehash: true });
  assert.deepEqual(await svc.verify("nope", legacy), { ok: false, needsRehash: false });
  const fresh = await svc.hash("new password");
  assert.ok(fresh.startsWith("$argon2id$"));
  assert.deepEqual(await svc.verify("new password", fresh), { ok: true, needsRehash: false });
});

test("rollback safety: argon2id hashes are flagged for rehash when bcrypt is preferred again", async () => {
  const svc = createPasswordService({ bcrypt: fakeBcrypt, argon2: fakeArgon, preferred: "bcrypt" });
  assert.deepEqual(await svc.verify("pw", await fakeArgon.hash("pw")), { ok: true, needsRehash: true });
});

test("fails fast on misconfiguration instead of locking users out", async () => {
  assert.throws(() => createPasswordService({ bcrypt: fakeBcrypt, preferred: "argon2id" }), /@node-rs\/argon2/);
  const svc = createPasswordService({ bcrypt: fakeBcrypt, preferred: "bcrypt" });
  await assert.rejects(svc.verify("pw", "$argon2id$fake:pw"), /not installed/);
});

test("unknown hash formats never verify; dummyVerify does not throw", async () => {
  const svc = createPasswordService({ bcrypt: fakeBcrypt, preferred: "bcrypt" });
  assert.deepEqual(await svc.verify("pw", "plaintext-password"), { ok: false, needsRehash: false });
  assert.deepEqual(await svc.verify("pw", null), { ok: false, needsRehash: false });
  await svc.dummyVerify("anything");
});
