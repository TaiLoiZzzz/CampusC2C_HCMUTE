// tao 40 user (1 admin + 39 sv) + cong 5 credit tan thu + 50 luot gioi thieu (co ca ca gian lan ip)
import bcrypt from "bcryptjs";
import { CREDIT_RULES, TRUST_RULES } from "../../src/config/constants.js";
import { FACULTIES } from "../masterData.js";
import { START_MS, addHoursIso, isoAtMs, isoAtWeek, randInt } from "./rng.js";

// signup trong ngay dau w01, referral trong 12h dau w01 de moi don tu ngay 1 tro di ko bi nguoc thoi gian ledger
const signupAt = (idx) => isoAtMs(START_MS + idx * 60_000);
const firstDayRefAt = (k) => isoAtMs(START_MS + (1 + (k % 10)) * 3600_000);

const FIRST_NAMES = ["Nguyễn", "Trần", "Lê", "Phạm", "Huỳnh", "Hoàng", "Vũ", "Võ", "Đặng", "Bùi"];
const MID_NAMES = ["Văn", "Thị", "Minh", "Hoàng", "Gia", "Anh", "Ngọc", "Quốc", "Thanh", "Nhật"];
const LAST_NAMES = ["An", "Bình", "Châu", "Dũng", "Duy", "Hà", "Hải", "Huy", "Khoa", "Linh", "Long", "Nam", "Ngân", "Phúc", "Quân", "Thảo", "Trang", "Trí", "Tú", "Vy"];

export function seedUsersAndReferrals(db) {
  const adminHash = bcrypt.hashSync("Admin@2026", 10);
  const studentHash = bcrypt.hashSync("Student@2026", 10);

  // cho credit_balance=0 luc insert roi ghi ngay SIGNUP_BONUS vao ledger de khop 100% doi soat
  const insUser = db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, faculty_id, role, is_verified, free_post_quota, credit_balance, trust_score, referral_code, created_at)
    VALUES (?, ?, ?, ?, ?, ?, 1, ?, 0, ?, ?, ?)
  `);
  const insLedger = db.prepare(`
    INSERT INTO credit_ledger (user_id, order_id, entry_type, delta_credit, balance_after, note, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const users = [];
  const balances = new Map();
  const trustScores = new Map();

  const DEMO_EMAILS = {
    1: "quachtailoi999@gmail.com",
    2: "24110260@student.hcmute.edu.vn",
    3: "24110276@student.hcmute.edu.vn",
  };

  for (let i = 1; i <= 40; i++) {
    const isAdmin = i === 1;
    const isDemoTester = i >= 2 && i <= 4; // giu nguyen 3 luot dang tin cho may nick demo 24110260, 24110276, 23110004
    const facultyId = isAdmin ? 1 : ((i - 2) % 5) + 1;
    const facultyCode = FACULTIES.find((f) => f.id === facultyId).code;
    const email = DEMO_EMAILS[i] || `2311${String(i).padStart(4, "0")}@student.hcmute.edu.vn`;
    const fullName = isAdmin
      ? "Quách Tài Lợi (Admin)"
      : i === 2
        ? "Nguyễn Văn An (HS1 - 24110260)"
        : i === 3
          ? "Trần Minh Bình (HS2 - 24110276)"
          : `${FIRST_NAMES[i % FIRST_NAMES.length]} ${MID_NAMES[(i * 3) % MID_NAMES.length]} ${LAST_NAMES[(i * 7) % LAST_NAMES.length]}`;
    const refCode = isAdmin ? "UTEADM01" : `UTE${facultyCode}${String(i).padStart(2, "0")}`;
    const createdAt = signupAt(i);

    insUser.run(
      i, email, isAdmin ? adminHash : studentHash, fullName, facultyId,
      isAdmin ? "ADMIN" : "STUDENT", isAdmin || isDemoTester ? CREDIT_RULES.DEFAULT_FREE_QUOTA : randInt(2, 3),
      TRUST_RULES.INITIAL_SCORE, refCode, createdAt
    );
    users.push({ id: i, faculty_id: facultyId, role: isAdmin ? "ADMIN" : "STUDENT", referral_code: refCode });
    balances.set(i, CREDIT_RULES.SIGNUP_BONUS);
    trustScores.set(i, TRUST_RULES.INITIAL_SCORE);
    insLedger.run(i, null, "SIGNUP_BONUS", CREDIT_RULES.SIGNUP_BONUS, CREDIT_RULES.SIGNUP_BONUS, "Thưởng tân thủ xác thực .edu.vn", createdAt);
  }

  // ham helper ghi but toan so cai trong luc seed, chan tru am vi
  function recordLedger(userId, orderId, entryType, delta, note, createdAt) {
    const next = balances.get(userId) + delta;
    if (next < 0) return false;
    balances.set(userId, next);
    insLedger.run(userId, orderId, entryType, delta, next, note, createdAt);
    return true;
  }

  const students = users.filter((u) => u.role === "STUDENT");
  const insReferral = db.prepare(`
    INSERT INTO referrals (referrer_id, referred_user_id, referral_code, ip_address, status, created_at, verified_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const insAudit = db.prepare(`
    INSERT INTO audit_logs (actor_id, action, severity, target_type, target_id, ip_address, details_json, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // tao 50 luot ref: 35 ca verify thanh cong (+1 credit), 8 ca dang cho, 7 ca trung ip bi chan
  const verifiedCountByReferrer = new Map();
  for (let k = 0; k < 50; k++) {
    const referrer = students[k % students.length];
    const cAt = k < 35 ? firstDayRefAt(k) : isoAtWeek(randInt(1, 16));
    if (k < 35) {
      const target = students[(k + 7) % students.length];
      const used = verifiedCountByReferrer.get(referrer.id) || 0;
      if (used < CREDIT_RULES.REFERRAL_CAP && referrer.id !== target.id) {
        const ip = `113.161.${randInt(10, 200)}.${randInt(10, 240)}`;
        const vAt = addHoursIso(cAt, 1);
        insReferral.run(referrer.id, target.id, referrer.referral_code, ip, "EDU_VERIFIED", cAt, vAt);
        verifiedCountByReferrer.set(referrer.id, used + 1);
        recordLedger(referrer.id, null, "REFERRAL_BONUS", CREDIT_RULES.REFERRAL_BONUS, `Mời bạn #${target.id} xác thực .edu.vn`, vAt);
        continue;
      }
    }
    if (k >= 43) {
      const spamIp = k % 2 === 0 ? "14.161.22.88" : "171.244.19.45";
      insReferral.run(referrer.id, null, referrer.referral_code, spamIp, "REJECTED_FRAUD", cAt, null);
      insAudit.run(referrer.id, "REFERRAL_FRAUD", "MEDIUM", "user", referrer.id, spamIp, JSON.stringify({ reason: "DUPLICATE_IP_REFERRAL", code: referrer.referral_code }), cAt);
    } else {
      const ip = `171.252.${randInt(1, 200)}.${randInt(1, 240)}`;
      insReferral.run(referrer.id, null, referrer.referral_code, ip, k % 2 === 0 ? "CLICKED" : "REGISTERED", cAt, null);
    }
  }

  return { users, students, balances, trustScores, recordLedger };
}
