import type { IconName } from "@/components/ui";
import { ACCENTS } from "@/theme";
import { slug } from "@/utils";

export interface RoadmapSkill { id: string; name: string }
export interface RoadmapStage { level: "Beginner" | "Intermediate" | "Advanced" | "Job-Ready"; color: string; skills: RoadmapSkill[] }
export interface RoadmapField {
  id: string; title: string; color: string; icon: IconName; description: string; jobCategory: string;
  certCategories: string[]; stages: RoadmapStage[];
}

const STAGE_COLORS = ["#16A34A", "#3B82F6", "#8B5CF6", "#EA580C"] as const;
const LEVELS = ["Beginner", "Intermediate", "Advanced", "Job-Ready"] as const;

function field(id: string, title: string, color: string, icon: IconName, description: string, jobCategory: string, certCategories: string[], stages: [string[], string[], string[], string[]]): RoadmapField {
  return {
    id, title, color, icon, description, jobCategory, certCategories,
    stages: stages.map((names, i) => ({ level: LEVELS[i], color: STAGE_COLORS[i], skills: names.map((name) => ({ id: slug(name), name })) })),
  };
}

export const ROADMAPS: RoadmapField[] = [
  field("software-eng", "Software Engineering", ACCENTS.teal, "code-slash-outline", "Build reliable software: data structures, design, testing and delivery.", "Software Engineering", ["Mobile Development", "Other Technology Skills"], [
    ["Programming Fundamentals", "Data Structures & Algorithms", "Git & Version Control", "Command Line Basics"],
    ["Object-Oriented Programming", "REST APIs & HTTP", "Database Design (SQL)", "Testing & TDD"],
    ["Design Patterns", "System Design", "CI/CD Pipelines"],
    ["Portfolio Projects (3+)", "Technical Interview Prep", "Open Source Contributions"],
  ]),
  field("web-dev", "Web Development", ACCENTS.blue, "globe-outline", "Frontend and backend skills for building modern web apps.", "Web Development", ["Web Development"], [
    ["HTML Fundamentals", "CSS & Styling", "JavaScript Basics", "Git & GitHub"],
    ["Responsive Design", "React Framework", "REST APIs & Fetch", "Node.js Basics"],
    ["State Management", "Authentication & Security", "Web Performance"],
    ["Deploy to Production", "Portfolio Website", "Accessibility Audit"],
  ]),
  field("data-eng", "Data Engineering", ACCENTS.purple, "server-outline", "Move, clean and model data at scale.", "Data Engineering", ["Data Engineering", "Data Analytics"], [
    ["SQL Fundamentals", "Python Basics", "Data Formats (CSV, JSON)", "Spreadsheet Analysis"],
    ["Data Modeling", "ETL Concepts", "Pandas & Data Cleaning", "Relational Databases"],
    ["Data Pipelines (Airflow)", "Apache Spark", "Data Warehousing"],
    ["End-to-End Pipeline Project", "Cloud Data Services", "Data Quality & Testing"],
  ]),
  field("ux-ui", "UX/UI & Product Design", ACCENTS.pink, "color-palette-outline", "Research, design and prototype delightful products.", "UX/UI Design", ["UX/UI Design", "Google Career Certificates"], [
    ["Design Principles", "Figma Basics", "User Research Basics", "Typography & Color"],
    ["Wireframing", "User Interviews", "Prototyping", "Design Systems"],
    ["Usability Testing", "Interaction Design", "Accessibility (WCAG)"],
    ["Case Study Portfolio", "Design Critique & Handoff", "Product Thinking"],
  ]),
  field("cybersecurity", "Cybersecurity", ACCENTS.red, "shield-checkmark-outline", "Protect systems, networks and people from threats.", "Cybersecurity", ["Other Technology Skills"], [
    ["Networking Fundamentals", "Linux Basics", "Security Concepts (CIA)", "Cryptography Basics"],
    ["Web Security (OWASP Top 10)", "Network Security", "Identity & Access Management", "Vulnerability Scanning"],
    ["Penetration Testing", "Incident Response", "Security Monitoring (SIEM)"],
    ["Capture-the-Flag Practice", "Security Write-ups Portfolio", "Entry-level Cert Prep"],
  ]),
  field("cloud-devops", "Cloud & DevOps", ACCENTS.orange, "cloud-outline", "Automate, deploy and operate applications in the cloud.", "Cloud & DevOps", ["Other Technology Skills"], [
    ["Linux & Shell", "Networking Basics", "Git Workflows", "Cloud Concepts"],
    ["Docker & Containers", "CI/CD Pipelines", "Infrastructure as Code", "Cloud Compute & Storage"],
    ["Kubernetes", "Monitoring & Logging", "Cloud Security"],
    ["Deploy a Full Stack App", "Cost Optimization", "Cloud Practitioner Cert Prep"],
  ]),
  field("tech-writing", "Technical Writing", ACCENTS.indigo, "document-text-outline", "Explain complex technology clearly through documentation.", "Technical Writing", ["Technical Writing"], [
    ["Clear Writing Basics", "Audience Analysis", "Markdown", "Editing & Proofreading"],
    ["API Documentation", "Style Guides", "Docs-as-Code (Git)", "Diagrams & Visuals"],
    ["Information Architecture", "Developer Tutorials", "Documentation Tooling"],
    ["Writing Portfolio (3+ samples)", "Open-Source Docs Contribution", "Technical Review Practice"],
  ]),
  field("qa", "QA & Software Testing", ACCENTS.gold, "checkmark-done-outline", "Find defects early and keep releases trustworthy.", "QA & Testing", ["Other Technology Skills"], [
    ["Testing Fundamentals", "Test Case Writing", "Bug Reporting", "Git Basics"],
    ["Manual Exploratory Testing", "API Testing (Postman)", "SQL for Testers", "Test Plans"],
    ["Test Automation (Selenium/Playwright)", "CI Integration", "Performance Testing"],
    ["Automation Portfolio Project", "ISTQB Foundation Prep", "QA Interview Prep"],
  ]),
];

export const getRoadmap = (id: string) => ROADMAPS.find((r) => r.id === id);
export const totalSkills = (r: RoadmapField) => r.stages.reduce((n, s) => n + s.skills.length, 0);
