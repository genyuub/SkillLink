import rateLimit from "express-rate-limit";
import { str } from "./validation.js";

const base = { standardHeaders: true, legacyHeaders: false };
const tooMany = (message) => ({ message });

/** Generous global limiter: a whole class behind one campus Wi-Fi NAT shares one IP. Tune with API_RATE_LIMIT_PER_MIN. */
export const apiLimiter = rateLimit({ ...base, windowMs: 60 * 1000, limit: Number(process.env.API_RATE_LIMIT_PER_MIN) || 1200, message: tooMany("Too many requests. Please slow down and try again.") });

/** Register / login attempts per IP. */
export const authIpLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: Number(process.env.AUTH_RATE_LIMIT_PER_IP) || 100, message: tooMany("Too many attempts from this network. Try again in a few minutes.") });

/** Failed sign-ins per account, so one account cannot be brute-forced from many IPs. Successful logins are not counted. */
export const loginEmailLimiter = rateLimit({
  ...base, windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true,
  keyGenerator: (req) => `login:${str(req.body?.email, 254).toLowerCase() || "anonymous"}`,
  message: tooMany("Too many failed sign-in attempts for this account. Try again in 15 minutes or reset your password."),
});

export const resetLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 8, message: tooMany("Too many password reset attempts. Try again later.") });
export const adminLimiter = rateLimit({ ...base, windowMs: 15 * 60 * 1000, limit: 60, message: tooMany("Too many admin requests.") });
