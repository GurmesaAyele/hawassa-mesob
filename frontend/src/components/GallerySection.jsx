import { useEffect, useState } from "react";
import { API_CONFIG, getLocaleCode } from "../config/api";

const TRANSLATIONS = {
  English: {
    heading: "Center Photo Gallery",
    subtitle: "Explore Hawassa City MESOB Center facilities, service halls, and community highlights.",
    empty: "Gallery photos added by administrators will appear here.",
    all: "All",
    center: "MESOB Center",
    services: "Public Services",
    facilities: "Facilities & Hall",
    events: "Events & Visits",
    leadership: "Leadership & Team",
    close: "Close",
    prev: "Previous",
    next: "Next",
  },
  Amharic: {
    heading: "የማዕከሉ ፎቶ ማዕከለ-ስዕላት",
    subtitle: "የሀዋሳ ከተማ መሶብ ማዕከል አዳራሾችን፣ አገልግሎቶችን እና ዋና ዋና ክንውኖችን ይመልከቱ።",
    empty: "በአስተዳደሩ የታከሉ የፎቶ ማስታወቂያዎች እዚህ ይታያሉ።",
    all: "ሁሉም",
    center: "መሶብ ማዕከል",
    services: "የህዝብ አገልግሎቶች",
    facilities: "መገልገያዎች",
    events: "ክንውኖች እና ጉብኝቶች",
    leadership: "አመራር እና ቡድን",
    close: "ዝጋ",
    prev: "ቀዳሚ",
    next: "ቀጣይ",
  },
  Sidama: {
    heading: "Seenteru Su'llete Gaaleri",
    subtitle: "Hawassa Katama MESOB Seentera addaraashenna owaante su'lla la'e.",
    empty: "Gashshaancho eessitino su'lla kawicho leellanno.",
    all: "Baala",
    center: "MESOB Seentera",
    services: "Dagoomu Owaante",
    facilities: "Uduunnunna Bayicho",
    events: "Qixxaawo nna Daato",
    leadership: "Massagaanonna Gaamo",
    close: "Cufi",
    prev: "Alba",
    next: "Aante",
  },
};

export default function GallerySection({ language = "English" }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [lightboxIndex, setLightboxIndex] = useState(null);

  const t = TRANSLATIONS[language] || TRANSLATIONS.English;
  const locale = getLocaleCode(language);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.GALLERY}?locale=${locale}`);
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
  }, [locale]);

  const categories = ["all", ...new Set(items.map((i) => i.category || "center"))];
  const visibleItems =
    selectedCategory === "all"
      ? items
      : items.filter((i) => (i.category || "center") === selectedCategory);

  const currentItem = lightboxIndex !== null ? visibleItems[lightboxIndex] : null;

  return (
    <section className="py-16 px-6 bg-gray-50 dark:bg-[#0B1016] transition-colors" id="gallery">
      <div className="max-w-7xl mx-auto">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-gray-900 dark:text-white tracking-tight">
            {t.heading}
          </h2>
          <p className="mt-3 text-base sm:text-lg text-gray-600 dark:text-gray-300">
            {t.subtitle}
          </p>
        </div>

        {categories.length > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setLightboxIndex(null);
                }}
                className={`px-4 py-1.5 rounded-full text-xs sm:text-sm font-bold transition-all ${
                  selectedCategory === cat
                    ? "bg-[#294491] text-white shadow-md"
                    : "bg-white dark:bg-[#1F2A39] text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:border-[#CB9D2A]"
                }`}
              >
                {t[cat] || cat}
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 rounded-2xl bg-gray-200 dark:bg-[#1F2A39] animate-pulse"
              />
            ))}
          </div>
        ) : visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 bg-white/80 dark:bg-[#1F2A39]/60 p-10 text-center text-sm font-medium text-gray-500 dark:text-gray-400">
            {t.empty}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {visibleItems.map((item, idx) => (
              <button
                key={item.id || idx}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group text-left rounded-2xl overflow-hidden bg-white dark:bg-[#1F2A39] border border-gray-200 dark:border-[#2D3748] shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
              >
                <div className="relative h-60 overflow-hidden bg-gray-100 dark:bg-[#111827]">
                  <img
                    src={item.imageUrl}
                    alt={item.title || "Hawassa MESOB Gallery"}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-[#294491]/90 text-white px-2.5 py-0.5 text-[11px] font-bold">
                    {t[item.category] || item.category || t.center}
                  </span>
                </div>
                {(item.title || item.caption) && (
                  <div className="p-4">
                    {item.title && (
                      <h3 className="text-base font-bold text-gray-900 dark:text-white line-clamp-1">
                        {item.title}
                      </h3>
                    )}
                    {item.caption && (
                      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300 line-clamp-2">
                        {item.caption}
                      </p>
                    )}
                  </div>
                )}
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

            <div className="max-h-[75vh] bg-black flex items-center justify-center">
              <img
                src={currentItem.imageUrl}
                alt={currentItem.title || "Gallery photo"}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>

            <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 text-white">
              <div className="min-w-0 flex-1">
                {currentItem.title && (
                  <h3 className="text-base sm:text-lg font-extrabold">{currentItem.title}</h3>
                )}
                {currentItem.caption && (
                  <p className="text-xs sm:text-sm text-white/75 mt-1">{currentItem.caption}</p>
                )}
              </div>
              {visibleItems.length > 1 && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((i) => (i - 1 + visibleItems.length) % visibleItems.length)
                    }
                    className="rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold"
                  >
                    ‹ {t.prev}
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex((i) => (i + 1) % visibleItems.length)}
                    className="rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-bold"
                  >
                    {t.next} ›
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
