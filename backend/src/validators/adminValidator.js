import { z } from "zod";
import { cleanText } from "../middleware/sanitize.js";

// admin an tin vi pham hoac phan xu tranh chap
export const hideListingSchema = z.object({
  reason: z.string().default("Admin gỡ tin vi phạm").transform(cleanText).pipe(z.string().min(3).max(300)),
});

export const resolveDisputeSchema = z.object({
  decision: z.enum(["COMPLETE_TO_SELLER", "REFUND_TO_BUYER"]),
  note: z.string().transform(cleanText).pipe(z.string().min(3).max(400)),
});
