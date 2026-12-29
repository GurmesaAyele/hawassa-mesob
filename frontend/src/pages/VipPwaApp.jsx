import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_CONFIG, getLocaleCode, resolveLocalizedValue } from "../config/api";
import { usePwaInstallPrompt, useScopedPwa } from "../utils/pwa";
import InstallAppButton from "../components/pwa/InstallAppButton";
import VipPassCard, { resolveLifecycleBadge } from "../components/vip/VipPassCard";

const LIGHT_CARD_COLORS = [
  "#DDFBE8", "#FFF0DC", "#F4E8FF", "#FCE3E4", "#FFF8C7", "#FFF8C7", "#CFF8F1",
  "#DCEBFC", "#DDFBE8", "#DCEBFC", "#E2E8FF", "#FFF0DC", "#F4E8FF", "#FCE3E4",
];

const DARK_CARD_COLORS = [
  "#12382B", "#49251D", "#351954", "#501D25", "#452D1B", "#12383A", "#1B3066",
  "#12382B", "#203D70", "#452D1B", "#12383A", "#1B3066", "#12382B", "#49251D",
];

const STRINGS = {
  English: {
    centerName: "Hawassa MESOB Center",
    vipFastTrack: "VIP FAST TRACK",
    tabBook: "Book VIP",
    tabPasses: "My Passes",
    tabQueue: "Live Queue",
    installTitle: "Install VIP Ticket App",
    installDesc: "Launch directly from your home screen with live queue alerts.",
    scheduleMonFri: "Mon–Fri",
    openNow: "ACCEPTING VIP ORDERS",
    closedNow: "CURRENTLY UNAVAILABLE",
    placesRemaining: "Remaining Today",
    orderedToday: "Ordered Today",
    waitingNow: "Waiting",
    servingNow: "Serving",
    completedToday: "Completed",
    searchServices: "Search institutions or services...",
    selectInstitutions: "Select Institution & Services",
    proceedApplication: "Proceed to Application",
    servicesSelected: "service(s) selected",
    backToServices: "Add More Services",
    fullName: "Full Name",
    phoneLabel: "Phone Number (Ethiopian)",
    emailLabel: "Email Address",
    purposeLabel: "Purpose (Optional)",
    submitPay: "Proceed to Payment (1,000 ETB)",
    backToHome: "Back to Home",
    phoneTrackTitle: "Track All Tickets by Phone Number",
    phoneTrackDesc: "Verify via OTP code (or an existing ticket reference) to view all tickets linked to your Ethiopian phone number.",
    sendOtp: "Send Verification Code",
    verifyOtp: "Verify & View Tickets",
    quickRefTitle: "Quick Lookup by Reference",
    quickRefDesc: "Supports VIP-250880-1FA9, vip2508801fa9, 2508801FA9, or partial prefix.",
    trackBtn: "Find Ticket",
    liveQueueTitle: "VIP Priority Queue Monitor",
  },
  Amharic: {
    centerName: "የሀዋሳ መሶብ ማዕከል",
    vipFastTrack: "ቪአይፒ ፈጣን አገልግሎት",
    tabBook: "ቪአይፒ ይዘዙ",
    tabPasses: "ቲኬቶቼ",
    tabQueue: "ቀጥታ ወረፋ",
    installTitle: "የቪአይፒ ቲኬት መተግበሪያን ይጫኑ",
    installDesc: "ከስልክዎ መነሻ ገጽ በቀጥታ ይክፈቱ።",
    scheduleMonFri: "ሰኞ–ዓርብ",
    openNow: "ክፍት ነው",
    closedNow: "አሁን ዝግ ነው",
    placesRemaining: "ቀሪ ቦታ",
    orderedToday: "የዛሬ ትዕዛዞች",
    waitingNow: "በመጠባበቅ ላይ",
    servingNow: "በአገልግሎት ላይ",
    completedToday: "የተጠናቀቁ",
    searchServices: "ተቋማትን ወይም አገልግሎቶችን ይፈልጉ...",
    selectInstitutions: "ተቋም እና አገልግሎቶችን ይምረጡ",
    proceedApplication: "ወደ ማመልከቻ ይቀጥሉ",
    servicesSelected: "አገልግሎት(ቶች) ተመርጠዋል",
    backToServices: "ተጨማሪ አገልግሎት ጨምር",
    fullName: "ሙሉ ስም",
    phoneLabel: "ስልክ ቁጥር",
    emailLabel: "ኢሜይል",
    purposeLabel: "ዓላማ (አማራጭ)",
    submitPay: "ወደ ክፍያ ይቀጥሉ (1,000 ብር)",
    backToHome: "ወደ መነሻ ተመለስ",
    phoneTrackTitle: "በስልክ ቁጥር ቲኬቶችን ይከታተሉ",
    phoneTrackDesc: "በተመዘገበው ስልክዎ OTP ወይም የማመልከቻ ቁጥር በማስገባት ሁሉንም ቲኬቶችዎን ይመልከቱ።",
    sendOtp: "የማረጋገጫ ኮድ ላክ",
    verifyOtp: "አረጋግጥና ቲኬቶችን አሳይ",
    quickRefTitle: "በቲኬት መለያ ቁጥር ይፈልጉ",
    quickRefDesc: "VIP-250880-1FA9፣ vip2508801fa9፣ 2508801FA9 ይቀበላል።",
    trackBtn: "ቲኬት ፈልግ",
    liveQueueTitle: "የቪአይፒ ቀጥታ ወረፋ መከታተያ",
  },
  Sidama: {
    centerName: "Hawaasa MESOOBE Bayicho",
    vipFastTrack: "VIP RAHU AGURRO",
    tabBook: "VIP Borreessi",
    tabPasses: "Tikeette'ya",
    tabQueue: "Xaa Hocco",
    installTitle: "VIP Tikeete Appilikeeshine Xooni",
    installDesc: "Umi'ne silke aaninni rahotenni fanne.",
    scheduleMonFri: "Saniyo–Arba'a",
    openNow: "FA'NINOHO",
    closedNow: "CUFAMIHO",
    placesRemaining: "Gatino Bayicho",
    orderedToday: "Techcho Borreesamino",
    waitingNow: "Agadhanni No",
    servingNow: "Aguranni No",
    completedToday: "Goofinori",
    searchServices: "Biiro woy agurro hasi...",
    selectInstitutions: "Biiro nna Agurro Doori",
    proceedApplication: "Borreessote Ha'ri",
    servicesSelected: "agurro doorantino",
    backToServices: "Wole Agurro Ledi",
    fullName: "Wo'ma Su'ma",
    phoneLabel: "Bilbilu Kiiro",
    emailLabel: "Iimeele",
    purposeLabel: "Hasiisso (Doora)",
    submitPay: "Baatote Ha'ri (1,000 ETB)",
    backToHome: "Umi Bayichora Higi",
    phoneTrackTitle: "Bilbilu Kiirotinni Tikeette La'i",
    phoneTrackDesc: "OTP koode woy tikeete kiirotinni baalanka tikeette'ne la'e.",
    sendOtp: "OTP Koode Soyi",
    verifyOtp: "Buuxi & La'i",
    quickRefTitle: "Tikeete Kiirotinni Hasi",
    quickRefDesc: "VIP-250880-1FA9, vip2508801fa9, 2508801FA9 adhitanno.",
    trackBtn: "Tikeete Hasi",
    liveQueueTitle: "VIP Xaa Hocco La'anno Bayicho",
  },
};

function readStoredJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export default function VipPwaApp() {
  // Activate isolated Customer VIP PWA manifest & Service Worker (/vip)
  useScopedPwa("vip");

  const [searchParams, setSearchParams] = useSearchParams();
  const [language, setLanguage] = useState(() => localStorage.getItem("vip_mobile_language") || localStorage.getItem("language") || "English");
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem("vip_mobile_dark_mode");
    return saved === null ? true : saved === "true";
  });
  const [activeTab, setActiveTab] = useState(0); // 0: Book VIP, 1: My Passes, 2: Live Queue
  const [step, setStep] = useState(1); // 1: Services, 2: Form, 3: Payment Wait, 4: Issued Pass
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  // Live Schedule & Availability synchronized with server time (anti device-clock bypass)
  const [availability, setAvailability] = useState(null);
  const [dashboardData, setDashboardData] = useState(null);
  const [sseConnected, setSseConnected] = useState(false);
  const serverClockOffsetRef = useRef(0);
  const [serverDisplayClock, setServerDisplayClock] = useState("—");

  const updateSyncedClockLabel = useCallback((offsetMs = serverClockOffsetRef.current) => {
    try {
      const correctedNow = new Date(Date.now() + offsetMs);
      const eatStr = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Addis_Ababa",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(correctedNow);
      const [h, m] = eatStr.split(":").map(Number);
      const ethH = ((h - 6 + 24) % 12) || 12;
      setServerDisplayClock(`${ethH}:${String(m).padStart(2, "0")} LT (${eatStr} EAT)`);
    } catch {
      // keep existing clock display
    }
  }, []);

  // Institutions & Booking
  const [institutions, setInstitutions] = useState([]);
  const [instLoading, setInstLoading] = useState(true);
  const [instError, setInstError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeInstitution, setActiveInstitution] = useState(null);
  const [selectedServices, setSelectedServices] = useState(() => readStoredJson("vip_selected_services", []));

  // Form
  const [citizenName, setCitizenName] = useState(() => localStorage.getItem("vip_citizen_name") || "");
  const [citizenPhone, setCitizenPhone] = useState(() => localStorage.getItem("vip_citizen_phone") || "");
  const [citizenEmail, setCitizenEmail] = useState(() => localStorage.getItem("vip_citizen_email") || "");
  const [purpose, setPurpose] = useState(() => localStorage.getItem("vip_citizen_purpose") || "");
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Payment & Issued Pass
  const [activePass, setActivePass] = useState(null);
  const [paymentChecking, setPaymentChecking] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [savedPasses, setSavedPasses] = useState(() => readStoredJson("vip_saved_passes", []));
  const [modalTicket, setModalTicket] = useState(null);

  // My Passes: Phone OTP Tracking
  const [trackPhone, setTrackPhone] = useState(() => localStorage.getItem("vip_citizen_phone") || "");
  const [otpRequested, setOtpRequested] = useState(false);
  const [otpInput, setOtpInput] = useState("");
  const [otpRefFallback, setOtpRefFallback] = useState("");
  const [devOtpHint, setDevOtpHint] = useState("");
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpError, setOtpError] = useState("");
  const [trackingToken, setTrackingToken] = useState(() => sessionStorage.getItem("vip_phone_track_token") || "");
  const [verifiedPhoneTickets, setVerifiedPhoneTickets] = useState([]);
  const [verifiedFilter, setVerifiedFilter] = useState("");

  // Quick Ref Track
  const [quickRef, setQuickRef] = useState("");
  const [quickPhone, setQuickPhone] = useState(() => localStorage.getItem("vip_citizen_phone") || "");
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState("");
  const [quickMatches, setQuickMatches] = useState([]);

  const t = STRINGS[language] || STRINGS.English;

  useEffect(() => {
    localStorage.setItem("vip_mobile_language", language);
    localStorage.setItem("language", language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem("vip_mobile_dark_mode", String(isDark));
  }, [isDark]);

  useEffect(() => {
    try {
      localStorage.setItem("vip_selected_services", JSON.stringify(selectedServices));
    } catch {
      // ignore storage errors
    }
  }, [selectedServices]);

  const upsertSavedPass = useCallback((pass) => {
    if (!pass?.reference && !pass?.applicationReference && !pass?.ticketCode) return;
    const ref = pass.reference || pass.applicationReference || pass.ticketCode;
    const normalized = { ...pass, reference: ref, applicationReference: ref };
    setSavedPasses((prev) => {
      const next = [normalized, ...prev.filter((p) => (p.reference || p.applicationReference) !== ref)].slice(0, 20);
      try {
        localStorage.setItem("vip_saved_passes", JSON.stringify(next));
      } catch {}
      return next;
    });
  }, []);

  // Live availability & dashboard loader
  const fetchLiveState = useCallback(async () => {
    const locale = getLocaleCode(language);
    try {
      const [availRes, dashRes] = await Promise.all([
        fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/queue/availability`, { cache: "no-store" }),
        fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_DASHBOARD}?locale=${locale}`, { cache: "no-store" }),
      ]);
      if (availRes.ok) {
        const availJson = await availRes.json();
        setAvailability(availJson);
        if (availJson.serverTimeUtc) {
          const offset = new Date(availJson.serverTimeUtc).getTime() - Date.now();
          serverClockOffsetRef.current = offset;
          updateSyncedClockLabel(offset);
        }
      }
      if (dashRes.ok) {
        const dashJson = await dashRes.json();
        setDashboardData(dashJson?.data || null);
      }
    } catch {
      // keep existing live data on transient network blip
    }
  }, [language, updateSyncedClockLabel]);

  const fetchInstitutions = useCallback(async () => {
    setInstLoading(true);
    setInstError("");
    try {
      const locale = getLocaleCode(language);
      const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.INSTITUTIONS}?locale=${locale}&includeServices=true`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const list = Array.isArray(json) ? json : (json.data || json.institutions || []);
      // Load full services per institution if not embedded
      const hydrated = await Promise.all(
        list.map(async (inst) => {
          if (Array.isArray(inst.services) && inst.services.length > 0) return inst;
          try {
            const detailRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.INSTITUTIONS}/${inst.id}?locale=${locale}`);
            if (detailRes.ok) {
              const detailJson = await detailRes.json();
              return { ...inst, services: detailJson.services || [] };
            }
          } catch {}
          return { ...inst, services: inst.services || [] };
        })
      );
      setInstitutions(hydrated.filter((i) => i.isActive !== false));
    } catch (err) {
      setInstError(err.message || "Failed to load services.");
    } finally {
      setInstLoading(false);
    }
  }, [language]);

  useEffect(() => {
    fetchInstitutions();
  }, [fetchInstitutions]);

  // Real-time SSE listener + clock ticker
  useEffect(() => {
    fetchLiveState();
    let es = null;
    try {
      es = new EventSource(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_DASHBOARD}/stream`);
      es.onopen = () => setSseConnected(true);
      es.addEventListener("queue_update", () => {
        fetchLiveState();
      });
      es.onerror = () => setSseConnected(false);
    } catch {
      setSseConnected(false);
    }

    const syncInterval = setInterval(fetchLiveState, 15000);
    const clockInterval = setInterval(() => updateSyncedClockLabel(), 15000);
    const onVisible = () => {
      if (!document.hidden) fetchLiveState();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      if (es) es.close();
      clearInterval(syncInterval);
      clearInterval(clockInterval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchLiveState, updateSyncedClockLabel]);

  // Refresh OTP verified phone tickets if session token exists
  const refreshVerifiedTickets = useCallback(async (queryFilter = verifiedFilter) => {
    if (!trackingToken) return;
    try {
      const qs = queryFilter ? `?q=${encodeURIComponent(queryFilter)}` : "";
      const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/phone-tracking/tickets${qs}`, {
        headers: { "x-vip-tracking-token": trackingToken },
        cache: "no-store",
      });
      if (res.status === 401) {
        sessionStorage.removeItem("vip_phone_track_token");
        setTrackingToken("");
        setVerifiedPhoneTickets([]);
        return;
      }
      if (res.ok) {
        const json = await res.json();
        setVerifiedPhoneTickets(json.tickets || []);
      }
    } catch {
      // ignore transient error
    }
  }, [trackingToken, verifiedFilter]);

  useEffect(() => {
    if (trackingToken && activeTab === 1) {
      refreshVerifiedTickets(verifiedFilter);
    }
  }, [trackingToken, activeTab, verifiedFilter, refreshVerifiedTickets]);

  // Handle return from Chapa directly into /vip standalone PWA
  useEffect(() => {
    const isCallback = searchParams.get("payment_callback") === "1";
    const refParam =
      searchParams.get("reference") ||
      searchParams.get("trx_ref") ||
      searchParams.get("tx_ref") ||
      (isCallback ? localStorage.getItem("vip_application_reference") : null);

    if (!isCallback || !refParam) return;

    setActiveTab(0);
    setStep(3);
    setPaymentChecking(true);
    setPaymentError("");

    let cancelled = false;
    let attempts = 0;
    const poll = async () => {
      attempts++;
      try {
        const res = await fetch(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_PAYMENTS}/status/${encodeURIComponent(refParam)}`,
          { cache: "no-store" }
        );
        const json = await res.json();
        const data = json?.data;
        if (cancelled) return;

        if (data?.isConfirmed || ["CONFIRMED", "QUEUED", "SERVING", "USED"].includes(data?.ticketStatus)) {
          setActivePass(data);
          upsertSavedPass(data);
          setStep(4);
          setPaymentChecking(false);
          setSelectedServices([]);
          localStorage.removeItem("vip_selected_services");
          setSearchParams({}, { replace: true });
          fetchLiveState();
          return;
        }

        if (attempts >= 15) {
          setPaymentChecking(false);
          setPaymentError("Verification is taking longer than expected. Check 'My Passes' shortly.");
          return;
        }
        setTimeout(poll, 3000);
      } catch (err) {
        if (!cancelled) {
          if (attempts >= 5) {
            setPaymentChecking(false);
            setPaymentError(err.message || "Unable to confirm payment right now.");
          } else {
            setTimeout(poll, 3000);
          }
        }
      }
    };
    poll();
    return () => {
      cancelled = true;
    };
  }, [searchParams, setSearchParams, upsertSavedPass, fetchLiveState]);

  const isServiceOpen = availability?.acceptingCustomers ?? false;
  const quotaTotal = availability?.dailyCapacity ?? 30;
  const quotaOrdered = availability?.orderedToday ?? availability?.queue?.totalCapacityConsumed ?? 0;
  const quotaRemaining = availability?.placesRemaining ?? Math.max(0, quotaTotal - quotaOrdered);
  const quotaPercent = quotaTotal > 0 ? Math.min(100, Math.round((quotaOrdered / quotaTotal) * 100)) : 0;

  // Filtered institutions & services
  const trimmedSearch = searchQuery.trim().toLowerCase();
  const filteredInstitutions = useMemo(() => {
    if (!trimmedSearch) return institutions;
    return institutions.filter((inst) => {
      const n = (resolveLocalizedValue(inst.name, language) || "").toLowerCase();
      const c = (inst.code || "").toLowerCase();
      const hasMatchingService = (inst.services || []).some((s) =>
        (resolveLocalizedValue(s.title, language) || "").toLowerCase().includes(trimmedSearch)
      );
      return n.includes(trimmedSearch) || c.includes(trimmedSearch) || hasMatchingService;
    });
  }, [institutions, trimmedSearch, language]);

  const toggleService = (service, inst) => {
    setSelectedServices((prev) => {
      const exists = prev.some((s) => s.id === service.id);
      if (exists) return prev.filter((s) => s.id !== service.id);
      return [
        ...prev,
        {
          ...service,
          institutionName: inst.name,
          institutionId: inst.id,
        },
      ];
    });
  };

  const handleSubmitAndPay = async (e) => {
    e.preventDefault();
    setSubmitError("");
    if (!isServiceOpen) {
      setSubmitError(availability?.reason || "VIP service is currently unavailable.");
      return;
    }
    if (selectedServices.length === 0) {
      setSubmitError("Select at least one service first.");
      return;
    }

    setSubmitBusy(true);
    try {
      localStorage.setItem("vip_citizen_name", citizenName.trim());
      localStorage.setItem("vip_citizen_phone", citizenPhone.trim());
      localStorage.setItem("vip_citizen_email", citizenEmail.trim());
      localStorage.setItem("vip_citizen_purpose", purpose.trim());
      localStorage.setItem("vip_pwa_origin", "1");

      // 1. Submit application (enforces schedule + transaction-safe quota)
      const createRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizenName: citizenName.trim(),
          citizenPhone: citizenPhone.trim(),
          email: citizenEmail.trim(),
          purpose: (purpose.trim() || "VIP Fast Track Priority Service"),
          serviceIds: selectedServices.map((s) => s.id),
        }),
      });
      const createJson = await createRes.json();
      if (!createRes.ok) {
        throw new Error(createJson?.error || "Failed to create VIP application.");
      }

      const appRef = createJson?.data?.reference || createJson?.data?.ticketCode;
      localStorage.setItem("vip_application_reference", appRef);
      upsertSavedPass(createJson.data);

      // 2. Reserve capacity atomically
      const resvRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/reserve-capacity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: appRef, phone: citizenPhone.trim() }),
      });
      const resvJson = await resvRes.json();
      if (!resvRes.ok && !resvJson.alreadyConfirmed && !resvJson.alreadyReserved) {
        throw new Error(resvJson?.error || "Unable to reserve VIP daily quota.");
      }

      // 3. Initialize Chapa checkout with /vip PWA callback URL
      const returnUrl = `${window.location.origin}/vip?payment_callback=1&reference=${encodeURIComponent(appRef)}`;
      const payRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_PAYMENTS}/initialize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: appRef,
          email: citizenEmail.trim(),
          returnUrl,
        }),
      });
      const payJson = await payRes.json();
      if (!payRes.ok || !payJson?.data?.checkoutUrl) {
        throw new Error(payJson?.error || "Unable to start Chapa checkout.");
      }

      const parsedCheckout = new URL(payJson.data.checkoutUrl);
      if (parsedCheckout.protocol !== "https:") {
        throw new Error("Unsafe payment checkout URL rejected.");
      }

      fetchLiveState();
      window.location.href = parsedCheckout.toString();
    } catch (err) {
      setSubmitError(err.message || "Application failed. Please check details and try again.");
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleBackToHome = () => {
    setSelectedServices([]);
    setPurpose("");
    setActivePass(null);
    setPaymentError("");
    setSubmitError("");
    localStorage.removeItem("vip_selected_services");
    localStorage.removeItem("vip_citizen_purpose");
    setStep(1);
    setActiveTab(0);
    fetchLiveState();
  };

  // Phone OTP handlers
  const handleRequestOtp = async (e) => {
    e.preventDefault();
    setOtpError("");
    setDevOtpHint("");
    setOtpBusy(true);
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/phone-tracking/request-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: trackPhone.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Failed to send verification code.");
      setOtpRequested(true);
      if (json.devOtp) setDevOtpHint(json.devOtp);
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setOtpError("");
    setOtpBusy(true);
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/phone-tracking/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: trackPhone.trim(),
          otp: otpInput.trim() || undefined,
          reference: otpRefFallback.trim() || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "Verification failed.");
      sessionStorage.setItem("vip_phone_track_token", json.trackingToken);
      setTrackingToken(json.trackingToken);
      setVerifiedPhoneTickets(json.tickets || []);
      (json.tickets || []).forEach(upsertSavedPass);
      setOtpInput("");
      setOtpRefFallback("");
      setOtpRequested(false);
    } catch (err) {
      setOtpError(err.message);
    } finally {
      setOtpBusy(false);
    }
  };

  // Normalized Quick Reference Lookup
  const handleQuickRefTrack = async (e) => {
    e.preventDefault();
    setQuickError("");
    setQuickMatches([]);
    setQuickBusy(true);
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference: quickRef.trim(),
          phone: quickPhone.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json?.error || "No matching ticket found.");
      const matches = Array.isArray(json.matches) && json.matches.length > 0 ? json.matches : [json.data];
      matches.forEach(upsertSavedPass);
      setQuickMatches(matches);
      if (matches.length === 1) {
        setModalTicket(matches[0]);
      }
    } catch (err) {
      setQuickError(err.message);
    } finally {
      setQuickBusy(false);
    }
  };

  return (
    <div className={isDark ? "dark" : ""}>
      <div className="min-h-screen bg-[#F9FAFB] dark:bg-[#0F1419] text-[#172033] dark:text-white flex flex-col overflow-x-hidden">
        {/* ─── Flutter-Aligned MesobHeader ─── */}
        <header
          className="sticky top-0 z-40 shadow-lg text-white"
          style={{
            background: "linear-gradient(90deg, #24458F 0%, #1E3A7A 45%, #8B7355 72%, #D9A520 100%)",
          }}
        >
          <div className="mx-auto max-w-3xl px-3.5 py-2.5 flex items-center gap-2.5">
            <div className="h-11 w-11 shrink-0 rounded-full border border-white/45 shadow-md overflow-hidden bg-white/10 animate-[spin_18s_linear_infinite]">
              <img src="/favicon.png" alt="Hawassa MESOB Logo" className="h-full w-full object-cover" />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                {t.centerName}
              </h1>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className="inline-block rounded-full bg-[#CB9D2A] text-[#0F172A] px-2 py-0.5 text-[9.5px] font-black tracking-wider">
                  {t.vipFastTrack}
                </span>
                <span
                  className="inline-flex items-center gap-1 text-[10px] text-white/85 font-semibold"
                  title={sseConnected ? "Real-time updates connected" : "Syncing"}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${sseConnected ? "bg-emerald-400 animate-pulse" : "bg-amber-300"}`} />
                  Live
                </span>
              </div>
            </div>

            {/* Install App compact button (ONLY on /vip PWA) */}
            <InstallAppButton
              variant="vip"
              compact
              label="Install App"
              appName="Hawassa MESOB VIP Ticket"
            />

            {/* Dark/Light toggle */}
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label="Toggle dark or light theme"
              className="h-9 w-9 shrink-0 rounded-full bg-white dark:bg-[#374151] text-slate-800 dark:text-white flex items-center justify-center shadow-sm transition-transform active:scale-95"
            >
              {isDark ? "☀" : "🌙"}
            </button>

            {/* Language Selector Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setLangMenuOpen((v) => !v)}
                className="h-9 rounded-full bg-white dark:bg-[#374151] text-slate-800 dark:text-white px-2.5 text-xs font-extrabold flex items-center gap-1 shadow-sm"
              >
                <span>{language === "Amharic" ? "አማ" : language === "Sidama" ? "SID" : "EN"}</span>
                <span className="text-[10px]">▾</span>
              </button>
              {langMenuOpen && (
                <div className="absolute right-0 mt-1.5 w-36 rounded-2xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 shadow-xl py-1 z-50 text-slate-800 dark:text-white">
                  {["English", "Amharic", "Sidama"].map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => {
                        setLanguage(lang);
                        setLangMenuOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 text-xs font-bold flex items-center justify-between hover:bg-slate-100 dark:hover:bg-slate-700 ${
                        language === lang ? "text-[#CB9D2A]" : ""
                      }`}
                    >
                      <span>{lang === "Amharic" ? "አማርኛ" : lang === "Sidama" ? "Sidaamu Afoo" : "English"}</span>
                      {language === lang && <span>✓</span>}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ─── Main Mobile App Content ─── */}
        <main className="flex-1 mx-auto w-full max-w-3xl px-3.5 pt-3.5 pb-28 space-y-4">
          {/* ================= TAB 0: BOOK VIP ================= */}
          {activeTab === 0 && (
            <>
              {/* Dedicated VIP PWA Install Prompt Banner (hidden automatically when installed) */}
              <InstallAppBannerCard t={t} />

              {/* Real-Time Operating Schedule & Quota Card */}
              <section
                aria-label="Live VIP Service Availability"
                className="rounded-3xl p-4 text-white shadow-lg"
                style={{
                  background: "linear-gradient(135deg, #294491 0%, #1E293B 60%, #8B7355 100%)",
                }}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-[11px] font-extrabold">
                    <span className={`h-2 w-2 rounded-full ${isServiceOpen ? "bg-emerald-400 animate-pulse" : "bg-red-400"}`} />
                    <span>{isServiceOpen ? t.openNow : t.closedNow}</span>
                  </div>
                  <span className="text-[11px] font-semibold text-white/85">
                    {t.scheduleMonFri} • {availability?.operatingHours?.displayWindow || "2:00 – 11:00 LT (08:00 – 17:00 EAT)"}
                  </span>
                </div>

                {/* Quota Meter */}
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-2xl bg-white/10 px-2 py-2 backdrop-blur-xs">
                    <p className="text-[10px] uppercase tracking-wider text-white/75 font-bold">{t.placesRemaining}</p>
                    <p className="text-lg font-black text-[#E6CA65]">{quotaRemaining}</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-2 py-2 backdrop-blur-xs">
                    <p className="text-[10px] uppercase tracking-wider text-white/75 font-bold">{t.orderedToday}</p>
                    <p className="text-lg font-black">{quotaOrdered} / {quotaTotal}</p>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-2 py-2 backdrop-blur-xs">
                    <p className="text-[10px] uppercase tracking-wider text-white/75 font-bold">Server Time</p>
                    <p className="text-[11px] font-bold mt-1 leading-tight">{serverDisplayClock}</p>
                  </div>
                </div>

                <div className="mt-2.5 h-2 w-full rounded-full bg-black/30 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#CB9D2A] to-[#E6CA65] transition-all duration-500"
                    style={{ width: `${quotaPercent}%` }}
                  />
                </div>

                {!isServiceOpen && availability?.reason && (
                  <p className="mt-2.5 rounded-xl bg-red-950/50 border border-red-400/40 px-3 py-2 text-xs font-semibold text-red-100">
                    {availability.reason}
                  </p>
                )}
              </section>

              {/* Stepper Pills */}
              <div className="flex items-center gap-1.5 text-xs font-bold">
                {[
                  { id: 1, label: "1. Services" },
                  { id: 2, label: "2. Details" },
                  { id: 3, label: "3. Pass" },
                ].map((s) => {
                  const current = (step === 4 ? 3 : step) === s.id;
                  const done = (step === 4 ? 4 : step) > s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      disabled={s.id === 2 && selectedServices.length === 0}
                      onClick={() => {
                        if (s.id === 1) setStep(1);
                        if (s.id === 2 && selectedServices.length > 0) setStep(2);
                      }}
                      className={`flex-1 rounded-2xl py-2 px-2.5 transition-all text-center border ${
                        current
                          ? "bg-[#24458F] text-white border-[#24458F] shadow-sm"
                          : done
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40"
                            : "bg-white dark:bg-[#1E293B] text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700"
                      }`}
                    >
                      {done ? "✓ " : ""}{s.label}
                    </button>
                  );
                })}
              </div>

              {/* STEP 1: Select Institution & Services */}
              {step === 1 && (
                <section className="space-y-3">
                  <div className="relative">
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={t.searchServices}
                      className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#1E293B] px-4 py-3 text-sm shadow-xs focus:border-[#CB9D2A] focus:outline-none"
                    />
                  </div>

                  {instLoading ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-3 text-sm text-slate-500">
                      <div className="h-9 w-9 animate-spin rounded-full border-3 border-[#CB9D2A] border-t-transparent" />
                      <span>Loading Hawassa MESOB institutions...</span>
                    </div>
                  ) : instError ? (
                    <div className="rounded-2xl border border-red-300 bg-red-50 dark:bg-red-950/30 p-4 text-xs text-red-700 dark:text-red-200 flex items-center justify-between gap-2">
                      <span>{instError}</span>
                      <button type="button" onClick={fetchInstitutions} className="rounded-lg bg-red-600 text-white px-3 py-1.5 font-bold">
                        Retry
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {filteredInstitutions.map((inst, idx) => {
                        const cardBg = isDark
                          ? DARK_CARD_COLORS[idx % DARK_CARD_COLORS.length]
                          : LIGHT_CARD_COLORS[idx % LIGHT_CARD_COLORS.length];
                        const instName = resolveLocalizedValue(inst.name, language) || inst.code;
                        const selectedInInst = (inst.services || []).filter((s) =>
                          selectedServices.some((sel) => sel.id === s.id)
                        ).length;

                        return (
                          <button
                            key={inst.id}
                            type="button"
                            onClick={() => setActiveInstitution(inst)}
                            style={{ backgroundColor: cardBg }}
                            className="text-left rounded-2xl p-4 border border-black/5 dark:border-white/10 shadow-xs hover:shadow-md active:scale-[0.99] transition-all flex items-center gap-3"
                          >
                            <div className="h-12 w-12 shrink-0 rounded-2xl bg-white/80 dark:bg-black/25 flex items-center justify-center overflow-hidden border border-black/10">
                              {inst.icon ? (
                                <img src={inst.icon} alt="" className="h-9 w-9 object-contain" />
                              ) : (
                                <span className="font-black text-xs text-[#24458F] dark:text-[#E6CA65]">{inst.code}</span>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                                  {inst.code} {inst.floorRoomNumber ? `• ${inst.floorRoomNumber}` : ""}
                                </span>
                                {selectedInInst > 0 && (
                                  <span className="rounded-full bg-[#CB9D2A] text-slate-900 px-2 py-0.5 text-[10px] font-black">
                                    {selectedInInst} selected
                                  </span>
                                )}
                              </div>
                              <p className="font-extrabold text-sm text-slate-900 dark:text-white line-clamp-2 mt-0.5">
                                {instName}
                              </p>
                              <p className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mt-1">
                                {(inst.services || []).filter((s) => s.isActive !== false).length} VIP services →
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Sticky Selected Services Proceed Bar */}
                  {selectedServices.length > 0 && (
                    <div className="sticky bottom-20 z-30 rounded-2xl bg-[#0F172A] text-white p-3.5 shadow-2xl border border-[#CB9D2A]/70 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-extrabold text-[#E6CA65]">
                          {selectedServices.length} {t.servicesSelected}
                        </p>
                        <p className="text-[11px] text-slate-300">Flat VIP fee: 1,000 ETB</p>
                      </div>
                      <button
                        type="button"
                        disabled={!isServiceOpen}
                        onClick={() => setStep(2)}
                        className="rounded-xl bg-gradient-to-tr from-[#B8860B] via-[#CB9D2A] to-[#E6CA65] disabled:opacity-45 text-slate-900 font-black text-xs sm:text-sm px-4 py-2.5 shadow-md active:scale-95 transition-all"
                      >
                        {isServiceOpen ? t.proceedApplication : t.closedNow}
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* STEP 2: Applicant Details & Submit */}
              {step === 2 && (
                <section className="rounded-3xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-extrabold">VIP Application Details</h2>
                    <button
                      type="button"
                      onClick={() => setStep(1)}
                      className="text-xs font-bold text-[#24458F] dark:text-[#E6CA65] hover:underline"
                    >
                      + {t.backToServices}
                    </button>
                  </div>

                  {/* Selected service chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {selectedServices.map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFBEB] dark:bg-[#CB9D2A]/15 border border-[#CB9D2A]/50 px-3 py-1 text-xs font-bold text-slate-900 dark:text-[#E6CA65]"
                      >
                        <span>{resolveLocalizedValue(s.title, language)}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedServices((prev) => prev.filter((item) => item.id !== s.id))}
                          aria-label="Remove service"
                          className="text-slate-500 hover:text-red-500 font-black"
                        >
                          ✕
                        </button>
                      </span>
                    ))}
                  </div>

                  {submitError && (
                    <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-700 p-3 text-xs font-semibold text-red-700 dark:text-red-200">
                      {submitError}
                    </div>
                  )}

                  <form onSubmit={handleSubmitAndPay} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-bold mb-1">{t.fullName}</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={citizenName}
                        onChange={(e) => setCitizenName(e.target.value)}
                        placeholder="Abebe Kebede"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">{t.phoneLabel}</label>
                      <input
                        type="tel"
                        required
                        value={citizenPhone}
                        onChange={(e) => setCitizenPhone(e.target.value)}
                        placeholder="0912345678 or +251912345678"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">{t.emailLabel}</label>
                      <input
                        type="email"
                        required
                        value={citizenEmail}
                        onChange={(e) => setCitizenEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold mb-1">{t.purposeLabel}</label>
                      <input
                        type="text"
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        placeholder="Priority service request"
                        className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitBusy || !isServiceOpen}
                      className="w-full rounded-2xl bg-gradient-to-tr from-[#B8860B] via-[#CB9D2A] to-[#E6CA65] disabled:opacity-50 text-slate-900 font-black py-3.5 text-sm shadow-lg active:scale-[0.99] transition-all"
                    >
                      {submitBusy ? "Processing..." : isServiceOpen ? t.submitPay : (availability?.reason || t.closedNow)}
                    </button>
                  </form>
                </section>
              )}

              {/* STEP 3: Payment Confirmation Polling */}
              {step === 3 && (
                <section className="rounded-3xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 p-6 text-center space-y-4">
                  <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-[#CB9D2A] border-t-transparent" />
                  <h2 className="text-lg font-extrabold">Confirming Your VIP Payment...</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-300">
                    {paymentChecking ? "Verifying with Hawassa MESOB Center..." : paymentError}
                  </p>
                  <button
                    type="button"
                    onClick={handleBackToHome}
                    className="rounded-xl border border-slate-300 dark:border-slate-600 px-4 py-2 text-xs font-bold"
                  >
                    {t.backToHome}
                  </button>
                </section>
              )}

              {/* STEP 4: Issued Ticket Pass + Back to Home reset */}
              {step === 4 && activePass && (
                <section className="space-y-4">
                  <VipPassCard ticket={activePass} language={language} />
                  <button
                    type="button"
                    onClick={handleBackToHome}
                    className="w-full rounded-2xl bg-[#24458F] hover:bg-[#1e3a7a] text-white font-extrabold py-3.5 text-sm shadow-md transition-colors"
                  >
                    {t.backToHome}
                  </button>
                </section>
              )}
            </>
          )}

          {/* ================= TAB 1: MY PASSES (PHONE OTP + NORMALIZED REF TRACKING) ================= */}
          {activeTab === 1 && (
            <div className="space-y-4">
              {/* A. Customer Phone Number Tracking (OTP Verification) */}
              <section className="rounded-3xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-3.5">
                <div>
                  <h2 className="text-base font-extrabold">{t.phoneTrackTitle}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.phoneTrackDesc}</p>
                </div>

                {otpError && (
                  <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-700 p-3 text-xs font-semibold text-red-700 dark:text-red-200">
                    {otpError}
                  </div>
                )}

                {!trackingToken ? (
                  <>
                    <form onSubmit={handleRequestOtp} className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="tel"
                        required
                        value={trackPhone}
                        onChange={(e) => setTrackPhone(e.target.value)}
                        placeholder="0912345678 or +251912345678"
                        className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={otpBusy}
                        className="rounded-xl bg-[#24458F] hover:bg-[#1e3a7a] text-white font-bold px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap disabled:opacity-50"
                      >
                        {otpBusy ? "Sending..." : t.sendOtp}
                      </button>
                    </form>

                    {otpRequested && (
                      <form onSubmit={handleVerifyOtp} className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-700">
                        {devOtpHint && (
                          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 p-2.5 text-xs text-amber-900 dark:text-amber-200 font-semibold">
                            Verification OTP (Demo/Local): <span className="font-mono font-black">{devOtpHint}</span>
                          </div>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={otpInput}
                            onChange={(e) => setOtpInput(e.target.value)}
                            placeholder="6-digit OTP code"
                            className="rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm font-mono tracking-widest focus:border-[#CB9D2A] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={otpRefFallback}
                            onChange={(e) => setOtpRefFallback(e.target.value)}
                            placeholder="Or one ticket reference (optional)"
                            className="rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm font-mono uppercase focus:border-[#CB9D2A] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={otpBusy || (!otpInput.trim() && !otpRefFallback.trim())}
                          className="w-full rounded-xl bg-gradient-to-tr from-[#B8860B] via-[#CB9D2A] to-[#E6CA65] text-slate-900 font-black py-2.5 text-xs sm:text-sm disabled:opacity-50"
                        >
                          {otpBusy ? "Verifying..." : t.verifyOtp}
                        </button>
                      </form>
                    )}
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-700 px-3 py-2 text-xs">
                      <span className="font-bold text-emerald-800 dark:text-emerald-200">
                        ✓ Verified Phone: {trackPhone} ({verifiedPhoneTickets.length} ticket{verifiedPhoneTickets.length === 1 ? "" : "s"})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          sessionStorage.removeItem("vip_phone_track_token");
                          setTrackingToken("");
                          setVerifiedPhoneTickets([]);
                        }}
                        className="font-bold text-slate-600 dark:text-slate-300 underline"
                      >
                        Switch Phone
                      </button>
                    </div>

                    <input
                      type="search"
                      value={verifiedFilter}
                      onChange={(e) => setVerifiedFilter(e.target.value)}
                      placeholder="Filter your tickets (e.g. 2508801FA9 or VIP-250880-1FA9)"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2 text-xs sm:text-sm focus:border-[#CB9D2A] focus:outline-none"
                    />

                    {verifiedPhoneTickets.length === 0 ? (
                      <p className="text-xs text-slate-500 py-3 text-center">No tickets found matching your filter.</p>
                    ) : (
                      <div className="space-y-2">
                        {verifiedPhoneTickets.map((ticket) => {
                          const badge = resolveLifecycleBadge(ticket);
                          return (
                            <button
                              key={ticket.id || ticket.reference}
                              type="button"
                              onClick={() => setModalTicket(ticket)}
                              className="w-full text-left rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] p-3.5 hover:border-[#CB9D2A] transition-colors flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="font-mono text-sm font-black text-[#24458F] dark:text-[#E6CA65]">
                                  {ticket.reference}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                                  Applied: {ticket.applicationDate || "—"} • Expires: {ticket.expirationDate || "—"} {ticket.expirationEthiopianTime ? `(${ticket.expirationEthiopianTime} LT)` : ""}
                                </p>
                              </div>
                              <span className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[10px] font-black ${badge.bg}`}>
                                {badge.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>

              {/* B. Quick Application Reference Lookup */}
              <section className="rounded-3xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-3">
                <div>
                  <h2 className="text-base font-extrabold">{t.quickRefTitle}</h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t.quickRefDesc}</p>
                </div>

                {quickError && (
                  <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-700 p-3 text-xs font-semibold text-red-700 dark:text-red-200">
                    {quickError}
                  </div>
                )}

                <form onSubmit={handleQuickRefTrack} className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      required
                      value={quickRef}
                      onChange={(e) => setQuickRef(e.target.value)}
                      placeholder="VIP-250880-1FA9 or 2508801FA9"
                      className="rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm font-mono uppercase focus:border-[#CB9D2A] focus:outline-none"
                    />
                    <input
                      type="tel"
                      required
                      value={quickPhone}
                      onChange={(e) => setQuickPhone(e.target.value)}
                      placeholder="0912345678"
                      className="rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0F172A] px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={quickBusy}
                    className="w-full rounded-xl bg-gradient-to-tr from-[#B8860B] via-[#CB9D2A] to-[#E6CA65] text-slate-900 font-black py-2.5 text-xs sm:text-sm disabled:opacity-50"
                  >
                    {quickBusy ? "Searching..." : t.trackBtn}
                  </button>
                </form>

                {quickMatches.length > 1 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-bold text-amber-700 dark:text-amber-300">
                      Multiple matching tickets found — tap one to open:
                    </p>
                    {quickMatches.map((m) => (
                      <button
                        key={m.reference}
                        type="button"
                        onClick={() => setModalTicket(m)}
                        className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-700 p-3 text-xs font-bold flex items-center justify-between"
                      >
                        <span className="font-mono text-[#24458F] dark:text-[#E6CA65]">{m.reference}</span>
                        <span>{resolveLifecycleBadge(m).label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </section>

              {/* C. Device Saved Passes */}
              {savedPasses.length > 0 && (
                <section className="rounded-3xl bg-white dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 p-5 shadow-sm space-y-2.5">
                  <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Saved On This Device ({savedPasses.length})
                  </h2>
                  {savedPasses.map((pass) => {
                    const badge = resolveLifecycleBadge(pass);
                    const ref = pass.reference || pass.applicationReference;
                    return (
                      <button
                        key={ref}
                        type="button"
                        onClick={() => setModalTicket(pass)}
                        className="w-full text-left rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A] p-3.5 hover:border-[#CB9D2A] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-sm font-black">{ref}</p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {pass.applicationDate || (pass.createdAt ? String(pass.createdAt).slice(0, 10) : "")}
                          </p>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-black ${badge.bg}`}>
                          {badge.label}
                        </span>
                      </button>
                    );
                  })}
                </section>
              )}
            </div>
          )}

          {/* ================= TAB 2: LIVE QUEUE ================= */}
          {activeTab === 2 && (
            <div className="space-y-4">
              <section
                className="rounded-3xl p-5 text-white shadow-lg"
                style={{
                  background: "linear-gradient(135deg, #294491 0%, #1E293B 60%, #CB9D2A 100%)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-lg font-extrabold">{t.liveQueueTitle}</h2>
                  <button
                    type="button"
                    onClick={fetchLiveState}
                    className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1 text-xs font-bold"
                  >
                    ↻ Sync
                  </button>
                </div>
                <p className="text-xs text-white/80 mt-1">
                  Auto-updates instantaneously via Server-Sent Events • {serverDisplayClock}
                </p>

                <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="rounded-2xl bg-black/25 p-3">
                    <p className="text-[10px] uppercase font-bold text-white/75">{t.placesRemaining}</p>
                    <p className="text-2xl font-black text-[#E6CA65] mt-0.5">{quotaRemaining}</p>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-3">
                    <p className="text-[10px] uppercase font-bold text-white/75">{t.waitingNow}</p>
                    <p className="text-2xl font-black mt-0.5">{availability?.customersWaiting ?? 0}</p>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-3">
                    <p className="text-[10px] uppercase font-bold text-white/75">{t.servingNow}</p>
                    <p className="text-2xl font-black text-emerald-300 mt-0.5">{availability?.customersServing ?? 0}</p>
                  </div>
                  <div className="rounded-2xl bg-black/25 p-3">
                    <p className="text-[10px] uppercase font-bold text-white/75">{t.completedToday}</p>
                    <p className="text-2xl font-black text-indigo-200 mt-0.5">{availability?.customersCompletedToday ?? 0}</p>
                  </div>
                </div>
              </section>

              {dashboardData?.queue?.currentlyServing && (
                <section className="rounded-2xl border-2 border-emerald-400/60 bg-emerald-50 dark:bg-emerald-950/30 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Now Serving at Counter
                    </p>
                    <p className="text-xl font-mono font-black text-slate-900 dark:text-white mt-0.5">
                      {dashboardData.queue.currentlyServing.queueDisplay}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      {dashboardData.queue.currentlyServing.institutionName || dashboardData.queue.currentlyServing.counterDisplay}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-500 text-white px-3 py-1 text-xs font-black">
                    SERVING
                  </span>
                </section>
              )}

              {/* Desk Counters */}
              <div className="space-y-2.5">
                {(dashboardData?.deskCounters || []).map((counter, i) => (
                  <div
                    key={counter.institutionId || i}
                    className={`rounded-2xl bg-white dark:bg-[#1E293B] border p-3.5 flex items-center justify-between gap-3 ${
                      counter.pendingCount > 0
                        ? "border-[#CB9D2A]"
                        : "border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-sm truncate">{counter.institutionName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {counter.roomNumber || "Service Hall"} • {counter.staffName || "Desk Officer"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-black ${
                        counter.pendingCount > 0
                          ? "bg-[#CB9D2A]/20 text-[#92400E] dark:text-[#E6CA65]"
                          : "bg-slate-100 dark:bg-[#0F172A] text-slate-500"
                      }`}
                    >
                      {counter.pendingCount || 0} pending
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* ─── Flutter-Aligned Bottom Navigation Bar ─── */}
        <nav
          aria-label="VIP App Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md"
        >
          <div className="mx-auto max-w-3xl grid grid-cols-3 h-16">
            {[
              { idx: 0, label: t.tabBook, icon: "🎫" },
              { idx: 1, label: t.tabPasses, icon: "📱", badge: savedPasses.length + verifiedPhoneTickets.length },
              { idx: 2, label: t.tabQueue, icon: "📺" },
            ].map((item) => {
              const selected = activeTab === item.idx;
              return (
                <button
                  key={item.idx}
                  type="button"
                  onClick={() => setActiveTab(item.idx)}
                  className={`flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition-colors relative ${
                    selected
                      ? "text-[#24458F] dark:text-[#E6CA65]"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  <span
                    className={`px-3.5 py-0.5 rounded-full transition-colors ${
                      selected ? "bg-[#CB9D2A]/25" : ""
                    }`}
                  >
                    {item.icon}
                  </span>
                  <span className="text-[11px]">{item.label}</span>
                  {item.badge > 0 && (
                    <span className="absolute top-1.5 right-1/4 rounded-full bg-[#CB9D2A] text-[#0F172A] px-1.5 text-[9px] font-black">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* ─── Institution Services Bottom Sheet Drawer ─── */}
        {activeInstitution && (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setActiveInstitution(null)}
          >
            <div
              className="w-full sm:max-w-lg max-h-[85vh] rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-wider text-[#CB9D2A]">
                    {activeInstitution.code}
                  </p>
                  <h3 className="text-base font-extrabold">
                    {resolveLocalizedValue(activeInstitution.name, language)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveInstitution(null)}
                  className="rounded-full p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                  aria-label="Close service drawer"
                >
                  ✕
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {(activeInstitution.services || [])
                  .filter((s) => s.isActive !== false)
                  .map((srv) => {
                    const isPicked = selectedServices.some((s) => s.id === srv.id);
                    return (
                      <button
                        key={srv.id}
                        type="button"
                        onClick={() => toggleService(srv, activeInstitution)}
                        className={`w-full text-left rounded-2xl border p-3.5 transition-all flex items-start justify-between gap-3 ${
                          isPicked
                            ? "border-[#CB9D2A] bg-[#FFFBEB] dark:bg-[#CB9D2A]/15"
                            : "border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-[#0F172A]"
                        }`}
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-sm">{resolveLocalizedValue(srv.title, language)}</p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                            {resolveLocalizedValue(srv.description, language)}
                          </p>
                        </div>
                        <span
                          className={`shrink-0 h-6 w-6 rounded-full flex items-center justify-center text-xs font-black border ${
                            isPicked
                              ? "bg-[#CB9D2A] border-[#CB9D2A] text-slate-900"
                              : "border-slate-400 text-transparent"
                          }`}
                        >
                          ✓
                        </span>
                      </button>
                    );
                  })}
              </div>
              <div className="p-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                  {selectedServices.length} {t.servicesSelected}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveInstitution(null);
                    if (selectedServices.length > 0 && isServiceOpen) setStep(2);
                  }}
                  className="rounded-xl bg-[#24458F] text-white font-bold px-5 py-2.5 text-xs sm:text-sm"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ─── Pass Details Modal ─── */}
        {modalTicket && (
          <div
            className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setModalTicket(null)}
          >
            <div
              className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-[#F9FAFB] dark:bg-[#0F1419] p-4 space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-black text-[#24458F] dark:text-[#E6CA65]">
                  {modalTicket.reference || modalTicket.applicationReference}
                </span>
                <button
                  type="button"
                  onClick={() => setModalTicket(null)}
                  className="rounded-full bg-slate-200 dark:bg-slate-800 px-3 py-1 text-xs font-bold"
                >
                  Close ✕
                </button>
              </div>
              <VipPassCard ticket={modalTicket} language={language} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InstallAppBannerCard({ t }) {
  const { isInstalled } = usePwaInstallPrompt();
  if (isInstalled) return null;

  return (
    <div className="rounded-2xl border border-[#CB9D2A]/50 bg-white dark:bg-[#1E293B] p-3.5 shadow-xs flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <img
          src="/icons/vip-192.png"
          alt="MESOB VIP Icon"
          className="h-11 w-11 rounded-2xl border border-[#CB9D2A]/50 shrink-0 shadow-xs"
        />
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
            {t.installTitle}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
            {t.installDesc}
          </p>
        </div>
      </div>
      <InstallAppButton
        variant="vip"
        label="Install App"
        appName="Hawassa MESOB VIP Ticket"
      />
    </div>
  );
}
