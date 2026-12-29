import crypto from "node:crypto";
import prisma from "../../config/db.js";
import {
  arePhoneNumbersMatching,
  formatVipApplication,
  getTicketQueryInclude,
  normalizePhoneNumber,
} from "./vip-tickets.controller.js";
import { matchTicketReference } from "./vip-reference.utils.js";
import {
  enforceExpiredVipTickets,
  getVipSettings,
} from "./vip-settings.service.js";

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
const SESSION_TTL_MS = 30 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const IS_PRODUCTION =
  process.env.NODE_ENV === "production" ||
  Boolean(process.env.RENDER) ||
  Boolean(process.env.VERCEL);

function resolveOtpSecret() {
  const secret =
    process.env.VIP_TRACKING_SECRET?.trim() ||
    process.env.JWT_SECRET?.trim();
  if (secret && secret !== "default_jwt_secret_key_change_in_production") {
    return crypto.createHash("sha256").update(`vip_otp:${secret}`).digest("hex");
  }
  if (IS_PRODUCTION) {
    throw new Error("FATAL: VIP_TRACKING_SECRET or JWT_SECRET must be configured in production.");
  }
  if (!globalThis.__mesobDevOtpSecret) {
    globalThis.__mesobDevOtpSecret = crypto.randomBytes(32).toString("hex");
  }
  return globalThis.__mesobDevOtpSecret;
}

const OTP_SECRET = resolveOtpSecret();

// In-memory store fallback when vip_phone_otps table is unavailable in local mocks
const memoryOtpStore = new Map(); // normalizedKey -> record
const memorySessionStore = new Map(); // sessionTokenHash -> { phoneKey, expiresAt }

function pruneExpiredMemoryOtps() {
  const now = Date.now();
  for (const [k, rec] of memoryOtpStore.entries()) {
    if (!rec?.expiresAt || new Date(rec.expiresAt).getTime() <= now) {
      memoryOtpStore.delete(k);
    }
  }
}

export function _resetPhoneOtpStore() {
  memoryOtpStore.clear();
  memorySessionStore.clear();
}

function getCanonicalPhoneKey(phone) {
  const norm = normalizePhoneNumber(phone);
  if (!norm) return null;
  const digits = norm.replace(/\D/g, "");
  // Ethiopian 9-digit subscriber core (9xxxxxxxx or 7xxxxxxxx)
  if (digits.length >= 9) {
    return digits.slice(-9);
  }
  return digits;
}

function hashSecret(value) {
  return crypto
    .createHmac("sha256", OTP_SECRET)
    .update(String(value))
    .digest("hex");
}

function signTrackingToken(phoneKey) {
  const payload = {
    sub: phoneKey,
    scope: "vip_phone_track",
    iat: Date.now(),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", OTP_SECRET)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyTrackingToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", OTP_SECRET)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (
      payload.scope !== "vip_phone_track" ||
      !payload.sub ||
      !payload.exp ||
      payload.exp <= Date.now()
    ) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

async function findTicketsByPhoneKey(phoneKey, normalizedPhone) {
  const candidates = await prisma.vip_tickets.findMany({
    where: {
      citizenPhone: {
        endsWith: phoneKey,
      },
    },
    orderBy: { createdAt: "desc" },
    include: getTicketQueryInclude(),
  });

  return candidates.filter((t) =>
    arePhoneNumbersMatching(t.citizenPhone, normalizedPhone)
  );
}

/**
 * POST /api/vip-tickets/phone-tracking/request-otp
 *
 * Initiates secure OTP verification for customer phone ticket tracking.
 * Does NOT expose ticket counts or private ticket data prior to verification.
 */
export async function requestPhoneTrackingOtp(req, res) {
  try {
    const rawPhone = req.body?.phone || req.body?.citizenPhone;
    const normalizedPhone = normalizePhoneNumber(rawPhone);

    if (!normalizedPhone) {
      return res.status(400).json({
        error:
          "Please enter a valid Ethiopian phone number (e.g. 0912345678, 0712345678, or +251912345678).",
      });
    }

    const phoneKey = getCanonicalPhoneKey(normalizedPhone);
    pruneExpiredMemoryOtps();

    // Enforce per-phone OTP cooldown to prevent SMS flooding
    const existingOtp = memoryOtpStore.get(phoneKey);
    if (
      existingOtp?.createdAt &&
      Date.now() - new Date(existingOtp.createdAt).getTime() < OTP_RESEND_COOLDOWN_MS
    ) {
      const waitSec = Math.ceil(
        (OTP_RESEND_COOLDOWN_MS - (Date.now() - new Date(existingOtp.createdAt).getTime())) / 1000
      );
      return res.status(429).json({
        error: `A verification code was recently issued. Please wait ${waitSec}s before requesting another code.`,
      });
    }

    await enforceExpiredVipTickets(prisma);

    const matchedTickets = await findTicketsByPhoneKey(phoneKey, normalizedPhone);
    const hasTickets = matchedTickets.length > 0;

    // Issue random 6-digit OTP
    const otp = String(crypto.randomInt(100000, 999999));
    const codeHash = hashSecret(`${phoneKey}:${otp}`);
    const expiresAt = new Date(Date.now() + OTP_TTL_MS);

    // Store in memory & DB (when available)
    memoryOtpStore.set(phoneKey, {
      id: crypto.randomUUID(),
      normalizedPhone: phoneKey,
      codeHash,
      attempts: 0,
      expiresAt,
      verifiedAt: null,
      createdAt: new Date(),
    });

    try {
      if (prisma.vip_phone_otps) {
        await prisma.vip_phone_otps.create({
          data: {
            normalizedPhone: phoneKey,
            codeHash,
            attempts: 0,
            expiresAt,
          },
        });
      }
    } catch {
      // Fallback to in-memory OTP store if migration is pending
    }

    // Deliver via configured SMS webhook if available
    let deliveryChannel = "IN_APP_VERIFICATION";
    if (process.env.SMS_WEBHOOK_URL && hasTickets) {
      try {
        await fetch(process.env.SMS_WEBHOOK_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: normalizedPhone,
            message: `Your Hawassa MESOB VIP ticket tracking code is ${otp}. Valid for 5 minutes.`,
          }),
        });
        deliveryChannel = "SMS";
      } catch (smsErr) {
        console.warn("[vip-phone-track] SMS gateway delivery error:", smsErr.message);
      }
    }

    const exposeDemoOtp =
      !process.env.SMS_WEBHOOK_URL &&
      process.env.NODE_ENV !== "production" &&
      hasTickets;

    return res.status(200).json({
      success: true,
      otpRequired: true,
      deliveryChannel,
      expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
      message:
        deliveryChannel === "SMS"
          ? "Verification code sent to your phone number."
          : "Enter the 6-digit verification code or verify with any existing application reference linked to this phone.",
      ...(exposeDemoOtp ? { devOtp: otp } : {}),
    });
  } catch (err) {
    console.error("[vip-phone-track] requestPhoneTrackingOtp error:", err);
    return res.status(500).json({
      error: "Failed to initiate phone verification. Please try again.",
    });
  }
}

/**
 * POST /api/vip-tickets/phone-tracking/verify-otp
 *
 * Verifies identity via either:
 *   1) 6-digit OTP issued by requestPhoneTrackingOtp
 *   2) Existing applicationReference belonging to that phone number (fallback when SMS gateway is offline)
 * Returns short-lived trackingToken and all associated customer tickets (including EXPIRED & CANCELLED).
 */
export async function verifyPhoneTrackingOtp(req, res) {
  try {
    const rawPhone = req.body?.phone || req.body?.citizenPhone;
    const rawOtp = req.body?.otp ? String(req.body.otp).trim() : "";
    const rawReference = req.body?.reference || req.body?.applicationReference || "";

    const normalizedPhone = normalizePhoneNumber(rawPhone);
    if (!normalizedPhone) {
      return res.status(400).json({
        error: "A valid phone number is required.",
      });
    }

    if (!rawOtp && !rawReference) {
      return res.status(400).json({
        error: "Please enter the 6-digit verification code (or your full application reference linked to this phone).",
      });
    }

    if (rawOtp && !/^\d{6}$/.test(rawOtp)) {
      return res.status(400).json({
        error: "Verification code must be a 6-digit number.",
      });
    }

    const phoneKey = getCanonicalPhoneKey(normalizedPhone);
    const settings = await getVipSettings(prisma);
    await enforceExpiredVipTickets(prisma, settings);

    const matchedTickets = await findTicketsByPhoneKey(phoneKey, normalizedPhone);

    let verified = false;

    // Path 1: OTP verification
    if (rawOtp) {
      const candidateHash = hashSecret(`${phoneKey}:${rawOtp}`);
      let record = memoryOtpStore.get(phoneKey) || null;

      try {
        if (prisma.vip_phone_otps) {
          const dbRecord = await prisma.vip_phone_otps.findFirst({
            where: { normalizedPhone: phoneKey, verifiedAt: null },
            orderBy: { createdAt: "desc" },
          });
          if (dbRecord) {
            record = dbRecord;
          }
        }
      } catch {
        // Use in-memory record
      }

      if (!record || new Date(record.expiresAt).getTime() <= Date.now()) {
        return res.status(401).json({
          error: "Verification code expired or not requested. Please request a new code.",
        });
      }

      if (record.attempts >= MAX_OTP_ATTEMPTS) {
        return res.status(429).json({
          error: "Too many invalid verification attempts. Please request a new code.",
        });
      }

      if (record.codeHash === candidateHash && matchedTickets.length > 0) {
        verified = true;
        const verifiedAt = new Date();
        memoryOtpStore.delete(phoneKey);
        try {
          if (prisma.vip_phone_otps && record.id) {
            await prisma.vip_phone_otps.update({
              where: { id: record.id },
              data: { verifiedAt },
            });
          }
        } catch {}
      } else {
        record.attempts = (record.attempts || 0) + 1;
        try {
          if (prisma.vip_phone_otps && record.id) {
            await prisma.vip_phone_otps.update({
              where: { id: record.id },
              data: { attempts: record.attempts },
            });
          }
        } catch {}

        return res.status(401).json({
          error: "Invalid verification code or no matching tickets found for this phone.",
        });
      }
    }

    // Path 2: Ownership verification using an EXACT full application reference (partial prefix rejected for security)
    if (!verified && rawReference) {
      const ownsMatchingRef = matchedTickets.some(
        (t) => matchTicketReference(t.ticketCode, rawReference).exact
      );
      if (ownsMatchingRef) {
        verified = true;
      } else {
        return res.status(401).json({
          error: "The full application reference and phone number do not match any registered VIP tickets.",
        });
      }
    }

    if (!verified) {
      return res.status(401).json({
        error: "Phone verification failed.",
      });
    }

    const trackingToken = signTrackingToken(phoneKey);
    const formattedTickets = matchedTickets.map((ticket) =>
      formatVipApplication(ticket, [], { unmaskedPhone: true, settings })
    );

    return res.status(200).json({
      success: true,
      verified: true,
      trackingToken,
      expiresInSeconds: Math.floor(SESSION_TTL_MS / 1000),
      totalTickets: formattedTickets.length,
      tickets: formattedTickets,
    });
  } catch (err) {
    console.error("[vip-phone-track] verifyPhoneTrackingOtp error:", err);
    return res.status(500).json({
      error: "Failed to verify phone number. Please try again.",
    });
  }
}

/**
 * GET /api/vip-tickets/phone-tracking/tickets?q=...
 *
 * Returns verified customer's tickets with optional normalized reference filter.
 */
export async function getVerifiedPhoneTickets(req, res) {
  try {
    const authHeader = req.headers.authorization || "";
    const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
      ? authHeader.slice(7).trim()
      : null;
    const token =
      req.headers["x-vip-tracking-token"] ||
      bearerToken ||
      req.query?.token;

    const payload = verifyTrackingToken(token);
    if (!payload) {
      return res.status(401).json({
        error: "Tracking session expired or invalid. Please verify your phone number again.",
      });
    }

    const settings = await getVipSettings(prisma);
    await enforceExpiredVipTickets(prisma, settings);

    const candidates = await prisma.vip_tickets.findMany({
      where: {
        citizenPhone: {
          endsWith: payload.sub,
        },
      },
      orderBy: { createdAt: "desc" },
      include: getTicketQueryInclude(),
    });

    const query = req.query?.q ? String(req.query.q).trim() : "";
    const filtered = query
      ? candidates.filter((t) => matchTicketReference(t.ticketCode, query).matched)
      : candidates;

    return res.status(200).json({
      success: true,
      totalTickets: filtered.length,
      tickets: filtered.map((t) =>
        formatVipApplication(t, [], { unmaskedPhone: true, settings })
      ),
    });
  } catch (err) {
    console.error("[vip-phone-track] getVerifiedPhoneTickets error:", err);
    return res.status(500).json({
      error: "Failed to load tickets for this phone number.",
    });
  }
}
