import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const ABOUT_ROUTES = ['/about-us', '/news', '/videos', '/announcements', '/gallery'];

const Navbar = ({ forceSolid = false }) => {
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'English');
  const [showLanguageDropdown, setShowLanguageDropdown] = useState(false);
  const [showAboutDropdown, setShowAboutDropdown] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(true);
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const navigate = useNavigate();
  const location = useLocation();

  const languages = ['English', 'Amharic', 'Sidama'];

  const translations = {
    English: {
      home: 'Home',
      institutions: 'Institutions',
      services: 'Services',
      contact: 'Contact',
      serviceCatalogue: 'Service Catalogue',
      about: 'About',
      aboutUs: 'About Us',
      news: 'News',
      videos: 'Videos',
      announcements: 'Announcements',
      gallery: 'Gallery',
      vipLive: 'Live Queue',
    },
    Amharic: {
      home: 'ዋና ገጽ',
      institutions: 'ተቋማት',
      services: 'አገልግሎቶች',
      contact: 'ያግኙን',
      serviceCatalogue: 'የአገልግሎት ዝርዝር',
      about: 'ስለ',
      aboutUs: 'ስለ እኛ',
      news: 'ዜና',
      videos: 'ቪዲዮዎች',
      announcements: 'ማስታወቂያዎች',
      gallery: 'ማዕከለ-ስዕላት',
      vipLive: 'የቀጥታ ሰልፍ',
    },
    Sidama: {
      home: 'Umi Qoola',
      institutions: 'Qoqqowu Biiro',
      services: 'Oosuwa',
      contact: 'Nooro Qoolate',
      serviceCatalogue: 'Oosuwa Diramate',
      about: 'Nooni',
      aboutUs: 'Nooni Mashala',
      news: 'Odoosu',
      videos: 'Videyo',
      announcements: 'Beekisuute',
      gallery: 'Gaaleri',
      vipLive: 'Imaalu Kiiro',
    },
  };

  useEffect(() => {
    const updateScrollAndSection = () => {
      setIsScrolled(window.scrollY > 50);

      if (location.pathname === '/') {
        const sections = ['contact', 'services', 'institutions', 'home'];
        const scrollAnchor = window.scrollY + 180;
        let current = 'home';
        for (const id of sections) {
          const el = document.getElementById(id);
          if (el) {
            const top = el.getBoundingClientRect().top + window.scrollY;
            if (scrollAnchor >= top) {
              current = id;
              break;
            }
          }
        }
        setActiveSection(current);
      }
    };

    updateScrollAndSection();
    window.addEventListener('scroll', updateScrollAndSection, { passive: true });
    return () => window.removeEventListener('scroll', updateScrollAndSection);
  }, [location.pathname]);

  useEffect(() => {
    const savedDarkMode = localStorage.getItem('darkMode');
    const isDarkMode = savedDarkMode === null ? true : savedDarkMode === 'true';
    setDarkMode(isDarkMode);

    const html = document.documentElement;
    if (isDarkMode) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }

    const savedLanguage = localStorage.getItem('language');
    if (savedLanguage) {
      setLanguage(savedLanguage);
    }

    const onLanguageEvent = (event) => {
      if (event.detail) setLanguage(event.detail);
    };
    window.addEventListener('languageChange', onLanguageEvent);

    const handleClickOutside = (event) => {
      if (showAboutDropdown && !event.target.closest('.about-dropdown-container')) {
        setShowAboutDropdown(false);
      }
      if (showLanguageDropdown && !event.target.closest('.language-dropdown-container')) {
        setShowLanguageDropdown(false);
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => {
      window.removeEventListener('languageChange', onLanguageEvent);
      document.removeEventListener('click', handleClickOutside);
    };
  }, [showAboutDropdown, showLanguageDropdown]);

  const toggleDarkMode = () => {
    const newDarkMode = !darkMode;
    setDarkMode(newDarkMode);
    localStorage.setItem('darkMode', String(newDarkMode));

    const html = document.documentElement;
    if (newDarkMode) {
      html.classList.add('dark');
    } else {
      html.classList.remove('dark');
    }
    window.dispatchEvent(new Event('resize'));
  };

  const handleLanguageSelect = (lang) => {
    setLanguage(lang);
    setShowLanguageDropdown(false);
    localStorage.setItem('language', lang);
    window.dispatchEvent(new CustomEvent('languageChange', { detail: lang }));
  };

  const closeOpenOverlays = () => {
    setMobileMenuOpen(false);
    setShowAboutDropdown(false);
    window.dispatchEvent(new CustomEvent('closeVipModal'));
  };

  const scrollToSection = (sectionId) => {
    closeOpenOverlays();
    setActiveSection(sectionId);

    if (location.pathname !== '/') {
      navigate('/', { state: { scrollTo: sectionId } });
      return;
    }

    setTimeout(() => {
      const element = document.getElementById(sectionId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 30);
  };

  const handleNavigation = (path) => {
    closeOpenOverlays();

    if (path.includes('#')) {
      const [pathname, hash] = path.split('#');
      navigate(pathname, { state: { scrollTo: hash } });
    } else {
      navigate(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (location.state?.scrollTo) {
      setTimeout(() => {
        const element = document.getElementById(location.state.scrollTo);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    }
  }, [location]);

  const t = translations[language] || translations.English;
  const isHomePage = location.pathname === '/';
  const isAboutActive = ABOUT_ROUTES.includes(location.pathname);
  const isCatalogueActive = location.pathname === '/service-catalogue';
  const showSolidNav = forceSolid || isScrolled || !isHomePage;

  const isNavItemActive = (id) => {
    if (forceSolid) return false;
    if (id === 'service-catalogue') return isCatalogueActive;
    if (id === 'about') return isAboutActive;
    if (!isHomePage) return false;
    return activeSection === id;
  };

  const desktopLinkClass = (active) =>
    `px-2 xl:px-2.5 py-2 text-[13.5px] xl:text-[15px] transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'text-[#FACC15] font-bold'
        : 'text-white/95 font-medium hover:text-[#FACC15]'
    }`;

  return (
    <>
      <nav
        className="fixed top-0 left-0 right-0 z-50 h-16 transition-all duration-500 ease-in-out"
        style={{
          background: showSolidNav
            ? 'linear-gradient(to right, #24458F 0%, #1E3A7A 45%, #8B7355 72%, #D9A520 100%)'
            : 'transparent',
          backdropFilter: showSolidNav ? 'none' : 'blur(10px)',
          WebkitBackdropFilter: showSolidNav ? 'none' : 'blur(10px)',
          boxShadow: showSolidNav
            ? '0 4px 6px -1px rgba(0, 0, 0, 0.12), 0 2px 4px -1px rgba(0, 0, 0, 0.08)'
            : 'none',
          border: 'none',
        }}
      >
        <div className="flex items-center justify-between h-full px-4 sm:px-6 gap-2">
          {/* Logo */}
          <button
            type="button"
            onClick={() => handleNavigation('/')}
            className="flex items-center gap-2 z-50 shrink-0"
          >
            <img
              src="/icons/splash_emblem.png"
              alt="Hawassa Mesob Logo"
              className="h-10 w-10 sm:h-11 sm:w-11 rounded-full object-cover shrink-0"
              style={{ animation: 'spin-slow 8s linear infinite' }}
            />
          </button>

          {/* Desktop Navigation Links */}
          <div className="hidden lg:flex items-center gap-2 xl:gap-5 ml-4 xl:ml-8 min-w-0">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className={desktopLinkClass(isNavItemActive('home'))}
            >
              {t.home}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('institutions')}
              className={desktopLinkClass(isNavItemActive('institutions'))}
            >
              {t.institutions}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('services')}
              className={desktopLinkClass(isNavItemActive('services'))}
            >
              {t.services}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className={desktopLinkClass(isNavItemActive('contact'))}
            >
              {t.contact}
            </button>
            <button
              type="button"
              onClick={() => handleNavigation('/service-catalogue')}
              className={desktopLinkClass(isNavItemActive('service-catalogue'))}
            >
              {t.serviceCatalogue}
            </button>
            <button
              type="button"
              onClick={() => handleNavigation('/vip-dashboard')}
              className="group inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs xl:text-[13.5px] font-bold bg-[#CB9D2A] text-white hover:bg-[#b8892a] hover:scale-105 transition-all shadow-md ml-1 whitespace-nowrap shrink-0"
            >
              <span className="relative flex h-2 w-2 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              <span>{t.vipLive || 'Live Queue'}</span>
            </button>

            {/* About Dropdown */}
            <div className="relative about-dropdown-container shrink-0">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAboutDropdown(!showAboutDropdown);
                }}
                className={`${desktopLinkClass(isNavItemActive('about'))} flex items-center gap-1`}
              >
                <span>{t.about}</span>
                <svg
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${showAboutDropdown ? 'rotate-180' : ''}`}
                  fill="currentColor"
                  viewBox="0 0 20 20"
                >
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {showAboutDropdown && (
                <div className="absolute top-full left-0 mt-1 w-48 bg-white dark:bg-gray-800 rounded-lg shadow-lg py-2 z-50">
                  {[
                    { path: '/about-us', label: t.aboutUs },
                    { path: '/news', label: t.news },
                    { path: '/videos', label: t.videos },
                    { path: '/announcements', label: t.announcements },
                    { path: '/gallery', label: t.gallery },
                  ].map((item) => (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => handleNavigation(item.path)}
                      className={`w-full text-left px-4 py-2 text-sm transition-colors ${
                        location.pathname === item.path
                          ? 'bg-[#294491] text-[#FACC15] font-bold'
                          : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Dark Mode Toggle */}
            <button
              type="button"
              onClick={toggleDarkMode}
              className="ml-2 xl:ml-3 p-2 rounded-full bg-white dark:bg-[#374151] hover:bg-gray-200 dark:hover:bg-gray-500 hover:scale-105 transition-all duration-200 shadow-sm shrink-0"
              aria-label="Toggle dark mode"
            >
              {darkMode ? (
                <svg className="w-4 h-4 xl:w-5 xl:h-5 text-gray-800 dark:text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                <svg className="w-4 h-4 xl:w-5 xl:h-5 text-gray-800" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                </svg>
              )}
            </button>

            {/* Language Selector */}
            <div className="relative language-dropdown-container shrink-0">
              <button
                type="button"
                onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                className="flex items-center gap-1.5 px-3 xl:px-3.5 py-1.5 bg-white dark:bg-[#374151] text-gray-800 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-500 font-medium transition-all duration-200 whitespace-nowrap shadow-sm text-xs xl:text-sm rounded-full"
              >
                <span className="text-sm xl:text-base">🌐</span>
                <span>{language}</span>
                <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {showLanguageDropdown && (
                <div className="absolute right-0 mt-2 w-40 bg-white dark:bg-gray-800 rounded-lg shadow-lg py-2 z-50">
                  {languages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleLanguageSelect(lang)}
                      className={`w-full text-left px-4 py-2 text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
                        language === lang ? 'bg-[#3d5a99] text-white hover:bg-[#2d4a7f]' : 'text-gray-700 dark:text-gray-200'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Mobile Right Side: Dark Mode + Language + Hamburger */}
          <div className="flex lg:hidden items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-full bg-white dark:bg-[#374151] hover:bg-gray-200 dark:hover:bg-gray-500 transition-all duration-200 shadow-sm"
              aria-label="Toggle dark mode"
            >
              {darkMode ? (
                <svg className="w-4 h-4 text-gray-800 dark:text-white" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M10 2a1 1 0 011 1v1a1 1 0 11-2 0V3a1 1 0 011-1zm4 8a4 4 0 11-8 0 4 4 0 018 0zm-.464 4.95l.707.707a1 1 0 001.414-1.414l-.707-.707a1 1 0 00-1.414 1.414zm2.12-10.607a1 1 0 010 1.414l-.706.707a1 1 0 11-1.414-1.414l.707-.707a1 1 0 011.414 0zM17 11a1 1 0 100-2h-1a1 1 0 100 2h1zm-7 4a1 1 0 011 1v1a1 1 0 11-2 0v-1a1 1 0 011-1zM5.05 6.464A1 1 0 106.465 5.05l-.708-.707a1 1 0 00-1.414 1.414l.707.707zm1.414 8.486l-.707.707a1 1 0 01-1.414-1.414l.707-.707a1 1 0 011.414 1.414zM4 11a1 1 0 100-2H3a1 1 0 000 2h1z"
                    clipRule="evenodd"
                  />
                </svg>
              ) : (
                <svg className="w-4 h-4 text-gray-800" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M17.293 13.293A8 8 0 016.707 2.707a8.001 8.001 0 1010.586 10.586z" />
                </svg>
              )}
            </button>

            <div className="relative language-dropdown-container">
              <button
                type="button"
                onClick={() => setShowLanguageDropdown(!showLanguageDropdown)}
                className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 bg-white dark:bg-[#374151] text-gray-800 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-500 font-medium transition-all duration-200 shadow-sm text-xs rounded-full whitespace-nowrap"
              >
                <span className="text-sm">🌐</span>
                <span className="hidden sm:inline">{language}</span>
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                  <path
                    fillRule="evenodd"
                    d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                    clipRule="evenodd"
                  />
                </svg>
              </button>

              {showLanguageDropdown && (
                <div className="absolute right-0 mt-2 w-32 sm:w-40 bg-white dark:bg-gray-800 rounded-lg shadow-lg py-2 z-50">
                  {languages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => handleLanguageSelect(lang)}
                      className={`w-full text-left px-3 sm:px-4 py-2 text-xs sm:text-sm hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors ${
                        language === lang ? 'bg-[#3d5a99] text-white hover:bg-[#2d4a7f]' : 'text-gray-700 dark:text-gray-200'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20 transition-colors"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Mobile Menu Drawer */}
      <div
        className={`fixed top-16 right-0 bottom-0 w-64 sm:w-80 bg-white dark:bg-gray-800 shadow-xl z-40 transform transition-transform duration-300 ease-in-out lg:hidden ${
          mobileMenuOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full overflow-y-auto">
          <div className="p-4 space-y-2">
            {[
              { id: 'home', label: t.home, action: () => scrollToSection('home') },
              { id: 'institutions', label: t.institutions, action: () => scrollToSection('institutions') },
              { id: 'services', label: t.services, action: () => scrollToSection('services') },
              { id: 'contact', label: t.contact, action: () => scrollToSection('contact') },
              { id: 'service-catalogue', label: t.serviceCatalogue, action: () => handleNavigation('/service-catalogue') },
            ].map((item) => {
              const active = isNavItemActive(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.action}
                  className={`w-full text-left px-4 py-3 rounded-lg transition-colors font-semibold ${
                    active
                      ? 'bg-[#294491] text-[#FACC15]'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => handleNavigation('/vip-dashboard')}
              className="w-full flex items-center justify-between px-4 py-3 bg-[#CB9D2A]/10 text-[#CB9D2A] hover:bg-[#CB9D2A]/20 rounded-lg transition-colors font-bold whitespace-nowrap"
            >
              <span className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span>{t.vipLive || 'Live VIP Queue'}</span>
              </span>
              <span className="text-xs bg-[#CB9D2A] text-white px-2 py-0.5 rounded-full font-semibold">LIVE</span>
            </button>

            <div className="border-t border-gray-200 dark:border-gray-700 pt-2 mt-2">
              <p className="px-4 py-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase">{t.about}</p>
              {[
                { path: '/about-us', label: t.aboutUs },
                { path: '/news', label: t.news },
                { path: '/videos', label: t.videos },
                { path: '/announcements', label: t.announcements },
                { path: '/gallery', label: t.gallery },
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => handleNavigation(item.path)}
                  className={`w-full text-left px-4 py-3 rounded-lg transition-colors ${
                    location.pathname === item.path
                      ? 'bg-[#294491] text-[#FACC15] font-bold'
                      : 'text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Navbar;
