import express from "express";
import {
  Register,
  VerifyRegisterOTP,
  login,
  verifyLoginOTP,
  refreshToken,
  logout,
  getMe,
  githubLogin,
  githubCallback,
  googleLogin,
  googleCallback,
} from "../controllers/auth.controller.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", Register);
router.post("/verify-register-otp", VerifyRegisterOTP);
router.post("/login", login);
router.post("/verify-login-otp", verifyLoginOTP);
router.post("/refresh", refreshToken);
router.post("/logout", logout);

router.get("/me", authMiddleware, getMe);

router.get("/github", githubLogin);
router.get("/github/callback", githubCallback);
router.get("/google", googleLogin);
router.get("/google/callback", googleCallback);

export default router;
