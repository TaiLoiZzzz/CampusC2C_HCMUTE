import express from "express";
import adminRoutes from "./adminRoutes.js";
import analyticsRoutes from "./analyticsRoutes.js";
import authRoutes from "./authRoutes.js";
import catalogRoutes from "./catalogRoutes.js";
import eventRoutes from "./eventRoutes.js";
import listingRoutes from "./listingRoutes.js";
import orderRoutes from "./orderRoutes.js";
import paymentRoutes from "./paymentRoutes.js";
import referralRoutes from "./referralRoutes.js";
import reviewRoutes from "./reviewRoutes.js";

// gom tron 30 endpoint a1-e6 ve 1 router trung tam
const api = express.Router();
api.use("/auth", authRoutes);
api.use("/referrals", referralRoutes);
api.use("/", catalogRoutes);
api.use("/listings", listingRoutes);
api.use("/orders", orderRoutes);
api.use("/payments", paymentRoutes);
api.use("/reviews", reviewRoutes);
api.use("/events", eventRoutes);
api.use("/admin", adminRoutes);
api.use("/analytics", analyticsRoutes);
export default api;
