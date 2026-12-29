import { describe, test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import prisma from "../src/config/db.js";
import {
  _resetVipSettingsCache,
  buildEatDateTime,
  computeTicketLifecycleDetails,
  computeTicketValidityWindow,
  enforceExpiredVipTickets,
  evaluateVipSchedule,
  toEthiopianTimeLabel,
} from "../src/modules/vip-tickets/vip-settings.service.js";
import {
  matchTicketReference,
  normalizeReferenceInput,
  searchTicketsByReference,
} from "../src/modules/vip-tickets/vip-reference.utils.js";
import {
  submitVipApplication,
  trackVipApplication,
  getVipTicketByReference,
} from "../src/modules/vip-tickets/vip-tickets.controller.js";
import {
  _resetPhoneOtpStore,
  getVerifiedPhoneTickets,
  requestPhoneTrackingOtp,
  verifyPhoneTrackingOtp,
} from "../src/modules/vip-tickets/vip-phone-track.controller.js";
import {
  listAdminVipTickets,
  updateAdminVipSettings,
} from "../src/modules/vip-tickets/admin-vip-tickets.controller.js";
import { webhookHandler } from "../src/modules/vip-payments/vip-payments.controller.js";
import { verifyChapaWebhookSignature } from "../src/modules/vip-payments/chapa.client.js";
import { releaseCapacity } from "../src/modules/vip-tickets/vip-queue.controller.js";
import { requireRole } from "../src/middleware/auth.js";

function createMockRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

describe("VIP PWA Schedule, Quota, Expiration, Reference Search & Phone OTP", () => {
  let origTicketCount;
  let origTicketFindMany;
  let origTicketFindFirst;
  let origTicketFindUnique;
  let origTicketUpdateMany;
  let origServiceFindMany;
  let origTransaction;
  let origSettingsDelegate;
  let origOtpDelegate;

  beforeEach(() => {
    _resetVipSettingsCache();
    _resetPhoneOtpStore();
    origTicketCount = prisma.vip_tickets.count;
    origTicketFindMany = prisma.vip_tickets.findMany;
    origTicketFindFirst = prisma.vip_tickets.findFirst;
    origTicketFindUnique = prisma.vip_tickets.findUnique;
    origTicketUpdateMany = prisma.vip_tickets.updateMany;
    origServiceFindMany = prisma.service.findMany;
    origTransaction = prisma.$transaction;
    origSettingsDelegate = prisma.vip_settings;
    origOtpDelegate = prisma.vip_phone_otps;

    // Force offline mocked delegates so tests don't require external Neon network
    prisma.vip_settings = undefined;
    prisma.vip_phone_otps = undefined;
  });

  afterEach(() => {
    _resetVipSettingsCache();
    _resetPhoneOtpStore();
    prisma.vip_tickets.count = origTicketCount;
    prisma.vip_tickets.findMany = origTicketFindMany;
    prisma.vip_tickets.findFirst = origTicketFindFirst;
    prisma.vip_tickets.findUnique = origTicketFindUnique;
    prisma.vip_tickets.updateMany = origTicketUpdateMany;
    prisma.service.findMany = origServiceFindMany;
    prisma.$transaction = origTransaction;
    prisma.vip_settings = origSettingsDelegate;
    prisma.vip_phone_otps = origOtpDelegate;
  });

  test("1. Ethiopian Time Convention & Operating Schedule (Mon-Fri, 08:00-17:00 EAT / 2:00-11:00 LT)", () => {
    assert.equal(toEthiopianTimeLabel("08:00"), "2:00");
    assert.equal(toEthiopianTimeLabel("17:00"), "11:00");
    assert.equal(toEthiopianTimeLabel("12:30"), "6:30");

    const settings = {
      dailyQuota: 30,
      openTime: "08:00",
      closeTime: "17:00",
      workingDays: [1, 2, 3, 4, 5],
      isOrderingEnabled: true,
    };

    // Wednesday 2026-12-30 10:00 EAT (4:00 LT) -> OPEN
    const wedOpen = evaluateVipSchedule(settings, new Date("2026-12-30T10:00:00+03:00"));
    assert.equal(wedOpen.isWorkingDay, true);
    assert.equal(wedOpen.isWithinOperatingHours, true);
    assert.equal(wedOpen.isServiceOpen, true);
    assert.equal(wedOpen.ethiopianOpenTime, "2:00");
    assert.equal(wedOpen.ethiopianCloseTime, "11:00");

    // Wednesday 2026-12-30 07:59 EAT (1:59 LT) -> CLOSED
    const wedEarly = evaluateVipSchedule(settings, new Date("2026-12-30T07:59:00+03:00"));
    assert.equal(wedEarly.isWithinOperatingHours, false);
    assert.equal(wedEarly.isServiceOpen, false);

    // Wednesday 2026-12-30 17:00 EAT (11:00 LT) -> CLOSED
    const wedClosing = evaluateVipSchedule(settings, new Date("2026-12-30T17:00:00+03:00"));
    assert.equal(wedClosing.isWithinOperatingHours, false);
    assert.equal(wedClosing.isServiceOpen, false);

    // Saturday 2026-12-26 10:00 EAT -> CLOSED (weekend)
    const sat = evaluateVipSchedule(settings, new Date("2026-12-26T10:00:00+03:00"));
    assert.equal(sat.isWorkingDay, false);
    assert.equal(sat.isServiceOpen, false);

    // Sunday 2026-12-27 10:00 EAT -> CLOSED (weekend)
    const sun = evaluateVipSchedule(settings, new Date("2026-12-27T10:00:00+03:00"));
    assert.equal(sun.isWorkingDay, false);
    assert.equal(sun.isServiceOpen, false);
  });

  test("2. Ticket Expiration Calculation, Lifecycle Status Mapping, and Backend Auto-Expiration", async () => {
    const settings = {
      dailyQuota: 30,
      openTime: "08:00",
      closeTime: "17:00",
      workingDays: [1, 2, 3, 4, 5],
      isOrderingEnabled: true,
    };

    const issuedAt = new Date("2026-12-30T09:15:00+03:00");
    const window = computeTicketValidityWindow(settings, issuedAt);
    assert.equal(window.validityStartDate, "2026-12-30");
    assert.equal(window.expirationDate, "2026-12-30");
    assert.equal(window.expirationTime, "17:00");

    // Before closing -> AVAILABLE
    const confirmedTicket = {
      ticketCode: "VIP-250880-1FA9",
      status: "CONFIRMED",
      validFrom: window.validFrom,
      expiresAt: window.expiresAt,
      createdAt: issuedAt,
    };
    const lifeBeforeClose = computeTicketLifecycleDetails(
      confirmedTicket,
      settings,
      new Date("2026-12-30T14:00:00+03:00")
    );
    assert.equal(lifeBeforeClose.lifecycleStatus, "AVAILABLE");
    assert.equal(lifeBeforeClose.isAvailable, true);
    assert.equal(lifeBeforeClose.isExpired, false);

    // After closing -> EXPIRED automatically even if DB still says CONFIRMED
    const lifeAfterClose = computeTicketLifecycleDetails(
      confirmedTicket,
      settings,
      new Date("2026-12-30T17:05:00+03:00")
    );
    assert.equal(lifeAfterClose.lifecycleStatus, "EXPIRED");
    assert.equal(lifeAfterClose.effectiveTicketStatus, "EXPIRED");
    assert.equal(lifeAfterClose.isExpired, true);

    // Cancelled remains CANCELLED
    const cancelledLife = computeTicketLifecycleDetails(
      { ...confirmedTicket, status: "CANCELLED" },
      settings,
      new Date("2026-12-30T18:00:00+03:00")
    );
    assert.equal(cancelledLife.lifecycleStatus, "CANCELLED");

    // Backend auto-expiration sweep invokes updateMany -> EXPIRED
    let updateCall = null;
    prisma.vip_tickets.updateMany = async (args) => {
      updateCall = args;
      return { count: 3 };
    };
    const sweepRes = await enforceExpiredVipTickets(
      prisma,
      settings,
      new Date("2026-12-30T17:05:00+03:00")
    );
    assert.equal(sweepRes.expiredCount, 3);
    assert.equal(updateCall.data.status, "EXPIRED");
  });

  test("3. Intelligent Reference Normalization Recognizes Hyphen, Case & Prefix Variations", async () => {
    assert.equal(normalizeReferenceInput("vip-250880-1fa9"), "VIP2508801FA9");
    assert.equal(normalizeReferenceInput(" 250880-1fa9 "), "2508801FA9");

    const stored = "VIP-250880-1FA9";
    for (const variant of [
      "VIP-250880-1FA9",
      "vip-250880-1fa9",
      "VIP2508801FA9",
      "vip2508801fa9",
      "2508801FA9",
      "2508801",
    ]) {
      const m = matchTicketReference(stored, variant);
      assert.equal(m.matched, true, `Variant '${variant}' must match '${stored}'`);
    }

    // Track application end-to-end with missing hyphens & missing VIP prefix
    const mockTickets = [
      {
        id: "t-1",
        ticketCode: "VIP-250880-1FA9",
        citizenName: "Hanna Tesfaye",
        citizenPhone: "+251911223344",
        email: "hanna@example.com",
        purpose: "Trade renewal",
        status: "CONFIRMED",
        vipFee: 1000,
        currency: "ETB",
        validFrom: new Date("2026-12-30T08:30:00+03:00"),
        expiresAt: buildEatDateTime("2026-12-30", "17:00"),
        createdAt: new Date("2026-12-30T08:30:00+03:00"),
        updatedAt: new Date(),
        ticket_services: [],
      },
      {
        id: "t-2",
        ticketCode: "VIP-250880-9BC2",
        citizenName: "Other Citizen",
        citizenPhone: "0999887766",
        email: "other@example.com",
        purpose: "Tax clearance",
        status: "CONFIRMED",
        vipFee: 1000,
        currency: "ETB",
        createdAt: new Date("2026-12-30T09:00:00+03:00"),
        updatedAt: new Date(),
        ticket_services: [],
      },
    ];

    prisma.vip_tickets.updateMany = async () => ({ count: 0 });
    prisma.vip_tickets.findFirst = async () => null;
    prisma.vip_tickets.findMany = async () => mockTickets;

    const searchResult = await searchTicketsByReference(prisma, "2508801fa9");
    assert.equal(searchResult.exactMatch.ticketCode, "VIP-250880-1FA9");

    // Partial prefix "250880" matches both -> customer phone isolates exclusively Hanna's ticket!
    const req = {
      body: {
        reference: "250880",
        phone: "0911223344",
      },
    };
    const res = createMockRes();
    await trackVipApplication(req, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.data.reference, "VIP-250880-1FA9");

    // Without VIP prefix & lowercase
    const req2 = {
      body: {
        reference: "2508801fa9",
        phone: "+251911223344",
      },
    };
    const res2 = createMockRes();
    await trackVipApplication(req2, res2);
    assert.equal(res2.statusCode, 200);
    assert.equal(res2.body.data.reference, "VIP-250880-1FA9");
  });

  test("4. Manager Quota Controls, RBAC Preservation, and Concurrent Quota Enforcement", async () => {
    prisma.vip_tickets.updateMany = async () => ({ count: 0 });
    prisma.vip_tickets.findMany = async () => [];
    prisma.vip_tickets.findFirst = async () => null;
    // Simulate 18 tickets already confirmed today
    prisma.vip_tickets.count = async ({ where }) => {
      if (where?.status?.in?.includes("CONFIRMED")) return 18;
      return 0;
    };

    // Trying to reduce dailyQuota below 18 must fail safely with 400
    const badReq = {
      user: { id: "sa-1", name: "Super Admin", role: "SUPER_ADMIN" },
      body: { dailyQuota: 10 },
    };
    const badRes = createMockRes();
    await updateAdminVipSettings(badReq, badRes);
    assert.equal(badRes.statusCode, 400);
    assert.ok(badRes.body.error.includes("18"));

    // Updating dailyQuota to 45 and open/close times succeeds for SUPER_ADMIN
    const okReq = {
      user: { id: "sa-1", name: "Super Admin", role: "SUPER_ADMIN" },
      body: { dailyQuota: 45, openTime: "08:00", closeTime: "17:00", isOrderingEnabled: true },
    };
    const okRes = createMockRes();
    await updateAdminVipSettings(okReq, okRes);
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.body.settings.dailyQuota, 45);
    assert.equal(okRes.body.metrics.orderedToday, 18);
    assert.equal(okRes.body.metrics.remainingQuota, 27);

    // RBAC middleware keeps STAFF & OPERATOR out of manager-only PATCH settings
    const rbacCheck = requireRole("SUPER_ADMIN");
    for (const deniedRole of ["OPERATOR", "STAFF", "CITIZEN"]) {
      const rRes = createMockRes();
      let nextCalled = false;
      rbacCheck({ user: { role: deniedRole } }, rRes, () => {
        nextCalled = true;
      });
      assert.equal(nextCalled, false);
      assert.equal(rRes.statusCode, 403);
    }

    // Quota exhaustion blocks new submission cleanly with 503
    _resetVipSettingsCache({
      dailyQuota: 2,
      openTime: "00:00",
      closeTime: "23:59",
      workingDays: [0, 1, 2, 3, 4, 5, 6],
      isOrderingEnabled: true,
    });
    prisma.service.findMany = async () => [
      {
        id: "srv-1",
        title: { en: "License" },
        isActive: true,
        provider: { id: "prov-1", code: "MOT", isActive: true, name: { en: "Trade" } },
      },
    ];
    prisma.vip_tickets.findUnique = async () => null;
    prisma.$transaction = async (cb) => {
      const mockTx = {
        vip_tickets: {
          count: async () => 2, // Quota full inside transaction lock
          findMany: async () => [],
          create: async () => {
            throw new Error("Should not reach create when quota is full");
          },
        },
      };
      return cb(mockTx);
    };

    const fullReq = {
      body: {
        citizenName: "Test User",
        citizenPhone: "0911554433",
        email: "test@example.com",
        purpose: "License renewal",
        serviceIds: ["srv-1"],
      },
    };
    const fullRes = createMockRes();
    await submitVipApplication(fullReq, fullRes);
    assert.equal(fullRes.statusCode, 503);
    assert.ok(fullRes.body.error.includes("quota"));
  });

  test("5. Customer Phone Tracking via OTP Supports Multiple Tickets & Reference Filter", async () => {
    const customerTickets = [
      {
        id: "t-avail",
        ticketCode: "VIP-250880-1FA9",
        citizenName: "Dawit Mekonnen",
        citizenPhone: "+251911223344",
        email: "dawit@example.com",
        purpose: "National ID",
        status: "CONFIRMED",
        vipFee: 1000,
        currency: "ETB",
        validFrom: new Date(Date.now() - 1000 * 60 * 30),
        expiresAt: new Date(Date.now() + 1000 * 60 * 120),
        createdAt: new Date(Date.now() - 1000 * 60 * 30),
        updatedAt: new Date(),
        ticket_services: [],
      },
      {
        id: "t-exp",
        ticketCode: "VIP-240100-ABCD",
        citizenName: "Dawit Mekonnen",
        citizenPhone: "0911223344",
        email: "dawit@example.com",
        purpose: "Land Certificate",
        status: "EXPIRED",
        vipFee: 1000,
        currency: "ETB",
        validFrom: new Date("2026-12-28T08:00:00+03:00"),
        expiresAt: new Date("2026-12-28T17:00:00+03:00"),
        expiredAt: new Date("2026-12-28T17:00:05+03:00"),
        createdAt: new Date("2026-12-28T08:00:00+03:00"),
        updatedAt: new Date(),
        ticket_services: [],
      },
    ];

    prisma.vip_tickets.updateMany = async () => ({ count: 0 });
    prisma.vip_tickets.findMany = async () => customerTickets;

    // Step A: Request OTP using local format "0911223344"
    const reqOtpRes = createMockRes();
    await requestPhoneTrackingOtp({ body: { phone: "0911223344" } }, reqOtpRes);
    assert.equal(reqOtpRes.statusCode, 200);
    assert.equal(reqOtpRes.body.otpRequired, true);
    const devOtp = reqOtpRes.body.devOtp;
    assert.ok(/^\d{6}$/.test(devOtp), "Should generate 6-digit OTP");

    // Step B: Wrong OTP fails with 401
    const wrongVerifyRes = createMockRes();
    await verifyPhoneTrackingOtp(
      { body: { phone: "+251911223344", otp: "000000" } },
      wrongVerifyRes
    );
    assert.equal(wrongVerifyRes.statusCode, 401);

    // Step C: Valid OTP succeeds and unlocks both tickets (Ethiopian +251 vs 09 equivalence)
    const validVerifyRes = createMockRes();
    await verifyPhoneTrackingOtp(
      { body: { phone: "+251911223344", otp: devOtp } },
      validVerifyRes
    );
    assert.equal(validVerifyRes.statusCode, 200);
    assert.equal(validVerifyRes.body.verified, true);
    assert.equal(validVerifyRes.body.totalTickets, 2);
    assert.equal(validVerifyRes.body.tickets[0].lifecycleStatus, "AVAILABLE");
    assert.equal(validVerifyRes.body.tickets[1].lifecycleStatus, "EXPIRED");
    assert.ok(validVerifyRes.body.trackingToken);

    // Step D: Authorized GET with normalized reference filter
    const filteredRes = createMockRes();
    await getVerifiedPhoneTickets(
      {
        headers: { authorization: `Bearer ${validVerifyRes.body.trackingToken}` },
        query: { q: "2508801fa9" },
      },
      filteredRes
    );
    assert.equal(filteredRes.statusCode, 200);
    assert.equal(filteredRes.body.totalTickets, 1);
    assert.equal(filteredRes.body.tickets[0].reference, "VIP-250880-1FA9");

    // Step E: Unauthenticated access rejected
    const unauthRes = createMockRes();
    await getVerifiedPhoneTickets({ headers: {}, query: {} }, unauthRes);
    assert.equal(unauthRes.statusCode, 401);
  });

  test("6. Security Hardening: OTP Cooldown, No Partial Unlock, Enum Validation, Phone Proof & Webhook Safety", async () => {
    const ticket = {
      id: "t-sec",
      ticketCode: "VIP-250880-1FA9",
      citizenName: "Security Tester",
      citizenPhone: "+251911223344",
      email: "sec@example.com",
      status: "CONFIRMED",
      createdAt: new Date(),
      updatedAt: new Date(),
      ticket_services: [],
    };
    prisma.vip_tickets.updateMany = async () => ({ count: 0 });
    prisma.vip_tickets.findFirst = async () => null;
    prisma.vip_tickets.findMany = async () => [ticket];

    // A. Partial prefix CANNOT unlock phone tickets via reference fallback
    const partialUnlockRes = createMockRes();
    await verifyPhoneTrackingOtp(
      { body: { phone: "0911223344", reference: "25088" } },
      partialUnlockRes
    );
    assert.equal(partialUnlockRes.statusCode, 401);

    // Non-6-digit OTP rejected with 400
    const badOtpRes = createMockRes();
    await verifyPhoneTrackingOtp(
      { body: { phone: "0911223344", otp: "abc" } },
      badOtpRes
    );
    assert.equal(badOtpRes.statusCode, 400);

    // B. OTP cooldown prevents rapid SMS flooding
    const firstOtp = createMockRes();
    await requestPhoneTrackingOtp({ body: { phone: "0911223344" } }, firstOtp);
    assert.equal(firstOtp.statusCode, 200);
    const secondOtp = createMockRes();
    await requestPhoneTrackingOtp({ body: { phone: "0911223344" } }, secondOtp);
    assert.equal(secondOtp.statusCode, 429);

    // C. Public GET /reference/:code rejects short partial prefixes (prevents brute force scraping)
    const partialRefGet = createMockRes();
    await getVipTicketByReference({ params: { code: "250880" } }, partialRefGet);
    assert.equal(partialRefGet.statusCode, 404);

    // D. Release capacity publicly without phone proof fails with 400
    const noPhoneRelease = createMockRes();
    await releaseCapacity({ params: {}, body: { reference: "VIP-250880-1FA9" } }, noPhoneRelease);
    assert.equal(noPhoneRelease.statusCode, 400);

    // E. Invalid admin enum filters return clean 400 instead of Prisma 500
    const badLifecycleRes = createMockRes();
    await listAdminVipTickets(
      { user: { role: "SUPER_ADMIN" }, query: { lifecycleStatus: "HACKED_STATE" } },
      badLifecycleRes
    );
    assert.equal(badLifecycleRes.statusCode, 400);

    const badTicketStatusRes = createMockRes();
    await listAdminVipTickets(
      { user: { role: "SUPER_ADMIN" }, query: { ticketStatus: "DROP_TABLE" } },
      badTicketStatusRes
    );
    assert.equal(badTicketStatusRes.statusCode, 400);

    // F. Malformed Chapa webhook without reference (when signature check passes in mock/secret) must not throw ReferenceError
    const origKey = process.env.CHAPA_SECRET_KEY;
    process.env.CHAPA_SECRET_KEY = "test_chapa_secret_key";
    try {
      const crypto = await import("node:crypto");
      const rawBody = Buffer.from(JSON.stringify({ event: "charge.unknown" }));
      const sig = crypto.default.createHmac("sha256", "test_chapa_secret_key").update(rawBody).digest("hex");
      assert.equal(verifyChapaWebhookSignature(rawBody, sig), true);

      const whRes = createMockRes();
      await webhookHandler({ headers: { "x-chapa-signature": sig }, rawBody, body: { event: "charge.unknown" } }, whRes);
      assert.equal(whRes.statusCode, 200);
      assert.equal(whRes.body.received, true);
    } finally {
      if (origKey === undefined) delete process.env.CHAPA_SECRET_KEY;
      else process.env.CHAPA_SECRET_KEY = origKey;
    }
  });
});
