import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { ADMIN_KEY, PDF, api, createActiveJob, fileForm, registerUser, skip, start, stop, verifyEmployer } from "./helpers.js";

describe("authorization: roles, ownership (IDOR) and admin access", { skip }, () => {
  let studentA, studentB, employerA, employerB, job, application;

  before(async () => {
    await start();
    [studentA, studentB, employerA, employerB] = await Promise.all([registerUser("student"), registerUser("student"), registerUser("employer"), registerUser("employer")]);
    await Promise.all([verifyEmployer(employerA.user.id), verifyEmployer(employerB.user.id)]);
    job = await createActiveJob(employerA);
    const applied = await api("POST", `/api/jobs/${job.id}/apply`, { token: studentA.token, body: { coverLetter: "Hello" } });
    assert.equal(applied.status, 201);
    application = applied.json.id;
  });
  after(stop);

  it("students cannot use employer endpoints and employers cannot use student endpoints (403)", async () => {
    assert.equal((await api("GET", "/api/employer/jobs", { token: studentA.token })).status, 403);
    assert.equal((await api("POST", "/api/employer/jobs", { token: studentA.token, body: { title: "x", description: "y", jobType: "Internship" } })).status, 403);
    assert.equal((await api("GET", "/api/payments", { token: studentA.token })).status, 403);
    assert.equal((await api("GET", "/api/jobs", { token: employerA.token })).status, 403);
    assert.equal((await api("POST", `/api/jobs/${job.id}/apply`, { token: employerB.token, body: {} })).status, 403);
    assert.equal((await api("GET", "/api/certifications", { token: employerA.token })).status, 403);
  });

  it("an employer cannot read, edit, change status of, delete, or list applicants for another employer's job", async () => {
    const t = employerB.token;
    assert.equal((await api("GET", `/api/employer/jobs/${job.id}`, { token: t })).status, 404);
    assert.equal((await api("PUT", `/api/employer/jobs/${job.id}`, { token: t, body: { title: "hijack", description: "x", jobType: "Internship" } })).status, 404);
    assert.equal((await api("PATCH", `/api/employer/jobs/${job.id}/status`, { token: t, body: { status: "closed" } })).status, 404);
    assert.equal((await api("DELETE", `/api/employer/jobs/${job.id}`, { token: t })).status, 404);
    const list = await api("GET", `/api/employer/jobs/${job.id}/applications`, { token: t });
    assert.equal(list.status, 200);
    assert.equal(list.json.applications.length, 0); // must not leak applicants
    const mine = await api("GET", "/api/employer/jobs", { token: t });
    assert.ok(!mine.json.jobs.some((j) => j.id === job.id));
    const still = await api("GET", `/api/employer/jobs/${job.id}`, { token: employerA.token });
    assert.equal(still.json.job.title, job.title); // unchanged
    assert.equal(still.json.job.status, "active");
  });

  it("only the owning employer can view or decide an application; other students cannot withdraw it", async () => {
    assert.equal((await api("GET", `/api/employer/applications/${application}`, { token: employerB.token })).status, 404);
    assert.equal((await api("PATCH", `/api/employer/applications/${application}`, { token: employerB.token, body: { status: "Rejected" } })).status, 404);
    assert.equal((await api("DELETE", `/api/applications/${application}`, { token: studentB.token })).status, 409);
    const owner = await api("GET", `/api/employer/applications/${application}`, { token: employerA.token });
    assert.equal(owner.status, 200);
    assert.equal(owner.json.applicant.id, studentA.user.id);
    assert.equal((await api("GET", "/api/applications", { token: studentB.token })).json.applications.length, 0);
  });

  it("unverified employers can save drafts but cannot publish or request recruitment", async () => {
    const fresh = await registerUser("employer");
    const draft = await api("POST", "/api/employer/jobs", { token: fresh.token, body: { title: "Draft", description: "d", jobType: "Internship", status: "draft" } });
    assert.equal(draft.status, 201);
    const live = await api("POST", "/api/employer/jobs", { token: fresh.token, body: { title: "Live", description: "d", jobType: "Internship", status: "active" } });
    assert.equal(live.status, 403);
    const publish = await api("PATCH", `/api/employer/jobs/${draft.json.job.id}/status`, { token: fresh.token, body: { status: "active" } });
    assert.equal(publish.status, 403);
    const rec = await api("POST", "/api/recruitment/requests", { token: fresh.token, body: { jobPosition: "Dev", candidatesNeeded: 1, requiredSkills: ["React"], termsAccepted: true } });
    assert.equal(rec.status, 403);
  });

  it("messaging requires an existing relationship, and outsiders cannot read a conversation", async () => {
    const before = await api("POST", "/api/conversations", { token: studentB.token, body: { userId: employerA.user.id } });
    assert.equal(before.status, 403); // studentB never applied to employerA
    const same = await api("POST", "/api/conversations", { token: studentA.token, body: { userId: studentB.user.id } });
    assert.equal(same.status, 400); // student-to-student is not allowed
    const conv = await api("POST", "/api/conversations", { token: studentA.token, body: { userId: employerA.user.id } });
    assert.equal(conv.status, 201);
    const send = await api("POST", `/api/conversations/${conv.json.id}/messages`, { token: studentA.token, body: { body: "Hi!" } });
    assert.equal(send.status, 201);
    assert.equal((await api("GET", `/api/conversations/${conv.json.id}/messages`, { token: employerB.token })).status, 404);
    assert.equal((await api("POST", `/api/conversations/${conv.json.id}/messages`, { token: studentB.token, body: { body: "intruder" } })).status, 404);
    const read = await api("GET", `/api/conversations/${conv.json.id}/messages`, { token: employerA.token });
    assert.equal(read.json.messages.length, 1);
  });

  it("documents: owners can open them; employers only when the student shared it AND an application/match exists", async () => {
    const hidden = await api("POST", "/api/documents", { token: studentA.token, form: fileForm("file", PDF, "private.pdf", "application/pdf", { type: "resume", name: "Private", visibleToEmployers: "false" }) });
    const shared = await api("POST", "/api/documents", { token: studentA.token, form: fileForm("file", PDF, "cv.pdf", "application/pdf", { type: "resume", name: "CV", visibleToEmployers: "true" }) });
    assert.equal(hidden.status, 201);
    assert.equal(shared.status, 201);
    const h = hidden.json.document.id, s = shared.json.document.id;
    assert.equal((await api("GET", `/api/documents/${h}/link`, { token: studentA.token })).status, 200);
    assert.equal((await api("GET", `/api/documents/${s}/link`, { token: studentB.token })).status, 403); // another student
    assert.equal((await api("GET", `/api/documents/${h}/link`, { token: employerA.token })).status, 403); // applied, but not shared
    assert.equal((await api("GET", `/api/documents/${s}/link`, { token: employerA.token })).status, 200); // applied + shared
    assert.equal((await api("GET", `/api/documents/${s}/link`, { token: employerB.token })).status, 403); // never applied to B
    assert.equal((await api("DELETE", `/api/documents/${s}`, { token: studentB.token })).status, 404);
  });

  it("admin endpoints need the exact admin key", async () => {
    assert.equal((await api("GET", "/api/admin/employers")).status, 401);
    assert.equal((await api("GET", "/api/admin/employers", { headers: { "x-admin-key": "wrong" } })).status, 401);
    assert.equal((await api("GET", "/api/admin/employers", { token: employerA.token })).status, 401); // a normal login is not an admin
    assert.equal((await api("GET", "/api/admin/employers", { headers: { "x-admin-key": ADMIN_KEY } })).status, 200);
  });
});
