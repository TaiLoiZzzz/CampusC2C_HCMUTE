import { z } from "zod";
import { cleanText } from "../middleware/sanitize.js";

// validate tin dang ban/trao doi sach & thiet bi, loc xss o title voi description
export const createListingSchema = z.object({
  course_id: z.coerce.number().int().min(1),
  preferred_spot_id: z.coerce.number().int().min(1),
  title: z.string().transform(cleanText).pipe(z.string().min(5).max(160)),
  description: z.string().max(1500).optional().default("").transform(cleanText),
  category: z.enum(["TEXTBOOK", "EQUIPMENT", "NOTES"]),
  condition_percent: z.coerce.number().int().min(10).max(100),
  trade_mode: z.enum(["VND", "CREDIT", "BOTH", "BARTER"]),
  price_vnd: z.coerce.number().int().min(0).default(0),
  price_credit: z.coerce.number().int().min(0).default(0),
  image_url: z.string().max(300).optional().nullable(),
});
