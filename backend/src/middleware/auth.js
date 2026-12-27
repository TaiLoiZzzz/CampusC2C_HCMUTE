import jwt from "jsonwebtoken";
import { COOKIE_NAME, TTL_RULES } from "../config/constants.js";
import { getDb } from "../db/connection.js";
import { findPublicById } from "../repositories/userRepository.js";
import { AppError } from "../utils/AppError.js";

// gan jwt vao cookie httpOnly cho an toan khoi js doc trom token
export function setAuthCookie(res, user) {
  const token = jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: `${TTL_RULES.JWT_DAYS}d`,
  });
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
    maxAge: TTL_RULES.JWT_DAYS * 24 * 3600 * 1000,
  });
}

// xoa cookie khi logout (giu dung option giong luc set cho trinh duyet xoa chuan)
export function clearAuthCookie(res) {
  res.clearCookie(COOKIE_NAME, { path: "/", sameSite: "lax", httpOnly: true, secure: process.env.NODE_ENV === "production" });
}

function readUserFromToken(req) {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) return null;
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    return findPublicById(getDb(), payload.sub);
  } catch {
    return null;
  }
}

// gan user neu da login, con guest van cho qua (vd tracker events / xem catalog)
export function optionalAuth(req, _res, next) {
  req.user = readUserFromToken(req);
  next();
}

export function requireAuth(req, _res, next) {
  const user = readUserFromToken(req);
  if (!user) return next(new AppError(401, "UNAUTHORIZED", "Vui lòng đăng nhập tài khoản .edu.vn."));
  req.user = user;
  next();
}

// bat buoc sv da verify otp mail .edu.vn moi dc mua ban / dang bai
export function requireVerifiedStudent(req, res, next) {
  return requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (req.user.is_verified !== 1 || !req.user.email.toLowerCase().endsWith(".edu.vn")) {
      return next(new AppError(403, "EDU_NOT_VERIFIED", "Tài khoản chưa xác thực OTP email .edu.vn."));
    }
    next();
  });
}

// chan sv thuong goi vao may route admin / analytics bi
export function requireAdmin(req, res, next) {
  return requireAuth(req, res, (err) => {
    if (err) return next(err);
    if (req.user.role !== "ADMIN") {
      return next(new AppError(403, "ADMIN_ONLY", "Chức năng chỉ dành cho Quản trị viên."));
    }
    next();
  });
}
