import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { api, createActiveJob, registerUser, skip, start, stop, verifyEmployer } from "./helpers.js";

describe("job search, save, apply and recruiting workflow", { skip }, () => {
  let student, employer;
  before(async () => {
    await start();
    [student, employer] = await Promise.all([registerUser("student"), registerUser("employer")]);
    await verifyEmployer(employer.user.id);
  });
  after(stop);

  it("search and filters return only matching ACTIVE jobs", async () => {
    const needle = `zyx${Date.now()}`;
    const active = await createActiveJob(employer, { title: `${needle} Engineer`, category: "Cybersecurity", jobType: "Contract" });
    await createActiveJob(employer, { title: `Other ${Date.now()}` });
    const draft = await api("POST", "/api/employer/jobs", { token: employer.token, body: { title: `${needle} Draft`, description: "d", jobType: "Contract", status: "draft" } });
    assert.equal(draft.status, 201);
    const r = await api("GET", `/api/jobs?search=${needle}`, { token: student.token });
    assert.deepEqual(r.json.jobs.map((j) => j.id), [active.id]);
    const byType = await api("GET", `/api/jobs?search=${needle}&type=Internship`, { token: student.token });
    assert.equal(byType.json.jobs.length, 0);
    const byCat = await api("GET", `/api/jobs?search=${needle}&category=Cybersecurity`, { token: student.token });
    assert.equal(byCat.json.jobs.length, 1);
    assert.equal((await api("GET", `/api/jobs/${draft.json.job.id}`, { token: student.token })).status, 404); // drafts are invisible
  });

  it("search treats % and _ literally (no wildcard injection)", async () => {
    await createActiveJob(employer, { title: `Plain ${Date.now()}` });
    const r = await api("GET", "/api/jobs?search=%25", { token: student.token });
    assert.equal(r.status, 200);
    assert.equal(r.json.jobs.length, 0);
  });

  it("save/unsave, apply once (409 on repeat), track status, employer decides, withdraw rules", async () => {
    const job = await createActiveJob(employer);
    assert.equal((await api("POST", `/api/jobs/${job.id}/save`, { token: student.token })).json.saved, true);
    assert.ok((await api("GET", "/api/jobs/saved", { token: student.token })).json.jobs.some((j) => j.id === job.id));
    assert.equal((await api("DELETE", `/api/jobs/${job.id}/save`, { token: student.token })).json.saved, false);

    const apply = await api("POST", `/api/jobs/${job.id}/apply`, { token: student.token, body: { coverLetter: "Pick me" } });
    assert.equal(apply.status, 201);
    assert.equal((await api("POST", `/api/jobs/${job.id}/apply`, { token: student.token, body: {} })).status, 409);
    const mine = await api("GET", "/api/applications", { token: student.token });
    const entry = mine.json.applications.find((a) => a.id === apply.json.id);
    assert.equal(entry.status, "Submitted");

    const detail = await api("GET", `/api/employer/applications/${apply.json.id}`, { token: employer.token });
    assert.equal(detail.status, 200);
    assert.equal(detail.json.application.status, "Under Review"); // opening it marks it reviewed
    assert.equal((await api("PATCH", `/api/employer/applications/${apply.json.id}`, { token: employer.token, body: { status: "Nonsense" } })).status, 400);
    assert.equal((await api("PATCH", `/api/employer/applications/${apply.json.id}`, { token: employer.token, body: { status: "Accepted" } })).status, 200);
    const after = await api("GET", "/api/applications", { token: student.token });
    assert.equal(after.json.applications.find((a) => a.id === apply.json.id).status, "Accepted");
    assert.equal((await api("DELETE", `/api/applications/${apply.json.id}`, { token: student.token })).status, 409); // too late to withdraw
  });

  it("a closed job cannot be applied to", async () => {
    const job = await createActiveJob(employer);
    assert.equal((await api("PATCH", `/api/employer/jobs/${job.id}/status`, { token: employer.token, body: { status: "closed" } })).status, 200);
    assert.equal((await api("POST", `/api/jobs/${job.id}/apply`, { token: student.token, body: {} })).status, 404);
  });

  it("validates job input: type, salary range, negative salary, coordinates", async () => {
    const post = (body) => api("POST", "/api/employer/jobs", { token: employer.token, body: { title: "T", description: "D", jobType: "Internship", ...body } });
    assert.equal((await post({ jobType: "Volunteer" })).status, 400);
    assert.equal((await post({ salaryMin: 500, salaryMax: 100 })).status, 400);
    assert.equal((await post({ salaryMin: -5 })).status, 400);
    assert.equal((await post({ workMode: "On-site", lat: 200, lng: 10 })).status, 400);
    assert.equal((await post({ title: "" })).status, 400);
    assert.equal((await post({})).status, 201);
  });

  it("profile links must be http(s); dangerous schemes are rejected, visibility is validated", async () => {
    const put = (body) => api("PUT", "/api/profile", { token: student.token, body });
    assert.equal((await put({ github: "javascript:alert(1)" })).status, 400);
    assert.equal((await put({ portfolioUrl: "tel:12345" })).status, 400);
    const ok = await put({ github: "github.com/someone", linkedin: "https://linkedin.com/in/someone", bio: "Hi" });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.user.github, "github.com/someone");
    const vis = await put({ visibility: { level: "bogus", showResume: 1 } });
    assert.equal(vis.json.user.visibility.level, "public"); // unknown level falls back safely
    assert.equal((await api("PUT", "/api/profile/skills", { token: student.token, body: { skills: ["React", "react ", "SQL"] } })).json.user.skills.length, 3);
  });

  it("certifications: only completed ones need dates; bad status and credential links are rejected", async () => {
    const base = { name: "AWS CCP", issuer: "AWS", status: "Completed" };
    assert.equal((await api("POST", "/api/certifications", { token: student.token, body: { ...base, status: "Done" } })).status, 400);
    assert.equal((await api("POST", "/api/certifications", { token: student.token, body: { ...base, credentialUrl: "javascript:alert(1)" } })).status, 400);
    const ok = await api("POST", "/api/certifications", { token: student.token, body: { ...base, completionDate: "2025-05-01", credentialUrl: "https://aws.amazon.com/verify/x" } });
    assert.equal(ok.status, 201);
    assert.equal(ok.json.certification.completionDate, "2025-05-01");
    assert.equal((await api("DELETE", `/api/certifications/${ok.json.certification.id}`, { token: student.token })).status, 200);
  });
});
