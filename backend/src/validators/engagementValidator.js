import { z } from "zod";
import { cleanText } from "../middleware/sanitize.js";

// danh gia csat (1-5) voi nps (0-10) sau khi giao dich xong
export const createReviewSchema = z.object({
  order_id: z.coerce.number().int().min(1),
  csat_score: z.coerce.number().int().min(1).max(5),
  nps_score: z.coerce.number().int().min(0).max(10),
  comment: z.string().max(400).optional().default("").transform(cleanText),
});

// log 5 buoc pheu hanh vi user + nguon utm cho bi dashboard
export const createEventSchema = z.object({
  session_id: z.string().trim().min(4).max(120),
  event_type: z.enum(["page_view", "product_view", "initiate_trade", "begin_checkout", "purchase"]),
  listing_id: z.coerce.number().int().min(1).optional().nullable(),
  course_id: z.coerce.number().int().min(1).optional().nullable(),
  utm_source: z.string().max(60).optional().nullable(),
  utm_medium: z.string().max(60).optional().nullable(),
  utm_campaign: z.string().max(80).optional().nullable(),
  device_type: z.enum(["desktop", "mobile", "tablet"]).default("desktop"),
});
