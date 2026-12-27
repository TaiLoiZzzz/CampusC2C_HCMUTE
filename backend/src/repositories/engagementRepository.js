// kho sql cho danh gia csat/nps sau mua va tracker 5 buoc pheu hanh vi
export function insertReview(db, { orderId, reviewerId, revieweeId, csatScore, npsScore, comment, now }) {
  db.prepare("INSERT INTO reviews (order_id, reviewer_id, reviewee_id, csat_score, nps_score, comment, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(orderId, reviewerId, revieweeId, csatScore, npsScore, comment, now);
}

export function insertEvent(db, { sessionId, userId, listingId, courseId, eventType, utmSource, utmMedium, utmCampaign, deviceType, now }) {
  db.prepare(`
    INSERT INTO events (session_id, user_id, listing_id, course_id, event_type, utm_source, utm_medium, utm_campaign, device_type, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(sessionId, userId, listingId, courseId, eventType, utmSource, utmMedium, utmCampaign, deviceType, now);
}
