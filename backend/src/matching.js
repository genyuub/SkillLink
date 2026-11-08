
const norm = (v) => v.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
const has = (values, requirement) => {
  const t = norm(requirement);
  return values.some((v) => { const c = norm(v); return c === t || c.includes(t) || t.includes(c); });
};

/** Port of the prototype's matching rules: skills / course / year / certifications / portfolio, plus profile signals. */
export function scoreMatch(request, student) {
  const matchedSkills = request.required_skills.filter((s) => has(student.skills, s));
  const matchedCourse = !request.preferred_course || has([student.course], request.preferred_course);
  const certTerms = student.certs.flatMap((c) => [c.name, ...c.associated_skills]);
  const matchedCerts = request.certifications_required.filter((c) => has(certTerms, c));
  const hasPortfolio = Boolean(student.portfolio_url) || student.hasPortfolioDoc;
  const signals = [];
  if (hasPortfolio) signals.push("Portfolio available");
  if (student.career_goal && has([student.career_goal], request.job_position)) signals.push("Related career goal");
  if (student.certs.length) signals.push("Completed certifications");

  const reqs = [
    ...request.required_skills.map((s) => matchedSkills.includes(s)),
    ...(request.preferred_course ? [matchedCourse] : []),
    ...(request.preferred_year_level ? [norm(student.year_level).includes(norm(request.preferred_year_level))] : []),
    ...request.certifications_required.map((c) => matchedCerts.includes(c)),
    ...(request.portfolio_required ? [hasPortfolio] : []),
  ];
  const core = reqs.length ? (reqs.filter(Boolean).length / reqs.length) * 85 : 0;
  const score = Math.round(core + Math.min(signals.length * 5, 15));
  if (score < 40 || matchedSkills.length === 0) return null;
  return { score, matchedSkills, signals };
}

/** Called after a recruitment commission is paid: finds eligible students and creates opportunities. */
export async function createOpportunitiesFor(client, requestId) {
  const request = (await client.query("SELECT * FROM recruitment_requests WHERE id = $1", [requestId])).rows[0];
  if (!request) return 0;
  const students = (await client.query(
    `SELECT p.user_id, p.course, p.year_level, p.portfolio_url, p.career_goal,
            ARRAY(SELECT skill FROM user_skills WHERE user_id = p.user_id) AS skills,
            EXISTS (SELECT 1 FROM documents d WHERE d.user_id = p.user_id AND d.type = 'portfolio') AS has_portfolio_doc
     FROM profiles p JOIN auth_accounts a ON a.user_id = p.user_id
     WHERE a.role = 'student' AND p.visibility->>'level' <> 'private'`)).rows;
  let created = 0;
  for (const s of students) {
    const certs = (await client.query("SELECT name, associated_skills FROM certifications WHERE user_id = $1 AND status = 'Completed'", [s.user_id])).rows;
    const m = scoreMatch(request, { ...s, certs, hasPortfolioDoc: s.has_portfolio_doc });
    if (!m) continue;
    const r = await client.query(
      "INSERT INTO recruitment_opportunities (request_id, student_id, match_score, matched_skills, signals) VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING",
      [requestId, s.user_id, m.score, m.matchedSkills, m.signals]);
    created += r.rowCount;
  }
  return created;
}
