import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { config } from "./config.js";
import { query } from "./db.js";
import { dateOrNull, emailPattern, numOrNull, str, strList } from "./validation.js";

export { dateOrNull, emailPattern, numOrNull, str, strList };

/** `code` lets the mobile app tell "your session is invalid" (log out) apart from other errors. */
export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const JWT_ALGORITHMS = ["HS256"];

/** Access tokens are bound to the account's token_version, so a password change/reset revokes them. */
export function signToken(userId, role, tokenVersion = 0) {
  return jwt.sign({ sub: userId, role, typ: "access", tv: tokenVersion }, config.jwtSecret, { algorithm: "HS256", expiresIn: config.jwtExpiresIn });
}

/** Short-lived signed link for opening a stored file. Deliberately not usable as a login token (no `sub`). */
export function signFileToken(documentId) {
  return jwt.sign({ doc: documentId, typ: "file" }, config.jwtSecret, { algorithm: "HS256", expiresIn: "5m" });
}
export function verifyFileToken(token) {
  const p = jwt.verify(token, config.jwtSecret, { algorithms: JWT_ALGORITHMS });
  if (!p.doc || p.sub || (p.typ && p.typ !== "file")) throw new Error("Not a file token.");
  return p.doc;
}

const invalidSession = (message = "Your session has expired. Please sign in again.") => new HttpError(401, message, "session_invalid");

export async function authenticate(req, _res, next) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, "");
  if (!token) throw new HttpError(401, "Authentication required.", "session_invalid");
  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret, { algorithms: JWT_ALGORITHMS });
  } catch {
    throw invalidSession();
  }
  // Reject file-link tokens and anything that is not an access token. Tokens issued before `typ` existed are still accepted.
  if (!payload.sub || payload.doc || (payload.typ && payload.typ !== "access")) throw invalidSession();
  const { rows } = await query("SELECT role, token_version FROM auth_accounts WHERE user_id = $1", [payload.sub]);
  const account = rows[0];
  if (!account || (payload.tv ?? 0) !== account.token_version) throw invalidSession("Your session is no longer valid. Please sign in again.");
  req.auth = { sub: payload.sub, role: account.role }; // role comes from the database, not from the token
  next();
}

export const requireRole = (role) => (req, _res, next) => {
  if (req.auth?.role !== role) throw new HttpError(403, `This action is only available to ${role} accounts.`);
  next();
};

const sha256 = (v) => crypto.createHash("sha256").update(String(v)).digest();

export function requireAdmin(req, _res, next) {
  if (!config.adminKey) throw new HttpError(503, "Admin API is not configured (set ADMIN_API_KEY).");
  const supplied = req.headers["x-admin-key"];
  // Hash both sides so the comparison is constant-time and length-independent.
  if (typeof supplied !== "string" || !crypto.timingSafeEqual(sha256(supplied), sha256(config.adminKey))) throw new HttpError(401, "Invalid admin key.");
  next();
}

const toUser = (row, skills = []) => ({
  id: row.user_id,
  role: row.role,
  email: row.email,
  firstName: row.first_name,
  lastName: row.last_name,
  fullName: `${row.first_name} ${row.last_name}`.trim(),
  photoUrl: row.has_photo ? `/api/avatars/${row.user_id}` : "",
  bio: row.bio,
  course: row.course,
  yearLevel: row.year_level,
  github: row.github,
  linkedin: row.linkedin,
  portfolioUrl: row.portfolio_url,
  otherWebsite: row.other_website,
  careerGoal: row.career_goal,
  visibility: row.visibility,
  skills,
  company: row.company,
  position: row.position,
  companyAddress: row.company_address,
  contactNumber: row.contact_number,
  companyWebsite: row.company_website,
  industry: row.industry,
  companyAbout: row.company_about,
  verificationStatus: row.verification_status,
  verificationNote: row.verification_note,
  isVerified: row.verification_status === "verified",
});

export async function loadUser(userId) {
  const { rows } = await query(
    `SELECT a.user_id, a.email, a.role, p.* FROM auth_accounts a JOIN profiles p ON p.user_id = a.user_id WHERE a.user_id = $1`,
    [userId]
  );
  if (!rows[0]) return null;
  const skills = (await query("SELECT skill FROM user_skills WHERE user_id = $1 ORDER BY skill", [userId])).rows.map((r) => r.skill);
  return toUser(rows[0], skills);
}

/** What an employer is allowed to see about a student (respects profile-visibility settings). */
export async function loadStudentForEmployer(studentId) {
  const user = await loadUser(studentId);
  if (!user || user.role !== "student") return null;
  const vis = user.visibility ?? {};
  if (vis.level === "private") return null;
  const limited = vis.level === "limited";
  const out = {
    id: user.id,
    fullName: user.fullName,
    firstName: user.firstName,
    photoUrl: user.photoUrl,
    bio: limited ? "" : user.bio,
    course: user.course,
    yearLevel: user.yearLevel,
    skills: user.skills,
    careerGoal: vis.showCareerGoal ? user.careerGoal : "",
    github: vis.showProfessionalLinks && !limited ? user.github : "",
    linkedin: vis.showProfessionalLinks && !limited ? user.linkedin : "",
    portfolioUrl: vis.showProfessionalLinks && !limited ? user.portfolioUrl : "",
    certifications: [],
    roadmapCertificates: [],
    documents: [],
  };
  if (vis.showCertifications) {
    out.roadmapCertificates = (await query("SELECT code, field_title, tiles_count, issued_at FROM roadmap_certificates WHERE user_id = $1 ORDER BY issued_at DESC", [studentId])).rows
      .map((r) => ({ code: r.code, fieldTitle: r.field_title, tilesCount: r.tiles_count, issuedAt: r.issued_at }));
    out.certifications = (await query("SELECT * FROM certifications WHERE user_id = $1 AND status = 'Completed' ORDER BY completion_date DESC NULLS LAST", [studentId])).rows.map(toCertification);
  }
  if (vis.showResume && !limited) {
    out.documents = (await query("SELECT id, name, type, file_name, mime_type, size_bytes, created_at FROM documents WHERE user_id = $1 AND visible_to_employers = TRUE", [studentId])).rows.map(toDocument);
  }
  return out;
}

export const toDocument = (r) => ({
  id: r.id,
  name: r.name,
  type: r.type,
  fileName: r.file_name,
  mimeType: r.mime_type,
  sizeBytes: r.size_bytes,
  visibleToEmployers: r.visible_to_employers ?? false,
  addedAt: r.created_at,
});

export const toCertification = (r) => ({
  id: r.id,
  name: r.name,
  issuer: r.issuer,
  category: r.category,
  status: r.status,
  recordType: r.record_type,
  startDate: r.start_date ? new Date(r.start_date).toISOString().slice(0, 10) : "",
  completionDate: r.completion_date ? new Date(r.completion_date).toISOString().slice(0, 10) : "",
  expirationDate: r.expiration_date ? new Date(r.expiration_date).toISOString().slice(0, 10) : "",
  credentialId: r.credential_id,
  credentialUrl: r.credential_url,
  associatedSkills: r.associated_skills,
  description: r.description,
  catalogId: r.catalog_id,
});

export const toJob = (r) => ({
  id: r.id,
  employerId: r.employer_id,
  title: r.title,
  company: r.company,
  description: r.description,
  requirements: r.requirements,
  tags: r.tags,
  category: r.category,
  jobType: r.job_type,
  workMode: r.work_mode,
  salaryMin: r.salary_min === null ? null : Number(r.salary_min),
  salaryMax: r.salary_max === null ? null : Number(r.salary_max),
  salaryPeriod: r.salary_period,
  currency: r.currency,
  locationLabel: r.location_label,
  lat: r.lat,
  lng: r.lng,
  status: r.status,
  featured: Boolean(r.featured_until && new Date(r.featured_until) > new Date()),
  featuredUntil: r.featured_until,
  createdAt: r.created_at,
  ...(r.distance_km !== undefined && r.distance_km !== null ? { distanceKm: Number(r.distance_km) } : {}),
  ...(r.saved !== undefined ? { saved: r.saved } : {}),
  ...(r.applied !== undefined ? { applied: r.applied } : {}),
  ...(r.applicants !== undefined ? { applicants: Number(r.applicants), views: Number(r.views), saves: Number(r.saves) } : {}),
});
