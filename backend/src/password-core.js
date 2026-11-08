// Password hashing policy with a safe bcrypt -> Argon2id migration path.
// The concrete algorithms are injected so the migration logic can be unit-tested without native modules.

const algoOf = (stored) => (typeof stored !== "string" ? null : stored.startsWith("$argon2id$") ? "argon2id" : /^\$2[aby]\$/.test(stored) ? "bcrypt" : null);

/**
 * @param {{ bcrypt: { hash(p:string):Promise<string>, compare(p:string,h:string):Promise<boolean> },
 *           argon2?: { hash(p:string):Promise<string>, verify(h:string,p:string):Promise<boolean> } | null,
 *           preferred?: "bcrypt" | "argon2id" }} deps
 */
export function createPasswordService({ bcrypt, argon2 = null, preferred = "bcrypt" }) {
  if (preferred === "argon2id" && !argon2) throw new Error("PASSWORD_HASH=argon2id needs the @node-rs/argon2 package (run: npm install @node-rs/argon2).");
  let dummy;

  const hash = (plain) => (preferred === "argon2id" ? argon2.hash(plain) : bcrypt.hash(plain));

  /** @returns {Promise<{ok:boolean, needsRehash:boolean}>} needsRehash is true when the stored hash is not in the preferred algorithm. */
  async function verify(plain, stored) {
    const algo = algoOf(stored);
    if (algo === "bcrypt") {
      const ok = await bcrypt.compare(plain, stored);
      return { ok, needsRehash: ok && preferred !== "bcrypt" };
    }
    if (algo === "argon2id") {
      // Fail loudly instead of silently locking users out if the module was removed after migrating.
      if (!argon2) throw new Error("An Argon2id password hash was found but @node-rs/argon2 is not installed.");
      const ok = await argon2.verify(stored, plain);
      return { ok, needsRehash: ok && preferred !== "argon2id" };
    }
    return { ok: false, needsRehash: false };
  }

  /** Burns the same CPU as a real check so unknown accounts are not distinguishable by response time. */
  async function dummyVerify(plain) {
    dummy ??= await hash("skilllink-timing-equaliser");
    await verify(plain, dummy);
  }

  return { hash, verify, dummyVerify, algoOf, preferred };
}
