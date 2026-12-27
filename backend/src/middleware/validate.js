import { AppError } from "../utils/AppError.js";
import { parsePositiveId } from "../utils/response.js";

// kiem tra req.body theo zod schema roi gan qua req.validated cho controller xai
export const validateBody = (schema) => (req, _res, next) => {
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) {
    return next(new AppError(400, "VALIDATION_ERROR", "Dữ liệu gửi lên không hợp lệ.", parsed.error.flatten()));
  }
  req.validated = parsed.data;
  next();
};

// check :id tren url phai la so nguyen duong, tranh nan lọt xuong sql
export const validateIdParam = (param = "id") => (req, _res, next) => {
  const id = parsePositiveId(req.params[param]);
  if (!id) return next(new AppError(400, "VALIDATION_ERROR", "Mã định danh (:id) không hợp lệ."));
  req.paramId = id;
  next();
};
