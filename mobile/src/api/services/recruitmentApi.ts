import { get, post } from "../client";
import type { Candidate, Opportunity, RecruitmentRequest } from "../types";

export interface RecruitmentInput {
  jobPosition: string; candidatesNeeded: number; requiredSkills: string[]; requirements: string; preferredCourse: string; preferredYearLevel: string; workType: string; jobType: string;
  availability: string; experienceLevel: string; projectType: string; estimatedCommitment: string; certificationsRequired: string[]; portfolioRequired: boolean; termsAccepted: boolean;
}

/** Backend: routes/recruitment.js */
export const recruitmentApi = {
  recruitmentFee: () => get<{ perCandidate: number; currency: string }>("/api/recruitment/fee"),
  createRecruitmentRequest: (r: RecruitmentInput) => post<{ request: RecruitmentRequest }>("/api/recruitment/requests", r),
  recruitmentRequests: () => get<{ requests: RecruitmentRequest[] }>("/api/recruitment/requests"),
  recruitmentRequest: (id: string) => get<{ request: RecruitmentRequest; candidates: Candidate[] }>(`/api/recruitment/requests/${id}`),
  cancelRecruitmentRequest: (id: string) => post<{ success: true }>(`/api/recruitment/requests/${id}/cancel`),
  contactCandidate: (requestId: string, opportunityId: string) => post<{ status: string }>(`/api/recruitment/requests/${requestId}/candidates/${opportunityId}/contact`),
  hireCandidate: (requestId: string, opportunityId: string) => post<{ status: string; requestStatus: string }>(`/api/recruitment/requests/${requestId}/candidates/${opportunityId}/hire`),
  opportunities: () => get<{ opportunities: Opportunity[]; unread: number }>("/api/recruitment/opportunities"),
  opportunity: (id: string) => get<{ opportunity: Opportunity }>(`/api/recruitment/opportunities/${id}`),
  respondToOpportunity: (id: string, status: "Interested" | "Not Interested") => post<{ status: string }>(`/api/recruitment/opportunities/${id}/respond`, { status }),
};
