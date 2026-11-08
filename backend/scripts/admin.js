// Admin CLI: verify employers and review recruitment requests straight from the database.
// Usage:  npm run admin -- <command> [args]      (needs DATABASE_URL, same .env as the server)
import "dotenv/config";
import pg from "pg";

const [cmd, ...args] = process.argv.slice(2);
const help = `Commands:
  employers [pending|verified|rejected|unsubmitted]   list employers by verification status (default: pending)
  verify <userId>                                     approve an employer's verification
  reject <userId> [note]                              reject (the note is shown to the employer)
  requests [status]                                   list recruitment requests (default: "Pending Review")
  approve <requestId> [note]                          approve a recruitment request (employer can then pay)
  decline <requestId> [note]                          decline a recruitment request`;

if (!cmd || cmd === "help") { console.log(help); process.exit(0); }
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set."); process.exit(1); }

const db = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined });
await db.connect();
try {
  if (cmd === "employers") {
    const status = args[0] ?? "pending";
    const { rows } = await db.query(
      `SELECT a.user_id, a.email, p.company, p.company_address, p.verification_status,
              (SELECT COUNT(*) FROM documents d WHERE d.user_id = a.user_id AND d.type IN ('business_registration','company_verification','employer_id','company_certificate')) AS documents
       FROM auth_accounts a JOIN profiles p ON p.user_id = a.user_id WHERE a.role = 'employer' AND p.verification_status = $1 ORDER BY p.updated_at`, [status]);
    console.table(rows);
  } else if (cmd === "verify" || cmd === "reject") {
    if (!args[0]) throw new Error("userId is required");
    const r = await db.query(
      `UPDATE profiles SET verification_status = $2, verification_note = $3, verified_at = CASE WHEN $2 = 'verified' THEN NOW() ELSE NULL END, updated_at = NOW()
       WHERE user_id = $1 AND verification_status = 'pending' RETURNING user_id`, [args[0], cmd === "verify" ? "verified" : "rejected", args.slice(1).join(" ")]);
    console.log(r.rowCount ? `Employer ${cmd === "verify" ? "verified" : "rejected"}.` : "No pending verification for that user id.");
  } else if (cmd === "requests") {
    const { rows } = await db.query("SELECT id, company, job_position, candidates_needed, commission_amount, status FROM recruitment_requests WHERE status = $1 ORDER BY created_at", [args[0] ?? "Pending Review"]);
    console.table(rows);
  } else if (cmd === "approve" || cmd === "decline") {
    if (!args[0]) throw new Error("requestId is required");
    const r = await db.query(
      `UPDATE recruitment_requests SET status = $2, admin_note = $3, updated_at = NOW() WHERE id = $1 AND status IN ('Pending Review','Under Review') RETURNING id`,
      [args[0], cmd === "approve" ? "Approved - Payment Required" : "Declined", args.slice(1).join(" ")]);
    console.log(r.rowCount ? `Request ${cmd}d.` : "No reviewable request with that id.");
  } else { console.log(help); process.exitCode = 1; }
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { await db.end(); }
