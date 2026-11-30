import crypto from "node:crypto";
import { Router } from "express";
import { config } from "../config.js";
import { query, tx } from "../db.js";
import { HttpError, authenticate, loadStudentForEmployer, loadUser, requireRole, str, strList } from "../lib.js";
import { notifyUser } from "../notifications.js";

const router = Router();

const toRequest = (r) => ({
  id: r.id, jobPosition: r.job_position, company: r.company, candidatesNeeded: r.candidates_needed, commissionAmount: Number(r.commission_amount), currency: "PHP",
  status: r.status, requiredSkills: r.required_skills, requirements: r.requirements, preferredCourse: r.preferred_course, preferredYearLevel: r.preferred_year_level,
  workType: r.work_type, jobType: r.job_type, availability: r.availability, experienceLevel: r.experience_level, projectType: r.project_type, estimatedCommitment: r.estimated_commitment,
  certificationsRequired: r.certifications_required, portfolioRequired: r.portfolio_required, adminNote: r.admin_note, createdAt: r.created_at,
  ...(r.interested !== undefined ? { interested: Number(r.interested), matched: Number(r.matched) } : {}),
});

const toOpportunity = (r) => ({
  id: r.id, requestId: r.request_id, title: r.job_position, company: r.company, matchScore: r.match_score, matchedSkills: r.matched_skills, requiredSkills: r.required_skills,
  signals: r.signals, status: r.status, unread: r.unread, createdAt: r.created_at, respondedAt: r.responded_at, employerId: r.employer_id,
  workType: r.work_type, jobType: r.job_type, experienceLevel: r.experience_level, projectType: r.project_type, availability: r.availability, estimatedCommitment: r.estimated_commitment,
  preferredCourse: r.preferred_course, preferredYearLevel: r.preferred_year_level, requirements: r.requirements,
});

// ── Employer ─────────────────────────────────────────────────────────────
router.get("/recruitment/fee", authenticate, requireRole("employer"), (_req, res) => res.json({ perCandidate: config.recruitmentFee, currency: "PHP" }));

router.post("/recruitment/requests", authenticate, requireRole("employer"), async (req, res) => {
  const b = req.body ?? {};
  const me = await loadUser(req.auth.sub);
  if (!me.isVerified && config.requireEmployerVerification) throw new HttpError(403, "Your company must be verified before requesting recruitment.");
  const jobPosition = str(b.jobPosition, 140);
  const candidates = Number(b.candidatesNeeded);
  const skills = strList(b.requiredSkills, 20, 60);
  if (!jobPosition) throw new HttpError(400, "Enter the position you want to recruit for.");
  if (!Number.isInteger(candidates) || candidates < 1 || candidates > 50) throw new HttpError(400, "Candidates needed must be between 1 and 50.");
  if (!skills.length) throw new HttpError(400, "Add at least one required skill.");
  if (b.termsAccepted !== true) throw new HttpError(400, "You must accept the recruitment service terms.");
  const commission = candidates * config.recruitmentFee; // price is always computed on the server
  const { rows } = await query(
    `INSERT INTO recruitment_requests (id, employer_id, job_position, company, candidates_needed, commission_amount, status, required_skills, requirements, preferred_course, preferred_year_level,
       work_type, job_type, availability, experience_level, project_type, estimated_commitment, certifications_required, portfolio_required)
     VALUES ($1,$2,$3,$4,$5,$6,'Pending Review',$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
    [`RR-${crypto.randomUUID()}`, req.auth.sub, jobPosition, me.company, candidates, commission, skills, str(b.requirements, 2000), str(b.preferredCourse, 120), str(b.preferredYearLevel, 30),
      str(b.workType, 40) || "Freelance", str(b.jobType, 40) || "Student-friendly", str(b.availability, 60) || "Flexible", str(b.experienceLevel, 60) || "Beginner / Student-friendly",
      str(b.projectType, 40) || "Remote", str(b.estimatedCommitment, 60) || "Part-time", strList(b.certificationsRequired, 10, 80), Boolean(b.portfolioRequired)]);
  res.status(201).json({ request: toRequest(rows[0]) });
});

router.get("/recruitment/requests", authenticate, requireRole("employer"), async (req, res) => {
  const { rows } = await query(
    `SELECT r.*, (SELECT COUNT(*) FROM recruitment_opportunities o WHERE o.request_id = r.id AND o.status IN ('Interested','Employer Contacted','Completed')) AS interested,
            (SELECT COUNT(*) FROM recruitment_opportunities o WHERE o.request_id = r.id) AS matched
     FROM recruitment_requests r WHERE r.employer_id = $1 ORDER BY r.created_at DESC`, [req.auth.sub]);
  res.json({ requests: rows.map(toRequest) });
});

router.get("/recruitment/requests/:id", authenticate, requireRole("employer"), async (req, res) => {
  const r = (await query("SELECT * FROM recruitment_requests WHERE id = $1 AND employer_id = $2", [req.params.id, req.auth.sub])).rows[0];
  if (!r) throw new HttpError(404, "Request not found.");
  const ops = (await query("SELECT * FROM recruitment_opportunities WHERE request_id = $1 AND status IN ('Interested','Employer Contacted','Completed') ORDER BY match_score DESC", [r.id])).rows;
  const candidates = [];
  for (const o of ops) {
    const student = await loadStudentForEmployer(o.student_id);
    if (student) candidates.push({ opportunityId: o.id, matchScore: o.match_score, matchedSkills: o.matched_skills, status: o.status, student });
  }
  res.json({ request: toRequest(r), candidates });
});

router.post("/recruitment/requests/:id/cancel", authenticate, requireRole("employer"), async (req, res) => {
  const r = await query("UPDATE recruitment_requests SET status = 'Cancelled', updated_at = NOW() WHERE id = $1 AND employer_id = $2 AND status IN ('Pending Review','Under Review','Approved - Payment Required','Payment Failed') RETURNING id", [req.params.id, req.auth.sub]);
  if (!r.rowCount) throw new HttpError(409, "This request can no longer be cancelled.");
  res.json({ success: true });
});

const CANDIDATE_SQL = `SELECT o.*, r.job_position, r.company, r.candidates_needed, r.status AS request_status
                       FROM recruitment_opportunities o JOIN recruitment_requests r ON r.id = o.request_id`;

// Mark an interested candidate as contacted (the next step before hiring).
router.post("/recruitment/requests/:id/candidates/:opportunityId/contact", authenticate, requireRole("employer"), async (req, res) => {
  const o = (await query(`${CANDIDATE_SQL} WHERE o.id = $1 AND o.request_id = $2 AND r.employer_id = $3`, [req.params.opportunityId, req.params.id, req.auth.sub])).rows[0];
  if (!o) throw new HttpError(404, "Candidate not found.");
  if (o.status !== "Employer Contacted") {
    const r = await query("UPDATE recruitment_opportunities SET status = 'Employer Contacted' WHERE id = $1 AND status = 'Interested' RETURNING id", [o.id]);
    if (!r.rowCount) throw new HttpError(409, "Only candidates who expressed interest can be marked as contacted.");
    await notifyUser(o.student_id, {
      type: "recruitment_contacted",
      title: `An employer wants to talk — ${o.job_position}`,
      body: `${o.company} marked you as contacted for ${o.job_position}. Open the opportunity to message them.`,
      meta: { opportunityId: o.id, requestId: o.request_id },
    });
  }
  res.json({ status: "Employer Contacted" });
});

// Hire a candidate for the request; the request completes once enough candidates are hired.
router.post("/recruitment/requests/:id/candidates/:opportunityId/hire", authenticate, requireRole("employer"), async (req, res) => {
  const result = await tx(async (client) => {
    const { rows } = await client.query(`${CANDIDATE_SQL} WHERE o.id = $1 AND o.request_id = $2 AND r.employer_id = $3 FOR UPDATE`, [req.params.opportunityId, req.params.id, req.auth.sub]);
    const o = rows[0];
    if (!o) throw new HttpError(404, "Candidate not found.");
    if (o.status === "Completed") return { status: "Completed", requestStatus: o.request_status };
    if (!["Interested", "Employer Contacted"].includes(o.status)) throw new HttpError(409, "This candidate can't be hired from their current status.");
    await client.query("UPDATE recruitment_opportunities SET status = 'Completed', responded_at = COALESCE(responded_at, NOW()) WHERE id = $1", [o.id]);
    const hired = Number((await client.query("SELECT COUNT(*) FROM recruitment_opportunities WHERE request_id = $1 AND status = 'Completed'", [o.request_id])).rows[0].count);
    const requestStatus = hired >= o.candidates_needed ? "Recruitment Completed" : "Recruitment In Progress";
    await client.query("UPDATE recruitment_requests SET status = $2, updated_at = NOW() WHERE id = $1 AND status IN ('Recruitment In Progress','Recruitment Completed')", [o.request_id, requestStatus]);
    await notifyUser(o.student_id, {
      type: "recruitment_hired",
      title: `You've been hired — ${o.job_position}`,
      body: `${o.company} selected you for ${o.job_position}. Open the opportunity to see the details and message them to get started.`,
      meta: { opportunityId: o.id, requestId: o.request_id },
    }, client);
    return { status: "Completed", requestStatus };
  });
  res.json(result);
});

// ── Student opportunities ────────────────────────────────────────────────
const OPP_SQL = `SELECT o.*, r.job_position, r.company, r.employer_id, r.required_skills, r.work_type, r.job_type, r.experience_level, r.project_type, r.availability, r.estimated_commitment, r.preferred_course, r.preferred_year_level, r.requirements
                 FROM recruitment_opportunities o JOIN recruitment_requests r ON r.id = o.request_id`;

router.get("/recruitment/opportunities", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query(`${OPP_SQL} WHERE o.student_id = $1 ORDER BY o.created_at DESC`, [req.auth.sub]);
  res.json({ opportunities: rows.map(toOpportunity), unread: rows.filter((r) => r.unread).length });
});

router.get("/recruitment/opportunities/:id", authenticate, requireRole("student"), async (req, res) => {
  const { rows } = await query(`${OPP_SQL} WHERE o.id = $1 AND o.student_id = $2`, [req.params.id, req.auth.sub]);
  if (!rows[0]) throw new HttpError(404, "Opportunity not found.");
  if (rows[0].unread) await query("UPDATE recruitment_opportunities SET unread = FALSE, status = CASE WHEN status = 'New' THEN 'Viewed' ELSE status END WHERE id = $1", [req.params.id]);
  res.json({ opportunity: toOpportunity({ ...rows[0], unread: false, status: rows[0].status === "New" ? "Viewed" : rows[0].status }) });
});

router.post("/recruitment/opportunities/:id/respond", authenticate, requireRole("student"), async (req, res) => {
  const status = req.body?.status;
  if (!["Interested", "Not Interested"].includes(status)) throw new HttpError(400, "Choose Interested or Not Interested.");
  const r = await query("UPDATE recruitment_opportunities SET status = $3, unread = FALSE, responded_at = NOW() WHERE id = $1 AND student_id = $2 AND status IN ('New','Viewed','Interested','Not Interested') RETURNING id", [req.params.id, req.auth.sub, status]);
  if (!r.rowCount) throw new HttpError(409, "You can no longer respond to this opportunity.");
  res.json({ status });
});

export default router;
