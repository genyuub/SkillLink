import assert from "node:assert/strict";
import { test } from "node:test";
import { sniffMime } from "../../src/file-types.js";

const b = (...bytes) => Buffer.from(bytes);
const pad = (buf) => Buffer.concat([buf, Buffer.alloc(16)]);

test("sniffMime recognises supported formats", () => {
  assert.equal(sniffMime(pad(Buffer.from("%PDF-1.7"))), "application/pdf");
  assert.equal(sniffMime(pad(b(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))), "image/png");
  assert.equal(sniffMime(pad(b(0xff, 0xd8, 0xff, 0xe0))), "image/jpeg");
  assert.equal(sniffMime(pad(Buffer.concat([Buffer.from("RIFF"), b(1, 2, 3, 4), Buffer.from("WEBPVP8 ")]))), "image/webp");
  assert.equal(sniffMime(pad(b(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1))), "application/msword");
  assert.match(sniffMime(pad(b(0x50, 0x4b, 0x03, 0x04))), /wordprocessingml/);
});

test("sniffMime rejects executables, scripts, HTML and empty input regardless of what the client claimed", () => {
  assert.equal(sniffMime(pad(Buffer.from("<html><script>alert(1)</script>"))), null);
  assert.equal(sniffMime(pad(Buffer.from("MZ\x90\x00"))), null); // Windows executable
  assert.equal(sniffMime(pad(Buffer.from("#!/bin/sh\n"))), null);
  assert.equal(sniffMime(pad(Buffer.from("RIFF\0\0\0\0WAVEfmt "))), null); // RIFF but not WebP
  assert.equal(sniffMime(Buffer.alloc(0)), null);
  assert.equal(sniffMime(null), null);
});
