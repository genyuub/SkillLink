import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import multer from "multer";
import { config } from "./config.js";
import { DOC_MIMES, IMAGE_MIMES, sniffMime } from "./file-types.js";
import { HttpError } from "./lib.js";

export const uploadRoot = path.resolve(config.uploadDir);
fs.mkdirSync(uploadRoot, { recursive: true });

const storage = multer.diskStorage({
  destination: uploadRoot,
  filename: (_req, _file, cb) => cb(null, crypto.randomUUID()),
});

// The client-declared MIME type is NOT trusted; content is verified by magic bytes after upload (see verifyStoredDocument).
export const uploadDocument = multer({ storage, limits: { fileSize: 10 * 1024 * 1024, files: 1 } }).single("file");
export const uploadAvatar = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } }).single("photo");

export const filePath = (storageName) => {
  const resolved = path.resolve(uploadRoot, path.basename(storageName));
  if (!resolved.startsWith(uploadRoot)) throw new HttpError(400, "Invalid file.");
  return resolved;
};

export async function removeStoredFiles(names) {
  await Promise.all(names.map((n) => fs.promises.rm(filePath(n), { force: true }).catch(() => {})));
}

/** Reads the saved file's first bytes. Returns the real MIME type, or deletes the file and throws if it is not an allowed type. */
export async function verifyStoredDocument(file) {
  const fd = await fs.promises.open(filePath(file.filename), "r");
  const head = Buffer.alloc(16);
  try { await fd.read(head, 0, 16, 0); } finally { await fd.close(); }
  const mime = sniffMime(head);
  if (!mime || !DOC_MIMES.has(mime)) {
    await removeStoredFiles([file.filename]);
    throw new HttpError(400, "That file doesn't look like a PDF, Word document, PNG, JPG or WebP image.");
  }
  return mime;
}

/** Same check for an in-memory profile photo. */
export function verifyAvatarBuffer(buffer) {
  const mime = sniffMime(buffer.subarray(0, 16));
  if (!mime || !IMAGE_MIMES.has(mime)) throw new HttpError(400, "Profile photos must be PNG, JPG or WebP images.");
  return mime;
}
