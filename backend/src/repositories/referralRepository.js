// kho sql cho luong viral loop moi ban & chong cay nick ao trung ip
export function findByReferredUserId(db, userId) {
  return db.prepare("SELECT * FROM referrals WHERE referred_user_id = ? ORDER BY id DESC LIMIT 1").get(userId);
}

export function findPendingByReferredUser(db, userId) {
  return db.prepare("SELECT * FROM referrals WHERE referred_user_id = ? AND status = 'REGISTERED' ORDER BY id DESC LIMIT 1").get(userId);
}

// check xem ip nay da tung dc cong thuong cho nguoi moi nay chua
export function hasVerifiedSameIp(db, referrerId, ipAddress) {
  return Boolean(db.prepare("SELECT id FROM referrals WHERE referrer_id = ? AND ip_address = ? AND status = 'EDU_VERIFIED'").get(referrerId, ipAddress));
}

// dem so ca verify hop le de khoa tran toi da 10 nguoi/sv
export function countVerifiedByReferrer(db, referrerId) {
  return db.prepare("SELECT COUNT(*) AS c FROM referrals WHERE referrer_id = ? AND status = 'EDU_VERIFIED'").get(referrerId).c;
}

// neu sv chua verify ma dk lai bang ma khac thi update dong cu, ko thi insert moi
export function upsertForRegistration(db, { referrerId, referredUserId, referralCode, ip, status, createdAt }) {
  const existing = findByReferredUserId(db, referredUserId);
  if (existing) {
    db.prepare("UPDATE referrals SET referrer_id = ?, referral_code = ?, ip_address = ?, status = ? WHERE id = ?")
      .run(referrerId, referralCode, ip, status, existing.id);
    return;
  }
  db.prepare("INSERT INTO referrals (referrer_id, referred_user_id, referral_code, ip_address, status, created_at) VALUES (?, ?, ?, ?, ?, ?)")
    .run(referrerId, referredUserId, referralCode, ip, status, createdAt);
}

export function updateStatus(db, id, { status, verifiedAt = null, ipAddress = null }) {
  if (ipAddress) {
    db.prepare("UPDATE referrals SET status = ?, ip_address = ?, verified_at = ? WHERE id = ?").run(status, ipAddress, verifiedAt, id);
  } else {
    db.prepare("UPDATE referrals SET status = ?, verified_at = ? WHERE id = ?").run(status, verifiedAt, id);
  }
}

// luu luot bam link ?ref= truoc khi dk de tinh k-factor cho dashboard bi
export function insertClick(db, { referrerId, referralCode, ip, createdAt }) {
  db.prepare("INSERT INTO referrals (referrer_id, referred_user_id, referral_code, ip_address, status, created_at) VALUES (?, NULL, ?, ?, 'CLICKED', ?)")
    .run(referrerId, referralCode, ip, createdAt);
}

export function getStatsByReferrer(db, referrerId) {
  return db.prepare(`
    SELECT COUNT(CASE WHEN status='EDU_VERIFIED' THEN 1 END) AS verified_count,
           COUNT(CASE WHEN status='REJECTED_FRAUD' THEN 1 END) AS rejected_fraud
    FROM referrals WHERE referrer_id = ?
  `).get(referrerId);
}
