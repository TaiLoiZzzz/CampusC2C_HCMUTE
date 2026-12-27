import { z } from "zod";
import { cleanText } from "../middleware/sanitize.js";

// schema dang ky sv, loc xss full_name truoc roi moi check min len
export const registerSchema = z.object({
  email: z.string().trim().min(5).max(120),
  password: z.string().min(6).max(72).refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Mật khẩu tối đa 72 bytes."),
  full_name: z.string().transform(cleanText).pipe(z.string().min(2).max(80)),
  faculty_id: z.coerce.number().int().min(1).max(5),
  ref_code: z.string().trim().max(24).optional().nullable(),
});

// otp dung 6 chu so
export const verifyOtpSchema = z.object({
  email: z.string().trim().email(),
  otp_code: z.string().trim().regex(/^\d{6}$/, "Mã OTP gồm đúng 6 chữ số."),
});

export const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

export const trackReferralSchema = z.object({
  referral_code: z.string().trim().min(3).max(24),
});
