import { useState } from "react";
import { resolveLocalizedValue } from "../../config/api";
import { formatEthiopianCalendarDate } from "../../utils/ethiopianDate";
import { VIP_STRINGS } from "./vipStrings";

const LIFECYCLE_STYLES = {
  AVAILABLE: {
    label: "AVAILABLE",
    pillClass: "bg-[#ECFDF5] border-[#34D399] text-[#047857]",
  },
  EXPIRED: {
    label: "EXPIRED",
    pillClass: "bg-[#FFFBEB] border-[#F59E0B] text-[#92400E]",
  },
  CANCELLED: {
    label: "CANCELLED",
    pillClass: "bg-[#FEF2F2] border-[#EF4444] text-[#B91C1C]",
  },
  USED: {
    label: "SERVED",
    pillClass: "bg-[#EEF2FF] border-[#818CF8] text-[#3730A3]",
  },
  PENDING: {
    label: "PENDING",
    pillClass: "bg-[#F1F5F9] border-[#94A3B8] text-[#475569]",
  },
};

export function resolveLifecycleBadge(ticket, t = VIP_STRINGS.English) {
  const proc = (ticket?.serviceProcessingStatus || ticket?.overallStatus || ticket?.status || "").toUpperCase();
  if (proc === "COMPLETED" || ticket?.isServed === true) {
    return { ...LIFECYCLE_STYLES.USED, statusKey: "USED", label: t.statusCompleted || "SERVED" };
  }
  const key = (ticket?.lifecycleStatus || "").toUpperCase();
  if (key === "USED") {
    return { ...LIFECYCLE_STYLES.USED, statusKey: "USED", label: t.statusCompleted || "SERVED" };
  }
  if (key === "EXPIRED") {
    return { ...LIFECYCLE_STYLES.EXPIRED, statusKey: "EXPIRED", label: t.statusExpired || "EXPIRED" };
  }
  if (key === "CANCELLED") {
    return { ...LIFECYCLE_STYLES.CANCELLED, statusKey: "CANCELLED", label: t.statusCancelled || "CANCELLED" };
  }
  if (key === "AVAILABLE") {
    return {
      ...LIFECYCLE_STYLES.AVAILABLE,
      statusKey: "AVAILABLE",
      label: t.statusAvailable || "AVAILABLE",
    };
  }
  if (key === "PENDING") {
    return { ...LIFECYCLE_STYLES.PENDING, statusKey: "PENDING", label: t.statusPending || "PENDING" };
  }

  const raw = (ticket?.ticketStatus || ticket?.status || "").toUpperCase();
  if (raw === "USED") {
    return { ...LIFECYCLE_STYLES.USED, statusKey: "USED", label: t.statusCompleted || "SERVED" };
  }
  if (raw === "EXPIRED") {
    return { ...LIFECYCLE_STYLES.EXPIRED, statusKey: "EXPIRED", label: t.statusExpired || "EXPIRED" };
  }
  if (raw === "CANCELLED") {
    return { ...LIFECYCLE_STYLES.CANCELLED, statusKey: "CANCELLED", label: t.statusCancelled || "CANCELLED" };
  }
  if (["CONFIRMED", "QUEUED", "SERVING"].includes(raw)) {
    return { ...LIFECYCLE_STYLES.AVAILABLE, statusKey: "AVAILABLE", label: t.statusAvailable || "AVAILABLE" };
  }
  return { ...LIFECYCLE_STYLES.PENDING, statusKey: "PENDING", label: t.statusPending || "PENDING" };
}

export default function VipPassCard({
  ticket,
  language = "English",
  isDarkMode = true,
  fallbackCitizenName = "",
  fallbackServices = [],
  showZoomToolbar = true,
}) {
  const [zoom, setZoom] = useState(1);
  const [copiedToast, setCopiedToast] = useState(false);

  if (!ticket) return null;

  const t = VIP_STRINGS[language] || VIP_STRINGS.English;
  const badge = resolveLifecycleBadge(ticket, t);
  const reference = ticket.reference || ticket.applicationReference || ticket.ticketCode || "VIP";
  const notchBg = isDarkMode ? "#0F1419" : "#F9FAFB";
  const amount = ticket.vipFee ?? ticket.amount ?? 1000;
  const currency = ticket.currency || t.currency || "ETB";
  const citizenName = (ticket.citizenName || ticket.maskedCitizenName || fallbackCitizenName || "").trim();

  // Deduplicate services
  const services = [];
  const seen = new Set();
  for (const s of [...(ticket.services || []), ...(fallbackServices || [])]) {
    if (!s) continue;
    const key = s.id || resolveLocalizedValue(s.title, language) || resolveLocalizedValue(s.name, language);
    if (key && !seen.has(key)) {
      seen.add(key);
      services.push(s);
    }
  }

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopiedToast(true);
      setTimeout(() => setCopiedToast(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePrint = () => {
    window.print?.();
  };

  const handleShare = async () => {
    const shareText = `Hawassa MESOB Center - VIP Ticket\nReference: ${reference}\nAmount: ${amount} ${currency}\nStatus: ${badge.label}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Hawassa MESOB VIP Ticket (${reference})`,
          text: shareText,
          url: `${window.location.origin}/vip`,
        });
      } else {
        await navigator.clipboard.writeText(shareText);
        setCopiedToast(true);
        setTimeout(() => setCopiedToast(false), 2000);
      }
    } catch {
      // user cancelled share
    }
  };

  return (
    <div className="flex flex-col items-center">
      {/* Zoom Toolbar matching vip_ticket_pass_card.dart */}
      {showZoomToolbar && (
        <div className="mb-3.5 inline-flex items-center rounded-full bg-[#1E293B]/90 border border-[#334155] px-2.5 py-1 text-white shadow-sm no-print">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.1).toFixed(2)))}
            aria-label="Zoom out pass"
            className="h-7 w-7 flex items-center justify-center rounded-full hover:bg-white/10 text-white/80"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 12h14" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="px-2.5 font-mono text-xs font-extrabold text-[#CB9D2A]"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.25, +(z + 0.1).toFixed(2)))}
            aria-label="Zoom in pass"
            className="h-7 w-7 flex items-center justify-center rounded-full hover:bg-white/10 text-white/80"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 5v14m-7-7h14" />
            </svg>
          </button>
        </div>
      )}

      {/* Physical-Style White & Gold Perforated VIP Ticket Pass */}
      <div
        style={{ transform: `scale(${zoom})`, transformOrigin: "top center" }}
        className="w-full max-w-[370px] bg-white rounded-[24px] border-[2.2px] border-[#CB9D2A] shadow-[0_12px_28px_rgba(0,0,0,0.28)] transition-transform duration-200 overflow-visible"
      >
        {/* Top Section */}
        <div className="px-5 pt-[18px] pb-3 text-left text-[#0F172A]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/favicon.png"
                alt="Hawassa MESOB"
                className="w-[34px] h-[34px] rounded-full object-cover shrink-0"
              />
              <span className="text-[20px] font-black tracking-[1px] text-[#B8860B] truncate">
                {t.vipTicketTitle}
              </span>
            </div>
            <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10.5px] font-extrabold tracking-[0.6px] ${badge.pillClass}`}>
              {badge.label}
            </span>
          </div>

          <div className="mt-4">
            <p className="text-[9.5px] font-extrabold tracking-[1.1px] uppercase text-[#94A3B8]">
              {t.applicationReference}
            </p>
            <button
              type="button"
              onClick={handleCopy}
              className="mt-0.5 w-full flex items-center justify-between gap-2 text-left group"
            >
              <span className="font-mono text-[18px] font-black text-[#0F172A] break-all">
                {reference}
              </span>
              <svg className="w-4 h-4 shrink-0 text-[#B8860B]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" />
              </svg>
            </button>
            {copiedToast && (
              <p className="text-[11px] font-bold text-[#047857] mt-0.5">{t.copyRef}</p>
            )}
          </div>

          {/* Amount & Payment Method */}
          <div className="mt-3.5 grid grid-cols-2 gap-3">
            <div>
              <p className="text-[9.5px] font-extrabold tracking-[1px] uppercase text-[#94A3B8]">
                {t.amount}
              </p>
              <p className="mt-0.5 text-[14px] font-extrabold text-[#0F172A]">
                {amount} {currency}
              </p>
            </div>
            <div>
              <p className="text-[9.5px] font-extrabold tracking-[1px] uppercase text-[#94A3B8]">
                {t.paymentMethod}
              </p>
              <p className="mt-0.5 text-[14px] font-extrabold text-[#0F172A] truncate">
                {ticket.paymentMethod || "Chapa"}
              </p>
            </div>
          </div>

          {/* Order Date & Expiry Date in Ethiopian Calendar (E.C.) */}
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[#F1F5F9] pt-2.5 text-[11px]">
            <div>
              <p className="text-[9px] font-extrabold tracking-[0.8px] uppercase text-[#94A3B8]">
                {t.orderDateLabel || "ORDER DATE"}
              </p>
              <p className="font-bold text-[#1E293B] mt-0.5 leading-snug">
                {formatEthiopianCalendarDate(
                  ticket.applicationDate || ticket.validityStartDate || ticket.createdAt,
                  language,
                  ticket.validityStartEthiopianTime || ""
                )}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-extrabold tracking-[0.8px] uppercase text-[#94A3B8]">
                {t.expiryDateLabel || "EXPIRY DATE"}
              </p>
              <p className={`font-bold mt-0.5 leading-snug ${badge.statusKey === "EXPIRED" ? "text-[#B91C1C]" : "text-[#1E293B]"}`}>
                {formatEthiopianCalendarDate(
                  ticket.expirationDate || ticket.expiresAt,
                  language,
                  ticket.expirationEthiopianTime || ""
                )}
              </p>
            </div>
          </div>

          {citizenName && (
            <div className="mt-3 border-t border-[#F1F5F9] pt-2.5 flex items-center justify-between gap-2">
              <span className="text-[9.5px] font-extrabold tracking-[1px] uppercase text-[#94A3B8]">
                {t.citizenName}
              </span>
              <span className="text-[13px] font-extrabold text-[#1E293B] truncate">
                {citizenName}
              </span>
            </div>
          )}

          <div className="mt-3 border-t border-[#F1F5F9] pt-2.5">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5 text-[#CB9D2A]" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
                </svg>
                <span className="text-[10px] font-extrabold tracking-[0.9px] uppercase text-[#64748B]">
                  {t.selectedServices}
                </span>
              </div>
              {services.length > 0 && (
                <span className="rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-black text-[#92400E]">
                  {services.length}
                </span>
              )}
            </div>

            {services.length === 0 ? (
              <div className="rounded-[10px] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-2 flex items-center gap-2">
                <span className="text-[#CB9D2A] font-black text-xs">✦</span>
                <span className="text-[12px] font-bold text-[#92400E]">
                  {t.priorityQueueAccess}
                </span>
              </div>
            ) : (
              <div className="space-y-1.5">
                {services.map((s, idx) => {
                  const title =
                    resolveLocalizedValue(s.title, language) ||
                    resolveLocalizedValue(s.name, language) ||
                    "VIP Service";
                  const instName = s.provider?.name
                    ? resolveLocalizedValue(s.provider.name, language)
                    : resolveLocalizedValue(s.institutionName, language);
                  const room = s.provider?.floorRoomNumber || "";
                  return (
                    <div
                      key={s.id || idx}
                      className="rounded-[10px] bg-[#FFFBEB] border border-[#FDE68A] px-2.5 py-2 flex items-start gap-2"
                    >
                      <span className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#CB9D2A] text-white">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                        </svg>
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12.5px] font-extrabold text-[#0F172A] leading-snug">
                          {title}
                        </p>
                        {instName && (
                          <p className="text-[10.5px] font-bold text-[#92400E]">
                            {[instName, room].filter(Boolean).join(" • ")}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Perforated Divider with Side Cutout Notches matching vip_ticket_pass_card.dart */}
        <div className="relative h-6 flex items-center overflow-hidden">
          <div className="w-full px-5 flex items-center justify-between">
            {Array.from({ length: 20 }).map((_, i) => (
              <span key={i} className="w-[5px] h-[5px] rounded-full bg-[#E2E8F0]" />
            ))}
          </div>
          <span
            style={{ backgroundColor: notchBg }}
            className="absolute -left-3 w-6 h-6 rounded-full border-2 border-[#CB9D2A]"
          />
          <span
            style={{ backgroundColor: notchBg }}
            className="absolute -right-3 w-6 h-6 rounded-full border-2 border-[#CB9D2A]"
          />
        </div>

        {/* Bottom QR Section + Gold Scanner Corner Brackets */}
        <div className="px-5 pt-2 pb-[18px] flex flex-col items-center text-center">
          <p className="text-[13px] font-extrabold text-[#1E293B]">{t.yourDigitalTicket}</p>

          {/* Framed QR with 4 Gold Corner Brackets */}
          <div className="mt-2.5 relative p-2.5">
            <span className="absolute top-1 left-1 w-[18px] h-[18px] border-t-[3px] border-l-[3px] border-[#CB9D2A] rounded-tl-[2px]" />
            <span className="absolute top-1 right-1 w-[18px] h-[18px] border-t-[3px] border-r-[3px] border-[#CB9D2A] rounded-tr-[2px]" />
            <span className="absolute bottom-1 left-1 w-[18px] h-[18px] border-b-[3px] border-l-[3px] border-[#CB9D2A] rounded-bl-[2px]" />
            <span className="absolute bottom-1 right-1 w-[18px] h-[18px] border-b-[3px] border-r-[3px] border-[#CB9D2A] rounded-br-[2px]" />

            <div className="p-2.5 bg-white rounded-[14px] border border-[#F1F5F9]">
              {ticket.qrCodeUrl && badge.statusKey !== "EXPIRED" && badge.statusKey !== "CANCELLED" ? (
                <img
                  src={ticket.qrCodeUrl}
                  alt={`QR pass ${reference}`}
                  className="w-[146px] h-[146px] object-contain"
                />
              ) : (
                <div className="w-[146px] h-[146px] flex flex-col items-center justify-center bg-[#F8FAFC] rounded-lg px-3 text-[#64748B]">
                  <span className="text-xs font-extrabold">{badge.label}</span>
                  <span className="text-[10px] mt-1 font-mono">{reference}</span>
                </div>
              )}
            </div>
          </div>

          <p className="mt-2.5 text-[11px] leading-[1.35] text-[#64748B] font-medium">
            {t.checkInInstructions}
          </p>

          {/* Action Buttons (PDF, Print, Share) matching vip_ticket_pass_card.dart */}
          <div className="mt-3.5 w-full grid grid-cols-10 gap-1.5 no-print">
            <button
              type="button"
              onClick={handlePrint}
              className="col-span-4 inline-flex items-center justify-center gap-1.5 rounded-[12px] bg-[#1E293B] hover:bg-[#0F172A] text-white px-2 py-2.5 text-[11.5px] font-bold shadow-xs"
            >
              <svg className="w-4 h-4 text-[#E6CA65] shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M20 2H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-8.5 7.5c0 .83-.67 1.5-1.5 1.5H9v2H7.5V7H10c.83 0 1.5.67 1.5 1.5v1zm5 2c0 .83-.67 1.5-1.5 1.5h-2.5V7H15c.83 0 1.5.67 1.5 1.5v3zm4-3H19v1h1.5V11H19v2h-1.5V7h3v1.5zM9 9.5h1v-1H9v1zM4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm10 5.5h1v-3h-1v3z" />
              </svg>
              <span className="truncate">{t.downloadPdf}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="col-span-3 inline-flex items-center justify-center gap-1 rounded-[12px] bg-[#1E293B] hover:bg-[#0F172A] text-white px-2 py-2.5 text-[11.5px] font-bold shadow-xs"
            >
              <svg className="w-4 h-4 text-[#E6CA65] shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z" />
              </svg>
              <span className="truncate">{t.printPass}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="col-span-3 inline-flex items-center justify-center gap-1 rounded-[12px] bg-[#1E293B] hover:bg-[#0F172A] text-white px-2 py-2.5 text-[11.5px] font-bold shadow-xs"
            >
              <svg className="w-4 h-4 text-[#E6CA65] shrink-0" fill="currentColor" viewBox="0 0 24 24">
                <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z" />
              </svg>
              <span className="truncate">{t.sharePass}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
