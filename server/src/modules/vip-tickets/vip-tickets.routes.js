import express from "express";
import rateLimit from "express-rate-limit";
import {
  submitVipApplication,
  trackVipApplication,
  trackRateLimiter,
  getVipTicketById,
  getVipTicketByReference,
  listVipTickets,
} from "./vip-tickets.controller.js";
import {
  checkQueueAvailability,
  getQueueStatus,
  reserveCapacity,
  releaseCapacity,
  enqueueVipTicket,
  getQueuePosition,
} from "./vip-queue.controller.js";
import {
  requestPhoneTrackingOtp,
  verifyPhoneTrackingOtp,
  getVerifiedPhoneTickets,
} from "./vip-phone-track.controller.js";
import { authenticateAdmin, requireRole } from "../../middleware/auth.js";

const vipMutationRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === "test" ? 500 : 25,
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  message: {
    error: "Too many VIP ticket requests. Please wait a minute and try again.",
  },
});

const router = express.Router();

// ─── Static VIP Queue Endpoints (Registered before dynamic /:id) ──────────────

// GET /api/vip-tickets/queue/availability - Check if VIP queue can accept new customers
router.get("/queue/availability", checkQueueAvailability);

// GET /api/vip-tickets/queue/status - Current today's VIP queue state (public / staff monitor)
router.get("/queue/status", getQueueStatus);

// POST /api/vip-tickets/reserve-capacity - Pre-payment VIP capacity reservation (body: { ticketId, reference, phone })
router.post("/reserve-capacity", vipMutationRateLimiter, reserveCapacity);

// POST /api/vip-tickets/release-capacity - Explicit release of reserved capacity (requires matching phone)
router.post("/release-capacity", vipMutationRateLimiter, releaseCapacity);

// ─── VIP Ticket Applications Endpoints ────────────────────────────────────────

// POST /api/vip-tickets - Customer submits a VIP application
router.post("/", vipMutationRateLimiter, submitVipApplication);

// POST /api/vip-tickets/track - Customer tracks an existing VIP application (Registered before dynamic routes)
router.post("/track", trackRateLimiter, trackVipApplication);

// Phone-number OTP tracking (Customer ticket lookup across multiple tickets)
router.post("/phone-tracking/request-otp", trackRateLimiter, requestPhoneTrackingOtp);
router.post("/phone-tracking/verify-otp", trackRateLimiter, verifyPhoneTrackingOtp);
router.get("/phone-tracking/tickets", trackRateLimiter, getVerifiedPhoneTickets);

// GET /api/vip-tickets - Admin/Staff only list (prevents public ticket & phone enumeration)
router.get("/", authenticateAdmin, requireRole("SUPER_ADMIN", "STAFF"), listVipTickets);

// GET /api/vip-tickets/reference/:code - Exact normalized application reference lookup (rate-limited, masked PII)
router.get("/reference/:code", trackRateLimiter, getVipTicketByReference);

// ─── Dynamic Ticket Queue Endpoints ───────────────────────────────────────────

// POST /api/vip-tickets/:id/reserve-capacity - Reserve VIP capacity for specific ticket ID
router.post("/:id/reserve-capacity", vipMutationRateLimiter, reserveCapacity);

// POST /api/vip-tickets/:id/release-capacity - Release VIP capacity for specific ticket ID
router.post("/:id/release-capacity", vipMutationRateLimiter, releaseCapacity);

// POST /api/vip-tickets/:id/enqueue - Enter confirmed VIP ticket into the priority walk-in queue
router.post("/:id/enqueue", vipMutationRateLimiter, enqueueVipTicket);

// GET /api/vip-tickets/:id/queue-position - Customer checks current queue position
router.get("/:id/queue-position", trackRateLimiter, getQueuePosition);

// GET /api/vip-tickets/:id - Admin/Staff only lookup by primary ID
router.get("/:id", authenticateAdmin, requireRole("SUPER_ADMIN", "STAFF"), getVipTicketById);

export default router;
