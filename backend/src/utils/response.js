import crypto from "node:crypto";

// boc ham async de khoi phai try catch o tung controller/route
export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ep kieu id duong, sai thi tra null de chan som
export function parsePositiveId(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function sendOk(res, data, status = 200, meta = undefined) {
  const payload = { ok: true, data };
  if (meta !== undefined) payload.meta = meta;
  return res.status(status).json(payload);
}

export function sendError(res, status, code, message, details = undefined) {
  const error = { code, message };
  if (details !== undefined) error.details = details;
  return res.status(status).json({ ok: false, error });
}

// lay iso utc gon bo mili giay cho khop format sqlite
export function nowIso(offsetMs = 0) {
  return new Date(Date.now() + offsetMs).toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function sha256Hex(value) {
  return crypto.createHash("sha256").update(String(value), "utf8").digest("hex");
}

// che bot email truoc khi tra ve frontend/pdf cho do lo pii sv
export function maskEmail(email) {
  const [name, domain] = String(email || "").split("@");
  if (!domain) return "***";
  return `${name.slice(0, Math.min(3, name.length))}***@${domain}`;
}

// tao slug ko dau tu tieu de tieng viet
export function slugify(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 60);
}
