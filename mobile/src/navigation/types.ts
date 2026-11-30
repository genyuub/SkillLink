import type { NavigatorScreenParams } from "@react-navigation/native";
import type { NativeStackNavigationProp, NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Certification } from "@/api/types";

export type StudentTabParams = { Home: undefined; Jobs: { category?: string; search?: string } | undefined; Roadmap: undefined; Messages: undefined; Profile: undefined };
export type EmployerTabParams = { Dashboard: undefined; JobPosts: undefined; PostJob: undefined; Messages: undefined; Profile: undefined };

export type AppParams = {
  // auth
  Welcome: undefined; Login: { role?: "student" | "employer" } | undefined; ChooseAccountType: undefined; StudentSignUp: undefined; EmployerSignUp: undefined;
  ForgotPassword: undefined; ResetPassword: { token?: string } | undefined;
  // student
  StudentTabs: NavigatorScreenParams<StudentTabParams> | undefined;
  JobDetail: { jobId: string }; NearbyJobs: undefined; SavedJobs: undefined; MyApplications: undefined;
  RoadmapDetail: { fieldId: string }; Certificates: { category?: string } | undefined; CertDetail: { catalogId: string };
  Study: { fieldId: string; skillId: string; skillName: string };
  RoadmapCertificate: { code: string }; RoadmapCertificates: undefined;
  MyCertifications: undefined; AddCertification: { certification?: Certification; catalogId?: string } | undefined;
  MySkills: undefined; MyDocuments: undefined; EditProfile: undefined; ProfileVisibility: undefined;
  Opportunities: undefined; OpportunityDetail: { id: string };
  // employer
  EmployerTabs: NavigatorScreenParams<EmployerTabParams> | undefined;
  JobForm: { jobId?: string } | undefined; JobManagement: { jobId: string }; Applicants: { jobId: string; title: string }; ApplicationDetail: { applicationId: string };
  EditCompanyProfile: undefined; Verification: undefined;
  RecruitmentHub: undefined; RecruitmentForm: undefined; RecruitmentDetail: { id: string };
  Checkout: { purpose: "recruitment"; recruitmentRequestId: string; label: string; amount: number } | { purpose: "featured"; jobId: string; days: number; label: string; amount: number };
  PaymentHistory: undefined; PaymentReceipt: { id: string }; FeaturedUpgrade: { jobId: string };
  // shared
  Chat: { conversationId: string; title: string }; Settings: undefined; GiveFeedback: undefined; Notifications: undefined;
};

export type Nav = NativeStackNavigationProp<AppParams>;
export type Props<K extends keyof AppParams> = NativeStackScreenProps<AppParams, K>;
