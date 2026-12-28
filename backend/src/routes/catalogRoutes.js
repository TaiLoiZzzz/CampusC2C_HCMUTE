import express from "express";
import { getCourseDetail, getFilters } from "../controllers/catalogController.js";

// b1, b4: bo loc cung 5 khoa/30 mon/7 cho hen va trang seo mon hoc
const r = express.Router();
r.get("/catalog/filters", getFilters);
r.get("/courses/:slug", getCourseDetail);
export default r;
