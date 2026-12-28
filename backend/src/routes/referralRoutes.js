import express from "express";
import { trackReferral } from "../controllers/authController.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { trackReferralSchema } from "../validators/authValidator.js";

// a6: ghi nhan luot bam link gioi thieu ?ref=
export default express.Router().post("/track", authLimiter, validateBody(trackReferralSchema), trackReferral);
