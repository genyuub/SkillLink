import fs from "node:fs";
import { Router } from "express";
import { config } from "../config.js";
import { query, tx } from "../db.js";
import { sniffMime } from "../file-types.js";
import { HttpError, authenticate, dateOrNull, loadStudentForEmployer, loadUser, requireRole, signFileToken, str, strList, toCertification, toDocument, verifyFileToken } from "../lib.js";
import { filePath, removeStoredFiles, uploadAvatar, uploadDocument, verifyAvatarBuffer, verifyStoredDocument } from "../uploads.js";
import { loadStudyStatus } from "../study-progress.js";
import { normalizeUrl } from "../validation.js";

const router = Router();
const publicRouter = Router(); // mounted without auth (avatars + signed file links)
export { publicRouter };

// ── Profile ───────────────────────────────────────────────────────────────
const PROFILE_FIELDS = {
  firstName: ["first_name", 80], lastName: ["last_name", 80], bio: ["bio", 1000], course: ["course", 120], yearLevel: ["year_level", 30],
  github: ["github", 255], linkedin: ["linkedin", 255], portfolioUrl: ["portfolio_url", 255], otherWebsite: ["other_website", 255], careerGoal: ["career_goal", 120],
  company: ["company", 120], position: ["position", 120], companyAddress: ["company_address", 255], contactNumber: ["contact_number", 40],
  companyWebsite: ["company_website", 255], industry: ["industry", 120], companyAbout: ["company_about", 1500],
};

const URL_FIELDS = new Set(["github", "linkedin", "portfolioUrl", "otherWebsite", "companyWebsite"]);

router.put("/profile", authenticate, async (req, res) => {
  const sets = [];
  const vals = [req.auth.sub];
  for (const [key, [col, max]] of Object.entries(PROFILE_FIELDS)) {
    if (typeof req.body?.[key] === "string") {
      if ((key === "firstName" || key === "lastName") && !str(req.body[key], max)) throw new HttpError(400, "Name cannot be empty.");
      if (URL_FIELDS.has(key)) {
        const link = normalizeUrl(req.body[key], max);
        if (link === null) throw new HttpError(400, "Enter a valid web link (for example https://github.com/yourname).");
        vals.push(link);
        sets.push(`${col} = $${vals.length}`);
        continue;
      }
      vals.push(str(req.body[key], max));
      sets.push(`${col} = $${vals.length}`);
    }
  }
  if (req.body?.visibility && typeof req.body.visibility === "object") {
    const v = req.body.visibility;
    const clean = {
      level: ["public", "limited", "private"].includes(v.level) ? v.level : "public",
      showCertifications: Boolean(v.showCertifications),
      showResume: Boolean(v.showResume),
      showProfessionalLinks: Boolean(v.showProfessionalLinks),
      showCareerGoal: Boolean(v.showCareerGoal),
    };
    vals.push(JSON.stringify(clean));
    sets.push(`visibility = $${vals.length}::jsonb`);
  }
  if (sets.length) await query(`UPDATE profiles SET ${sets.join(", ")}, updated_at = NOW() WHERE user_id = $1`, vals);
  res.json({ user: await loadUser(req.auth.sub) });
});

router.put("/profile/skills", authenticate, requireRole("student"), async (req, res) => {
  const skills = strList(req.body?.skills, 40, 60);
  await tx(async (c) => {
    await c.query("DELETE FROM user_skills WHERE user_id = $1", [req.auth.sub]);
    for (const s of skills) await c.query("INSERT INTO user_skills (user_id, skill) VALUES ($1,$2)", [req.auth.sub, s]);
  });
  res.json({ user: await loadUser(req.auth.sub) });
});

router.post("/profile/photo", authenticate, (req, res, next) => uploadAvatar(req, res, (err) => (err ? next(err) : next())), async (req, res) => {
  if (!req.file) throw new HttpError(400, "No photo was uploaded.");
  verifyAvatarBuffer(req.file.buffer); // magic-byte check; the declared MIME type is ignored
  await fs.promises.writeFile(filePath(`avatar-${req.auth.sub}`), req.file.buffer);
  await query("UPDATE profiles SET has_photo = TRUE, updated_at = NOW() WHERE user_id = $1", [req.auth.sub]);
  res.json({ user: await loadUser(req.auth.sub) });
});

publicRouter.get("/avatars/:userId", async (req, res) => {
  const p = filePath(`avatar-${req.params.userId}`);
  if (!fs.existsSync(p)) return res.status(404).end();
  const head = Buffer.alloc(16);
  const fd = await fs.promises.open(p, "r");
  try { await fd.read(head, 0, 16, 0); } finally { await fd.close(); }
  res.setHeader("Content-Type", sniffMime(head) ?? "application/octet-stream");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, max-age=300");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  fs.createReadStream(p).pipe(res);
});

// ── Employer verification ────────────────────────────────────────────────
const VERIFY_TYPES = ["business_registration", "company_verification", "employer_id", "company_certificate"];

router.post("/employer/verification/submit", authenticate, requireRole("employer"), async (req, res) => {
  const me = await loadUser(req.auth.sub);
  if (me.verificationStatus === "verified") throw new HttpError(409, "Your company is already verified.");
  if (!me.company || !me.companyAddress) throw new HttpError(400, "Complete your company name and address first.");
  const docs = (await query("SELECT 1 FROM documents WHERE user_id = $1 AND type = ANY($2)", [req.auth.sub, VERIFY_TYPES])).rowCount;
  if (!docs) throw new HttpError(400, "Upload at least one verification document first.");
  await query("UPDATE profiles SET verification_status = 'pending', verification_note = '', updated_at = NOW() WHERE user_id = $1", [req.auth.sub]);
  res.json({ user: await loadUser(req.auth.sub) });
});

// ── Documents ────────────────────────────────────────────────────────────
const STUDENT_DOC_TYPES = ["resume", "cover_letter", "portfolio", "certificate", "other"];

router.get("/documents", authenticate, async (req, res) => {
  const { rows } = await query("SELECT * FROM documents WHERE user_id = $1 ORDER BY created_at DESC", [req.auth.sub]);
  res.json({ documents: rows.map(toDocument) });
});

router.post("/documents", authenticate, (req, res, next) => uploadDocument(req, res, (err) => (err ? next(err) : next())), async (req, res) => {
  if (!req.file) throw new HttpError(400, "No file was uploaded.");
  const mime = await verifyStoredDocument(req.file); // deletes the file and throws 400 if the content is not an allowed type
  const type = str(req.body?.type, 40);
  const allowed = req.auth.role === "student" ? STUDENT_DOC_TYPES : [...VERIFY_TYPES, "other"];
  if (!allowed.includes(type)) {
    await removeStoredFiles([req.file.filename]);
    throw new HttpError(400, "Invalid document type.");
  }
  const name = str(req.body?.name, 120) || req.file.originalname.slice(0, 120);
  const visible = req.auth.role === "student" && req.body?.visibleToEmployers === "true";
  const { rows } = await query(
    `INSERT INTO documents (user_id, name, type, file_name, mime_type, size_bytes, storage_name, visible_to_employers)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.auth.sub, name, type, req.file.originalname.slice(0, 200), mime, req.file.size, req.file.filename, visible]
  );
  res.status(201).json({ document: toDocument(rows[0]) });
});

router.patch("/documents/:id", authenticate, async (req, res) => {
  const { rows } = await query(
    "UPDATE documents SET name = COALESCE($3, name), visible_to_employers = COALESCE($4, visible_to_employers) WHERE id = $1 AND user_id = $2 RETURNING *",
    [req.params.id, req.auth.sub, str(req.body?.name, 120) || null, req.auth.role === "student" && typeof req.body?.visibleToEmployers === "boolean" ? req.body.visibleToEmployers : null]
  );
  if (!rows[0]) throw new HttpError(404, "Document not found.");
  res.json({ document: toDocument(rows[0]) });
});

router.delete("/documents/:id", authenticate, async (req, res) => {
  const { rows } = await query("DELETE FROM documents WHERE id = $1 AND user_id = $2 RETURNING storage_name", [req.params.id, req.auth.sub]);
  if (!rows[0]) throw new HttpError(404, "Document not found.");
  await removeStoredFiles([rows[0].storage_name]);
  res.json({ success: true });
});

/** Returns a short-lived signed URL the phone can open in the system viewer / browser. */
router.get("/documents/:id/link", authenticate, async (req, res) => {
  const { rows } = await query("SELECT user_id, visible_to_employers FROM documents WHERE id = $1", [req.params.id]);
  const doc = rows[0];
  if (!doc) throw new HttpError(404, "Document not found.");
  let allowed = doc.user_id === req.auth.sub;
  if (!allowed && req.auth.role === "employer" && doc.visible_to_employers) {
    const applied = (await query("SELECT 1 FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.student_id = $1 AND j.employer_id = $2 LIMIT 1", [doc.user_id, req.auth.sub])).rowCount;
    allowed = Boolean(applied) || Boolean(await loadStudentForEmployer(doc.user_id));
  }
  if (!allowed) throw new HttpError(403, "You do not have access to this document.");
  res.json({ url: `${config.baseUrl}/api/files/${signFileToken(req.params.id)}` });
});

publicRouter.get("/files/:token", async (req, res) => {
  let id;
  try {
    id = verifyFileToken(req.params.token);
  } catch {
    return res.status(401).send("This link has expired.");
  }
  const doc = (await query("SELECT file_name, mime_type, storage_name FROM documents WHERE id = $1", [id])).rows[0];
  if (!doc) return res.status(404).send("Not found.");
  res.setHeader("Content-Type", doc.mime_type);
  res.setHeader("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(doc.file_name)}`);
  res.setHeader("X-Content-Type-Options", "nosniff");
  fs.createReadStream(filePath(doc.storage_name)).pipe(res);
});

// ── Certifications ───────────────────────────────────────────────────────
const STATUSES = ["Not Started", "In Progress", "Completed", "Expired"];
function certValues(b) {
  const name = str(b.name, 160);
  const issuer = str(b.issuer, 160);
  if (!name || !issuer) throw new HttpError(400, "Certificate name and issuer are required.");
  if (!STATUSES.includes(b.status)) throw new HttpError(400, "Choose a valid status.");
  const url = str(b.credentialUrl, 500);
  if (url && !/^https?:\/\//i.test(url)) throw new HttpError(400, "Credential link must start with http:// or https://");
  return [name, issuer, str(b.category, 80), b.status, b.recordType === "External Credential" ? "External Credential" : "Self-Added",
    dateOrNull(b.startDate), dateOrNull(b.completionDate), dateOrNull(b.expirationDate), str(b.credentialId, 120), url, strList(b.associatedSkills, 20, 60), str(b.description, 800), str(b.catalogId, 80) || null];
}

router.get("/certifications", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query("SELECT * FROM certifications WHERE user_id = $1 ORDER BY created_at DESC", [req.auth.sub]);
  res.json({ certifications: rows.map(toCertification) });
});

router.post("/certifications", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query(
    `INSERT INTO certifications (user_id, name, issuer, category, status, record_type, start_date, completion_date, expiration_date, credential_id, credential_url, associated_skills, description, catalog_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
    [req.auth.sub, ...certValues(req.body ?? {})]
  );
  res.status(201).json({ certification: toCertification(rows[0]) });
});

router.put("/certifications/:id", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query(
    `UPDATE certifications SET name=$3, issuer=$4, category=$5, status=$6, record_type=$7, start_date=$8, completion_date=$9, expiration_date=$10, credential_id=$11, credential_url=$12, associated_skills=$13, description=$14, catalog_id=$15
     WHERE id = $1 AND user_id = $2 RETURNING *`,
    [req.params.id, req.auth.sub, ...certValues(req.body ?? {})]
  );
  if (!rows[0]) throw new HttpError(404, "Certificate not found.");
  res.json({ certification: toCertification(rows[0]) });
});

router.delete("/certifications/:id", authenticate, requireRole("student"), async (req, res) => {
  const r = await query("DELETE FROM certifications WHERE id = $1 AND user_id = $2", [req.params.id, req.auth.sub]);
  if (!r.rowCount) throw new HttpError(404, "Certificate not found.");
  res.json({ success: true });
});

// ── Roadmap progress (content lives in the app; progress lives here) ─────
router.get("/roadmaps/progress", authenticate, requireRole("student"), async (req, res) => {
  const follows = (await query("SELECT field_id FROM roadmap_follows WHERE user_id = $1", [req.auth.sub])).rows.map((r) => r.field_id);
  const completed = {};
  for (const r of (await query("SELECT field_id, skill_id FROM roadmap_progress WHERE user_id = $1", [req.auth.sub])).rows) (completed[r.field_id] ??= []).push(r.skill_id);
  // quizFields: roadmaps whose tiles are completed through the quick check. certificates: fieldId -> certificate code.
  const quizFields = (await query("SELECT field_id FROM roadmap_fields")).rows.map((r) => r.field_id);
  const certificates = Object.fromEntries((await query("SELECT field_id, code FROM roadmap_certificates WHERE user_id = $1", [req.auth.sub])).rows.map((r) => [r.field_id, r.code]));
  res.json({ followed: follows, completed, quizFields, certificates, study: await loadStudyStatus(req.auth.sub) });
});

router.put("/roadmaps/:fieldId/skills/:skillId", authenticate, requireRole("student"), async (req, res) => {
  const { fieldId, skillId } = req.params;
  if (req.body?.done) {
    // On a quiz-gated roadmap a tile can only be completed by answering its quick check (POST .../answer).
    if ((await query("SELECT 1 FROM roadmap_fields WHERE field_id = $1", [fieldId])).rowCount) throw new HttpError(409, "Answer the quick check to complete this tile.");
    await query("INSERT INTO roadmap_progress (user_id, field_id, skill_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [req.auth.sub, fieldId.slice(0, 60), skillId.slice(0, 80)]);
    await query("INSERT INTO roadmap_follows (user_id, field_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [req.auth.sub, fieldId.slice(0, 60)]);
  } else {
    await query("DELETE FROM roadmap_progress WHERE user_id = $1 AND field_id = $2 AND skill_id = $3", [req.auth.sub, fieldId, skillId]);
  }
  res.json({ success: true });
});

router.put("/roadmaps/:fieldId/follow", authenticate, requireRole("student"), async (req, res) => {
  if (req.body?.followed) await query("INSERT INTO roadmap_follows (user_id, field_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [req.auth.sub, req.params.fieldId.slice(0, 60)]);
  else await query("DELETE FROM roadmap_follows WHERE user_id = $1 AND field_id = $2", [req.auth.sub, req.params.fieldId]);
  res.json({ success: true });
});

export default router;
