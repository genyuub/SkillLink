import { del, get, post, put } from "../client";
import type { Certification, QuizAnswerResult, QuizQuestion, RoadmapCertificate, RoadmapProgress, StudyInfo, WatchResult } from "../types";

export type CertInput = Omit<Certification, "id" | "recordType"> & { recordType: Certification["recordType"] };

/** Backend: routes/profile.js "Certifications" and "Roadmap progress" sections */
export const certificationsApi = {
  certifications: () => get<{ certifications: Certification[] }>("/api/certifications"),
  addCertification: (c: Partial<CertInput>) => post<{ certification: Certification }>("/api/certifications", c),
  updateCertification: (id: string, c: Partial<CertInput>) => put<{ certification: Certification }>(`/api/certifications/${id}`, c),
  deleteCertification: (id: string) => del<{ success: true }>(`/api/certifications/${id}`),
  roadmapProgress: () => get<RoadmapProgress>("/api/roadmaps/progress"),
  setRoadmapSkill: (fieldId: string, skillId: string, done: boolean) => put<{ success: true }>(`/api/roadmaps/${fieldId}/skills/${skillId}`, { done }),
  /** Backend: routes/roadmap-quiz.js. The correct answer is never sent to the app; the server grades it. */
  roadmapQuestion: (fieldId: string, skillId: string) => get<QuizQuestion>(`/api/roadmaps/${fieldId}/skills/${skillId}/question`),
  answerRoadmapQuestion: (fieldId: string, skillId: string, choice: number) => post<QuizAnswerResult>(`/api/roadmaps/${fieldId}/skills/${skillId}/answer`, { choice }),
  /** Backend: routes/study.js. The player counts played seconds; the server caps them by the real clock. */
  studyInfo: (fieldId: string, skillId: string) => get<StudyInfo>(`/api/roadmaps/${fieldId}/skills/${skillId}/study`),
  reportWatch: (fieldId: string, skillId: string, body: { videoId: string; deltaSeconds: number; position: number; duration: number }) =>
    post<WatchResult>(`/api/roadmaps/${fieldId}/skills/${skillId}/watch`, body),
  roadmapCertificates: () => get<{ certificates: RoadmapCertificate[] }>("/api/certificates"),
  roadmapCertificate: (code: string) => get<{ certificate: RoadmapCertificate }>(`/api/certificates/${code}`),
  followRoadmap: (fieldId: string, followed: boolean) => put<{ success: true }>(`/api/roadmaps/${fieldId}/follow`, { followed }),
};
