import express from "express";
import sequelize from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import cors from "cors";

const app = express();

const PORT = process.env.PORT || 5000;
const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";

app.use(
  cors({
    origin: [FRONTEND_URL, "http://localhost:3000", "http://localhost:3001"],
    credentials: true,
  })
);

app.use(helmet());
app.use(express.json());
app.use(cookieParser());

sequelize
  .authenticate()
  .then(async () => {
    console.log("Database connected successfully");
    await sequelize.sync({ alter: true });
    console.log("Database tables synced successfully");
  })
  .catch((err) => {
    console.error("Database connection failed:", err);
  });

app.use("/auth", authRoutes);

app.get("/", (req, res) => {
  res.send("Backend running");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
