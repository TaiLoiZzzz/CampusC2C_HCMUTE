import express from "express";
import * as ctrl from "../controllers/adminController.js";
import { requireAdmin } from "../middleware/auth.js";
import { validateBody, validateIdParam } from "../middleware/validate.js";
import { hideListingSchema, resolveDisputeSchema } from "../validators/adminValidator.js";

// e1-e3: kiem duyet tin, an tin hoan tien va phan xu don tranh chap (chi admin)
const r = express.Router();
r.use(requireAdmin);
r.get("/moderation", ctrl.getModeration);
r.patch("/listings/:id/hide", validateIdParam(), validateBody(hideListingSchema), ctrl.hideListing);
r.patch("/orders/:id/resolve", validateIdParam(), validateBody(resolveDisputeSchema), ctrl.resolveDispute);
export default r;
