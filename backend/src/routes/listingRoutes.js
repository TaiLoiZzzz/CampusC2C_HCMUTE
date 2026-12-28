import express from "express";
import * as ctrl from "../controllers/listingController.js";
import { optionalAuth, requireVerifiedStudent } from "../middleware/auth.js";
import { validateBody, validateIdParam } from "../middleware/validate.js";
import { createListingSchema } from "../validators/listingValidator.js";

// b2, b3, b5, b6: tim kiem tin, chi tiet tin, dang tin moi va paid boost
const r = express.Router();
r.get("/", optionalAuth, ctrl.listListings);
r.post("/upload-image", requireVerifiedStudent, ctrl.uploadImage);
r.get("/:slug", ctrl.getListingDetail);
r.post("/", requireVerifiedStudent, validateBody(createListingSchema), ctrl.createListing);
r.post("/:id/boost", requireVerifiedStudent, validateIdParam(), ctrl.boostListing);
export default r;
