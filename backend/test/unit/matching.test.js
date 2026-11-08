import assert from "node:assert/strict";
import { test } from "node:test";
import { scoreMatch } from "../../src/matching.js";

const request = { job_position: "Web Developer", required_skills: ["React", "TypeScript"], preferred_course: "", preferred_year_level: "", certifications_required: [], portfolio_required: false };
const student = (over = {}) => ({ skills: [], course: "BS Information Technology", year_level: "3rd", certs: [], portfolio_url: "", hasPortfolioDoc: false, career_goal: "", ...over });

test("a student with all required skills scores high; signals add a bonus", () => {
  const m = scoreMatch(request, student({ skills: ["react", "TypeScript"], portfolio_url: "https://me.dev", career_goal: "Web Developer" }));
  assert.deepEqual(m.matchedSkills, ["React", "TypeScript"]);
  assert.ok(m.score >= 90, `score was ${m.score}`);
  assert.ok(m.signals.includes("Portfolio available"));
});

test("no matching skill means no opportunity, even if other signals exist", () => {
  assert.equal(scoreMatch(request, student({ skills: ["Photoshop"], portfolio_url: "https://me.dev" })), null);
});

test("one of two skills falls below the 40-point cutoff only when nothing else helps", () => {
  const m = scoreMatch(request, student({ skills: ["React"] }));
  assert.equal(m.matchedSkills.length, 1);
  assert.equal(m.score, 43); // 50% of 85 = 42.5 -> 43
});

test("certification and course requirements are honoured", () => {
  const r = { ...request, preferred_course: "BS Computer Science", certifications_required: ["Meta Front-End"] };
  const miss = scoreMatch(r, student({ skills: ["React", "TypeScript"] }));
  const hit = scoreMatch(r, student({ skills: ["React", "TypeScript"], course: "BS Computer Science", certs: [{ name: "Meta Front-End Developer", associated_skills: [] }] }));
  assert.ok(hit.score > miss.score);
});
