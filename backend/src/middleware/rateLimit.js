import rateLimit from "express-rate-limit";
import { sendError } from "../utils/response.js";

// gioi han request cho auth/otp/ref de chong do pass voi spam click
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Math.max(1, Number(process.env.AUTH_RATE_LIMIT_MAX) || 10),
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => sendError(res, 429, "RATE_LIMITED", "Quá nhiều yêu cầu xác thực, vui lòng thử lại sau 15 phút."),
});

// rate limit chung cho toan bo /api
export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => sendError(res, 429, "RATE_LIMITED", "Tốc độ truy cập vượt giới hạn cho phép."),
});
