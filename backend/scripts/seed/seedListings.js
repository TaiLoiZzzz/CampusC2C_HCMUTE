// tao 100 tin rao vat du 3 loai (sach, dung cu, ghi chu) vs 4 che do gd + paid boost
import { CREDIT_RULES } from "../../src/config/constants.js";
import { COURSES } from "../masterData.js";
import { DAY_MS, START_MS, addHoursIso, isoAtMs, isoAtWeek, pick, rand, randInt } from "./rng.js";

const EQUIP_TITLES = [
  "Máy tính Casio fx-580VN X",
  "Bộ thước vẽ kỹ thuật WinQ",
  "Bo mạch test Breadboard + Dây cắm",
  "Kit thực hành Vi xử lý cơ bản",
];

function resolveRealisticSeedImage(category, course, title) {
  if (category === "NOTES") return "/images/products/notes-pack.webp";
  if (category === "EQUIPMENT") {
    if (title.includes("Casio")) return "/images/products/gear-calculator.webp";
    if (title.includes("thước vẽ")) return "/images/products/gear-drafting.webp";
    return "/images/products/gear-electronics.webp";
  }
  if (course.course_code.startsWith("MATH")) return "/images/products/book-math.webp";
  if (course.course_code === "ECOM430984" || course.faculty_id === 4) return "/images/products/book-econ.webp";
  if (course.faculty_id === 1) return "/images/products/book-it.webp";
  if (course.faculty_id === 3) return "/images/products/book-elec.webp";
  if (course.faculty_id === 2 || course.faculty_id === 5) return "/images/products/book-mech.webp";
  return "/images/products/book-general.webp";
}

export function seedListings(db, { students, balances, recordLedger }) {
  const insListing = db.prepare(`
    INSERT INTO listings (id, seller_id, course_id, preferred_spot_id, slug, title, description, category, condition_percent, trade_mode, price_vnd, price_credit, quantity, status, is_boosted, boost_expires_at, image_url, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'ACTIVE', ?, ?, ?, ?, ?)
  `);

  const listings = [];
  for (let i = 1; i <= 100; i++) {
    const course = COURSES[(i - 1) % COURSES.length];
    // ko lay 3 nick demo (id<=4) lam nguoi ban tin seed de may nick do con nguyen credit test
    const matching = course.faculty_id
      ? students.filter((s) => s.faculty_id === course.faculty_id && s.id > 4)
      : students.filter((s) => s.id > 4);
    const seller = pick(matching.length ? matching : students);

    const category =
      i === 1 || i === 16
        ? "TEXTBOOK"
        : i % 5 === 0
          ? "EQUIPMENT"
          : i % 7 === 0
            ? "NOTES"
            : "TEXTBOOK";
    let tradeMode = "BOTH";
    if (i > 1 && i !== 16) {
      const r = rand();
      tradeMode = r < 0.25 ? "VND" : r < 0.40 ? "CREDIT" : r < 0.45 ? "BARTER" : "BOTH";
    }

    // tin #1 ep gia 50k / 4 credit de tien test nhanh luc demo
    const priceVnd = tradeMode === "CREDIT" || tradeMode === "BARTER" ? 0 : i === 1 ? 50000 : randInt(5, 36) * 5000;
    // de gia 2..5 credit cho vua voi vi 5 credit tan thu, ko bi am vi luc seed don
    const priceCredit = tradeMode === "VND" || tradeMode === "BARTER" ? 0 : i === 1 ? 4 : randInt(2, 5);
    const title = category === "EQUIPMENT"
      ? `${EQUIP_TITLES[i % EQUIP_TITLES.length]} (${course.course_code})`
      : category === "NOTES"
        ? `Tài liệu ôn thi & ghi chú ${course.course_name} (${course.course_code})`
        : `Giáo trình ${course.course_name} (${course.course_code})`;

    const createdAt = i <= 25 ? isoAtMs(START_MS + (15 + (i % 6)) * 3600_000) : isoAtWeek(randInt(1, 16)); // boost dat o cuoi ngay 0 (truoc moi don w1)
    let isBoosted = 0;
    let boostExp = null;
    if (i <= 25 && seller.id > 4 && balances.get(seller.id) >= CREDIT_RULES.PAID_BOOST_COST && rand() < 0.65) {
      if (recordLedger(seller.id, null, "BOOST_SPEND", -CREDIT_RULES.PAID_BOOST_COST, `Đẩy tin Paid Boost #${i}`, createdAt)) {
        isBoosted = 1;
        boostExp = addHoursIso(createdAt, CREDIT_RULES.BOOST_DURATION_HOURS);
      }
    }

    const spotId = pick([2, 3, 4, 5, 1, 6, 7]);
    const slug = `${course.slug}-tin-${i}`;
    const imageUrl = resolveRealisticSeedImage(category, course, title);
    insListing.run(
      i, seller.id, course.id, spotId, slug, title,
      `Tình trạng thực tế sạch đẹp, nhận giao trực tiếp tại điểm hẹn trường HCMUTE cho môn ${course.course_code}.`,
      category, randInt(75, 98), tradeMode, priceVnd, priceCredit,
      isBoosted, boostExp, imageUrl, createdAt, createdAt
    );

    listings.push({ id: i, seller_id: seller.id, course, preferred_spot_id: spotId, category, trade_mode: tradeMode, price_vnd: priceVnd, price_credit: priceCredit });
  }
  return listings;
}
