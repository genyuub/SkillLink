import { Router } from "express";
import { config } from "../config.js";
import { query } from "../db.js";
import { HttpError, authenticate, loadUser, numOrNull, requireRole, str, strList, toCertification, toDocument, toJob } from "../lib.js";
import { notifyUser } from "../notifications.js";

const router = Router();
const JOB_TYPES = ["Full-time", "Part-time", "Internship", "Freelance", "Contract"];
const WORK_MODES = ["Remote", "On-site", "Hybrid"];
const PERIODS = ["hour", "month", "year", "project"];
const APP_STATUSES = ["Submitted", "Under Review", "Shortlisted", "Accepted", "Rejected"];
const like = (s) => `%${s.replace(/[%_\\]/g, "\\$&")}%`;

// ── Student: browse ──────────────────────────────────────────────────────
router.get("/jobs", authenticate, requireRole("student"), async (req, res) => {
  const { search, type, category, mode, sort } = req.query;
  const lat = req.query.lat !== undefined ? Number(req.query.lat) : NaN;
  const lng = req.query.lng !== undefined ? Number(req.query.lng) : NaN;
  const radius = req.query.radiusKm !== undefined ? Number(req.query.radiusKm) : NaN;
  const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
  const offset = Math.max(Number(req.query.offset) || 0, 0);
  const hasGeo = Number.isFinite(lat) && Number.isFinite(lng);

  const params = [req.auth.sub];
  const where = ["j.status = 'active'"];
  let dist = "NULL::float8";
  if (hasGeo) {
    params.push(lat, lng);
    dist = `CASE WHEN j.lat IS NULL OR j.lng IS NULL THEN NULL ELSE 6371 * acos(LEAST(1, cos(radians($2)) * cos(radians(j.lat)) * cos(radians(j.lng) - radians($3)) + sin(radians($2)) * sin(radians(j.lat)))) END`;
  }
  if (typeof search === "string" && search.trim()) {
    params.push(like(search.trim().slice(0, 80)));
    where.push(`(j.title ILIKE $${params.length} OR j.company ILIKE $${params.length} OR j.description ILIKE $${params.length} OR EXISTS (SELECT 1 FROM unnest(j.tags) tg WHERE tg ILIKE $${params.length}))`);
  }
  if (JOB_TYPES.includes(type)) { params.push(type); where.push(`j.job_type = $${params.length}`); }
  if (WORK_MODES.includes(mode)) { params.push(mode); where.push(`j.work_mode = $${params.length}`); }
  if (typeof category === "string" && category && category !== "All") { params.push(category.slice(0, 80)); where.push(`j.category = $${params.length}`); }

  let outer = "TRUE";
  if (hasGeo && Number.isFinite(radius)) { params.push(radius); outer = `t.distance_km IS NOT NULL AND t.distance_km <= $${params.length}`; }
  const order = hasGeo && sort === "distance" ? "t.distance_km ASC NULLS LAST, t.created_at DESC" : "(t.featured_until IS NOT NULL AND t.featured_until > NOW()) DESC, t.created_at DESC";
  params.push(limit, offset);

  const { rows } = await query(
    `SELECT t.* FROM (
       SELECT j.*, ${dist} AS distance_km,
         EXISTS (SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = $1) AS saved,
         EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id AND a.student_id = $1) AS applied
       FROM jobs j WHERE ${where.join(" AND ")}
     ) t WHERE ${outer} ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ jobs: rows.map(toJob) });
});

router.get("/jobs/saved", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query(
    `SELECT j.*, TRUE AS saved, EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id AND a.student_id = $1) AS applied
     FROM saved_jobs s JOIN jobs j ON j.id = s.job_id WHERE s.user_id = $1 ORDER BY s.saved_at DESC`,
    [req.auth.sub]
  );
  res.json({ jobs: rows.map(toJob) });
});

router.get("/jobs/:id", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query(
    `SELECT j.*, EXISTS (SELECT 1 FROM saved_jobs s WHERE s.job_id = j.id AND s.user_id = $2) AS saved,
            EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id AND a.student_id = $2) AS applied
     FROM jobs j WHERE j.id = $1 AND (j.status = 'active' OR EXISTS (SELECT 1 FROM applications a WHERE a.job_id = j.id AND a.student_id = $2))`,
    [req.params.id, req.auth.sub]
  );
  if (!rows[0]) throw new HttpError(404, "This job is no longer available.");
  await query("INSERT INTO job_views (job_id, user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [req.params.id, req.auth.sub]);
  res.json({ job: toJob(rows[0]) });
});

router.post("/jobs/:id/save", authenticate, requireRole("student"), async (req, res) => {
  await query("INSERT INTO saved_jobs (job_id, user_id) SELECT id, $2 FROM jobs WHERE id = $1 ON CONFLICT DO NOTHING", [req.params.id, req.auth.sub]);
  res.json({ saved: true });
});
router.delete("/jobs/:id/save", authenticate, requireRole("student"), async (req, res) => {
  await query("DELETE FROM saved_jobs WHERE job_id = $1 AND user_id = $2", [req.params.id, req.auth.sub]);
  res.json({ saved: false });
});

// ── Student: applications ────────────────────────────────────────────────
router.post("/jobs/:id/apply", authenticate, requireRole("student"), async (req, res) => {
  const job = (await query("SELECT id, status FROM jobs WHERE id = $1", [req.params.id])).rows[0];
  if (!job || job.status !== "active") throw new HttpError(404, "This job is no longer accepting applications.");
  try {
    const { rows } = await query("INSERT INTO applications (job_id, student_id, cover_letter) VALUES ($1,$2,$3) RETURNING id", [job.id, req.auth.sub, str(req.body?.coverLetter, 3000)]);
    res.status(201).json({ id: rows[0].id });
  } catch (e) {
    if (e?.code === "23505") throw new HttpError(409, "You have already applied to this job.");
    throw e;
  }
});

router.get("/applications", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query(
    `SELECT a.id, a.job_id, a.status, a.cover_letter, a.created_at, a.updated_at, j.title, j.company, j.employer_id
     FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.student_id = $1 ORDER BY a.created_at DESC`,
    [req.auth.sub]
  );
  res.json({ applications: rows.map((r) => ({ id: r.id, jobId: r.job_id, jobTitle: r.title, company: r.company, employerId: r.employer_id, status: r.status, coverLetter: r.cover_letter, createdAt: r.created_at, updatedAt: r.updated_at })) });
});

router.delete("/applications/:id", authenticate, requireRole("student"), async (req, res) => {
  const r = await query("DELETE FROM applications WHERE id = $1 AND student_id = $2 AND status IN ('Submitted','Under Review')", [req.params.id, req.auth.sub]);
  if (!r.rowCount) throw new HttpError(409, "This application can no longer be withdrawn.");
  res.json({ success: true });
});

// ── Employer: jobs ───────────────────────────────────────────────────────
const STATS = `(SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS applicants,
               (SELECT COUNT(*) FROM job_views v WHERE v.job_id = j.id) AS views,
               (SELECT COUNT(*) FROM saved_jobs s WHERE s.job_id = j.id) AS saves`;

async function assertCanPublish(employerId) {
  if (!config.requireEmployerVerification) return;
  const me = await loadUser(employerId);
  if (!me.isVerified) throw new HttpError(403, "Your company must be verified before you can publish jobs. Submit your verification documents from Profile → Verification.");
}

function jobValues(b, me) {
  const title = str(b.title, 140);
  const description = str(b.description, 6000);
  if (!title || !description) throw new HttpError(400, "Job title and description are required.");
  if (!JOB_TYPES.includes(b.jobType)) throw new HttpError(400, "Choose a job type.");
  const workMode = WORK_MODES.includes(b.workMode) ? b.workMode : "Remote";
  const min = numOrNull(b.salaryMin);
  const max = numOrNull(b.salaryMax);
  if ((min !== null && min < 0) || (max !== null && max < 0)) throw new HttpError(400, "Salary cannot be negative.");
  if (min !== null && max !== null && min > max) throw new HttpError(400, "Minimum salary cannot exceed the maximum.");
  const lat = numOrNull(b.lat);
  const lng = numOrNull(b.lng);
  if ((lat !== null && (lat < -90 || lat > 90)) || (lng !== null && (lng < -180 || lng > 180))) throw new HttpError(400, "Invalid job coordinates.");
  return [title, str(b.company, 120) || me.company, description, strList(b.requirements, 20, 200), strList(b.tags, 15, 40), str(b.category, 80) || "Other",
    b.jobType, workMode, min, max, PERIODS.includes(b.salaryPeriod) ? b.salaryPeriod : "month", str(b.locationLabel, 200), workMode === "Remote" ? null : lat, workMode === "Remote" ? null : lng];
}

router.get("/employer/jobs", authenticate, requireRole("employer"), async (req, res) => {
  const status = ["draft", "active", "paused", "closed"].includes(req.query.status) ? req.query.status : null;
  const { rows } = await query(`SELECT j.*, ${STATS} FROM jobs j WHERE j.employer_id = $1 AND ($2::text IS NULL OR j.status = $2) ORDER BY j.created_at DESC`, [req.auth.sub, status]);
  res.json({ jobs: rows.map(toJob) });
});

router.get("/employer/jobs/:id", authenticate, requireRole("employer"), async (req, res) => {
  const { rows } = await query(`SELECT j.*, ${STATS} FROM jobs j WHERE j.id = $1 AND j.employer_id = $2`, [req.params.id, req.auth.sub]);
  if (!rows[0]) throw new HttpError(404, "Job not found.");
  res.json({ job: toJob(rows[0]) });
});

router.post("/employer/jobs", authenticate, requireRole("employer"), async (req, res) => {
  const me = await loadUser(req.auth.sub);
  const status = req.body?.status === "active" ? "active" : "draft";
  if (status === "active") await assertCanPublish(req.auth.sub);
  const { rows } = await query(
    `INSERT INTO jobs (employer_id, status, title, company, description, requirements, tags, category, job_type, work_mode, salary_min, salary_max, salary_period, location_label, lat, lng)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
    [req.auth.sub, status, ...jobValues(req.body ?? {}, me)]
  );
  res.status(201).json({ job: toJob(rows[0]) });
});

router.put("/employer/jobs/:id", authenticate, requireRole("employer"), async (req, res) => {
  const me = await loadUser(req.auth.sub);
  const { rows } = await query(
    `UPDATE jobs SET title=$3, company=$4, description=$5, requirements=$6, tags=$7, category=$8, job_type=$9, work_mode=$10, salary_min=$11, salary_max=$12, salary_period=$13, location_label=$14, lat=$15, lng=$16, updated_at=NOW()
     WHERE id = $1 AND employer_id = $2 RETURNING *`,
    [req.params.id, req.auth.sub, ...jobValues(req.body ?? {}, me)]
  );
  if (!rows[0]) throw new HttpError(404, "Job not found.");
  res.json({ job: toJob(rows[0]) });
});

router.patch("/employer/jobs/:id/status", authenticate, requireRole("employer"), async (req, res) => {
  const status = req.body?.status;
  if (!["draft", "active", "paused", "closed"].includes(status)) throw new HttpError(400, "Invalid status.");
  if (status === "active") await assertCanPublish(req.auth.sub);
  const { rows } = await query("UPDATE jobs SET status = $3, updated_at = NOW() WHERE id = $1 AND employer_id = $2 RETURNING *", [req.params.id, req.auth.sub, status]);
  if (!rows[0]) throw new HttpError(404, "Job not found.");
  res.json({ job: toJob(rows[0]) });
});

router.delete("/employer/jobs/:id", authenticate, requireRole("employer"), async (req, res) => {
  const r = await query("DELETE FROM jobs WHERE id = $1 AND employer_id = $2", [req.params.id, req.auth.sub]);
  if (!r.rowCount) throw new HttpError(404, "Job not found.");
  res.json({ success: true });
});

router.get("/employer/dashboard", authenticate, requireRole("employer"), async (req, res) => {
  const id = req.auth.sub;
  const counts = (await query(
    `SELECT (SELECT COUNT(*) FROM jobs WHERE employer_id = $1 AND status = 'active') AS active_jobs,
            (SELECT COUNT(*) FROM applications a JOIN jobs j ON j.id = a.job_id WHERE j.employer_id = $1) AS applications,
            (SELECT COUNT(*) FROM job_views v JOIN jobs j ON j.id = v.job_id WHERE j.employer_id = $1) AS views`, [id])).rows[0];
  const recent = (await query(
    `SELECT a.id, a.status, a.created_at, j.title, j.id AS job_id, p.first_name, p.last_name, p.has_photo, a.student_id
     FROM applications a JOIN jobs j ON j.id = a.job_id JOIN profiles p ON p.user_id = a.student_id
     WHERE j.employer_id = $1 ORDER BY a.created_at DESC LIMIT 5`, [id])).rows;
  const jobs = (await query(`SELECT j.*, ${STATS} FROM jobs j WHERE j.employer_id = $1 AND j.status = 'active' ORDER BY j.created_at DESC LIMIT 5`, [id])).rows;
  res.json({
    activeJobs: Number(counts.active_jobs), applications: Number(counts.applications), views: Number(counts.views),
    jobs: jobs.map(toJob),
    recentApplications: recent.map((r) => ({ id: r.id, status: r.status, createdAt: r.created_at, jobId: r.job_id, jobTitle: r.title, studentId: r.student_id, studentName: `${r.first_name} ${r.last_name}`.trim(), photoUrl: r.has_photo ? `/api/avatars/${r.student_id}` : "" })),
  });
});

// ── Employer: applicants ─────────────────────────────────────────────────
router.get("/employer/jobs/:id/applications", authenticate, requireRole("employer"), async (req, res) => {
  const { rows } = await query(
    `SELECT a.id, a.status, a.created_at, a.student_id, p.first_name, p.last_name, p.has_photo, p.course, p.year_level,
            ARRAY(SELECT skill FROM user_skills WHERE user_id = a.student_id ORDER BY skill) AS skills
     FROM applications a JOIN jobs j ON j.id = a.job_id JOIN profiles p ON p.user_id = a.student_id
     WHERE a.job_id = $1 AND j.employer_id = $2 ORDER BY a.created_at DESC`, [req.params.id, req.auth.sub]);
  res.json({ applications: rows.map((r) => ({ id: r.id, status: r.status, createdAt: r.created_at, studentId: r.student_id, studentName: `${r.first_name} ${r.last_name}`.trim(), photoUrl: r.has_photo ? `/api/avatars/${r.student_id}` : "", course: r.course, yearLevel: r.year_level, skills: r.skills })) });
});

router.get("/employer/applications/:id", authenticate, requireRole("employer"), async (req, res) => {
  const app = (await query(
    `SELECT a.*, j.title, j.company, j.employer_id FROM applications a JOIN jobs j ON j.id = a.job_id WHERE a.id = $1 AND j.employer_id = $2`, [req.params.id, req.auth.sub])).rows[0];
  if (!app) throw new HttpError(404, "Application not found.");
  const student = await loadUser(app.student_id); // applying to a job is consent to share the profile with that employer
  const certs = (await query("SELECT * FROM certifications WHERE user_id = $1 AND status = 'Completed' ORDER BY completion_date DESC NULLS LAST", [app.student_id])).rows.map(toCertification);
  const docs = (await query("SELECT * FROM documents WHERE user_id = $1 AND visible_to_employers = TRUE", [app.student_id])).rows.map(toDocument);
  if (app.status === "Submitted") await query("UPDATE applications SET status = 'Under Review', updated_at = NOW() WHERE id = $1", [app.id]);
  res.json({
    application: { id: app.id, jobId: app.job_id, jobTitle: app.title, company: app.company, status: app.status === "Submitted" ? "Under Review" : app.status, coverLetter: app.cover_letter, createdAt: app.created_at },
    applicant: { id: student.id, fullName: student.fullName, email: student.email, photoUrl: student.photoUrl, bio: student.bio, course: student.course, yearLevel: student.yearLevel, skills: student.skills, github: student.github, linkedin: student.linkedin, portfolioUrl: student.portfolioUrl, careerGoal: student.careerGoal, certifications: certs, documents: docs },
  });
});

router.patch("/employer/applications/:id", authenticate, requireRole("employer"), async (req, res) => {
  const status = req.body?.status;
  if (!APP_STATUSES.includes(status)) throw new HttpError(400, "Invalid status.");
  const r = await query(
    `WITH previous AS (SELECT id, status FROM applications WHERE id = $1)
     UPDATE applications a SET status = $3, updated_at = NOW() FROM jobs j, previous p
     WHERE a.id = $1 AND p.id = a.id AND j.id = a.job_id AND j.employer_id = $2
     RETURNING a.id, a.status, a.student_id, a.job_id, p.status AS previous_status, j.title, j.company`,
    [req.params.id, req.auth.sub, status]);
  const row = r.rows[0];
  if (!row) throw new HttpError(404, "Application not found.");
  if (row.previous_status !== row.status) {
    await notifyUser(row.student_id, {
      type: "application_status",
      title: `Application update — ${row.title}`,
      body: `${row.company} moved your application to "${row.status}".`,
      meta: { applicationId: row.id, jobId: row.job_id, status: row.status, jobTitle: row.title, company: row.company },
    });
  }
  res.json({ id: row.id, status: row.status });
});

export default router;
