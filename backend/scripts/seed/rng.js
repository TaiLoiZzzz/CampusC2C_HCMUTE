// ham random co dinh seed=2026 + may helper tinh thoi gian, mua vu, utm cho seed data
import crypto from "node:crypto";

export const DAY_MS = 24 * 3600 * 1000;
export const NOW_MS = Date.now();
export const START_MS = NOW_MS - 140 * DAY_MS; // lui dung 20 tuan (140 ngay) tu hom nay

// prng mulberry32 de moi lan reset db deu ra so lieu giong nhau, khop bang 3.3
function createRng(seed = 2026) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const rand = createRng(2026);
export const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
export const pick = (arr) => arr[Math.floor(rand() * arr.length)];

export function isoAtMs(ms) {
  return new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
}

export function isoAtWeek(week1to20, offsetHours = 0) {
  // w1 bat dau tu sau ngay 1 (offset 1.2 ngay) de signup/referral/boost o ngay 0 luon dung truoc don hang
  const minOffsetDays = week1to20 === 1 ? 1.2 : 0;
  const dayOffset = (week1to20 - 1) * 7 + minOffsetDays + rand() * (6.5 - minOffsetDays);
  const maxAllowed = NOW_MS - 48 * 3600 * 1000; // chua lai 48h cuoi de don hoan tat ko bi don cung moc now
  const ms = Math.min(maxAllowed, START_MS + dayOffset * DAY_MS + offsetHours * 3600 * 1000);
  return isoAtMs(Math.max(START_MS + DAY_MS, ms));
}

export function addHoursIso(baseIso, hours, allowFuture = false) {
  const raw = new Date(baseIso).getTime() + hours * 3600 * 1000;
  return isoAtMs(allowFuture ? raw : Math.min(NOW_MS - 60_000, raw));
}

// tao qr token gia lap co chu ky hmac de seed don cu ko bi rong
export function fakeHmacToken(orderCode, buyerId, sellerId, spotId) {
  const raw = `${orderCode}|${buyerId}|${sellerId}|${spotId}`;
  const sig = crypto.createHmac("sha256", process.env.QR_HMAC_SECRET || "seed_demo_secret").update(raw).digest("hex");
  return `${Buffer.from(raw).toString("base64url")}.${sig}`;
}

const UTM_MATRIX = [
  { source: "organic_seo", medium: "organic", campaign: null, w: 34 },
  { source: "fb_khoa", medium: "social", campaign: "khai_giang_hk1", w: 30 },
  { source: "viral_loop", medium: "referral", campaign: "moi_ban_credit", w: 20 },
  { source: "direct", medium: null, campaign: null, w: 16 },
];

export function pickUtm() {
  let r = rand() * 100;
  for (const u of UTM_MATRIX) {
    r -= u.w;
    if (r <= 0) return u;
  }
  return UTM_MATRIX[0];
}

export function pickDevice() {
  const r = rand();
  return r < 0.65 ? "mobile" : r < 0.97 ? "desktop" : "tablet"; // sv hay xai dt luot san nhieu hon (~65%)
}

export function pickSpotIdForOrder() {
  const r = rand();
  // ~52% giao trong khu an toan (2,3,4), 18% ktx (5), 30% cong ngoai (1,6,7)
  return r < 0.52 ? pick([2, 3, 4]) : r < 0.70 ? 5 : pick([1, 6, 7]);
}

// trong so 4 song mua vu trong 1 hoc ky (khai giang - giua ky - do an/on thi - thanh ly)
export function weekWeightForListing(week, listing) {
  if (listing.course.scope_type === "GENERAL" && week <= 3) return 4.0;
  if (week >= 7 && week <= 9) return listing.category !== "TEXTBOOK" ? 3.2 : 2.0;
  if (listing.course.scope_type === "MAJOR" && week >= 14 && week <= 16) return 3.6;
  if (week >= 17) return 2.8;
  return 1.0;
}

export function pickSeasonalWeek(listing) {
  const weights = Array.from({ length: 20 }, (_, i) => weekWeightForListing(i + 1, listing));
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < 20; i++) {
    r -= weights[i];
    if (r <= 0) return i + 1;
  }
  return 1;
}
