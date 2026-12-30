import { useState, useRef, useEffect } from 'react';
import { API_CONFIG, getLocaleCode } from '../config/api';

const FAQS = [
  {
    id: 'vip-pass',
    category: 'VIP Pass',
    icon: '🎫',
    question: {
      en: 'How do I book a VIP Ticket and what does it cost?',
      am: 'የቪአይፒ ትኬት እንዴት እቆርጣለሁ፣ ክፍያው ስንት ነው?',
      sid: 'VIP tikete hiitto doorreemmo nna waaggi me’eeti?'
    },
    answer: {
      en: 'You can book a VIP Ticket directly on this website! Click the gold "VIP Ticket" button on the bottom left. Select all services you need from any institution, fill out your name and phone number, and complete payment (1,000 ETB flat fee covering all selected services). You get instant priority queue access and a downloadable digital QR pass.',
      am: 'የቪአይፒ ትኬት በቀላሉ በዚህ ድረ-ገጽ ላይ መቁረጥ ይችላሉ! በግራ በኩል ያለውን የወርቅ "VIP Ticket" ቁልፍ ይጫኑ። የሚፈልጓቸውን አገልግሎቶች ይምረጡ፣ ስምዎንና ስልክዎን ያስገቡ፣ ከዚያም 1,000 ብር ጠቅላላ ክፍያ ይፈጽሙ (ሁሉንም አገልግሎቶች ያካትታል)። ፈጣን የቅድሚያ ወረፋ እና ዲጂታል QR ኮድ ትኬት ያገኛሉ።',
      sid: 'VIP tikete afi’ra dandiitinanni! Wodho widoonni noo warkee "VIP Ticket" doobbillooto kikki\'ne. Biirotewiinni hasidhinoonni oosate doorre, sunti fi bilbila eessine, 1,000 birra baattine yannate kaiminni digital QR paase afidhinoonni.'
    }
  },
  {
    id: 'fayda-id',
    category: 'National ID',
    icon: '🆔',
    question: {
      en: 'How do I register for a Fayda National Digital ID?',
      am: 'የፋይዳ ብሔራዊ ዲጂታል መታወቂያ እንዴት ማውጣት እችላለሁ?',
      sid: 'Fayda dagate wolooma hiitto borreessisi’reemmo?'
    },
    answer: {
      en: 'Fayda National ID enrollment is 100% FREE at Hawassa MESOB Center! Bring a renewed Kebele ID, Passport, or Birth Certificate. Biometrics (photo, 10 fingerprints, iris scan) are captured on-site (ages 5+; infants/toddlers not eligible). The process takes 8–10 minutes and your FIN number is sent by SMS.',
      am: 'የፋይዳ ብሔራዊ መታወቂያ ምዝገባ በሀዋሳ መሶብ ማዕከል 100% ነፃ ነው! የታደሰ የቀበሌ መታወቂያ፣ ፓስፖርት ወይም የልደት ምስክር ወረቀት ይዘው ይምጡ። የጣት አሻራ፣ ፎቶ እና የአይን ባዮሜትሪክስ ይሰጣል (ዕድሜ 5 ዓመትና ከዚያ በላይ)። 8–10 ደቂቃ ይወስዳል፤ የፋይዳ ቁጥርዎ በኤስኤምኤስ ይደርስዎታል።',
      sid: 'Fayda dagate wolooma Hawaasa MESOOBE Bayicho 100% baatooshshu nookkiha (Free)! Qabaleete wolooma woy paaspoorte adhitine daa hasiissanno. 8–10 daqiiqara ka\'anno.'
    }
  },
  {
    id: 'hours-location',
    category: 'Center Info',
    icon: '⏰',
    question: {
      en: 'What are Hawassa MESOB Center working hours and location?',
      am: 'የሀዋሳ መሶብ ማዕከል የስራ ሰዓት እና አድራሻ የት ነው?',
      sid: 'Hawaasa MESOOBE bayichoho loosu yanna nna bayichi maate?'
    },
    answer: {
      en: 'Hawassa MESOB Center is located in the heart of Hawassa City, Sidama Region. Operating hours are Monday to Friday: 8:00 AM – 5:00 PM (open through lunch for essential desks), and Saturday: 8:00 AM – 12:30 PM. Closed on Sundays and public holidays.',
      am: 'የሀዋሳ መሶብ ማዕከል በሀዋሳ ከተማ እምብርት ላይ ይገኛል። የስራ ሰዓት፦ ከሰኞ እስከ አርብ ከጠዋቱ 2:00 እስከ ቀኑ 11:00 (ምሳ ሰዓት ክፍት የሆኑ መስኮቶች አሉ)፣ ቅዳሜ ከጠዋቱ 2:00 እስከ ቀኑ 6:30 ነው። እሁድ እና በበዓላት ዝግ ነው።',
      sid: 'Hawaasa MESOOBE Bayichi Hawaasa Katama giddo afamanno. Loosu yanna Sanyoho - Jimata: 2:00 - 11:00 sa’ate, Qidaame: 2:00 - 6:30 sa’ate.'
    }
  },
  {
    id: 'institutions-list',
    category: 'Institutions',
    icon: '🏢',
    question: {
      en: 'Which public institutions operate at Hawassa MESOB Center?',
      am: 'በሀዋሳ መሶብ ማዕከል ምን ምን የመንግስት ተቋማት አሉ?',
      sid: 'Hawaasa MESOOBE Bayicho hiikku gashshooti biirooti afantanno?'
    },
    answer: {
      en: 'Hawassa MESOB hosts 13+ public institutions under one roof including: Immigration and Citizenship Service (ICS), Fayda National ID, Hawassa Revenues Authority (TIN), Trade and Industry Bureau, Transport Bureau, Ethiopian Electric Utility (EEU), Ethio Telecom, Commercial Bank of Ethiopia (CBE), Sidama Bank, Ethiopian Post, Vital Events Registration, and more.',
      am: 'ከ13 በላይ የመንግስት ተቋማት በአንድ ጣሪያ ሥር ይገኛሉ፦ የኢሚግሬሽንና ዜግነት አገልግሎት (ቢጫ ካርድ)፣ የፋይዳ ብሔራዊ መታወቂያ፣ የገቢዎች ባለስልጣን (ቲን ቁጥር)፣ ንግድና ኢንዱስትሪ፣ ትራንስፖርት፣ የኢትዮጵያ ኤሌክትሪክ፣ ኢትዮ ቴሌኮም፣ የኢትዮጵያ ንግድ ባንክ፣ ሲዳማ ባንክ፣ ፖስታ አገልግሎት እና የወሳኝ ኩነቶች ምዝገባ።',
      sid: '13 roore gashshootu biirooti afantanno: Imigreeshiinete agurro, Fayda, Gibiru biiro (TIN), Daldalu biiro, Elektirike, Tele, CBE baanke, Sidaamu baanke, Poostannaho.'
    }
  },
  {
    id: 'electric-recharge',
    category: 'Utilities',
    icon: '⚡',
    question: {
      en: 'How do I recharge my prepaid electric meter at MESOB?',
      am: 'የቅድመ ክፍያ ኤሌክትሪክ ቆጣሪ ካርድ እንዴት እሞላለሁ?',
      sid: 'Balaxe baantanni elektirike kaarde hiitto wonsheemmo?'
    },
    answer: {
      en: 'Prepaid electric recharge is provided by Ethiopian Electric Utility (EEU) at Hawassa MESOB Center. Simply bring your prepaid meter card. There is 0 ETB service fee and token generation takes under 2 minutes.',
      am: 'የኤሌክትሪክ ቆጣሪ ካርድ በኢትዮጵያ ኤሌክትሪክ አገልግሎት መስኮት ወዲያውኑ ይሞላል። የቆጣሪ ካርድዎን ብቻ ይዘው ይምጡ። የአገልግሎት ክፍያ ነፃ (0 ብር) ሲሆን 2 ደቂቃ ብቻ ይወስዳል።',
      sid: 'Itiyoophiyu Elektirike Agurro Hawaasa MESOOBE Bayicho giddo balaxe baantanni kaarde wonshanno. 0 ETB baatooshshinni 2 daqiiqa giddo uyinanni.'
    }
  },
  {
    id: 'yellow-card',
    category: 'Immigration',
    icon: '🌍',
    question: {
      en: 'What are the requirements for Ethiopian Origin ID (Yellow Card)?',
      am: 'የትውልደ ኢትዮጵያውያን መታወቂያ (ቢጫ ካርድ) መስፈርቶች ምንድን ናቸው?',
      sid: 'Bicha kaarde (Itiyoophiyu Dhalote Wolooma) hasiissannori maate?'
    },
    answer: {
      en: 'For Ethiopian Origin ID (Yellow Card): Bring a valid foreign passport (>6 months validity), copy of entry visa, proof of Ethiopian origin (previous Ethiopian passport or certified birth certificate), parents ID/passport if applicable, and photos. Fee: 300 USD regular / 400 USD urgent. In-person appearance is mandatory.',
      am: 'ለቢጫ ካርድ፦ ከ6 ወር በላይ የሚያገለግል የውጭ ፓስፖርት፣ የመግቢያ ቪዛ ኮፒ፣ የትውልድ ማረጋገጫ (የቀድሞ የኢትዮጵያ ፓስፖርት ወይም የተረጋገጠ የልደት ሰርተፍኬት)፣ የወላጆች መታወቂያ እና ፎቶግራፍ። ክፍያ፦ 300 USD (መደበኛ) / 400 USD (አጣዳፊ)። በአካል መቅረብ ግዴታ ነው።',
      sid: 'Bicha kaarde afi’rate: 6 agana sa’e loosanno wole gobbate paaspoorte, viizate kopppe, Itiyoophiyu dhalote kaimi wolooma, annu/amate wolooma nna foote hasiissanno.'
    }
  }
];

const FAQ_CATEGORIES = ['All', 'VIP Pass', 'National ID', 'Institutions', 'Utilities', 'Center Info', 'Immigration'];

const Chatbot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState(() => localStorage.getItem('language') || 'English');
  const [showFaqPanel, setShowFaqPanel] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [messages, setMessages] = useState(() => [
    {
      type: 'bot',
      text:
        language === 'Amharic'
          ? 'ሰላም! ወደ ሀዋሳ ከተማ መሶብ AI ረዳት እንኳን ደህና መጡ። ዛሬ እንዴት ልረዳዎ እችላለሁ? ስለ ከተማ አገልግሎቶች፣ ተቋማት፣ የቪአይፒ ትኬት ወይም ስለሚፈለጉ ሰነዶች መጠየቅ ይችላሉ።'
          : language === 'Sidama'
          ? 'Keero! Hawaasa Katama MESOB AI Kaa’laanchoho bagaan daggini. Techo ma garinni kaa’lo’ne? Gashshootu biirooti, oosate, VIP tikete daafira xa’ma dandiitinanni.'
          : 'Hello! Welcome to Hawassa City Mesob AI Assistant. How can I help you today? You can ask me about city services, institutions, VIP tickets, or required documents.',
      timestamp: new Date()
    }
  ]);
  const [inputMessage, setInputMessage] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const messagesEndRef = useRef(null);
  const chatWindowRef = useRef(null);
  const toggleBtnRef = useRef(null);

  // Listen for language changes across the app
  useEffect(() => {
    const handleLanguageChange = (event) => {
      setLanguage(event.detail);
    };
    window.addEventListener('languageChange', handleLanguageChange);
    return () => window.removeEventListener('languageChange', handleLanguageChange);
  }, []);

  // Dismiss chatbot when clicking anywhere in the system outside the chat window and launcher button
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event) => {
      if (chatWindowRef.current && chatWindowRef.current.contains(event.target)) {
        return;
      }
      if (toggleBtnRef.current && toggleBtnRef.current.contains(event.target)) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isTyping, isOpen]);

  const getLocalizedFaq = (faq) => {
    const locale = getLocaleCode(language);
    const q = faq.question[locale] || faq.question.en;
    const a = faq.answer[locale] || faq.answer.en;
    return { question: q, answer: a };
  };

  const handleSendMessage = async (e, textOverride) => {
    if (e) e.preventDefault();
    const query = (textOverride !== undefined ? textOverride : inputMessage).trim();
    if (!query) return;

    // Check if query matches a curated FAQ
    const matchingFaq = FAQS.find((f) => {
      const qEn = f.question.en.toLowerCase();
      const qAm = (f.question.am || '').toLowerCase();
      const qSid = (f.question.sid || '').toLowerCase();
      const lower = query.toLowerCase();
      return lower === qEn || lower === qAm || lower === qSid || qEn.includes(lower) || lower.includes(qEn);
    });

    const userMessage = {
      type: 'user',
      text: query,
      timestamp: new Date()
    };

    setMessages((prev) => [...prev, userMessage]);
    if (textOverride === undefined) {
      setInputMessage('');
    }
    setShowFaqPanel(false);
    setIsTyping(true);

    try {
      const locale = getLocaleCode(language);
      const response = await fetch(`${API_CONFIG.BASE_URL}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          message: query,
          locale
        })
      });

      if (!response.ok) {
        throw new Error('Server returned an error');
      }

      const data = await response.json();
      const rawText = data.response || data.reply || data.answer || data.message || data.text;

      const botMessage = {
        type: 'bot',
        text: rawText || (matchingFaq ? getLocalizedFaq(matchingFaq).answer : 'Thank you for contacting Hawassa City MESOB.'),
        timestamp: new Date()
      };

      setMessages((prev) => [...prev, botMessage]);
    } catch (error) {
      console.warn('Chatbot fallback:', error);
      // If server is unreachable or offline, deliver the curated FAQ response or localized fallback
      let fallbackText = '';
      if (matchingFaq) {
        fallbackText = getLocalizedFaq(matchingFaq).answer;
      } else if (language === 'Amharic') {
        fallbackText =
          'ይቅርታ፣ አገልጋዩን ማግኘት አልቻልኩም። ስለ ቪአይፒ ትኬት፣ ፋይዳ መታወቂያ ወይም የሀዋሳ መሶብ ማዕከል አገልግሎቶች ከታች ካሉት የFAQ አማራጮች መምረጥ ይችላሉ።';
      } else if (language === 'Sidama') {
        fallbackText =
          'Kaa’lo afi’ra didandiinsoonni. VIP tikete, Fayda wolooma woy Hawaasa MESOOBE oosate daafira woroonni noo FAQ doorre afidhinoonni.';
      } else {
        fallbackText =
          'I am having trouble reaching the main server. You can explore our quick FAQs below or ask about VIP tickets, Fayda ID, and Hawassa MESOB services.';
      }

      setMessages((prev) => [
        ...prev,
        {
          type: 'bot',
          text: fallbackText,
          timestamp: new Date()
        }
      ]);
    } finally {
      setIsTyping(false);
    }
  };

  const handleClearChat = () => {
    const greeting =
      language === 'Amharic'
        ? 'ውይይቱ ጸድቷል። እንዴት ልረዳዎ እችላለሁ?'
        : language === 'Sidama'
        ? 'Hasaawu qulqullaawi. Hiitto kaa’lo’ne?'
        : 'Chat cleared. How can I assist you with Hawassa MESOB Center today?';
    setMessages([
      {
        type: 'bot',
        text: greeting,
        timestamp: new Date()
      }
    ]);
  };

  const renderFormattedText = (text) => {
    if (!text) return null;
    const lines = text.split('\n');

    return lines.map((line, lIdx) => {
      // Parse markdown bold **word**
      const parts = [];
      let remaining = line;
      const regex = /\*\*(.+?)\*\*/g;
      let lastIndex = 0;
      let match;

      while ((match = regex.exec(line)) !== null) {
        if (match.index > lastIndex) {
          parts.push(line.substring(lastIndex, match.index));
        }
        parts.push(
          <strong key={match.index} className="font-extrabold text-slate-900 dark:text-white">
            {match[1]}
          </strong>
        );
        lastIndex = regex.lastIndex;
      }
      if (lastIndex < line.length) {
        parts.push(line.substring(lastIndex));
      }

      const isBullet = line.trim().startsWith('•') || line.trim().startsWith('-') || /^\d+\./.test(line.trim());
      const isEmpty = line.trim() === '';

      return (
        <span
          key={lIdx}
          className={`block ${isEmpty ? 'h-2' : isBullet ? 'pl-2 py-0.5 text-gray-800 dark:text-gray-200' : 'py-0.5'}`}
        >
          {parts.length > 0 ? parts : (line || '\u00A0')}
        </span>
      );
    });
  };

  const filteredFaqs =
    selectedCategory === 'All' ? FAQS : FAQS.filter((f) => f.category === selectedCategory);

  return (
    <>
      {/* Modern Floating Toggle Button */}
      <div ref={toggleBtnRef} className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 flex items-center gap-2 group">
        {!isOpen && (
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold text-white bg-slate-900/90 dark:bg-slate-800/90 backdrop-blur-md shadow-lg border border-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
            <span>Hawassa Mesob AI</span>
          </span>
        )}

        <button
          onClick={() => setIsOpen(!isOpen)}
          className="relative p-3.5 sm:p-4 rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all duration-300 text-white flex items-center justify-center border-2 border-[#CB9D2A]/60 bg-gradient-to-tr from-[#294491] via-[#1E293B] to-[#294491]"
          style={{
            boxShadow: '0 10px 25px -5px rgba(41, 68, 145, 0.5), 0 8px 10px -6px rgba(203, 157, 42, 0.4)'
          }}
          aria-label="Toggle Hawassa City Mesob AI Assistant"
          title="Hawassa City Mesob AI Assistant"
        >
          {isOpen ? (
            <svg className="w-6 h-6 text-white transition-transform duration-200 rotate-90" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          ) : (
            <div className="relative">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                />
              </svg>
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-400 rounded-full border-2 border-[#294491] animate-pulse"></span>
            </div>
          )}
        </button>
      </div>

      {/* Modern Professional Chat Window */}
      {isOpen && (
        <div
          ref={chatWindowRef}
          className="fixed bottom-24 right-4 sm:right-6 z-50 w-[calc(100vw-2rem)] sm:w-[420px] max-w-[430px] h-[580px] sm:h-[620px] max-h-[calc(100vh-7.5rem)] bg-white dark:bg-[#0F172A] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-gray-200/90 dark:border-gray-700/80 transition-all duration-300 animate-fadeIn"
          style={{
            boxShadow: '0 25px 50px -12px rgba(15, 23, 42, 0.35)'
          }}
        >
          {/* Top Golden Accent Line */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#CB9D2A] via-[#E6CA65] to-[#CB9D2A]"></div>

          {/* Header */}
          <div className="px-5 py-4 text-white bg-gradient-to-r from-[#294491] via-[#1E293B] to-[#1E293B] flex items-center justify-between border-b border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <div className="relative w-10 h-10 rounded-full bg-white/15 p-0.5 border border-[#CB9D2A]/60 flex items-center justify-center flex-shrink-0">
                <svg className="w-5 h-5 text-[#CB9D2A]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 10V3L4 14h7v7l9-11h-7z"
                  />
                </svg>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 border-2 border-[#1E293B] rounded-full"></span>
              </div>
              <div className="min-w-0">
                <h3 className="font-extrabold text-sm sm:text-base leading-tight truncate">
                  Hawassa City Mesob AI
                </h3>
                <p className="text-[11px] text-white/80 flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                  <span>Official Virtual Assistant • Online</span>
                </p>
              </div>
            </div>

            {/* Quick Header Actions */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowFaqPanel(!showFaqPanel)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 ${
                  showFaqPanel
                    ? 'bg-[#CB9D2A] text-slate-900 shadow-sm'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
                title="Browse Frequently Asked Questions"
              >
                <span>FAQ</span>
              </button>

              <button
                type="button"
                onClick={handleClearChat}
                className="p-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                title="Clear Conversation"
                aria-label="Clear chat history"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-xl text-white/70 hover:text-white hover:bg-white/10 transition-colors"
                title="Minimize Chat"
                aria-label="Close chatbot"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>

          {/* Interactive FAQ Catalog Drawer */}
          {showFaqPanel && (
            <div className="bg-amber-50/90 dark:bg-[#1E293B] border-b border-amber-200/60 dark:border-gray-700 p-3.5 max-h-56 overflow-y-auto animate-fadeIn text-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="font-extrabold text-gray-900 dark:text-white flex items-center gap-1.5">
                  <span>💡</span>
                  <span>Frequently Asked Questions</span>
                </span>
                <span className="text-[10px] text-gray-500 dark:text-gray-400">Click to ask instantly</span>
              </div>

              {/* Categories */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none">
                {FAQ_CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-colors ${
                      selectedCategory === cat
                        ? 'bg-[#294491] text-white shadow-sm'
                        : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Questions List */}
              <div className="space-y-1.5 mt-1">
                {filteredFaqs.map((faq) => {
                  const localized = getLocalizedFaq(faq);
                  return (
                    <button
                      key={faq.id}
                      onClick={() => handleSendMessage(null, localized.question)}
                      className="w-full text-left p-2 rounded-xl bg-white dark:bg-gray-800/90 hover:bg-amber-100/60 dark:hover:bg-gray-700 transition-colors border border-amber-100 dark:border-gray-700 text-gray-800 dark:text-gray-100 font-semibold flex items-start gap-2 shadow-sm"
                    >
                      <span className="text-sm">{faq.icon}</span>
                      <span className="flex-1 text-[11px] leading-snug">{localized.question}</span>
                      <span className="text-gray-400 font-bold">→</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-gray-50/70 dark:bg-[#0B1120]">
            {messages.map((message, index) => {
              const isUser = message.type === 'user';
              return (
                <div
                  key={index}
                  className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <div className="w-7 h-7 rounded-full bg-[#294491] text-[#CB9D2A] flex items-center justify-center flex-shrink-0 text-xs font-bold border border-white/20 shadow-sm mb-1">
                      M
                    </div>
                  )}

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm shadow-sm leading-relaxed ${
                      isUser
                        ? 'bg-gradient-to-r from-[#294491] to-[#1E3A8A] text-white rounded-br-sm'
                        : 'bg-white dark:bg-[#1E293B] text-gray-800 dark:text-gray-100 rounded-bl-sm border border-gray-200/80 dark:border-gray-700/80'
                    }`}
                  >
                    {isUser ? (
                      <p className="whitespace-pre-line text-sm">{message.text}</p>
                    ) : (
                      <div className="text-xs sm:text-sm leading-relaxed">
                        {renderFormattedText(message.text)}
                      </div>
                    )}

                    <div
                      className={`text-[10px] mt-1 text-right ${
                        isUser ? 'text-white/70' : 'text-gray-400 dark:text-gray-500'
                      }`}
                    >
                      {new Date(message.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                </div>
              );
            })}

            {isTyping && (
              <div className="flex items-end gap-2 justify-start">
                <div className="w-7 h-7 rounded-full bg-[#294491] text-[#CB9D2A] flex items-center justify-center flex-shrink-0 text-xs font-bold shadow-sm mb-1">
                  M
                </div>
                <div className="bg-white dark:bg-[#1E293B] rounded-2xl rounded-bl-sm px-4 py-3 border border-gray-200 dark:border-gray-700 shadow-sm flex items-center gap-1.5">
                  <span className="text-[11px] text-gray-500 dark:text-gray-400 font-medium mr-1">Mesob AI is typing</span>
                  <div className="w-1.5 h-1.5 bg-[#294491] dark:bg-[#CB9D2A] rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                  <div className="w-1.5 h-1.5 bg-[#294491] dark:bg-[#CB9D2A] rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                  <div className="w-1.5 h-1.5 bg-[#294491] dark:bg-[#CB9D2A] rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Quick FAQ Suggestion Chips Bar */}
          {!showFaqPanel && (
            <div className="px-3 pt-2 pb-1.5 bg-white dark:bg-[#0F172A] border-t border-gray-100 dark:border-gray-800">
              <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
                {FAQS.slice(0, 4).map((faq) => {
                  const localized = getLocalizedFaq(faq);
                  return (
                    <button
                      key={faq.id}
                      type="button"
                      onClick={() => handleSendMessage(null, localized.question)}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-gray-100 dark:bg-gray-800 hover:bg-amber-100 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 transition-colors whitespace-nowrap flex items-center gap-1 border border-gray-200/60 dark:border-gray-700"
                    >
                      <span>{faq.icon}</span>
                      <span className="truncate max-w-[150px]">{localized.question}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Input Bar */}
          <form
            onSubmit={(e) => handleSendMessage(e)}
            className="p-3 sm:p-3.5 bg-white dark:bg-[#0F172A] border-t border-gray-200 dark:border-gray-800"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                placeholder={
                  language === 'Amharic'
                    ? 'ጥያቄዎን እዚህ ይጻፉ...'
                    : language === 'Sidama'
                    ? 'Xa’mo’ne konni borreessine...'
                    : 'Ask Hawassa Mesob AI...'
                }
                className="flex-1 px-4 py-2.5 sm:py-3 rounded-full bg-gray-100 dark:bg-[#1E293B] text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-[#294491] text-xs sm:text-sm"
              />
              <button
                type="submit"
                className="p-2.5 sm:p-3 rounded-full text-white bg-[#294491] hover:bg-[#1E3A8A] active:scale-95 transition-all shadow-md disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0"
                disabled={!inputMessage.trim() || isTyping}
                aria-label="Send message"
              >
                <svg className="w-4 h-4 sm:w-5 sm:h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              </button>
            </div>
            <div className="flex items-center justify-between text-[10px] text-gray-400 dark:text-gray-500 mt-2 px-1">
              <span>Hawassa City MESOB Center</span>
              <span>Click anywhere outside to close</span>
            </div>
          </form>
        </div>
      )}
    </>
  );
};

export default Chatbot;
