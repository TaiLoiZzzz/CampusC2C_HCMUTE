import { getDb } from "../db/connection.js";
import { getClientIp } from "../middleware/auditLogger.js";
import * as paymentService from "../services/paymentService.js";
import { sendOk } from "../utils/response.js";

export const handleWebhook = (req, res) => sendOk(res, paymentService.processPaymentWebhook(getDb(), req.validated, getClientIp(req)));
export const simulateSandbox = (req, res) => sendOk(res, paymentService.simulateSandboxPayment(getDb(), req.user.id, req.validated.order_code, getClientIp(req)));
