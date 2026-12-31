import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import authRoutes from "./modules/auth/auth.routes.js";
import chatRoutes from "./modules/chat/chat.routes.js";
import institutionRoutes from "./modules/institutions/institutions.routes.js";
import serviceRoutes from "./modules/institutions/services.routes.js";
import videoRoutes from "./modules/videos/videos.routes.js";
import mapRoutes, { contactRouter } from "./modules/map/map.routes.js";
import newsRoutes from "./modules/news/news.routes.js";
import announcementRoutes from "./modules/announcements/announcements.routes.js";
import galleryRoutes from "./modules/gallery/gallery.routes.js";
import vipTicketRoutes from "./modules/vip-tickets/vip-tickets.routes.js";
import adminVipTicketRoutes from "./modules/vip-tickets/admin-vip-tickets.routes.js";
import vipPaymentRoutes from "./modules/vip-payments/vip-payments.routes.js";
import vipDashboardRoutes from "./modules/vip-dashboard/vip-dashboard.routes.js";
import staffRoutes from "./modules/staff/staff.routes.js";
import resetRequestsRoutes from "./modules/auth/reset-requests.routes.js";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listContactMessages, updateContactMessageReviewStatus } from "./modules/map/map.controller.js";
import { authenticateAdmin, requireRole } from "./middleware/auth.js";
import { generalRateLimiter } from "./middleware/rate-limiter.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// ─── Hardened CORS Configuration ──────────────────────────────
const defaultOrigins = [
  "http://localhost:5173",
  "http://localhost:3000",
  "http://127.0.0.1:5173",
  "http://127.0.0.1:3000",
  "https://hawassa-mesob.vercel.app",
];

const envOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(",").map((o) => o.trim()).filter(Boolean)
  : [];

const allowedOrigins = [...new Set([...defaultOrigins, ...envOrigins])];

const corsOptions = {
  origin: (origin, callback) => {
    // Allow non-browser clients (curl, mobile apps, server-to-server) without Origin header
    if (!origin) return callback(null, true);
    if (
      allowedOrigins.includes(origin) ||
      /^https:\/\/hawassa-mesob(-[a-zA-Z0-9_-]+)?\.vercel\.app$/.test(origin)
    ) {
      return callback(null, true);
    }
    // In development or local testing, permit private LAN IPv4 origins if requested
    if (
      process.env.NODE_ENV !== "production" &&
      (/^http:\/\/10\.\d+\.\d+\.\d+(:\d+)?$/.test(origin) ||
        /^http:\/\/192\.168\.\d+\.\d+(:\d+)?$/.test(origin))
    ) {
      return callback(null, true);
    }
    return callback(new Error(`Origin '${origin}' not allowed by CORS policy`), false);
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "x-chapa-signature",
    "chapa-signature",
    "x-vip-tracking-token",
    "X-Requested-With",
    "Cache-Control",
    "Pragma",
    "If-None-Match",
    "If-Modified-Since",
  ],
  credentials: true,
  maxAge: 86400,
};

app.use(cors(corsOptions));
app.use(
  express.json({
    limit: "100kb",
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(cookieParser());

// ─── Global API Rate Limiter ──────────────────────────────────
app.use("/api", generalRateLimiter);

// ─── Health Endpoint ──────────────────────────────────────────
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "mesob-hawassa-api",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/institutions", institutionRoutes);
app.use("/api/services", serviceRoutes);
app.use("/api/vip-tickets", vipTicketRoutes);
app.use("/api/vip-payments", vipPaymentRoutes);
app.use("/api/admin/vip-tickets", adminVipTicketRoutes);
app.use("/api/vip-dashboard", vipDashboardRoutes);
app.use("/api/admin/staff", staffRoutes);
app.use("/api/admin/reset-requests", resetRequestsRoutes);

app.use("/api/videos", videoRoutes);
app.use("/api/map", mapRoutes);
app.use("/api/location", mapRoutes);
app.use("/api/contact", contactRouter);

// ─── Direct Messages Alias Router (/api/messages) ─────────────
const messagesAliasRouter = express.Router();
messagesAliasRouter.get(
  "/",
  authenticateAdmin,
  requireRole("SUPER_ADMIN"),
  listContactMessages
);
messagesAliasRouter.patch(
  "/:id",
  authenticateAdmin,
  requireRole("SUPER_ADMIN"),
  updateContactMessageReviewStatus
);
app.use("/api/messages", messagesAliasRouter);

app.use("/api/news", newsRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/gallery", galleryRoutes);

// ─── 404 Handler ──────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: "Route not found" });
});

// ─── Centralized Error Handler ────────────────────────────────
app.use((err, req, res, next) => {
  // Catch malformed JSON payloads from express.json()
  if (err.type === "entity.parse.failed" || (err instanceof SyntaxError && err.status === 400 && "body" in err)) {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }

  // Catch CORS policy rejection
  if (err.message && err.message.includes("not allowed by CORS")) {
    return res.status(403).json({ error: err.message });
  }

  console.error("Unhandled error:", err.message || err);
  res.status(500).json({ error: "Internal server error" });
});

export default app;
