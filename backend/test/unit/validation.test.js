import assert from "node:assert/strict";
import { test } from "node:test";
import { isAllowedReturnUrl, normalizeUrl, validatePassword } from "../../src/validation.js";

test("validatePassword: length, byte limit, common passwords, email name", () => {
  assert.match(validatePassword("short"), /at least 8/);
  assert.equal(validatePassword("Tr1cky-passphrase"), null);
  assert.match(validatePassword("a".repeat(73)), /too long/);
  assert.equal(validatePassword("a".repeat(72)), null);
  assert.match(validatePassword("é".repeat(40)), /too long/); // 80 bytes, only 40 characters
  assert.match(validatePassword("Password123"), /too common/);
  assert.match(validatePassword("jonathan", { email: "jonathan@school.edu" }), /email name/);
  assert.match(validatePassword(undefined), /at least 8/);
});

test("normalizeUrl accepts http(s) links and bare domains", () => {
  assert.equal(normalizeUrl(""), "");
  assert.equal(normalizeUrl("   "), "");
  assert.equal(normalizeUrl("https://github.com/me"), "https://github.com/me");
  assert.equal(normalizeUrl("github.com/me"), "github.com/me");
  assert.equal(normalizeUrl("www.linkedin.com/in/me"), "www.linkedin.com/in/me");
});

test("normalizeUrl rejects dangerous or malformed links", () => {
  for (const bad of ["javascript:alert(1)", "tel:+639171234567", "intent://x#Intent;end", "file:///etc/passwd", "ftp://x.com", "data:text/html,hi", "http://localhost", "not a url", "https://", "mailto:a@b.co"]) {
    assert.equal(normalizeUrl(bad), null, bad);
  }
});

test("isAllowedReturnUrl: skilllink always, exp only when allowed", () => {
  assert.equal(isAllowedReturnUrl("skilllink://payments/return"), true);
  assert.equal(isAllowedReturnUrl("exp://192.168.1.2:8081/--/payments/return"), false);
  assert.equal(isAllowedReturnUrl("exp://192.168.1.2:8081/--/payments/return", true), true);
  assert.equal(isAllowedReturnUrl("https://evil.example/steal"), false);
  assert.equal(isAllowedReturnUrl("skilllink://a b"), false);
  assert.equal(isAllowedReturnUrl(undefined), false);
});
