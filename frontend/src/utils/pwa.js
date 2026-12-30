import { useEffect, useState } from "react";

const PWA_CONFIGS = {
  vip: {
    manifestHref: "/vip-manifest.json?v=4",
    swPath: "/vip/sw.js",
    swScope: "/vip",
    themeColor: "#24458F",
    appleTitle: "Hawassa MESOB VIP",
    appleIcon: "/icons/vip-192.png?v=4",
    faviconIcon: "/icons/vip-192.png?v=4",
    title: "Hawassa MESOB VIP",
  },
  admin: {
    manifestHref: "/admin-manifest.json",
    swPath: "/admin/sw.js",
    swScope: "/admin",
    themeColor: "#172C60",
    appleTitle: "MESOB Admin",
    appleIcon: "/icons/admin-192.png",
    faviconIcon: "/icons/admin-192.png",
    title: "Hawassa MESOB Admin Console",
  },
};

let deferredInstallPrompt = null;
const promptListeners = new Set();

function notifyPromptListeners() {
  for (const listener of promptListeners) {
    try {
      listener();
    } catch {
      // ignore listener errors
    }
  }
}

export function initPwaListeners() {
  if (typeof window === "undefined" || window.__mesobPwaInit) return;
  window.__mesobPwaInit = true;

  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    notifyPromptListeners();
  });

  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    notifyPromptListeners();
  });
}

export function isRunningStandalonePwa() {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.matchMedia?.("(display-mode: standalone)")?.matches ||
    window.navigator?.standalone === true
  );
}

export function detectIosDevice() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  const isAppleTouch = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  return isAppleTouch;
}

function setOrUpdateMeta(name, content) {
  let meta = document.querySelector(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", name);
    document.head.appendChild(meta);
  }
  meta.setAttribute("content", content);
}

function setOrUpdateLink(rel, href, selectorExtra = "") {
  const selector = `link[rel="${rel}"]${selectorExtra}`;
  let link = document.querySelector(selector);
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", rel);
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
  return link;
}

/**
 * Activates the scoped manifest, icon, metadata, and Service Worker ONLY when
 * flavor is "vip" or "admin". When flavor is null/undefined, leaves the general
 * Mesob Portal landing page without any install manifest.
 */
export function useScopedPwa(flavor) {
  useEffect(() => {
    const cfg = flavor ? PWA_CONFIGS[flavor] : null;
    if (!cfg || typeof document === "undefined") return;

    const prevTitle = document.title;
    const prevFavicon = document.querySelector('link[rel="icon"]')?.getAttribute("href");
    const prevAppleIcon = document.querySelector('link[rel="apple-touch-icon"]')?.getAttribute("href");

    document.title = cfg.title;

    const manifestEl = setOrUpdateLink("manifest", cfg.manifestHref);
    manifestEl.setAttribute("data-mesob-pwa", flavor);
    setOrUpdateLink("icon", cfg.faviconIcon);
    setOrUpdateLink("apple-touch-icon", cfg.appleIcon);
    setOrUpdateMeta("theme-color", cfg.themeColor);
    setOrUpdateMeta("apple-mobile-web-app-capable", "yes");
    setOrUpdateMeta("mobile-web-app-capable", "yes");
    setOrUpdateMeta("apple-mobile-web-app-status-bar-style", "black-translucent");
    setOrUpdateMeta("apple-mobile-web-app-title", cfg.appleTitle);

    let updateTimer = null;
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker
        .register(cfg.swPath, { scope: cfg.swScope })
        .then((registration) => {
          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed" && navigator.serviceWorker.controller) {
                installing.postMessage({ type: "SKIP_WAITING" });
              }
            });
          });
          updateTimer = window.setInterval(() => {
            registration.update().catch(() => {});
          }, 5 * 60 * 1000);
        })
        .catch((err) => {
          console.warn(`[PWA:${flavor}] Service worker registration note:`, err?.message || err);
        });
    }

    return () => {
      document.title = prevTitle;
      if (prevFavicon) setOrUpdateLink("icon", prevFavicon);
      if (prevAppleIcon) setOrUpdateLink("apple-touch-icon", prevAppleIcon);
      if (updateTimer) clearInterval(updateTimer);
      const currentManifest = document.querySelector(`link[rel="manifest"][data-mesob-pwa="${flavor}"]`);
      if (currentManifest) {
        currentManifest.remove();
      }
    };
  }, [flavor]);
}

export function usePwaInstallPrompt() {
  const [canPromptNative, setCanPromptNative] = useState(() => Boolean(deferredInstallPrompt));
  const [isInstalled, setIsInstalled] = useState(() => isRunningStandalonePwa());
  const [justInstalled, setJustInstalled] = useState(false);
  const isIOS = detectIosDevice();

  useEffect(() => {
    const sync = () => {
      setCanPromptNative(Boolean(deferredInstallPrompt));
      setIsInstalled(isRunningStandalonePwa());
    };
    const onAppInstalled = () => {
      setJustInstalled(true);
      sync();
    };

    promptListeners.add(sync);
    window.addEventListener("appinstalled", onAppInstalled);

    const mediaQuery = window.matchMedia?.("(display-mode: standalone)");
    const onDisplayChange = () => setIsInstalled(isRunningStandalonePwa());
    if (mediaQuery?.addEventListener) {
      mediaQuery.addEventListener("change", onDisplayChange);
    }

    sync();

    return () => {
      promptListeners.delete(sync);
      window.removeEventListener("appinstalled", onAppInstalled);
      if (mediaQuery?.removeEventListener) {
        mediaQuery.removeEventListener("change", onDisplayChange);
      }
    };
  }, []);

  const triggerInstall = async () => {
    if (!deferredInstallPrompt) {
      return { outcome: "instructions_needed" };
    }
    try {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        deferredInstallPrompt = null;
        setJustInstalled(true);
        notifyPromptListeners();
      }
      return choice || { outcome: "dismissed" };
    } catch {
      return { outcome: "instructions_needed" };
    }
  };

  return {
    canPromptNative,
    isInstalled,
    justInstalled,
    clearJustInstalled: () => setJustInstalled(false),
    isIOS,
    triggerInstall,
  };
}
