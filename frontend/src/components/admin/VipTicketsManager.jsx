import { useCallback, useEffect, useMemo, useState } from "react";
import { adminApi } from "../../services/adminApi";
import { API_CONFIG } from "../../config/api";
import { formatEthiopianCalendarDate } from "../../utils/ethiopianDate";
import VipPassCard from "../vip/VipPassCard";
import { EmptyState } from "./AdminFields";
import { Skeleton, SkeletonVipTable } from "./AdminSkeleton";

const TICKET_STATUSES = [
  { id: "pending", label: "Pending" },
  { id: "in-progress", label: "In progress" },
  { id: "completed", label: "Completed" },
];

const STATUS_STYLES = {
  pending: "border-amber-200 bg-amber-50 text-amber-900",
  "in-progress": "border-sky-200 bg-sky-50 text-sky-900",
  completed: "border-emerald-200 bg-emerald-50 text-emerald-900",
};

function getInstName(inst) {
  if (!inst) return "";
  if (typeof inst.name === "string") return inst.name;
  if (inst.name && typeof inst.name === "object") {
    return inst.name.en || inst.name.am || inst.name.sid || inst.code || "";
  }
  return inst.code || "";
}

const LIFECYCLE_BADGES = {
  AVAILABLE: "bg-emerald-50 text-emerald-800 border-emerald-200",
  EXPIRED: "bg-amber-50 text-amber-800 border-amber-300",
  CANCELLED: "bg-red-50 text-red-800 border-red-200",
  USED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  PENDING: "bg-stone-100 text-stone-700 border-stone-200",
};

const WEEKDAY_LABELS = [
  { id: 1, label: "Mon" },
  { id: 2, label: "Tue" },
  { id: 3, label: "Wed" },
  { id: 4, label: "Thu" },
  { id: 5, label: "Fri" },
  { id: 6, label: "Sat" },
  { id: 0, label: "Sun" },
];

function normalizeRefClient(val) {
  return String(val || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

function matchReferenceStrictly(storedRef, rawQuery) {
  const storedNorm = normalizeRefClient(storedRef);
  const queryNorm = normalizeRefClient(rawQuery);
  if (!storedNorm || !queryNorm) return false;
  const storedCore = storedNorm.startsWith("VIP") ? storedNorm.slice(3) : storedNorm;
  const queryCore = queryNorm.startsWith("VIP") ? queryNorm.slice(3) : queryNorm;
  if (storedNorm === queryNorm || (queryCore && storedCore === queryCore)) return true;
  if (queryCore.length >= 3) {
    return (
      storedCore.startsWith(queryCore) ||
      storedNorm.startsWith(queryNorm) ||
      storedCore.includes(queryCore) ||
      storedNorm.includes(queryNorm)
    );
  }
  return false;
}

function resolveLogoUrl(logoPath) {
  if (!logoPath || typeof logoPath !== "string") return null;
  if (logoPath.startsWith("http") || logoPath.startsWith("data:")) return logoPath;
  return `${API_CONFIG.BASE_URL}${logoPath.startsWith("/") ? "" : "/"}${logoPath}`;
}

function toCustomerPassTicket(ticket) {
  if (!ticket) return null;
  return {
    ...ticket,
    reference: ticket.reference || ticket.ticketCode,
    ticketCode: ticket.ticketCode || ticket.reference,
    citizenName: ticket.citizenName || ticket.person || "",
    citizenPhone: ticket.citizenPhone || ticket.phone || "",
    vipFee: ticket.vipFee ?? 1000,
    currency: ticket.currency || "ETB",
    paymentMethod: ticket.paymentMethod || "Chapa",
    applicationDate: ticket.applicationDate || ticket.issuedAt,
    createdAt: ticket.issuedAt || ticket.createdAt,
    services: Array.isArray(ticket.services)
      ? ticket.services.map((s) => ({
          id: s.id || s.ticketServiceId,
          title: s.title || s.name || "VIP Service",
          provider: s.provider || s.institution || null,
        }))
      : [],
  };
}

function formatDate(value) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function VipTicketsManager({ currentUser, institutions = [] }) {
  const [filter, setFilter] = useState("pending");
  const [lifecycleFilter, setLifecycleFilter] = useState("all");
  const [institutionFilter, setInstitutionFilter] = useState("all");
  const [tickets, setTickets] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, "in-progress": 0, completed: 0 });
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedRef, setCopiedRef] = useState(null);
  const [updatingKey, setUpdatingKey] = useState(null);
  const [selectedTicketHistory, setSelectedTicketHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [selectedTicketDetails, setSelectedTicketDetails] = useState(null);

  // Manager Quota, Income & Operating Schedule state
  const [vipSettings, setVipSettings] = useState(null);
  const [vipMetrics, setVipMetrics] = useState(null);
  const [vipIncome, setVipIncome] = useState(null);
  const [vipSchedule, setVipSchedule] = useState(null);
  const [vipHistorical, setVipHistorical] = useState(null);
  const [managerSearchInput, setManagerSearchInput] = useState("");
  const [managerSubmittedRef, setManagerSubmittedRef] = useState("");
  const [managerLookupTickets, setManagerLookupTickets] = useState([]);
  const [managerLookupBusy, setManagerLookupBusy] = useState(false);
  const [managerLookupError, setManagerLookupError] = useState("");
  const [showQueuesPanel, setShowQueuesPanel] = useState(false);
  const [liveQueueSummary, setLiveQueueSummary] = useState(null);
  const [quotaInput, setQuotaInput] = useState(30);
  const [openTimeInput, setOpenTimeInput] = useState("08:00");
  const [closeTimeInput, setCloseTimeInput] = useState("17:00");
  const [workingDaysInput, setWorkingDaysInput] = useState([1, 2, 3, 4, 5]);
  const [orderingEnabledInput, setOrderingEnabledInput] = useState(true);
  const [disabledReasonInput, setDisabledReasonInput] = useState("");
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsLoadError, setSettingsLoadError] = useState("");
  const [settingsNotice, setSettingsNotice] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const [settingsDirty, setSettingsDirty] = useState(false);

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";
  const isStaff = currentUser?.role === "STAFF";
  const canModifyStatus = isStaff;
  const staffInstitution = currentUser?.institution;

  const instLogoMap = useMemo(() => {
    const map = {};
    for (const inst of institutions || []) {
      const logo = inst?.icon || inst?.logo || inst?.logoUrl || null;
      if (!logo) continue;
      if (inst.id) map[inst.id] = logo;
      if (inst.code) map[String(inst.code).toUpperCase()] = logo;
    }
    return map;
  }, [institutions]);

  const copyRef = (text) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedRef(text);
    setTimeout(() => setCopiedRef(null), 2000);
  };

  const filteredTickets = useMemo(() => {
    if (!searchQuery.trim()) return tickets;
    const raw = searchQuery.trim();
    const qLower = raw.toLowerCase();
    const qNorm = normalizeRefClient(raw);
    const qCore = qNorm.startsWith("VIP") ? qNorm.slice(3) : qNorm;

    return tickets.filter((t) => {
      const refRaw = t.reference || t.id || "";
      const refNorm = normalizeRefClient(refRaw);
      const refCore = refNorm.startsWith("VIP") ? refNorm.slice(3) : refNorm;
      const refMatch =
        refRaw.toLowerCase().includes(qLower) ||
        (qNorm.length >= 3 && (refNorm.includes(qNorm) || refCore.includes(qCore)));
      const name = (t.person || t.fullName || "").toLowerCase();
      const phone = (t.phone || "").toLowerCase();
      const email = (t.email || "").toLowerCase();
      return refMatch || name.includes(qLower) || phone.includes(qLower) || email.includes(qLower);
    });
  }, [tickets, searchQuery]);

  const fetchVipSettings = useCallback(async () => {
    try {
      const res = await adminApi.vipTickets.getSettings();
      if (res?.settings) {
        setSettingsLoadError("");
        setVipSettings(res.settings);
        setVipMetrics(res.metrics || null);
        setVipIncome(res.income || null);
        setVipSchedule(res.schedule || null);
        setVipHistorical(res.historical || null);
        if (!settingsDirty) {
          setQuotaInput(res.settings.dailyQuota ?? 30);
          setOpenTimeInput(res.settings.openTime || "08:00");
          setCloseTimeInput(res.settings.closeTime || "17:00");
          setWorkingDaysInput(res.settings.workingDays || [1, 2, 3, 4, 5]);
          setOrderingEnabledInput(res.settings.isOrderingEnabled !== false);
          setDisabledReasonInput(res.settings.disabledReason || "");
        }
      }
    } catch (err) {
      if (isSuperAdmin) {
        setSettingsLoadError(err?.message || "Live settings & income stats are still syncing with server.");
      }
    }
  }, [settingsDirty, isSuperAdmin]);

  const fetchManagerQueues = useCallback(async () => {
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_DASHBOARD}?locale=en`, {
        cache: "no-store",
      });
      if (res.ok) {
        const json = await res.json();
        setLiveQueueSummary(json?.data || null);
      }
    } catch {
      // non-fatal
    }
  }, []);

  const runManagerRefSearch = useCallback(async (refValue) => {
    const clean = String(refValue || "").trim();
    setManagerSubmittedRef(clean);
    if (!clean) {
      setManagerLookupTickets([]);
      setManagerLookupError("");
      return;
    }
    setManagerLookupBusy(true);
    setManagerLookupError("");
    try {
      const response = await adminApi.vipTickets.list({
        search: clean,
        refOnly: true,
        limit: 20,
      });
      const rawList = response?.data || [];
      const strictMatches = rawList.filter((t) => matchReferenceStrictly(t.reference || t.ticketCode, clean));
      setManagerLookupTickets(strictMatches);
      if (strictMatches.length === 0) {
        setManagerLookupError(`No VIP ticket found matching "${clean}".`);
      }
    } catch (err) {
      setManagerLookupError(err.message || "Failed to search ticket reference.");
      setManagerLookupTickets([]);
    } finally {
      setManagerLookupBusy(false);
    }
  }, []);

  const fetchTickets = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError("");
    try {
      if (isSuperAdmin) {
        await fetchVipSettings();
        if (showQueuesPanel) {
          await fetchManagerQueues();
        }
        return;
      }

      const params = {
        status: filter === "all" ? undefined : filter,
        lifecycleStatus: lifecycleFilter === "all" ? undefined : lifecycleFilter,
        search: searchQuery.trim() || undefined,
        limit: 50,
      };

      const [response] = await Promise.all([
        adminApi.vipTickets.list(params),
        fetchVipSettings(),
      ]);
      setTickets(response?.data || []);
      if (response?.meta?.statusCounts) {
        setCounts(response.meta.statusCounts);
        const total = Object.values(response.meta.statusCounts).reduce((a, b) => a + b, 0);
        setTotalCount(total);
      } else {
        setTotalCount(response?.meta?.total || (response?.data || []).length);
      }
    } catch (err) {
      if (!silent) setError(err.message || "Failed to load VIP tickets.");
    } finally {
      if (!silent) setLoading(false);
    }
  }, [filter, lifecycleFilter, searchQuery, isSuperAdmin, fetchVipSettings, showQueuesPanel, fetchManagerQueues]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSettingsSaving(true);
    setSettingsError("");
    setSettingsNotice("");
    try {
      const res = await adminApi.vipTickets.updateSettings({
        dailyQuota: Number(quotaInput),
        openTime: openTimeInput,
        closeTime: closeTimeInput,
        workingDays: workingDaysInput,
        isOrderingEnabled: orderingEnabledInput,
        disabledReason: orderingEnabledInput ? null : (disabledReasonInput.trim() || "Paused by manager"),
      });
      setVipSettings(res.settings);
      setVipMetrics(res.metrics || null);
      setVipSchedule(res.schedule || null);
      setSettingsDirty(false);
      setSettingsNotice("VIP quota & schedule updated. Live dashboards synchronized.");
    } catch (err) {
      setSettingsError(err.message || "Failed to save VIP quota & schedule.");
    } finally {
      setSettingsSaving(false);
    }
  };

  useEffect(() => {
    fetchTickets(false);

    // 1. Live SSE listener for real-time ticket creation & status updates
    let eventSource = null;
    let sseErrors = 0;
    try {
      const streamUrl = `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_DASHBOARD}/stream`;
      eventSource = new EventSource(streamUrl);
      eventSource.addEventListener("queue_update", () => {
        sseErrors = 0;
        fetchTickets(true);
      });
      eventSource.onerror = () => {
        sseErrors += 1;
        if (sseErrors >= 3 && eventSource) {
          eventSource.close();
          eventSource = null;
        }
      };
    } catch {
      // fallback polling remains active
    }

    // 2. High-frequency background polling (every 4s) to guarantee fresh data
    const pollInterval = setInterval(() => {
      fetchTickets(true);
    }, 4000);

    // 3. Tab visibility sync
    const handleVisibilityChange = () => {
      if (!document.hidden) fetchTickets(true);
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      if (eventSource) eventSource.close();
      clearInterval(pollInterval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchTickets]);

  const handleUpdateStatus = async (ticketId, nextStatus, serviceId, uniqueKey) => {
    const key = uniqueKey || `${ticketId}:${serviceId}`;
    setUpdatingKey(key);
    setError("");
    try {
      await adminApi.vipTickets.updateServiceStatus(ticketId, nextStatus, "", serviceId);
      await fetchTickets();
    } catch (err) {
      setError(err.message || `Failed to update status to ${nextStatus}.`);
    } finally {
      setUpdatingKey(null);
    }
  };

  const viewHistory = async (ticket) => {
    setHistoryLoading(true);
    setSelectedTicketHistory({ ticket, records: [] });
    try {
      const response = await adminApi.vipTickets.getById(ticket.id);
      setSelectedTicketHistory({
        ticket: response?.data || ticket,
        records: response?.data?.history || [],
      });
    } catch (err) {
      setError(err.message || "Failed to load audit history.");
      setSelectedTicketHistory(null);
    } finally {
      setHistoryLoading(false);
    }
  };

  return (
    <section className="space-y-4" aria-labelledby="vip-tickets-heading">
      {/* ─── Daily VIP Quota, Utilization & Manager Schedule Control ─── */}
      {(vipSettings || isSuperAdmin) && (
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs space-y-3">
          {settingsLoadError && isSuperAdmin && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
              <span>{settingsLoadError}</span>
              <button
                type="button"
                onClick={fetchVipSettings}
                className="rounded-lg bg-amber-200/70 hover:bg-amber-300 px-2.5 py-1 text-[11px] font-bold text-amber-950"
              >
                Retry Sync
              </button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#294491]">
                Super Admin / Manager Daily Quota &amp; Operating Schedule
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-stone-600">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-bold border ${
                  (vipSchedule?.isServiceOpen ?? true)
                    ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                    : "bg-red-50 text-red-800 border-red-200"
                }`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${(vipSchedule?.isServiceOpen ?? true) ? "bg-emerald-500 animate-pulse" : "bg-red-500"}`} />
                  {vipSchedule ? (vipSchedule.isServiceOpen ? "Service Open" : "Service Closed") : "Operating Schedule"}
                </span>
                <span className="font-semibold">
                  Hours: {vipSchedule?.displayWindow || "2:00 – 11:00 LT (08:00 – 17:00 EAT)"}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-center">
                <p className="text-[10px] font-bold uppercase text-stone-400">Daily Quota</p>
                <p className="text-base font-extrabold text-stone-900">{vipMetrics?.dailyCapacity ?? vipSettings?.dailyQuota ?? quotaInput}</p>
              </div>
              <div className="rounded-xl bg-blue-50 border border-blue-200 px-3 py-1.5 text-center">
                <p className="text-[10px] font-bold uppercase text-[#294491]">Ordered Today</p>
                <p className="text-base font-extrabold text-[#172c60]">{vipMetrics?.orderedToday ?? 0}</p>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-center">
                <p className="text-[10px] font-bold uppercase text-emerald-700">Remaining</p>
                <p className="text-base font-extrabold text-emerald-800">{vipMetrics?.remainingQuota ?? 0}</p>
              </div>
              <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-1.5 text-center">
                <p className="text-[10px] font-bold uppercase text-amber-700">Expired Today</p>
                <p className="text-base font-extrabold text-amber-800">{vipMetrics?.expiredToday ?? 0}</p>
              </div>
              {vipHistorical && (
                <div className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-1.5 text-center">
                  <p className="text-[10px] font-bold uppercase text-stone-400">Historical Expired</p>
                  <p className="text-base font-extrabold text-stone-700">{vipHistorical.expiredTickets ?? 0}</p>
                </div>
              )}
            </div>
          </div>

          {/* Income & VIP Service Summary Cards */}
          {isSuperAdmin && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Daily Income</p>
                <p className="mt-1 text-lg font-black text-emerald-950">
                  {Number(vipIncome?.dailyIncome ?? 0).toLocaleString()} <span className="text-xs font-bold">ETB</span>
                </p>
              </div>
              <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Weekly Income</p>
                <p className="mt-1 text-lg font-black text-sky-950">
                  {Number(vipIncome?.weeklyIncome ?? 0).toLocaleString()} <span className="text-xs font-bold">ETB</span>
                </p>
              </div>
              <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700">Monthly Income</p>
                <p className="mt-1 text-lg font-black text-indigo-950">
                  {Number(vipIncome?.monthlyIncome ?? 0).toLocaleString()} <span className="text-xs font-bold">ETB</span>
                </p>
              </div>
              <div className="rounded-xl border border-purple-200 bg-purple-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-purple-700">Yearly Income</p>
                <p className="mt-1 text-lg font-black text-purple-950">
                  {Number(vipIncome?.yearlyIncome ?? 0).toLocaleString()} <span className="text-xs font-bold">ETB</span>
                </p>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#294491]">Served / Completed</p>
                <p className="mt-1 text-lg font-black text-[#172c60]">
                  {vipHistorical?.completedTickets ?? 0}
                  <span className="ml-1 text-[11px] font-semibold text-blue-700">
                    ({vipHistorical?.servedToday ?? 0} today)
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Expired Tickets</p>
                <p className="mt-1 text-lg font-black text-amber-950">
                  {vipHistorical?.expiredTickets ?? 0}
                  <span className="ml-1 text-[11px] font-semibold text-amber-700">
                    ({vipMetrics?.expiredToday ?? 0} today)
                  </span>
                </p>
              </div>
            </div>
          )}

          <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#294491] to-[#CB9D2A] transition-all duration-500"
              style={{ width: `${vipMetrics?.utilizationPercent ?? 0}%` }}
            />
          </div>

          {isSuperAdmin && (
            <form onSubmit={handleSaveSettings} className="pt-2 border-t border-stone-100 space-y-3">
              {settingsError && (
                <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-800">
                  {settingsError}
                </div>
              )}
              {settingsNotice && (
                <div role="status" className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800">
                  {settingsNotice}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">Daily Ticket Quota</label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsDirty(true);
                        setQuotaInput((v) => Math.max(1, Number(v || 1) - 1));
                      }}
                      className="h-9 w-9 rounded-lg border border-stone-300 bg-white font-bold hover:bg-stone-50"
                    >
                      -
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={2000}
                      value={quotaInput}
                      onChange={(e) => {
                        setSettingsDirty(true);
                        setQuotaInput(e.target.value);
                      }}
                      className="w-full h-9 rounded-lg border border-stone-300 px-2.5 text-center font-bold"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSettingsDirty(true);
                        setQuotaInput((v) => Math.min(2000, Number(v || 1) + 1));
                      }}
                      className="h-9 w-9 rounded-lg border border-stone-300 bg-white font-bold hover:bg-stone-50"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Open Time (EAT • 08:00 = 2:00 LT)</label>
                  <input
                    type="time"
                    value={openTimeInput}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      setOpenTimeInput(e.target.value);
                    }}
                    className="w-full h-9 rounded-lg border border-stone-300 px-2.5 font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Close Time (EAT • 17:00 = 11:00 LT)</label>
                  <input
                    type="time"
                    value={closeTimeInput}
                    onChange={(e) => {
                      setSettingsDirty(true);
                      setCloseTimeInput(e.target.value);
                    }}
                    className="w-full h-9 rounded-lg border border-stone-300 px-2.5 font-semibold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">Ticket Ordering Control</label>
                  <button
                    type="button"
                    onClick={() => {
                      setSettingsDirty(true);
                      setOrderingEnabledInput((v) => !v);
                    }}
                    className={`w-full h-9 rounded-lg font-bold border px-3 transition-colors ${
                      orderingEnabledInput
                        ? "bg-emerald-600 text-white border-emerald-700"
                        : "bg-red-600 text-white border-red-700"
                    }`}
                  >
                    {orderingEnabledInput ? "Ordering Enabled (Click to Pause)" : "Paused (Click to Resume)"}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-stone-600 mr-1">Operating Days:</span>
                  {WEEKDAY_LABELS.map((day) => {
                    const active = workingDaysInput.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => {
                          setSettingsDirty(true);
                          setWorkingDaysInput((prev) =>
                            prev.includes(day.id)
                              ? (prev.length > 1 ? prev.filter((d) => d !== day.id) : prev)
                              : [...prev, day.id]
                          );
                        }}
                        className={`rounded-lg px-2.5 py-1 font-bold border transition-colors ${
                          active
                            ? "bg-[#294491] text-white border-[#294491]"
                            : "bg-stone-50 text-stone-500 border-stone-200"
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2">
                  {!orderingEnabledInput && (
                    <input
                      type="text"
                      value={disabledReasonInput}
                      onChange={(e) => {
                        setSettingsDirty(true);
                        setDisabledReasonInput(e.target.value);
                      }}
                      placeholder="Pause reason for citizens (optional)"
                      className="h-9 rounded-lg border border-stone-300 px-3 text-xs w-56"
                    />
                  )}
                  <button
                    type="submit"
                    disabled={settingsSaving}
                    className="h-9 rounded-xl bg-[#294491] hover:bg-[#1c3270] text-white font-bold px-4 shadow-xs disabled:opacity-50"
                  >
                    {settingsSaving ? "Saving..." : "Save Quota & Schedule"}
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ─── SUPER ADMIN VIEW: Search by Ticket Ref + Click-to-View Active Queues (No Citizen Names List) ─── */}
      {isSuperAdmin ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Search by Ticket Reference Card */}
            <div className="lg:col-span-2 rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs space-y-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#294491]">
                  Ticket Reference Lookup
                </p>
                <h2 className="text-base font-bold text-stone-900">
                  Search by Ticket Reference (e.g. VIP-246808-F57F or 246808)
                </h2>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runManagerRefSearch(managerSearchInput);
                }}
                className="flex flex-wrap gap-2"
              >
                <input
                  type="text"
                  value={managerSearchInput}
                  onChange={(e) => setManagerSearchInput(e.target.value)}
                  placeholder="Enter Ticket Ref (VIP-246808-F57F or 246808)..."
                  className="flex-1 min-w-[220px] min-h-[40px] rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-mono text-stone-900 focus:border-[#294491] focus:outline-none focus:ring-2 focus:ring-[#294491]/20"
                />
                <button
                  type="submit"
                  disabled={managerLookupBusy}
                  className="min-h-[40px] rounded-xl bg-[#294491] hover:bg-[#1c3270] px-4 text-xs font-bold text-white shadow-xs disabled:opacity-50"
                >
                  {managerLookupBusy ? "Searching..." : "Find Ticket"}
                </button>
                {managerSubmittedRef && (
                  <button
                    type="button"
                    onClick={() => {
                      setManagerSearchInput("");
                      setManagerSubmittedRef("");
                      setManagerLookupTickets([]);
                      setManagerLookupError("");
                    }}
                    className="min-h-[40px] rounded-xl border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                  >
                    Clear
                  </button>
                )}
              </form>

              {managerLookupError && (
                <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                  {managerLookupError}
                </p>
              )}

              {managerLookupTickets.length > 0 && (
                <div className="space-y-2 pt-1">
                  {managerLookupTickets.map((ticket) => (
                    <div
                      key={ticket.id || ticket.reference}
                      onClick={() => setSelectedTicketDetails(ticket)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedTicketDetails(ticket);
                        }
                      }}
                      className="cursor-pointer rounded-xl border border-stone-200 bg-stone-50/70 hover:bg-blue-50/40 hover:border-[#294491]/40 transition-colors p-3 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono font-black text-sm text-[#172c60]">{ticket.reference}</span>
                          {ticket.lifecycleStatus && (
                            <span className={`rounded border px-2 py-0.5 text-[10px] font-bold ${
                              LIFECYCLE_BADGES[ticket.lifecycleStatus] || "bg-stone-100 text-stone-600 border-stone-200"
                            }`}>
                              {ticket.lifecycleStatus === "USED" ? "SERVED" : ticket.lifecycleStatus}
                            </span>
                          )}
                          <span className="text-xs font-bold text-stone-600">
                            {ticket.vipFee || 1000} {ticket.currency || "ETB"}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600">
                          {ticket.service || "VIP Priority Service"}
                        </p>
                        <p className="text-[11px] text-stone-500">
                          Order: {formatEthiopianCalendarDate(ticket.applicationDate || ticket.issuedAt, "English")} • Exp: {formatEthiopianCalendarDate(ticket.expirationDate || ticket.expiresAt, "English")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTicketDetails(ticket);
                          }}
                          className="rounded-lg bg-[#294491] text-white px-3 py-1.5 text-xs font-bold hover:bg-[#1c3270]"
                        >
                          View Ticket Paper
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            viewHistory(ticket);
                          }}
                          className="rounded-lg border border-stone-300 bg-white text-stone-700 px-3 py-1.5 text-xs font-bold hover:bg-stone-50"
                        >
                          Audit Log
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Clickable Live Queue Toggle Card */}
            <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs flex flex-col justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#294491]">Live Center Queues</p>
                <h2 className="text-base font-bold text-stone-900 mt-0.5">Queue Monitor</h2>
                <p className="text-xs text-stone-500 mt-1">
                  Click below to inspect active queues and counter counts without displaying customer order lists.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  const next = !showQueuesPanel;
                  setShowQueuesPanel(next);
                  if (next) fetchManagerQueues();
                }}
                className={`w-full rounded-xl py-2.5 px-4 text-xs font-extrabold transition-colors shadow-xs ${
                  showQueuesPanel
                    ? "bg-stone-800 text-white hover:bg-stone-900"
                    : "bg-[#CB9D2A] text-slate-950 hover:bg-[#b88b20]"
                }`}
              >
                {showQueuesPanel ? "Hide Active Queues" : "View Active Queues"}
              </button>
            </div>
          </div>

          {/* Click-to-open Active Queues Panel (Counter/Institution Queues Only) */}
          {showQueuesPanel && (
            <div className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-extrabold text-stone-900">
                  Live Active Queues Across Service Desks
                </h3>
                <button
                  type="button"
                  onClick={fetchManagerQueues}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-1 text-xs font-bold text-stone-700 hover:bg-stone-50"
                >
                  ↻ Refresh
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-xl bg-stone-50 border border-stone-200 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-stone-500">Waiting in Queue</p>
                  <p className="text-xl font-black text-[#294491]">{liveQueueSummary?.availability?.customersWaiting ?? 0}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">Now Serving</p>
                  <p className="text-xl font-black text-emerald-900">{liveQueueSummary?.availability?.customersServing ?? 0}</p>
                </div>
                <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-indigo-700">Served Today</p>
                  <p className="text-xl font-black text-indigo-900">{liveQueueSummary?.availability?.customersCompletedToday ?? 0}</p>
                </div>
                <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-center">
                  <p className="text-[10px] font-bold uppercase text-amber-700">Remaining Quota</p>
                  <p className="text-xl font-black text-amber-900">{liveQueueSummary?.availability?.placesRemaining ?? 0}</p>
                </div>
              </div>

              {(liveQueueSummary?.deskCounters || []).length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                  {(liveQueueSummary?.deskCounters || []).map((desk, i) => {
                    const rawLogo =
                      desk.institutionLogo ||
                      desk.institutionIcon ||
                      instLogoMap[desk.institutionId] ||
                      instLogoMap[String(desk.institutionCode || "").toUpperCase()] ||
                      null;
                    const logoUrl = resolveLogoUrl(rawLogo);
                    return (
                      <div
                        key={desk.id || i}
                        className="rounded-xl border border-stone-200 bg-stone-50/70 px-3 py-2.5 flex items-center justify-between gap-2.5"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {logoUrl ? (
                            <img
                              src={logoUrl}
                              alt={desk.institutionName}
                              className="w-9 h-9 rounded-lg object-cover bg-white border border-stone-200 shrink-0"
                            />
                          ) : (
                            <span className="w-9 h-9 rounded-lg bg-[#294491]/10 border border-[#294491]/20 text-[#294491] font-mono text-[10px] font-black flex items-center justify-center shrink-0">
                              {(desk.institutionCode || "MESOB").slice(0, 4)}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-stone-900 truncate">{desk.institutionName}</p>
                            <p className="text-[11px] text-stone-500 truncate">{desk.roomNumber || "Counter"} • {desk.staffName || "Officer"}</p>
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-black ${
                          (desk.pendingCount || 0) > 0 ? "bg-[#CB9D2A] text-slate-900" : "bg-stone-200 text-stone-600"
                        }`}>
                          {desk.pendingCount || 0}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
      <>
      {/* ─── Compact Pro Toolbar (Unified Desk Info, Live Counts & Filters) ─── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 shadow-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2">
            <h2 id="vip-tickets-heading" className="text-base font-bold text-stone-900 tracking-tight">
              VIP Queue
            </h2>
            <span className="rounded-full bg-blue-50 border border-blue-200/80 px-2.5 py-0.5 text-xs font-bold text-[#294491]">
              {totalCount}
            </span>
          </div>

          {isStaff && staffInstitution && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-xl bg-stone-100 border border-stone-200 px-3 py-1 text-xs text-stone-700">
              <span className="font-bold text-[#172c60]">{staffInstitution.code || "Desk"}:</span>
              <span className="font-medium">{getInstName(staffInstitution)}</span>
              {staffInstitution.floorRoomNumber && (
                <span className="text-stone-400">({staffInstitution.floorRoomNumber})</span>
              )}
            </span>
          )}
        </div>

        {/* ─── Filter Tabs & Actions ─── */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Search */}
          <div className="relative">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search reference, citizen..."
              className="w-48 sm:w-56 min-h-[38px] rounded-xl border border-stone-300 bg-white px-3 py-1 text-xs text-stone-900 placeholder:text-stone-400 shadow-2xs focus:border-[#294491] focus:outline-none focus:ring-2 focus:ring-[#294491]/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-stone-400 hover:text-stone-700"
              >
                ✕
              </button>
            )}
          </div>

          {/* Institution Selector for Super Admin */}
          {isSuperAdmin && institutions.length > 0 && (
            <select
              value={institutionFilter}
              onChange={(e) => setInstitutionFilter(e.target.value)}
              className="min-h-[38px] rounded-xl border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 shadow-2xs focus:border-[#294491] focus:outline-none focus:ring-2 focus:ring-[#294491]/20"
              aria-label="Filter by institution"
            >
              <option value="all">All Institutions ({institutions.length})</option>
              {institutions.map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.code} — {getInstName(inst)}
                </option>
              ))}
            </select>
          )}

          {/* Lifecycle Filter (Available, Expired, Cancelled, Historical) */}
          <select
            value={lifecycleFilter}
            onChange={(e) => setLifecycleFilter(e.target.value)}
            className="min-h-[38px] rounded-xl border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 shadow-2xs focus:border-[#294491] focus:outline-none focus:ring-2 focus:ring-[#294491]/20"
            aria-label="Filter by ticket lifecycle status"
          >
            <option value="all">All Lifecycles</option>
            <option value="AVAILABLE">AVAILABLE</option>
            <option value="EXPIRED">EXPIRED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="USED">USED / COMPLETED</option>
            <option value="PENDING">PENDING PAYMENT</option>
          </select>

          {/* Segmented Status Filter Tabs with integrated live badges */}
          <div className="inline-flex rounded-xl border border-stone-200 bg-stone-100 p-0.5 text-xs shadow-2xs" role="group" aria-label="Filter VIP tickets by status">
            <button
              type="button"
              aria-pressed={filter === "pending"}
              onClick={() => setFilter("pending")}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition-all ${
                filter === "pending"
                  ? "bg-amber-500 text-white shadow-xs font-bold"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${filter === "pending" ? "bg-white" : "bg-amber-500"}`}></span>
              <span>Pending</span>
              <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${filter === "pending" ? "bg-white/20 text-white" : "bg-stone-200 text-stone-700"}`}>
                {counts.pending || 0}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={filter === "in-progress"}
              onClick={() => setFilter("in-progress")}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition-all ${
                filter === "in-progress"
                  ? "bg-sky-600 text-white shadow-xs font-bold"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${filter === "in-progress" ? "bg-white" : "bg-sky-500"}`}></span>
              <span>In Progress</span>
              <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${filter === "in-progress" ? "bg-white/20 text-white" : "bg-stone-200 text-stone-700"}`}>
                {counts["in-progress"] || 0}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={filter === "completed"}
              onClick={() => setFilter("completed")}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition-all ${
                filter === "completed"
                  ? "bg-emerald-600 text-white shadow-xs font-bold"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${filter === "completed" ? "bg-white" : "bg-emerald-500"}`}></span>
              <span>Completed</span>
              <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${filter === "completed" ? "bg-white/20 text-white" : "bg-stone-200 text-stone-700"}`}>
                {counts.completed || 0}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={filter === "all"}
              onClick={() => setFilter("all")}
              className={`flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 py-1 font-semibold transition-all ${
                filter === "all"
                  ? "bg-[#294491] text-white shadow-xs font-bold"
                  : "text-stone-600 hover:text-stone-900"
              }`}
            >
              <span>All</span>
              <span className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${filter === "all" ? "bg-white/20 text-white" : "bg-stone-200 text-stone-700"}`}>
                {totalCount}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={fetchTickets}
            disabled={loading}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50 shadow-2xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#294491]"
          >
            <span className={loading ? "inline-block animate-spin" : ""}>↻</span>
            <span>{loading ? "Updating..." : "Refresh"}</span>
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-3 border-l-4 border-red-600 bg-red-50 p-3 text-xs text-red-900">
          <p className="font-semibold">Error</p>
          <p>{error}</p>
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-stone-200/90 bg-white shadow-xs">
        <table className="w-full min-w-[840px] text-left text-sm">
          <thead className="bg-stone-50/80 border-b border-stone-200 text-[11px] font-bold uppercase tracking-wider text-stone-500">
            <tr>
              <th scope="col" className="px-4 py-3">Ticket Ref</th>
              <th scope="col" className="px-4 py-3">Citizen Contact</th>
              <th scope="col" className="px-4 py-3">Requested Institution Services</th>
              <th scope="col" className="px-4 py-3">Issued Date</th>
              <th scope="col" className="px-4 py-3">Overall Status</th>
              <th scope="col" className="px-4 py-3 text-right">Desk Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && tickets.length === 0 ? (
              <SkeletonVipTable rows={5} />
            ) : filteredTickets.length === 0 ? (
              <tr>
                <td colSpan="6" className="p-0">
                  <EmptyState
                    icon="queue"
                    title={tickets.length === 0 ? (filter === "all" ? "VIP Queue is clear" : `No ${filter} tickets in queue`) : "No matching tickets"}
                    description={
                      tickets.length === 0
                        ? "All citizen appointments for this desk are up-to-date. New incoming orders will appear here automatically."
                        : `No tickets match "${searchQuery}". Try searching for another name, phone, or ticket reference.`
                    }
                    action={
                      searchQuery ? (
                        <button
                          type="button"
                          onClick={() => setSearchQuery("")}
                          className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition-all shadow-xs"
                        >
                          Clear search
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={fetchTickets}
                          disabled={loading}
                          className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50 shadow-xs transition-all"
                        >
                          <span className={loading ? "inline-block animate-spin" : ""}>↻</span>
                          <span>Refresh Queue</span>
                        </button>
                      )
                    }
                  />
                </td>
              </tr>
            ) : (
              filteredTickets.map((ticket) => {
                const serviceList = ticket.services && ticket.services.length > 0
                  ? ticket.services
                  : [{ id: null, title: ticket.service, status: ticket.status }];

                return (
                  <tr key={ticket.id || ticket.reference} className="border-t border-stone-200 hover:bg-stone-50/50 transition-colors">
                    <td className="whitespace-nowrap px-4 py-4 align-top">
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono font-bold text-xs bg-stone-100 text-stone-900 px-2 py-0.5 rounded border border-stone-200">
                          {ticket.reference}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyRef(ticket.reference)}
                          title="Click to copy reference"
                          className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors"
                        >
                          {copiedRef === ticket.reference ? (
                            <span className="text-[10px] font-bold text-emerald-600">✓</span>
                          ) : (
                            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          )}
                        </button>
                        {ticket.lifecycleStatus && (
                          <span className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                            LIFECYCLE_BADGES[ticket.lifecycleStatus] || "bg-stone-100 text-stone-600 border-stone-200"
                          }`}>
                            {ticket.lifecycleStatus}
                          </span>
                        )}
                      </div>
                      {(ticket.validityStartDate || ticket.expirationDate) && (
                        <p className="mt-1 text-[10px] font-medium text-stone-500">
                          Valid: {ticket.validityStartDate || "—"} • Exp: {ticket.expirationDate || "—"} {ticket.expirationEthiopianTime ? `(${ticket.expirationEthiopianTime} LT)` : ""}
                        </p>
                      )}
                      <div className="mt-1.5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTicketDetails(ticket)}
                          aria-label={`View details for ${ticket.reference}`}
                          className="inline-flex min-h-[30px] items-center gap-1.5 text-xs font-semibold text-[#294491] hover:text-[#172c60] hover:underline"
                        >
                          <span>ℹ</span>
                          <span>View Details</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => viewHistory(ticket)}
                          aria-label={`View audit log for ${ticket.reference}`}
                          className="inline-flex min-h-[30px] items-center gap-1.5 text-xs font-semibold text-[#294491] hover:text-[#172c60] hover:underline"
                        >
                          <span>🕒</span>
                          <span>Audit Log</span>
                        </button>
                      </div>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <p className="font-semibold text-stone-900">{ticket.person}</p>
                      <p className="text-xs text-stone-500">
                        {ticket.phone || "No phone"} {ticket.email ? `• ${ticket.email}` : ""}
                      </p>
                    </td>

                    <td className="px-4 py-4 align-top">
                      <div className="space-y-2">
                        {serviceList.map((svc, idx) => {
                          const svcTitle = svc.title?.en || svc.title || svc.name || "VIP Service";
                          const svcInst = svc.institution?.code || svc.institution?.name?.en || "";
                          const svcStatus = svc.status || "pending";
                          const serviceIdentifier = svc.ticketServiceId || svc.id || `svc-${idx}`;
                          const serviceKey = `${ticket.id}:${serviceIdentifier}`;
                          const isBusy = updatingKey === serviceKey;

                          return (
                            <div
                              key={serviceKey}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5 text-xs"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  {svcInst && (
                                    <span className="rounded-md bg-blue-50 border border-blue-200 px-1.5 py-0.5 font-mono font-bold text-[#172c60]">
                                      {svcInst}
                                    </span>
                                  )}
                                  <span className="font-semibold text-stone-800 truncate" title={svcTitle}>
                                    {svcTitle}
                                  </span>
                                </div>
                                {svc.completedAt && (
                                  <p className="mt-1 text-[11px] text-stone-500">
                                    Done at: {formatDate(svc.completedAt)}
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <span className={`inline-flex rounded-md border px-2 py-0.5 font-bold ${STATUS_STYLES[svcStatus] || STATUS_STYLES.pending}`}>
                                  {TICKET_STATUSES.find(({ id }) => id === svcStatus)?.label || svcStatus}
                                </span>

                                {canModifyStatus ? (
                                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-600">
                                    <span className="sr-only">Service status for {svcTitle}</span>
                                    <select
                                      value={svcStatus === "completed" ? "completed" : svcStatus === "in-progress" ? "in-progress" : "pending"}
                                      disabled={isBusy || svcStatus === "completed"}
                                      onChange={(e) => {
                                        const next = e.target.value;
                                        if (next !== svcStatus) {
                                          handleUpdateStatus(ticket.id, next, svc.ticketServiceId || svc.id, serviceKey);
                                        }
                                      }}
                                      aria-label={`Update status for ${svcTitle}`}
                                      className="min-h-[36px] rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold text-stone-800 shadow-2xs focus:border-[#294491] focus:outline-none focus:ring-2 focus:ring-[#294491]/20 disabled:opacity-50"
                                    >
                                      <option value="pending" disabled={svcStatus === "in-progress"}>Pending</option>
                                      {svcStatus === "in-progress" && <option value="in-progress">In Progress</option>}
                                      <option value="completed">Completed</option>
                                    </select>
                                    {isBusy && <span className="inline-block animate-spin text-[10px] text-stone-500">↻</span>}
                                  </label>
                                ) : (
                                  svcStatus === "completed" ? (
                                    <span className="inline-flex min-h-[32px] items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                                      ✓ Served
                                    </span>
                                  ) : null
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </td>

                    <td className="whitespace-nowrap px-4 py-4 text-xs text-stone-600 align-top">
                      {formatDate(ticket.issuedAt)}
                    </td>

                    <td className="px-4 py-4 whitespace-nowrap align-top">
                      <span className={`inline-flex border px-2.5 py-1 text-xs font-bold ${STATUS_STYLES[ticket.status] || STATUS_STYLES.pending}`}>
                        {TICKET_STATUSES.find(({ id }) => id === ticket.status)?.label || ticket.status}
                      </span>
                    </td>

                    <td className="px-4 py-4 whitespace-nowrap text-right align-top">
                      {ticket.status === "completed" ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800">
                          <span>✓</span> All Done
                        </span>
                      ) : (
                        <span className="text-xs text-stone-500">
                          {ticket.status === "in-progress" ? "Processing..." : "Queued"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      </>
      )}

      {/* ─── Audit History Modal ─── */}
      {selectedTicketHistory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="w-full max-w-xl rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-stone-900">
                    Audit Trail:
                  </h3>
                  <span className="font-mono font-bold text-xs bg-stone-100 text-stone-800 px-2 py-0.5 rounded border border-stone-200">
                    {selectedTicketHistory.ticket?.reference}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-stone-500">
                  Citizen: <strong>{selectedTicketHistory.ticket?.person}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicketHistory(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="mt-4 max-h-96 overflow-y-auto space-y-3">
              {historyLoading ? (
                <div className="space-y-2.5 py-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="rounded-xl border border-stone-100 bg-stone-50/80 p-3.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <Skeleton className="h-3.5 w-28" />
                        <Skeleton className="h-2.5 w-20" />
                      </div>
                      <Skeleton className="h-3 w-40" />
                      <Skeleton className="h-2.5 w-3/4 opacity-60" />
                    </div>
                  ))}
                </div>
              ) : selectedTicketHistory.records.length === 0 ? (
                <EmptyState
                  icon="queue"
                  title="No status changes recorded"
                  description="This ticket is in its initial queued state and has not been updated yet."
                />
              ) : (
                <div className="relative pl-4 space-y-4 before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-stone-200">
                  {selectedTicketHistory.records.map((rec) => (
                    <div key={rec.id} className="relative rounded-xl border border-stone-200/90 bg-white p-3.5 text-xs shadow-xs">
                      <div className="absolute -left-4.5 top-4 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-600 ring-2 ring-emerald-100"></div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-stone-500">{rec.previousStatus || "QUEUED"}</span>
                          <span className="text-stone-400">→</span>
                          <span className="font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 uppercase text-[11px]">
                            {rec.newStatus}
                          </span>
                        </div>
                        <span className="text-[11px] text-stone-400">{formatDate(rec.createdAt)}</span>
                      </div>
                      <p className="mt-2 text-stone-600">
                        Updated by: <strong className="text-stone-800">{rec.changedByName || "System"}</strong>
                      </p>
                      {rec.notes && (
                        <p className="mt-1.5 rounded-md bg-stone-50 p-2 italic text-stone-700 border border-stone-100">
                          &ldquo;{rec.notes}&rdquo;
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-5 border-t border-stone-100 pt-3 text-right">
              <button
                type="button"
                onClick={() => setSelectedTicketHistory(null)}
                className="rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 shadow-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Customer-Style VIP Ticket Paper Modal (with QR Code) ─── */}
      {selectedTicketDetails && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-150"
          onClick={() => setSelectedTicketDetails(null)}
        >
          <div
            className="relative w-full max-w-md my-auto rounded-3xl bg-[#0F1419] border border-[#334155] p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#CB9D2A]" />
                <h3 className="text-sm font-extrabold text-white tracking-wide">
                  VIP Digital Ticket Paper
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTicketDetails(null)}
                className="rounded-full h-8 w-8 flex items-center justify-center bg-white/10 text-white hover:bg-white/20 transition-colors"
                aria-label="Close ticket paper"
              >
                ✕
              </button>
            </div>

            <VipPassCard
              ticket={toCustomerPassTicket(selectedTicketDetails)}
              language="English"
              isDarkMode={true}
              showZoomToolbar={true}
            />

            <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  const target = selectedTicketDetails;
                  setSelectedTicketDetails(null);
                  viewHistory(target);
                }}
                className="rounded-xl border border-white/20 bg-white/5 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10 transition-colors"
              >
                View Audit Log
              </button>
              <button
                type="button"
                onClick={() => setSelectedTicketDetails(null)}
                className="rounded-xl bg-[#CB9D2A] px-4 py-2 text-xs font-black text-slate-950 hover:bg-[#b88b20] transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
