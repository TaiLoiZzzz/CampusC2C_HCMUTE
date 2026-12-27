import { AppError } from "../utils/AppError.js";

// single source of truth cho vi credit: sua so du + ghi dong moi vao credit_ledger trong cung 1 tx
export function applyCreditDelta(db, { userId, orderId = null, entryType, delta, note, now }) {
  const row = db.prepare("SELECT credit_balance FROM users WHERE id = ?").get(userId);
  if (!row) throw new AppError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản ví Credit.");

  // ko cho vi bi am duoi 0
  const nextBalance = row.credit_balance + delta;
  if (nextBalance < 0) {
    throw new AppError(400, "INSUFFICIENT_CREDIT", "Số dư Credit không đủ để thực hiện giao dịch này.");
  }

  db.prepare("UPDATE users SET credit_balance = ? WHERE id = ?").run(nextBalance, userId);
  // bang ledger chi insert them chu ko bao gio update/delete
  db.prepare(`
    INSERT INTO credit_ledger (user_id, order_id, entry_type, delta_credit, balance_after, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(userId, orderId, entryType, delta, nextBalance, note, now);

  return nextBalance;
}

export function listRecentByUser(db, userId, limit = 20) {
  return db.prepare(`
    SELECT id, order_id, entry_type, delta_credit, balance_after, note, created_at
    FROM credit_ledger WHERE user_id = ? ORDER BY id DESC LIMIT ?
  `).all(userId, limit);
}
