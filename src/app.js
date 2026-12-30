import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import session from "express-session";
import crypto from "crypto";
import userRouter from "./routes/index.routes.js";
import messageRoutes from "./routes/message.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import uploadRoutes from "./routes/upload.routes.js";
import logger from "./utils/logger.js";
import { ApiError } from "./utils/ApiError.js"; // (optional: for error handling)

const app = express();

// 🔐 Session Middleware
app.use(
  session({
    secret:
      process.env.SESSION_SECRET || crypto.randomBytes(64).toString("hex"),
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production", // only secure in production
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    },
  })
);

// 🌐 CORS Configuration
app.use(
  cors({
    origin: function (origin, callback) {
      // Allow all origins for development
      callback(null, true);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    credentials: true, // required for cookies/session
  })
);

// 🧠 Middleware
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static("public"));

// 📝 Logger
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.url}`);
  next();
});

// ❤️ Health Check
app.get("/api/v1/health", (req, res) => {
  res.status(200).json({ status: "ok", timestamp: new Date().toISOString() });
});

// 📦 Routes
app.use("/api/v1/users", userRouter);
app.use("/api/v1/chat", chatRoutes);
app.use("/api/v1/message", messageRoutes);
app.use("/api/v1/upload", uploadRoutes);

// ❌ Not Found Handler
app.use((req, res, next) => {
  next(new ApiError(404, `Route ${req.originalUrl} not found`));
});

// 🔥 Global Error Handler
app.use((err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  logger.error(`${err.message} - ${req.method} ${req.url}`);
  if (statusCode >= 500) {
    logger.error(err.stack);
  }
  res.status(statusCode).json({
    success: false,
    message: err.message || "Internal Server Error",
    status: statusCode,
    statusCode,
  });
});

export { app };
