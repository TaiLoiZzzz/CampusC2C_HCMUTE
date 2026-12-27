import { nowIso } from "../utils/response.js";

// lay ip that cua client ke ca khi chay qua proxy / test gia lap ip ref
export function getClientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || "127.0.0.1";
}

// ghi nhat ky bao mat vs vi pham xuong bang audit_logs cho dashboard bi soi
export function logAudit(db, { actorId = null, action, severity = "MEDIUM", targetType = null, targetId = null, ipAddress = null, details = null }) {
  db.prepare(`
    INSERT INTO audit_logs (actor_id, action, severity, target_type, target_id, ip_address, details_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(actorId, action, severity, targetType, targetId, ipAddress, details ? JSON.stringify(details) : null, nowIso());
}
