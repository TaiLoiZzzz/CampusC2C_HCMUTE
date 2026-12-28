import { getDb } from "../db/connection.js";
import * as catalogService from "../services/catalogService.js";
import { sendOk } from "../utils/response.js";

export const getFilters = (_req, res) => sendOk(res, catalogService.getCatalogFilters(getDb()));
export const getCourseDetail = (req, res) => sendOk(res, catalogService.getCourseDetailWithListings(getDb(), req.params.slug));
