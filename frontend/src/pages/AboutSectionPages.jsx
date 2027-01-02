import { useEffect, useState } from "react";
import Navbar from "../components/Navbar";
import Chatbot from "../components/Chatbot";
import VIPTicket from "../components/VIPTicket";
import Footer from "../components/Footer";
import NewsSection from "../components/NewsSection";
import VideosSection from "../components/VideosSection";
import AnnouncementsSection from "../components/AnnouncementsSection";
import GallerySection from "../components/GallerySection";

const HEADINGS = {
  news: {
    English: { title: "News & Updates", subtitle: "Latest stories and official updates from Hawassa MESOB Center." },
    Amharic: { title: "ዜናዎች", subtitle: "ከሀዋሳ መሶብ ማዕከል የወጡ አዳዲስ ዜናዎች እና መረጃዎች።" },
    Sidama: { title: "Odoosuwa", subtitle: "Hawassa MESOB Seentera haaroo odoosuwa." },
  },
  videos: {
    English: { title: "Videos & Media", subtitle: "Guides, center tours, and informational videos from Hawassa MESOB." },
    Amharic: { title: "ቪዲዮዎች", subtitle: "የሀዋሳ መሶብ ማዕከል መመሪያ እና የመረጃ ቪዲዮዎች።" },
    Sidama: { title: "Videyote", subtitle: "Hawassa MESOB Seentera xawishshu videyowa." },
  },
  announcements: {
    English: { title: "Official Announcements", subtitle: "Important notices, service schedules, and public announcements." },
    Amharic: { title: "ማስታወቂያዎች", subtitle: "አስፈላጊ የህዝብ ማስታወቂያዎች እና የአገልግሎት መረጃዎች።" },
    Sidama: { title: "Beekisuwa", subtitle: "Hawassa MESOB Seentera dagoomu beekisuwa." },
  },
  gallery: {
    English: { title: "Photo Gallery", subtitle: "Photos showcasing Hawassa City MESOB Center and facilities." },
    Amharic: { title: "ማዕከለ-ስዕላት", subtitle: "የሀዋሳ ከተማ መሶብ ማዕከል ፎቶዎች።" },
    Sidama: { title: "Gaaleri", subtitle: "Hawassa Katama MESOB Seentera su'lla." },
  },
};

function SectionPageShell({ kind, children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem("language") || "English");

  useEffect(() => {
    const onLangChange = (event) => {
      if (event.detail) setLanguage(event.detail);
    };
    window.addEventListener("languageChange", onLangChange);
    return () => window.removeEventListener("languageChange", onLangChange);
  }, []);

  const meta = (HEADINGS[kind] && (HEADINGS[kind][language] || HEADINGS[kind].English)) || HEADINGS.gallery.English;

  return (
    <div className={`min-h-screen transition-colors ${kind === "videos" ? "bg-[#0B1220]" : "bg-white dark:bg-[#0F1419]"}`}>
      <Navbar />
      <Chatbot />
      <VIPTicket />

      {kind === "videos" ? (
        <div className="pt-16" />
      ) : (
        <div className="pt-24 pb-12 px-6 bg-gradient-to-br from-[#294491] to-[#CB9D2A]">
          <div className="max-w-7xl mx-auto text-center">
            <h1 className="text-4xl sm:text-5xl font-bold text-white mb-3">{meta.title}</h1>
            <p className="text-lg sm:text-xl text-white/90 max-w-3xl mx-auto">{meta.subtitle}</p>
          </div>
        </div>
      )}

      {typeof children === "function" ? children(language) : children}

      <Footer />
    </div>
  );
}

export function NewsPage() {
  return <SectionPageShell kind="news">{(language) => <NewsSection language={language} />}</SectionPageShell>;
}

export function VideosPage() {
  return <SectionPageShell kind="videos">{(language) => <VideosSection language={language} />}</SectionPageShell>;
}

export function AnnouncementsPage() {
  return (
    <SectionPageShell kind="announcements">
      {(language) => <AnnouncementsSection language={language} />}
    </SectionPageShell>
  );
}

export function GalleryPage() {
  return <SectionPageShell kind="gallery">{(language) => <GallerySection language={language} />}</SectionPageShell>;
}
