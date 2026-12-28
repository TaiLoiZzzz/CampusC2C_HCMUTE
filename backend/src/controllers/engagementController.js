import { getDb } from "../db/connection.js";
import * as engagementService from "../services/engagementService.js";
import { sendOk } from "../utils/response.js";

export const createReview = (req, res) => sendOk(res, engagementService.submitReview(getDb(), req.user.id, req.validated), 201);
export const recordEvent = (req, res) => sendOk(res, engagementService.recordFunnelEvent(getDb(), req.user?.id || null, req.validated), 201);
