import { useState, useEffect } from 'react';
import { API_CONFIG, apiCall, getLocaleCode } from '../config/api';

const TRANSLATIONS = {
  English: {
    badge: 'HAWASSA MESOB CENTER',
    title: 'News & Updates',
    subtitle:
      "Official announcements, service expansions, and citizen milestones from Ethiopia's one-stop public service center in Hawassa.",
    viewSplit: 'Featured Split',
    viewGrid: 'Magazine Grid',
    viewTimeline: 'Timeline List',
    readFullStory: 'Read Full Story',
    readStory: 'Read Story',
    readShort: 'Read',
    minRead: 'min read',
    copyLink: 'Copy Link',
    copied: 'Link Copied!',
    doneReading: 'Done Reading',
    keyHighlights: 'KEY HIGHLIGHTS',
    defaultCategory: 'Update',
    defaultAuthor: 'Hawassa MESOB',
    error: 'Failed to load news.',
    tryAgain: 'Try Again',
    noNews: 'No news available at the moment.',
  },
  Amharic: {
    badge: 'የሀዋሳ መሶብ ማዕከል',
    title: 'ዜናዎች እና መረጃዎች',
    subtitle: 'ከሀዋሳ መሶብ የአንድ ማዕከል የህዝብ አገልግሎት የወጡ ይፋዊ መረጃዎች፣ የአገልግሎት ማስፋፊያዎች እና ዋና ዋና ክንውኖች።',
    viewSplit: 'ተለይቶ የቀረበ',
    viewGrid: 'የመጽሔት ፍርግርግ',
    viewTimeline: 'የጊዜ ቅደም ተከተል',
    readFullStory: 'ሙሉውን ያንብቡ',
    readStory: 'ታሪኩን ያንብቡ',
    readShort: 'ያንብቡ',
    minRead: 'ደቂቃ ንባብ',
    copyLink: 'አገናኝ ቅዳ',
    copied: 'ተቀድቷል!',
    doneReading: 'ንባብ ጨርስ',
    keyHighlights: 'ዋና ዋና ነጥቦች',
    defaultCategory: 'ዜና',
    defaultAuthor: 'ሀዋሳ መሶብ',
    error: 'ዜናዎችን መጫን አልተቻለም።',
    tryAgain: 'እንደገና ሞክር',
    noNews: 'በአሁኑ ጊዜ ምንም ዜና የለም።',
  },
  Sidama: {
    badge: 'HAWASSA MESOB SEENTERA',
    title: 'Odoosuwa & Haaroo Mashala',
    subtitle: "Hawassa MESOB mitto dargira dagoomu ooso seentera ikkino oduuwa, ooso halashshanna xawishsha.",
    viewSplit: 'Baxxino Leellishsha',
    viewGrid: 'Kaanne Grid',
    viewTimeline: 'Yannate Tartiiba',
    readFullStory: 'Wo\'ma Odoosa Nabbawi',
    readStory: 'Odoosa Nabbawi',
    readShort: 'Nabbawi',
    minRead: 'daqiiqa nabbawa',
    copyLink: 'Xaado Qixxeessi',
    copied: 'Qixxeessamino!',
    doneReading: 'Nabbawa Gudi',
    keyHighlights: 'QARA XAWISHSHA',
    defaultCategory: 'Odoosu',
    defaultAuthor: 'Hawassa MESOB',
    error: "Odoosuwa fe'a dandiinoonnikki.",
    tryAgain: "Irra Deebi'ii Yaali",
    noNews: 'Yeroo ammaa odoosu dino.',
  },
};

const CATEGORY_COLORS = [
  'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-500/30',
];

function getReadTimeMinutes(content = '') {
  const words = String(content || '').trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(12, Math.ceil(words / 160)));
}

function resolveImageUrl(imagePath) {
  if (!imagePath || typeof imagePath !== 'string') return '';
  if (imagePath.startsWith('http') || imagePath.startsWith('data:')) return imagePath;
  return `${API_CONFIG.BASE_URL}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
}

function NewsMedia({ image, title, className = 'h-56' }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = resolveImageUrl(image);

  if (src && !imgFailed) {
    return (
      <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
        <img
          src={src}
          alt={title}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#0F2A38] via-[#133B4D] to-[#1D4E5E] flex items-center justify-center ${className}`}
    >
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />
      <div className="relative flex flex-col items-center gap-2 text-emerald-300/80">
        <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.6}
            d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"
          />
        </svg>
      </div>
    </div>
  );
}

const NewsSection = ({ language = 'English' }) => {
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [viewMode, setViewMode] = useState('split'); // 'split' | 'grid' | 'timeline'
  const [activeStory, setActiveStory] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const fetchNews = async () => {
    setLoading(true);
    setError(null);

    try {
      const locale = getLocaleCode(language);
      const data = await apiCall(`${API_CONFIG.ENDPOINTS.NEWS}?locale=${locale}`);
      const items = Array.isArray(data) ? data : (data?.data || []);
      setNews(items);
    } catch (err) {
      console.error('Error fetching news:', err);
      setError('Failed to load news.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  const formatDate = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const t = TRANSLATIONS[language] || TRANSLATIONS.English;
  const featuredItem = news[0] || null;
  const secondaryItems = news.slice(1);

  return (
    <section
      id="news"
      className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1220] text-slate-900 dark:text-white py-14 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors"
    >
      <div className="max-w-7xl mx-auto">
        {/* Top Editorial Header + 3-Way View Switcher */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 mb-8 border-b border-slate-200 dark:border-[#1E293B]">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold tracking-wider uppercase text-emerald-700 dark:text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {t.badge}
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {t.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              {t.subtitle}
            </p>
          </div>

          {/* Segmented View Toggle: Featured Split | Magazine Grid | Timeline List */}
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 dark:border-[#243044] bg-white dark:bg-[#111927] p-1 shadow-sm self-start lg:self-end">
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'split'
                  ? 'bg-slate-900 dark:bg-[#1E293B] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5h7v14H4V5zm10 0h6v6h-6V5zm0 8h6v6h-6v-6z" />
              </svg>
              <span>{t.viewSplit}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-slate-900 dark:bg-[#1E293B] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h3a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6zm9 0a2 2 0 012-2h3a2 2 0 012 2v12a2 2 0 01-2 2h-3a2 2 0 01-2-2V6z" />
              </svg>
              <span>{t.viewGrid}</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('timeline')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                viewMode === 'timeline'
                  ? 'bg-slate-900 dark:bg-[#1E293B] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
              <span>{t.viewTimeline}</span>
            </button>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex justify-center items-center py-24">
            <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-b-4 border-emerald-400" />
          </div>
        )}

        {/* Error State */}
        {error && !loading && (
          <div className="bg-red-500/10 border border-red-500/40 rounded-2xl p-6 text-center">
            <p className="text-red-500 dark:text-red-300 text-base font-medium">{t.error}</p>
            <button
              type="button"
              onClick={fetchNews}
              className="mt-4 px-5 py-2 bg-red-600 text-white rounded-xl text-sm font-bold hover:bg-red-700 transition-colors"
            >
              {t.tryAgain}
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && news.length === 0 && (
          <div className="text-center py-24">
            <svg
              className="w-20 h-20 mx-auto text-slate-300 dark:text-slate-600 mb-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.6}
                d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"
              />
            </svg>
            <p className="text-slate-500 dark:text-slate-400 text-lg font-medium">{t.noNews}</p>
          </div>
        )}

        {/* 1. FEATURED SPLIT LAYOUT */}
        {!loading && !error && news.length > 0 && viewMode === 'split' && featuredItem && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Featured Card */}
            <article
              onClick={() => setActiveStory(featuredItem)}
              className="lg:col-span-7 group cursor-pointer rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111927] hover:border-emerald-500/40 transition-all overflow-hidden shadow-sm hover:shadow-xl"
            >
              <div className="relative">
                <NewsMedia image={featuredItem.image} title={featuredItem.title} className="h-64 sm:h-80 w-full" />
                <span className="absolute top-4 left-4 rounded-full border border-white/20 bg-slate-900/75 backdrop-blur-xs px-3 py-1 text-[11px] font-bold text-white">
                  {featuredItem.category || t.defaultCategory}
                </span>
              </div>

              <div className="p-6 sm:p-7 space-y-4">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                  {featuredItem.date && (
                    <span className="inline-flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      {formatDate(featuredItem.date)}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                    {featuredItem.author || t.defaultAuthor}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    {getReadTimeMinutes(featuredItem.content)} {t.minRead}
                  </span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white leading-tight group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors">
                  {featuredItem.title}
                </h3>

                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300/90 leading-relaxed line-clamp-3">
                  {featuredItem.content}
                </p>

                <div className="pt-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400 group-hover:gap-2.5 transition-all">
                    <span>{t.readFullStory}</span>
                    <span>→</span>
                  </span>
                </div>
              </div>
            </article>

            {/* Right Stacked Cards */}
            <div className="lg:col-span-5 space-y-5">
              {secondaryItems.map((item, idx) => (
                <article
                  key={item.id}
                  onClick={() => setActiveStory(item)}
                  className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111927] hover:border-emerald-500/40 p-5 space-y-3.5 transition-all shadow-sm hover:shadow-lg"
                >
                  {item.image && (
                    <NewsMedia
                      image={item.image}
                      title={item.title}
                      className="h-36 w-full rounded-xl"
                    />
                  )}

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                        CATEGORY_COLORS[(idx + 1) % CATEGORY_COLORS.length]
                      }`}
                    >
                      {item.category || t.defaultCategory}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {getReadTimeMinutes(item.content)} {t.minRead}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors line-clamp-2">
                    {item.title}
                  </h3>

                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                    {item.content}
                  </p>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#1E293B] text-xs">
                    <span className="text-slate-500 dark:text-slate-400">{formatDate(item.date)}</span>
                    <span className="font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
                      <span>{t.readShort}</span>
                      <span>→</span>
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* 2. MAGAZINE GRID LAYOUT */}
        {!loading && !error && news.length > 0 && viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {news.map((item) => (
              <article
                key={item.id}
                onClick={() => setActiveStory(item)}
                className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111927] hover:border-emerald-500/40 overflow-hidden flex flex-col justify-between transition-all shadow-sm hover:shadow-xl"
              >
                <div>
                  <div className="relative">
                    <NewsMedia image={item.image} title={item.title} className="h-52 w-full" />
                    <span className="absolute top-3.5 left-3.5 rounded-full border border-white/20 bg-slate-900/75 backdrop-blur-xs px-3 py-1 text-[11px] font-bold text-white">
                      {item.category || t.defaultCategory}
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 space-y-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      {item.date && <span>{formatDate(item.date)}</span>}
                      {item.date && <span>•</span>}
                      <span className="truncate">{item.author || t.defaultAuthor}</span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors line-clamp-2">
                      {item.title}
                    </h3>

                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-3">
                      {item.content}
                    </p>
                  </div>
                </div>

                <div className="px-5 sm:px-6 py-4 border-t border-slate-100 dark:border-[#1E293B] flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400">
                    {getReadTimeMinutes(item.content)} {t.minRead}
                  </span>
                  <span className="font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1 group-hover:gap-2 transition-all">
                    <span>{t.readStory}</span>
                    <span>→</span>
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}

        {/* 3. TIMELINE LIST LAYOUT */}
        {!loading && !error && news.length > 0 && viewMode === 'timeline' && (
          <div className="space-y-4">
            {news.map((item, idx) => (
              <article
                key={item.id}
                onClick={() => setActiveStory(item)}
                className="group cursor-pointer rounded-2xl border border-slate-200 dark:border-[#1E293B] bg-white dark:bg-[#111927] hover:border-emerald-500/40 p-5 flex flex-col sm:flex-row sm:items-center gap-5 transition-all shadow-sm hover:shadow-lg"
              >
                {/* Left Date & Category Column */}
                <div className="sm:w-32 shrink-0 flex sm:flex-col items-center sm:items-start justify-between sm:justify-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    {formatDate(item.date)}
                  </span>
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                      CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
                    }`}
                  >
                    {item.category || t.defaultCategory}
                  </span>
                </div>

                {/* Thumbnail */}
                <NewsMedia
                  image={item.image}
                  title={item.title}
                  className="w-full sm:w-44 h-40 sm:h-28 rounded-xl shrink-0"
                />

                {/* Content */}
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{item.author || t.defaultAuthor}</span>
                    <span>•</span>
                    <span>{getReadTimeMinutes(item.content)} {t.minRead}</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white leading-snug group-hover:text-emerald-600 dark:group-hover:text-emerald-300 transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                    {item.content}
                  </p>
                </div>

                {/* Right Circular Arrow */}
                <span className="hidden sm:inline-flex h-10 w-10 shrink-0 rounded-full border border-slate-200 dark:border-[#243044] items-center justify-center text-slate-600 dark:text-slate-300 group-hover:border-emerald-400 group-hover:text-emerald-500 dark:group-hover:text-emerald-300 transition-colors">
                  →
                </span>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Full Story Reader Modal matching Screenshot 7 */}
      {activeStory && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setActiveStory(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#243044] bg-white dark:bg-[#0F172A] text-slate-900 dark:text-white shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="px-6 pt-5 pb-4 border-b border-slate-100 dark:border-[#1E293B] flex items-start justify-between gap-4">
              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {activeStory.category || t.defaultCategory}
                  </span>
                  {activeStory.date && <span>{formatDate(activeStory.date)}</span>}
                  <span>•</span>
                  <span>{activeStory.author || t.defaultAuthor}</span>
                  <span>•</span>
                  <span>{getReadTimeMinutes(activeStory.content)} {t.minRead}</span>
                </div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-snug">
                  {activeStory.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setActiveStory(null)}
                aria-label="Close article"
                className="h-9 w-9 shrink-0 rounded-full border border-slate-200 dark:border-[#243044] bg-slate-100 dark:bg-[#1E293B] hover:bg-slate-200 dark:hover:bg-[#334155] flex items-center justify-center text-slate-600 dark:text-slate-300 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="px-6 py-5 max-h-[65vh] overflow-y-auto space-y-5">
              {activeStory.image && (
                <NewsMedia
                  image={activeStory.image}
                  title={activeStory.title}
                  className="h-56 sm:h-64 w-full rounded-xl"
                />
              )}

              <div className="space-y-4 text-sm sm:text-base text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {activeStory.content}
              </div>

              {Array.isArray(activeStory.highlights) && activeStory.highlights.length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-[#243044] bg-slate-50 dark:bg-[#131D2E] p-4 space-y-2.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {t.keyHighlights}
                  </p>
                  <ul className="space-y-2">
                    {activeStory.highlights.map((pt, i) => (
                      <li key={i} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                        <span className="text-emerald-500 font-bold">✓</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 border-t border-slate-100 dark:border-[#1E293B] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-[#243044] bg-slate-100 dark:bg-[#1E293B] hover:bg-slate-200 dark:hover:bg-[#2B3749] px-4 py-2 text-xs font-bold text-slate-700 dark:text-white transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                </svg>
                <span>{copiedLink ? t.copied : t.copyLink}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveStory(null)}
                className="rounded-xl bg-[#294491] dark:bg-white text-white dark:text-slate-900 hover:opacity-90 px-5 py-2 text-xs font-extrabold shadow-xs transition-opacity"
              >
                {t.doneReading}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default NewsSection;
