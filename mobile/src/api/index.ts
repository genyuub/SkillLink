// Single entry point: `import { api } from "@/api"`. The calls live in services/*, one file per backend area.
// There is intentionally no notificationsApi: the backend has no notifications routes yet (see docs/API_INTEGRATION.md).
import { applicationsApi } from "./services/applicationsApi";
import { authApi } from "./services/authApi";
import { certificationsApi } from "./services/certificationsApi";
import { documentsApi } from "./services/documentsApi";
import { jobsApi } from "./services/jobsApi";
import { messagesApi } from "./services/messagesApi";
import { paymentsApi } from "./services/paymentsApi";
import { recruitmentApi } from "./services/recruitmentApi";
import { usersApi } from "./services/usersApi";

export type { JobFilters, JobInput } from "./services/jobsApi";
export type { RecruitmentInput } from "./services/recruitmentApi";
export type { CertInput } from "./services/certificationsApi";

export const api = {
  ...authApi, ...usersApi, ...documentsApi, ...certificationsApi, ...jobsApi,
  ...applicationsApi, ...messagesApi, ...recruitmentApi, ...paymentsApi,
};
