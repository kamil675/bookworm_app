import express from "express";
import cors from "cors";
import "dotenv/config";
import job from "./lib/cron.js";

import authRoutes from "./routes/authRoutes.js";
import bookRoutes from "./routes/bookRoutes.js";

import { connectDB } from "./lib/db.js";

const app = express();
const PORT = process.env.PORT || 3000;

// --- START CRON JOB ---
job.start();

// --- BODY PARSER LIMITS ---
// Mobile se large images upload karne ke liye
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// --- CORS CONFIGURATION ---
// Mobile aur laptop dono se request allow karne ke liye
app.use(
  cors({
    origin: "*", // ya specific IP like 'http://192.168.29.58:8081' for mobile
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// --- ROUTES ---
app.use("/api/auth", authRoutes);
app.use("/api/books", bookRoutes);

// --- START SERVER ---
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  connectDB();
});
