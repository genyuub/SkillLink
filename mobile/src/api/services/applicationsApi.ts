import { del, get, patch, post } from "../client";
import type { ApplicantDetail, ApplicantSummary, ApplicationStatus, MyApplication } from "../types";

/** Backend: routes/jobs.js ("Student: applications" and "Employer: applicants" sections) */
export const applicationsApi = {
  // student
  apply: (id: string, coverLetter: string) => post<{ id: string }>(`/api/jobs/${id}/apply`, { coverLetter }),
  myApplications: () => get<{ applications: MyApplication[] }>("/api/applications"),
  withdrawApplication: (id: string) => del<{ success: true }>(`/api/applications/${id}`),
  // employer
  jobApplicants: (id: string) => get<{ applications: ApplicantSummary[] }>(`/api/employer/jobs/${id}/applications`),
  applicationDetail: (id: string) => get<ApplicantDetail>(`/api/employer/applications/${id}`),
  setApplicationStatus: (id: string, status: ApplicationStatus) => patch<{ id: string; status: ApplicationStatus }>(`/api/employer/applications/${id}`, { status }),
};
