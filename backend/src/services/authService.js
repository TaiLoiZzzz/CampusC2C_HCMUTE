import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { CREDIT_RULES, TRUST_RULES, TTL_RULES } from "../config/constants.js";
import { runImmediateTx } from "../db/transaction.js";
import { logAudit } from "../middleware/auditLogger.js";
import { cleanText } from "../middleware/sanitize.js";
import * as ledgerRepo from "../repositories/ledgerRepository.js";
import * as referralRepo from "../repositories/referralRepository.js";
import * as userRepo from "../repositories/userRepository.js";
import { sendOtpEmail } from "./mailService.js";
import { AppError } from "../utils/AppError.js";
import { nowIso, sha256Hex } from "../utils/response.js";

// bat buoc duoi .edu.vn de giu san khep kin cho sv/giang vien
const EDU_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.edu\.vn$/i;

// a1: dang ky tk sv, chan mail ngoai .edu.vn, tao otp + check ref trung ip
export async function registerStudent(db, payload, ip) {
  const email = String(payload.email || "").trim().toLowerCase();
  const fullName = cleanText(payload.full_name);

  if (!EDU_REGEX.test(email)) {
    logAudit(db, { action: "INVALID_EDU_DOMAIN", severity: "MEDIUM", targetType: "user", ipAddress: ip, details: { rejected_email: email } });
    throw new AppError(400, "INVALID_EDU_DOMAIN", "Chỉ chấp nhận email sinh viên/giảng viên có đuôi .edu.vn.");
  }
  if (fullName.length < 2) {
    throw new AppError(400, "VALIDATION_ERROR", "Họ tên không hợp lệ.");
  }

  const existing = userRepo.findByEmail(db, email);
  if (existing?.is_verified === 1) {
    throw new AppError(409, "EMAIL_EXISTS", "Email .edu.vn này đã được đăng ký và xác thực.");
  }

  const otpCode = String(crypto.randomInt(100000, 1000000));
  const otpHash = sha256Hex(otpCode);
  const otpExp = nowIso(TTL_RULES.OTP_MINUTES * 60 * 1000);
  const passwordHash = await bcrypt.hash(payload.password, 10);

  let userId;
  if (existing) {
    // cho sv dk lai neu lan truoc quen nhap otp chua verify xong
    userId = existing.id;
    userRepo.updatePendingRegistration(db, userId, { passwordHash, fullName, facultyId: payload.faculty_id, otpHash, otpExp });
  } else {
    const referralCode = `UTE${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    userId = userRepo.createUnverified(db, {
      email, passwordHash, fullName, facultyId: payload.faculty_id, otpHash, otpExp, referralCode,
      freePostQuota: CREDIT_RULES.DEFAULT_FREE_QUOTA, trustScore: TRUST_RULES.INITIAL_SCORE, createdAt: nowIso(),
    });
  }

  // xu ly ma gioi thieu ?ref=, trung ip la danh dau REJECTED_FRAUD + log audit
  const refCode = payload.ref_code ? String(payload.ref_code).trim().toUpperCase() : "";
  if (refCode) {
    const referrer = userRepo.findByReferralCode(db, refCode);
    if (referrer && referrer.id !== userId) {
      const isDup = referralRepo.hasVerifiedSameIp(db, referrer.id, ip);
      referralRepo.upsertForRegistration(db, {
        referrerId: referrer.id, referredUserId: userId, referralCode: refCode,
        ip, status: isDup ? "REJECTED_FRAUD" : "REGISTERED", createdAt: nowIso(),
      });
      if (isDup) logAudit(db, { actorId: userId, action: "REFERRAL_FRAUD", severity: "MEDIUM", targetType: "user", targetId: referrer.id, ipAddress: ip, details: { reason: "DUPLICATE_IP" } });
    }
  }

  const mailRes = await sendOtpEmail(email, otpCode);
  return {
    user_id: userId, email, is_verified: 0,
    message: "Đã gửi mã OTP 6 số về email .edu.vn (hiệu lực 10 phút).",
    ...(mailRes.dev_otp_preview ? { dev_otp_preview: mailRes.dev_otp_preview } : {}),
  };
}

// a2: verify otp xong moi mo tk, cong 5 credit tan thu + thuong 1 credit cho nguoi moi (toi da 10 ca)
export function verifyOtpAndGrantBonus(db, { email, otp_code }, ip) {
  const normalized = String(email || "").trim().toLowerCase();
  const cleanOtp = String(otp_code || "").trim();
  return runImmediateTx(db, () => {
    const user = userRepo.findByEmail(db, normalized);
    if (!user?.otp_code_hash || !user?.otp_expires_at) {
      throw new AppError(400, "OTP_NOT_FOUND", "Không tìm thấy yêu cầu xác thực OTP.");
    }
    if (user.otp_expires_at <= nowIso() || sha256Hex(cleanOtp) !== user.otp_code_hash) {
      throw new AppError(400, "INVALID_OR_EXPIRED_OTP", "Mã OTP không đúng hoặc đã hết hạn.");
    }

    const now = nowIso();
    if (user.is_verified === 0) {
      userRepo.markVerified(db, user.id);
      ledgerRepo.applyCreditDelta(db, {
        userId: user.id, entryType: "SIGNUP_BONUS", delta: CREDIT_RULES.SIGNUP_BONUS,
        note: "Thưởng tân thủ xác thực .edu.vn", now,
      });

      // check lai ip ca luc reg lan luc verify xem co cay nick ao ko
      const pendingRef = referralRepo.findPendingByReferredUser(db, user.id);
      if (pendingRef) {
        const verifiedCount = referralRepo.countVerifiedByReferrer(db, pendingRef.referrer_id);
        const dupIp = referralRepo.hasVerifiedSameIp(db, pendingRef.referrer_id, ip) || referralRepo.hasVerifiedSameIp(db, pendingRef.referrer_id, pendingRef.ip_address);
        if (dupIp) {
          referralRepo.updateStatus(db, pendingRef.id, { status: "REJECTED_FRAUD" });
          logAudit(db, { actorId: user.id, action: "REFERRAL_FRAUD", severity: "MEDIUM", targetType: "user", targetId: pendingRef.referrer_id, ipAddress: ip, details: { reason: "DUPLICATE_IP_VERIFY" } });
        } else {
          referralRepo.updateStatus(db, pendingRef.id, { status: "EDU_VERIFIED", verifiedAt: now, ipAddress: ip });
          if (verifiedCount < CREDIT_RULES.REFERRAL_CAP) {
            ledgerRepo.applyCreditDelta(db, {
              userId: pendingRef.referrer_id, entryType: "REFERRAL_BONUS", delta: CREDIT_RULES.REFERRAL_BONUS,
              note: `Thưởng mời bạn #${user.id}`, now,
            });
          }
        }
      }
    }
    return userRepo.findPublicById(db, user.id);
  });
}

// a3: dang nhap bang mail .edu.vn, sai pass ghi log LOGIN_FAILED
export async function loginStudent(db, { email, password }, ip) {
  const normalized = String(email || "").trim().toLowerCase();
  const user = userRepo.findByEmail(db, normalized);
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    logAudit(db, { actorId: user?.id || null, action: "LOGIN_FAILED", severity: "LOW", targetType: "user", targetId: user?.id || null, ipAddress: ip, details: { email: normalized } });
    throw new AppError(401, "INVALID_CREDENTIALS", "Sai email hoặc mật khẩu.");
  }
  const { password_hash, otp_code_hash, otp_expires_at, ...safeUser } = user;
  return safeUser;
}

// a5: tra thong tin ca nhan + thong ke moi ban + 20 dong sao ke credit gan nhat
export function getProfileDashboard(db, user) {
  const faculty = userRepo.findFacultyById(db, user.faculty_id);
  const refStats = referralRepo.getStatsByReferrer(db, user.id);
  const recentLedger = ledgerRepo.listRecentByUser(db, user.id, 20);
  return {
    user: { ...user, faculty_code: faculty?.code, faculty_name: faculty?.name },
    referral_stats: { verified_count: refStats.verified_count, max_reward_cap: CREDIT_RULES.REFERRAL_CAP, rejected_fraud: refStats.rejected_fraud },
    recent_ledger: recentLedger,
  };
}

// a6: ghi nhan click vao link gioi thieu ?ref= truoc khi dang ky
export function trackReferralClick(db, referralCode, ip) {
  const code = String(referralCode || "").trim().toUpperCase();
  const referrer = userRepo.findByReferralCode(db, code);
  if (!referrer) throw new AppError(404, "REFERRAL_NOT_FOUND", "Không tìm thấy mã giới thiệu.");
  referralRepo.insertClick(db, { referrerId: referrer.id, referralCode: code, ip, createdAt: nowIso() });
}
