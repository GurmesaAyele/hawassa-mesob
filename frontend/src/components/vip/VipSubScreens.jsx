import { useState } from "react";
import { API_CONFIG, resolveLocalizedValue } from "../../config/api";
import { resolveLifecycleBadge } from "./VipPassCard";
import { VIP_STRINGS } from "./vipStrings";

export function InstitutionServicesDrawer({
  institution,
  language,
  isDark,
  selectedServices,
  onToggleService,
  onClose,
  onProceed,
}) {
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState(null);

  if (!institution) return null;

  const t = VIP_STRINGS[language] || VIP_STRINGS.English;
  const instName = resolveLocalizedValue(institution.name, language) || institution.code || "";
  const instDesc = resolveLocalizedValue(institution.description, language) || "";
  const logoSrc = institution.icon || institution.logo
    ? (String(institution.icon || institution.logo).startsWith("http") || String(institution.icon || institution.logo).startsWith("/")
      ? (institution.icon || institution.logo)
      : `${API_CONFIG.BASE_URL}${institution.icon || institution.logo}`)
    : "";

  const q = query.trim().toLowerCase();
  const filteredServices = (institution.services || [])
    .filter((s) => s.isActive !== false)
    .filter((s) => {
      if (!q) return true;
      const title = (resolveLocalizedValue(s.title, language) || "").toLowerCase();
      const desc = (resolveLocalizedValue(s.description, language) || "").toLowerCase();
      return title.includes(q) || desc.includes(q);
    });

  const searchHint = language === "Amharic"
    ? `በ${instName} ውስጥ አገልግሎት ይፈልጉ...`
    : language === "Sidama"
      ? `${instName} giddo oosate hasa...`
      : `Search services in ${instName}...`;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className={`w-full sm:max-w-lg h-[88vh] sm:h-auto sm:max-h-[88vh] rounded-t-[26px] sm:rounded-[26px] flex flex-col overflow-hidden shadow-2xl ${
          isDark ? "bg-[#1E293B] text-white" : "bg-white text-[#172033]"
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle + Header matching institution_services_sheet.dart */}
        <div
          className={`px-5 pt-3 pb-3.5 border-b ${
            isDark ? "bg-[#0F172A] border-[#334155]" : "bg-[#F1F5F9] border-[#E2E8F0]"
          }`}
        >
          <div
            className={`w-[42px] h-1 rounded-full mx-auto mb-3 ${
              isDark ? "bg-white/25" : "bg-black/25"
            }`}
          />
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 shrink-0 rounded-[12px] bg-white p-1.5 shadow-sm flex items-center justify-center overflow-hidden">
              {logoSrc ? (
                <img src={logoSrc} alt="" className="w-full h-full object-contain" />
              ) : (
                <span className="font-black text-[#294491]">{instName.slice(0, 1)}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-[16.5px] font-extrabold leading-tight line-clamp-2">{instName}</h3>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11.5px]">
                {institution.floorRoomNumber && (
                  <span className="font-bold text-[#CB9D2A]">{institution.floorRoomNumber}</span>
                )}
                {selectedServices.length > 0 && (
                  <span className={isDark ? "text-white/60 font-semibold" : "text-[#64748B] font-semibold"}>
                    • {selectedServices.length} {t.servicesSelected}
                  </span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close institution services"
              className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3.5">
          {instDesc && (
            <p className={`text-[13px] leading-[1.4] ${isDark ? "text-white/70" : "text-[#64748B]"}`}>
              {instDesc}
            </p>
          )}

          {/* Royal Blue Pill Search Bar matching InstitutionModal & Flutter */}
          <div className="rounded-full bg-[#294491] shadow-[0_4px_10px_rgba(41,68,145,0.22)] flex items-center px-4 py-2.5 gap-2.5">
            <svg className="w-5 h-5 text-white shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchHint}
              className="w-full bg-transparent text-white placeholder:text-white/75 text-[13.5px] font-medium focus:outline-none"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} className="text-white/75 text-xs font-bold">
                ✕
              </button>
            )}
          </div>

          {filteredServices.length === 0 ? (
            <div className="py-9 text-center space-y-2">
              <p className={`text-[15px] font-semibold ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
                {t.noServices}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredServices.map((service) => {
                const selected = selectedServices.some((s) => s.id === service.id);
                const isExpanded = expandedId === service.id;
                const title = resolveLocalizedValue(service.title, language);
                const desc = resolveLocalizedValue(service.description, language);
                const reqs = Array.isArray(service.requirements)
                  ? service.requirements.map((r) => resolveLocalizedValue(r, language)).filter(Boolean)
                  : [];

                return (
                  <div
                    key={service.id}
                    className={`rounded-[16px] border-[1.8px] p-3.5 transition-all ${
                      selected
                        ? isDark
                          ? "border-[#CB9D2A] bg-[#CB9D2A]/15"
                          : "border-[#CB9D2A] bg-[#CB9D2A]/10"
                        : isDark
                          ? "border-transparent bg-[#334155]/70"
                          : "border-transparent bg-[#F1F5F9]"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleService(service, institution)}
                      className="w-full text-left flex items-center gap-3"
                    >
                      <span
                        className={`w-[26px] h-[26px] shrink-0 rounded-[8px] border-2 flex items-center justify-center transition-colors ${
                          selected
                            ? "bg-[#CB9D2A] border-[#CB9D2A] text-[#0F172A]"
                            : isDark
                              ? "border-white/40 text-white/55"
                              : "border-black/40 text-black/45"
                        }`}
                      >
                        {selected ? (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m-7-7h14" />
                          </svg>
                        )}
                      </span>

                      <div className="min-w-0 flex-1">
                        <p className="text-[14.5px] font-bold leading-snug">{title}</p>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          <span
                            className={`rounded-[6px] px-2 py-0.5 text-[11px] font-semibold ${
                              isDark ? "bg-white/10 text-white/70" : "bg-black/5 text-[#64748B]"
                            }`}
                          >
                            {service.estimatedFee == null
                              ? t.serviceFee
                              : service.estimatedFee === 0
                                ? t.free
                                : `${service.estimatedFee} ${t.currency}`}
                          </span>
                          {service.processingDays != null && (
                            <span
                              className={`rounded-[6px] px-2 py-0.5 text-[11px] font-semibold ${
                                isDark ? "bg-white/10 text-white/70" : "bg-black/5 text-[#64748B]"
                              }`}
                            >
                              {service.processingDays} {service.processingDays === 1 ? t.day : t.days}
                            </span>
                          )}
                        </div>
                      </div>

                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1.5 text-[11px] font-extrabold ${
                          selected
                            ? "bg-[#CB9D2A] text-[#0F172A]"
                            : isDark
                              ? "bg-white/10 text-white/70"
                              : "bg-black/10 text-[#172033]"
                        }`}
                      >
                        {selected ? `✓ ${t.selectedForVIP}` : "+ VIP"}
                      </span>
                    </button>

                    {(desc || reqs.length > 0) && (
                      <div className="mt-2">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : service.id)}
                          className="inline-flex items-center gap-1 text-[11.5px] font-bold text-[#CB9D2A]"
                        >
                          <span>{isExpanded ? "▴" : "ⓘ"}</span>
                          <span>{t.viewDetails}</span>
                        </button>

                        {isExpanded && (
                          <div
                            className={`mt-2 rounded-[10px] p-2.5 text-xs space-y-1.5 ${
                              isDark ? "bg-[#0F172A]/70 text-white/75" : "bg-white text-[#172033]"
                            }`}
                          >
                            {desc && <p className="leading-relaxed">{desc}</p>}
                            {reqs.length > 0 && (
                              <div>
                                <p className={`text-[11.5px] font-extrabold mb-1 ${isDark ? "text-[#E6CA65]" : "text-[#294491]"}`}>
                                  {t.requiredDocuments}:
                                </p>
                                <ul className="space-y-0.5">
                                  {reqs.map((r, i) => (
                                    <li key={i} className="flex items-start gap-1.5">
                                      <span className="text-[#CB9D2A] font-black">•</span>
                                      <span>{r}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sticky Footer Proceed Button matching institution_services_sheet.dart */}
        {selectedServices.length > 0 && (
          <div
            className={`px-4 pt-3 pb-4 border-t ${
              isDark ? "bg-[#0F172A] border-[#334155]" : "bg-[#F1F5F9] border-[#E2E8F0]"
            }`}
          >
            <button
              type="button"
              onClick={() => {
                onClose();
                onProceed();
              }}
              className="w-full rounded-[14px] bg-[#CB9D2A] hover:bg-[#b88b20] text-[#0F172A] font-black py-3.5 text-[14.5px] shadow-md flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
              <span>
                {t.proceedWithSelected} ({selectedServices.length})
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function LiveQueueTab({
  language,
  isDark,
  availability,
  dashboardData,
  loading,
  error,
  onRefresh,
}) {
  const t = VIP_STRINGS[language] || VIP_STRINGS.English;
  const isOpen = availability?.acceptingCustomers ?? true;
  const placesRemaining = availability?.placesRemaining ?? 0;
  const waiting = availability?.customersWaiting ?? 0;
  const serving = availability?.customersServing ?? 0;
  const completed = availability?.customersCompletedToday ?? 0;
  const counters = dashboardData?.deskCounters || [];

  const metricCards = [
    { label: t.placesRemaining, value: placesRemaining, accent: "#CB9D2A" },
    { label: t.waitingNow, value: waiting, accent: "#294491" },
    { label: t.servingNow, value: serving, accent: "#10B981" },
    { label: t.completedToday, value: completed, accent: "#8B5CF6" },
  ];

  return (
    <div className="px-4 pt-4 pb-8 space-y-4">
      {/* Live Banner Card matching live_queue_screen.dart */}
      <div
        className="rounded-[22px] p-[18px] text-white shadow-[0_5px_14px_rgba(0,0,0,0.2)]"
        style={{
          background: "linear-gradient(135deg, #294491 0%, #1E293B 55%, #CB9D2A 100%)",
        }}
      >
        <div className="flex items-center justify-between">
          <img
            src="/icons/hawasssa_mesob.png"
            alt="Hawassa MESOB"
            className="h-9 object-contain"
          />
          <button
            type="button"
            onClick={onRefresh}
            aria-label="Refresh live queue"
            className="p-2 rounded-full hover:bg-white/15 text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>

        <h2 className="mt-2.5 text-[20px] font-black">{t.liveQueueTitle}</h2>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-[12px] font-bold">
            <span className={`w-[9px] h-[9px] rounded-full ${isOpen ? "bg-[#34D399]" : "bg-[#EF4444]"}`} />
            <span>{isOpen ? t.openStatus : t.closedStatus}</span>
          </div>
          {availability?.operatingHours?.displayWindow && (
            <span className="text-[11px] font-semibold text-white/80">
              Mon–Fri • {availability.operatingHours.displayWindow}
            </span>
          )}
        </div>
      </div>

      {/* 2x2 Metric Grid matching live_queue_screen.dart */}
      {availability && (
        <div className="grid grid-cols-2 gap-2.5">
          {metricCards.map((m) => (
            <div
              key={m.label}
              style={{ borderColor: `${m.accent}73` }}
              className={`rounded-[16px] border px-3.5 py-2.5 ${
                isDark ? "bg-[#1E293B]" : "bg-white"
              }`}
            >
              <p className="text-[22px] font-black leading-tight" style={{ color: m.accent }}>
                {m.value}
              </p>
              <p className={`text-[11.5px] font-bold truncate ${isDark ? "text-white/70" : "text-[#64748B]"}`}>
                {m.label}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Currently Serving Highlight */}
      {dashboardData?.queue?.currentlyServing && (
        <div
          className={`rounded-[16px] border-[1.8px] border-[#10B981] p-3.5 flex items-center justify-between ${
            isDark ? "bg-[#1E293B]" : "bg-white"
          }`}
        >
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#10B981]">
              {t.servingNow}
            </p>
            <p className="font-mono text-lg font-black mt-0.5">
              {dashboardData.queue.currentlyServing.queueDisplay}
            </p>
            <p className={`text-xs font-semibold ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
              {dashboardData.queue.currentlyServing.institutionName || dashboardData.queue.currentlyServing.counterDisplay}
            </p>
          </div>
          <span className="rounded-full bg-[#10B981] text-white px-3 py-1 text-[11px] font-black">
            SERVING
          </span>
        </div>
      )}

      {/* Counter List matching live_queue_screen.dart */}
      {loading && counters.length === 0 ? (
        <div className="py-10 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#CB9D2A] border-t-transparent" />
        </div>
      ) : error && counters.length === 0 ? (
        <p className="text-center text-sm text-[#EF4444] py-6">{error}</p>
      ) : (
        <div className="space-y-2.5">
          {counters.map((counter, idx) => {
            const hasPending = (counter.pendingCount || 0) > 0;
            return (
              <div
                key={counter.institutionId || idx}
                className={`rounded-[16px] p-3.5 flex items-center justify-between gap-3 border ${
                  hasPending
                    ? "border-[#CB9D2A] border-[1.8px]"
                    : isDark
                      ? "border-[#334155]"
                      : "border-[#E2E8F0]"
                } ${isDark ? "bg-[#1E293B]" : "bg-white"}`}
              >
                <div className="min-w-0">
                  <p className="text-[14.5px] font-extrabold truncate">{counter.institutionName}</p>
                  <p className={`text-[12px] font-semibold mt-0.5 ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
                    {counter.roomNumber || "Service Hall"} • {counter.staffName || "Officer"}
                  </p>
                </div>
                <div
                  className={`w-11 h-11 shrink-0 rounded-[12px] flex items-center justify-center text-[17px] font-black ${
                    hasPending
                      ? "bg-[#CB9D2A] text-[#0F172A]"
                      : isDark
                        ? "bg-[#334155] text-white/55"
                        : "bg-[#F1F5F9] text-[#64748B]"
                  }`}
                >
                  {counter.pendingCount || 0}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function MyPassesTab({
  language,
  isDark,
  savedPasses,
  onOpenPass,
  trackPhone,
  setTrackPhone,
  otpRequested,
  otpInput,
  setOtpInput,
  otpRefFallback,
  setOtpRefFallback,
  devOtpHint,
  otpBusy,
  otpError,
  trackingToken,
  verifiedPhoneTickets,
  verifiedFilter,
  setVerifiedFilter,
  onRequestOtp,
  onVerifyOtp,
  onSwitchPhone,
  quickRef,
  setQuickRef,
  quickPhone,
  setQuickPhone,
  quickBusy,
  quickError,
  quickMatches,
  onQuickTrack,
}) {
  const t = VIP_STRINGS[language] || VIP_STRINGS.English;

  const inputClass = `w-full rounded-[12px] border px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none ${
    isDark
      ? "bg-[#0F172A] border-[#334155] text-white placeholder:text-white/40"
      : "bg-[#F8FAFC] border-[#E2E8F0] text-[#172033] placeholder:text-[#94A3B8]"
  }`;

  return (
    <div className="px-4 pt-4 pb-8 space-y-5">
      {/* Track Existing Application Card matching my_passes_screen.dart */}
      <div
        className={`rounded-[22px] p-[18px] border shadow-[0_4px_12px_rgba(0,0,0,0.08)] ${
          isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-[12px] bg-[#294491]/15 text-[#CB9D2A] shrink-0">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold">{t.trackTitle}</h2>
            <p className={`text-[12px] mt-0.5 ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
              {t.trackSubtitle}
            </p>
          </div>
        </div>

        <form onSubmit={onQuickTrack} className="mt-4 space-y-3">
          <input
            type="text"
            required
            value={quickRef}
            onChange={(e) => setQuickRef(e.target.value)}
            placeholder={t.referencePlaceholder}
            className={`${inputClass} uppercase font-mono`}
          />
          <input
            type="tel"
            required
            value={quickPhone}
            onChange={(e) => setQuickPhone(e.target.value)}
            placeholder={t.citizenPhonePlaceholder}
            className={inputClass}
          />
          <button
            type="submit"
            disabled={quickBusy}
            className="w-full rounded-[14px] bg-[#CB9D2A] hover:bg-[#b88b20] text-[#0F172A] font-black py-3.5 text-[14.5px] flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <span>{quickBusy ? "..." : t.trackBtn}</span>
          </button>

          {quickError && (
            <div className="rounded-[12px] bg-[#EF4444]/12 border border-[#EF4444]/40 p-3 text-[12.5px] font-semibold text-[#EF4444]">
              {quickError}
            </div>
          )}

          {quickMatches.length > 1 && (
            <div className="space-y-2 pt-1">
              {quickMatches.map((m) => (
                <button
                  key={m.reference}
                  type="button"
                  onClick={() => onOpenPass(m)}
                  className={`w-full rounded-[12px] border p-3 text-left flex items-center justify-between ${
                    isDark ? "bg-[#0F172A] border-[#334155]" : "bg-[#F8FAFC] border-[#E2E8F0]"
                  }`}
                >
                  <span className="font-mono text-sm font-black text-[#CB9D2A]">{m.reference}</span>
                  <span className="text-xs font-bold">{resolveLifecycleBadge(m, t).label}</span>
                </button>
              ))}
            </div>
          )}
        </form>
      </div>

      {/* Track All Tickets by Phone (OTP Verification) in matching Flutter card style */}
      <div
        className={`rounded-[22px] p-[18px] border shadow-[0_4px_12px_rgba(0,0,0,0.08)] ${
          isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
        }`}
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-[12px] bg-[#294491]/15 text-[#CB9D2A] shrink-0">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
            </svg>
          </div>
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold">{t.phoneTrackTitle}</h2>
            <p className={`text-[12px] mt-0.5 ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
              {t.phoneTrackSubtitle}
            </p>
          </div>
        </div>

        {otpError && (
          <div className="mt-3 rounded-[12px] bg-[#EF4444]/12 border border-[#EF4444]/40 p-3 text-[12.5px] font-semibold text-[#EF4444]">
            {otpError}
          </div>
        )}

        {!trackingToken ? (
          <div className="mt-4 space-y-3">
            <form onSubmit={onRequestOtp} className="flex gap-2">
              <input
                type="tel"
                required
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder={t.citizenPhonePlaceholder}
                className={`${inputClass} flex-1`}
              />
              <button
                type="submit"
                disabled={otpBusy}
                className="shrink-0 rounded-[12px] bg-[#294491] text-white font-extrabold px-4 text-xs sm:text-sm disabled:opacity-50"
              >
                {otpBusy ? "..." : t.sendOtp}
              </button>
            </form>

            {otpRequested && (
              <form onSubmit={onVerifyOtp} className="space-y-2.5 pt-2 border-t border-black/10 dark:border-white/10">
                {devOtpHint && (
                  <p className="rounded-[10px] bg-[#CB9D2A]/15 border border-[#CB9D2A]/40 px-3 py-2 text-xs font-bold text-[#CB9D2A]">
                    Verification OTP: <span className="font-mono font-black">{devOtpHint}</span>
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="6-digit OTP"
                    className={`${inputClass} font-mono tracking-widest`}
                  />
                  <input
                    type="text"
                    value={otpRefFallback}
                    onChange={(e) => setOtpRefFallback(e.target.value)}
                    placeholder="Or full reference (optional)"
                    className={`${inputClass} font-mono uppercase`}
                  />
                </div>
                <button
                  type="submit"
                  disabled={otpBusy || (!otpInput.trim() && !otpRefFallback.trim())}
                  className="w-full rounded-[14px] bg-[#CB9D2A] text-[#0F172A] font-black py-3 text-sm disabled:opacity-50"
                >
                  {otpBusy ? "..." : t.verifyOtp}
                </button>
              </form>
            )}
          </div>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between text-xs rounded-[10px] bg-[#10B981]/15 border border-[#10B981]/40 px-3 py-2">
              <span className="font-bold text-[#10B981]">
                ✓ {trackPhone} ({verifiedPhoneTickets.length})
              </span>
              <button type="button" onClick={onSwitchPhone} className="font-bold underline">
                Change
              </button>
            </div>
            <input
              type="search"
              value={verifiedFilter}
              onChange={(e) => setVerifiedFilter(e.target.value)}
              placeholder="Filter reference (e.g. 2508801FA9)"
              className={inputClass}
            />
            <div className="space-y-2">
              {verifiedPhoneTickets.map((pass) => {
                const badge = resolveLifecycleBadge(pass, t);
                return (
                  <button
                    key={pass.reference}
                    type="button"
                    onClick={() => onOpenPass(pass)}
                    className={`w-full text-left rounded-[16px] border p-3.5 flex items-center justify-between gap-3 ${
                      isDark ? "bg-[#0F172A] border-[#334155]" : "bg-[#F8FAFC] border-[#E2E8F0]"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-mono font-black text-sm">{pass.reference}</p>
                      <p className={`text-[11px] mt-0.5 ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
                        {pass.applicationDate || "—"} • Exp: {pass.expirationDate || "—"}
                      </p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${badge.pillClass}`}>
                      {badge.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Saved VIP Passes Wallet matching my_passes_screen.dart */}
      <div>
        <h3 className="text-[17px] font-black mb-2.5">{t.savedPassesTitle}</h3>
        {savedPasses.length === 0 ? (
          <div
            className={`rounded-[18px] p-6 text-center border ${
              isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
            }`}
          >
            <svg
              className={`w-11 h-11 mx-auto mb-2.5 ${isDark ? "text-white/30" : "text-black/25"}`}
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M22 10V6c0-1.1-.9-2-2-2H4c-1.1 0-1.99.9-1.99 2v4c1.1 0 1.99.9 1.99 2s-.89 2-2 2v4c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2v-4c-1.1 0-2-.9-2-2s.9-2 2-2zm-2-1.46c-1.19.69-2 1.99-2 3.46s.81 2.77 2 3.46V18H4v-2.54c1.19-.69 2-1.99 2-3.46 0-1.48-.8-2.77-1.99-3.46L4 6h16v2.54z" />
            </svg>
            <p className={`text-[13px] leading-[1.45] ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
              {t.noSavedPasses}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {savedPasses.map((pass) => {
              const badge = resolveLifecycleBadge(pass, t);
              const ref = pass.reference || pass.applicationReference;
              return (
                <button
                  key={ref}
                  type="button"
                  onClick={() => onOpenPass(pass)}
                  className={`w-full text-left rounded-[18px] p-3.5 border-[1.5px] border-[#CB9D2A]/55 flex items-center gap-3.5 ${
                    isDark ? "bg-[#1E293B]" : "bg-white"
                  }`}
                >
                  <div
                    className="w-11 h-11 shrink-0 rounded-[12px] flex items-center justify-center text-[#0F172A]"
                    style={{ background: "linear-gradient(45deg, #B8860B, #CB9D2A, #E6CA65)" }}
                  >
                    <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M3 11h8V3H3v8zm2-6h4v4H5V5zm8-2v8h8V3h-8zm6 6h-4V5h4v4zM3 21h8v-8H3v8zm2-6h4v4H5v-4zm13 0h-2v2h2v2h-2v2h2v-2h2v2h2v-2h-2v-2h2v-2h-2v-2h-2v2zm-4 0v2h2v-2h-2zm2 4h-2v2h2v-2z" />
                    </svg>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-mono font-black text-[14.5px] truncate">{ref}</p>
                    <p className={`text-[12px] mt-0.5 ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
                      {(pass.services || []).length} {t.servicesSelected} • {pass.vipFee || pass.amount || 1000} {pass.currency || t.currency}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-extrabold ${badge.pillClass}`}>
                    {badge.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
