import * as catalogRepo from "../repositories/catalogRepository.js";
import * as listingRepo from "../repositories/listingRepository.js";
import { expireOverdueVietQrOrders } from "./orderExpireService.js";
import { AppError } from "../utils/AppError.js";
import { nowIso } from "../utils/response.js";

// b1: lay bo loc 5 khoa, 30 mon hoc voi 7 cho hen cho trang chu & form dang tin
export function getCatalogFilters(db) {
  return catalogRepo.getFiltersData(db);
}

// b4: chi tiet hoc phan cho seo /mon-hoc/[slug], don don het han 15p truoc khi lay tin active
export function getCourseDetailWithListings(db, slug) {
  expireOverdueVietQrOrders(db);
  const course = catalogRepo.findCourseBySlug(db, slug);
  if (!course) throw new AppError(404, "COURSE_NOT_FOUND", "Không tìm thấy mã học phần.");
  const listings = listingRepo.findActiveByCourseId(db, course.id, nowIso());
  return { course, listings };
}
