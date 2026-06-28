
import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";

const User = sequelize.define("User", {

  username: {
    type: DataTypes.STRING,
  },

  email: {
    type: DataTypes.STRING,
    unique: true,
  },

  password: {
    type: DataTypes.STRING,
  },
   githubId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  googleId: {
  type: DataTypes.STRING,
  allowNull: true,
},

  avatar: {
    type: DataTypes.STRING,
    allowNull: true,
  },

  emailVerified: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },

});

export default User;
