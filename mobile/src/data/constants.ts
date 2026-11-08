import { ACCENTS } from "@/theme";

export const COURSES = [
  { value: "BS Information Technology", eligible: true },
  { value: "BS Computer Science", eligible: true },
  { value: "BS Information Systems", eligible: true },
  { value: "BS Computer Engineering", eligible: false },
  { value: "BS Electronics Engineering", eligible: false },
] as const;
export const YEAR_LEVELS = ["1st", "2nd", "3rd", "4th"] as const;
export const JOB_TYPES = ["Full-time", "Part-time", "Internship", "Freelance", "Contract"] as const;
export const WORK_MODES = ["Remote", "On-site", "Hybrid"] as const;
export const SALARY_PERIODS = ["hour", "month", "year", "project"] as const;
export const JOB_CATEGORIES = ["Software Engineering", "Web Development", "Data Engineering", "UX/UI Design", "Cybersecurity", "Cloud & DevOps", "QA & Testing", "Technical Writing", "Other"] as const;
export const INDUSTRIES = ["Information Technology", "Data & Analytics", "Education", "Finance", "Marketing", "Healthcare", "E-commerce", "Other"] as const;

export const TAG_GROUPS = [
  { cat: "Technical Writing", tags: ["Documentation", "API Docs", "Style Guides", "Content Strategy", "Technical Editing"] },
  { cat: "Data Engineering", tags: ["ETL", "SQL", "Python", "Data Pipelines", "Apache Spark", "Airflow"] },
  { cat: "UX Research", tags: ["User Interviews", "Figma", "Usability Testing", "Personas", "Wireframing"] },
  { cat: "Software Eng.", tags: ["React", "Node.js", "TypeScript", "REST APIs", "System Design", "Git", "Java"] },
  { cat: "Web", tags: ["HTML/CSS", "JavaScript", "Responsive Design", "Accessibility"] },
  { cat: "Cloud & Security", tags: ["AWS", "Docker", "Linux", "Networking", "Penetration Testing"] },
] as const;

const CATEGORY_COLORS: Record<string, string> = {
  "Software Engineering": ACCENTS.teal, "Web Development": ACCENTS.blue, "Data Engineering": ACCENTS.purple, "UX/UI Design": ACCENTS.pink,
  "Cybersecurity": ACCENTS.red, "Cloud & DevOps": ACCENTS.orange, "QA & Testing": ACCENTS.gold, "Technical Writing": ACCENTS.indigo,
};
export const categoryColor = (cat: string) => CATEGORY_COLORS[cat] ?? "#64748B";

export const FEATURED_TIERS = [
  { days: 7, price: 199, label: "Most Popular" },
  { days: 14, price: 349, label: "" },
  { days: 30, price: 599, label: "Best Value" },
] as const;
