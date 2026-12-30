import { useState } from "react";
import { usePwaInstallPrompt } from "../../utils/pwa";

export default function InstallAppButton({
  label = "Install VIP App",
  installedLabel = "App Installed",
  appName = "Hawassa MESOB VIP",
  variant = "vip", // "vip" | "admin"
  compact = false,
  className = "",
}) {
  const {
    canPromptNative,
    isInstalled,
    justInstalled,
    clearJustInstalled,
    isIOS,
    triggerInstall,
  } = usePwaInstallPrompt();

  const [stepModal, setStepModal] = useState(null); // null | "confirm" | "instructions" | "installed"

  const iconSrc = variant === "admin" ? "/icons/admin-192.png" : "/icons/vip-192.png?v=3";

  // Show installed success notification popup if appinstalled event fired
  const showSuccessPopup = stepModal === "installed" || justInstalled;

  if (isInstalled && !showSuccessPopup) {
    if (compact) return null;
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
          variant === "admin"
            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
            : "bg-emerald-500/20 text-emerald-200 border border-emerald-400/40"
        } ${className}`}
      >
        <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
        <span>{installedLabel}</span>
      </span>
    );
  }

  const handleConfirmInstall = async () => {
    const result = await triggerInstall();
    if (result?.outcome === "accepted") {
      setStepModal("installed");
    } else if (result?.outcome === "instructions_needed") {
      setStepModal("instructions");
    } else {
      setStepModal(null);
    }
  };

  const closeInstalledPopup = () => {
    setStepModal(null);
    clearJustInstalled();
  };

  const buttonClasses =
    variant === "admin"
      ? "inline-flex items-center justify-center gap-2 rounded-xl border border-[#294491]/30 bg-[#EEF3FF] hover:bg-[#DFE8FF] text-[#172C60] font-bold px-4 py-2.5 text-xs sm:text-sm shadow-xs transition-all active:scale-[0.98]"
      : compact
        ? "inline-flex items-center justify-center gap-1.5 rounded-full bg-[#CB9D2A] hover:bg-[#b88b20] text-[#0F172A] font-extrabold px-3 py-1.5 text-xs shadow-md transition-all active:scale-95"
        : "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-tr from-[#B8860B] via-[#CB9D2A] to-[#E6CA65] hover:brightness-105 text-[#0F172A] font-extrabold px-4 py-2.5 text-xs sm:text-sm shadow-md transition-all active:scale-[0.98]";

  return (
    <>
      {!isInstalled && (
        <button
          type="button"
          onClick={() => setStepModal("confirm")}
          className={`${buttonClasses} ${className}`}
          data-testid={`install-pwa-btn-${variant}`}
        >
          <svg
            className="h-4 w-4 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.3}
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
            />
          </svg>
          <span>{label}</span>
        </button>
      )}

      {/* Step 1: Install Confirmation Popup */}
      {stepModal === "confirm" && (
        <div
          className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setStepModal(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white p-6 shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3.5">
              <img
                src={iconSrc}
                alt={appName}
                className="w-14 h-14 rounded-2xl border border-[#CB9D2A]/50 shadow-md shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-[#CB9D2A]/20 text-[#92400E] dark:text-[#E6CA65] px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  Confirm Installation
                </span>
                <h3 className="text-lg font-extrabold mt-0.5 truncate">{appName}</h3>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Install <strong>{appName}</strong> onto your device home screen for instant full-screen launch, faster loading, and live queue notifications.
            </p>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setStepModal(null)}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 py-3 text-sm font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmInstall}
                className="flex-1 rounded-xl bg-gradient-to-tr from-[#B8860B] via-[#CB9D2A] to-[#E6CA65] text-[#0F172A] py-3 text-sm font-black shadow-md"
              >
                Install Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 2: Instructions Modal for iOS / Browsers without native prompt */}
      {stepModal === "instructions" && (
        <div
          className="fixed inset-0 z-[150] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setStepModal(null)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white p-6 shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img src={iconSrc} alt={appName} className="w-11 h-11 rounded-xl shrink-0" />
                <div>
                  <span className="inline-block rounded-full bg-[#CB9D2A]/20 text-[#92400E] dark:text-[#E6CA65] px-2 py-0.5 text-[10px] font-black uppercase">
                    How To Install
                  </span>
                  <h3 className="text-base font-extrabold">{appName}</h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStepModal(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700"
                aria-label="Close instructions"
              >
                ✕
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 rounded-xl bg-slate-50 dark:bg-[#0F172A] p-4 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">1</span>
                  <span>Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">2</span>
                  <span>Tap <strong>Add to Home Screen</strong>.</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">3</span>
                  <span>Tap <strong>Add</strong> in the top-right corner.</span>
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 rounded-xl bg-slate-50 dark:bg-[#0F172A] p-4 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">1</span>
                  <span>Open your browser menu (<strong>⋮</strong> or the address-bar install icon).</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">2</span>
                  <span>Tap <strong>{canPromptNative ? "Install App" : "Add to Home Screen / Install"}</strong> and confirm.</span>
                </li>
              </ol>
            )}

            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={() => setStepModal(null)}
                className="flex-1 rounded-xl border border-slate-300 dark:border-slate-600 py-2.5 text-sm font-bold"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => setStepModal("installed")}
                className="flex-1 rounded-xl bg-[#24458F] hover:bg-[#1e3a7a] text-white font-bold py-2.5 text-sm"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Step 3: Installed Success Notification Popup */}
      {showSuccessPopup && (
        <div
          className="fixed inset-0 z-[160] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={closeInstalledPopup}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white p-6 shadow-2xl border-2 border-emerald-400 text-center space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto w-14 h-14 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg">
              <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 className="text-lg font-extrabold">{appName} Installed!</h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              The app has been installed. You can now launch it directly from your phone home screen.
            </p>
            <button
              type="button"
              onClick={closeInstalledPopup}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 text-sm"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
}
