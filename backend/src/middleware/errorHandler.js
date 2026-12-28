import { AppError } from "../utils/AppError.js";
import { sendError } from "../utils/response.js";

export function notFoundHandler(_req, res) {
  return sendError(res, 404, "NOT_FOUND", "Endpoint không tồn tại.");
}

// gom het loi tu app/express ve 1 cho, ko de lo stack trace sqlite luc prod
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }
  if (err?.type === "entity.parse.failed") {
    return sendError(res, 400, "INVALID_JSON", "Dữ liệu JSON gửi lên sai định dạng.");
  }
  if (err?.type === "entity.too.large") {
    return sendError(res, 413, "PAYLOAD_TOO_LARGE", "Dữ liệu gửi lên vượt quá giới hạn 1MB.");
  }
  console.error("[Express Error]", err);
  return sendError(res, 500, "INTERNAL_ERROR", process.env.NODE_ENV === "development" ? err.message : "Lỗi hệ thống.");
}
