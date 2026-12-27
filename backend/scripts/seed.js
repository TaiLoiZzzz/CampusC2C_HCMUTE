// file chinh dieu phoi qua trinh seed du lieu 20 tuan, boc trong 1 tx de tranh chay nua chung bi loi
import { closeDb, getDb } from "../src/db/connection.js";
import { runImmediateTx } from "../src/db/transaction.js";
import { COURSES, FACULTIES, MEETUP_SPOTS } from "./masterData.js";
import { seedUsersAndReferrals } from "./seed/seedUsersReferrals.js";
import { seedListings } from "./seed/seedListings.js";
import { seedOrdersAndEvents } from "./seed/seedOrdersEvents.js";
import { seedSecurityAuditSamples } from "./seed/seedAuditSamples.js";

const db = getDb();

runImmediateTx(db, () => {
  // xoa theo thu tu tu bang con len bang cha de ko dinh loi fk
  const clearOrder = ["audit_logs", "reviews", "referrals", "events", "credit_ledger", "payment_transactions", "orders", "listings", "users", "meetup_spots", "courses", "faculties"];
  for (const t of clearOrder) db.prepare(`DELETE FROM ${t}`).run();
  db.prepare("DELETE FROM sqlite_sequence").run(); // reset autoincrement ve 1

  const insFaculty = db.prepare("INSERT INTO faculties (id, code, name, slug) VALUES (?, ?, ?, ?)");
  for (const f of FACULTIES) insFaculty.run(f.id, f.code, f.name, f.slug);

  const insCourse = db.prepare("INSERT INTO courses (id, course_code, course_name, credits, slug, scope_type, faculty_id) VALUES (?, ?, ?, ?, ?, ?, ?)");
  for (const c of COURSES) insCourse.run(c.id, c.course_code, c.course_name, c.credits, c.slug, c.scope_type, c.faculty_id);

  const insSpot = db.prepare("INSERT INTO meetup_spots (id, code, name, lat, lng, zone_type, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)");
  for (const m of MEETUP_SPOTS) insSpot.run(m.id, m.code, m.name, m.lat, m.lng, m.zone_type, m.is_active);

  const ctx = seedUsersAndReferrals(db);
  const listings = seedListings(db, ctx);
  const { vndQrOrderIds } = seedOrdersAndEvents(db, { ...ctx, listings });

  // dong bo lai so du credit vs trust score cuoi cung vao bang users
  const updUser = db.prepare("UPDATE users SET credit_balance = ?, trust_score = ? WHERE id = ?");
  for (const u of ctx.users) updUser.run(ctx.balances.get(u.id), ctx.trustScores.get(u.id), u.id);

  seedSecurityAuditSamples(db, { students: ctx.students, vndQrOrderIds });
});

console.log("Seeded 20-week Campus C2C dataset successfully!");
closeDb();
