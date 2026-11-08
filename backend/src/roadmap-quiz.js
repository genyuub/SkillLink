// Pure logic for the roadmap quick-check and certificates. No imports besides node:crypto, so it is unit-testable offline.
import crypto from "node:crypto";

/** Seconds a tile stays locked after the Nth wrong answer in a row: 2 min, 5 min, then 15 min. */
export const lockSeconds = (wrongCount) => [120, 300, 900][Math.min(Math.max(wrongCount, 1), 3) - 1];

/** Options in random order, each tagged with its ORIGINAL index so the client answers with that id. The correct answer is never included. */
export function shuffledOptions(options, rng = Math.random) {
  const items = options.map((text, id) => ({ id, text }));
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

export const isCorrect = (correctIndex, choice) => Number.isInteger(choice) && choice === correctIndex;

// No I, O, 0 or 1, so a code read aloud or printed cannot be misread.
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_PATTERN = /^SL-CERT-[A-HJ-NP-Z2-9]{10}$/;
export function generateCertificateCode(randomInt = crypto.randomInt) {
  let out = "";
  for (let i = 0; i < 10; i++) out += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return `SL-CERT-${out}`;
}

/** Checks the question bank. Returns a list of human-readable problems (empty = valid). */
export function validateQuizData(data) {
  const problems = [];
  const seenFields = new Set();
  for (const field of data) {
    if (!field.fieldId || !field.title) problems.push(`A roadmap entry is missing fieldId or title.`);
    if (seenFields.has(field.fieldId)) problems.push(`${field.fieldId}: listed twice.`);
    seenFields.add(field.fieldId);
    for (const [tileId, t] of Object.entries(field.tiles ?? {})) {
      const where = `${field.fieldId}/${tileId}`;
      if (!t.q || t.q.trim().length < 10) problems.push(`${where}: question is missing or too short.`);
      if (!Array.isArray(t.options) || t.options.length !== 4) problems.push(`${where}: needs exactly 4 options.`);
      else {
        if (t.options.some((o) => typeof o !== "string" || !o.trim())) problems.push(`${where}: an option is empty.`);
        if (new Set(t.options.map((o) => o.trim().toLowerCase())).size !== t.options.length) problems.push(`${where}: duplicate options.`);
        if (!Number.isInteger(t.correct) || t.correct < 0 || t.correct > 3) problems.push(`${where}: "correct" must be 0-3.`);
      }
      if (!t.why || t.why.trim().length < 10) problems.push(`${where}: needs an explanation ("why").`);
    }
  }
  return problems;
}
