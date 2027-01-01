import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import prisma from "../../config/db.js";
import {
  getVipServiceConfig,
  calculateVipApplicationFee,
  VIP_CONFIG,
} from "../institutions/vip.config.js";
import { broadcastQueueUpdate } from "../vip-dashboard/realtime.js";
import {
  computeTicketLifecycleDetails,
  computeTicketValidityWindow,
  enforceExpiredVipTickets,
  ensureVipSchemaBootstrapped,
  evaluateVipSchedule,
  getEatDateTimeParts,
  getVipSettings,
} from "./vip-settings.service.js";
import {
  matchTicketReference,
  searchTicketsByReference,
} from "./vip-reference.utils.js";

/**
 * Dedicated Rate Limiter for Application Tracking.
 * Protects against brute-force enumeration of application references and phone numbers.
 * Limit: 20 tracking attempts per minute per IP.
 */
export const trackRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  statusCode: 429,
  message: {
    error: "Too many tracking requests. Please wait a minute before trying again.",
  },
});

/**
 * Generate a unique, readable VIP application ticket code.
 * Follows the existing MESOB VIP ticket naming convention (e.g. VIP-845123-A4B2).
 */
async function getUniqueTicketCode() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const timestampPart = Date.now().toString().slice(-6);
    const randomHex = crypto.randomBytes(2).toString("hex").toUpperCase();
    const candidate = `VIP-${timestampPart}-${randomHex}`;

    const existing = await prisma.vip_tickets.findUnique({
      where: { ticketCode: candidate },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
  }

  // Fallback high-entropy code in the rare event of collision
  return `VIP-${Date.now()}-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
}

/**
 * Normalize and validate Ethiopian or international phone numbers.
 * Supports: 0912345678, 0712345678, +251912345678, +251712345678, 251912345678, etc.
 */
export function normalizePhoneNumber(phone) {
  if (typeof phone !== "string") return null;
  const cleaned = phone.trim().replace(/[\s\-()]/g, "");

  // Ethiopian mobile regex: 09/07 or +2519/+2517 with 8 trailing digits
  const ethioPhoneRegex = /^(\+?251|0)?[79]\d{8}$/;
  // General E.164-compatible pattern (9 to 15 digits)
  const generalPhoneRegex = /^\+?[0-9]{9,15}$/;

  if (ethioPhoneRegex.test(cleaned) || generalPhoneRegex.test(cleaned)) {
    return cleaned;
  }
  return null;
}

/**
 * Compares two phone numbers for identity match.
 * Intelligently recognizes Ethiopian mobile equivalence between local (09...)
 * and international (+2519... / 2519...) formats by checking the trailing 9 digits.
 */
export function arePhoneNumbersMatching(phoneA, phoneB) {
  if (!phoneA || !phoneB) return false;
  const normA = phoneA.replace(/[\s\-()]/g, "");
  const normB = phoneB.replace(/[\s\-()]/g, "");

  if (normA === normB) return true;

  // Ethiopian mobile numbers have 9 core digits (e.g. 912345678)
  const last9A = normA.slice(-9);
  const last9B = normB.slice(-9);
  if (last9A.length === 9 && last9B.length === 9 && last9A === last9B) {
    return true;
  }

  return false;
}

/**
 * Masks a phone number to protect citizen PII.
 * Example: "0912345678" -> "09****5678", "+251912345678" -> "+2519****5678"
 */
export function maskPhoneNumber(phone) {
  if (!phone || typeof phone !== "string") return "";
  const cleaned = phone.trim().replace(/[\s\-()]/g, "");
  if (cleaned.length <= 4) return "****";

  const prefixLength = cleaned.startsWith("+251") ? 5 : cleaned.startsWith("251") ? 4 : 2;
  const suffixLength = 4;

  if (cleaned.length <= prefixLength + suffixLength) {
    return cleaned.slice(0, 2) + "****" + cleaned.slice(-2);
  }

  const prefix = cleaned.slice(0, prefixLength);
  const suffix = cleaned.slice(-suffixLength);
  return `${prefix}****${suffix}`;
}

/**
 * Masks a citizen's full name to protect personal identity.
 * Example: "Abebe Kebede" -> "Abebe K."
 */
export function maskName(name) {
  if (!name || typeof name !== "string") return "";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) {
    return parts[0].length > 2
      ? parts[0][0] + "*".repeat(Math.min(parts[0].length - 2, 4)) + parts[0].slice(-1)
      : parts[0];
  }
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

/**
 * Masks an email address to protect citizen PII.
 * Example: "citizen.applicant@example.com" -> "ci****nt@example.com"
 */
export function maskEmail(email) {
  if (!email || typeof email !== "string") return "";
  const cleaned = email.trim();
  const atIndex = cleaned.indexOf("@");
  if (atIndex <= 0) return "";

  const user = cleaned.slice(0, atIndex);
  const domain = cleaned.slice(atIndex);

  if (user.length <= 2) {
    return `${user[0]}*${domain}`;
  }
  if (user.length <= 4) {
    return `${user[0]}**${user.slice(-1)}${domain}`;
  }
  return `${user.slice(0, 2)}****${user.slice(-2)}${domain}`;
}

/**
 * Formats a VIP ticket application record into the standard API response structure,
 * returning selected services as an array and protecting citizen PII and internal secrets.
 *
 * @param {Object} ticket - Database ticket record
 * @param {Array<Object>} [fallbackServices=[]] - Pre-fetched services if join relation is not yet hydrated
 * @param {Object} [options={}] - Formatting options ({ unmaskedPhone, settings })
 */
export function formatVipApplication(ticket, fallbackServices = [], options = {}) {
  // If ticket_services join relation is present, extract the related services
  let services = [];
  if (Array.isArray(ticket.ticket_services) && ticket.ticket_services.length > 0) {
    services = ticket.ticket_services
      .map((ts) => ts.service)
      .filter(Boolean);
  } else if (fallbackServices && fallbackServices.length > 0) {
    services = fallbackServices;
  } else if (ticket.services) {
    services = [ticket.services];
  }

  const formattedServices = services.map((s) => ({
    id: s.id,
    title: s.title,
    estimatedFee: s.estimatedFee,
    processingDays: s.processingDays,
    isActive: s.isActive,
    provider: s.provider
      ? {
        id: s.provider.id,
        code: s.provider.code,
        name: s.provider.name,
        icon: s.provider.icon,
        floorRoomNumber: s.provider.floorRoomNumber,
      }
      : null,
  }));

  const fee =
    ticket.vipFee !== undefined && ticket.vipFee !== null
      ? ticket.vipFee
      : VIP_CONFIG.DEFAULT_FEE;
  const currency = ticket.currency || VIP_CONFIG.DEFAULT_CURRENCY;

  // Structure walk-in queue details
  // An application reference alone is NOT a confirmed queue position.
  // Physical check-in at the center is required to receive a queue position and queue number.
  const queue = ticket.queueNumber
    ? {
      isQueued: true,
      queueNumber: ticket.queueNumber,
      queueDisplay: `VIP-${String(ticket.queueNumber).padStart(3, "0")}`,
      queueDate: ticket.queueDate,
      checkedInAt: ticket.checkedInAt,
      servedAt: ticket.servedAt || null,
      completedAt: ticket.completedAt || null,
      message: "Customer has physically checked in and is active in the priority walk-in queue.",
    }
    : {
      isQueued: false,
      queueNumber: null,
      queueDisplay: null,
      queueDate: null,
      checkedInAt: null,
      servedAt: null,
      completedAt: null,
      message: "Application reference only. Not yet in queue. Physical check-in at Hawassa MESOB Center is required to join the priority walk-in queue.",
    };

  // Parse capacity reservation status if held in PENDING status
  let capacityReservation = null;
  if (ticket.status === "PENDING" && ticket.paymentRef) {
    try {
      const parsed = JSON.parse(ticket.paymentRef);
      if (parsed && parsed.type === "CAPACITY_RESERVATION") {
        const expiresAt = new Date(parsed.expiresAt);
        const now = new Date();
        const isExpired = expiresAt <= now;
        capacityReservation = {
          hasActiveReservation: !isExpired,
          isExpired,
          reservedAt: parsed.reservedAt,
          expiresAt: parsed.expiresAt,
          expiresInSeconds: isExpired ? 0 : Math.max(0, Math.floor((expiresAt.getTime() - now.getTime()) / 1000)),
          queueDate: parsed.date,
        };
      }
    } catch {
      // not a capacity reservation JSON payload
    }
  }

  const lifecycle = computeTicketLifecycleDetails(
    ticket,
    options.settings || undefined
  );

  return {
    id: ticket.id,
    reference: ticket.ticketCode,
    ticketCode: ticket.ticketCode,
    paymentRef: ticket.paymentRef || null,
    qrCodeUrl: ticket.qrCodeUrl || null,
    status: lifecycle.effectiveTicketStatus,
    ticketStatus: lifecycle.effectiveTicketStatus,
    lifecycleStatus: lifecycle.lifecycleStatus,
    serviceProcessingStatus: ticket.serviceProcessingStatus || "PENDING",
    isServed: lifecycle.lifecycleStatus === "USED" || ticket.serviceProcessingStatus === "COMPLETED",
    isAvailable: lifecycle.isAvailable,
    isExpired: lifecycle.isExpired,
    isCancelled: lifecycle.isCancelled,
    purpose: ticket.purpose,
    serviceCount: formattedServices.length,
    services: formattedServices,
    service: formattedServices[0] || null,
    vipFee: fee,
    currency,
    isFlatFee: true,
    maskedPhone: maskPhoneNumber(ticket.citizenPhone),
    ...(options.unmaskedPhone ? { phone: ticket.citizenPhone } : {}),
    maskedCitizenName: maskName(ticket.citizenName),
    maskedEmail: ticket.email ? maskEmail(ticket.email) : null,
    applicationDate: lifecycle.applicationDate,
    applicationTime: lifecycle.applicationTime,
    validityStartDate: lifecycle.validityStartDate,
    validityStartTime: lifecycle.validityStartTime,
    validityStartEthiopianTime: lifecycle.validityStartEthiopianTime,
    expirationDate: lifecycle.expirationDate,
    expirationTime: lifecycle.expirationTime,
    expirationEthiopianTime: lifecycle.expirationEthiopianTime,
    validFrom: lifecycle.validFrom,
    expiresAt: lifecycle.expiresAt,
    expiredAt: lifecycle.expiredAt,
    queue,
    capacityReservation,
    createdAt: ticket.createdAt,
    updatedAt: ticket.updatedAt,
  };
}

/**
 * Standard Prisma include clause that safely includes join relations
 * when generated client contains `vip_ticket_services`.
 */
export function getTicketQueryInclude() {
  return {
    services: {
      include: {
        provider: true,
      },
    },
    ...(prisma.vip_ticket_services
      ? {
        ticket_services: {
          include: {
            service: {
              include: {
                provider: true,
              },
            },
          },
        },
      }
      : {}),
  };
}

/**
 * POST /api/vip-tickets
 * Customer submits a VIP application with one or more services.
 */
export async function submitVipApplication(req, res) {
  try {
    const { citizenName, citizenPhone, email, purpose, serviceIds, serviceId } =
      req.body || {};

    // ─── 1. Field-level Validations ─────────────────────────────────────────
    if (!citizenName || typeof citizenName !== "string" || !citizenName.trim()) {
      return res.status(400).json({
        error: "Validation failed: 'citizenName' is required.",
      });
    }

    const trimmedCitizenName = citizenName.trim();
    if (trimmedCitizenName.length < 2 || trimmedCitizenName.length > 150) {
      return res.status(400).json({
        error: "Validation failed: 'citizenName' must be between 2 and 150 characters.",
      });
    }

    if (!citizenPhone || typeof citizenPhone !== "string" || !citizenPhone.trim()) {
      return res.status(400).json({
        error: "Validation failed: 'citizenPhone' is required.",
      });
    }

    const normalizedPhone = normalizePhoneNumber(citizenPhone);
    if (!normalizedPhone) {
      return res.status(400).json({
        error: "Validation failed: 'citizenPhone' must be a valid phone number (e.g. 0912345678 or +251912345678).",
      });
    }

    if (!email || typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        error: "Validation failed: 'email' is required.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!EMAIL_REGEX.test(normalizedEmail) || normalizedEmail.length > 254) {
      return res.status(400).json({
        error: "Validation failed: 'email' must be a valid email address.",
      });
    }

    if (!purpose || typeof purpose !== "string" || !purpose.trim()) {
      return res.status(400).json({
        error: "Validation failed: 'purpose' is required.",
      });
    }

    const trimmedPurpose = purpose.trim();
    if (trimmedPurpose.length < 3 || trimmedPurpose.length > 1000) {
      return res.status(400).json({
        error: "Validation failed: 'purpose' must be between 3 and 1000 characters.",
      });
    }

    // ─── 2. Service IDs Resolution & Deduplication ──────────────────────────
    let rawServiceIds = [];
    if (Array.isArray(serviceIds) && serviceIds.length > 0) {
      rawServiceIds = serviceIds;
    } else if (typeof serviceId === "string" && serviceId.trim()) {
      rawServiceIds = [serviceId.trim()];
    } else if (Array.isArray(serviceIds) && serviceIds.length === 0) {
      return res.status(400).json({
        error: "Validation failed: 'serviceIds' array is empty. Please provide at least one service ID (e.g. { serviceIds: ['service-id-1', 'service-id-2'] }).",
      });
    } else {
      return res.status(400).json({
        error: "Validation failed: 'serviceIds' must be a non-empty array of service IDs (e.g. { serviceIds: ['service-id-1', 'service-id-2'] }). Please pass 'serviceIds: string[]' to select services across one or multiple institutions (a single 'serviceId' string is also accepted for backwards compatibility).",
      });
    }

    const uniqueServiceIds = [];
    const seenIds = new Set();
    for (let i = 0; i < rawServiceIds.length; i++) {
      const sId = rawServiceIds[i];
      if (!sId || typeof sId !== "string" || !sId.trim()) {
        return res.status(400).json({
          error: `Validation failed: serviceIds[${i}] must be a non-empty string ID.`,
        });
      }
      const trimmedId = sId.trim();
      if (seenIds.has(trimmedId)) {
        return res.status(400).json({
          error: `Validation failed: Duplicate service ID '${trimmedId}' found in 'serviceIds'. Each service may only be selected once per application.`,
        });
      }
      seenIds.add(trimmedId);
      uniqueServiceIds.push(trimmedId);
    }

    // ─── 3. Service & Institution Verification ─────────────────────────────
    const services = await prisma.service.findMany({
      where: {
        id: { in: uniqueServiceIds },
      },
      include: {
        provider: true,
      },
    });

    if (services.length !== uniqueServiceIds.length) {
      const foundMap = new Set(services.map((s) => s.id));
      const missing = uniqueServiceIds.filter((id) => !foundMap.has(id));
      return res.status(404).json({
        error: `The following requested service(s) do not exist in the catalog: ${missing.join(", ")}.`,
      });
    }

    const serviceMap = new Map(services.map((s) => [s.id, s]));
    const orderedServices = uniqueServiceIds.map((id) => serviceMap.get(id));

    for (const service of orderedServices) {
      const serviceTitle = service.title?.en || service.id;

      if (!service.isActive) {
        return res.status(400).json({
          error: `Service '${serviceTitle}' (${service.id}) is currently inactive and not accepting VIP applications.`,
        });
      }

      if (!service.provider || !service.provider.isActive) {
        const providerName = service.provider?.name?.en || "Unknown";
        return res.status(400).json({
          error: `The institution '${providerName}' providing service '${serviceTitle}' is currently inactive and not accepting VIP applications.`,
        });
      }

      const vipConfig = getVipServiceConfig(service, service.provider);
      if (!vipConfig.vipAvailable) {
        return res.status(400).json({
          error: `Service '${serviceTitle}' (${service.id}) is not eligible for VIP service.`,
        });
      }
    }

    // Ensure new VIP columns/tables exist before querying vip_tickets
    await ensureVipSchemaBootstrapped(prisma);

    // Check for an existing active application from this phone number.

    const phoneSuffix = normalizedPhone.slice(-9);

    const activeApplications = await prisma.vip_tickets.findMany({
      where: {
        status: { in: ["PENDING", "CONFIRMED"] },
        citizenPhone: {
          endsWith: phoneSuffix,
        },
      },
      include: getTicketQueryInclude(),
    });


    const requestedServiceIds = [...uniqueServiceIds].sort();

    const duplicate = activeApplications.find((application) => {
      if (
        !arePhoneNumbersMatching(
          application.citizenPhone,
          normalizedPhone
        )
      ) {
        return false;
      }

      const existingServiceIds = [
        ...new Set([
          ...(application.ticket_services || []).map(
            (item) => item.serviceId
          ),
          ...(application.serviceId ? [application.serviceId] : []),
        ]),
      ].sort();

      return (
        existingServiceIds.length === requestedServiceIds.length &&
        existingServiceIds.every(
          (id, index) => id === requestedServiceIds[index]
        )
      );
    });

    if (duplicate) {
      return res.status(409).json({
        success: false,
        error: "An active VIP application already exists for this phone number and selected services.",
        data: {
          reference: duplicate.ticketCode,
          status: duplicate.status,
        },
      });
    }

    // ─── 4. Authoritative Schedule, Expiration, Quota & Fee Validation ───────
    const now = new Date();
    const vipSettings = await getVipSettings(prisma);
    await enforceExpiredVipTickets(prisma, vipSettings, now);
    const schedule = evaluateVipSchedule(vipSettings, now);

    if (!schedule.isServiceOpen) {
      return res.status(400).json({
        success: false,
        error: schedule.reason || "VIP ticket service is currently closed.",
        schedule: {
          isServiceOpen: false,
          isWorkingDay: schedule.isWorkingDay,
          isWithinOperatingHours: schedule.isWithinOperatingHours,
          isOrderingEnabled: schedule.isOrderingEnabled,
          openTime: schedule.openTime,
          closeTime: schedule.closeTime,
          ethiopianOpenTime: schedule.ethiopianOpenTime,
          ethiopianCloseTime: schedule.ethiopianCloseTime,
          displayWindow: schedule.displayWindow,
          serverTimeUtc: schedule.serverTimeUtc,
        },
      });
    }

    const { vipFee, currency } = calculateVipApplicationFee(orderedServices);

    // ─── 5. Atomic Application Creation with Transaction-Safe Quota Lock ───
    const ticketCode = await getUniqueTicketCode();
    const ticketId = crypto.randomUUID();
    const eatToday = getEatDateTimeParts(now);
    const startOfDay = new Date(`${eatToday.dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${eatToday.dateStr}T23:59:59.999Z`);
    const validityWindow = computeTicketValidityWindow(vipSettings, now);

    const createdTicket = await prisma.$transaction(async (tx) => {
      if (typeof tx.$executeRawUnsafe === "function") {
        await tx.$executeRawUnsafe(
          `SELECT pg_advisory_xact_lock(hashtext($1::text));`,
          `vip_reservation_${eatToday.dateStr}`
        );
      }

      if (typeof tx.vip_tickets?.count === "function") {
        const freshSettings = await getVipSettings(prisma);
        const confirmedOrActiveCount = await tx.vip_tickets.count({
          where: {
            OR: [
              { queueDate: { gte: startOfDay, lte: endOfDay } },
              { slotDate: { gte: startOfDay, lte: endOfDay } },
            ],
            status: { in: ["CONFIRMED", "QUEUED", "SERVING", "USED"] },
          },
        });

        let activeHolds = 0;
        if (typeof tx.vip_tickets.findMany === "function") {
          const pendingHolds = await tx.vip_tickets.findMany({
            where: {
              slotDate: { gte: startOfDay, lte: endOfDay },
              status: "PENDING",
              paymentRef: { not: null },
            },
            select: { id: true, paymentRef: true },
          });
          for (const h of pendingHolds) {
            try {
              const parsed = JSON.parse(h.paymentRef);
              if (
                parsed?.type === "CAPACITY_RESERVATION" &&
                parsed.expiresAt &&
                new Date(parsed.expiresAt).getTime() > now.getTime()
              ) {
                activeHolds++;
              }
            } catch {}
          }
        }

        if (confirmedOrActiveCount + activeHolds >= freshSettings.dailyQuota) {
          const quotaErr = new Error(
            `Daily VIP ticket quota (${freshSettings.dailyQuota}) has been reached for today.`
          );
          quotaErr.statusCode = 503;
          throw quotaErr;
        }
      }

      const ticket = await tx.vip_tickets.create({
        data: {
          id: ticketId,
          ticketCode,
          citizenName: trimmedCitizenName,
          citizenPhone: normalizedPhone,
          email: normalizedEmail,
          serviceId: orderedServices[0].id,
          purpose: trimmedPurpose,
          slotDate: startOfDay,
          slotTime: null,
          validFrom: validityWindow.validFrom,
          expiresAt: validityWindow.expiresAt,
          status: "PENDING",
          serviceProcessingStatus: "PENDING",
          paymentRef: null,
          qrCodeUrl: null,
          vipFee,
          currency,
          createdAt: now,
          updatedAt: now,
        },
      });

      if (tx.vip_ticket_services) {
        for (const s of orderedServices) {
          await tx.vip_ticket_services.create({
            data: {
              id: crypto.randomUUID(),
              ticketId: ticket.id,
              serviceId: s.id,
              createdAt: now,
            },
          });
        }
      }

      return ticket;
    });

    const responseData = formatVipApplication(createdTicket, orderedServices, { settings: vipSettings });

    // Notify all public TV displays and admin dashboards immediately in real-time
    try {
      broadcastQueueUpdate({
        type: "TICKET_CREATED",
        ticketId: createdTicket.id,
        ticketCode: createdTicket.ticketCode,
      });
    } catch (notifyErr) {
      console.warn("[vip-tickets] broadcastQueueUpdate notice:", notifyErr.message);
    }

    return res.status(201).json({
      success: true,
      message: `VIP ticket application for ${orderedServices.length} service(s) submitted successfully. Total flat fee: ${vipFee} ${currency}. Application is pending review.`,
      data: responseData,
    });
  } catch (err) {
    if (err?.statusCode === 503) {
      return res.status(503).json({
        success: false,
        error: err.message,
      });
    }
    console.error("[vip-tickets] submitVipApplication error:", err);
    return res.status(500).json({
      error: "Failed to submit VIP application. Please try again later.",
    });
  }
}

/**
 * POST /api/vip-tickets/track
 *
 * Phase 4: Customer Application Tracking Endpoint.
 *
 * Accepts application reference and registered phone number.
 * Verifies that both reference and phone match the same record.
 * Returns application status, purpose, selected services, flat fee, and appointment info.
 *
 * Security:
 * - Does not return full phone numbers, internal database IDs, or payment secrets.
 * - Uses consistent 404 response for both unknown references and phone mismatches to prevent enumeration.
 */
export async function trackVipApplication(req, res) {
  try {
    const { query, reference, ticketCode, phone, citizenPhone } = req.body || {};

    const rawReference = reference || ticketCode;
    const rawPhone = phone || citizenPhone;
    const hasRefInput = typeof rawReference === "string" && Boolean(rawReference.trim());
    const hasPhoneInput = typeof rawPhone === "string" && Boolean(rawPhone.trim());
    const hasSingleQuery = typeof query === "string" && Boolean(query.trim());

    const vipSettings = await getVipSettings(prisma);
    await enforceExpiredVipTickets(prisma, vipSettings);

    // ─── Case A: Single-field lookup (query, or reference-only, or phone-only) ───
    if (hasSingleQuery || hasRefInput !== hasPhoneInput) {
      const singleInput = (hasSingleQuery ? query : hasRefInput ? rawReference : rawPhone).trim();
      const cleanedNoSep = singleInput.replace(/[\s\-()]/g, "");
      const looksLikePhone =
        !hasRefInput &&
        !/[A-Za-z]/.test(cleanedNoSep) &&
        /^(\+?251|0)[79]\d{8}$/.test(cleanedNoSep);

      if (looksLikePhone || (!hasRefInput && hasPhoneInput)) {
        const normalizedPhone = normalizePhoneNumber(singleInput);
        if (!normalizedPhone) {
          return res.status(400).json({
            error: "Validation failed: enter a valid VIP reference code or Ethiopian phone number (e.g. 0911223344).",
          });
        }
        const suffix = normalizedPhone.slice(-9);
        const candidates = await prisma.vip_tickets.findMany({
          where: {
            citizenPhone: { endsWith: suffix },
          },
          include: getTicketQueryInclude(),
          orderBy: { createdAt: "desc" },
        });
        const phoneMatches = candidates.filter((t) => arePhoneNumbersMatching(t.citizenPhone, normalizedPhone));
        if (phoneMatches.length === 0) {
          return res.status(404).json({
            error: "No VIP application found matching that phone number.",
          });
        }
        const formatted = phoneMatches.map((t) => formatVipApplication(t, [], { settings: vipSettings }));
        return res.status(200).json({
          success: true,
          multipleMatches: formatted.length > 1,
          data: formatted[0],
          matches: formatted,
        });
      }

      // Single-input reference lookup (also falls back to phone if user typed 9+ digits without 0/+251)
      const searchRes = await searchTicketsByReference(prisma, singleInput, {
        include: getTicketQueryInclude(),
        minPartialLength: 4,
      });

      if (searchRes.matches.length > 0) {
        const exactMatch =
          searchRes.matches.find((t) => matchTicketReference(t.ticketCode, singleInput).exact) ||
          (searchRes.matches.length === 1 ? searchRes.matches[0] : null);

        if (!exactMatch && searchRes.matches.length > 1) {
          const formattedMatches = searchRes.matches.map((t) =>
            formatVipApplication(t, [], { settings: vipSettings })
          );
          return res.status(200).json({
            success: true,
            multipleMatches: true,
            message: `Found ${formattedMatches.length} VIP applications matching '${singleInput}'. Select one below or enter more characters.`,
            data: formattedMatches[0],
            matches: formattedMatches,
          });
        }

        return res.status(200).json({
          success: true,
          data: formatVipApplication(exactMatch, [], { settings: vipSettings }),
        });
      }

      // Fallback: check normalized phone if numeric input >= 9 digits
      const fallbackPhone = !/[A-Za-z]/.test(cleanedNoSep) ? normalizePhoneNumber(singleInput) : null;
      if (fallbackPhone) {
        const suffix = fallbackPhone.slice(-9);
        const candidates = await prisma.vip_tickets.findMany({
          where: { citizenPhone: { endsWith: suffix } },
          include: getTicketQueryInclude(),
          orderBy: { createdAt: "desc" },
        });
        const phoneMatches = candidates.filter((t) => arePhoneNumbersMatching(t.citizenPhone, fallbackPhone));
        if (phoneMatches.length > 0) {
          const formatted = phoneMatches.map((t) => formatVipApplication(t, [], { settings: vipSettings }));
          return res.status(200).json({
            success: true,
            multipleMatches: formatted.length > 1,
            data: formatted[0],
            matches: formatted,
          });
        }
      }

      return res.status(404).json({
        error: "No matching VIP application found for that reference code or phone number.",
      });
    }

    // ─── Case B: Strict Dual-Field Lookup (reference + phone) ───
    if (!hasRefInput) {
      return res.status(400).json({
        error: "Validation failed: 'query' or 'reference' is required.",
      });
    }

    if (!hasPhoneInput) {
      return res.status(400).json({
        error: "Validation failed: 'phone' is required.",
      });
    }

    const normalizedPhone = normalizePhoneNumber(rawPhone);
    if (!normalizedPhone) {
      return res.status(400).json({
        error: "Validation failed: 'phone' must be a valid phone number (e.g. 0912345678 or +251912345678).",
      });
    }

    const cleanRef = rawReference.trim();

    // 2. Intelligent normalized lookup (handles case, hyphens, spaces, omitted VIP prefix, and partials)
    const searchRes = await searchTicketsByReference(prisma, cleanRef, {
      include: getTicketQueryInclude(),
      minPartialLength: 4,
    });

    // Restrict matches exclusively to verified registered phone number
    const ownMatches = searchRes.matches.filter((t) =>
      arePhoneNumbersMatching(t.citizenPhone, normalizedPhone)
    );

    // 3. Security: Consistent 404 response for unknown reference or phone mismatch
    if (ownMatches.length === 0) {
      return res.status(404).json({
        error: "No matching VIP application found with the provided reference and phone number.",
      });
    }

    const exactMatch =
      ownMatches.find((t) => matchTicketReference(t.ticketCode, cleanRef).exact) ||
      (ownMatches.length === 1 ? ownMatches[0] : null);

    if (!exactMatch && ownMatches.length > 1) {
      const formattedMatches = ownMatches.map((t) =>
        formatVipApplication(t, [], { settings: vipSettings })
      );
      return res.status(200).json({
        success: true,
        multipleMatches: true,
        message: `Found ${formattedMatches.length} VIP applications matching '${cleanRef}'. Select one below or enter more characters.`,
        data: formattedMatches[0],
        matches: formattedMatches,
      });
    }

    // 4. Return safe tracking details
    return res.status(200).json({
      success: true,
      data: formatVipApplication(exactMatch, [], { settings: vipSettings }),
    });
  } catch (err) {
    console.error("[vip-tickets] trackVipApplication error:", err);
    return res.status(500).json({
      error: "Failed to track VIP application. Please try again later.",
    });
  }
}

/**
 * GET /api/vip-tickets/:id
 * Retrieve a VIP application by primary ID with masked PII.
 */
export async function getVipTicketById(req, res) {
  try {
    const { id } = req.params;

    const ticket = await prisma.vip_tickets.findUnique({
      where: { id },
      include: getTicketQueryInclude(),
    });

    if (!ticket) {
      return res.status(404).json({
        error: `VIP ticket application '${id}' not found.`,
      });
    }

    return res.json({
      success: true,
      data: formatVipApplication(ticket),
    });
  } catch (err) {
    console.error("[vip-tickets] getVipTicketById error:", err);
    return res.status(500).json({
      error: "Failed to retrieve VIP application.",
    });
  }
}

/**
 * GET /api/vip-tickets/reference/:code
 * Retrieve a VIP application by reference / ticketCode with masked PII.
 */
export async function getVipTicketByReference(req, res) {
  try {
    const { code } = req.params;
    const vipSettings = await getVipSettings(prisma);
    await enforceExpiredVipTickets(prisma, vipSettings);

    const searchRes = await searchTicketsByReference(prisma, code, {
      include: getTicketQueryInclude(),
      minPartialLength: 99, // Disallow unauthenticated short-prefix brute force
    });

    const ticket = searchRes.exactMatch;
    if (!ticket || !matchTicketReference(ticket.ticketCode, code).exact) {
      return res.status(404).json({
        error: `VIP ticket application with reference '${code}' not found.`,
      });
    }

    return res.json({
      success: true,
      data: formatVipApplication(ticket, [], { settings: vipSettings }),
    });
  } catch (err) {
    console.error("[vip-tickets] getVipTicketByReference error:", err);
    return res.status(500).json({
      error: "Failed to retrieve VIP application.",
    });
  }
}

/**
 * GET /api/vip-tickets
 * List VIP applications with optional query filters (status, phone, serviceId).
 * Masked PII to protect citizen privacy.
 */
export async function listVipTickets(req, res) {
  try {
    const { status, phone, serviceId, limit = 50, page = 1 } = req.query;

    const ALLOWED_TICKET_STATUSES = new Set([
      "PENDING",
      "CONFIRMED",
      "QUEUED",
      "SERVING",
      "USED",
      "EXPIRED",
      "CANCELLED",
    ]);

    const where = {};
    if (status) {
      const upperStatus = String(status).trim().toUpperCase();
      if (!ALLOWED_TICKET_STATUSES.has(upperStatus)) {
        return res.status(400).json({
          error: `Invalid status filter '${status}'.`,
        });
      }
      where.status = upperStatus;
    }
    if (phone) {
      where.citizenPhone = { contains: phone.trim() };
    }
    if (serviceId) {
      const sId = serviceId.trim();
      if (prisma.vip_ticket_services) {
        where.OR = [
          { serviceId: sId },
          { ticket_services: { some: { serviceId: sId } } },
        ];
      } else {
        where.serviceId = sId;
      }
    }

    const take = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
    const skip = Math.max((parseInt(page, 10) || 1) - 1, 0) * take;

    const [tickets, totalCount] = await Promise.all([
      prisma.vip_tickets.findMany({
        where,
        take,
        skip,
        orderBy: { createdAt: "desc" },
        include: getTicketQueryInclude(),
      }),
      prisma.vip_tickets.count({ where }),
    ]);

    const formatted = tickets.map((t) => formatVipApplication(t));

    return res.json({
      success: true,
      data: formatted,
      meta: {
        total: totalCount,
        page: parseInt(page, 10) || 1,
        limit: take,
        totalPages: Math.ceil(totalCount / take),
      },
    });
  } catch (err) {
    console.error("[vip-tickets] listVipTickets error:", err);
    return res.status(500).json({
      error: "Failed to retrieve VIP applications.",
    });
  }
}
