import rateLimit from "express-rate-limit";
import { sendError } from "../utils/response.js";

const ONE_MINUTE = 60 * 1000;
const isReadRequest = (req) => req.method === "GET" || req.method === "HEAD";

function envLimit(name, fallback) {
  return Math.max(1, Number(process.env[name]) || fallback);
}

function createLimiter({ message, ...options }) {
  return rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => sendError(res, 429, "RATE_LIMITED", message),
    ...options,
  });
}

// gioi han request cho auth/otp/ref de chong do pass voi spam click
export const authLimiter = createLimiter({
  windowMs: 15 * ONE_MINUTE,
  max: envLimit("AUTH_RATE_LIMIT_MAX", 10),
  message: "Quá nhiều yêu cầu xác thực, vui lòng thử lại sau 15 phút.",
});

// luot doc duoc noi rong hon vi ca lop dung chung wifi truong se ra cung 1 ip
export const apiReadLimiter = createLimiter({
  windowMs: ONE_MINUTE,
  max: envLimit("API_READ_RATE_LIMIT_MAX", 600),
  skip: (req) => !isReadRequest(req),
  message: "Tốc độ truy cập vượt giới hạn cho phép.",
});

export const apiWriteLimiter = createLimiter({
  windowMs: ONE_MINUTE,
  max: envLimit("API_WRITE_RATE_LIMIT_MAX", 120),
  skip: isReadRequest,
  message: "Tốc độ truy cập vượt giới hạn cho phép.",
});

// dat sau requireVerifiedStudent: dem theo tai khoan de 1 nick ko do day o dia
export const uploadLimiter = createLimiter({
  windowMs: 15 * ONE_MINUTE,
  max: envLimit("UPLOAD_RATE_LIMIT_MAX", 20),
  keyGenerator: (req) => `user:${req.user.id}`,
  message: "Bạn đã tải quá nhiều ảnh, vui lòng thử lại sau 15 phút.",
});
