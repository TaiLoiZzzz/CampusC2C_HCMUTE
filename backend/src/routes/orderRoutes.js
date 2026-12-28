import express from "express";
import * as ctrl from "../controllers/orderController.js";
import { requireVerifiedStudent } from "../middleware/auth.js";
import { validateBody, validateIdParam } from "../middleware/validate.js";
import { asyncHandler } from "../utils/response.js";
import { createOrderSchema, disputeSchema, handoverSchema, noShowSchema } from "../validators/orderValidator.js";

// c1-c4, c7-c11: toan bo luong don hang o2o (bat buoc da xac thuc .edu.vn)
const r = express.Router();
r.use(requireVerifiedStudent);
r.get("/", ctrl.listOrders);
r.get("/:id", validateIdParam(), ctrl.getOrder);
r.post("/", validateBody(createOrderSchema), ctrl.createOrder);
r.patch("/:id/confirm", validateIdParam(), ctrl.confirmOrder);
r.post("/:id/cancel", validateIdParam(), ctrl.cancelOrder);
r.get("/:id/receipt.pdf", validateIdParam(), asyncHandler(ctrl.downloadReceiptPdf));
r.post("/:id/handover-verify", validateIdParam(), validateBody(handoverSchema), ctrl.verifyHandover);
r.post("/:id/cancel-noshow", validateIdParam(), validateBody(noShowSchema), ctrl.reportNoShow);
r.post("/:id/dispute", validateIdParam(), validateBody(disputeSchema), ctrl.openDispute);
export default r;
