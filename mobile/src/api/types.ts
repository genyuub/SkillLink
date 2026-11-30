export type Role = "student" | "employer";

export interface Visibility {
  level: "public" | "limited" | "private";
  showCertifications: boolean;
  showResume: boolean;
  showProfessionalLinks: boolean;
  showCareerGoal: boolean;
}

export interface User {
  id: string;
  role: Role;
  email: string;
  firstName: string;
  lastName: string;
  fullName: string;
  photoUrl: string;
  bio: string;
  course: string;
  yearLevel: string;
  github: string;
  linkedin: string;
  portfolioUrl: string;
  otherWebsite: string;
  careerGoal: string;
  visibility: Visibility;
  skills: string[];
  company: string;
  position: string;
  companyAddress: string;
  contactNumber: string;
  companyWebsite: string;
  industry: string;
  companyAbout: string;
  verificationStatus: "unsubmitted" | "pending" | "verified" | "rejected";
  verificationNote: string;
  isVerified: boolean;
}

export type JobType = "Full-time" | "Part-time" | "Internship" | "Freelance" | "Contract";
export type WorkMode = "Remote" | "On-site" | "Hybrid";
export type JobStatus = "draft" | "active" | "paused" | "closed";

export interface Job {
  id: string;
  employerId: string;
  title: string;
  company: string;
  description: string;
  requirements: string[];
  tags: string[];
  category: string;
  jobType: JobType;
  workMode: WorkMode;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryPeriod: "hour" | "month" | "year" | "project";
  currency: string;
  locationLabel: string;
  lat: number | null;
  lng: number | null;
  status: JobStatus;
  featured: boolean;
  featuredUntil: string | null;
  createdAt: string;
  distanceKm?: number;
  saved?: boolean;
  applied?: boolean;
  applicants?: number;
  views?: number;
  saves?: number;
}

export type ApplicationStatus = "Submitted" | "Under Review" | "Shortlisted" | "Accepted" | "Rejected";

export interface MyApplication {
  id: string;
  jobId: string;
  jobTitle: string;
  company: string;
  employerId: string;
  status: ApplicationStatus;
  coverLetter: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApplicantSummary {
  id: string;
  status: ApplicationStatus;
  createdAt: string;
  studentId: string;
  studentName: string;
  photoUrl: string;
  course: string;
  yearLevel: string;
  skills: string[];
}

export interface DashboardApplication {
  id: string;
  status: ApplicationStatus;
  createdAt: string;
  jobId: string;
  jobTitle: string;
  studentId: string;
  studentName: string;
  photoUrl: string;
}

export interface Dashboard {
  activeJobs: number;
  applications: number;
  views: number;
  jobs: Job[];
  recentApplications: DashboardApplication[];
}

export type DocType = "resume" | "cover_letter" | "portfolio" | "certificate" | "other" | "business_registration" | "company_verification" | "employer_id" | "company_certificate";

export interface DocumentRecord {
  id: string;
  name: string;
  type: DocType;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  visibleToEmployers: boolean;
  addedAt: string;
}

export interface Certification {
  id: string;
  name: string;
  issuer: string;
  category: string;
  status: "Not Started" | "In Progress" | "Completed" | "Expired";
  recordType: "Self-Added" | "External Credential";
  startDate: string;
  completionDate: string;
  expirationDate: string;
  credentialId: string;
  credentialUrl: string;
  associatedSkills: string[];
  description: string;
  catalogId: string | null;
}

export interface ApplicantDetail {
  application: { id: string; jobId: string; jobTitle: string; company: string; status: ApplicationStatus; coverLetter: string; createdAt: string };
  applicant: {
    id: string; fullName: string; email: string; photoUrl: string; bio: string; course: string; yearLevel: string; skills: string[];
    github: string; linkedin: string; portfolioUrl: string; careerGoal: string; certifications: Certification[]; documents: DocumentRecord[];
    roadmapCertificates?: { code: string; fieldTitle: string; tilesCount: number; issuedAt: string }[];
  };
}

export interface Conversation {
  id: string;
  otherId: string;
  otherName: string;
  otherSubtitle: string;
  photoUrl: string;
  lastMessage: string;
  lastAt: string | null;
  unread: number;
}

export interface Message {
  id: number;
  senderId: string;
  body: string;
  createdAt: string;
}

export interface RoadmapProgress {
  followed: string[];
  completed: Record<string, string[]>;
  /** Roadmaps whose tiles are completed through a quick check (and earn a certificate). Others keep the plain tick. */
  quizFields: string[];
  /** fieldId → certificate code, for roadmaps the student has completed. */
  certificates: Record<string, string>;
  /** "roadmap/skill" -> true once every study video of that skill has been watched. Only skills that have a video are listed. */
  study?: Record<string, boolean>;
}

export interface StudyVideo {
  youtubeId: string; title: string; channel: string | null; startSeconds: number | null; endSeconds: number | null; url: string;
  watchedSeconds: number; durationSeconds: number; percent: number; completed: boolean; lastPosition: number;
}
export interface StudyInfo { videos: StudyVideo[]; allCompleted: boolean; requiredPercent: number }
export interface WatchResult { youtubeId: string; watchedSeconds: number; durationSeconds: number; percent: number; completed: boolean; allCompleted: boolean }

export interface QuizQuestion { question: string; options: { id: number; text: string }[] }
export interface RoadmapCertificate { code: string; fieldId: string; fieldTitle: string; holderName: string; tilesCount: number; issuedAt: string }
export type QuizAnswerResult =
  | { correct: true; explanation: string; certificate: RoadmapCertificate | null }
  | { correct: false; lockedForSeconds: number; message: string };

export interface RecruitmentRequest {
  id: string;
  jobPosition: string;
  company: string;
  candidatesNeeded: number;
  commissionAmount: number;
  currency: "PHP";
  status: string;
  requiredSkills: string[];
  requirements: string;
  preferredCourse: string;
  preferredYearLevel: string;
  workType: string;
  jobType: string;
  availability: string;
  experienceLevel: string;
  projectType: string;
  estimatedCommitment: string;
  certificationsRequired: string[];
  portfolioRequired: boolean;
  adminNote: string;
  createdAt: string;
  interested?: number;
  matched?: number;
}

export interface Candidate {
  opportunityId: string;
  matchScore: number;
  matchedSkills: string[];
  status: string;
  student: {
    id: string; fullName: string; photoUrl: string; bio: string; course: string; yearLevel: string; skills: string[];
    careerGoal: string; github: string; linkedin: string; portfolioUrl: string; certifications: Certification[]; documents: DocumentRecord[];
  };
}

export interface Opportunity {
  id: string;
  requestId: string;
  employerId: string;
  title: string;
  company: string;
  matchScore: number;
  matchedSkills: string[];
  requiredSkills: string[];
  signals: string[];
  status: string;
  unread: boolean;
  createdAt: string;
  respondedAt: string | null;
  workType: string;
  jobType: string;
  experienceLevel: string;
  projectType: string;
  availability: string;
  estimatedCommitment: string;
  preferredCourse: string;
  preferredYearLevel: string;
  requirements: string;
}

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  meta: { applicationId?: string; jobId?: string; status?: string; opportunityId?: string; requestId?: string };
  read: boolean;
  createdAt: string;
}

export type PaymentMethod = "gcash" | "maya" | "card" | "online_banking";
export type PaymentStatus = "Pending" | "Processing" | "Paid" | "Failed" | "Cancelled" | "Refund Requested" | "Refund Processing" | "Refunded";

export interface Payment {
  id: string;
  receiptNumber: string | null;
  purpose: "recruitment" | "featured";
  recruitmentRequestId: string | null;
  jobId: string | null;
  description: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  provider: string;
  createdAt: string;
  paidAt: string | null;
  failedAt: string | null;
  featuredDays: number | null;
}
