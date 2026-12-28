import { getDb } from "../db/connection.js";
import { getClientIp } from "../middleware/auditLogger.js";
import * as listingService from "../services/listingService.js";
import { sendOk } from "../utils/response.js";

export function listListings(req, res) {
  const { rows, meta } = listingService.listActiveListings(getDb(), req.query, req.user);
  return sendOk(res, rows, 200, meta);
}

export const getListingDetail = (req, res) => sendOk(res, listingService.getListingDetail(getDb(), req.params.slug));
export const uploadImage = (req, res) => sendOk(res, listingService.uploadListingImage(req.body), 201);
export const createListing = (req, res) => sendOk(res, { listing: listingService.createListing(getDb(), req.user.id, req.validated) }, 201);
export const boostListing = (req, res) => sendOk(res, listingService.boostListing(getDb(), req.user.id, req.paramId, getClientIp(req)));
