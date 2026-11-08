import "dotenv/config";

// SMTP is optional: without it the server still runs and "forgot password" answers 503 instead of crashing at boot.
const required = ["DATABASE_URL", "JWT_SECRET", "APP_BASE_URL"];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) throw new Error(`Missing required environment variables: ${missing.join(", ")} (see backend/.env.example)`);
if (process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET must contain at least 32 characters.");
new URL(process.env.APP_BASE_URL);

const production = process.env.NODE_ENV === "production";
if (production && !process.env.APP_BASE_URL.startsWith("https://")) {
  console.warn("[config] APP_BASE_URL is not https:// - password-reset and payment links will be insecure in production.");
}

export const config = {
  production,
  port: Number(process.env.PORT) || 4000,
  baseUrl: process.env.APP_BASE_URL.replace(/\/$/, ""),
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  uploadDir: process.env.UPLOAD_DIR || "./uploads",
  studentEmailDomain: (process.env.STUDENT_EMAIL_DOMAIN || "").trim().toLowerCase().replace(/^@/, ""),
  requireEmployerVerification: process.env.REQUIRE_EMPLOYER_VERIFICATION !== "false",
  adminKey: process.env.ADMIN_API_KEY || "",
  recruitmentFee: Number(process.env.RECRUITMENT_FEE_PER_CANDIDATE || 1500),
  allowExpoReturnUrls: !production, // exp:// links only make sense with Expo Go
  trustProxy: process.env.TRUST_PROXY === undefined ? 1 : Number(process.env.TRUST_PROXY),
};

export const FEATURED_TIERS = { 7: 199, 14: 349, 30: 599 };
