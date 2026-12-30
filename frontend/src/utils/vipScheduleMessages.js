/**
 * Localized VIP operating schedule & short-lived session storage helpers.
 */

const SESSION_SELECTED_KEY = "vip_flow_selected_payload_v2";
const CHECKOUT_BACKUP_KEY = "vip_checkout_selected_backup_v2";
const LEGACY_KEYS_TO_CLEAR = [
  "vip_selected_services",
  "vip_flow_selected_services",
  "vip_flow_form_data",
  "vip_citizen_purpose",
];
const SELECTION_TTL_MS = 20 * 60 * 1000; // 20 minutes max during checkout redirect

export function getTodayEatDateString(serverTimeUtc = null) {
  try {
    const base = serverTimeUtc ? new Date(serverTimeUtc) : new Date();
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Africa/Addis_Ababa",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(base);
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function loadActiveVipSelection(isPaymentCallback = false) {
  // Always wipe legacy eternal localStorage keys from previous versions
  try {
    localStorage.removeItem("vip_selected_services");
  } catch {}

  try {
    // 1. In active tab session (valid only today and within TTL)
    const rawSession = sessionStorage.getItem(SESSION_SELECTED_KEY);
    if (rawSession) {
      const parsed = JSON.parse(rawSession);
      const today = getTodayEatDateString();
      if (
        Array.isArray(parsed?.items) &&
        parsed.items.length > 0 &&
        parsed.eatDate === today &&
        Date.now() - Number(parsed.savedAt || 0) < SELECTION_TTL_MS
      ) {
        return parsed.items;
      }
      sessionStorage.removeItem(SESSION_SELECTED_KEY);
    }

    // 2. Short-lived Chapa redirect recovery ONLY when returning from payment callback
    if (isPaymentCallback) {
      const rawBackup = localStorage.getItem(CHECKOUT_BACKUP_KEY);
      if (rawBackup) {
        const parsed = JSON.parse(rawBackup);
        const today = getTodayEatDateString();
        if (
          Array.isArray(parsed?.items) &&
          parsed.items.length > 0 &&
          parsed.eatDate === today &&
          Date.now() - Number(parsed.savedAt || 0) < SELECTION_TTL_MS
        ) {
          return parsed.items;
        }
      }
    } else {
      localStorage.removeItem(CHECKOUT_BACKUP_KEY);
    }
  } catch {}

  return [];
}

export function saveActiveVipSelection(items) {
  try {
    if (!Array.isArray(items) || items.length === 0) {
      sessionStorage.removeItem(SESSION_SELECTED_KEY);
      return;
    }
    sessionStorage.setItem(
      SESSION_SELECTED_KEY,
      JSON.stringify({
        items,
        savedAt: Date.now(),
        eatDate: getTodayEatDateString(),
      })
    );
  } catch {}
}

export function persistSelectionForCheckout(items) {
  try {
    if (!Array.isArray(items) || items.length === 0) return;
    localStorage.setItem(
      CHECKOUT_BACKUP_KEY,
      JSON.stringify({
        items,
        savedAt: Date.now(),
        eatDate: getTodayEatDateString(),
      })
    );
  } catch {}
}

export function clearAllVipSelectionState() {
  try {
    sessionStorage.removeItem(SESSION_SELECTED_KEY);
    sessionStorage.removeItem("vip_flow_step");
    sessionStorage.removeItem("vip_flow_services_minimized");
    sessionStorage.removeItem("vip_flow_is_open");
    localStorage.removeItem(CHECKOUT_BACKUP_KEY);
    for (const k of LEGACY_KEYS_TO_CLEAR) {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    }
  } catch {}
}

/**
 * Produces localized unavailable reason & popup details in English, Amharic, or Sidama
 * using authoritative backend schedule metadata.
 */
export function getLocalizedUnavailableInfo(availability, language = "English") {
  if (!availability || availability.acceptingCustomers) {
    return null;
  }

  const hours = availability.operatingHours || {};
  const workingDay = availability.workingDay || {};
  const ethOpen = hours.ethiopianOpenTime || "2:00";
  const ethClose = hours.ethiopianCloseTime || "11:00";
  const eatOpen = hours.openTime || "08:00";
  const eatClose = hours.closeTime || "17:00";
  const ethNow = hours.ethiopianCurrentTime || "";
  const eatNow = hours.currentTime || "";
  const quotaCap = availability.dailyCapacity ?? 30;
  const isPaused = availability.isOrderingEnabled === false;
  const notWorkingDay = availability.isWorkingDay === false || workingDay.isWorkingDay === false;
  const outsideHours = availability.isWithinOperatingHours === false || hours.isOpen === false;
  const quotaFull = (availability.placesRemaining ?? 1) <= 0;

  if (language === "Amharic") {
    if (isPaused) {
      return {
        title: "የቪአይፒ ቲኬት አገልግሎት ለጊዜው ቆሟል",
        message: availability.disabledReason
          ? `የቪአይፒ ቲኬት ማዘዣ በአስተዳደሩ ለጊዜው ቆሟል፦ ${availability.disabledReason}`
          : "የቪአይፒ ቲኬት ማዘዣ በማዕከሉ አስተዳደር ለጊዜው ቆሟል። እባክዎ ቆይተው እንደገና ይሞክሩ።",
        hoursLine: `መደበኛ ሰዓት፦ ሰኞ–ዓርብ ከ${ethOpen} እስከ ${ethClose} (EAT ${eatOpen}–${eatClose})`,
        ctaLabel: "ገባኝ",
      };
    }
    if (notWorkingDay) {
      return {
        title: "ዛሬ የቪአይፒ ቲኬት አይሰጥም",
        message: `የቪአይፒ ቲኬት የሚሰጠው ከሰኞ እስከ ዓርብ ብቻ ነው። ቅዳሜና እሁድ ወይም በበዓላት ዝግ ነው።`,
        hoursLine: `የስራ ቀናትና ሰዓት፦ ሰኞ–ዓርብ ከ${ethOpen} እስከ ${ethClose} (EAT ${eatOpen}–${eatClose})`,
        ctaLabel: "ገባኝ",
      };
    }
    if (outsideHours) {
      return {
        title: "ከስራ ሰዓት ውጪ ነዎት",
        message: `የቪአይፒ ቲኬት ማዘዣ የሚከፈተው ከ${ethOpen} እስከ ${ethClose} (EAT ${eatOpen}–${eatClose}) ብቻ ነው።${ethNow ? ` የአሁን ሰዓት፦ ${ethNow} (${eatNow} EAT)።` : ""}`,
        hoursLine: `እባክዎ ከሰኞ እስከ ዓርብ በ${ethOpen}–${ethClose} መካከል ይመለሱ።`,
        ctaLabel: "ገባኝ",
      };
    }
    if (quotaFull) {
      return {
        title: "የዛሬው የቪአይፒ ኮታ ሞልቷል",
        message: `ለዛሬ የተፈቀደው ${quotaCap} የቪአይፒ ቲኬቶች ሙሉ በሙሉ ተይዘዋል። እባክዎ በሚቀጥለው የስራ ቀን ይሞክሩ።`,
        hoursLine: `የስራ ቀናት፦ ሰኞ–ዓርብ ከ${ethOpen} እስከ ${ethClose}`,
        ctaLabel: "ገባኝ",
      };
    }
  }

  if (language === "Sidama") {
    if (isPaused) {
      return {
        title: "VIP Tiketi Agurro Yannaawa Uurrino",
        message: availability.disabledReason
          ? `VIP tiketi borreessa uurrisinoonni: ${availability.disabledReason}`
          : "VIP tiketi borreessa yannaawa seenteru gashshootinni uurrino. Egaanni wirro wo'naale.",
        hoursLine: `Loosu sa'ate: Saniyo–Arba'a ${ethOpen}–${ethClose} LT (${eatOpen}–${eatClose} EAT)`,
        ctaLabel: "Huummoommo",
      };
    }
    if (notWorkingDay) {
      return {
        title: "Techcho VIP Tiketi Cufamiho",
        message: "VIP tiketi borreesamannohu Saniyo'nni Arba'a geeshsha callaati. Qidaamenna Sanbata cufamiho.",
        hoursLine: `Loosu yanna: Saniyo–Arba'a ${ethOpen}–${ethClose} LT (${eatOpen}–${eatClose} EAT)`,
        ctaLabel: "Huummoommo",
      };
    }
    if (outsideHours) {
      return {
        title: "Loosu Sa'ate Gobbanni Heedhooni",
        message: `VIP tiketi fa'nannohu ${ethOpen}–${ethClose} LT (${eatOpen}–${eatClose} EAT) mereerooti.${ethNow ? ` Xaa sa'ate: ${ethNow} LT (${eatNow} EAT).` : ""}`,
        hoursLine: `Saniyo–Arba'a ${ethOpen}–${ethClose} LT giddo higgine borreessidhe.`,
        ctaLabel: "Huummoommo",
      };
    }
    if (quotaFull) {
      return {
        title: "Techcho VIP Kiiro Wo'mitino",
        message: `Techcho fajjinoonni ${quotaCap} VIP tikeette wo'mitino. Wole loosu barra wirro wo'naale.`,
        hoursLine: `Loosu yanna: Saniyo–Arba'a ${ethOpen}–${ethClose} LT`,
        ctaLabel: "Huummoommo",
      };
    }
  }

  // English default
  if (isPaused) {
    return {
      title: "VIP Ordering Temporarily Paused",
      message: availability.disabledReason
        ? `VIP ticket ordering is currently paused by management: ${availability.disabledReason}`
        : "VIP ticket ordering is temporarily paused by Hawassa MESOB Center management. Please check back later.",
      hoursLine: `Standard Schedule: Mon–Fri, ${ethOpen} – ${ethClose} LT (${eatOpen} – ${eatClose} EAT)`,
      ctaLabel: "Understood",
    };
  }
  if (notWorkingDay) {
    return {
      title: "Closed Today (Non-Working Day)",
      message: "VIP tickets can only be ordered Monday through Friday. Hawassa MESOB VIP service is closed on weekends and public holidays.",
      hoursLine: `Operating Hours: Mon–Fri, ${ethOpen} – ${ethClose} LT (${eatOpen} – ${eatClose} EAT)`,
      ctaLabel: "Understood",
    };
  }
  if (outsideHours) {
    return {
      title: "Outside VIP Operating Hours",
      message: `VIP ticket ordering is only open from ${ethOpen} to ${ethClose} Ethiopian time (${eatOpen}–${eatClose} EAT).${ethNow ? ` Current center time: ${ethNow} LT (${eatNow} EAT).` : ""}`,
      hoursLine: "Please return during working hours (Mon–Fri).",
      ctaLabel: "Understood",
    };
  }
  if (quotaFull) {
    return {
      title: "Daily VIP Quota Full",
      message: `Today's maximum daily quota (${quotaCap} VIP tickets) has been reached. Please return on the next working day.`,
      hoursLine: `Operating Hours: Mon–Fri, ${ethOpen} – ${ethClose} LT (${eatOpen} – ${eatClose} EAT)`,
      ctaLabel: "Understood",
    };
  }

  return {
    title: "VIP Service Unavailable",
    message: availability.reason || "VIP ticket booking is currently unavailable.",
    hoursLine: `Operating Hours: Mon–Fri, ${ethOpen} – ${ethClose} LT (${eatOpen} – ${eatClose} EAT)`,
    ctaLabel: "Understood",
  };
}
