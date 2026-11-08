export interface CatalogCertification {
  id: string;
  title: string;
  provider: string;
  category: string;
  type: string;
  status: "Available";
  costLabel?: string;
  description: string;
  skills: string[];
  officialUrl: string;
  actionLabel: string;
  note: string;
}

export const CERTIFICATION_CATEGORIES = [
  "All",
  "Technical Writing",
  "Data Engineering",
  "UX/UI Design",
  "Web Development",
  "Mobile Development",
  "Data Analytics",
  "Digital Marketing",
  "Project Management",
  "Google Tools",
  "Google Career Certificates",
  "Other Technology Skills",
];

export const CERTIFICATION_CATALOG: CatalogCertification[] = [
  {
    id: "google-ads-skillshop",
    title: "Google Ads Certification",
    provider: "Google Skillshop",
    category: "Google Tools",
    type: "Professional Certification",
    status: "Available",
    costLabel: "No-cost certification",
    description: "Learn Google tools and earn official Google certifications by completing eligible courses and passing the required assessments.",
    skills: ["Digital Marketing", "Google Ads", "Marketing Analytics"],
    officialUrl: "https://skillshop.withgoogle.com/",
    actionLabel: "Start Certification",
    note: "Skillshop requires a Google Account. Authentication and assessments take place directly on Google's official platform.",
  },
  {
    id: "google-career-certificates",
    title: "Google Career Certificates",
    provider: "Google · Available through Coursera",
    category: "Google Career Certificates",
    type: "Career Certificate Program",
    status: "Available",
    description: "Career-focused certificate programs created by Google and delivered through Coursera. Financial assistance may be available for eligible learners.",
    skills: ["IT Support", "Data Analytics", "UX Design", "Project Management"],
    officialUrl: "https://grow.google/intl/en_ph/certificates/",
    actionLabel: "View Program",
    note: "These programs are not universally free. Review current enrollment, partner scholarship, and financial-aid options on the official page.",
  },
  {
    id: "technical-writing",
    title: "Technical Writing Courses",
    provider: "Google for Developers",
    category: "Technical Writing",
    type: "External Learning Program",
    status: "Available",
    costLabel: "Free learning resource",
    description: "Build clear technical communication skills through Google's official technical writing learning materials.",
    skills: ["Technical Writing", "Documentation", "Editing"],
    officialUrl: "https://developers.google.com/tech-writing",
    actionLabel: "Start Learning",
    note: "Check the official provider page for current course and certificate availability.",
  },
  {
    id: "freecodecamp-responsive",
    title: "Responsive Web Design",
    provider: "freeCodeCamp",
    category: "Web Development",
    type: "Professional Certification",
    status: "Available",
    costLabel: "Free",
    description: "Complete practical projects covering HTML, CSS, responsive layouts, accessibility, Flexbox, and Grid.",
    skills: ["HTML", "CSS", "Responsive Design"],
    officialUrl: "https://www.freecodecamp.org/learn/2022/responsive-web-design/",
    actionLabel: "Start Certification",
    note: "Complete all required projects on the provider's official platform before recording the credential in SkillLink.",
  },
  {
    id: "google-analytics",
    title: "Google Analytics Learning",
    provider: "Google Skillshop",
    category: "Data Analytics",
    type: "Professional Learning",
    status: "Available",
    costLabel: "No-cost learning",
    description: "Develop measurement and analytics skills using official Google learning resources and available assessments.",
    skills: ["Google Analytics", "Data Analytics", "Reporting"],
    officialUrl: "https://skillshop.withgoogle.com/",
    actionLabel: "Start Certification",
    note: "Certification availability and assessment requirements are controlled by Google Skillshop.",
  },
];
