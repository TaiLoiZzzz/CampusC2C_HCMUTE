import express from "express";
import { recordEvent } from "../controllers/engagementController.js";
import { optionalAuth } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createEventSchema } from "../validators/engagementValidator.js";

// d2: ghi nhan 5 buoc pheu hanh vi va tham so utm
export default express.Router().post("/", optionalAuth, validateBody(createEventSchema), recordEvent);
