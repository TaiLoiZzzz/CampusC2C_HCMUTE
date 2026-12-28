import express from "express";
import * as ctrl from "../controllers/analyticsController.js";
import { requireAdmin } from "../middleware/auth.js";

// e4-e6: dashboard bi 6 nhom kpi, 5 bieu do va drilldown (chi admin)
const r = express.Router();
r.use(requireAdmin);
r.get("/overview", ctrl.getOverview);
r.get("/charts", ctrl.getCharts);
r.get("/drilldown", ctrl.getDrilldown);
export default r;
