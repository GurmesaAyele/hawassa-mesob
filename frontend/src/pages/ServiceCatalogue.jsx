import { useState, useEffect, useMemo } from 'react';
import Navbar from '../components/Navbar';
import Chatbot from '../components/Chatbot';
import VIPTicket from '../components/VIPTicket';
import Footer from '../components/Footer';
import { API_CONFIG, getLocaleCode, resolveLocalizedValue } from '../config/api';

const TRANSLATIONS = {
  English: {
    title: 'Service Catalogue',
    subtitle: 'Browse organizations, services, required documents, processing time, and fees',
    scopeOrganizations: 'Organizations',
    scopeServices: 'Services',
    scopeAll: 'All',
    searchPlaceholderOrg: 'Search for organizations...',
    searchPlaceholderSvc: 'Search for services...',
    searchPlaceholderAll: 'Search organizations or services...',
    searchBtn: 'Search',
    backToServices: 'Back to Services',
    documentsRequired: 'DOCUMENTS REQUIRED:',
    processingTime: 'PROCESSING TIME:',
    serviceFee: 'SERVICE FEE:',
    noServices: 'No services available',
    noResults: 'No matching organizations or services found.',
    clearSearch: 'Clear search',
    noneFee: 'None',
    freeFee: 'Free',
    error: 'Failed to load service catalogue. Please try again.',
  },
  Amharic: {
    title: 'የአገልግሎት ካታሎግ',
    subtitle: 'ሁሉንም የመንግሥት ተቋማት፣ አገልግሎቶች፣ የሚያስፈልጉ ሰነዶች እና ክፍያዎችን ይመልከቱ',
    scopeOrganizations: 'ተቋማት',
    scopeServices: 'አገልግሎቶች',
    scopeAll: 'ሁሉንም',
    searchPlaceholderOrg: 'ተቋማትን ይፈልጉ...',
    searchPlaceholderSvc: 'አገልግሎቶችን ይፈልጉ...',
    searchPlaceholderAll: 'ተቋማትን ወይም አገልግሎቶችን ይፈልጉ...',
    searchBtn: 'ፈልግ',
    backToServices: 'ወደ አገልግሎቶች ተመለስ',
    documentsRequired: 'የሚያስፈልጉ ሰነዶች:',
    processingTime: 'የማስኬጃ ጊዜ:',
    serviceFee: 'የአገልግሎት ክፍያ:',
    noServices: 'ምንም አገልግሎቶች የሉም',
    noResults: 'ምንም ተዛማጅ ተቋማት ወይም አገልግሎቶች አልተገኙም።',
    clearSearch: 'ፍለጋን አጽዳ',
    noneFee: 'ነፃ / የለም',
    freeFee: 'ነፃ',
    error: 'የአገልግሎት ዝርዝሩን መጫን አልተቻለም። እባክዎ እንደገና ይሞክሩ።',
  },
  Sidama: {
    title: 'Oosuwa Diramate',
    subtitle: 'Uurrinshuwanna oosuwa, hasiisanno borro, yanna nna kaffaltii la\'e',
    scopeOrganizations: 'Uurrinshuwa',
    scopeServices: 'Oosuwa',
    scopeAll: 'Baala',
    searchPlaceholderOrg: 'Uurrinshuwa hasa...',
    searchPlaceholderSvc: 'Oosuwa hasa...',
    searchPlaceholderAll: 'Uurrinshuwa woy oosuwa hasa...',
    searchBtn: 'Hasa',
    backToServices: 'Oosuwa gede higge',
    documentsRequired: 'HASIISANNO BORRO:',
    processingTime: 'HOJUU YANNA:',
    serviceFee: 'OOSUWA KAFFALTII:',
    noServices: 'Oosuwa nookkiho',
    noResults: 'Xaaddanno uurrinsha woy ooso dino.',
    clearSearch: 'Hasa huni',
    noneFee: 'Dino',
    freeFee: 'Moollo',
    error: 'Oosuwa diramate fe\'a dandiinoonnikki. Haa ammas yaala.',
  },
};

const ServiceCatalogue = () => {
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'English');
  const [institutions, setInstitutions] = useState([]);
  const [expandedInstitutionId, setExpandedInstitutionId] = useState(null);
  const [selectedServiceByInst, setSelectedServiceByInst] = useState({});
  const [searchScope, setSearchScope] = useState('organizations'); // 'organizations' | 'services' | 'all'
  const [searchInput, setSearchInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const handleLanguageChange = (event) => {
      if (event.detail) setLanguage(event.detail);
    };
    window.addEventListener('languageChange', handleLanguageChange);
    return () => window.removeEventListener('languageChange', handleLanguageChange);
  }, []);

  useEffect(() => {
    let active = true;
    const fetchInstitutions = async () => {
      setLoading(true);
      setError(null);
      try {
        const locale = getLocaleCode(language);
        const response = await fetch(
          `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.INSTITUTIONS}?locale=${locale}&includeServices=true`
        );
        if (!response.ok) throw new Error('Failed to fetch institutions');
        const data = await response.json();

        let list = [];
        if (Array.isArray(data)) list = data;
        else if (Array.isArray(data?.data)) list = data.data;
        else if (Array.isArray(data?.institutions)) list = data.institutions;

        const hydrated = await Promise.all(
          list.map(async (inst) => {
            if (!inst.services || inst.services.length === 0) {
              try {
                const servicesRes = await fetch(
                  `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.INSTITUTIONS}/${inst.id}?locale=${locale}`
                );
                if (servicesRes.ok) {
                  const instData = await servicesRes.json();
                  return { ...inst, services: instData.services || [] };
                }
              } catch {
                // fallback cleanly
              }
            }
            return inst;
          })
        );
        if (active) {
          setInstitutions(hydrated);
          setSelectedServiceByInst((prev) => {
            const next = {};
            for (const [instId, prevSvc] of Object.entries(prev)) {
              if (!prevSvc) continue;
              const matchedInst = hydrated.find((i) => i.id === instId);
              const matchedSvc = matchedInst?.services?.find((s) => s.id === prevSvc.id);
              if (matchedSvc) next[instId] = matchedSvc;
            }
            return next;
          });
        }
      } catch (err) {
        console.error('Error fetching institutions:', err);
        if (active) setError('Failed to load institutions.');
      } finally {
        if (active) setLoading(false);
      }
    };
    fetchInstitutions();
    return () => {
      active = false;
    };
  }, [language]);

  const getLogoUrl = (logoPath) => {
    if (!logoPath) return null;
    if (logoPath.startsWith('http') || logoPath.startsWith('data:')) return logoPath;
    return `${API_CONFIG.BASE_URL}${logoPath.startsWith('/') ? '' : '/'}${logoPath}`;
  };

  const t = TRANSLATIONS[language] || TRANSLATIONS.English;
  const q = searchInput.trim().toLowerCase();

  const filteredEntries = useMemo(() => {
    return institutions
      .map((inst) => {
        const instName = resolveLocalizedValue(inst.name, language) || '';
        const instCode = inst.code || '';
        const allServices = inst.services || [];

        if (!q) {
          return { institution: inst, visibleServices: allServices, forceExpand: false };
        }

        const orgMatches =
          instName.toLowerCase().includes(q) || instCode.toLowerCase().includes(q);

        const matchingServices = allServices.filter((svc) => {
          const sTitle = resolveLocalizedValue(svc.title || svc.name, language).toLowerCase();
          const sDesc = resolveLocalizedValue(svc.description, language).toLowerCase();
          return sTitle.includes(q) || sDesc.includes(q);
        });

        if (searchScope === 'organizations') {
          return orgMatches ? { institution: inst, visibleServices: allServices, forceExpand: false } : null;
        }
        if (searchScope === 'services') {
          return matchingServices.length > 0
            ? { institution: inst, visibleServices: matchingServices, forceExpand: true }
            : null;
        }
        // 'all'
        if (matchingServices.length > 0) {
          return { institution: inst, visibleServices: matchingServices, forceExpand: true };
        }
        if (orgMatches) {
          return { institution: inst, visibleServices: allServices, forceExpand: false };
        }
        return null;
      })
      .filter(Boolean);
  }, [institutions, q, searchScope, language]);

  const searchPlaceholder =
    searchScope === 'services'
      ? t.searchPlaceholderSvc
      : searchScope === 'all'
        ? t.searchPlaceholderAll
        : t.searchPlaceholderOrg;

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B1220] text-slate-900 dark:text-white transition-colors">
      <Navbar />
      <Chatbot />
      <VIPTicket />

      {/* Consistent Landing Page Navy-Gold Hero */}
      <div
        className="pt-24 pb-12 px-4 sm:px-6 text-white relative overflow-hidden"
        style={{
          background: 'linear-gradient(125deg, #24458F 0%, #1E3A7A 45%, #8B7355 75%, #D9A520 100%)',
        }}
      >
        <div className="max-w-4xl mx-auto text-center relative z-10">
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 border border-white/20 mb-4 shadow-md">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
          </div>
          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">{t.title}</h1>
          <p className="mt-2.5 text-sm sm:text-lg text-white/85 max-w-2xl mx-auto">{t.subtitle}</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 min-h-[65vh]">
        {/* Unified Search Bar (Organizations / Services / All) matching Reference Design */}
        <form
          onSubmit={(e) => e.preventDefault()}
          className="max-w-xl mx-auto mb-10 flex items-center rounded-2xl border border-slate-200 dark:border-[#263248] bg-white dark:bg-[#131C2E] shadow-lg overflow-hidden"
        >
          <select
            value={searchScope}
            onChange={(e) => setSearchScope(e.target.value)}
            aria-label="Search filter"
            className="h-12 bg-slate-50 dark:bg-[#172236] border-r border-slate-200 dark:border-[#263248] px-3.5 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
          >
            <option value="organizations">{t.scopeOrganizations}</option>
            <option value="services">{t.scopeServices}</option>
            <option value="all">{t.scopeAll}</option>
          </select>

          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={searchPlaceholder}
            className="flex-1 min-w-0 h-12 bg-transparent px-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
          />

          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="px-2 text-slate-400 hover:text-slate-600 dark:hover:text-white text-sm"
              aria-label="Clear search"
            >
              ✕
            </button>
          )}

          <button
            type="submit"
            className="h-12 px-5 sm:px-6 bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-bold transition-colors shrink-0"
          >
            {t.searchBtn}
          </button>
        </form>

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-14 w-14 border-t-4 border-b-4 border-[#1D4ED8]" />
          </div>
        ) : error ? (
          <div className="text-center py-16">
            <p className="text-red-500 dark:text-red-400 text-base font-semibold">{t.error}</p>
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="text-center py-16 space-y-3">
            <p className="text-slate-600 dark:text-slate-400 text-base font-medium">{t.noResults}</p>
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="rounded-xl bg-[#1D4ED8] text-white px-4 py-2 text-xs font-bold"
              >
                {t.clearSearch}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-start">
            {filteredEntries.map(({ institution, visibleServices, forceExpand }) => {
              const instName = resolveLocalizedValue(institution.name, language) || '';
              const logoUrl = getLogoUrl(institution.logo || institution.icon);
              const isExpanded = forceExpand || expandedInstitutionId === institution.id;
              const activeService = selectedServiceByInst[institution.id] || null;

              const toggleCard = () => {
                if (expandedInstitutionId === institution.id) {
                  setExpandedInstitutionId(null);
                  setSelectedServiceByInst((prev) => ({ ...prev, [institution.id]: null }));
                } else {
                  setExpandedInstitutionId(institution.id);
                }
              };

              return (
                <div
                  key={institution.id}
                  className={`rounded-2xl transition-all duration-200 overflow-hidden border ${
                    isExpanded
                      ? 'bg-white dark:bg-[#161E2E] border-[#1D4ED8] border-t-2 border-t-[#CB9D2A] shadow-xl'
                      : 'bg-white dark:bg-[#161E2E] border-slate-200 dark:border-[#243044] hover:border-slate-300 dark:hover:border-[#334155] shadow-md'
                  }`}
                >
                  <div className="p-6">
                    {/* Centered White Logo Frame */}
                    <button
                      type="button"
                      onClick={toggleCard}
                      className="w-full flex flex-col items-center focus:outline-none group"
                    >
                      <div className="w-24 h-24 rounded-2xl bg-slate-100 dark:bg-[#243044] p-2.5 flex items-center justify-center mb-5 shadow-inner">
                        <div className="w-full h-full rounded-full bg-white flex items-center justify-center p-2 overflow-hidden">
                          {logoUrl ? (
                            <img src={logoUrl} alt={instName} className="w-full h-full object-contain" />
                          ) : (
                            <span className="text-2xl font-extrabold text-[#24458F]">
                              {instName.charAt(0)}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Full-Width Institution Title Pill Button */}
                      <div
                        className={`w-full rounded-xl px-4 py-3 text-center text-sm font-bold transition-colors ${
                          isExpanded
                            ? 'bg-[#1D4ED8] text-white shadow-md'
                            : 'bg-slate-100 dark:bg-[#2B3749] text-slate-900 dark:text-slate-100 group-hover:bg-[#1D4ED8] group-hover:text-white'
                        }`}
                      >
                        <span>{instName}</span>
                        {institution.code && (
                          <span className="ml-1.5 opacity-85">({institution.code})</span>
                        )}
                      </div>
                    </button>

                    {/* Expanded Inline View */}
                    {isExpanded && (
                      <div className="mt-5 pt-2">
                        {!activeService ? (
                          <div className="space-y-1.5">
                            {visibleServices.length > 0 ? (
                              visibleServices.map((svc) => (
                                <button
                                  key={svc.id}
                                  type="button"
                                  onClick={() => {
                                    setExpandedInstitutionId(institution.id);
                                    setSelectedServiceByInst((prev) => ({
                                      ...prev,
                                      [institution.id]: svc,
                                    }));
                                  }}
                                  className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E293B] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors flex items-center justify-between gap-2"
                                >
                                  <span>{resolveLocalizedValue(svc.title || svc.name, language)}</span>
                                  <span className="text-xs opacity-50">›</span>
                                </button>
                              ))
                            ) : (
                              <p className="text-xs text-slate-400 text-center py-3">{t.noServices}</p>
                            )}
                          </div>
                        ) : (
                          /* Inline Service Detail Card matching Image 2 */
                          <div className="space-y-4">
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedServiceByInst((prev) => ({
                                  ...prev,
                                  [institution.id]: null,
                                }))
                              }
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 dark:bg-[#2B3749] hover:bg-slate-200 dark:hover:bg-[#37455B] px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                            >
                              <span>‹ ← {t.backToServices}</span>
                            </button>

                            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                              {resolveLocalizedValue(activeService.title || activeService.name, language)}
                            </h3>

                            {(activeService.requirements || activeService.requiredDocuments) && (
                              <div className="rounded-xl bg-slate-50 dark:bg-[#1C273A] border border-slate-200 dark:border-[#2B3749] p-3.5">
                                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                                  {t.documentsRequired}
                                </p>
                                <ul className="space-y-1.5">
                                  {(activeService.requirements || activeService.requiredDocuments || []).map((req, idx) => (
                                    <li key={idx} className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2">
                                      <span className="text-[#3B82F6] font-bold mt-0.5">•</span>
                                      <span>{resolveLocalizedValue(req, language)}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                              <div className="rounded-xl bg-slate-50 dark:bg-[#1C273A] border border-slate-200 dark:border-[#2B3749] p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  {t.processingTime}
                                </p>
                                <p className="mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                  {activeService.duration ||
                                    (activeService.processingDays ? `${activeService.processingDays} days` : '—')}
                                </p>
                              </div>

                              <div className="rounded-xl bg-slate-50 dark:bg-[#1C273A] border border-slate-200 dark:border-[#2B3749] p-3">
                                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  {t.serviceFee}
                                </p>
                                <p className="mt-1 text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                                  {activeService.cost ||
                                    (activeService.estimatedFee === null || activeService.estimatedFee === undefined
                                      ? t.noneFee
                                      : activeService.estimatedFee === 0
                                        ? t.freeFee
                                        : `${activeService.estimatedFee} ETB`)}
                                </p>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
};

export default ServiceCatalogue;
