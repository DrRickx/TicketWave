import express from "express";
import cors from "cors";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { env } from "./src/config/env";
import helmet from "helmet";
import apiRoutes from "./src/router/index";
import { errorHandler } from "./src/middleware/ErrorHandler.middleware";

const app = express();

// Middleware
app.set("trust proxy", 1);
app.use(express.json());
app.use(cors({ origin: env.ALLOWED_ORIGINS, credentials: true }));
app.use(helmet());
app.use(cookieParser());

// Node development status
if (env.NODE_ENV === "development") app.use(morgan("dev"));

// Routes
app.get("/health", (req, res) => {
  res.status(200).json("OK");
});
app.get("/", (req, res) => {
  res.status(200).send("Welcome to TicketWave API 1.0");
});
app.use("/api/v1/", apiRoutes);

// Middleware error handler
app.use(errorHandler);

export default app;
