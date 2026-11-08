import { del, get, patch, upload } from "../client";
import type { DocumentRecord } from "../types";

/** Backend: routes/profile.js "Documents" section */
export const documentsApi = {
  documents: () => get<{ documents: DocumentRecord[] }>("/api/documents"),
  uploadDocument: (file: { uri: string; name: string; mimeType: string }, meta: { name: string; type: string; visibleToEmployers: boolean }) => {
    const form = new FormData();
    form.append("name", meta.name);
    form.append("type", meta.type);
    form.append("visibleToEmployers", String(meta.visibleToEmployers));
    form.append("file", { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    return upload<{ document: DocumentRecord }>("/api/documents", form);
  },
  updateDocument: (id: string, data: { name?: string; visibleToEmployers?: boolean }) => patch<{ document: DocumentRecord }>(`/api/documents/${id}`, data),
  deleteDocument: (id: string) => del<{ success: true }>(`/api/documents/${id}`),
  documentLink: (id: string) => get<{ url: string }>(`/api/documents/${id}/link`),
};
