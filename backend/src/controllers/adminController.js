import { getDb } from "../db/connection.js";
import { getClientIp } from "../middleware/auditLogger.js";
import * as adminService from "../services/adminService.js";
import { sendOk } from "../utils/response.js";

export const getModeration = (_req, res) => sendOk(res, adminService.getModerationQueue(getDb()));
export const hideListing = (req, res) => sendOk(res, adminService.hideListingAndRefund(getDb(), req.user.id, req.paramId, req.validated.reason, getClientIp(req)));
export const resolveDispute = (req, res) => sendOk(res, adminService.resolveDispute(getDb(), req.user.id, req.paramId, req.validated, getClientIp(req)));
