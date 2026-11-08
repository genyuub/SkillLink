import { post, put, upload } from "../client";
import type { User } from "../types";

/** Backend: routes/profile.js (profile, skills, photo, employer verification) and POST /api/feedback in app.js */
export const usersApi = {
  updateProfile: (data: Partial<User>) => put<{ user: User }>("/api/profile", data),
  setSkills: (skills: string[]) => put<{ user: User }>("/api/profile/skills", { skills }),
  uploadPhoto: (uri: string, mimeType: string) => {
    const form = new FormData();
    form.append("photo", { uri, name: "photo", type: mimeType } as unknown as Blob);
    return upload<{ user: User }>("/api/profile/photo", form);
  },
  submitVerification: () => post<{ user: User }>("/api/employer/verification/submit"),
  feedback: (data: { category: string; rating?: number; message: string }) => post<{ success: true }>("/api/feedback", data),
};
