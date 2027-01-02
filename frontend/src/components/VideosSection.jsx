import { useState, useEffect, useRef } from 'react';
import { API_CONFIG, apiCall, getLocaleCode } from '../config/api';

const TRANSLATIONS = {
  English: {
    title: 'Videos',
    subtitle: 'Watch videos about our services and activities',
    error: 'Failed to load videos.',
    tryAgain: 'Try Again',
    noVideos: 'No videos available at the moment.',
    watchOnYoutube: 'Watch on YouTube',
    allVideos: 'Videos',
    scrollLeft: 'Scroll videos left',
    scrollRight: 'Scroll videos right',
  },
  Amharic: {
    title: 'ቪዲዮዎች',
    subtitle: 'ስለ አገልግሎቶቻችን እና ተግባራቶቻችን ቪዲዮዎችን ይመልከቱ',
    error: 'ቪዲዮዎችን መጫን አልተቻለም።',
    tryAgain: 'እንደገና ሞክር',
    noVideos: 'በአሁኑ ጊዜ ምንም ቪዲዮዎች የሉም።',
    watchOnYoutube: 'በYouTube ይመልከቱ',
    allVideos: 'ቪዲዮዎች',
    scrollLeft: 'ወደ ግራ ያሸብልሉ',
    scrollRight: 'ወደ ቀኝ ያሸብልሉ',
  },
  Sidama: {
    title: 'Viidiyoowwan',
    subtitle: "Waa'ee tajaajila keenyaafi hojiiwwan keenya ilaali",
    error: "Viidiyoowwan fe'uun hin milkoofne.",
    tryAgain: "Irra Deebi'ii Yaali",
    noVideos: 'Yeroo ammaa kana viidiyoowwan hin jiran.',
    watchOnYoutube: 'YouTube aana la\'e',
    allVideos: 'Viidiyoowwan',
    scrollLeft: 'Guraachcho higeessi',
    scrollRight: 'Qiniitichcho higeessi',
  },
};

function getYouTubeVideoId(url) {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&\n?#]+)/,
    /youtube\.com\/embed\/([^&\n?#]+)/,
    /youtube\.com\/v\/([^&\n?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match && match[1]) return match[1];
  }
  return null;
}

function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

const VideosSection = ({ language = 'English' }) => {
  const [videos, setVideos] = useState([]);
  const [selectedVideoId, setSelectedVideoId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const playlistRef = useRef(null);

  useEffect(() => {
    let active = true;
    const loadVideos = async () => {
      setLoading(true);
      setError(null);
      try {
        const locale = getLocaleCode(language);
        const data = await apiCall(`${API_CONFIG.ENDPOINTS.VIDEOS}?locale=${locale}`);
        const list = Array.isArray(data) ? data : (data?.data || []);
        if (!active) return;
        setVideos(list);
        setSelectedVideoId((prev) =>
          prev && list.some((v) => v.id === prev) ? prev : (list[0]?.id || null)
        );
      } catch (err) {
        console.error('Error fetching videos:', err);
        if (active) setError('Failed to load videos.');
      } finally {
        if (active) setLoading(false);
      }
    };
    loadVideos();
    return () => {
      active = false;
    };
  }, [language]);

  const t = TRANSLATIONS[language] || TRANSLATIONS.English;
  const selectedVideo = videos.find((v) => v.id === selectedVideoId) || videos[0] || null;
  const activeYoutubeId = selectedVideo ? getYouTubeVideoId(selectedVideo.youtubeUrl) : null;

  const scrollPlaylist = (direction) => {
    if (!playlistRef.current) return;
    const step = Math.max(260, Math.round(playlistRef.current.clientWidth * 0.7));
    playlistRef.current.scrollBy({
      left: direction * step,
      behavior: 'smooth',
    });
  };

  return (
    <section
      id="videos"
      className="min-h-screen bg-[#0B1220] text-white transition-colors flex flex-col justify-between pb-10"
    >
      {/* Loading State */}
      {loading && (
        <div className="flex justify-center items-center py-32">
          <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-b-4 border-[#CB9D2A]" />
        </div>
      )}

      {/* Error State */}
      {error && !loading && (
        <div className="max-w-3xl mx-auto my-20 px-4 w-full">
          <div className="bg-red-500/10 border border-red-500/50 rounded-2xl p-6 text-center">
            <p className="text-red-300 text-lg">{t.error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-6 py-2.5 bg-red-600 text-white rounded-xl hover:bg-red-700 font-bold transition-colors"
            >
              {t.tryAgain}
            </button>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && videos.length === 0 && (
        <div className="text-center py-32 px-4">
          <svg
            className="w-20 h-20 mx-auto text-slate-600 mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.8}
              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
            />
          </svg>
          <p className="text-slate-400 text-xl font-semibold">{t.noVideos}</p>
        </div>
      )}

      {/* Cinema Featured Player + Horizontal Scrollable Strip */}
      {!loading && !error && videos.length > 0 && selectedVideo && (
        <div className="w-full">
          {/* Full-Width Featured Selected Video */}
          <div className="relative w-full bg-black border-b border-white/10">
            <div className="max-w-[1440px] mx-auto">
              <div className="relative w-full aspect-video max-h-[72vh] bg-black overflow-hidden">
                {activeYoutubeId ? (
                  <iframe
                    key={selectedVideo.id}
                    className="w-full h-full"
                    src={`https://www.youtube.com/embed/${activeYoutubeId}?rel=0`}
                    title={selectedVideo.title || t.title}
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-slate-400 gap-3 p-6">
                    <svg className="w-16 h-16" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6zM14.553 7.106A1 1 0 0014 8v4a1 1 0 00.553.894l2 1A1 1 0 0018 13V7a1 1 0 00-1.447-.894l-2 1z" />
                    </svg>
                    <p className="text-base font-semibold text-white">{selectedVideo.title}</p>
                  </div>
                )}
              </div>

              {/* Info Bar below Player */}
              <div className="px-4 sm:px-6 lg:px-8 py-4 bg-gradient-to-b from-[#0E172A] to-[#0B1220] flex flex-wrap items-center justify-between gap-4">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedVideo.category && (
                      <span className="rounded-md bg-[#294491] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                        {selectedVideo.category}
                      </span>
                    )}
                    {selectedVideo.date && (
                      <span className="text-xs font-medium text-slate-400">
                        {formatDate(selectedVideo.date)}
                      </span>
                    )}
                  </div>
                  <h2 className="text-lg sm:text-xl md:text-2xl font-extrabold text-white leading-snug">
                    {selectedVideo.title}
                  </h2>
                  {selectedVideo.description && (
                    <p className="text-xs sm:text-sm text-slate-300/85 line-clamp-2 max-w-4xl">
                      {selectedVideo.description}
                    </p>
                  )}
                </div>

                {selectedVideo.youtubeUrl && (
                  <a
                    href={selectedVideo.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2 text-xs sm:text-sm font-bold text-white transition-colors"
                  >
                    <span>{t.watchOnYoutube}</span>
                    <svg className="w-4 h-4 text-red-500" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                    </svg>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Horizontal Scrollable Video Carousel */}
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#3B82F6] text-[#60A5FA]">
                  <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                  </svg>
                </span>
                <span className="text-sm sm:text-base font-bold text-slate-200">
                  {t.allVideos} ({videos.length})
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => scrollPlaylist(-1)}
                  aria-label={t.scrollLeft}
                  className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                <button
                  type="button"
                  onClick={() => scrollPlaylist(1)}
                  aria-label={t.scrollRight}
                  className="h-9 w-9 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 flex items-center justify-center text-white transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>

            <div
              ref={playlistRef}
              className="flex gap-4 overflow-x-auto scroll-smooth pb-3 snap-x snap-mandatory"
            >
              {videos.map((video) => {
                const vidId = getYouTubeVideoId(video.youtubeUrl);
                const thumbUrl =
                  video.thumbnail ||
                  (vidId ? `https://img.youtube.com/vi/${vidId}/hqdefault.jpg` : '');
                const isActive = video.id === selectedVideo.id;

                return (
                  <button
                    key={video.id}
                    type="button"
                    onClick={() => {
                      setSelectedVideoId(video.id);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`snap-start shrink-0 w-[210px] sm:w-[235px] text-left group rounded-xl p-1.5 transition-all ${
                      isActive
                        ? 'bg-[#1D4ED8]/25 ring-2 ring-[#3B82F6]'
                        : 'hover:bg-white/5 ring-1 ring-white/10'
                    }`}
                  >
                    <div className="relative aspect-video w-full rounded-lg overflow-hidden bg-slate-800">
                      {thumbUrl ? (
                        <img
                          src={thumbUrl}
                          alt={video.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-500">
                          <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M2 6a2 2 0 012-2h6a2 2 0 012 2v8a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                          </svg>
                        </div>
                      )}

                      <div className="absolute inset-0 bg-black/20 group-hover:bg-black/10 transition-colors flex items-center justify-center">
                        <span className="h-9 w-9 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow-lg">
                          <svg className="w-4 h-4 ml-0.5" fill="currentColor" viewBox="0 0 20 20">
                            <path d="M6.3 2.841A1.5 1.5 0 004 4.11V15.89a1.5 1.5 0 002.3 1.269l9.344-5.89a1.5 1.5 0 000-2.538L6.3 2.84z" />
                          </svg>
                        </span>
                      </div>

                      {video.category && (
                        <span className="absolute top-2 left-2 rounded bg-[#2563EB] px-2 py-0.5 text-[10px] font-bold text-white shadow">
                          {video.category}
                        </span>
                      )}

                      {(video.duration || video.date) && (
                        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          {video.duration || formatDate(video.date)}
                        </span>
                      )}
                    </div>

                    <div className="mt-2 px-0.5 space-y-1">
                      <h3 className="text-xs sm:text-[13px] font-bold text-white line-clamp-2 leading-snug">
                        {video.title}
                      </h3>
                      <div className="flex items-center justify-between text-[11px] text-slate-400">
                        <span className="truncate">{video.date ? formatDate(video.date) : ''}</span>
                        {video.category && <span className="truncate ml-2">{video.category}</span>}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

export default VideosSection;
