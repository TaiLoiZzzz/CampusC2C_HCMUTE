import { getDb } from "../db/connection.js";
import { clearAuthCookie, setAuthCookie } from "../middleware/auth.js";
import { getClientIp } from "../middleware/auditLogger.js";
import * as authService from "../services/authService.js";
import { sendOk } from "../utils/response.js";

// adapter http cho xac thuc .edu.vn, otp, phien jwt cookie va moi ban
export async function register(req, res) {
  const data = await authService.registerStudent(getDb(), req.validated, getClientIp(req));
  return sendOk(res, data, 201);
}

export function verifyOtp(req, res) {
  const user = authService.verifyOtpAndGrantBonus(getDb(), req.validated, getClientIp(req));
  setAuthCookie(res, user);
  return sendOk(res, { user });
}

export async function login(req, res) {
  const user = await authService.loginStudent(getDb(), req.validated, getClientIp(req));
  setAuthCookie(res, user);
  return sendOk(res, { user });
}

export function logout(_req, res) {
  clearAuthCookie(res);
  return sendOk(res, { logged_out: true });
}

export function me(req, res) {
  return sendOk(res, authService.getProfileDashboard(getDb(), req.user));
}

export function trackReferral(req, res) {
  authService.trackReferralClick(getDb(), req.validated.referral_code, getClientIp(req));
  return sendOk(res, { tracked: true }, 201);
}
