// kho sql lay du lieu danh muc cung (5 khoa, 30 mon, 7 cho hen)
export function getFiltersData(db) {
  return {
    faculties: db.prepare("SELECT id, code, name, slug FROM faculties ORDER BY id").all(),
    courses: db.prepare("SELECT id, course_code, course_name, credits, slug, scope_type, faculty_id FROM courses ORDER BY id").all(),
    // chi lay may cho hen dang mo, ko lay cho bi khoa
    meetup_spots: db.prepare("SELECT id, code, name, lat, lng, zone_type FROM meetup_spots WHERE is_active = 1 ORDER BY id").all(),
  };
}

// tim chi tiet mon theo slug de dung trang seo /mon-hoc/[slug]
export function findCourseBySlug(db, slug) {
  return db.prepare(`
    SELECT c.*, f.code AS faculty_code, f.name AS faculty_name
    FROM courses c LEFT JOIN faculties f ON f.id = c.faculty_id WHERE c.slug = ?
  `).get(slug);
}

export function findCourseById(db, id) {
  return db.prepare("SELECT id, course_code FROM courses WHERE id = ?").get(id);
}

export function findActiveSpotById(db, id) {
  return db.prepare("SELECT id FROM meetup_spots WHERE id = ? AND is_active = 1").get(id);
}
