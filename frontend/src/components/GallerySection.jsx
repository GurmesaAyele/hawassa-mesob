import { useEffect, useState } from "react";
import { API_CONFIG } from "../config/api";

const TRANSLATIONS = {
  English: {
    heading: "Center Photo Gallery",
    subtitle: "Explore photos from Hawassa City MESOB Center.",
    empty: "Gallery photos added by administrators will appear here.",
    close: "Close",
    prev: "Previous",
    next: "Next",
  },
  Amharic: {
    heading: "የማዕከሉ ፎቶ ማዕከለ-ስዕላት",
    subtitle: "የሀዋሳ ከተማ መሶብ ማዕከል ፎቶዎችን ይመልከቱ።",
    empty: "በአስተዳደሩ የታከሉ ፎቶዎች እዚህ ይታያሉ።",
    close: "ዝጋ",
    prev: "ቀዳሚ",
    next: "ቀጣይ",
  },
  Sidama: {
    heading: "Seenteru Su'llete Gaaleri",
    subtitle: "Hawassa Katama MESOB Seentera su'lla la'e.",
    empty: "Gashshaancho eessitino su'lla kawicho leellanno.",
    close: "Cufi",
    prev: "Alba",
    next: "Aante",
  },
};

export default function GallerySection({ language = "English" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const t = TRANSLATIONS[language] || TRANSLATIONS.English;

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.GALLERY}`);
        if (res.ok) {
          const json = await res.json();
          if (active) setItems(Array.isArray(json?.data) ? json.data : []);
        }
      } catch {
        if (active) setItems([]);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const currentItem = lightboxIndex !== null ? items[lightboxIndex] : null;

  return (
    <section className="py-14 px-6 bg-gray-50 dark:bg-[#0B1016] transition-colors" id="gallery">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            {t.heading}
          </h2>
          <p className="mt-3 text-base sm:text-lg text-gray-600 dark:text-gray-300">
            {t.subtitle}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl bg-gray-200 dark:bg-[#1F2A39] animate-pulse"
              />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 bg-white/80 dark:bg-[#1F2A39]/60 p-10 text-center text-sm font-medium text-gray-500 dark:text-gray-400">
            {t.empty}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item, idx) => (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group overflow-hidden rounded-2xl bg-white dark:bg-[#1F2A39] border border-gray-200 dark:border-[#2D3748] shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
              >
                <div className="h-64 overflow-hidden bg-gray-100 dark:bg-[#111827]">
                  <img
                    src={item.imageUrl}
                    alt={`Hawassa MESOB ${idx + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {currentItem && (
        <div
          className="fixed inset-0 z-[120] bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative w-full max-w-4xl bg-[#0F172A] rounded-3xl overflow-hidden shadow-2xl border border-white/15"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label={t.close}
              className="absolute top-3 right-3 z-10 rounded-full bg-black/60 hover:bg-black/80 text-white px-3 py-1.5 text-xs font-bold"
            >
              ✕ {t.close}
            </button>

            <div className="max-h-[80vh] bg-black flex items-center justify-center">
              <img
                src={currentItem.imageUrl}
                alt="Hawassa MESOB Gallery"
                className="max-h-[80vh] w-auto object-contain"
              />
            </div>

            {items.length > 1 && (
              <div className="p-3.5 flex items-center justify-between text-white">
                <button
                  type="button"
                  onClick={() => setLightboxIndex((i) => (i - 1 + items.length) % items.length)}
                  className="rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-1.5 text-xs font-bold"
                >
                  ‹ {t.prev}
                </button>
                <span className="text-xs font-mono text-white/70">
                  {lightboxIndex + 1} / {items.length}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIndex((i) => (i + 1) % items.length)}
                  className="rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-1.5 text-xs font-bold"
                >
                  {t.next} ›
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
