import { useEffect, useState } from "react";
import { VIP_STRINGS } from "./vipStrings";

export default function VipSplashScreen({ language = "English", onFinish }) {
  const [fading, setFading] = useState(false);
  const t = VIP_STRINGS[language] || VIP_STRINGS.English;

  useEffect(() => {
    const fadeTimer = setTimeout(() => setFading(true), 850);
    const doneTimer = setTimeout(() => {
      onFinish?.();
    }, 1130);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, [onFinish]);

  return (
    <div
      className={`fixed inset-0 z-[200] bg-[#24458F] flex flex-col items-center justify-between px-6 py-12 select-none transition-opacity duration-300 ${
        fading ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      aria-label="Hawassa MESOB VIP Welcome Screen"
    >
      {/* Top welcome header & gold VIP pill matching splash_screen.dart */}
      <div className="mt-8 flex flex-col items-center text-center">
        <h1 className="text-white text-[24px] sm:text-[26px] font-black leading-[1.22] tracking-[0.01em]">
          {t.welcomeHeaderLine1}
          <br />
          {t.welcomeHeaderLine2}
        </h1>
        <span className="mt-3 inline-flex items-center justify-center rounded-full bg-[#CB9D2A] text-[#0F172A] px-3.5 py-1.5 text-[11.5px] font-black tracking-[1.1px] shadow-md">
          {t.vipFastTrack}
        </span>
      </div>

      {/* Exact dead-center logo + title matching splash_screen.dart */}
      <div className="flex flex-col items-center justify-center">
        <div className="w-[172px] h-[172px] rounded-full overflow-hidden shadow-xl">
          <img
            src="/favicon.png"
            alt="Hawassa MESOB Logo"
            className="w-full h-full object-cover"
          />
        </div>
        <p className="mt-[18px] text-white text-[24px] font-black tracking-[1px] text-center">
          HAWASSA MESOB
        </p>
        <p className="mt-1 text-[#E6CA65] text-[12.5px] font-extrabold tracking-[1.6px] text-center">
          ONE STOP SERVICE CENTER
        </p>
      </div>

      {/* Bottom loading spinner matching splash_screen.dart */}
      <div className="mb-2 flex flex-col items-center">
        <div className="h-[22px] w-[22px] animate-spin rounded-full border-[2.4px] border-[#CB9D2A] border-t-transparent" />
      </div>
    </div>
  );
}
