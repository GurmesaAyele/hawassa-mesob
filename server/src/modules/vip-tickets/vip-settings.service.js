import prisma from "../../config/db.js";
import {
  VIP_SCHEDULE_CONFIG,
  formatLocalDate,
} from "../institutions/vip-schedule.config.js";
import { broadcastQueueUpdate } from "../vip-dashboard/realtime.js";

export const VIP_TIMEZONE = VIP_SCHEDULE_CONFIG.TIMEZONE || "Africa/Addis_Ababa";

export const DEFAULT_VIP_SETTINGS = Object.freeze({
  id: "default",
  dailyQuota: parseInt(process.env.VIP_DAILY_CAPACITY, 10) || 30,
  openTime: process.env.VIP_QUEUE_OPEN_TIME || "08:00", // 2:00 Ethiopian Local Time
  closeTime: process.env.VIP_QUEUE_CLOSE_TIME || "17:00", // 11:00 Ethiopian Local Time
  workingDays: [1, 2, 3, 4, 5], // Monday - Friday
  isOrderingEnabled: true,
  disabledReason: null,
  updatedById: null,
  updatedByName: null,
  updatedAt: null,
});

// In-memory store synced with PostgreSQL vip_settings (fallback if migration not yet applied)
let cachedSettings = { ...DEFAULT_VIP_SETTINGS };
let schemaBootstrapPromise = null;

export function _resetVipSettingsCache(overrides = null) {
  cachedSettings = overrides
    ? { ...DEFAULT_VIP_SETTINGS, ...overrides }
    : { ...DEFAULT_VIP_SETTINGS };
}

/**
 * Idempotently ensures required VIP PWA & Gallery database schema objects exist in PostgreSQL
 * even when deployment starts directly via `node server.js` without `prisma migrate deploy`.
 */
export async function ensureVipSchemaBootstrapped(client = prisma) {
  if (
    !client ||
    typeof client.$executeRawUnsafe !== "function" ||
    !process.env.DATABASE_URL
  ) {
    return false;
  }

  if (!schemaBootstrapPromise) {
    schemaBootstrapPromise = (async () => {
      const statements = [
        `ALTER TYPE "TicketStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';`,
        `ALTER TABLE "vip_tickets" ADD COLUMN IF NOT EXISTS "validFrom" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3), ADD COLUMN IF NOT EXISTS "expiredAt" TIMESTAMP(3);`,
        `CREATE INDEX IF NOT EXISTS "vip_tickets_expiresAt_status_idx" ON "vip_tickets"("expiresAt", "status");`,
        `CREATE TABLE IF NOT EXISTS "vip_settings" (
          "id" TEXT NOT NULL DEFAULT 'default',
          "dailyQuota" INTEGER NOT NULL DEFAULT 30,
          "openTime" TEXT NOT NULL DEFAULT '08:00',
          "closeTime" TEXT NOT NULL DEFAULT '17:00',
          "workingDays" INTEGER[] NOT NULL DEFAULT ARRAY[1, 2, 3, 4, 5]::INTEGER[],
          "isOrderingEnabled" BOOLEAN NOT NULL DEFAULT true,
          "disabledReason" TEXT,
          "updatedById" TEXT,
          "updatedByName" TEXT,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "vip_settings_pkey" PRIMARY KEY ("id")
        );`,
        `INSERT INTO "vip_settings" ("id", "dailyQuota", "openTime", "closeTime", "workingDays", "isOrderingEnabled")
         VALUES ('default', 30, '08:00', '17:00', ARRAY[1, 2, 3, 4, 5]::INTEGER[], true)
         ON CONFLICT ("id") DO NOTHING;`,
        `CREATE TABLE IF NOT EXISTS "vip_phone_otps" (
          "id" TEXT NOT NULL,
          "normalizedPhone" TEXT NOT NULL,
          "codeHash" TEXT NOT NULL,
          "attempts" INTEGER NOT NULL DEFAULT 0,
          "expiresAt" TIMESTAMP(3) NOT NULL,
          "verifiedAt" TIMESTAMP(3),
          "sessionTokenHash" TEXT,
          "sessionExpiresAt" TIMESTAMP(3),
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "vip_phone_otps_pkey" PRIMARY KEY ("id")
        );`,
        `CREATE INDEX IF NOT EXISTS "vip_phone_otps_normalizedPhone_idx" ON "vip_phone_otps"("normalizedPhone");`,
        `CREATE INDEX IF NOT EXISTS "vip_phone_otps_sessionTokenHash_idx" ON "vip_phone_otps"("sessionTokenHash");`,
        `CREATE INDEX IF NOT EXISTS "vip_phone_otps_expiresAt_idx" ON "vip_phone_otps"("expiresAt");`,
        `CREATE TABLE IF NOT EXISTS "gallery_images" (
          "id" TEXT NOT NULL,
          "title" JSONB,
          "caption" JSONB,
          "imageUrl" TEXT NOT NULL,
          "category" TEXT NOT NULL DEFAULT 'center',
          "displayOrder" INTEGER NOT NULL DEFAULT 0,
          "isActive" BOOLEAN NOT NULL DEFAULT true,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "gallery_images_pkey" PRIMARY KEY ("id")
        );`,
        `CREATE INDEX IF NOT EXISTS "gallery_images_isActive_displayOrder_idx" ON "gallery_images"("isActive", "displayOrder");`,
      ];

      for (const sql of statements) {
        try {
          await client.$executeRawUnsafe(sql);
        } catch (err) {
          console.warn("[vip-schema] DDL statement notice:", err?.message || err);
        }
      }
      return true;
    })().catch((err) => {
      schemaBootstrapPromise = null;
      console.warn("[vip-schema] bootstrap error:", err?.message || err);
      return false;
    });
  }

  return schemaBootstrapPromise;
}

/**
 * Converts a 24h EAT "HH:MM" time (Africa/Addis_Ababa) to Ethiopian 12-hour clock display.
 * Mesob Center convention:
 *   08:00 EAT -> 2:00 (Morning)
 *   17:00 EAT -> 11:00 (Afternoon)
 *
 * @param {string} hhmm24
 * @returns {string}
 */
export function toEthiopianTimeLabel(hhmm24) {
  if (!hhmm24 || typeof hhmm24 !== "string" || !hhmm24.includes(":")) return "";
  const [hStr, mStr] = hhmm24.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return hhmm24;
  // Ethiopian day starts at 06:00 EAT (= 12:00 / 0:00 Ethiopian time)
  const ethHour = ((h - 6 + 24) % 12) || 12;
  return `${ethHour}:${String(m).padStart(2, "0")}`;
}

/**
 * Validates "HH:MM" 24-hour time string.
 */
export function isValidTimeHHMM(str) {
  if (typeof str !== "string") return false;
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(str.trim());
}

/**
 * Parses "HH:MM" into minutes since 00:00.
 */
export function parseTimeToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
}

/**
 * Extracts exact local date/time parts in Africa/Addis_Ababa without local OS timezone skew.
 */
export function getEatDateTimeParts(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: VIP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(d);

  const map = {};
  for (const p of parts) {
    if (p.type !== "literal") map[p.type] = p.value;
  }

  const hourNum = Number(map.hour === "24" ? "0" : map.hour);
  const minuteNum = Number(map.minute);
  const secondNum = Number(map.second);
  const dateStr = `${map.year}-${map.month}-${map.day}`;

  // Determine day of week cleanly using UTC noon on that local date
  const [y, m, day] = dateStr.split("-").map(Number);
  const dayOfWeek = new Date(Date.UTC(y, m - 1, day, 12, 0, 0)).getUTCDay();
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const timeStr = `${String(hourNum).padStart(2, "0")}:${String(minuteNum).padStart(2, "0")}`;

  return {
    dateStr,
    timeStr,
    ethiopianTimeStr: toEthiopianTimeLabel(timeStr),
    hour: hourNum,
    minute: minuteNum,
    second: secondNum,
    totalMinutes: hourNum * 60 + minuteNum,
    dayOfWeek,
    dayName: dayNames[dayOfWeek],
  };
}

/**
 * Converts a local EAT date ("YYYY-MM-DD") and time ("HH:MM") to an exact UTC Date instance.
 * Ethiopia (Africa/Addis_Ababa) is fixed UTC+3 year-round (no DST).
 */
export function buildEatDateTime(dateStr, timeHHMM) {
  return new Date(`${dateStr}T${timeHHMM}:00+03:00`);
}

function normalizeSettingsRow(row) {
  if (!row) return { ...cachedSettings };
  return {
    id: row.id || "default",
    dailyQuota: Number.isInteger(row.dailyQuota) && row.dailyQuota > 0
      ? row.dailyQuota
      : DEFAULT_VIP_SETTINGS.dailyQuota,
    openTime: isValidTimeHHMM(row.openTime) ? row.openTime : DEFAULT_VIP_SETTINGS.openTime,
    closeTime: isValidTimeHHMM(row.closeTime) ? row.closeTime : DEFAULT_VIP_SETTINGS.closeTime,
    workingDays: Array.isArray(row.workingDays) && row.workingDays.length > 0
      ? row.workingDays.map(Number).filter((d) => d >= 0 && d <= 6)
      : [...DEFAULT_VIP_SETTINGS.workingDays],
    isOrderingEnabled: typeof row.isOrderingEnabled === "boolean" ? row.isOrderingEnabled : true,
    disabledReason: row.disabledReason || null,
    updatedById: row.updatedById || null,
    updatedByName: row.updatedByName || null,
    updatedAt: row.updatedAt ? new Date(row.updatedAt).toISOString() : null,
  };
}

/**
 * Loads active manager-controlled VIP settings from PostgreSQL (with automatic table/row bootstrap fallback).
 */
export async function getVipSettings(txOrPrisma = prisma) {
  try {
    await ensureVipSchemaBootstrapped(prisma);

    // Never run speculative vip_settings lookups inside an active PostgreSQL $transaction client
    const readClient =
      txOrPrisma && txOrPrisma !== prisma && typeof txOrPrisma.$executeRawUnsafe === "function"
        ? prisma
        : txOrPrisma || prisma;

    if (readClient.vip_settings) {
      const existing = await readClient.vip_settings.findUnique({
        where: { id: "default" },
      });
      if (existing) {
        cachedSettings = normalizeSettingsRow(existing);
        return cachedSettings;
      }

      const created = await readClient.vip_settings.upsert({
        where: { id: "default" },
        update: {},
        create: {
          id: "default",
          dailyQuota: cachedSettings.dailyQuota,
          openTime: cachedSettings.openTime,
          closeTime: cachedSettings.closeTime,
          workingDays: cachedSettings.workingDays,
          isOrderingEnabled: cachedSettings.isOrderingEnabled,
          disabledReason: cachedSettings.disabledReason,
        },
      });
      cachedSettings = normalizeSettingsRow(created);
      return cachedSettings;
    }
  } catch (err) {
    // Graceful fallback if table hasn't been migrated yet or mock client omits vip_settings
    if (err?.message && !err.message.includes("vip_settings")) {
      console.warn("[vip-settings] DB lookup fallback:", err.message);
    }
  }
  return { ...cachedSettings };
}

/**
 * Persists manager updates to VIP daily quota, operating hours, working days, or disable flag.
 */
export async function saveVipSettings(nextPartial, adminUser = null) {
  const current = await getVipSettings(prisma);
  const merged = normalizeSettingsRow({
    ...current,
    ...nextPartial,
    id: "default",
    updatedById: adminUser?.id || current.updatedById,
    updatedByName: adminUser?.name || adminUser?.email || current.updatedByName,
    updatedAt: new Date(),
  });

  cachedSettings = merged;

  try {
    if (prisma.vip_settings) {
      const saved = await prisma.vip_settings.upsert({
        where: { id: "default" },
        update: {
          dailyQuota: merged.dailyQuota,
          openTime: merged.openTime,
          closeTime: merged.closeTime,
          workingDays: merged.workingDays,
          isOrderingEnabled: merged.isOrderingEnabled,
          disabledReason: merged.disabledReason,
          updatedById: merged.updatedById,
          updatedByName: merged.updatedByName,
        },
        create: {
          id: "default",
          dailyQuota: merged.dailyQuota,
          openTime: merged.openTime,
          closeTime: merged.closeTime,
          workingDays: merged.workingDays,
          isOrderingEnabled: merged.isOrderingEnabled,
          disabledReason: merged.disabledReason,
          updatedById: merged.updatedById,
          updatedByName: merged.updatedByName,
        },
      });
      cachedSettings = normalizeSettingsRow(saved);
    }
  } catch (err) {
    console.warn("[vip-settings] DB persist fallback (in-memory updated):", err.message);
  }

  return { ...cachedSettings };
}

/**
 * Evaluates authoritative schedule availability using server time in Africa/Addis_Ababa.
 *
 * @param {object} settings
 * @param {Date} [nowDate]
 */
export function evaluateVipSchedule(settings = DEFAULT_VIP_SETTINGS, nowDate = new Date()) {
  const eatNow = getEatDateTimeParts(nowDate);
  const workingDays = Array.isArray(settings.workingDays) && settings.workingDays.length > 0
    ? settings.workingDays
    : [1, 2, 3, 4, 5];

  const isHoliday = VIP_SCHEDULE_CONFIG.HOLIDAYS.includes(eatNow.dateStr);
  const isWorkingDay = !isHoliday && workingDays.includes(eatNow.dayOfWeek);

  const openTime = settings.openTime || "08:00";
  const closeTime = settings.closeTime || "17:00";
  const openTotal = parseTimeToMinutes(openTime);
  const closeTotal = parseTimeToMinutes(closeTime);
  const isWithinHours = eatNow.totalMinutes >= openTotal && eatNow.totalMinutes < closeTotal;

  const isOrderingEnabled = settings.isOrderingEnabled !== false;
  const ethOpen = toEthiopianTimeLabel(openTime);
  const ethClose = toEthiopianTimeLabel(closeTime);

  let reason = null;
  if (!isOrderingEnabled) {
    reason = settings.disabledReason?.trim()
      ? `VIP ticket ordering is temporarily paused: ${settings.disabledReason.trim()}`
      : "VIP ticket ordering is temporarily paused by center management.";
  } else if (isHoliday) {
    reason = `VIP service is closed today (${eatNow.dateStr}) for an official public holiday.`;
  } else if (!isWorkingDay) {
    reason = `VIP service operates Monday to Friday only. Today is ${eatNow.dayName}.`;
  } else if (eatNow.totalMinutes < openTotal) {
    reason = `VIP service opens at ${ethOpen} local time (${openTime} EAT). Current time: ${eatNow.ethiopianTimeStr} (${eatNow.timeStr} EAT).`;
  } else if (eatNow.totalMinutes >= closeTotal) {
    reason = `VIP service closed for today at ${ethClose} local time (${closeTime} EAT). Operating hours: Mon–Fri, ${ethOpen}–${ethClose} LT (${openTime}–${closeTime} EAT).`;
  }

  return {
    serverTimeUtc: nowDate.toISOString(),
    timezone: VIP_TIMEZONE,
    todayStr: eatNow.dateStr,
    dayOfWeek: eatNow.dayOfWeek,
    dayName: eatNow.dayName,
    currentTime: eatNow.timeStr,
    ethiopianCurrentTime: eatNow.ethiopianTimeStr,
    openTime,
    closeTime,
    ethiopianOpenTime: ethOpen,
    ethiopianCloseTime: ethClose,
    displayWindow: `${ethOpen} – ${ethClose} LT (${openTime} – ${closeTime} EAT)`,
    workingDays,
    isWorkingDay,
    isHoliday,
    isWithinOperatingHours: isWithinHours,
    isOrderingEnabled,
    disabledReason: settings.disabledReason || null,
    isServiceOpen: isOrderingEnabled && isWorkingDay && isWithinHours,
    reason,
    todayValidityStart: buildEatDateTime(eatNow.dateStr, openTime),
    todayExpirationAt: buildEatDateTime(eatNow.dateStr, closeTime),
  };
}

/**
 * Computes validity window timestamps for a VIP ticket issued now.
 */
export function computeTicketValidityWindow(settings = DEFAULT_VIP_SETTINGS, nowDate = new Date()) {
  const eatNow = getEatDateTimeParts(nowDate);
  const openTime = settings.openTime || "08:00";
  const closeTime = settings.closeTime || "17:00";
  const validFrom = nowDate;
  const expiresAt = buildEatDateTime(eatNow.dateStr, closeTime);

  return {
    validFrom,
    expiresAt,
    validityStartDate: eatNow.dateStr,
    validityStartTime: openTime,
    expirationDate: eatNow.dateStr,
    expirationTime: closeTime,
  };
}

/**
 * Resolves explicit validity, expiration fields, and unified lifecycle status
 * ("AVAILABLE", "EXPIRED", "CANCELLED", "USED", "PENDING") for any VIP ticket.
 */
export function computeTicketLifecycleDetails(ticket, settings = DEFAULT_VIP_SETTINGS, nowDate = new Date()) {
  const openTime = settings.openTime || "08:00";
  const closeTime = settings.closeTime || "17:00";

  const anchorDate = ticket.validFrom || ticket.slotDate || ticket.queueDate || ticket.createdAt || nowDate;
  const anchorEat = getEatDateTimeParts(anchorDate);
  const validityStartDate = anchorEat.dateStr;
  const validFromDateObj = ticket.validFrom ? new Date(ticket.validFrom) : new Date(anchorDate);
  const validFromEat = getEatDateTimeParts(validFromDateObj);

  const expiresAtDateObj = ticket.expiresAt
    ? new Date(ticket.expiresAt)
    : buildEatDateTime(validityStartDate, closeTime);
  const expiresEat = getEatDateTimeParts(expiresAtDateObj);
  const createdEat = getEatDateTimeParts(ticket.createdAt || nowDate);

  const isPastExpiration = expiresAtDateObj.getTime() <= nowDate.getTime();
  let lifecycleStatus = "PENDING";
  let effectiveTicketStatus = ticket.status;

  if (ticket.status === "CANCELLED") {
    lifecycleStatus = "CANCELLED";
  } else if (ticket.status === "EXPIRED") {
    lifecycleStatus = "EXPIRED";
  } else if (ticket.status === "USED") {
    lifecycleStatus = "USED";
  } else if (isPastExpiration && ["PENDING", "CONFIRMED", "QUEUED"].includes(ticket.status)) {
    lifecycleStatus = "EXPIRED";
    effectiveTicketStatus = "EXPIRED";
  } else if (["CONFIRMED", "QUEUED", "SERVING"].includes(ticket.status)) {
    lifecycleStatus = "AVAILABLE";
  } else if (ticket.status === "PENDING") {
    lifecycleStatus = "PENDING";
  }

  return {
    effectiveTicketStatus,
    lifecycleStatus,
    isExpired: lifecycleStatus === "EXPIRED",
    isAvailable: lifecycleStatus === "AVAILABLE",
    isCancelled: lifecycleStatus === "CANCELLED",
    applicationDate: createdEat.dateStr,
    applicationTime: createdEat.timeStr,
    validityStartDate,
    validityStartTime: validFromEat.timeStr || openTime,
    validityStartEthiopianTime: toEthiopianTimeLabel(validFromEat.timeStr || openTime),
    expirationDate: expiresEat.dateStr,
    expirationTime: expiresEat.timeStr || closeTime,
    expirationEthiopianTime: toEthiopianTimeLabel(expiresEat.timeStr || closeTime),
    validFrom: validFromDateObj.toISOString(),
    expiresAt: expiresAtDateObj.toISOString(),
    expiredAt: ticket.expiredAt ? new Date(ticket.expiredAt).toISOString() : (lifecycleStatus === "EXPIRED" ? expiresAtDateObj.toISOString() : null),
  };
}

/**
 * Backend-enforced automatic ticket expiration.
 * Transitions tickets whose validity period has ended to EXPIRED while preserving historical records.
 *
 * @param {object} txOrPrisma
 * @param {object|null} settingsOverride
 * @param {Date} nowDate
 * @returns {Promise<{ expiredCount: number }>}
 */
export async function enforceExpiredVipTickets(txOrPrisma = prisma, settingsOverride = null, nowDate = new Date()) {
  try {
    if (!txOrPrisma?.vip_tickets?.updateMany) {
      return { expiredCount: 0 };
    }

    const settings = settingsOverride || (await getVipSettings(txOrPrisma));
    const eatNow = getEatDateTimeParts(nowDate);
    const todayStart = new Date(`${eatNow.dateStr}T00:00:00.000Z`);
    const todayClose = buildEatDateTime(eatNow.dateStr, settings.closeTime || "17:00");
    const isPastTodayClose = nowDate.getTime() >= todayClose.getTime();

    // Build conditions for tickets whose validity ended:
    // 1. Explicit expiresAt <= nowDate
    // 2. Or legacy tickets without expiresAt from earlier days (slotDate/createdAt < todayStart)
    // 3. Or today's uncompleted tickets without expiresAt if current server time >= closeTime
    const expirationConditions = [
      { expiresAt: { lte: nowDate } },
      {
        AND: [
          { expiresAt: null },
          {
            OR: [
              { slotDate: { lt: todayStart } },
              {
                AND: [
                  { slotDate: null },
                  { queueDate: { lt: todayStart } },
                ],
              },
              {
                AND: [
                  { slotDate: null },
                  { queueDate: null },
                  { createdAt: { lt: buildEatDateTime(eatNow.dateStr, "00:00") } },
                ],
              },
            ],
          },
        ],
      },
    ];

    if (isPastTodayClose) {
      expirationConditions.push({
        expiresAt: null,
      });
    }

    const res = await txOrPrisma.vip_tickets.updateMany({
      where: {
        status: { in: ["PENDING", "CONFIRMED", "QUEUED"] },
        OR: expirationConditions,
      },
      data: {
        status: "EXPIRED",
        expiredAt: nowDate,
        updatedAt: nowDate,
      },
    });

    const expiredCount = res?.count || 0;
    if (expiredCount > 0) {
      try {
        broadcastQueueUpdate({
          type: "TICKETS_EXPIRED",
          expiredCount,
        });
      } catch {
        // Ignore notification errors inside background sweep
      }
    }
    return { expiredCount };
  } catch (err) {
    // Handle case where EXPIRED enum / column isn't pushed to DB yet
    if (err?.message && !err.message.includes("EXPIRED")) {
      console.warn("[vip-expiration] enforcement notice:", err.message);
    }
    return { expiredCount: 0 };
  }
}

export function startVipExpirationScheduler(intervalMs = 60000) {
  const timer = setInterval(() => {
    enforceExpiredVipTickets(prisma).catch(() => {});
  }, intervalMs);
  if (typeof timer.unref === "function") {
    timer.unref();
  }
  return timer;
}
