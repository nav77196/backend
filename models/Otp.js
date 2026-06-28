import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const OTP = sequelize.define("OTP", {

  email: {
    type: DataTypes.STRING,
  },

  otp: {
    type: DataTypes.STRING,
  },

  type: {
    type: DataTypes.STRING,
  },

  expiresAt: {
    type: DataTypes.DATE,
  },

  verified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },

});

export default OTP;