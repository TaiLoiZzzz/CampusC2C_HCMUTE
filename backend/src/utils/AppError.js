// class loi chuan cua app de middleware bat tap trung va tra json thong nhat
export class AppError extends Error {
  constructor(statusCode, code, message, details = undefined) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  // gan them callback de ghi audit log ke ca khi tx bi rollback
  static withRollbackAudit(err, onRollback) {
    err.onRollback = onRollback;
    return err;
  }
}
