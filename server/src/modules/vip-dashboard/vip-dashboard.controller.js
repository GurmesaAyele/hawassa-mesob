import prisma from "../../config/db.js";
import {
  VIP_QUEUE_CONFIG,
  isQueueWithinOperatingHours,
  isTodayWorkingDay,
} from "../vip-tickets/vip-queue.config.js";
import {
  getTodayCapacityMetrics,
  getQueueProgressStatus,
  calculateEmpiricalWaitingTime,
  getTodayDateRange,
} from "../vip-tickets/vip-queue.controller.js";
import { VIP_CONFIG } from "../institutions/vip.config.js";
import {
  enforceExpiredVipTickets,
  evaluateVipSchedule,
  getVipSettings,
} from "../vip-tickets/vip-settings.service.js";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ALLOWED_LOCALES = ["en", "am", "sid"];

function localize(jsonField, locale = "en") {
  if (!jsonField || typeof jsonField !== "object") return jsonField ?? "";
  return jsonField[locale] ?? jsonField["en"] ?? Object.values(jsonField)[0] ?? "";
}

function localizeArray(arr, locale = "en") {
  if (!Array.isArray(arr)) return [];
  return arr.map((item) =>
    typeof item === "object" && item !== null ? localize(item, locale) : item
  );
}

const HUMAN_OFFICER_TITLES = {
  ETHIO_POST: "Postal Service Officer",
  HAWASSA_LAND: "Land Admin Officer",
  HAWASSA_REVENUE: "Revenue & Tax Officer",
  HAWASSA_TRADE: "Trade & Industry Officer",
  ICS: "Immigration Desk Officer",
  JUSTICE_DEPT: "Justice & Legal Officer",
  LABOR_AND_SKILLS: "Labor & Skills Officer",
  SIDAMA_BANK: "Sidama Bank Officer",
  URBAN_DEV_CONSTRUCTION: "Urban Development Officer",
  EEU: "Electric Utility Officer",
  NATIONAL_ID_PROGRAM: "National ID Officer",
  ETHIO_TELECOM: "Telecom Services Officer",
  CBE: "Commercial Banking Officer",
};

function formatCleanStaffName(rawNameOrCode) {
  if (!rawNameOrCode) return "Desk Officer";
  const str = String(rawNameOrCode).trim();
  const code = str.replace(/\s+Desk\s+Officer$/i, "").trim().toUpperCase();
  if (HUMAN_OFFICER_TITLES[code]) {
    return HUMAN_OFFICER_TITLES[code];
  }
  if (!str.includes("_")) {
    return str;
  }
  return str
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function resolveLocale(req) {
  const loc = req.query?.locale || "en";
  return ALLOWED_LOCALES.includes(loc) ? loc : "en";
}

// ─── Controller Functions ─────────────────────────────────────────────────────

/**
 * GET /api/vip-dashboard
 *
 * Centralized Public VIP Dashboard Data API.
 * Provides a consolidated, public-safe view of:
 * - Center operational status & hours
 * - Real-time walk-in priority queue monitor (now serving & next in queue)
 * - Daily capacity & availability
 * - Safe aggregate ticket counts
 * - Participating institutions & locations
 * - VIP-eligible services & requirements
 *
 * Security: Strict DTO serialization. NEVER exposes citizen PII, payment secrets,
 * internal database IDs, QR data, or private ticket codes.
 */
export async function getPublicVipDashboard(req, res) {
  try {
    const locale = resolveLocale(req);
    const settings = await getVipSettings(prisma);
    await enforceExpiredVipTickets(prisma, settings);
    const schedule = evaluateVipSchedule(settings);

    // 1. Fetch real-time queue metrics and progress
    const metrics = await getTodayCapacityMetrics(prisma);
    const progress = await getQueueProgressStatus(metrics, prisma);

    // 2. Fetch currently serving & upcoming queued tickets (Strictly anonymized display numbers & desk info)
    const [servingTickets, queuedTickets] = await Promise.all([
      prisma.vip_tickets.findMany({
        where: {
          queueDate: { gte: metrics.startOfDay, lte: metrics.endOfDay },
          status: "SERVING",
        },
        orderBy: { queueNumber: "asc" },
        take: 4,
        select: {
          queueNumber: true,
          servedAt: true,
          purpose: true,
          services: {
            select: {
              title: true,
              provider: {
                select: {
                  code: true,
                  name: true,
                  floorRoomNumber: true,
                },
              },
            },
          },
          ticket_services: {
            take: 1,
            select: {
              service: {
                select: {
                  title: true,
                  provider: {
                    select: {
                      code: true,
                      name: true,
                      floorRoomNumber: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
      prisma.vip_tickets.findMany({
        where: {
          queueDate: { gte: metrics.startOfDay, lte: metrics.endOfDay },
          status: "QUEUED",
        },
        orderBy: { queueNumber: "asc" },
        take: 8,
        select: {
          queueNumber: true,
          checkedInAt: true,
          purpose: true,
          services: {
            select: {
              title: true,
              provider: {
                select: {
                  code: true,
                  name: true,
                  floorRoomNumber: true,
                },
              },
            },
          },
          ticket_services: {
            take: 1,
            select: {
              service: {
                select: {
                  title: true,
                  provider: {
                    select: {
                      code: true,
                      name: true,
                      floorRoomNumber: true,
                    },
                  },
                },
              },
            },
          },
        },
      }),
    ]);

    const formatQueueItem = (t, defaultStatus = "QUEUED") => {
      if (!t) return null;
      const s = t.ticket_services?.[0]?.service || t.services;
      const provider = s?.provider;
      const title = s ? localize(s.title, locale) : t.purpose || "VIP Priority Service";
      const instName = provider ? localize(provider.name, locale) : null;
      return {
        queueNumber: t.queueNumber,
        queueDisplay: `VIP-${String(t.queueNumber).padStart(3, "0")}`,
        serviceTitle: title,
        institutionName: instName,
        floorRoomNumber: provider?.floorRoomNumber || null,
        counterDisplay: provider?.floorRoomNumber ? `Desk ${provider.floorRoomNumber}` : "Main Service Hall",
        servedAt: t.servedAt || null,
        status: defaultStatus,
      };
    };

    const servingTicket = servingTickets[0] || null;
    const nextTicket = queuedTickets[0] || null;

    // 3. Empirical waiting-time calculation
    const { waitingTime, waitingTimeInfo } = await calculateEmpiricalWaitingTime(
      prisma,
      metrics.startOfDay,
      metrics.endOfDay,
      null,
      null
    );

    // 4. Safe lifetime ticket counts via database aggregation
    const statusGroups = await prisma.vip_tickets.groupBy({
      by: ["status"],
      _count: { id: true },
    });

    const statusCounts = {
      PENDING: 0,
      CONFIRMED: 0,
      QUEUED: 0,
      SERVING: 0,
      USED: 0,
      CANCELLED: 0,
    };

    let totalTickets = 0;
    for (const g of statusGroups) {
      if (statusCounts[g.status] !== undefined) {
        statusCounts[g.status] = g._count.id;
      }
      totalTickets += g._count.id;
    }

    // 5. Active institutions, services, staff officers, and ticket services
    const [institutions, rawServices, staffUsers, activeTicketServices, pendingVipTickets] = await Promise.all([
      prisma.serviceProvider.findMany({
        where: { isActive: true },
        select: {
          id: true,
          code: true,
          name: true,
          icon: true,
          floorRoomNumber: true,
          contactPhone: true,
          isActive: true,
          _count: {
            select: {
              services: { where: { isActive: true } },
            },
          },
        },
        orderBy: { code: "asc" },
      }),
      prisma.service.findMany({
        where: {
          isActive: true,
          provider: { isActive: true },
        },
        select: {
          id: true,
          title: true,
          description: true,
          requirements: true,
          estimatedFee: true,
          processingDays: true,
          isActive: true,
          provider: {
            select: {
              id: true,
              code: true,
              name: true,
              icon: true,
              floorRoomNumber: true,
              contactPhone: true,
            },
          },
        },
        orderBy: [{ provider: { code: "asc" } }, { createdAt: "asc" }],
      }),
      prisma.users.findMany({
        where: { role: { in: ["STAFF", "OPERATOR"] }, isActive: true },
        include: {
          institution: {
            select: {
              id: true,
              code: true,
              name: true,
              icon: true,
              floorRoomNumber: true,
            },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.vip_ticket_services.findMany({
        where: {
          serviceProcessingStatus: { in: ["PENDING", "IN_PROGRESS", "COMPLETED"] },
          ticket: {
            status: { in: ["PENDING", "CONFIRMED", "QUEUED", "SERVING"] },
          },
        },
        include: {
          ticket: {
            select: {
              id: true,
              ticketCode: true,
              queueNumber: true,
              status: true,
              createdAt: true,
            },
          },
          service: {
            include: {
              provider: {
                select: {
                  id: true,
                  code: true,
                  name: true,
                  floorRoomNumber: true,
                },
              },
            },
          },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.vip_tickets.findMany({
        where: {
          serviceProcessingStatus: "PENDING",
          status: { in: ["PENDING", "CONFIRMED", "QUEUED", "SERVING"] },
        },
        select: {
          id: true,
          serviceId: true,
          services: {
            select: {
              providerId: true,
            },
          },
        },
      }),
    ]);

    const nowMs = Date.now();

    // Map each staff member into a live public desk counter
    const staffDeskCounters = staffUsers.map((staff, idx) => {
      const assignedServices = activeTicketServices.filter(
        (ts) => ts.servedById === staff.id || (staff.institutionId && ts.service?.providerId === staff.institutionId)
      );

      // Unique pending tickets requested for this staff/institution
      const pendingTicketIds = new Set();
      for (const ts of assignedServices) {
        if (ts.serviceProcessingStatus === "PENDING" && ts.ticketId) {
          pendingTicketIds.add(ts.ticketId);
        }
      }
      if (staff.institutionId) {
        for (const vt of pendingVipTickets) {
          if (vt.services?.providerId === staff.institutionId) {
            pendingTicketIds.add(vt.id);
          }
        }
      }
      const pendingCount = pendingTicketIds.size;

      // In-progress active tickets
      const inProgressList = assignedServices.filter((ts) => {
        if (ts.serviceProcessingStatus !== "IN_PROGRESS") return false;
        if (!ts.servedAt) return true;
        const ageHours = (nowMs - new Date(ts.servedAt).getTime()) / (1000 * 60 * 60);
        return ageHours <= 8;
      });
      const completedList = assignedServices.filter((ts) => ts.serviceProcessingStatus === "COMPLETED");

      const activeTs = inProgressList[0] || null;
      const servedAt = activeTs?.servedAt || null;
      const rawElapsed = servedAt
        ? Math.max(1, Math.round((nowMs - new Date(servedAt).getTime()) / 60000))
        : 0;
      const elapsedMinutes = Math.min(rawElapsed, 120);

      let totalCompletedMins = 0;
      let validCompletedCount = 0;
      let lastProceedMinutes = null;

      for (const cs of completedList) {
        if (cs.servedAt && cs.completedAt) {
          const dur = Math.max(1, Math.round((new Date(cs.completedAt).getTime() - new Date(cs.servedAt).getTime()) / 60000));
          if (dur <= 180) {
            totalCompletedMins += dur;
            validCompletedCount += 1;
            if (lastProceedMinutes === null) {
              lastProceedMinutes = dur;
            }
          }
        }
      }

      const avgDuration = validCompletedCount > 0 ? Math.round(totalCompletedMins / validCompletedCount) : (lastProceedMinutes || 8);
      const deskNum = String(idx + 1).padStart(2, "0");
      const instName = staff.institution ? localize(staff.institution.name, locale) : "MESOB Center";
      const roomNum = staff.institution?.floorRoomNumber || `Counter ${deskNum}`;

      const staffInstServices = staff.institutionId
        ? rawServices.filter((s) => s.provider?.id === staff.institutionId)
        : [];
      const defaultStaffService = staffInstServices[0]
        ? localize(staffInstServices[0].title, locale)
        : (staff.institution ? `${localize(staff.institution.name, locale)} Desk` : "Executive Service Desk");

      const activeServiceTitle = activeTs?.service
        ? localize(activeTs.service.title, locale)
        : defaultStaffService;

      return {
        id: staff.id,
        deskId: `Desk ${deskNum}`,
        deskLabel: `Desk ${deskNum} • ${roomNum}`,
        staffName: staff.name,
        staffRole: staff.role === "OPERATOR" ? "Queue Operator" : "Staff Officer",
        institutionId: staff.institutionId,
        institutionCode: staff.institution?.code || "MESOB",
        institutionName: instName,
        institutionLogo: staff.institution?.icon || null,
        institutionIcon: staff.institution?.icon || null,
        serviceTitle: activeServiceTitle,
        roomNumber: roomNum,
        status: inProgressList.length > 0 ? "SERVING" : "AVAILABLE",
        totalServingCount: inProgressList.length,
        pendingCount: pendingCount,
        number: pendingCount, // Directly maps to the TV 'Number' column
        servedAt: servedAt ? servedAt.toISOString() : null,
        elapsedMinutes: elapsedMinutes,
        completedTodayCount: completedList.length,
        averageDurationMinutes: avgDuration,
        lastProceedMinutes: lastProceedMinutes || avgDuration,
      };
    });

    // Also include remaining institutions that don't have dedicated staff accounts yet
    const coveredInstitutionIds = new Set(staffUsers.map((s) => s.institutionId).filter(Boolean));
    const unassignedInstitutions = institutions.filter((inst) => !coveredInstitutionIds.has(inst.id));

    let deskCounterIndex = staffDeskCounters.length + 1;
    const additionalInstitutionDesks = unassignedInstitutions.map((inst) => {
      const deskNum = String(deskCounterIndex++).padStart(2, "0");
      const instServices = activeTicketServices.filter((ts) => ts.service?.providerId === inst.id);

      const pendingTicketIds = new Set();
      for (const ts of instServices) {
        if (ts.serviceProcessingStatus === "PENDING" && ts.ticketId) {
          pendingTicketIds.add(ts.ticketId);
        }
      }
      for (const vt of pendingVipTickets) {
        if (vt.services?.providerId === inst.id) {
          pendingTicketIds.add(vt.id);
        }
      }
      const pendingCount = pendingTicketIds.size;

      const inProgressList = instServices.filter((ts) => {
        if (ts.serviceProcessingStatus !== "IN_PROGRESS") return false;
        if (!ts.servedAt) return true;
        const ageHours = (nowMs - new Date(ts.servedAt).getTime()) / (1000 * 60 * 60);
        return ageHours <= 8;
      });
      const completedList = instServices.filter((ts) => ts.serviceProcessingStatus === "COMPLETED");

      const activeTs = inProgressList[0] || null;
      const servedAt = activeTs?.servedAt || null;
      const rawElapsed = servedAt ? Math.max(1, Math.round((nowMs - new Date(servedAt).getTime()) / 60000)) : 0;
      const elapsedMinutes = Math.min(rawElapsed, 120);

      const cleanInstName = localize(inst.name, locale);
      const instServicesList = rawServices.filter((s) => s.provider?.id === inst.id);
      const defaultInstService = instServicesList[0]
        ? localize(instServicesList[0].title, locale)
        : `${cleanInstName} Counter`;

      const activeServiceTitle = activeTs?.service
        ? localize(activeTs.service.title, locale)
        : defaultInstService;

      return {
        id: `desk-${inst.id}`,
        deskId: `Desk ${deskNum}`,
        deskLabel: `Desk ${deskNum} • ${inst.floorRoomNumber || `Counter ${deskNum}`}`,
        staffName: formatCleanStaffName(inst.code),
        staffRole: "Staff Officer",
        institutionId: inst.id,
        institutionCode: inst.code,
        institutionName: cleanInstName,
        institutionLogo: inst.icon || null,
        institutionIcon: inst.icon || null,
        serviceTitle: activeServiceTitle,
        roomNumber: inst.floorRoomNumber || `Counter ${deskNum}`,
        status: inProgressList.length > 0 ? "SERVING" : "AVAILABLE",
        totalServingCount: inProgressList.length,
        pendingCount: pendingCount,
        number: pendingCount, // Directly maps to the TV 'Number' column
        servedAt: servedAt ? servedAt.toISOString() : null,
        elapsedMinutes: elapsedMinutes,
        completedTodayCount: completedList.length,
        averageDurationMinutes: 8,
        lastProceedMinutes: 8,
      };
    });

    const allDeskCounters = [...staffDeskCounters, ...additionalInstitutionDesks];
    const totalServingAcrossAllDesks = allDeskCounters.reduce((acc, d) => acc + d.totalServingCount, 0);

    // Format institutions (Localized, public safe)
    const formattedInstitutions = institutions.map((inst) => ({
      id: inst.id,
      code: inst.code,
      name: localize(inst.name, locale),
      localizedName: inst.name,
      icon: inst.icon || null,
      logoUrl: inst.icon || null,
      floorRoomNumber: inst.floorRoomNumber || null,
      contactPhone: inst.contactPhone || null,
      isActive: inst.isActive,
      serviceCount: inst._count.services,
    }));

    // Format services (Localized, public safe)
    const formattedServices = rawServices.map((s) => ({
      id: s.id,
      title: localize(s.title, locale),
      localizedTitle: s.title,
      description: localize(s.description, locale),
      requirements: localizeArray(s.requirements, locale),
      estimatedFee: s.estimatedFee,
      processingDays: s.processingDays,
      vipAvailable: true,
      vipFee: VIP_CONFIG.DEFAULT_FEE,
      currency: VIP_CONFIG.DEFAULT_CURRENCY,
      institution: {
        id: s.provider.id,
        code: s.provider.code,
        name: localize(s.provider.name, locale),
        icon: s.provider.icon || null,
        floorRoomNumber: s.provider.floorRoomNumber || null,
      },
    }));

    const isCenterOpen = schedule.isServiceOpen;
    const isAcceptingCustomers = isCenterOpen && metrics.isCapacityAvailable;

    return res.status(200).json({
      success: true,
      data: {
        center: {
          name: "Hawassa MESOB Center",
          isOpen: isCenterOpen,
          workday: schedule.isWorkingDay,
          isOrderingEnabled: schedule.isOrderingEnabled,
          openingTime: schedule.openTime,
          closingTime: schedule.closeTime,
          ethiopianOpenTime: schedule.ethiopianOpenTime,
          ethiopianCloseTime: schedule.ethiopianCloseTime,
          displayWindow: schedule.displayWindow,
          timezone: schedule.timezone,
          currentTime: schedule.currentTime,
          ethiopianCurrentTime: schedule.ethiopianCurrentTime,
          serverTimeUtc: schedule.serverTimeUtc,
          statusMessage: !isCenterOpen
            ? schedule.reason
            : !metrics.isCapacityAvailable
              ? `Center has reached maximum daily VIP capacity (${metrics.dailyCapacity} customers).`
              : "Center is open and accepting VIP priority customers.",
        },
        queue: {
          waiting: metrics.waitingCount,
          currentlyServing: formatQueueItem(servingTicket, "SERVING"),
          currentlyServingList: servingTickets.map((t) => formatQueueItem(t, "SERVING")),
          nextInQueue: formatQueueItem(nextTicket, "NEXT"),
          upcomingQueue: queuedTickets.map((t, idx) => formatQueueItem(t, idx === 0 ? "NEXT" : "WAITING")),
          completedToday: metrics.completedCount,
          activeReservations: metrics.activeReservationsCount,
          estimatedWaitingTime: waitingTime,
          estimatedWaitingTimeInfo: waitingTimeInfo,
          lastCompletedAt: progress.lastCompletedAt,
          isQueueProgressing: progress.isQueueProgressing,
          progressStatusMessage: progress.progressStatusMessage,
        },
        capacity: {
          dailyCapacity: metrics.dailyCapacity,
          consumedToday: metrics.totalCapacityConsumed,
          remainingCapacity: metrics.placesRemaining,
          acceptingCustomers: isAcceptingCustomers,
        },
        statistics: {
          totalTickets,
          confirmedTickets: statusCounts.CONFIRMED,
          pendingTickets: statusCounts.PENDING,
          completedTickets: statusCounts.USED,
          queuedTickets: statusCounts.QUEUED,
          servingTickets: statusCounts.SERVING,
        },
        staffCounters: allDeskCounters,
        deskCounters: allDeskCounters,
        activeServingCountersCount: allDeskCounters.filter((d) => d.status === "SERVING").length,
        totalServingTicketsCount: totalServingAcrossAllDesks,
        institutions: formattedInstitutions,
        services: formattedServices,
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("[vip-dashboard] getPublicVipDashboard error:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to retrieve public VIP dashboard data. Please try again later.",
    });
  }
}

/**
 * GET /api/vip-dashboard/stats
 *
 * Dedicated Public VIP Statistics Endpoint.
 * Computes strictly aggregated metrics from real database records:
 * - Ticket counts by lifecycle status
 * - Ticket counts by staff service-processing status
 * - Today's operational volume (created today, completed today, queued today)
 * - Active institutions and services totals
 * - Aggregate successful payments total (no payment secrets or refs)
 *
 * Security: Strict database-level aggregation. Zero customer PII or transaction secrets.
 */
export async function getPublicVipStats(req, res) {
  try {
    const { startOfDay, endOfDay, todayStr } = getTodayDateRange();

    // Run parallel database aggregate queries
    const [
      lifecycleGroups,
      processingGroups,
      createdTodayCount,
      completedTodayCount,
      activeInstitutionsCount,
      activeServicesCount,
      capacityMetrics,
    ] = await Promise.all([
      // 1. All-time ticket counts by lifecycle status (TicketStatus)
      prisma.vip_tickets.groupBy({
        by: ["status"],
        _count: { id: true },
      }),
      // 2. All-time ticket counts by staff service-processing status (ServiceProcessingStatus)
      prisma.vip_tickets.groupBy({
        by: ["serviceProcessingStatus"],
        _count: { id: true },
      }),
      // 3. Tickets created today (Africa/Addis_Ababa day boundaries)
      prisma.vip_tickets.count({
        where: {
          createdAt: { gte: startOfDay, lte: endOfDay },
        },
      }),
      // 4. Tickets completed today
      prisma.vip_tickets.count({
        where: {
          completedAt: { gte: startOfDay, lte: endOfDay },
        },
      }),
      // 5. Total active participating institutions
      prisma.serviceProvider.count({
        where: { isActive: true },
      }),
      // 6. Total active VIP services
      prisma.service.count({
        where: {
          isActive: true,
          provider: { isActive: true },
        },
      }),
      // 7. Today's live capacity metrics
      getTodayCapacityMetrics(prisma),
    ]);

    // Format lifecycle status counts
    const tickets = {
      total: 0,
      pending: 0,
      confirmed: 0,
      queued: 0,
      serving: 0,
      completed: 0,
      cancelled: 0,
    };

    for (const g of lifecycleGroups) {
      const key = g.status.toLowerCase();
      if (key === "used") {
        tickets.completed = g._count.id;
      } else if (tickets[key] !== undefined) {
        tickets[key] = g._count.id;
      }
      tickets.total += g._count.id;
    }

    // Format staff service-processing counts
    const serviceProcessing = {
      pending: 0,
      inProgress: 0,
      completed: 0,
    };

    for (const g of processingGroups) {
      if (g.serviceProcessingStatus === "PENDING") {
        serviceProcessing.pending = g._count.id;
      } else if (g.serviceProcessingStatus === "IN_PROGRESS") {
        serviceProcessing.inProgress = g._count.id;
      } else if (g.serviceProcessingStatus === "COMPLETED") {
        serviceProcessing.completed = g._count.id;
      }
    }

    // Optional safe payment aggregates (only successful totals, no transaction identifiers)
    let payments = null;
    try {
      if (prisma.vip_payments) {
        const paymentAgg = await prisma.vip_payments.aggregate({
          where: { status: "SUCCESS" },
          _count: { id: true },
          _sum: { amount: true },
        });

        payments = {
          totalSuccessful: paymentAgg._count.id || 0,
          totalAmountCollected: paymentAgg._sum.amount || 0,
          currency: VIP_CONFIG.DEFAULT_CURRENCY,
        };
      }
    } catch {
      // If payment table is unavailable or unmigrated, omit payments safely
      payments = null;
    }

    return res.status(200).json({
      success: true,
      data: {
        tickets,
        today: {
          date: todayStr,
          createdToday: createdTodayCount,
          completedToday: completedTodayCount,
          waiting: capacityMetrics.waitingCount,
          serving: capacityMetrics.servingCount,
          capacityConsumed: capacityMetrics.totalCapacityConsumed,
          capacityRemaining: capacityMetrics.placesRemaining,
          dailyCapacity: capacityMetrics.dailyCapacity,
        },
        serviceProcessing,
        institutions: {
          totalActive: activeInstitutionsCount,
          totalVipServices: activeServicesCount,
        },
        ...(payments ? { payments } : {}),
        lastUpdated: new Date().toISOString(),
      },
    });
  } catch (err) {
    console.error("[vip-dashboard] getPublicVipStats error:", err);
    return res.status(500).json({
      success: false,
      error: "Failed to retrieve public VIP statistics. Please try again later.",
    });
  }
}

