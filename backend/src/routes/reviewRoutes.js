import express from "express";
import { createReview } from "../controllers/engagementController.js";
import { requireVerifiedStudent } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createReviewSchema } from "../validators/engagementValidator.js";

// d1: danh gia csat/nps sau khi don hoan tat
export default express.Router().post("/", requireVerifiedStudent, validateBody(createReviewSchema), createReview);
