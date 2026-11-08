import assert from "node:assert/strict";
import { test } from "node:test";
import { resolveApiConfig } from "../src/api/resolve.ts";

test("emulator and local profiles have safe defaults", () => {
  assert.equal(resolveApiConfig({ profile: "emulator" }).baseUrl, "http://10.0.2.2:4000");
  assert.equal(resolveApiConfig({ profile: "local" }).baseUrl, "http://localhost:4000");
});

test("device profile needs a LAN URL and explains what to set when it is missing", () => {
  const r = resolveApiConfig({ profile: "device" });
  assert.equal(r.baseUrl, "");
  assert.match(r.error!, /EXPO_PUBLIC_API_URL_DEVICE/);
  const ok = resolveApiConfig({ profile: "device", device: "http://192.168.1.20:4000/" });
  assert.deepEqual([ok.baseUrl, ok.cleartext, ok.error], ["http://192.168.1.20:4000", true, null]);
});

test("profile defaults to device when unset; unknown profiles are an error, not a silent fallback", () => {
  assert.equal(resolveApiConfig({ device: "http://10.0.0.5:4000" }).profile, "device");
  assert.match(resolveApiConfig({ profile: "staging", url: "https://x.example.com" }).error!, /must be one of/);
});

test("explicit EXPO_PUBLIC_API_URL beats the profile URL", () => {
  const r = resolveApiConfig({ profile: "emulator", url: "https://api.skilllink.example", emulator: "http://10.0.2.2:4000" });
  assert.equal(r.baseUrl, "https://api.skilllink.example");
  assert.equal(r.cleartext, false);
});

test("production must be https and cleartext is never enabled for it", () => {
  const bad = resolveApiConfig({ profile: "production", production: "http://api.skilllink.example" });
  assert.match(bad.error!, /https/);
  assert.equal(bad.cleartext, false);
  const good = resolveApiConfig({ profile: "production", production: "https://api.skilllink.example///" });
  assert.deepEqual([good.baseUrl, good.error], ["https://api.skilllink.example", null]);
  assert.match(resolveApiConfig({ profile: "production" }).error!, /EXPO_PUBLIC_API_URL_PRODUCTION/);
});

test("rejects garbage and non-http schemes", () => {
  assert.match(resolveApiConfig({ profile: "device", device: "not a url" }).error!, /not a valid URL/);
  assert.match(resolveApiConfig({ profile: "device", device: "ftp://host" }).error!, /http/);
  assert.match(resolveApiConfig({ profile: "device", device: "javascript:alert(1)" }).error!, /http/);
});
