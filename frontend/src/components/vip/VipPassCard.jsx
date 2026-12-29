import { useState } from "react";
import { resolveLocalizedValue } from "../../config/api";

const STATUS_BADGES = {
  AVAILABLE: {
    label: "AVAILABLE",
    bg: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40",
    dot: "bg-emerald-500",
  },
  EXPIRED: {
    label: "EXPIRED",
    bg: "bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-400/40",
    dot: "bg-amber-500",
  },
  CANCELLED: {
    label: "CANCELLED",
    bg: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-400/40",
    dot: "bg-red-500",
  },
  USED: {
    label: "COMPLETED",
    bg: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-400/40",
    dot: "bg-indigo-500",
  },
  PENDING: {
    label: "PENDING PAYMENT",
    bg: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-400/40",
    dot: "bg-slate-400",
  },
};

export function resolveLifecycleBadge(ticket) {
  const key = (ticket?.lifecycleStatus || "").toUpperCase();
  if (STATUS_BADGES[key]) return STATUS_BADGES[key];

  const rawStatus = (ticket?.ticketStatus || ticket?.status || "").toUpperCase();
  if (rawStatus === "EXPIRED") return STATUS_BADGES.EXPIRED;
  if (rawStatus === "CANCELLED") return STATUS_BADGES.CANCELLED;
  if (rawStatus === "USED") return STATUS_BADGES.USED;
  if (["CONFIRMED", "QUEUED", "SERVING"].includes(rawStatus)) return STATUS_BADGES.AVAILABLE;
  return STATUS_BADGES.PENDING;
}

export default function VipPassCard({ ticket, language = "English" }) {
  const [copied, setCopied] = useState(false);

  if (!ticket) return null;

  const badge = resolveLifecycleBadge(ticket);
  const reference = ticket.reference || ticket.applicationReference || ticket.ticketCode || "VIP";
  const services = Array.isArray(ticket.services) && ticket.services.length > 0
    ? ticket.services
    : ticket.service
      ? [ticket.service]
      : [];

  const handleCopyRef = async () => {
    try {
      await navigator.clipboard.writeText(reference);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="rounded-3xl border-2 border-[#CB9D2A]/70 bg-white dark:bg-[#1E293B] shadow-xl overflow-hidden text-slate-900 dark:text-white">
      {/* Pass Header */}
      <div className="bg-gradient-to-r from-[#24458F] via-[#1E3A7A] to-[#8B7355] px-5 py-4 text-white flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-[#E6CA65]">
            Hawassa MESOB • VIP Fast Track
          </p>
          <h3 className="text-lg font-extrabold tracking-tight mt-0.5">
            VIP Digital Ticket Pass
          </h3>
        </div>
        <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-black bg-white/95 dark:bg-[#0F172A] ${badge.bg}`}>
          <span className={`h-2 w-2 rounded-full ${badge.dot}`} />
          {badge.label}
        </span>
      </div>

      {/* Reference & QR Body */}
      <div className="p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-slate-50 dark:bg-[#0F172A] p-4 border border-slate-200 dark:border-slate-700">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Application Reference
            </p>
            <p className="font-mono text-xl font-black tracking-wide text-[#24458F] dark:text-[#E6CA65] break-all mt-0.5">
              {reference}
            </p>
            {(ticket.maskedCitizenName || ticket.citizenName) && (
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">
                {ticket.citizenName || ticket.maskedCitizenName}
                {(ticket.phone || ticket.maskedPhone) ? ` • ${ticket.phone || ticket.maskedPhone}` : ""}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={handleCopyRef}
            className="self-start sm:self-center inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#1E293B] px-3 py-2 text-xs font-bold hover:border-[#CB9D2A] transition-colors"
          >
            <span>{copied ? "✓ Copied" : "Copy Ref"}</span>
          </button>
        </div>

        {/* Validity & Expiration Grid */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-2xl bg-slate-50 dark:bg-[#0F172A] p-3 border border-slate-200 dark:border-slate-700">
            <p className="text-[10px] font-bold uppercase text-slate-400">Application Date</p>
            <p className="font-bold mt-0.5">{ticket.applicationDate || (ticket.createdAt ? String(ticket.createdAt).slice(0, 10) : "—")}</p>
            {ticket.applicationTime && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">{ticket.applicationTime} EAT</p>
            )}
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-[#0F172A] p-3 border border-slate-200 dark:border-slate-700">
            <p className="text-[10px] font-bold uppercase text-slate-400">VIP Fee</p>
            <p className="font-extrabold text-[#B8860B] dark:text-[#E6CA65] mt-0.5">
              {ticket.vipFee || ticket.amount || 1000} {ticket.currency || "ETB"}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {ticket.queue?.queueDisplay || `Status: ${ticket.ticketStatus || ticket.status || badge.label}`}
            </p>
          </div>

          <div className="rounded-2xl bg-slate-50 dark:bg-[#0F172A] p-3 border border-slate-200 dark:border-slate-700">
            <p className="text-[10px] font-bold uppercase text-slate-400">Validity Starts</p>
            <p className="font-bold mt-0.5">{ticket.validityStartDate || "—"}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {ticket.validityStartTime ? `${ticket.validityStartEthiopianTime || ""} LT (${ticket.validityStartTime} EAT)` : "Same working day"}
            </p>
          </div>

          <div className={`rounded-2xl p-3 border ${
            badge.label === "EXPIRED"
              ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700"
              : "bg-slate-50 dark:bg-[#0F172A] border-slate-200 dark:border-slate-700"
          }`}>
            <p className="text-[10px] font-bold uppercase text-slate-400">Expires On</p>
            <p className="font-bold mt-0.5">{ticket.expirationDate || "—"}</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {ticket.expirationTime ? `${ticket.expirationEthiopianTime || "11:00"} LT (${ticket.expirationTime} EAT)` : "11:00 LT (17:00 EAT)"}
            </p>
          </div>
        </div>

        {/* Selected Services */}
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Selected Services ({services.length})
          </p>
          <div className="space-y-1.5">
            {services.length > 0 ? (
              services.map((s, idx) => {
                const title =
                  resolveLocalizedValue(s.title, language) ||
                  resolveLocalizedValue(s.name, language) ||
                  "VIP Service";
                const instName = s.provider?.name
                  ? resolveLocalizedValue(s.provider.name, language)
                  : resolveLocalizedValue(s.institutionName, language);
                return (
                  <div
                    key={s.id || idx}
                    className="flex items-start gap-2.5 rounded-xl bg-[#FFFBEB] dark:bg-[#CB9D2A]/10 border border-[#FDE68A] dark:border-[#CB9D2A]/30 px-3 py-2"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#CB9D2A] text-[11px] font-black text-slate-900">
                      ✓
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {title}
                      </p>
                      {instName && (
                        <p className="text-[11px] text-amber-800 dark:text-[#E6CA65] font-medium">
                          {instName}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {ticket.purpose || "Priority VIP Queue Service"}
              </p>
            )}
          </div>
        </div>

        {/* QR Pass Verification Block */}
        {ticket.qrCodeUrl && badge.label !== "EXPIRED" && badge.label !== "CANCELLED" && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CB9D2A]/60 bg-slate-50 dark:bg-[#0F172A] p-4 text-center">
            <img
              src={ticket.qrCodeUrl}
              alt={`QR code for ${reference}`}
              className="h-40 w-40 rounded-xl bg-white p-2 shadow-sm border border-slate-200"
            />
            <p className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-200">
              Present this QR pass at Hawassa MESOB VIP Reception
            </p>
          </div>
        )}

        {(badge.label === "EXPIRED" || badge.label === "CANCELLED") && (
          <div className="rounded-2xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 font-semibold">
            {badge.label === "EXPIRED"
              ? "This VIP ticket validity period has ended. Historical details remain saved for your records."
              : "This VIP ticket was cancelled and is no longer active in the queue."}
          </div>
        )}
      </div>
    </div>
  );
}
