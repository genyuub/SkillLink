import { del, get, patch, post, put } from "../client";
import type { Dashboard, Job, JobStatus } from "../types";

const qs = (params: Record<string, string | number | undefined | null>) => {
  const e = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== "");
  return e.length ? `?${e.map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`).join("&")}` : "";
};

export interface JobFilters {
  search?: string; type?: string; category?: string; mode?: string; lat?: number; lng?: number; radiusKm?: number; sort?: "distance"; limit?: number; offset?: number;
}
export type JobInput = Partial<Omit<Job, "id" | "employerId" | "status" | "featured" | "featuredUntil" | "createdAt">> & { status?: "draft" | "active" };

/** Backend: routes/jobs.js ("Student: browse" and "Employer: jobs" sections) */
export const jobsApi = {
  // student
  jobs: (f: JobFilters = {}) => get<{ jobs: Job[] }>(`/api/jobs${qs({ ...f })}`),
  savedJobs: () => get<{ jobs: Job[] }>("/api/jobs/saved"),
  job: (id: string) => get<{ job: Job }>(`/api/jobs/${id}`),
  saveJob: (id: string) => post<{ saved: true }>(`/api/jobs/${id}/save`),
  unsaveJob: (id: string) => del<{ saved: false }>(`/api/jobs/${id}/save`),
  // employer
  employerDashboard: () => get<Dashboard>("/api/employer/dashboard"),
  employerJobs: (status?: JobStatus) => get<{ jobs: Job[] }>(`/api/employer/jobs${qs({ status })}`),
  employerJob: (id: string) => get<{ job: Job }>(`/api/employer/jobs/${id}`),
  createJob: (j: JobInput) => post<{ job: Job }>("/api/employer/jobs", j),
  updateJob: (id: string, j: JobInput) => put<{ job: Job }>(`/api/employer/jobs/${id}`, j),
  setJobStatus: (id: string, status: JobStatus) => patch<{ job: Job }>(`/api/employer/jobs/${id}/status`, { status }),
  deleteJob: (id: string) => del<{ success: true }>(`/api/employer/jobs/${id}`),
};
