import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import axios from "axios";
import User from "../models/User.js";
import OTP from "../models/Otp.js";
import otpGenerator from "otp-generator";
import sendOTP from "../utils/sendOTP.js";
import generateTokens, { signAccessToken } from "../utils/genrateToken.js";
import { refreshCookieOptions, REFRESH_COOKIE_PATH } from "../config/auth.js";

const OTP_EXPIRY_MS = 5 * 60 * 1000;

const formatUser = (user) => ({
  id: user.id,
  username: user.username,
  email: user.email,
  avatar: user.avatar,
  emailVerified: user.emailVerified,
});

const createAndSendOTP = async (email, type) => {
  const otp = otpGenerator.generate(6, {
    upperCaseAlphabets: false,
    lowerCaseAlphabets: false,
    specialChars: false,
  });

  const hashedOTP = await bcrypt.hash(otp, 10);

  await OTP.create({
    email,
    otp: hashedOTP,
    type,
    expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
  });

  await sendOTP(email, otp);
};

const verifyOTP = async (email, otp, type) => {
  const otpRecord = await OTP.findOne({
    where: { email, type, verified: false },
    order: [["createdAt", "DESC"]],
  });

  if (!otpRecord) {
    return { error: "OTP not found" };
  }

  if (new Date() > otpRecord.expiresAt) {
    return { error: "OTP expired" };
  }

  const isMatch = await bcrypt.compare(otp, otpRecord.otp);

  if (!isMatch) {
    return { error: "Invalid OTP" };
  }

  otpRecord.verified = true;
  await otpRecord.save();

  return { success: true };
};

const issueAuthResponse = (user, res) => {
  const accessToken = generateTokens(user, res);
  return { accessToken, user: formatUser(user) };
};

export const Register = async (req, res) => {
  try {
    const { username, email, password } = req.body;

    const existingUser = await User.findOne({ where: { email } });

    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await User.create({
      username,
      email,
      password: hashedPassword,
      emailVerified: false,
    });

    await createAndSendOTP(email, "register");

    res.status(201).json({ message: "OTP sent to email", email });
  } catch (error) {
    console.error("Register error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const VerifyRegisterOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const result = await verifyOTP(email, otp, "register");

    if (result.error) {
      return res.status(400).json({ message: result.error });
    }

    const user = await User.findOne({ where: { email } });

    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    user.emailVerified = true;
    await user.save();

    res.json({
      message: "Registration successful",
      ...issueAuthResponse(user, res),
    });
  } catch (error) {
    console.error("VerifyRegisterOTP error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ where: { email } });

    if (!user) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    if (!user.password) {
      return res.status(400).json({
        message: "This account uses social login. Please sign in with Google or GitHub.",
      });
    }

    if (!user.emailVerified) {
      return res.status(400).json({
        message: "Email not verified. Please complete registration first.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    await createAndSendOTP(email, "login");

    res.json({ message: "Login OTP sent", email });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const verifyLoginOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    const result = await verifyOTP(email, otp, "login");

    if (result.error) {
      return res.status(400).json({ message: result.error });
    }

    const user = await User.findOne({ where: { email } });

    if (!user) {
      return res.status(400).json({ message: "User not found" });
    }

    res.json({
      message: "Login successful",
      ...issueAuthResponse(user, res),
    });
  } catch (error) {
    console.error("VerifyLoginOTP error:", error);
    res.status(500).json({ message: "Server Error" });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies.refreshToken;

    if (!token) {
      return res.status(401).json({ message: "No refresh token" });
    }

    const decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
    const user = await User.findByPk(decoded.id);

    if (!user) {
      return res.status(401).json({ message: "User not found" });
    }

    const accessToken = signAccessToken(user);

    res.json({ accessToken, user: formatUser(user) });
  } catch (error) {
    console.error("Refresh token error:", error);
    res.status(401).json({ message: "Invalid refresh token" });
  }
};

export const logout = async (req, res) => {
  res.clearCookie("refreshToken", refreshCookieOptions);
  res.json({ message: "Logged out successfully" });
};

export const getMe = async (req, res) => {
  res.json({ user: req.user });
};

export const githubLogin = (req, res) => {
  const redirectUri = encodeURIComponent(process.env.GITHUB_REDIRECT_URI);
  const githubURL =
    `https://github.com/login/oauth/authorize` +
    `?client_id=${process.env.GITHUB_CLIENT_ID}` +
    `&redirect_uri=${redirectUri}` +
    `&scope=user:email`;

  res.redirect(githubURL);
};

export const githubCallback = async (req, res) => {
  try {
    const { code } = req.query;

    if (!code) {
      return res.redirect(
        `${process.env.FRONTEND_URL}/login?error=github_no_code`
      );
    }

    const tokenResponse = await axios.post(
      "https://github.com/login/oauth/access_token",
      {
        client_id: process.env.GITHUB_CLIENT_ID,
        client_secret: process.env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: process.env.GITHUB_REDIRECT_URI,
      },
      { headers: { Accept: "application/json" } }
    );

    const githubAccessToken = tokenResponse.data.access_token;

    if (!githubAccessToken) {
      return res.redirect(
        `${process.env.FRONTEND_URL}/login?error=github_token_failed`
      );
    }

    const userResponse = await axios.get("https://api.github.com/user", {
      headers: { Authorization: `Bearer ${githubAccessToken}` },
    });

    const githubUser = userResponse.data;

    const emailResponse = await axios.get(
      "https://api.github.com/user/emails",
      { headers: { Authorization: `Bearer ${githubAccessToken}` } }
    );

    const primaryEmail = emailResponse.data.find((e) => e.primary)?.email;

    if (!primaryEmail) {
      return res.redirect(
        `${process.env.FRONTEND_URL}/login?error=github_no_email`
      );
    }

    let user = await User.findOne({
      where: { email: primaryEmail },
    });

    if (!user) {
      user = await User.create({
        username: githubUser.login,
        email: primaryEmail,
        githubId: githubUser.id.toString(),
        avatar: githubUser.avatar_url,
        emailVerified: true,
      });
    } else if (!user.githubId) {
      user.githubId = githubUser.id.toString();
      if (!user.avatar) user.avatar = githubUser.avatar_url;
      await user.save();
    }

    generateTokens(user, res);

    res.redirect(`${process.env.FRONTEND_URL}/auth/callback`);
  } catch (error) {
    console.error("GitHub callback error:", error.response?.data || error);
    res.redirect(
      `${process.env.FRONTEND_URL}/login?error=github_auth_failed`
    );
  }
};

export const googleLogin = (req, res) => {
  const googleURL =
    `https://accounts.google.com/o/oauth2/v2/auth` +
    `?client_id=${process.env.GOOGLE_CLIENT_ID}` +
    `&redirect_uri=${encodeURIComponent(process.env.GOOGLE_REDIRECT_URI)}` +
    `&response_type=code` +
    `&scope=${encodeURIComponent("openid email profile")}` +
    `&access_type=offline` +
    `&prompt=select_account`;

  res.redirect(googleURL);
};

export const googleCallback = async (req, res) => {
  try {
    const { code } = req.query;

    if (!code) {
      return res.redirect(
        `${process.env.FRONTEND_URL}/login?error=google_no_code`
      );
    }

    const tokenResponse = await axios.post(
      "https://oauth2.googleapis.com/token",
      {
        code,
        client_id: process.env.GOOGLE_CLIENT_ID,
        client_secret: process.env.GOOGLE_CLIENT_SECRET,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI,
        grant_type: "authorization_code",
      }
    );

    const { access_token } = tokenResponse.data;

    const userResponse = await axios.get(
      "https://www.googleapis.com/oauth2/v2/userinfo",
      { headers: { Authorization: `Bearer ${access_token}` } }
    );

    const googleUser = userResponse.data;

    let user = await User.findOne({
      where: { email: googleUser.email },
    });

    if (!user) {
      user = await User.create({
        username: googleUser.name,
        email: googleUser.email,
        googleId: googleUser.id,
        avatar: googleUser.picture,
        emailVerified: true,
      });
    } else if (!user.googleId) {
      user.googleId = googleUser.id;
      if (!user.avatar) user.avatar = googleUser.picture;
      await user.save();
    }

    generateTokens(user, res);

    res.redirect(`${process.env.FRONTEND_URL}/auth/callback`);
  } catch (error) {
    console.error("Google callback error:", error.response?.data || error);
    res.redirect(
      `${process.env.FRONTEND_URL}/login?error=google_auth_failed`
    );
  }
};
