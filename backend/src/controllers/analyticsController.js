import { getDb } from "../db/connection.js";
import * as analyticsService from "../services/analyticsService.js";
import { sendOk } from "../utils/response.js";

export const getOverview = (req, res) => sendOk(res, analyticsService.getOverviewKpis(getDb(), req.query));
export const getCharts = (req, res) => sendOk(res, analyticsService.getChartsData(getDb(), req.query));
export const getDrilldown = (req, res) => sendOk(res, analyticsService.getDrilldownRows(getDb(), req.query));
