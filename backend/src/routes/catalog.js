import { Router } from "express";
import { catalog } from "../catalog.js";
import { HttpError } from "../lib.js";

const router = Router();

// Public, read-only data (roadmap names, skills, courses). Open to any website so a teammate's page or tool can call it directly.
router.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Cache-Control", "public, max-age=300");
  next();
});

/** Turns "unknown roadmap" into a helpful 404 that lists the valid ids. */
const guarded = (fn) => (req, res) => {
  try { res.json(fn(req)); }
  catch (e) { if (e.valid) throw new HttpError(404, `${e.message} Valid roadmap ids: ${e.valid.join(", ")}.`); throw e; }
};

router.get("/roadmaps", guarded(() => ({ roadmaps: catalog.listRoadmaps() })));
router.get("/roadmaps/:id", guarded((req) => ({ roadmap: catalog.getRoadmap(req.params.id) })));
router.get("/skills", guarded((req) => { const skills = catalog.skills(req.query); return { count: skills.length, skills }; }));
router.get("/courses", guarded((req) => { const courses = catalog.courses(req.query); return { count: courses.length, courses }; }));

export default router;
