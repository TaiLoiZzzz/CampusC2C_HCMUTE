// kho sql quan ly tai khoan sv, quota dang tin vs diem uy tin
export function findById(db, id) {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id);
}

// tra info cong khai cho req.user/auth, tuyet doi ko select pass hash voi otp
export function findPublicById(db, id) {
  return db.prepare(`
    SELECT id, email, full_name, faculty_id, role, is_verified, free_post_quota, credit_balance, trust_score, referral_code
    FROM users WHERE id = ?
  `).get(id) || null;
}

export function findByEmail(db, email) {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(email);
}

export function findByReferralCode(db, code) {
  return db.prepare("SELECT id FROM users WHERE referral_code = ?").get(code);
}

export function findFacultyById(db, id) {
  return db.prepare("SELECT code, name FROM faculties WHERE id = ?").get(id);
}

// tao sv moi de credit_balance = 0 truoc, verify otp xong moi cong 5 credit vao ledger cho chuan so cai
export function createUnverified(db, { email, passwordHash, fullName, facultyId, otpHash, otpExp, referralCode, freePostQuota, trustScore, createdAt }) {
  const info = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, faculty_id, role, is_verified, otp_code_hash, otp_expires_at, free_post_quota, credit_balance, trust_score, referral_code, created_at)
    VALUES (?, ?, ?, ?, 'STUDENT', 0, ?, ?, ?, 0, ?, ?, ?)
  `).run(email, passwordHash, fullName, facultyId, otpHash, otpExp, freePostQuota, trustScore, referralCode, createdAt);
  return Number(info.lastInsertRowid);
}

// cho sv dang ky lai neu truoc do chua verify otp xong (chi update khi is_verified = 0)
export function updatePendingRegistration(db, id, { passwordHash, fullName, facultyId, otpHash, otpExp }) {
  return db.prepare("UPDATE users SET password_hash = ?, full_name = ?, faculty_id = ?, otp_code_hash = ?, otp_expires_at = ? WHERE id = ? AND is_verified = 0")
    .run(passwordHash, fullName, facultyId, otpHash, otpExp, id).changes > 0;
}

// verify xong xoa luon otp hash cho khoi bi dung lai
export function markVerified(db, id) {
  db.prepare("UPDATE users SET is_verified = 1, otp_code_hash = NULL, otp_expires_at = NULL WHERE id = ?").run(id);
}

// huy otp khi nhap sai qua so lan cho phep hoac het han
export function clearOtp(db, id) {
  db.prepare("UPDATE users SET otp_code_hash = NULL, otp_expires_at = NULL WHERE id = ?").run(id);
}

// tru 1 luot dang free ngay trong sql, het luot thi changes = 0
export function decrementFreeQuota(db, id) {
  return db.prepare("UPDATE users SET free_post_quota = free_post_quota - 1 WHERE id = ? AND free_post_quota >= 1").run(id).changes > 0;
}

// bom keo thi tru diem uy tin nhung giu san >= 0 theo check db
export function penalizeTrustScore(db, userId, points) {
  db.prepare("UPDATE users SET trust_score = MAX(0, trust_score - ?) WHERE id = ?").run(points, userId);
}
