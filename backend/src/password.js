import bcrypt from "bcryptjs";
import { createPasswordService } from "./password-core.js";

const BCRYPT_COST = 12;

// Optional native-free Argon2id (prebuilt binaries). Used only when PASSWORD_HASH=argon2id.
let argon2 = null;
try {
  const m = await import("@node-rs/argon2");
  // OWASP minimum profile: 19 MiB memory, 2 iterations, 1 lane.
  const options = { algorithm: m.Algorithm.Argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 };
  argon2 = { hash: (p) => m.hash(p, options), verify: (h, p) => m.verify(h, p) };
} catch {
  /* not installed: bcrypt remains in use */
}

export const passwords = createPasswordService({
  bcrypt: { hash: (p) => bcrypt.hash(p, BCRYPT_COST), compare: (p, h) => bcrypt.compare(p, h) },
  argon2,
  preferred: process.env.PASSWORD_HASH === "argon2id" ? "argon2id" : "bcrypt",
});
