import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { API_CONFIG, getLocaleCode, resolveLocalizedValue } from "../config/api";
import { usePwaInstallPrompt, useScopedPwa } from "../utils/pwa";
import InstallAppButton from "../components/pwa/InstallAppButton";
import VipPassCard from "../components/vip/VipPassCard";
import VipSplashScreen from "../components/vip/VipSplashScreen";
import { InstitutionServicesDrawer, LiveQueueTab, MyPassesTab } from "../components/vip/VipSubScreens";
import { VIP_STRINGS } from "../components/vip/vipStrings";
import {
  clearAllVipSelectionState,
  getLocalizedUnavailableInfo,
  loadActiveVipSelection,
  persistSelectionForCheckout,
  saveActiveVipSelection,
} from "../utils/vipScheduleMessages";

const LIGHT_CARD_COLORS = [
  "#DDFBE8", "#FFF0DC", "#F4E8FF", "#FCE3E4", "#FFF8C7", "#FFF8C7", "#CFF8F1",
  "#DCEBFC", "#DDFBE8", "#DCEBFC", "#E2E8FF", "#FFF0DC", "#F4E8FF", "#FCE3E4",
];

const DARK_CARD_COLORS = [
  "#12382B", "#49251D", "#351954", "#501D25", "#452D1B", "#12383A", "#1B3066",
  "#12382B", "#203D70", "#452D1B", "#12383A", "#1B3066", "#12382B", "#49251D",
];

function readStoredJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function getLogoSrc(rawLogo) {
  if (!rawLogo) return "";
  const s = String(rawLogo);
  if (s.startsWith("http") || s.startsWith("/")) return s;
  return `${API_CONFIG.BASE_URL}${s}`;
}

function collectSearchText(val, language) {
  if (!val) return "";
  if (typeof val === "string" || typeof val === "number") return String(val).toLowerCase();
  if (typeof val === "object") {
    const localized = resolveLocalizedValue(val, language) || "";
    const all = Object.values(val)
      .filter((v) => typeof v === "string" || typeof v === "number")
      .join(" ");
    return `${localized} ${all}`.toLowerCase();
  }
  return "";
}

export default function VipPwaApp({ embedded = false, onClose = null, initialService = null } = {}) {
  useScopedPwa("vip");

  const [searchParams, setSearchParams] = useSearchParams();
  const isReturningFromPayment = searchParams.get("payment_callback") === "1";

  const [showSplash, setShowSplash] = useState(() => !embedded && !isReturningFromPayment);
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || localStorage.getItem("vip_mobile_language") || "English");
  const [isDark, setIsDark] = useState(() => {
    const saved = localStorage.getItem("vip_mobile_dark_mode");
    return saved === null ? true : saved === "true";
  });
  const [activeTab, setActiveTab] = useState(0); // 0: Book VIP, 1: My Passes, 2: Live Queue
  const [step, setStep] = useState(1); // 1: Services, 2: Form, 3: Payment Verification, 4: Pass Ready
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  // Live Schedule & Availability synchronized with server time
  const [availability, setAvailability] = useState(null);
  const [unavailablePopup, setUnavailablePopup] = useState(null);
  const autoShownClosedRef = useRef(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [dashboardError, setDashboardError] = useState("");
  const serverClockOffsetRef = useRef(0);
  const [serverDisplayClock, setServerDisplayClock] = useState("");

  // Institutions & Services
  const [institutions, setInstitutions] = useState([]);
  const [instLoading, setInstLoading] = useState(true);
  const [instError, setInstError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeInstitution, setActiveInstitution] = useState(null);
  const [selectedServices, setSelectedServices] = useState(() => loadActiveVipSelection(isReturningFromPayment));
  const [cartExpanded, setCartExpanded] = useState(false);
  const [servicesMinimized, setServicesMinimized] = useState(false);

  // Application Form (never pre-fill another customer's name/phone from persistent localStorage)
  const [citizenName, setCitizenName] = useState("");
  const [citizenPhone, setCitizenPhone] = useState("");
  const [citizenEmail, setCitizenEmail] = useState("");
  const [purpose, setPurpose] = useState("");
  const [submitBusy, setSubmitBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");

  // Payment & Issued Pass
  const [activePass, setActivePass] = useState(null);
  const [paymentChecking, setPaymentChecking] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [savedPasses, setSavedPasses] = useState(() => readStoredJson("vip_saved_passes", []));
  const [modalTicket, setModalTicket] = useState(null);

  // My Passes: Automatic Phone Tracking + Anytime Search
  const [trackedPhone, setTrackedPhone] = useState(() => localStorage.getItem("vip_tracked_phone") || "");
  const [quickQuery, setQuickQuery] = useState("");
  const [quickBusy, setQuickBusy] = useState(false);
  const [quickError, setQuickError] = useState("");
  const [quickMatches, setQuickMatches] = useState([]);

  const { isInstalled } = usePwaInstallPrompt();
  const t = VIP_STRINGS[language] || VIP_STRINGS.English;

  useEffect(() => {
    localStorage.setItem("vip_mobile_language", language);
    localStorage.setItem("language", language);
  }, [language]);

  useEffect(() => {
    const onGlobalLanguageChange = (event) => {
      if (event.detail && event.detail !== language) {
        setLanguage(event.detail);
      }
    };
    window.addEventListener("languageChange", onGlobalLanguageChange);
    return () => window.removeEventListener("languageChange", onGlobalLanguageChange);
  }, [language]);

  useEffect(() => {
    localStorage.setItem("vip_mobile_dark_mode", String(isDark));
  }, [isDark]);

  useEffect(() => {
    saveActiveVipSelection(selectedServices);
  }, [selectedServices]);

  useEffect(() => {
    if (!isReturningFromPayment) {
      try {
        localStorage.removeItem("vip_citizen_name");
        localStorage.removeItem("vip_citizen_phone");
        localStorage.removeItem("vip_citizen_email");
        localStorage.removeItem("vip_citizen_purpose");
      } catch {}
    }
  }, [isReturningFromPayment]);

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
    } catch {}
  }, []);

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

  const fetchLiveState = useCallback(async () => {
    const locale = getLocaleCode(language);
    setDashboardError("");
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
    } catch (err) {
      setDashboardError(err?.message || "Failed to refresh live queue.");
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

      // Also fetch flat services list as reliable fallback for search on mobile
      let flatServices = [];
      try {
        const srvRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.SERVICES}?locale=${locale}`);
        if (srvRes.ok) {
          const srvJson = await srvRes.json();
          flatServices = Array.isArray(srvJson) ? srvJson : (srvJson.data || srvJson.services || []);
        }
      } catch {}

      const hydrated = await Promise.all(
        list.map(async (inst) => {
          if (Array.isArray(inst.services) && inst.services.length > 0) return inst;
          const matchedFlat = flatServices.filter(
            (s) => s.providerId === inst.id || s.institutionId === inst.id || s.provider?.id === inst.id
          );
          if (matchedFlat.length > 0) return { ...inst, services: matchedFlat };
          try {
            const dRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.INSTITUTIONS}/${inst.id}?locale=${locale}`);
            if (dRes.ok) {
              const dJson = await dRes.json();
              return { ...inst, services: dJson.services || dJson.data?.services || [] };
            }
          } catch {}
          return { ...inst, services: inst.services || [] };
        })
      );
      const activeInstitutions = hydrated.filter((i) => i.isActive !== false);
      setInstitutions(activeInstitutions);
      setActiveInstitution((prev) =>
        prev ? (activeInstitutions.find((i) => i.id === prev.id) || prev) : prev
      );
      setSelectedServices((prevSelected) =>
        prevSelected.map((sel) => {
          for (const inst of activeInstitutions) {
            const found = (inst.services || []).find((s) => s.id === sel.id);
            if (found) {
              return { ...found, institutionName: resolveLocalizedValue(inst.name, language) || inst.code, institutionId: inst.id };
            }
          }
          return sel;
        })
      );
    } catch (err) {
      setInstError(err.message || t.loadError);
    } finally {
      setInstLoading(false);
    }
  }, [language, t.loadError]);

  useEffect(() => {
    fetchInstitutions();
  }, [fetchInstitutions]);

  const syncTrackedPhonePasses = useCallback(async (phoneToSync) => {
    const cleanPhone = String(phoneToSync || "").trim();
    if (!cleanPhone) return;
    try {
      const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: cleanPhone }),
      });
      if (!res.ok) return;
      const json = await res.json();
      const matches = Array.isArray(json.matches) && json.matches.length > 0 ? json.matches : (json.data ? [json.data] : []);
      matches.forEach(upsertSavedPass);
    } catch {
      // silent automatic phone sync
    }
  }, [upsertSavedPass]);

  useEffect(() => {
    if (trackedPhone && activeTab === 1) {
      syncTrackedPhonePasses(trackedPhone);
    }
  }, [trackedPhone, activeTab, syncTrackedPhonePasses]);

  const refreshVisiblePassLive = useCallback(async (refCode) => {
    if (!refCode) return;
    try {
      const res = await fetch(
        `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_PAYMENTS}/status/${encodeURIComponent(refCode)}`,
        { cache: "no-store" }
      );
      if (!res.ok) return;
      const json = await res.json();
      const fresh = json?.data;
      if (!fresh) return;
      upsertSavedPass(fresh);
      setActivePass((prev) =>
        prev && (prev.reference === fresh.ticketCode || prev.applicationReference === fresh.ticketCode || prev.ticketCode === fresh.ticketCode)
          ? { ...prev, ...fresh }
          : prev
      );
      setModalTicket((prev) =>
        prev && (prev.reference === fresh.ticketCode || prev.applicationReference === fresh.ticketCode || prev.ticketCode === fresh.ticketCode)
          ? { ...prev, ...fresh }
          : prev
      );
    } catch {
      // non-fatal live pass refresh
    }
  }, [upsertSavedPass]);

  useEffect(() => {
    fetchLiveState();
    let es = null;
    const onQueueEvent = () => {
      fetchLiveState();
      const activeRef = activePass?.reference || activePass?.applicationReference || activePass?.ticketCode;
      const modalRef = modalTicket?.reference || modalTicket?.applicationReference || modalTicket?.ticketCode;
      if (activeRef) refreshVisiblePassLive(activeRef);
      if (modalRef && modalRef !== activeRef) refreshVisiblePassLive(modalRef);
      if (trackedPhone) syncTrackedPhonePasses(trackedPhone);
    };
    try {
      es = new EventSource(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_DASHBOARD}/stream`);
      es.addEventListener("queue_update", onQueueEvent);
    } catch {}
    const syncTimer = setInterval(fetchLiveState, 15000);
    const clockTimer = setInterval(() => updateSyncedClockLabel(), 15000);
    const onVisible = () => {
      if (!document.hidden) onQueueEvent();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (es) es.close();
      clearInterval(syncTimer);
      clearInterval(clockTimer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetchLiveState, updateSyncedClockLabel, refreshVisiblePassLive, activePass?.reference, activePass?.applicationReference, activePass?.ticketCode, modalTicket?.reference, modalTicket?.applicationReference, modalTicket?.ticketCode]);

  useEffect(() => {
    if (!initialService || !availability?.acceptingCustomers) return;
    setSelectedServices((prev) => (prev.some((s) => s.id === initialService.id) ? prev : [...prev, initialService]));
  }, [initialService, availability]);

  useEffect(() => {
    if (availability && !availability.acceptingCustomers && activeTab === 0 && step === 1 && !showSplash && !autoShownClosedRef.current) {
      autoShownClosedRef.current = true;
      setUnavailablePopup(getLocalizedUnavailableInfo(availability, language));
    } else if (availability?.acceptingCustomers) {
      autoShownClosedRef.current = false;
    }
  }, [availability, activeTab, step, showSplash, language]);

  // Payment callback handling inside /vip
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
          const phoneForTracking = (data.citizenPhone || citizenPhone || localStorage.getItem("vip_tracked_phone") || "").trim();
          if (phoneForTracking) {
            try {
              localStorage.setItem("vip_tracked_phone", phoneForTracking);
            } catch {}
            setTrackedPhone(phoneForTracking);
            syncTrackedPhonePasses(phoneForTracking);
          }
          setActivePass(data);
          upsertSavedPass(data);
          setStep(4);
          setPaymentChecking(false);
          setSelectedServices([]);
          clearAllVipSelectionState();
          setSearchParams({}, { replace: true });
          fetchLiveState();
          return;
        }
        if (attempts >= 15) {
          setPaymentChecking(false);
          setPaymentError("Payment verification is taking longer than expected.");
          return;
        }
        setTimeout(poll, 3000);
      } catch (err) {
        if (!cancelled) {
          if (attempts >= 5) {
            setPaymentChecking(false);
            setPaymentError(err.message || "Unable to verify payment.");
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

  const isServiceOpen = availability?.acceptingCustomers ?? true;
  const openUnavailableModal = useCallback(() => {
    setUnavailablePopup(getLocalizedUnavailableInfo(availability, language));
  }, [availability, language]);
  const trimmedSearch = searchQuery.trim().toLowerCase();

  const filteredInstitutions = useMemo(() => {
    if (!trimmedSearch) return institutions;
    return institutions.filter((inst) => {
      const n = collectSearchText(inst.name, language);
      const d = collectSearchText(inst.description, language);
      const c = (inst.code || "").toLowerCase();
      return n.includes(trimmedSearch) || d.includes(trimmedSearch) || c.includes(trimmedSearch);
    });
  }, [institutions, trimmedSearch, language]);

  const matchedServices = useMemo(() => {
    if (!trimmedSearch) return [];
    const results = [];
    for (const inst of institutions) {
      const instSearch = collectSearchText(inst.name, language);
      for (const srv of inst.services || []) {
        if (srv.isActive === false) continue;
        const title = `${collectSearchText(srv.title, language)} ${collectSearchText(srv.name, language)}`;
        const desc = collectSearchText(srv.description, language);
        if (title.includes(trimmedSearch) || desc.includes(trimmedSearch) || instSearch.includes(trimmedSearch)) {
          results.push({ ...srv, institutionName: inst.name, institutionId: inst.id });
        }
      }
    }
    return results;
  }, [institutions, trimmedSearch, language]);

  const toggleServiceSelection = (service, inst) => {
    if (!isServiceOpen) {
      openUnavailableModal();
      return;
    }
    setSelectedServices((prev) => {
      if (prev.some((s) => s.id === service.id)) {
        return prev.filter((s) => s.id !== service.id);
      }
      return [
        ...prev,
        {
          ...service,
          institutionName: inst?.name || service.institutionName,
          institutionId: inst?.id || service.institutionId,
        },
      ];
    });
  };

  const handleSubmitAndPay = async (e) => {
    e.preventDefault();
    setSubmitError("");
    if (availability && !availability.acceptingCustomers) {
      openUnavailableModal();
      setSubmitError(getLocalizedUnavailableInfo(availability, language)?.message || availability.reason || "VIP service is currently unavailable.");
      return;
    }
    if (selectedServices.length === 0) {
      setSubmitError("Select at least one service first.");
      return;
    }
    setSubmitBusy(true);
    try {
      localStorage.setItem("vip_pwa_origin", "1");

      const createRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          citizenName: citizenName.trim(),
          citizenPhone: citizenPhone.trim(),
          email: citizenEmail.trim(),
          purpose: purpose.trim() || "VIP Fast Track Priority Service",
          serviceIds: selectedServices.map((s) => s.id),
        }),
      });
      const createJson = await createRes.json();
      let appRef = null;
      let existingStatus = null;

      if (createRes.status === 409 && createJson?.data?.reference) {
        appRef = createJson.data.reference;
        existingStatus = createJson.data.status;
      } else if (!createRes.ok) {
        throw new Error(createJson?.error || "Failed to create VIP application.");
      } else {
        appRef = createJson?.data?.reference || createJson?.data?.ticketCode;
        existingStatus = createJson?.data?.status;
        upsertSavedPass(createJson.data);
      }

      localStorage.setItem("vip_application_reference", appRef);
      if (citizenPhone.trim()) {
        localStorage.setItem("vip_tracked_phone", citizenPhone.trim());
        setTrackedPhone(citizenPhone.trim());
      }

      if (["CONFIRMED", "QUEUED", "SERVING", "USED"].includes(existingStatus)) {
        const statusRes = await fetch(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_PAYMENTS}/status/${encodeURIComponent(appRef)}`,
          { cache: "no-store" }
        );
        const statusJson = await statusRes.json();
        if (statusRes.ok && statusJson?.data) {
          setActivePass(statusJson.data);
          upsertSavedPass(statusJson.data);
          setSelectedServices([]);
          clearAllVipSelectionState();
          setStep(4);
          return;
        }
      }

      const resvRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/reserve-capacity`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: appRef, phone: citizenPhone.trim() }),
      });
      const resvJson = await resvRes.json();
      if (!resvRes.ok && !resvJson.alreadyConfirmed && !resvJson.alreadyReserved) {
        throw new Error(resvJson?.error || "Unable to reserve VIP daily quota.");
      }

      const returnUrl = `${window.location.origin}/vip?payment_callback=1&reference=${encodeURIComponent(appRef)}`;
      const payRes = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_PAYMENTS}/initialize`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: appRef, email: citizenEmail.trim(), returnUrl }),
      });
      const payJson = await payRes.json();
      if (!payRes.ok || !payJson?.data?.checkoutUrl) {
        throw new Error(payJson?.error || "Unable to start Chapa checkout.");
      }

      const parsedCheckout = new URL(payJson.data.checkoutUrl);
      if (parsedCheckout.protocol !== "https:") {
        throw new Error("Unsafe payment checkout URL rejected.");
      }

      persistSelectionForCheckout(selectedServices);
      fetchLiveState();
      window.location.href = parsedCheckout.toString();
    } catch (err) {
      setSubmitError(err.message || "Application failed.");
    } finally {
      setSubmitBusy(false);
    }
  };

  const handleBackToHome = () => {
    setSelectedServices([]);
    setCitizenName("");
    setCitizenPhone("");
    setCitizenEmail("");
    setPurpose("");
    setCartExpanded(false);
    setActivePass(null);
    setPaymentError("");
    setSubmitError("");
    clearAllVipSelectionState();
    setStep(1);
    setActiveTab(0);
    fetchLiveState();
    if (onClose) onClose();
  };

  const handleQuickTrack = async (e) => {
    e.preventDefault();
    const rawQ = quickQuery.trim();
    if (!rawQ) return;
    setQuickError("");
    setQuickMatches([]);
    setQuickBusy(true);
    try {
      const qClean = rawQ.replace(/[\s\-()]/g, "");
      const isPhoneLike = !/[A-Za-z]/.test(qClean) && /^(\+?251|0)?[79]\d{8}$/.test(qClean);
      const payload = isPhoneLike ? { query: rawQ } : { query: rawQ, reference: rawQ };

      let res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/track`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      let json = await res.json().catch(() => ({}));

      if (!res.ok && !isPhoneLike && res.status === 400) {
        const refRes = await fetch(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.VIP_TICKETS}/reference/${encodeURIComponent(rawQ)}`,
          { cache: "no-store" }
        );
        const refJson = await refRes.json().catch(() => ({}));
        if (refRes.ok && refJson?.data) {
          res = refRes;
          json = refJson;
        }
      }

      if (!res.ok) throw new Error(json?.error || "No matching ticket found.");
      const matches = Array.isArray(json.matches) && json.matches.length > 0 ? json.matches : [json.data];
      matches.forEach(upsertSavedPass);
      if (isPhoneLike) {
        try {
          localStorage.setItem("vip_tracked_phone", rawQ);
        } catch {}
        setTrackedPhone(rawQ);
      }
      setQuickMatches(matches);
      if (matches.length === 1) setModalTicket(matches[0]);
    } catch (err) {
      setQuickError(err.message);
    } finally {
      setQuickBusy(false);
    }
  };

  const headerTitle = step === 1 ? t.title : step === 2 ? t.applicationForm : step === 3 ? t.processingPayment : t.paymentSuccess;
  const headerSubtitle = step === 1 ? t.selectServices : step === 2 ? t.formSubtitle : step === 3 ? t.confirmingPaymentDesc : t.ticketIssued;

  return (
    <div
      className={`min-h-screen flex flex-col overflow-x-hidden ${
        isDark ? "bg-[#0F1419] text-white" : "bg-[#F9FAFB] text-[#172033]"
      }`}
    >
      {/* 1:1 Flutter Splash Screen on startup */}
      {showSplash && (
        <VipSplashScreen language={language} onFinish={() => setShowSplash(false)} />
      )}

      {/* 1:1 Flutter MesobHeader (mesob_header.dart) */}
      <header
        className="sticky top-0 z-40 shadow-[0_4px_12px_rgba(0,0,0,0.2)] text-white"
        style={{
          background: "linear-gradient(90deg, #24458F 0%, #1E3A7A 45%, #8B7355 72%, #D9A520 100%)",
        }}
      >
        <div className="mx-auto max-w-3xl px-3 sm:px-[14px] py-[10px] flex items-center gap-2 sm:gap-[10px]">
          <img
            src="/icons/splash_emblem.png"
            alt="Hawassa MESOB"
            className="w-10 h-10 sm:w-12 sm:h-12 shrink-0 rounded-full object-cover animate-[spin_8s_linear_infinite]"
          />

          <div className="min-w-0 flex-1">
            <p className="text-[14px] sm:text-[15px] font-extrabold tracking-[0.2px] text-white truncate">
              {t.centerName}
            </p>
            <div className="mt-0.5 flex items-center">
              <span className="inline-block rounded-[20px] bg-[#CB9D2A] text-[#0F172A] px-[7px] py-[2px] text-[9.5px] font-black tracking-[0.6px]">
                {t.vipFastTrack}
              </span>
            </div>
          </div>

          {/* Circular Sun / Moon button matching mesob_header.dart */}
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label="Toggle theme"
            className={`w-[34px] h-[34px] shrink-0 rounded-full flex items-center justify-center shadow-[0_2px_4px_rgba(0,0,0,0.2)] transition-transform active:scale-95 ${
              isDark ? "bg-[#374151] text-white" : "bg-white text-[#172033]"
            }`}
          >
            {isDark ? (
              <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M6.76 4.84l-1.8-1.79-1.41 1.41 1.79 1.79 1.42-1.41zM4 10.5H1v2h3v-2zm9-9.95h-2V3.5h2V.55zm7.45 3.91l-1.41-1.41-1.79 1.79 1.41 1.41 1.79-1.79zm-3.21 13.7l1.79 1.8 1.41-1.41-1.8-1.79-1.4 1.4zM20 10.5v2h3v-2h-3zm-8-5c-3.31 0-6 2.69-6 6s2.69 6 6 6 6-2.69 6-6-2.69-6-6-6zm-1 16.95h2V19.5h-2v2.95zm-7.45-3.91l1.41 1.41 1.79-1.8-1.41-1.41-1.79 1.8z" />
              </svg>
            ) : (
              <svg className="w-[18px] h-[18px]" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12.34 2.02C6.59 1.82 2 6.42 2 12c0 5.52 4.48 10 10 10 3.71 0 6.93-2.02 8.66-5.02-7.51-.25-12.09-8.43-8.32-14.96z" />
              </svg>
            )}
          </button>

          {/* Language Pill matching mesob_header.dart */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setLangMenuOpen((v) => !v)}
              className={`rounded-full px-[11px] py-[7px] shadow-[0_2px_4px_rgba(0,0,0,0.18)] flex items-center gap-1 text-[12px] font-extrabold ${
                isDark ? "bg-[#374151] text-white" : "bg-white text-[#172033]"
              }`}
            >
              <svg className={`w-[15px] h-[15px] ${isDark ? "text-[#E6CA65]" : "text-[#294491]"}`} fill="currentColor" viewBox="0 0 24 24">
                <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z" />
              </svg>
              <span>{t.shortLabel}</span>
              <svg className="w-4 h-4 opacity-75" fill="currentColor" viewBox="0 0 24 24">
                <path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z" />
              </svg>
            </button>

            {langMenuOpen && (
              <div
                className={`absolute right-0 mt-1.5 w-40 rounded-[14px] shadow-xl py-1.5 z-50 border ${
                  isDark ? "bg-[#1E293B] border-[#334155] text-white" : "bg-white border-[#E2E8F0] text-[#172033]"
                }`}
              >
                {[
                  { key: "English", label: "English", code: "EN" },
                  { key: "Amharic", label: "አማርኛ", code: "አማ" },
                  { key: "Sidama", label: "Sidaamu Afoo", code: "SID" },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => {
                      setLanguage(opt.key);
                      setLangMenuOpen(false);
                      window.dispatchEvent(new CustomEvent("languageChange", { detail: opt.key }));
                    }}
                    className="w-full px-3.5 py-2 text-xs font-bold flex items-center gap-2.5 hover:bg-black/5 dark:hover:bg-white/5"
                  >
                    <span className={`font-black ${language === opt.key ? "text-[#CB9D2A]" : ""}`}>{opt.code}</span>
                    <span className="flex-1 text-left">{opt.label}</span>
                    {language === opt.key && <span className="text-[#CB9D2A]">✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close VIP Ticket Service"
              title="Close"
              className="w-[34px] h-[34px] shrink-0 rounded-full bg-black/20 hover:bg-black/35 text-white flex items-center justify-center font-bold transition-colors"
            >
              ✕
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 mx-auto w-full max-w-3xl pb-[82px]">
        {/* ================= TAB 0: BOOK VIP ================= */}
        {activeTab === 0 && (
          <div>
            {/* 1:1 Flutter _VipBannerAndStepper */}
            <div
              className="relative overflow-hidden shadow-[0_4px_10px_rgba(0,0,0,0.16)] px-4 py-3.5 text-white"
              style={{
                background: "linear-gradient(135deg, #294491 0%, #1E293B 52%, #CB9D2A 100%)",
              }}
            >
              <img
                src="/icons/hawassa_mesob_circle_logo.png"
                alt=""
                aria-hidden="true"
                className="pointer-events-none select-none absolute -right-6 -top-4 w-[150px] h-[150px] opacity-[0.09] object-contain"
              />
              <div className="relative z-10">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="text-[20px] font-black tracking-[-0.2px] truncate">{headerTitle}</h1>
                  {availability && (
                    <div className="shrink-0 inline-flex items-center gap-1.5 rounded-full bg-black/25 border border-white/20 px-2.5 py-1 text-[10.5px] font-bold">
                      <span className={`w-[7px] h-[7px] rounded-full ${availability.acceptingCustomers ? "bg-[#34D399]" : "bg-[#EF4444]"}`} />
                      <span>
                        {availability.placesRemaining} {t.placesRemaining}
                      </span>
                    </div>
                  )}
                </div>
                <p className="mt-1 text-[12.5px] text-white/85 line-clamp-2">{headerSubtitle}</p>

                {/* Stepper Pills matching vip_booking_screen.dart (zero-scroll responsive grid so text never overlaps a scrollbar) */}
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {[
                    { num: 1, label: t.step1Label, active: step === 1, completed: step > 1, enabled: step !== 4, badge: selectedServices.length },
                    { num: 2, label: t.step2Label, active: step === 2, completed: step > 2, enabled: step !== 4 && selectedServices.length > 0 && isServiceOpen, badge: 0 },
                    { num: 3, label: t.step3Label, active: step >= 3, completed: step === 4, enabled: step >= 3, badge: 0 },
                  ].map((s) => (
                    <button
                      key={s.num}
                      type="button"
                      disabled={!s.enabled}
                      onClick={() => s.enabled && s.num <= 2 && setStep(s.num)}
                      className={`min-w-0 w-full inline-flex items-center justify-center gap-1.5 rounded-[10px] px-2 py-1.5 transition-opacity ${
                        !s.enabled ? "opacity-45 cursor-not-allowed" : ""
                      } ${s.active ? "bg-white text-[#0F172A]" : "bg-white/14 text-white"}`}
                    >
                      <span
                        className={`w-[18px] h-[18px] shrink-0 rounded-full flex items-center justify-center text-[10px] font-black ${
                          s.completed
                            ? "bg-[#10B981] text-white"
                            : s.active
                              ? "bg-[#CB9D2A] text-[#0F172A]"
                              : "bg-white/30 text-white"
                        }`}
                      >
                        {s.completed ? "✓" : s.num}
                      </span>
                      <span className={`text-[11px] sm:text-[12px] truncate ${s.active ? "font-extrabold" : "font-semibold"}`}>{s.label}</span>
                      {s.badge > 0 && (
                        <span className="shrink-0 rounded-full bg-[#CB9D2A] text-[#0F172A] px-1.5 text-[10px] font-black">
                          {s.badge}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Subtle Schedule Closed Notice ONLY when closed/paused (clickable to open localized explanation popup) */}
            {availability && !availability.acceptingCustomers && (
              <button
                type="button"
                onClick={openUnavailableModal}
                className="mx-4 mt-3 w-[calc(100%-2rem)] text-left rounded-[14px] border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold text-[#EF4444]"
              >
                <span>
                  {getLocalizedUnavailableInfo(availability, language)?.title || availability.reason || t.closedStatus}{" "}
                  {serverDisplayClock ? `• ${serverDisplayClock}` : ""}
                </span>
                <span className="shrink-0 underline font-extrabold">?</span>
              </button>
            )}

            {/* Install App Banner shown in browser ONLY when not installed as standalone PWA */}
            {!isInstalled && step === 1 && (
              <div
                className={`mx-4 mt-3 rounded-[16px] border border-[#CB9D2A]/50 px-3.5 py-2.5 flex items-center justify-between gap-2.5 ${
                  isDark ? "bg-[#1E293B]" : "bg-white shadow-xs"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <img src="/icons/vip-192.png?v=4" alt="VIP Icon" className="w-9 h-9 rounded-xl shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{t.installVipAppLabel || "Install VIP App"}</p>
                    <p className={`text-[10.5px] truncate ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
                      {t.appTitle}
                    </p>
                  </div>
                </div>
                <div className="shrink-0">
                  <InstallAppButton variant="vip" compact label={t.installVipAppLabel || "Install VIP App"} appName="Hawassa MESOB VIP Ticket" />
                </div>
              </div>
            )}

            {/* STEP 1: Royal Blue Pill Search Bar + 2-column Institution Cards */}
            {step === 1 && (
              <div className={`px-4 pt-4 ${selectedServices.length > 0 ? "pb-32" : "pb-6"} space-y-4`}>
                {/* Royal Blue Pill Search Bar */}
                <div className="rounded-full bg-[#294491] shadow-[0_4px_12px_rgba(41,68,145,0.22)] flex items-center px-5 py-3 gap-3">
                  <svg className="w-5 h-5 text-white shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    enterKeyHint="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    className="w-full bg-transparent text-white placeholder:text-white/80 text-[14px] font-medium focus:outline-none"
                  />
                  {searchQuery && (
                    <button type="button" onClick={() => setSearchQuery("")} className="text-white/75 text-sm font-bold">
                      ✕
                    </button>
                  )}
                </div>

                {/* Search Results: Matching Services */}
                {trimmedSearch && matchedServices.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[#CB9D2A] text-base">⚡</span>
                      <h2 className="text-[16px] font-extrabold">{t.matchingServices}</h2>
                      <span className="rounded-full bg-[#CB9D2A] text-[#0F172A] px-2 py-0.5 text-[11px] font-black">
                        {matchedServices.length}
                      </span>
                    </div>
                    {matchedServices.map((srv) => {
                      const picked = selectedServices.some((s) => s.id === srv.id);
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => toggleServiceSelection(srv, null)}
                          className={`w-full text-left rounded-[16px] p-3.5 border-[1.6px] flex items-center justify-between gap-3 ${
                            picked
                              ? "border-[#CB9D2A] bg-[#CB9D2A]/12"
                              : isDark
                                ? "border-[#334155] bg-[#1E293B]"
                                : "border-[#E2E8F0] bg-white"
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-sm truncate">
                              {resolveLocalizedValue(srv.title, language) || resolveLocalizedValue(srv.name, language)}
                            </p>
                            <p className="text-xs text-[#CB9D2A] font-semibold mt-0.5 truncate">
                              {resolveLocalizedValue(srv.institutionName, language)}
                            </p>
                          </div>
                          <span
                            className={`shrink-0 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                              picked
                                ? "bg-[#CB9D2A] text-[#0F172A]"
                                : isDark
                                  ? "bg-white/10 text-white"
                                  : "bg-[#F1F5F9] text-[#172033]"
                            }`}
                          >
                            {picked ? `✓ ${t.selectedForVIP}` : t.selectForVIP}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {trimmedSearch && filteredInstitutions.length > 0 && (
                  <div className="flex items-center gap-2 pt-1">
                    <h2 className="text-[16px] font-extrabold">{t.matchingInstitutions}</h2>
                    <span className="rounded-full bg-[#294491] text-white px-2 py-0.5 text-[11px] font-black">
                      {filteredInstitutions.length}
                    </span>
                  </div>
                )}

                {/* Institution 2-col (3-col on wide) Grid matching institution_card.dart */}
                {instLoading && institutions.length === 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {Array.from({ length: 6 }).map((_, i) => (
                      <div
                        key={i}
                        className={`rounded-[20px] p-4 aspect-[0.92] flex flex-col items-center justify-center gap-3 border animate-pulse ${
                          isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
                        }`}
                      >
                        <div className={`w-16 h-16 rounded-[16px] ${isDark ? "bg-[#334155]" : "bg-[#F1F5F9]"}`} />
                        <div className={`h-3 w-24 rounded ${isDark ? "bg-[#334155]" : "bg-[#F1F5F9]"}`} />
                      </div>
                    ))}
                  </div>
                ) : instError && institutions.length === 0 ? (
                  <div className="py-10 text-center space-y-3">
                    <p className={`text-sm ${isDark ? "text-white/70" : "text-[#172033]"}`}>{t.loadError}</p>
                    <button
                      type="button"
                      onClick={fetchInstitutions}
                      className="rounded-[12px] bg-[#CB9D2A] text-[#0F172A] font-extrabold px-5 py-2.5 text-sm"
                    >
                      {t.tryAgain}
                    </button>
                  </div>
                ) : trimmedSearch && matchedServices.length === 0 && filteredInstitutions.length === 0 ? (
                  <div
                    className={`rounded-[20px] p-7 text-center border space-y-3 ${
                      isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
                    }`}
                  >
                    <p className="text-[15px] font-bold">
                      {t.noSearchResults} &ldquo;{searchQuery}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="rounded-[12px] bg-[#294491] text-white font-bold px-4 py-2 text-xs"
                    >
                      {t.clearSearch}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {filteredInstitutions.map((inst, idx) => {
                      const bg = isDark
                        ? DARK_CARD_COLORS[idx % DARK_CARD_COLORS.length]
                        : (inst.bgColor || LIGHT_CARD_COLORS[idx % LIGHT_CARD_COLORS.length]);
                      const name = resolveLocalizedValue(inst.name, language) || inst.code;
                      const logoSrc = getLogoSrc(inst.icon || inst.logo);
                      const countInInst = (inst.services || []).filter((s) =>
                        selectedServices.some((sel) => sel.id === s.id)
                      ).length;
                      const totalSvc = (inst.services || []).length || inst.serviceCount || 0;

                      return (
                        <button
                          key={inst.id}
                          type="button"
                          onClick={() => {
                            if (!isServiceOpen) {
                              openUnavailableModal();
                              return;
                            }
                            setActiveInstitution(inst);
                          }}
                          style={{ backgroundColor: bg }}
                          className={`relative rounded-[20px] p-3.5 min-h-[168px] flex flex-col items-center justify-center text-center shadow-sm active:scale-[0.98] transition-transform border ${
                            !isServiceOpen ? "opacity-65" : ""
                          } ${
                            countInInst > 0
                              ? "border-[#CB9D2A] border-[2.2px]"
                              : isDark
                                ? "border-white/14"
                                : "border-black/7"
                          }`}
                        >
                          {countInInst > 0 && (
                            <span className="absolute top-2.5 right-2.5 rounded-full bg-[#CB9D2A] text-[#0F172A] px-2 py-0.5 text-[11px] font-black shadow-xs">
                              ✓ {countInInst}
                            </span>
                          )}

                          {/* Centered White 68x68 Logo Frame matching institution_card.dart */}
                          <div className="w-[68px] h-[68px] rounded-[16px] bg-white p-2 shadow-[0_3px_8px_rgba(0,0,0,0.1)] flex items-center justify-center overflow-hidden">
                            {logoSrc ? (
                              <img src={logoSrc} alt="" className="w-full h-full object-contain" />
                            ) : (
                              <span className="font-black text-base text-[#294491]">{(name || "M").slice(0, 2)}</span>
                            )}
                          </div>

                          <p className="mt-3 text-[13.5px] font-extrabold leading-[1.25] line-clamp-2">
                            {name}
                          </p>

                          <span
                            className={`mt-1.5 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                              isDark ? "bg-white/12 text-white/80" : "bg-black/6 text-[#64748B]"
                            }`}
                          >
                            {totalSvc} {totalSvc === 1 ? "VIP service" : "VIP services"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Floating _SelectedServicesBar matching vip_booking_screen.dart */}
                {selectedServices.length > 0 && (
                  <div className="fixed left-3.5 right-3.5 bottom-[76px] z-30 mx-auto max-w-3xl">
                    <div
                      className={`rounded-[20px] p-3.5 border-[1.8px] border-[#CB9D2A]/75 shadow-[0_10px_28px_rgba(0,0,0,0.35)] ${
                        isDark ? "bg-[#1E293B]" : "bg-white"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCartExpanded((v) => !v)}
                        className="w-full flex items-center gap-2"
                      >
                        <span className="text-[13.5px] font-extrabold">{t.selectedServices}</span>
                        <span className="rounded-full bg-[#CB9D2A] text-[#0F172A] px-2 py-0.5 text-[11.5px] font-black">
                          {selectedServices.length}
                        </span>
                        <span className="flex-1" />
                        <span className="text-[13px] font-black text-[#CB9D2A]">1,000 {t.currency}</span>
                        <span className="text-[#CB9D2A] text-sm">{cartExpanded ? "▾" : "▴"}</span>
                      </button>

                      {cartExpanded && (
                        <div className="mt-2.5 pt-2.5 border-t border-black/10 dark:border-white/10 max-h-36 overflow-y-auto space-y-1.5">
                          {selectedServices.map((s) => (
                            <div key={s.id} className="flex items-center gap-2 text-[12.5px]">
                              <span className="text-[#CB9D2A] font-black">✓</span>
                              <span className="flex-1 font-semibold truncate">{resolveLocalizedValue(s.title, language)}</span>
                              <button
                                type="button"
                                onClick={() => toggleServiceSelection(s, null)}
                                className="text-[#64748B] px-1"
                              >
                                ✕
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={!isServiceOpen}
                        onClick={() => setStep(2)}
                        style={{ background: "linear-gradient(45deg, #B8860B, #CB9D2A, #E6CA65)" }}
                        className="mt-2.5 w-full rounded-[13px] text-[#0F172A] font-black py-3 text-[14px] flex items-center justify-center gap-2 disabled:opacity-50"
                      >
                        <svg className="w-[18px] h-[18px]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                        </svg>
                        <span>{isServiceOpen ? t.proceedToForm : t.closedStatus}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* STEP 2: Form matching _buildStep2Form */}
            {step === 2 && (
              <div className="px-4 pt-4 pb-8 space-y-4">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className={`rounded-[12px] border px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${
                      isDark ? "border-[#334155] text-white" : "border-[#E2E8F0] text-[#172033]"
                    }`}
                  >
                    <span>←</span>
                    <span>{t.backToServices}</span>
                  </button>
                  <span className={`text-[12.5px] font-bold ${isDark ? "text-white/60" : "text-[#64748B]"}`}>
                    {selectedServices.length} {t.servicesSelected}
                  </span>
                </div>

                {/* Selected Services Collapsible Card */}
                <div
                  className={`rounded-[20px] p-4 border shadow-xs ${
                    isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-[15.5px] font-extrabold">{t.selectedServices}</span>
                      <span className="rounded-full bg-[#CB9D2A] text-[#0F172A] px-2 py-0.5 text-xs font-black">
                        {selectedServices.length}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setServicesMinimized((v) => !v)}
                      className="text-xs font-bold text-[#CB9D2A]"
                    >
                      {servicesMinimized ? `${t.expand} ▾` : `${t.minimize} ▴`}
                    </button>
                  </div>

                  {!servicesMinimized && (
                    <div className="mt-3 pt-3 border-t border-black/10 dark:border-white/10 space-y-2">
                      {selectedServices.map((srv) => (
                        <div
                          key={srv.id}
                          className={`rounded-[12px] border px-3 py-2.5 flex items-center gap-2.5 ${
                            isDark ? "bg-[#0F172A]/70 border-[#334155]" : "bg-[#F1F5F9] border-[#E2E8F0]"
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-[#CB9D2A]/20 text-[#CB9D2A] flex items-center justify-center text-xs font-black">
                            ✓
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-[13px] font-bold truncate">{resolveLocalizedValue(srv.title, language)}</p>
                            {srv.institutionName && (
                              <p className="text-[11px] font-semibold text-[#CB9D2A] truncate">
                                {resolveLocalizedValue(srv.institutionName, language)}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = selectedServices.filter((s) => s.id !== srv.id);
                              setSelectedServices(next);
                              if (next.length === 0) setStep(1);
                            }}
                            className="text-[#64748B] text-xs px-1"
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Applicant Form Card */}
                <form onSubmit={handleSubmitAndPay} className="space-y-4">
                  <div
                    className={`rounded-[22px] p-[18px] border shadow-xs space-y-3.5 ${
                      isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
                    }`}
                  >
                    <div className="flex items-center gap-3 pb-3 border-b border-black/10 dark:border-white/10">
                      <div className="w-[42px] h-[42px] rounded-[12px] bg-[#CB9D2A]/15 text-[#CB9D2A] flex items-center justify-center shrink-0">
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <div>
                        <h2 className="text-[17px] font-extrabold">{t.applicantDetails}</h2>
                        <p className={`text-[12px] ${isDark ? "text-white/60" : "text-[#64748B]"}`}>{t.applicantDetailsDesc}</p>
                      </div>
                    </div>

                    {submitError && (
                      <div className="rounded-[12px] bg-[#EF4444]/12 border border-[#EF4444]/40 p-3 text-xs font-semibold text-[#EF4444]">
                        {submitError}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-bold mb-1">{t.citizenName} *</label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={citizenName}
                        onChange={(e) => setCitizenName(e.target.value)}
                        placeholder={t.citizenNamePlaceholder}
                        className={`w-full rounded-[12px] border px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none ${
                          isDark ? "bg-[#0F172A] border-[#334155] text-white" : "bg-[#F8FAFC] border-[#E2E8F0]"
                        }`}
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1">{t.citizenPhone} *</label>
                      <input
                        type="tel"
                        required
                        value={citizenPhone}
                        onChange={(e) => setCitizenPhone(e.target.value)}
                        placeholder={t.citizenPhonePlaceholder}
                        className={`w-full rounded-[12px] border px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none ${
                          isDark ? "bg-[#0F172A] border-[#334155] text-white" : "bg-[#F8FAFC] border-[#E2E8F0]"
                        }`}
                      />
                      <p className={`text-[11px] mt-1 ${isDark ? "text-white/50" : "text-[#64748B]"}`}>{t.phoneHelper}</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1">{t.citizenEmail} *</label>
                      <input
                        type="email"
                        required
                        value={citizenEmail}
                        onChange={(e) => setCitizenEmail(e.target.value)}
                        placeholder={t.citizenEmailPlaceholder}
                        className={`w-full rounded-[12px] border px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none ${
                          isDark ? "bg-[#0F172A] border-[#334155] text-white" : "bg-[#F8FAFC] border-[#E2E8F0]"
                        }`}
                      />
                      <p className={`text-[11px] mt-1 ${isDark ? "text-white/50" : "text-[#64748B]"}`}>{t.emailHelper}</p>
                    </div>

                    <div>
                      <label className="block text-xs font-bold mb-1">{t.purpose}</label>
                      <textarea
                        rows={3}
                        value={purpose}
                        onChange={(e) => setPurpose(e.target.value)}
                        placeholder={t.purposePlaceholder}
                        className={`w-full rounded-[12px] border px-3.5 py-2.5 text-sm focus:border-[#CB9D2A] focus:outline-none ${
                          isDark ? "bg-[#0F172A] border-[#334155] text-white" : "bg-[#F8FAFC] border-[#E2E8F0]"
                        }`}
                      />
                    </div>
                  </div>

                  {/* Dark VIP Priority Pass Summary Card matching vip_booking_screen.dart */}
                  <div
                    className="rounded-[22px] p-5 border-[1.8px] border-[#CB9D2A]/45 text-white shadow-lg space-y-3"
                    style={{ background: "linear-gradient(135deg, #1E293B 0%, #0F172A 100%)" }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11.5px] font-black tracking-[1.4px] text-[#E6CA65]">{t.vipPriorityPass}</span>
                      <span className="rounded-full bg-[#10B981]/20 border border-[#10B981]/45 px-2.5 py-0.5 text-[10px] font-black text-[#34D399]">
                        {t.fastTrackBadge}
                      </span>
                    </div>
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="text-[10.5px] font-bold text-white/55">{t.vipFee.toUpperCase()}</p>
                        <p className="text-[30px] font-black leading-none mt-1">
                          1,000 <span className="text-[14px] font-extrabold text-[#E6CA65]">{t.currency}</span>
                        </p>
                      </div>
                      <p className="text-[11.5px] text-white/70 text-right max-w-[180px]">{t.allServicesCovered}</p>
                    </div>
                    <div className="border-t border-white/12 pt-3 space-y-1.5 text-xs text-white/85">
                      <p><span className="text-[#CB9D2A] font-black mr-1.5">✓</span>{t.priorityQueueAccess}</p>
                      <p><span className="text-[#CB9D2A] font-black mr-1.5">✓</span>{t.dedicatedReception}</p>
                      <p><span className="text-[#CB9D2A] font-black mr-1.5">✓</span>{t.digitalQrPass}</p>
                    </div>
                  </div>

                  {/* Gold Gradient Submit Button */}
                  <button
                    type="submit"
                    disabled={submitBusy || !isServiceOpen}
                    style={{ background: "linear-gradient(45deg, #B8860B, #CB9D2A, #E6CA65)" }}
                    className="w-full rounded-[16px] py-4 text-[#0F172A] font-black text-[15.5px] shadow-[0_6px_16px_rgba(203,157,42,0.35)] flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <span>
                      {submitBusy ? t.processingPayment : `${t.submitApplication} (1,000 ${t.currency})`}
                    </span>
                    {!submitBusy && <span>→</span>}
                  </button>
                </form>
              </div>
            )}

            {/* STEP 3: Payment Verification */}
            {step === 3 && (
              <div className="px-4 py-10 flex justify-center">
                <div
                  className={`w-full max-w-[420px] rounded-[24px] p-7 border text-center space-y-4 shadow-xl ${
                    isDark ? "bg-[#1E293B] border-[#334155]" : "bg-white border-[#E2E8F0]"
                  }`}
                >
                  <div className="mx-auto w-[58px] h-[58px] animate-spin rounded-full border-4 border-[#CB9D2A] border-t-transparent" />
                  <h2 className="text-[20px] font-black">{t.processingPayment}</h2>
                  <p className={`text-[13.5px] ${isDark ? "text-white/70" : "text-[#64748B]"}`}>
                    {paymentChecking ? t.confirmingPaymentDesc : paymentError}
                  </p>
                  <button
                    type="button"
                    onClick={handleBackToHome}
                    className="text-xs font-bold text-[#CB9D2A] underline"
                  >
                    {t.done}
                  </button>
                </div>
              </div>
            )}

            {/* STEP 4: Success + Physical Ticket Pass Card matching _buildStep4Success */}
            {step === 4 && activePass && (
              <div className="px-4 pt-5 pb-10 space-y-4">
                <div className="flex flex-col items-center text-center">
                  <div
                    className="w-[54px] h-[54px] rounded-full flex items-center justify-center text-[#0F172A] shadow-[0_4px_16px_rgba(203,157,42,0.35)]"
                    style={{ background: "linear-gradient(45deg, #B8860B, #CB9D2A, #E6CA65)" }}
                  >
                    <svg className="w-7 h-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                  <h2 className="mt-2.5 text-[22px] font-black">{t.paymentSuccess}</h2>
                  <p className={`mt-1 text-[13.5px] ${isDark ? "text-white/60" : "text-[#64748B]"}`}>{t.ticketIssued}</p>
                </div>

                <VipPassCard
                  ticket={activePass}
                  language={language}
                  isDarkMode={isDark}
                  fallbackCitizenName={citizenName}
                />

                <div className="max-w-[370px] mx-auto pt-2">
                  <button
                    type="button"
                    onClick={handleBackToHome}
                    style={{ background: "linear-gradient(45deg, #B8860B, #CB9D2A, #E6CA65)" }}
                    className="w-full rounded-[14px] py-3.5 text-[#0F172A] font-black text-[15px] flex items-center justify-center gap-2 shadow-md"
                  >
                    <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
                    </svg>
                    <span>{t.done}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 1: MY PASSES ================= */}
        {activeTab === 1 && (
          <MyPassesTab
            language={language}
            isDark={isDark}
            savedPasses={savedPasses}
            trackedPhone={trackedPhone}
            onOpenPass={(pass) => setModalTicket(pass)}
            quickQuery={quickQuery}
            setQuickQuery={setQuickQuery}
            quickBusy={quickBusy}
            quickError={quickError}
            quickMatches={quickMatches}
            onQuickTrack={handleQuickTrack}
          />
        )}

        {/* ================= TAB 2: LIVE QUEUE ================= */}
        {activeTab === 2 && (
          <LiveQueueTab
            language={language}
            isDark={isDark}
            availability={availability}
            dashboardData={dashboardData}
            loading={false}
            error={dashboardError}
            onRefresh={fetchLiveState}
          />
        )}
      </main>

      {/* 1:1 Flutter Material 3 Bottom NavigationBar (home_shell.dart height: 66) */}
      <nav
        aria-label="VIP Navigation"
        className={`fixed bottom-0 left-0 right-0 z-40 border-t ${
          isDark ? "bg-[#0F172A] border-[#334155]" : "bg-white border-[#E2E8F0]"
        }`}
      >
        <div className="mx-auto max-w-3xl h-[66px] grid grid-cols-3">
          {/* Tab 0: Book VIP */}
          <button
            type="button"
            onClick={() => setActiveTab(0)}
            className="flex flex-col items-center justify-center gap-1"
          >
            <span
              className={`px-5 py-1 rounded-full flex items-center justify-center transition-colors ${
                activeTab === 0 ? "bg-[#CB9D2A]/22" : ""
              }`}
            >
              <svg
                className={`w-6 h-6 ${activeTab === 0 ? "text-[#CB9D2A]" : isDark ? "text-white/65" : "text-[#64748B]"}`}
                fill={activeTab === 0 ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth={activeTab === 0 ? 0 : 1.9}
                viewBox="0 0 24 24"
              >
                <path d="M22 10V6c0-1.1-.9-2-2-2H4c-1.1 0-1.99.9-1.99 2v4c1.1 0 1.99.9 1.99 2s-.89 2-2 2v4c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2v-4c-1.1 0-2-.9-2-2s.9-2 2-2zm-9 7.5h-2v-2h2v2zm0-4.5h-2v-2h2v2zm0-4.5h-2v-2h2v2z" />
              </svg>
            </span>
            <span
              className={`text-[12px] ${
                activeTab === 0
                  ? "font-extrabold text-[#CB9D2A]"
                  : isDark
                    ? "font-semibold text-white/75"
                    : "font-semibold text-[#64748B]"
              }`}
            >
              {t.tabBookVip}
            </span>
          </button>

          {/* Tab 1: My Passes with Badge */}
          <button
            type="button"
            onClick={() => setActiveTab(1)}
            className="flex flex-col items-center justify-center gap-1"
          >
            <span
              className={`relative px-5 py-1 rounded-full flex items-center justify-center transition-colors ${
                activeTab === 1 ? "bg-[#CB9D2A]/22" : ""
              }`}
            >
              <svg
                className={`w-6 h-6 ${activeTab === 1 ? "text-[#CB9D2A]" : isDark ? "text-white/65" : "text-[#64748B]"}`}
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M3 11h8V3H3v8zm2-6h4v4H5V5zm8-2v8h8V3h-8zm6 6h-4V5h4v4zM3 21h8v-8H3v8zm2-6h4v4H5v-4zm13 0h-2v2h2v2h-2v2h2v-2h2v2h2v-2h-2v-2h2v-2h-2v-2h-2v2zm-4 0v2h2v-2h-2zm2 4h-2v2h2v-2z" />
              </svg>
              {savedPasses.length > 0 && (
                <span className="absolute -top-0.5 right-2.5 min-w-[16px] h-4 rounded-full bg-[#CB9D2A] text-[#0F172A] px-1 text-[10px] font-black flex items-center justify-center">
                  {savedPasses.length}
                </span>
              )}
            </span>
            <span
              className={`text-[12px] ${
                activeTab === 1
                  ? "font-extrabold text-[#CB9D2A]"
                  : isDark
                    ? "font-semibold text-white/75"
                    : "font-semibold text-[#64748B]"
              }`}
            >
              {t.tabMyPasses}
            </span>
          </button>

          {/* Tab 2: Live Queue */}
          <button
            type="button"
            onClick={() => setActiveTab(2)}
            className="flex flex-col items-center justify-center gap-1"
          >
            <span
              className={`px-5 py-1 rounded-full flex items-center justify-center transition-colors ${
                activeTab === 2 ? "bg-[#CB9D2A]/22" : ""
              }`}
            >
              <svg
                className={`w-6 h-6 ${activeTab === 2 ? "text-[#CB9D2A]" : isDark ? "text-white/65" : "text-[#64748B]"}`}
                fill="currentColor"
                viewBox="0 0 24 24"
              >
                <path d="M21 6h-7.59l3.29-3.29L16 2l-4 4-4-4-.71.71L10.59 6H3c-1.1 0-2 .89-2 2v12c0 1.1.9 2 2 2h18c1.1 0 2-.9 2-2V8c0-1.11-.89-2-2-2zm0 14H3V8h18v12zM9 10v8l7-4z" />
              </svg>
            </span>
            <span
              className={`text-[12px] ${
                activeTab === 2
                  ? "font-extrabold text-[#CB9D2A]"
                  : isDark
                    ? "font-semibold text-white/75"
                    : "font-semibold text-[#64748B]"
              }`}
            >
              {t.tabLiveQueue}
            </span>
          </button>
        </div>
      </nav>

      {/* Institution Services Sheet Drawer */}
      <InstitutionServicesDrawer
        institution={activeInstitution}
        language={language}
        isDark={isDark}
        selectedServices={selectedServices}
        onToggleService={toggleServiceSelection}
        onClose={() => setActiveInstitution(null)}
        onProceed={() => {
          if (selectedServices.length > 0 && isServiceOpen) setStep(2);
        }}
      />

      {/* Full Pass Detail Sheet Modal matching my_passes_screen.dart */}
      {modalTicket && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalTicket(null)}
        >
          <div
            className={`w-full sm:max-w-lg max-h-[90vh] rounded-t-[26px] sm:rounded-[26px] flex flex-col overflow-hidden shadow-2xl ${
              isDark ? "bg-[#0F1419] text-white" : "bg-[#F9FAFB] text-[#172033]"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 pt-3.5 pb-1.5 flex items-center justify-between">
              <span className="font-mono font-black text-[16px]">
                {modalTicket.reference || modalTicket.applicationReference}
              </span>
              <button
                type="button"
                onClick={() => setModalTicket(null)}
                className="p-2 rounded-full hover:bg-black/10 dark:hover:bg-white/10"
                aria-label="Close pass modal"
              >
                ✕
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 pt-2 pb-8">
              <VipPassCard
                ticket={modalTicket}
                language={language}
                isDarkMode={isDark}
                showZoomToolbar={false}
              />
            </div>
          </div>
        </div>
      )}

      {/* Localized Out-of-Hours / Closed / Quota Full Popup */}
      {unavailablePopup && (
        <div
          className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setUnavailablePopup(null)}
        >
          <div
            className={`w-full max-w-sm rounded-[24px] p-5 shadow-2xl border ${
              isDark
                ? "bg-[#1E293B] border-[#EF4444]/45 text-white"
                : "bg-white border-[#EF4444]/30 text-[#0F172A]"
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-12 h-12 rounded-2xl bg-[#EF4444]/15 text-[#EF4444] flex items-center justify-center mx-auto mb-3">
              <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <h3 className="text-center text-base font-black">{unavailablePopup.title}</h3>
            <p className={`mt-2 text-center text-xs leading-relaxed ${isDark ? "text-white/80" : "text-[#475569]"}`}>
              {unavailablePopup.message}
            </p>
            <div className={`mt-3 rounded-xl px-3 py-2 text-center text-[11px] font-bold ${isDark ? "bg-black/25 text-[#E6CA65]" : "bg-[#294491]/8 text-[#294491]"}`}>
              {unavailablePopup.hoursLine}
            </div>
            <button
              type="button"
              onClick={() => setUnavailablePopup(null)}
              className="mt-4 w-full rounded-[14px] bg-[#294491] text-white font-extrabold text-sm py-2.5 shadow-sm active:scale-[0.98]"
            >
              {unavailablePopup.ctaLabel || "Understood"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
