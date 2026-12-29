import { useState } from "react";
import { usePwaInstallPrompt } from "../../utils/pwa";

export default function InstallAppButton({
  label = "Install App",
  installedLabel = "App Installed",
  appName = "Hawassa MESOB VIP Ticket",
  variant = "vip", // "vip" | "admin"
  compact = false,
  className = "",
}) {
  const { canPromptNative, isInstalled, isIOS, triggerInstall } = usePwaInstallPrompt();
  const [showInstructions, setShowInstructions] = useState(false);

  // Hide or display subtle installed badge when already running inside standalone PWA
  if (isInstalled) {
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

  const handleClick = async () => {
    const result = await triggerInstall();
    if (result?.outcome === "instructions_needed") {
      setShowInstructions(true);
    }
  };

  const buttonClasses =
    variant === "admin"
      ? "inline-flex items-center justify-center gap-2 rounded-xl border border-[#294491]/30 bg-[#EEF3FF] hover:bg-[#DFE8FF] text-[#172C60] font-bold px-4 py-2.5 text-xs sm:text-sm shadow-xs transition-all active:scale-[0.98]"
      : compact
        ? "inline-flex items-center justify-center gap-1.5 rounded-full bg-[#CB9D2A] hover:bg-[#b88b20] text-[#0F172A] font-extrabold px-3 py-1.5 text-xs shadow-md transition-all active:scale-95"
        : "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-tr from-[#B8860B] via-[#CB9D2A] to-[#E6CA65] hover:brightness-105 text-[#0F172A] font-extrabold px-4 py-2.5 text-xs sm:text-sm shadow-md transition-all active:scale-[0.98]";

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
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

      {showInstructions && (
        <div
          className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl bg-white dark:bg-[#1E293B] text-slate-900 dark:text-white p-6 shadow-2xl border border-slate-200 dark:border-slate-700"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-[#CB9D2A]/20 text-[#92400E] dark:text-[#E6CA65] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider mb-1">
                  Install App
                </span>
                <h3 id="pwa-install-guide-title" className="text-lg font-extrabold">
                  {appName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-700 dark:hover:text-white"
                aria-label="Close install instructions"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {isIOS ? (
              <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p className="font-medium">
                  To install <strong>{appName}</strong> on your iPhone or iPad:
                </p>
                <ol className="space-y-2.5 rounded-xl bg-slate-50 dark:bg-[#0F172A] p-4 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">1</span>
                    <span>
                      Tap the <strong>Share</strong> icon in Safari&apos;s toolbar.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">2</span>
                    <span>
                      Scroll down and tap <strong>Add to Home Screen</strong>.
                    </span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">3</span>
                    <span>
                      Tap <strong>Add</strong> in the top-right corner to launch as a standalone app.
                    </span>
                  </li>
                </ol>
              </div>
            ) : (
              <div className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p className="font-medium">
                  {canPromptNative
                    ? "Your browser supports app installation."
                    : `Install ${appName} directly from your browser menu:`}
                </p>
                <ol className="space-y-2.5 rounded-xl bg-slate-50 dark:bg-[#0F172A] p-4 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">1</span>
                    <span>Open your browser&apos;s menu (<strong>⋮</strong> or install icon in address bar).</span>
                  </li>
                  <li className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#24458F] text-white font-bold text-xs">2</span>
                    <span>Select <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</span>
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="mt-5 w-full rounded-xl bg-[#24458F] hover:bg-[#1e3a7a] text-white font-bold py-3 text-sm transition-colors"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
