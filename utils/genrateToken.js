import jwt from "jsonwebtoken";
import {
  ACCESS_TOKEN_EXPIRY,
  REFRESH_TOKEN_EXPIRY,
  refreshCookieOptions,
} from "../config/auth.js";

export const signAccessToken = (user) =>
  jwt.sign(
    { id: user.id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_TOKEN_EXPIRY }
  );

const generateTokens = (user, res) => {
  const accessToken = signAccessToken(user);

  const refreshToken = jwt.sign(
    { id: user.id },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_TOKEN_EXPIRY }
  );

  res.cookie("refreshToken", refreshToken, refreshCookieOptions);

  return accessToken;
};

export default generateTokens;
