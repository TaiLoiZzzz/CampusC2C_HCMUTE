import express from "express";
import * as authCtrl from "../controllers/authController.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { validateBody } from "../middleware/validate.js";
import { asyncHandler } from "../utils/response.js";
import { loginSchema, registerSchema, verifyOtpSchema } from "../validators/authValidator.js";

// a1-a5: dang ky .edu.vn, verify otp, login cookie, logout va profile ca nhan
const r = express.Router();
r.post("/register", authLimiter, validateBody(registerSchema), asyncHandler(authCtrl.register));
r.post("/verify-otp", authLimiter, validateBody(verifyOtpSchema), authCtrl.verifyOtp);
r.post("/login", authLimiter, validateBody(loginSchema), asyncHandler(authCtrl.login));
r.post("/logout", authCtrl.logout);
r.get("/me", requireAuth, authCtrl.me);
export default r;
