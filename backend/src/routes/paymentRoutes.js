import express from "express";
import * as ctrl from "../controllers/paymentController.js";
import { requireVerifiedStudent } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { simulatePaymentSchema, webhookSchema } from "../validators/orderValidator.js";

// c5, c6: vietqr sandbox webhook (xac thuc hmac) va nut gia lap thanh toan
const r = express.Router();
r.post("/webhook", validateBody(webhookSchema), ctrl.handleWebhook);
r.post("/sandbox/simulate", requireVerifiedStudent, validateBody(simulatePaymentSchema), ctrl.simulateSandbox);
export default r;
