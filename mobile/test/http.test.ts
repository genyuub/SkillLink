// Runs the real HTTP client against a real local HTTP server (Node's http module): no mocked fetch.
import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { ApiError, createHttpClient } from "../src/api/http.ts";

let server: http.Server;
let baseUrl = "";
const seen: { path?: string; method?: string; auth?: string; contentType?: string; body?: string }[] = [];

before(async () => {
  server = http.createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      seen.push({ path: req.url, method: req.method, auth: req.headers.authorization, contentType: req.headers["content-type"], body });
      const json = (status: number, payload: unknown) => { res.writeHead(status, { "Content-Type": "application/json" }); res.end(JSON.stringify(payload)); };
      switch (req.url) {
        case "/ok": return json(200, { hello: "world" });
        case "/expired": return json(401, { message: "Your session has expired. Please sign in again.", code: "session_invalid" });
        case "/bad-login": return json(401, { message: "Invalid email or password.", code: "bad_credentials" });
        case "/plain-401": return json(401, { message: "Authentication required." });
        case "/wrong-password": return json(403, { message: "Your current password is incorrect." });
        case "/limited": return json(429, { message: "Too many failed sign-in attempts for this account." });
        case "/limited-html": res.writeHead(429, { "Content-Type": "text/plain" }); return res.end("Too many requests");
        case "/proxy-error": res.writeHead(502, { "Content-Type": "text/html" }); return res.end("<h1>Bad gateway</h1>");
        case "/slow": return void setTimeout(() => json(200, {}), 500);
        default: return json(404, { message: "Not found." });
      }
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => new Promise<void>((r) => server.close(() => r())));

const make = (token: string | null, extra: Partial<Parameters<typeof createHttpClient>[0]> = {}) => {
  let invalidated = 0;
  const client = createHttpClient({ baseUrl, getToken: () => token, onSessionInvalid: () => { invalidated++; }, ...extra });
  return { client, invalidated: () => invalidated };
};

test("sends the bearer token on protected requests and omits it when signed out", async () => {
  await make("tok123").client.get("/ok");
  assert.equal(seen.at(-1)!.auth, "Bearer tok123");
  await make(null).client.get("/ok");
  assert.equal(seen.at(-1)!.auth, undefined);
});

test("JSON bodies are serialised with a content type; GET sends none; DELETE can carry a body", async () => {
  const { client } = make("t");
  await client.post("/ok", { a: 1 });
  assert.deepEqual([seen.at(-1)!.method, seen.at(-1)!.contentType, seen.at(-1)!.body], ["POST", "application/json", '{"a":1}']);
  await client.get("/ok");
  assert.equal(seen.at(-1)!.contentType, undefined);
  await client.del("/ok", { password: "x" });
  assert.deepEqual([seen.at(-1)!.method, seen.at(-1)!.body], ["DELETE", '{"password":"x"}']);
});

test("multipart uploads leave the Content-Type to fetch (so the boundary is set)", async () => {
  const form = new FormData();
  form.append("file", new Blob(["hi"], { type: "text/plain" }), "a.txt");
  await make("t").client.upload("/ok", form);
  assert.match(seen.at(-1)!.contentType!, /^multipart\/form-data; boundary=/);
});

test("session_invalid with a token signs the user out exactly once per request", async () => {
  const { client, invalidated } = make("stale");
  await assert.rejects(client.get("/expired"), (e: ApiError) => e instanceof ApiError && e.status === 401 && e.code === "session_invalid");
  assert.equal(invalidated(), 1);
});

test("errors that must NOT log the user out: bad credentials, wrong password (403), plain 401, no token", async () => {
  const a = make("tok"), b = make("tok"), c = make("tok"), d = make(null);
  await assert.rejects(a.client.post("/bad-login", {}), /Invalid email or password/);
  await assert.rejects(b.client.post("/wrong-password", {}), /current password is incorrect/);
  await assert.rejects(c.client.get("/plain-401"));
  await assert.rejects(d.client.get("/expired"));
  assert.deepEqual([a.invalidated(), b.invalidated(), c.invalidated(), d.invalidated()], [0, 0, 0, 0]);
});

test("server messages are surfaced; non-JSON failures get friendly fallbacks by status", async () => {
  await assert.rejects(make("t").client.get("/limited"), (e: ApiError) => e.status === 429 && /Too many failed sign-in/.test(e.message));
  await assert.rejects(make("t").client.get("/limited-html"), (e: ApiError) => e.status === 429 && /wait a moment/.test(e.message));
  await assert.rejects(make("t").client.get("/proxy-error"), (e: ApiError) => e.status === 502 && /server had a problem/.test(e.message));
  await assert.rejects(make("t").client.get("/missing"), (e: ApiError) => e.status === 404 && e.message === "Not found.");
});

test("unreachable server → status 0 'network'; slow server → status 0 'timeout'", async () => {
  await assert.rejects(make("t", { baseUrl: "http://127.0.0.1:1" }).client.get("/ok"), (e: ApiError) => e.status === 0 && e.code === "network" && /Can't reach/.test(e.message));
  await assert.rejects(make("t", { timeoutMs: 50 }).client.get("/slow"), (e: ApiError) => e.status === 0 && e.code === "timeout");
});

test("a configuration error fails fast with its own message and makes no request", async () => {
  const before = seen.length;
  await assert.rejects(make("t", { configError: "No backend URL set." }).client.get("/ok"), (e: ApiError) => e.code === "config" && e.message === "No backend URL set.");
  assert.equal(seen.length, before);
  await assert.rejects(make("t", { baseUrl: "" }).client.get("/ok"), (e: ApiError) => e.code === "config");
});
