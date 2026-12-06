import { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { SAMPLE_PROPERTIES } from '../../data/sampleProperties';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';

const SUB_LOCALITIES = {
  'Salt Lake': [
    'Sector V (IT Hub)',
    'Sector I',
    'Sector II',
    'Sector III',
    'Karunamoyee',
    'City Centre 1',
    'Salt Lake Stadium',
    'Any area in Salt Lake',
  ],
  'Garia': [
    'Garia Station',
    'Mahamayatala',
    'Kavi Nazrul Metro',
    'Garia More',
    'Kamalgazi',
    'Patuli / Garia',
    'Any area in Garia',
  ],
  'New Town': [
    'Action Area 1',
    'Action Area 2',
    'Action Area 3',
    'Candor TechSpace',
    'Eco Park',
    'Any area in New Town',
  ],
  'Kolkata': [
    'Salt Lake',
    'New Town',
    'Garia',
    'Ballygunge',
    'Jadavpur',
    'Behala',
    'Park Street',
    'Dum Dum',
    'Tollygunge',
    'Any area in Kolkata',
  ],
  'Ballygunge': [
    'Ballygunge Phari',
    'Gariahat',
    'Southern Avenue',
    'Hazra / Ballygunge',
    'Any area in Ballygunge',
  ],
  'Jadavpur': [
    'Jadavpur University / 8B',
    'Sulekha',
    'Santoshpur',
    'Any area in Jadavpur',
  ],
  'Behala': [
    'Behala Chowrasta',
    'Taratala',
    'Parnasree',
    'Thakurpukur',
    'Any area in Behala',
  ],
  'Dum Dum': [
    'Dum Dum Metro',
    'Dum Dum Cantonment',
    'Nagerbazar',
    'Airport Gate',
    'Any area in Dum Dum',
  ],
  'Howrah': [
    'Howrah Station',
    'Shibpur',
    'Mandirtala',
    'Salkia',
    'Any area in Howrah',
  ],
  'Tollygunge': [
    'Mahanayak Uttam Kumar Metro',
    'Ranikuthi',
    'Netaji Nagar',
    'Any area in Tollygunge',
  ],
  'Kasba': [
    'Kasba New Market',
    'Ruby Crossing',
    'Bosepukur',
    'Any area in Kasba',
  ],
  'Rajarhat': [
    'Chinar Park',
    'City Centre 2',
    'Rajarhat Chowmatha',
    'Any area in Rajarhat',
  ],
};

const CHAT_I18N = {
  en: {
    subtitle: 'Smart Rental, Facility & Support AI',
    restrictedSubtitle: 'Account & Rules Support AI',
    welcome: "Hi! I'm HomeMate 👋 How can I help you today? You can choose an option below or type your question in English, বাংলা, or हिन्दी.",
    menuPrompt: 'Please select an option below or type what you need:',
    optLang: '🌐 Change Language',
    optHome: '🏠 Search Homes',
    optFacility: '🛠️ Search Facility',
    optHelp: '💬 Help & Support',
    optMainMenu: '🏠 Main Menu',
    chooseLang: 'Select your preferred language:',
    langSet: 'Language switched to English! How can I help you?',
    askLoc: 'Where do you want to rent?',
    askSubLoc: 'Kolkata is a large city! Which popular zone or area do you prefer?',
    askPerson: 'Are you a student, working person, or family member?',
    personOpts: ['Student', 'Working person', 'Family member'],
    askGender: 'Are you male or female?',
    genderOpts: ['Male', 'Female'],
    askType: 'What type of rental do you need?',
    typeOpts: ['PG', 'Room', 'Flat'],
    askPgType: 'What type of PG do you want?',
    pgOpts: ['Single room', 'Common room'],
    askFood: 'Is food included?',
    foodOpts: ['Yes — food included', 'No — food not included'],
    askRoomType: 'What type of room do you want?',
    roomOpts: ['Single private room', 'Double private room', 'Common room', 'Family room'],
    askFlatSize: 'Which flat size do you want?',
    flatOpts: ['1 BHK', '2 BHK', '3 BHK'],
    askBathroom: 'What bathroom do you need?',
    bathOpts: ['Private', 'Common', 'Any'],
    askKitchen: 'Do you need a kitchen?',
    kitchenOpts: ['Need', "Don't need", 'Any'],
    askBudget: 'Set your maximum monthly rent.',
    findBtn: 'Find matching homes',
    facilityIntro: '🛠️ Here are our verified FacilityKart home services. Pick one or type what you need:',
    facilityOpts: ['🧹 Maid & Cleaning', '🍱 Tiffin & Meals', '👕 Laundry & Ironing', '📦 Packers & Movers', '🔧 Plumber / Electrician', '✨ Open FacilityKart', '🏠 Main Menu'],
    helpIntro: '💬 How can our Help & Support team assist you?',
    helpOpts: ['💸 100% Refund Policy', '📅 How Booking Works', '🏠 How to Post Property', '🔐 Login & OTP Help', '📞 Contact Helpline', '🏠 Main Menu'],
    placeholder: 'Type in English, বাংলা, or हिन्दी...',
    restrictedPlaceholder: 'Ask about your suspension, rules, or unblock appeal...',
    send: 'Send',
    menuBtn: 'Menu',
  },
  bn: {
    subtitle: 'স্মার্ট রেন্টাল, ফ্যাসিলিটি ও সাপোর্ট AI',
    restrictedSubtitle: 'অ্যাকাউন্ট ও নিয়ম সাপোর্ট AI',
    welcome: 'নমস্কার! আমি HomeMate 👋 আজ আপনাকে কীভাবে সাহায্য করতে পারি? নিচের অপশন বেছে নিন অথবা বাংলা, English বা हिन्दी-তে লিখুন।',
    menuPrompt: 'নিচের যেকোনো একটি অপশন বেছে নিন অথবা সরাসরি চ্যাটে লিখুন:',
    optLang: '🌐 ভাষা পরিবর্তন (Change Language)',
    optHome: '🏠 ঘর খুঁজুন (Search Homes)',
    optFacility: '🛠️ ফ্যাসিলিটি খুঁজুন (Search Facility)',
    optHelp: '💬 হেল্প ও সাপোর্ট (Help & Support)',
    optMainMenu: '🏠 মেইন মেনু',
    chooseLang: 'আপনার পছন্দের ভাষা বেছে নিন:',
    langSet: 'ভাষা বাংলায় সেট করা হয়েছে! বলুন কীভাবে সাহায্য করতে পারি?',
    askLoc: 'আপনি কোথায় ঘর বা মেস ভাড়া নিতে চান?',
    askSubLoc: 'কলকাতা অনেক বড় শহর! কোন এলাকা আপনার পছন্দ?',
    askPerson: 'আপনি কি স্টুডেন্ট, চাকরিজীবী নাকি ফ্যামিলি?',
    personOpts: ['Student', 'Working person', 'Family member'],
    askGender: 'আপনি কি ছেলে (Male) নাকি মেয়ে (Female)?',
    genderOpts: ['Male', 'Female'],
    askType: 'আপনার কোন ধরনের থাকার জায়গা দরকার?',
    typeOpts: ['PG', 'Room', 'Flat'],
    askPgType: 'আপনি কোন ধরনের PG চাইছেন?',
    pgOpts: ['Single room', 'Common room'],
    askFood: 'খাবার কি অন্তর্ভুক্ত (Food included) থাকবে?',
    foodOpts: ['Yes — food included', 'No — food not included'],
    askRoomType: 'কোন ধরনের রুম আপনার পছন্দ?',
    roomOpts: ['Single private room', 'Double private room', 'Common room', 'Family room'],
    askFlatSize: 'কত বড় ফ্ল্যাট চাইছেন?',
    flatOpts: ['1 BHK', '2 BHK', '3 BHK'],
    askBathroom: 'বাথরুম কেমন হলে ভালো হয়?',
    bathOpts: ['Private', 'Common', 'Any'],
    askKitchen: 'আপনার কি রান্নাঘর (Kitchen) লাগবে?',
    kitchenOpts: ['Need', "Don't need", 'Any'],
    askBudget: 'আপনার সর্বোচ্চ মাসিক বাজেট কত?',
    findBtn: 'ম্যাচিং ঘর দেখুন',
    facilityIntro: '🛠️ আমাদের ভেরিফায়েড FacilityKart সার্ভিসগুলো দেখুন। যেকোনো একটি বেছে নিন বা লিখে জানান:',
    facilityOpts: ['🧹 মেইড ও ক্লিনিং', '🍱 টিফিন ও খাবার', '👕 লন্ড্রি ও ইস্ত্রি', '📦 প্যাকার্স ও মুভার্স', '🔧 প্লাম্বার / ইলেকট্রিশিয়ান', '✨ FacilityKart খুলুন', '🏠 মেইন মেনু'],
    helpIntro: '💬 হেল্প ও সাপোর্ট: আপনার কোন বিষয়ে সাহায্য দরকার?',
    helpOpts: ['💸 ১০০% রিফান্ড পলিসি', '📅 বুকিং কীভাবে করবেন', '🏠 প্রপার্টি পোস্ট করার নিয়ম', '🔐 লগইন ও OTP সাহায্য', '📞 হেল্পলাইন নম্বর', '🏠 মেইন মেনু'],
    placeholder: 'বাংলা, English বা हिन्दी-তে লিখুন...',
    restrictedPlaceholder: 'সাসপেনশন, নিয়ম বা আনব্লক আপিল সম্পর্কে জিজ্ঞাসা করুন...',
    send: 'পাঠান',
    menuBtn: 'মেনু',
  },
  hi: {
    subtitle: 'स्मार्ट रेंटल, फैसिलिटी और सपोर्ट AI',
    restrictedSubtitle: 'अकाउंट और नियम सपोर्ट AI',
    welcome: 'नमस्ते! मैं HomeMate हूँ 👋 आज मैं आपकी क्या मदद कर सकता हूँ? नीचे से चुनें या हिन्दी, বাংলা, या English में लिखें।',
    menuPrompt: 'कृपया नीचे एक विकल्प चुनें या चैट में अपना सवाल लिखें:',
    optLang: '🌐 भाषा बदलें (Change Language)',
    optHome: '🏠 घर खोजें (Search Homes)',
    optFacility: '🛠️ फैसिलिटी खोजें (Search Facility)',
    optHelp: '💬 हेल्प और सपोर्ट (Help & Support)',
    optMainMenu: '🏠 मुख्य मेनू',
    chooseLang: 'अपनी पसंदीदा भाषा चुनें:',
    langSet: 'भाषा हिन्दी में सेट हो गई है! बताइए मैं आपकी क्या मदद करूँ?',
    askLoc: 'आप कहाँ किराए पर घर या PG ढूँढ रहे हैं?',
    askSubLoc: 'कोलकाता बड़ा शहर है! आप कौन सा इलाका पसंद करेंगे?',
    askPerson: 'आप स्टूडेंट हैं, वर्किंग प्रोफेशनल हैं, या फैमिली के लिए देख रहे हैं?',
    personOpts: ['Student', 'Working person', 'Family member'],
    askGender: 'आप Male हैं या Female?',
    genderOpts: ['Male', 'Female'],
    askType: 'आपको किस तरह का रेंटल चाहिए?',
    typeOpts: ['PG', 'Room', 'Flat'],
    askPgType: 'आपको किस तरह का PG चाहिए?',
    pgOpts: ['Single room', 'Common room'],
    askFood: 'क्या खाना (Food) शामिल होना चाहिए?',
    foodOpts: ['Yes — food included', 'No — food not included'],
    askRoomType: 'आपको किस तरह का कमरा (Room) चाहिए?',
    roomOpts: ['Single private room', 'Double private room', 'Common room', 'Family room'],
    askFlatSize: 'आपको कौन सा फ्लैट साइज चाहिए?',
    flatOpts: ['1 BHK', '2 BHK', '3 BHK'],
    askBathroom: 'आपको कैसा बाथरूम चाहिए?',
    bathOpts: ['Private', 'Common', 'Any'],
    askKitchen: 'क्या आपको किचन (Kitchen) चाहिए?',
    kitchenOpts: ['Need', "Don't need", 'Any'],
    askBudget: 'अपना अधिकतम मासिक बजट सेट करें।',
    findBtn: 'मैचिंग घर देखें',
    facilityIntro: '🛠️ हमारी वेरिफाइड FacilityKart होम सर्विसेज देखें। कोई विकल्प चुनें या लिखें:',
    facilityOpts: ['🧹 मेड और क्लीनिंग', '🍱 टिफिन और खाना', '👕 लॉन्ड्री और आयरन', '📦 पैकर्स और मूवर्स', '🔧 प्लंबर / इलेक्ट्रीशियन', '✨ FacilityKart खोलें', '🏠 मुख्य मेनू'],
    helpIntro: '💬 हेल्प और सपोर्ट: आपको किस विषय में मदद चाहिए?',
    helpOpts: ['💸 100% रिफंड पॉलिसी', '📅 बुकिंग कैसे करें', '🏠 प्रॉपर्टी पोस्ट कैसे करें', '🔐 लॉगिन और OTP मदद', '📞 हेल्पलाइन संपर्क', '🏠 मुख्य मेनू'],
    placeholder: 'हिन्दी, বাংলা, या English में लिखें...',
    restrictedPlaceholder: 'सस्पेंशन, नियम या अनब्लॉक अपील के बारे में पूछें...',
    send: 'भेजें',
    menuBtn: 'मेनू',
  },
};

export default function HomeMateChatbot({ onOpenSearchFilters, onOpenServices, properties = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const [language, setLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem('prent_chat_lang');
      return ['en', 'bn', 'hi'].includes(saved) ? saved : 'en';
    } catch {
      return 'en';
    }
  });
  const langRef = useRef(language);
  const [messages, setMessages] = useState([]);
  const [currentOptions, setCurrentOptions] = useState(null);
  const [showBudgetSlider, setShowBudgetSlider] = useState(false);
  const [budgetVal, setBudgetVal] = useState(15000);
  const [matchedResults, setMatchedResults] = useState([]);
  const [inputText, setInputText] = useState('');
  const [busy, setBusy] = useState(false);

  // Movable robot position + welcome wave + drag animation state
  const [botPos, setBotPos] = useState(() => {
    if (typeof window === 'undefined') return { x: 24, y: 24, isDefault: true };
    const isMobile = window.innerWidth <= 768;
    return {
      x: Math.max(12, window.innerWidth - (isMobile ? 84 : 110)),
      y: Math.max(80, window.innerHeight - (isMobile ? 148 : 120)),
      isDefault: false,
    };
  });
  const [isDragging, setIsDragging] = useState(false);
  const [dragTilt, setDragTilt] = useState(0);
  const [isWelcoming, setIsWelcoming] = useState(true);
  const [showWelcomeBubble, setShowWelcomeBubble] = useState(true);
  const [isHeadSpinning, setIsHeadSpinning] = useState(false);
  const dragStateRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false, lastX: 0 });

  const getTimeGreeting = () => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 12) return 'Good Morning';
    if (hour >= 12 && hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setIsWelcoming(false);
      setShowWelcomeBubble(false);
    }, 5200);
    return () => window.clearTimeout(t1);
  }, []);

  // 360-degree head spin once every 5 minutes (not continuously)
  useEffect(() => {
    let resetTimer = null;
    const spinInterval = window.setInterval(() => {
      setIsHeadSpinning(true);
      resetTimer = window.setTimeout(() => {
        setIsHeadSpinning(false);
      }, 1150);
    }, 5 * 60 * 1000);
    return () => {
      window.clearInterval(spinInterval);
      if (resetTimer) window.clearTimeout(resetTimer);
    };
  }, []);

  useEffect(() => {
    const onResize = () => {
      setBotPos((prev) => ({
        x: Math.min(Math.max(8, prev.x), Math.max(8, window.innerWidth - 96)),
        y: Math.min(Math.max(72, prev.y), Math.max(72, window.innerHeight - 108)),
        isDefault: prev.isDefault,
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const handlePointerMove = (e) => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      const dx = e.clientX - ds.startX;
      const dy = e.clientY - ds.startY;
      if (!ds.moved && Math.hypot(dx, dy) > 6) {
        ds.moved = true;
        setIsDragging(true);
        setShowWelcomeBubble(false);
      }
      if (ds.moved) {
        const vx = e.clientX - ds.lastX;
        ds.lastX = e.clientX;
        setDragTilt(Math.max(-16, Math.min(16, vx * 1.4)));
        const maxX = Math.max(8, window.innerWidth - 92);
        const maxY = Math.max(72, window.innerHeight - 104);
        setBotPos({
          x: Math.min(Math.max(8, ds.origX + dx), maxX),
          y: Math.min(Math.max(72, ds.origY + dy), maxY),
          isDefault: false,
        });
      }
    };

    const handlePointerUp = () => {
      const ds = dragStateRef.current;
      if (!ds.active) return;
      const wasMoved = ds.moved;
      ds.active = false;
      ds.moved = false;
      setIsDragging(false);
      setDragTilt(0);
      if (!wasMoved) {
        handleOpen();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerUp);
    };
  });

  const handleBotPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      origX: botPos.x,
      origY: botPos.y,
      moved: false,
    };
  };

  const setChatLanguage = useCallback((nextLang) => {
    const valid = ['en', 'bn', 'hi'].includes(nextLang) ? nextLang : 'en';
    langRef.current = valid;
    setLanguage(valid);
    try {
      localStorage.setItem('prent_chat_lang', valid);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const bodyRef = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const isPostPropertyOpen = typeof window !== 'undefined' && Boolean(window.__pointkeyPostPropertyState?.isOpen);
  const isHomePage = (location.pathname === '/' || location.pathname === '/tenant') && !isPostPropertyOpen;
  const fillStateRef = useRef({ awaitingPermission: false, active: false, fieldIdx: 0, fields: [] });
  const { user, refreshUser } = useAuth();

  const isSuspended = user?.account_status === 'SUSPENDED';
  const isBlocked = user?.account_status === 'BLOCKED' || (user?.is_blocked && !isSuspended);
  const isRestricted = isSuspended || isBlocked;

  // Real-time status update listener (e.g. Admin approves or rejects appeal, or blocks user)
  useEffect(() => {
    const handleStatusUpdate = (e) => {
      const data = e.detail;
      if (!data) return;
      if (data.unblock_appeal_status === 'REJECTED') {
        addBotMessage(
          `❌ Notice from Admin: Your unblock appeal was rejected (Reason: "${data.block_reason || data.reason || 'Pledge insufficient'}").\n\nSince this is Strike 1, you can submit an updated pledge statement for reconsideration.`
        );
        setCurrentOptions({
          items: ['✍️ Submit New Agreement', '📜 Read Platform Rules', '❓ Why was it rejected?'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
      } else if (data.account_status === 'ACTIVE' && isRestricted) {
        addBotMessage(
          `🎉 Great news! Your unblock appeal has been APPROVED by PointKey Admin!\n\nYour account is now ACTIVE and all restrictions (View Details, Advance Payments, FacilityKart, BudgetKart) have been lifted.`
        );
        setCurrentOptions({
          items: ['🏠 Search Rentals', '✨ Everyday Services (FacilityKart)', '📊 Expense Tracker (BudgetKart)'],
          callback: () => {
            startDialogue();
          },
        });
      }
    };

    window.addEventListener('prent_user_status_changed', handleStatusUpdate);
    return () => window.removeEventListener('prent_user_status_changed', handleStatusUpdate);
  }, [isRestricted]);

  // আনব্লক আপিল স্টেট (Strike 1 Reinstatement Appeal)
  const [showAppealModal, setShowAppealModal] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [appealText, setAppealText] = useState('');
  const [submittingAppeal, setSubmittingAppeal] = useState(false);
  const [appealError, setAppealError] = useState('');

  // Assistant questionnaire state
  const stateRef = useRef({
    location: '',
    sublocation: '',
    person: '',
    gender: '',
    type: '',
    subtype: '',
    bathroom: '',
    kitchen: '',
    budget: 15000,
    food: '',
    step: 'location',
  });

  // Scroll to bottom whenever messages or options change
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [messages, currentOptions, showBudgetSlider, matchedResults]);

  const addBotMessage = (text) => {
    setMessages((prev) => [...prev, { sender: 'bot', text, id: Date.now() + Math.random() }]);
  };

  const addUserMessage = (text) => {
    setMessages((prev) => [...prev, { sender: 'user', text, id: Date.now() + Math.random() }]);
  };

  const allListings = properties || [];

  const matchProperties = useCallback(() => {
    const s = stateRef.current;
    const scored = allListings
      .map((item, idx) => {
        let score = 0;
        const type = (item.type || item.category || '').toLowerCase();
        const loc = (item.location || item.city || '').toLowerCase();
        const text = (item.title + ' ' + (item.keywords || '') + ' ' + (item.description || '') + ' ' + (item.location || '')).toLowerCase();
        const bath = (item.bathroom || item.bathroom_type || '').toLowerCase();
        const kitchen = (item.kitchen || '').toLowerCase();
        const tenant = (item.tenant || item.allowed_tenants || '').toLowerCase();

        if (s.type && type.includes(s.type.toLowerCase())) score += 35;
        if (s.location) {
          const locLower = s.location.toLowerCase();
          if (locLower === 'kolkata' || locLower.includes('any')) {
            score += 20;
          } else if (loc.includes(locLower) || text.includes(locLower)) {
            score += 30;
          }
        }
        if (s.sublocation && !s.sublocation.toLowerCase().startsWith('any')) {
          const cleanSub = s.sublocation.toLowerCase().replace(/\s*\(.*?\)/, '').trim();
          if (text.includes(cleanSub) || loc.includes(cleanSub)) {
            score += 35;
          }
        }
        if (s.bathroom && s.bathroom !== 'Any' && bath.includes(s.bathroom.toLowerCase())) score += 10;
        if (s.kitchen && s.kitchen !== 'Any' && kitchen.includes(s.kitchen.toLowerCase())) score += 10;
        if (s.person && tenant.includes(s.person.toLowerCase())) score += 10;
        if (s.subtype && text.includes(s.subtype.toLowerCase())) score += 10;

        const price = Number(item.price || item.monthly_rent || 0);
        if (price > 0 && price <= s.budget) score += 20;

        return { item, idx, score, price };
      })
      .filter((x) => x.price <= s.budget)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    addBotMessage('Here are your best matching properties, ranked by your requirements, budget and location:');

    if (scored.length === 0) {
      addBotMessage('No exact match found under this budget. Try increasing your budget or changing your preferred location.');
      setCurrentOptions({
        items: ['🔄 Increase budget', '📍 Change location', '🔎 Open Advanced Search'],
        callback: (choice) => {
          if (choice === '🔄 Increase budget') {
            setShowBudgetSlider(true);
          } else if (choice === '📍 Change location') {
            stateRef.current.step = 'location';
            askLocation();
          } else if (choice === '🔎 Open Advanced Search') {
            setIsOpen(false);
            if (onOpenSearchFilters) {
              onOpenSearchFilters({
                location: stateRef.current.location,
                sublocation: stateRef.current.sublocation,
                type: stateRef.current.type,
                budget: stateRef.current.budget,
              });
            } else {
              window.dispatchEvent(new CustomEvent('prent_chatbot_search_filters', {
                detail: {
                  location: stateRef.current.location,
                  sublocation: stateRef.current.sublocation,
                  type: stateRef.current.type,
                  budget: stateRef.current.budget,
                },
              }));
            }
          }
        },
      });
      return;
    }

    setMatchedResults(scored.map((s) => s.item));

    setCurrentOptions({
      items: ['Search again', '🔎 Advanced Search'],
      callback: (choice) => {
        if (choice === 'Search again') {
          startDialogue();
        } else {
          setIsOpen(false);
          if (onOpenSearchFilters) {
            onOpenSearchFilters({
              location: stateRef.current.location,
              sublocation: stateRef.current.sublocation,
              type: stateRef.current.type,
              budget: stateRef.current.budget,
            });
          } else {
            window.dispatchEvent(new CustomEvent('prent_chatbot_search_filters', {
              detail: {
                location: stateRef.current.location,
                sublocation: stateRef.current.sublocation,
                type: stateRef.current.type,
                budget: stateRef.current.budget,
              },
            }));
          }
        }
      },
    });
  }, [allListings, onOpenSearchFilters]);

  const askBudget = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'budget';
    addBotMessage(t.askBudget);
    setShowBudgetSlider(true);
    setCurrentOptions({
      items: ['Under ₹8,000', 'Under ₹12,000', 'Under ₹18,000', 'Under ₹25,000'],
      callback: (bStr) => {
        const num = Number(bStr.replace(/\D/g, '')) || 15000;
        setBudgetVal(num);
        stateRef.current.budget = num;
        setShowBudgetSlider(false);
        addUserMessage(`Budget: up to ₹${num.toLocaleString('en-IN')}`);
        matchProperties();
      },
    });
  };

  const askCommonQuestions = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'bathroom';
    addBotMessage(t.askBathroom);
    setCurrentOptions({
      items: t.bathOpts,
      callback: (bath) => {
        stateRef.current.bathroom = bath;
        stateRef.current.step = 'kitchen';
        addUserMessage(bath);
        addBotMessage(t.askKitchen);
        setCurrentOptions({
          items: t.kitchenOpts,
          callback: (kit) => {
            stateRef.current.kitchen = kit;
            stateRef.current.step = 'budget';
            addUserMessage(kit);
            askBudget();
          },
        });
      },
    });
  };

  const askTypeSpecifics = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    const s = stateRef.current;
    if (s.type === 'PG') {
      s.step = 'subtype';
      addBotMessage(t.askPgType);
      setCurrentOptions({
        items: t.pgOpts,
        callback: (sub) => {
          s.subtype = sub;
          s.step = 'food';
          addUserMessage(sub);
          addBotMessage(t.askFood);
          setCurrentOptions({
            items: t.foodOpts,
            callback: (food) => {
              s.food = food;
              s.step = 'bathroom';
              addUserMessage(food);
              askCommonQuestions();
            },
          });
        },
      });
    } else if (s.type === 'Room') {
      s.step = 'subtype';
      addBotMessage(t.askRoomType);
      setCurrentOptions({
        items: t.roomOpts,
        callback: (sub) => {
          s.subtype = sub;
          s.step = 'bathroom';
          addUserMessage(sub);
          askCommonQuestions();
        },
      });
    } else {
      s.step = 'subtype';
      addBotMessage(t.askFlatSize);
      setCurrentOptions({
        items: t.flatOpts,
        callback: (sub) => {
          s.subtype = sub;
          s.step = 'bathroom';
          addUserMessage(sub);
          askCommonQuestions();
        },
      });
    }
  };

  const askType = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'type';
    addBotMessage(t.askType);
    setCurrentOptions({
      items: t.typeOpts,
      callback: (typ) => {
        stateRef.current.type = typ;
        addUserMessage(typ);
        askTypeSpecifics();
      },
    });
  };

  const askGender = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'gender';
    addBotMessage(t.askGender);
    setCurrentOptions({
      items: t.genderOpts,
      callback: (gender) => {
        stateRef.current.gender = gender;
        addUserMessage(gender);
        askType();
      },
    });
  };

  const askPerson = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'person';
    addBotMessage(t.askPerson);
    setCurrentOptions({
      items: t.personOpts,
      callback: (person) => {
        stateRef.current.person = person;
        addUserMessage(person);
        askGender();
      },
    });
  };

  const handleSubLocationSelect = (sub, textToDisplay) => {
    stateRef.current.sublocation = sub;
    addUserMessage(textToDisplay || sub);
    askPerson();
  };

  const handleLocationSelect = (loc, textToDisplay) => {
    stateRef.current.location = loc;
    addUserMessage(textToDisplay || loc);

    const locLower = loc.toLowerCase().trim();

    // If user selected Kolkata city-wide
    if (locLower === 'kolkata' || locLower === 'kolkata (all areas)') {
      stateRef.current.step = 'sublocation';
      addBotMessage('Kolkata is a large city! Which popular zone or area do you prefer?');
      setCurrentOptions({
        items: SUB_LOCALITIES['Kolkata'],
        callback: (choice) => {
          if (choice === 'Any area in Kolkata') {
            stateRef.current.sublocation = 'Any';
            addUserMessage(choice);
            askPerson();
          } else {
            handleLocationSelect(choice);
          }
        },
      });
      return;
    }

    // Check if location has defined sub-localities (e.g. Salt Lake, Garia, New Town, etc.)
    const matchedKey = Object.keys(SUB_LOCALITIES).find(
      (k) => k.toLowerCase() === locLower
    );

    if (matchedKey && SUB_LOCALITIES[matchedKey]) {
      stateRef.current.step = 'sublocation';
      const prompt =
        matchedKey === 'Salt Lake'
          ? 'Salt Lake is a large area. Which sector or landmark do you prefer?'
          : matchedKey === 'Garia'
          ? 'Garia has multiple localities. Which area in Garia do you prefer?'
          : matchedKey === 'New Town'
          ? 'New Town has multiple Action Areas. Which part do you prefer?'
          : `Which area in ${matchedKey} do you prefer?`;

      addBotMessage(prompt);
      setCurrentOptions({
        items: SUB_LOCALITIES[matchedKey],
        callback: (sub) => {
          handleSubLocationSelect(sub);
        },
      });
      return;
    }

    // Otherwise no specific sub-localities, advance to askPerson
    stateRef.current.sublocation = 'Any';
    askPerson();
  };

  const askLocation = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'location';
    addBotMessage(t.askLoc);
    setCurrentOptions({
      items: [
        'Kolkata',
        'Salt Lake',
        'New Town',
        'Garia',
        'Ballygunge',
        'Jadavpur',
        'Behala',
        'Dum Dum',
        'Park Street',
        'Rajarhat',
        'Howrah',
        'Tollygunge',
        'Kasba',
      ],
      callback: (loc) => {
        handleLocationSelect(loc);
      },
    });
  };

  const checkIsHomePage = () => {
    const modalOpen = typeof window !== 'undefined' && Boolean(window.__pointkeyPostPropertyState?.isOpen);
    return (location.pathname === '/' || location.pathname === '/tenant') && !modalOpen;
  };

  const showMainMenu = (langOverride) => {
    if (!checkIsHomePage()) {
      stateRef.current.step = 'assistant';
      setShowBudgetSlider(false);
      setCurrentOptions(null);
      return;
    }
    const activeLang = langOverride || langRef.current;
    const t = CHAT_I18N[activeLang] || CHAT_I18N.en;
    stateRef.current.step = 'menu';
    setShowBudgetSlider(false);
    setCurrentOptions({
      items: [t.optLang, t.optHome, t.optFacility, t.optHelp],
      callback: (choice) => {
        addUserMessage(choice);
        if (choice === t.optLang || /language|ভাষা|भाषा/i.test(choice)) {
          askLanguage();
        } else if (choice === t.optHome || /home|ঘর|घर/i.test(choice)) {
          askLocation();
        } else if (choice === t.optFacility || /facility|ফ্যাসিলিটি|फैसिलिटी/i.test(choice)) {
          showFacilityMenu();
        } else {
          showHelpMenu();
        }
      },
    });
  };

  const askLanguage = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'language';
    addBotMessage(t.chooseLang);
    setCurrentOptions({
      items: ['English', 'বাংলা (Bengali)', 'हिन्दी (Hindi)', t.optMainMenu],
      callback: (choice) => {
        addUserMessage(choice);
        if (choice.includes('Main Menu') || choice.includes('মেইন মেনু') || choice.includes('मुख्य मेनू')) {
          showMainMenu();
          return;
        }
        const nextLang = choice.includes('বাংলা')
          ? 'bn'
          : choice.includes('हिन्दी')
          ? 'hi'
          : 'en';
        setChatLanguage(nextLang);
        const nextT = CHAT_I18N[nextLang];
        addBotMessage(nextT.langSet);
        showMainMenu(nextLang);
      },
    });
  };

  const openFacilityKartSection = () => {
    setIsOpen(false);
    if (typeof onOpenServices === 'function') {
      onOpenServices();
    } else {
      window.dispatchEvent(new CustomEvent('prent_chatbot_open_services'));
      if (location.pathname !== '/' && location.pathname !== '/tenant') {
        navigate('/tenant');
      }
    }
    window.setTimeout(() => {
      document.getElementById('facilitykart-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
  };

  const showFacilityMenu = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'facility';
    addBotMessage(t.facilityIntro);
    setCurrentOptions({
      items: t.facilityOpts,
      callback: (choice) => {
        addUserMessage(choice);
        if (choice.includes('Main Menu') || choice.includes('মেইন মেনু') || choice.includes('मुख्य मेनू')) {
          showMainMenu();
          return;
        }
        if (choice.includes('FacilityKart')) {
          openFacilityKartSection();
          return;
        }
        const activeLang = langRef.current;
        const msgMap = {
          en: `Great choice! "${choice}" is available on FacilityKart with verified professionals. Click below to browse & book:`,
          bn: `দারুণ! "${choice}" আমাদের FacilityKart-এ ভেরিফায়েড প্রফেশনালসহ পাওয়া যাচ্ছে। বুক করতে নিচে ক্লিক করুন:`,
          hi: `बढ़िया! "${choice}" हमारी FacilityKart पर वेरिफाइड प्रोफेशनल्स के साथ उपलब्ध है। बुक करने के लिए नीचे क्लिक करें:`,
        };
        addBotMessage(msgMap[activeLang] || msgMap.en);
        setCurrentOptions({
          items: [
            activeLang === 'bn' ? '✨ FacilityKart খুলুন' : activeLang === 'hi' ? '✨ FacilityKart खोलें' : '✨ Open FacilityKart',
            t.optMainMenu,
          ],
          callback: (next) => {
            addUserMessage(next);
            if (next.includes('FacilityKart')) {
              openFacilityKartSection();
            } else {
              showMainMenu();
            }
          },
        });
      },
    });
  };

  const answerHelpTopic = (topic) => {
    const l = langRef.current;
    const t = CHAT_I18N[l] || CHAT_I18N.en;
    const lower = String(topic || '').toLowerCase();
    let reply = '';

    if (lower.includes('refund') || lower.includes('রিফান্ড') || lower.includes('रिफंड')) {
      reply = l === 'bn'
        ? '💸 ১০০% রিফান্ড গ্যারান্টি: যদি কোনো বুকিং ক্যানসেল হয় বা প্রপার্টি তালিকার সাথে না মেলে, ২৪ ঘণ্টার মধ্যে আপনার টাকা আপনার আসল পেমেন্ট মেথডে সম্পূর্ণ রিফান্ড হয়ে যাবে।'
        : l === 'hi'
        ? '💸 100% रिफंड पॉलिसी: यदि कोई बुकिंग कैंसिल होती है या प्रॉपर्टी लिस्टिंग से अलग निकलती है, तो 24 घंटे के भीतर पूरा पैसा आपके मूल पेमेंट मेथड में वापस आ जाता है।'
        : '💸 100% Refund Guarantee: If a booking is cancelled or the property does not match the verified listing, your full advance is refunded within 24 hours to your original payment method.';
    } else if (lower.includes('book') || lower.includes('বুকিং') || lower.includes('बुकिंग')) {
      reply = l === 'bn'
        ? '📅 কীভাবে বুকিং করবেন: ১) Search Homes থেকে পছন্দের ঘর বেছে নিন, ২) "Book Visit" বা "Book Now" ক্লিক করুন, ৩) নিরাপদে অ্যাডভান্স পেমেন্ট করে মালিকের সাথে সরাসরি কথা বলুন।'
        : l === 'hi'
        ? '📅 बुकिंग कैसे करें: 1) Search Homes से अपना पसंदीदा घर चुनें, 2) "Book Visit" या "Book Now" पर क्लिक करें, 3) सुरक्षित एडवांस पेमेंट करके सीधे मालिक से जुड़ें।'
        : '📅 How Booking Works: 1) Pick a verified home from Search Homes, 2) Click "Book Visit" or "Book Now", 3) Complete the protected advance payment with zero brokerage.';
    } else if (lower.includes('post') || lower.includes('প্রপার্টি') || lower.includes('प्रॉपर्टी')) {
      reply = l === 'bn'
        ? '🏠 কীভাবে প্রপার্টি পোস্ট করবেন: উপরে থাকা "Post Property" বাটনে ক্লিক করুন, ঘরের ছবি ও ইলেকট্রিক বিল আপলোড করুন। অ্যাডমিন ভেরিফিকেশনের পর আপনার লিস্টিং লাইভ হয়ে যাবে।'
        : l === 'hi'
        ? '🏠 प्रॉपर्टी पोस्ट कैसे करें: ऊपर "Post Property" बटन पर क्लिक करें, घर की फोटो और बिजली का बिल अपलोड करें। एडमिन वेरिफिकेशन के बाद आपकी लिस्टिंग लाइव हो जाएगी।'
        : '🏠 How to Post Property: Click "Post Property" in the top bar, upload room photos and an electricity bill for verification. Once approved by Admin, it goes live immediately.';
    } else if (lower.includes('otp') || lower.includes('login') || lower.includes('লগইন') || lower.includes('लॉगिन')) {
      reply = l === 'bn'
        ? '🔐 লগইন ও OTP সাহায্য: আপনার রেজিস্টার্ড মোবাইল নম্বর বা ইমেইল দিয়ে লগইন করুন। OTP না পেলে ৩০ সেকেন্ড পর "Resend OTP" চাপুন বা স্প্যাম ফোল্ডার চেক করুন।'
        : l === 'hi'
        ? '🔐 लॉगिन और OTP मदद: अपने रजिस्टर्ड मोबाइल नंबर या ईमेल से लॉगिन करें। अगर OTP न आए तो 30 सेकंड बाद "Resend OTP" पर क्लिक करें।'
        : '🔐 Login & OTP Help: Sign in with your registered phone or email. If the OTP is delayed, wait 30 seconds and tap "Resend OTP" or check your email spam folder.';
    } else {
      reply = l === 'bn'
        ? '📞 PointKey হেল্পলাইন: আমাদের সাপোর্ট টিম প্রতিদিন সকাল ৯টা থেকে রাত ৯টা পর্যন্ত আপনার পাশে আছে। ইমেইল: support@pointkey.in | যেকোনো সমস্যা এখানে লিখেও জানাতে পারেন।'
        : l === 'hi'
        ? '📞 PointKey हेल्पलाइन: हमारी सपोर्ट टीम रोज़ सुबह 9 बजे से रात 9 बजे तक उपलब्ध है। ईमेल: support@pointkey.in | आप अपनी समस्या यहाँ चैट में भी लिख सकते हैं।'
        : '📞 PointKey Helpline: Our support team is available daily from 9 AM to 9 PM at support@pointkey.in. You can also describe your issue right here in chat!';
    }

    addBotMessage(reply);
    setCurrentOptions({
      items: t.helpOpts,
      callback: (next) => {
        addUserMessage(next);
        if (next.includes('Main Menu') || next.includes('মেইন মেনু') || next.includes('मुख्य मेनू')) {
          showMainMenu();
        } else {
          answerHelpTopic(next);
        }
      },
    });
  };

  const showHelpMenu = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    stateRef.current.step = 'help';
    addBotMessage(t.helpIntro);
    setCurrentOptions({
      items: t.helpOpts,
      callback: (choice) => {
        addUserMessage(choice);
        if (choice.includes('Main Menu') || choice.includes('মেইন মেনু') || choice.includes('मुख्य मेनू')) {
          showMainMenu();
          return;
        }
        answerHelpTopic(choice);
      },
    });
  };

  const startDialogue = () => {
    const t = CHAT_I18N[langRef.current] || CHAT_I18N.en;
    setMessages([]);
    setMatchedResults([]);
    setShowBudgetSlider(false);
    fillStateRef.current = { awaitingPermission: false, active: false, fieldIdx: 0, fields: [] };
    if (!checkIsHomePage()) {
      stateRef.current = {
        location: '',
        sublocation: '',
        person: '',
        gender: '',
        type: '',
        subtype: '',
        bathroom: '',
        kitchen: '',
        budget: 15000,
        food: '',
        step: 'assistant',
      };
      setCurrentOptions(null);
      const modalOpen = typeof window !== 'undefined' && Boolean(window.__pointkeyPostPropertyState?.isOpen);
      const greeting =
        langRef.current === 'bn'
          ? `${getTimeGreeting()}! 👋 আমি আপনাকে কীভাবে সাহায্য করতে পারি?${modalOpen ? ' (যেকোনো ফিল্ড বুঝতে সমস্যা হলে বা ফর্ম পূরণে সাহায্য চাইলে আমাকে বলুন।)' : ''}`
          : `${getTimeGreeting()}! 👋 How can I help you?`;
      addBotMessage(greeting);
      return;
    }
    stateRef.current = {
      location: '',
      sublocation: '',
      person: '',
      gender: '',
      type: '',
      subtype: '',
      bathroom: '',
      kitchen: '',
      budget: 15000,
      food: '',
      step: 'menu',
    };
    addBotMessage(`${getTimeGreeting()}! ${t.welcome}`);
    showMainMenu();
  };

  const resetChat = useCallback(() => {
    setMessages([]);
    setCurrentOptions(null);
    setShowBudgetSlider(false);
    setBudgetVal(15000);
    setMatchedResults([]);
    setInputText('');
    setBusy(false);
    fillStateRef.current = { awaitingPermission: false, active: false, fieldIdx: 0, fields: [] };
    stateRef.current = {
      location: '',
      sublocation: '',
      person: '',
      gender: '',
      type: '',
      subtype: '',
      bathroom: '',
      kitchen: '',
      budget: 15000,
      food: '',
      step: 'menu',
    };
  }, []);

  // Clear previous chat whenever chatbot is closed so reopening starts fresh
  useEffect(() => {
    if (!isOpen) {
      resetChat();
    }
  }, [isOpen, resetChat]);

  const handleOpen = () => {
    if (isOpen) {
      setIsOpen(false);
      resetChat();
      return;
    }
    setIsOpen(true);
    if (true) {
      if (isBlocked) {
        addBotMessage(
          `⛔ Account Permanently Blocked (Strike 2)\n\nYour account has been permanently terminated due to repeated or critical rule violations.\n\nReason recorded: "${user?.block_reason || 'Repeated rule violations'}".\n\nUnder PointKey Community Safety Guidelines, Strike 2 bans cannot be appealed or restored. If you have questions about our policies, feel free to ask me.`
        );
        setCurrentOptions({
          items: ['📜 Platform Rules', '❓ Why Strike 2 occurs', '🛡️ Community Guidelines'],
          callback: (opt) => handleRestrictedChatQuery(opt),
        });
      } else if (isSuspended) {
        if (user?.unblock_appeal_status === 'SUBMITTED') {
          addBotMessage(
            `👋 Hello! Your account is temporarily suspended (Strike 1), but your Unblock Appeal & signed rules undertaking are currently UNDER REVIEW by PointKey Admin ⏳.\n\nThe admin team verifies all submissions manually to ensure trust and community safety. Once reviewed and approved, your account will be activated immediately.\n\nHow can I help you in the meantime?`
          );
          setCurrentOptions({
            items: ['⏳ Check Appeal Status', '📜 Review Platform Rules', '❓ How long does review take?'],
            callback: (opt) => handleRestrictedChatQuery(opt),
          });
        } else if (user?.unblock_appeal_status === 'REJECTED') {
          addBotMessage(
            `⚠️ Notice: Your previous unblock appeal was reviewed and rejected by PointKey Admin.\n\nReason noted: "${user?.block_reason || 'Pledge terms insufficient'}".\n\nSince this is Strike 1, you can submit an updated pledge statement promising full compliance with PointKey rules. You can ask me any question or submit your new agreement.`
          );
          setCurrentOptions({
            items: ['✍️ Submit New Agreement', '📜 Read Platform Rules', '❓ Why was it rejected?'],
            callback: (opt) => {
              if (opt.includes('Submit') || opt.includes('Agreement')) {
                setShowAppealModal(true);
              } else {
                handleRestrictedChatQuery(opt);
              }
            },
          });
        } else {
          addBotMessage(
            `⚠️ Notice: Your account is currently suspended (Strike 1) for rule violation: "${user?.block_reason || 'Rules violation'}".\n\nTo restore your access to View Details, advance payments, and home services, you can review the rules undertaking and submit an appeal for Admin approval. How can I assist you?`
          );
          setCurrentOptions({
            items: ['✍️ Submit Unblock Appeal', '📜 Platform Rules', '❓ Why was I suspended?'],
            callback: (opt) => {
              if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
                setShowAppealModal(true);
              } else {
                handleRestrictedChatQuery(opt);
              }
            },
          });
        }
      } else {
        startDialogue();
      }
    }
  };

  // আনব্লক আপিল আবেদন সাবমিট করা
  const handleSubmitAppeal = async () => {
    if (!agreedToTerms) return;
    setSubmittingAppeal(true);
    setAppealError('');
    try {
      const payload = {
        statement:
          appealText.trim() ||
          'I have read and solemnly pledge to adhere to all PointKey platform rules and regulations. I will not engage in off-platform deals or fraudulent actions. I understand that a second violation triggers permanent Strike 2 termination.',
      };
      await api.post('/auth/unblock-appeal', payload);
      await refreshUser();
      setShowAppealModal(false);
      setAppealText('');
      addBotMessage(
        '✅ Your Unblock Appeal & signed rules undertaking have been submitted to PointKey Admin! Admin will manually verify and review your application.'
      );
      setCurrentOptions({
        items: ['⏳ Check Appeal Status', '📜 Review Platform Rules', '❓ How long does review take?'],
        callback: (opt) => handleRestrictedChatQuery(opt),
      });
    } catch (err) {
      setAppealError(err.response?.data?.message || 'Failed to submit appeal');
    } finally {
      setSubmittingAppeal(false);
    }
  };

  // Block/Suspension Support AI Assistant query handler
  const handleRestrictedChatQuery = (rawInput) => {
    const q = (rawInput || '').toLowerCase().trim();
    addUserMessage(rawInput);
    setBusy(true);

    setTimeout(() => {
      setBusy(false);

      // 1. Appeal / Activation / Unblock / "Please" / "Kholo" / "Pardon" / Sincere requests
      if (
        [
          'please', 'pleas', 'plz', 'activate', 'active', 'unblock', 'unlock',
          'restore', 'chalu', 'kholo', 'khole', 'khule', 'open', 'appeal',
          'abedon', 'darkhosto', 'apil', 'khoma', 'forgive', 'sorry', 'mistake',
          'bhul', 'help', 'help me', 'unban', 'request', 'reopen'
        ].some((kw) => q.includes(kw))
      ) {
        if (isBlocked) {
          addBotMessage(
            `⛔ Account Permanently Blocked (Strike 2)\n\nI understand your request, but your account has received Strike 2 for repeated or severe rule violations (Reason: "${user?.block_reason || 'Repeated platform rules breach'}").\n\nUnder PointKey Community Safety Guidelines, Strike 2 bans are final and non-reversible. No further appeals or unblock requests can be processed.`
          );
          setCurrentOptions({
            items: ['📜 Platform Rules', '❓ Why Strike 2 occurs', '🛡️ Community Guidelines'],
            callback: (opt) => handleRestrictedChatQuery(opt),
          });
          return;
        }

        if (user?.unblock_appeal_status === 'SUBMITTED') {
          addBotMessage(
            `⏳ Your Unblock Appeal is already SUBMITTED and Under Review!\n\nOur Admin team is currently verifying your signed rules undertaking. This manual verification ensures platform trust and tenant-owner safety.\n\nOnce Admin approves it, your account will be activated immediately and you will receive an in-app notification. Thank you for your patience!`
          );
          setCurrentOptions({
            items: ['⏳ Check Appeal Status', '📜 Review Platform Rules', '❓ How long does review take?'],
            callback: (opt) => handleRestrictedChatQuery(opt),
          });
          return;
        }

        if (user?.unblock_appeal_status === 'REJECTED') {
          addBotMessage(
            `⚠️ Your previous appeal was rejected by PointKey Admin.\n\nReason noted: "${user?.block_reason || 'Pledge was insufficient'}".\n\nSince this is Strike 1, you have another opportunity to submit an updated pledge statement committing to adhere strictly to all PointKey rules (no off-platform direct deals, transparent prices). Would you like to submit a revised appeal now?`
          );
          setCurrentOptions({
            items: ['✍️ Submit New Agreement', '📜 Read Platform Rules', '❓ Why was it rejected?'],
            callback: (opt) => {
              if (opt.includes('Submit') || opt.includes('Agreement')) {
                setShowAppealModal(true);
              } else {
                handleRestrictedChatQuery(opt);
              }
            },
          });
          return;
        }

        // NONE or not submitted yet
        addBotMessage(
          `To restore full access to your account (View Details, Advance Payments, Visit Booking, FacilityKart, BudgetKart), you must submit a signed rules undertaking acknowledging that you will strictly adhere to PointKey terms.\n\nOnce submitted, Admin will review your application and activate your account.`
        );
        setCurrentOptions({
          items: ['✍️ Submit Unblock Appeal', '📜 View Rules & Regulations', '❓ Why was I suspended?'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 2. Appeal status / Time / Duration ("how long", "kobe hobe", "kobe active hobe", "status")
      if (
        [
          'status', 'kobe', 'somoy', 'koto somoy', 'koto deri', 'deri',
          'how long', 'when', 'time', 'duration', 'pending', 'waiting',
          'somoy lagbe', 'active hobe'
        ].some((kw) => q.includes(kw))
      ) {
        if (isBlocked) {
          addBotMessage(
            `⛔ Account Status: Strike 2 (Permanent Termination).\n\nNo pending appeal exists. Re-activation is not available under platform safety policies.`
          );
          setCurrentOptions({
            items: ['📜 Platform Rules', '❓ Strike System Policy'],
            callback: (opt) => handleRestrictedChatQuery(opt),
          });
          return;
        }

        if (user?.unblock_appeal_status === 'SUBMITTED') {
          const dateStr = user?.unblock_appeal_date
            ? new Date(user.unblock_appeal_date).toLocaleString('en-IN')
            : 'Recently';
          addBotMessage(
            `⏳ Appeal Status: UNDER ADMIN REVIEW\n\n• Application Date: ${dateStr}\n• Expected Review Time: 2 to 24 working hours\n• Status: Queued for Admin verification\n\nAs soon as Admin approves your signed undertaking, all restricted features will unlock automatically.`
          );
          setCurrentOptions({
            items: ['📜 Review Platform Rules', '❓ Can I speed this up?', '❓ Strike Policy'],
            callback: (opt) => handleRestrictedChatQuery(opt),
          });
          return;
        }

        if (user?.unblock_appeal_status === 'REJECTED') {
          addBotMessage(
            `❌ Appeal Status: REJECTED BY ADMIN\n\nYour previous appeal was declined. Your account remains suspended until you submit a revised appeal that is approved by Admin.`
          );
          setCurrentOptions({
            items: ['✍️ Submit New Agreement', '📜 Read Platform Rules', '❓ Why was it rejected?'],
            callback: (opt) => {
              if (opt.includes('Submit') || opt.includes('Agreement')) {
                setShowAppealModal(true);
              } else {
                handleRestrictedChatQuery(opt);
              }
            },
          });
          return;
        }

        addBotMessage(
          `Appeal Status: NOT SUBMITTED YET\n\nYour account is suspended (Strike 1). You have not submitted your reinstatement undertaking yet. Click below to submit:`
        );
        setCurrentOptions({
          items: ['✍️ Submit Unblock Appeal', '📜 View Rules & Regulations'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 3. Rejection Reason queries ("why rejected", "keno reject", "reason for rejection")
      if (
        [
          'why rejected', 'keno reject', 'reject keno', 'rejection', 'declined',
          'rejected keno', 'reject karon'
        ].some((kw) => q.includes(kw))
      ) {
        addBotMessage(
          `PointKey Admin rejected your previous appeal because the explanation or undertaking was insufficient.\n\n• Logged Reason / Note: "${user?.block_reason || 'Rule violation'}"\n\n💡 Advice for Resubmission: Ensure your pledge clearly states that you understand PointKey platform policies, will make all payments only through the app, and will not engage in any direct off-platform transactions.`
        );
        setCurrentOptions({
          items: ['✍️ Submit New Agreement', '📜 Read Platform Rules', '❓ Strike System Policy'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 4. Why blocked / Why suspended / Reason / What did I do
      if (
        [
          'why', 'keno', 'karon', 'reason', 'ami ki korlam', 'what did i do',
          'why blocked', 'why suspended', 'violation', 'crime'
        ].some((kw) => q.includes(kw))
      ) {
        addBotMessage(
          `Your account was restricted for: "${user?.block_reason || 'PointKey platform rules & regulations violation'}".\n\nCommon violations include:\n1. Direct cash / off-platform deals bypassing PointKey escrow.\n2. Inaccurate or misleading property photos / fake listings.\n3. Quoting or demanding rent higher than displayed on the app.\n4. Misconduct or harassment during visits or messaging.`
        );
        setCurrentOptions({
          items: isBlocked
            ? ['📜 Platform Rules', '❓ Strike System Policy']
            : ['✍️ Submit Unblock Appeal', '📜 View Rules & Regulations', '⏳ Check Appeal Status'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 5. Rules & Regulations / Guidelines / Niyom
      if (
        [
          'rule', 'rules', 'regulation', 'regulations', 'niyom', 'guideline',
          'guidelines', 'policy', 'terms', 'condition', 'conditions',
          'undertaking', 'pledge', 'agreement', 'aggrement'
        ].some((kw) => q.includes(kw))
      ) {
        addBotMessage(
          `📌 PointKey Platform Rules & Undertaking Guidelines:\n\n1. In-App Payments Only: Advance tokens, security deposits, and rents must be transacted through PointKey checkout to protect both parties.\n2. Honest Listings: No fake photos, AI-altered images, or hidden charges. The displayed price is binding.\n3. Respectful Conduct: Safe, polite, and transparent communication.\n4. Two-Strike Rule: Strike 1 = Temporary suspension (1 appeal allowed). Strike 2 = Permanent ban (Zero appeals).`
        );
        setCurrentOptions({
          items: isBlocked
            ? ['❓ Why Strike 2 occurs', '🛡️ Community Guidelines']
            : ['✍️ Submit Unblock Appeal', '⏳ Check Appeal Status', '❓ Strike Policy'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 6. Strike System / Permanent ban queries
      if (
        [
          'strike', 'warning', 'permanent', 'ban', '2nd time', 'second time',
          'two strike', 'two-strike'
        ].some((kw) => q.includes(kw))
      ) {
        addBotMessage(
          `⚠️ PointKey Two-Strike Accountability System:\n\n• Strike 1 (Suspension): Triggered upon first verified rule breach. View Details, Payments, Booking, FacilityKart, and BudgetKart are disabled. User can submit 1 rules pledge appeal for Admin verification.\n• Strike 2 (Permanent Termination): If an unblocked user breaches rules a second time, the account is permanently blocked with zero appeals permitted.`
        );
        setCurrentOptions({
          items: isBlocked
            ? ['📜 Platform Rules', '🛡️ Community Guidelines']
            : ['✍️ Submit Unblock Appeal', '📜 Platform Rules', '❓ Why was I suspended?'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 7. Speed up / Admin contact / Helpdesk
      if (['speed', 'fast', 'taratari', 'druto', 'contact', 'admin', 'number', 'call'].some((kw) => q.includes(kw))) {
        addBotMessage(
          `PointKey Admin prioritizes pending reinstatement appeals in the queue. You do not need to call or email separately — the Admin dashboard actively notifies the team. Ensure your signed undertaking clearly pledges compliance so it can be approved on first review.`
        );
        setCurrentOptions({
          items: ['⏳ Check Appeal Status', '📜 Platform Rules', '✍️ Submit Appeal'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 8. Greetings / Assistant intro ("hi", "hello", "hey", "suno", "brother", "bhai", "ai", "who are you")
      if (['hi', 'hello', 'hey', 'suno', 'bhai', 'brother', 'dada', 'namaskar', 'good morning', 'good afternoon', 'good evening', 'who are you'].some((kw) => q === kw || q.startsWith(kw))) {
        addBotMessage(
          `👋 Hello! I am HomeMate, your PointKey AI Assistant.\n\nI am here to help you resolve your account ${isBlocked ? 'permanent block (Strike 2)' : 'suspension (Strike 1)'}, explain platform rules, or help you submit an unblock appeal to the Admin. How may I assist you?`
        );
        setCurrentOptions({
          items: isBlocked
            ? ['📜 Platform Rules', '❓ Strike System Policy', '🛡️ Community Guidelines']
            : user?.unblock_appeal_status === 'SUBMITTED'
            ? ['⏳ Check Appeal Status', '📜 Review Platform Rules', '❓ How long does review take?']
            : user?.unblock_appeal_status === 'REJECTED'
            ? ['✍️ Submit New Agreement', '📜 Read Platform Rules', '❓ Why was it rejected?']
            : ['✍️ Submit Unblock Appeal', '📜 Platform Rules', '❓ Why was I suspended?'],
          callback: (opt) => {
            if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
              setShowAppealModal(true);
            } else {
              handleRestrictedChatQuery(opt);
            }
          },
        });
        return;
      }

      // 9. Natural contextual fallback for any other message
      addBotMessage(
        `I understand your message: "${rawInput}".\n\nCurrently, your account is ${
          isBlocked ? 'permanently blocked (Strike 2)' : 'suspended (Strike 1)'
        } due to: "${user?.block_reason || 'Rule violation'}". All booking, payment, and home service actions are disabled by Admin.\n\nI am here to guide you with the unblock process and platform guidelines. Please choose an option below or ask any specific question:`
      );
      setCurrentOptions({
        items: isBlocked
          ? ['📜 Platform Rules', '❓ Strike System Policy', '🛡️ Community Guidelines']
          : user?.unblock_appeal_status === 'SUBMITTED'
          ? ['⏳ Check Appeal Status', '📜 Review Platform Rules', '❓ How long does review take?']
          : user?.unblock_appeal_status === 'REJECTED'
          ? ['✍️ Submit New Agreement', '📜 Read Platform Rules', '❓ Why was it rejected?']
          : ['✍️ Submit Unblock Appeal', '📜 Platform Rules', '❓ Why was I suspended?'],
        callback: (opt) => {
          if (opt.includes('Submit') || opt.includes('Agreement') || opt.includes('Appeal')) {
            setShowAppealModal(true);
          } else {
            handleRestrictedChatQuery(opt);
          }
        },
      });
    }, 250);
  };

  const localFallbackNlu = (rawText, activeLang) => {
    const q = rawText.toLowerCase().trim();
    const hasBengaliScript = /[\u0980-\u09FF]/.test(rawText);
    const hasDevanagari = /[\u0900-\u097F]/.test(rawText);
    const detectedLang = hasBengaliScript
      ? 'bn'
      : hasDevanagari
      ? 'hi'
      : ['kothay', 'lagbe', 'taka', 'bhara', 'bari', 'ghor', 'khujchi', 'chai', 'kivabe', 'bhasha', 'bangla', 'kemon'].some((w) => q.includes(w))
      ? 'bn'
      : ['chahiye', 'chahie', 'kaise', 'kaha', 'kahan', 'kitna', 'bhasha', 'kiraya', 'kamra', 'paisa', 'milega', 'namaste'].some((w) => q.includes(w))
      ? 'hi'
      : activeLang || 'en';

    if (['bangla', 'bengali', 'বাংলা'].some((w) => q.includes(w)) && ['language', 'bhasha', 'change', 'করো', 'বদল', 'set', 'switch', 'kor', 'in '].some((w) => q.includes(w))) {
      return { intent: 'LANGUAGE_SET', language: 'bn', reply: CHAT_I18N.bn.langSet, extracted: {} };
    }
    if (['hindi', 'हिन्दी', 'हिंदी'].some((w) => q.includes(w)) && ['language', 'bhasha', 'change', 'করো', 'बदल', 'set', 'switch', 'mein'].some((w) => q.includes(w))) {
      return { intent: 'LANGUAGE_SET', language: 'hi', reply: CHAT_I18N.hi.langSet, extracted: {} };
    }
    if (['english', 'ইংরেজি', 'अंग्रेजी'].some((w) => q.includes(w)) && ['language', 'bhasha', 'change', 'করো', 'बदल', 'set', 'switch', 'in '].some((w) => q.includes(w))) {
      return { intent: 'LANGUAGE_SET', language: 'en', reply: CHAT_I18N.en.langSet, extracted: {} };
    }
    if (['change language', 'language', 'bhasha', 'ভাষা', 'भाषा'].some((w) => q.includes(w))) {
      return { intent: 'CHANGE_LANGUAGE', language: detectedLang, reply: CHAT_I18N[detectedLang].chooseLang, extracted: {} };
    }
    if (['refund', 'cancel', 'otp', 'login', 'password', 'support', 'help', 'contact', 'helpline', 'complaint', 'issue', 'problem', 'scam', 'broker', 'payment', 'রিফান্ড', 'সাহায্য', 'হেল্প', 'লগইন', 'बुक', 'रिफंड', 'मदद', 'सपोर्ट', 'कैसे', 'kivabe', 'kaise'].some((w) => q.includes(w))) {
      const reply = detectedLang === 'bn'
        ? 'হেল্প ও সাপোর্ট: আপনার প্রশ্নটি বুঝতে পেরেছি। নিচে থেকে সংশ্লিষ্ট বিষয় বেছে নিন বা বিস্তারিত লিখুন:'
        : detectedLang === 'hi'
        ? 'हेल्प और सपोर्ट: मैं आपका सवाल समझ गया हूँ। कृपया नीचे से विषय चुनें या विस्तार से बताएं:'
        : 'Help & Support: I understand your question. Please pick a topic below or tell me more details:';
      return { intent: 'HELP_SUPPORT', language: detectedLang, reply, extracted: { help_topic: rawText } };
    }
    if (['maid', 'cleaning', 'tiffin', 'food', 'meal', 'laundry', 'iron', 'packer', 'mover', 'plumber', 'electrician', 'carpenter', 'ac ', 'facility', 'service', 'মেইড', 'টিফিন', 'লন্ড্রি', 'সার্ভিস', 'প্লাম্বার', 'मेड', 'टिफिन', 'लॉन्ड्री', 'सर्विस', 'फैसिलिटी'].some((w) => q.includes(w))) {
      return { intent: 'SEARCH_FACILITY', language: detectedLang, reply: CHAT_I18N[detectedLang].facilityIntro, extracted: { facility_query: rawText } };
    }

    const extracted = {};
    const locMap = [
      ['Salt Lake', ['salt lake', 'saltlake', 'bidhannagar', 'সল্টলেক', 'साल्ट लेक']],
      ['New Town', ['new town', 'newtown', 'নিউটাউন', 'न्यू टाउन']],
      ['Garia', ['garia', 'goria', 'গড়িয়া', 'गरिया']],
      ['Ballygunge', ['ballygunge', 'gariahat', 'বালিগঞ্জ']],
      ['Jadavpur', ['jadavpur', 'jadabpur', 'যাদবপুর']],
      ['Behala', ['behala', 'বেহালা']],
      ['Dum Dum', ['dum dum', 'dumdum', 'দমদম']],
      ['Park Street', ['park street', 'পার্ক স্ট্রিট']],
      ['Rajarhat', ['rajarhat', 'রাজারহাট']],
      ['Howrah', ['howrah', 'হাওড়া']],
      ['Tollygunge', ['tollygunge', 'টালিগঞ্জ']],
      ['Kasba', ['kasba', 'কসবা']],
      ['Kolkata', ['kolkata', 'calcutta', 'কলকাতা', 'कोलकाता']],
    ];
    for (const [stdLoc, keys] of locMap) {
      if (keys.some((k) => q.includes(k))) {
        extracted.location = stdLoc;
        break;
      }
    }
    if (['1 bhk', '1bhk'].some((k) => q.includes(k))) { extracted.type = 'Flat'; extracted.subtype = '1 BHK'; }
    else if (['2 bhk', '2bhk'].some((k) => q.includes(k))) { extracted.type = 'Flat'; extracted.subtype = '2 BHK'; }
    else if (['3 bhk', '3bhk'].some((k) => q.includes(k))) { extracted.type = 'Flat'; extracted.subtype = '3 BHK'; }
    else if (['flat', 'apartment', 'ফ্ল্যাট', 'फ्लैट'].some((k) => q.includes(k))) extracted.type = 'Flat';
    else if (['pg', 'paying guest', 'hostel', 'mess', 'মেস', 'পিজি'].some((k) => q.includes(k))) extracted.type = 'PG';
    else if (['room', 'রুম', 'ঘর', 'কমরা', 'कमरा', 'रूम'].some((k) => q.includes(k))) extracted.type = 'Room';

    const numMatch = q.match(/(?:₹|rs\.?\s*)?(\d{3,6})/);
    if (numMatch) extracted.budget = Number(numMatch[1]);

    if (extracted.location || extracted.type || extracted.budget || ['rent', 'home', 'house', 'bhara', 'kiraya', 'ভাড়া', 'किराया', 'ghor', 'khujchi'].some((k) => q.includes(k))) {
      return { intent: 'SEARCH_HOME', language: detectedLang, reply: '', extracted };
    }
    if (['hi', 'hello', 'hey', 'namaste', 'নমস্কার', 'হ্যালো', 'হাই', 'नमस्ते', 'हेलो'].some((k) => q === k || q.startsWith(k + ' '))) {
      return { intent: 'GREETING', language: detectedLang, reply: CHAT_I18N[detectedLang].welcome, extracted: {} };
    }
    return {
      intent: 'CLARIFY',
      language: detectedLang,
      reply: detectedLang === 'bn'
        ? `"${rawText}" বুঝতে পেরেছি। আপনি কি ঘর খুঁজছেন, ফ্যাসিলিটি সার্ভিস চান নাকি হেল্প ও সাপোর্ট দরকার? নিচের অপশন থেকে বেছে নিন:`
        : detectedLang === 'hi'
        ? `"${rawText}" — कृपया बताएं कि आप घर खोजना चाहते हैं, फैसिलिटी सर्विस चाहते हैं या हेल्प व सपोर्ट? नीचे से चुनें:`
        : `I received "${rawText}". Would you like to search homes, explore facility services, or get help & support? Please choose below:`,
      extracted: {},
    };
  };

  const detectUserLanguage = (text) => {
    if (!text) return langRef.current || 'en';
    if (/[\u0980-\u09FF]/.test(text)) return 'bn';
    if (/[\u0900-\u097F]/.test(text)) return 'hi';
    if (
      /\b(mane\s*ki|ki\s*likhbo|ki\s*korbo|ki\s*hobe|ki\s*baki|kothay|keno|kano|bujhiye|bujhte|parchi\s*na|fillup\s*kore|kore\s*daw|kore\s*dao|kon\s*field|somossa|amar|tumi|apni|ekhane|oi\s*khane|kivabe|ki\s*bhabe|jante\s*chai|bolo|bol|dabe|ache|hobe|na\s*parle|dorkar|kichu|sob|ei\s*ta|oi\s*ta|koto|kobe|kotha|ta\s*ki)\b/i.test(
        text
      )
    ) {
      return 'bn';
    }
    return 'en';
  };

  const GUIDED_FILL_FIELDS = [
    { key: 'ownerFullName', bn: '১. ওনার / বিল্ডারের পুরো নাম লিখুন (যেমন: Rahul Das):', en: '1. Enter Owner / Builder Full Name (e.g. Rahul Das):' },
    { key: 'ownerPhone', bn: '২. ১০ ডিজিটের মোবাইল নম্বর লিখুন (যেমন: 9876543210):', en: '2. Enter 10-digit Primary Mobile Number (e.g. 9876543210):' },
    { key: 'ownerEmail', bn: '৩. ইমেইল আইডি লিখুন (যেমন: rahul@gmail.com):', en: '3. Enter Email Address (e.g. rahul@gmail.com):' },
    { key: 'propertyTitle', bn: '৪. প্রপার্টির নাম / টাইটেল লিখুন (যেমন: Shanti Niketan PG):', en: '4. Enter Property Title (e.g. Shanti Niketan PG):' },
    { key: 'houseFlatNo', bn: '৫. House / Flat / Room No. লিখুন (যেমন: Flat 2B বা Room 4):', en: '5. Enter House / Flat / Room No. (e.g. Flat 2B):' },
    { key: 'buildingName', bn: '৬. Building / Apartment Name লিখুন (যেমন: Uttam Bhavan):', en: '6. Enter Building / Apartment Name (e.g. Uttam Bhavan):' },
    { key: 'streetRoad', bn: '৭. Street / Road / Lane লিখুন (যেমন: Boral Main Road):', en: '7. Enter Street / Road / Lane (e.g. Boral Main Road):' },
    { key: 'locality', bn: '৮. Locality / Area Name লিখুন (যেমন: Garia বা Salt Lake):', en: '8. Enter Locality / Area Name (e.g. Garia):' },
    { key: 'landmark', bn: '৯. Nearby Landmark লিখুন (যেমন: Near Garia Metro):', en: '9. Enter Nearby Landmark (e.g. Near Garia Metro):' },
    { key: 'city', bn: '১০. City / শহরের নাম লিখুন (যেমন: Kolkata):', en: '10. Enter City (e.g. Kolkata):' },
    { key: 'state', bn: '১১. State / রাজ্যের নাম লিখুন (যেমন: West Bengal):', en: '11. Enter State (e.g. West Bengal):' },
    { key: 'pincode', bn: '১২. ৬ ডিজিটের Pincode লিখুন (যেমন: 700084):', en: '12. Enter 6-digit Pincode (e.g. 700084):' },
    { key: 'propertyArea', bn: '১৩. Property Area (sq. ft.) লিখুন (যেমন: 450):', en: '13. Enter Property Area in sq. ft. (e.g. 450):' },
    { key: 'monthlyRent', bn: '১৪. Monthly Rent (মাসিক ভাড়া) কত টাকা লিখুন (যেমন: 8500):', en: '14. Enter Monthly Rent in ₹ (e.g. 8500):' },
    { key: 'depositAmount', bn: '১৫. Security Deposit কত টাকা লিখুন (না থাকলে 0 লিখুন):', en: '15. Enter Security Deposit in ₹ (enter 0 for No Deposit):' },
  ];

  const handleContextualAssistant = (raw) => {
    const q = raw.toLowerCase().trim();
    const replyLang = detectUserLanguage(raw);
    const isBn = replyLang === 'bn';
    const postState = typeof window !== 'undefined' ? window.__pointkeyPostPropertyState : null;
    const modalOpen = Boolean(postState?.isOpen);

    const startGuidedFillup = () => {
      const vals = postState?.values || {};
      const pendingFields = GUIDED_FILL_FIELDS.filter((f) => {
        const cur = vals[f.key];
        return !cur || String(cur).trim() === '';
      });
      const list = pendingFields.length > 0 ? pendingFields : GUIDED_FILL_FIELDS;
      fillStateRef.current = { awaitingPermission: false, active: true, fieldIdx: 0, fields: list };
      setCurrentOptions(null);
      addBotMessage(
        isBn
          ? `ঠিক আছে! আমি একটার পর একটা ফিল্ড পূরণ করে দিচ্ছি। প্রথমে:\n\n${list[0].bn}`
          : `Sure! Let's fill the fields one by one. First:\n\n${list[0].en}`
      );
    };

    // 1. If waiting for explicit permission before filling form fields
    if (fillStateRef.current.awaitingPermission) {
      if (/\b(yes|haan|ha|ok|okay|sure|allow|permission|koro|daw|dao|start|proceed)\b|হ্যাঁ|হাঁ|করো|দাও|দিন/i.test(q)) {
        addUserMessage(raw);
        startGuidedFillup();
        return true;
      }
      if (/\b(no|cancel|stop|nope|na|dorkar nei)\b|না|থাক/i.test(q)) {
        addUserMessage(raw);
        fillStateRef.current.awaitingPermission = false;
        setCurrentOptions(null);
        addBotMessage(
          isBn
            ? 'ঠিক আছে, আমি আপনার অনুমতি ছাড়া কোনো ফিল্ড পূরণ করিনি। যেকোনো ফিল্ড সম্পর্কে জানতে চাইলে আমাকে জিজ্ঞাসা করতে পারেন।'
            : 'Okay, I have not modified any fields. Feel free to ask if you need help understanding any field!'
        );
        return true;
      }
    }

    // 2. If guided fillup is currently active, fill the current field & move to next
    if (fillStateRef.current.active && modalOpen) {
      if (/\b(stop|cancel|exit|bandho|bondho)\b|বন্ধ|থামো/i.test(q)) {
        addUserMessage(raw);
        fillStateRef.current = { awaitingPermission: false, active: false, fieldIdx: 0, fields: [] };
        addBotMessage(isBn ? 'ফর্ম পূরণ করা এখানেই থামানো হলো।' : 'Guided form filling stopped.');
        return true;
      }
      const { fields, fieldIdx } = fillStateRef.current;
      const curField = fields[fieldIdx];
      if (curField) {
        addUserMessage(raw);
        window.dispatchEvent(
          new CustomEvent('prent_chatbot_fill_field', { detail: { field: curField.key, value: raw.trim() } })
        );
        const nextIdx = fieldIdx + 1;
        if (nextIdx < fields.length) {
          fillStateRef.current.fieldIdx = nextIdx;
          addBotMessage(
            isBn
              ? `✓ সেভ হয়েছে! এরপর:\n\n${fields[nextIdx].bn}`
              : `✓ Saved! Next:\n\n${fields[nextIdx].en}`
          );
        } else {
          fillStateRef.current = { awaitingPermission: false, active: false, fieldIdx: 0, fields: [] };
          addBotMessage(
            isBn
              ? '🎉 সবগুলো টেক্সট ফিল্ড পূরণ হয়ে গেছে! এখন আপনি Step 4-এ গিয়ে ছবি, ভিডিও ও ডকুমেন্টস আপলোড করে Submit করতে পারবেন।'
              : '🎉 All text fields are now filled! You can now upload Photos, Video & Documents in Step 4 and click Submit.'
          );
        }
        return true;
      }
    }

    // 3. User asks the bot to fill the form -> MUST ask permission first!
    if (
      modalOpen &&
      /(fill\s*up|fillup|fill\s*the\s*form|fill\s*form|form\s*fill|পূরণ\s*কর|ভরে\s*দা|kore\s*daw|kore\s*dao|parchi\s*na|fill\s*koro)/i.test(q)
    ) {
      addUserMessage(raw);
      fillStateRef.current = { awaitingPermission: true, active: false, fieldIdx: 0, fields: [] };
      addBotMessage(
        isBn
          ? 'আপনি কি আমাকে আপনার হয়ে ফর্মের বাকি ফিল্ডগুলো একে একে পূরণ করে দিতে অনুমতি দিচ্ছেন? (অনুমতি দিলে তবেই আমি শুরু করব)'
          : 'Do I have your permission to fill out the form fields for you step by step? (I will only start after you confirm)'
      );
      setCurrentOptions({
        items: isBn
          ? ['✅ হ্যাঁ, পূরণ করে দিন (Yes)', '❌ না, দরকার নেই (No)']
          : ['✅ Yes, please fill it', '❌ No, thanks'],
        callback: (choice) => {
          addUserMessage(choice);
          if (/yes|হ্যাঁ/i.test(choice)) {
            startGuidedFillup();
          } else {
            fillStateRef.current.awaitingPermission = false;
            setCurrentOptions(null);
            addBotMessage(isBn ? 'ঠিক আছে, কোনো পরিবর্তন করা হয়নি।' : 'Okay, no changes made.');
          }
        },
      });
      return true;
    }

    // 4. PostProperty live validation errors / missing fields check
    if (
      modalOpen &&
      /(error|missing|baki|kon\s*field|next\s*step|jachche\s*na|jache\s*na|submit\s*hochche\s*na|keno|kano|কি\s*ভুল|বাকি|এরর)/i.test(q)
    ) {
      addUserMessage(raw);
      const errList = Object.values(postState?.stepErrors || {}).filter(Boolean);
      const missing = postState?.missingFields || [];
      if (errList.length > 0) {
        addBotMessage(
          isBn
            ? `এই ফিল্ডগুলোতে এরর দেখাচ্ছে:\n• ${errList.join('\n• ')}\n\nএগুলো পূরণ করলে পরের ধাপে যেতে পারবেন।`
            : `Here are the current form errors:\n• ${errList.join('\n• ')}\n\nPlease complete these to continue.`
        );
      } else if (missing.length > 0) {
        addBotMessage(
          isBn
            ? `আপনার এই আবশ্যিক (*) ফিল্ডগুলো এখনো বাকি আছে:\n• ${missing.slice(0, 6).join('\n• ')}`
            : `These required (*) fields are still empty:\n• ${missing.slice(0, 6).join('\n• ')}`
        );
      } else {
        addBotMessage(
          isBn
            ? 'এই ধাপের সব টেক্সট ফিল্ড ঠিকমতো পূরণ করা আছে! যদি Step 4-এ থাকেন, তাহলে ৪টি ছবি (Bedroom, Bathroom, Kitchen, Outside), ১টি ভিডিও এবং Tax Receipt, Electricity Bill ও ID Proof আপলোড করা আছে কিনা দেখে নিন।'
            : 'All text fields look complete! If you are on Step 4, please make sure 4 mandatory photos, the walkthrough video, Tax Receipt, Electricity Bill, ID Proof, and the declaration checkboxes are completed.'
        );
      }
      return true;
    }

    // 5. Rental terms & PostProperty field explanations (with examples!)
    const knowledge = [
      {
        test: /notice\s*period|নোটিশ\s*পিরিয়ড/i,
        bn: '📌 **Notice Period** মানে হলো—আপনি ঘর বা ফ্ল্যাট ছাড়ার কত দিন বা কত মাস আগে ওনারকে (বাড়ির মালিককে) জানাতে হবে। যেমন: ১ মাস আগে জানালে আপনার সিকিউরিটি ডিপোজিট ঠিকমতো ফেরত পাবেন।',
        en: '📌 **Notice Period** is the advance time (e.g. 1 month) you must inform the owner before vacating the property so your security deposit is refunded smoothly.',
      },
      {
        test: /consideration\s*limit|grace\s*period|বকেয়া|গ্রেস/i,
        bn: '📌 **Consideration Limit (Grace Period)** মানে হলো—কোনো জরুরি কারণে মাসিক ভাড়া দিতে দেরি হলে ওনার সর্বোচ্চ কত মাস পর্যন্ত সময় দেবেন। যেমন: `1` লিখলে ১ মাস পর্যন্ত সময় পাওয়া যাবে।',
        en: '📌 **Consideration Limit (Grace Period)** is the maximum number of months the owner allows as a grace period if rent payment is delayed (e.g. enter `1` for 1 Month).',
      },
      {
        test: /minimum\s*stay|lock[\s-]*in|মিনিমাম\s*স্টে/i,
        bn: '📌 **Minimum Stay (Months)** মানে হলো—ভাড়াটিয়াকে কমপক্ষে কত মাস থাকতে হবে। যেমন: `6` লিখলে কমপক্ষে ৬ মাস থাকতে হবে, আর কোনো বাধ্যবাধকতা না থাকলে `0` লিখুন।',
        en: '📌 **Minimum Stay (Months)** is the minimum duration a tenant must stay (enter `0` for no minimum stay, or `6` for 6 months).',
      },
      {
        test: /security\s*deposit|advance|ডিপোজিট|অ্যাডভান্স/i,
        bn: '📌 **Security Deposit** হলো ওঠার সময় জমা দেওয়া অগ্রিম টাকা (যেমন ₹10,000 বা ১–২ মাসের ভাড়া)। ঘর ছাড়ার সময় কোনো বকেয়া বা ক্ষতি না থাকলে পুরো টাকা ফেরত পাওয়া যায়। ডিপোজিট না নিলে `No Deposit` সিলেক্ট করুন।',
        en: '📌 **Security Deposit** is a refundable advance paid at move-in (returned when vacating after settling dues). Owners can also choose `No Deposit`.',
      },
      {
        test: /street|road|lane|রাস্তা|লেন/i,
        bn: '📍 **Street / Road / Lane** ফিল্ডে আপনার বাড়ির সামনের রাস্তা বা গলির নাম লিখুন।\n**উদাহরণ:** `Boral Main Road` অথবা `24, Rabindra Sarani` বা `Netaji Subhash Road`।',
        en: '📍 In **Street / Road / Lane**, enter the street, road, or lane name of your property.\n**Example:** `Boral Main Road` or `24, Rabindra Sarani`.',
      },
      {
        test: /house\s*\/?\s*flat|flat\s*no|room\s*no|হাউস|ফ্ল্যাট\s*নম্বর/i,
        bn: '🏠 **House / Flat / Room No.** ফিল্ডে আপনার বাড়ি, ফ্ল্যাট বা রুমের নম্বর লিখুন।\n**উদাহরণ:** `Flat 2B`, `Room 4`, অথবা `House 12/A`।',
        en: '🏠 In **House / Flat / Room No.**, enter your exact house, flat, or room number.\n**Example:** `Flat 2B`, `Room 4`, or `House 12/A`.',
      },
      {
        test: /building|apartment|বিল্ডিং|অ্যাপার্টমেন্ট/i,
        bn: '🏢 **Building / Apartment Name** ফিল্ডে বাড়ি বা আবাসনের নাম লিখুন।\n**উদাহরণ:** `Shanti Niketan`, `Uttam Bhavan`, বা `Green View Residency`।',
        en: '🏢 In **Building / Apartment Name**, enter the name of your building or complex.\n**Example:** `Shanti Niketan` or `Uttam Bhavan`.',
      },
      {
        test: /locality|area\s*name|এলাকা/i,
        bn: '🗺️ **Locality / Area Name** ফিল্ডে আপনার পাড়া বা এলাকার নাম লিখুন।\n**উদাহরণ:** `Garia`, `Salt Lake Sector V`, বা `Rajpur Sonarpur`।',
        en: '🗺️ In **Locality / Area Name**, enter your neighbourhood or area name.\n**Example:** `Garia`, `Salt Lake Sector V`, or `Rajpur Sonarpur`.',
      },
      {
        test: /landmark|ল্যান্ডমার্ক/i,
        bn: '🚩 **Nearby Landmark** ফিল্ডে প্রপার্টির কাছাকাছি কোনো পরিচিত জায়গার নাম লিখুন।\n**উদাহরণ:** `Near Garia Metro`, `Opposite City Centre`, বা `Near Boral More`।',
        en: '🚩 In **Nearby Landmark**, enter a well-known place near the property.\n**Example:** `Near Garia Metro` or `Opposite City Centre`.',
      },
      {
        test: /pincode|pin\s*code|পিন\s*কোড/i,
        bn: '📮 **Pincode** ফিল্ডে ৬ সংখ্যার পোস্টাল পিন কোড লিখুন (অথবা Current Location বাটনে ক্লিক করলে অটোমেটিক চলে আসবে)।\n**উদাহরণ:** `700084` বা `700096`।',
        en: '📮 In **Pincode**, enter the 6-digit postal code (or click Current Location to auto-fill).\n**Example:** `700084`.',
      },
      {
        test: /property\s*area|sq\.?\s*ft|sqft|এরিয়া/i,
        bn: '📐 **Property Area (sq. ft.)** ফিল্ডে রুম বা ফ্ল্যাটটি কত স্কয়ার ফুটের তা সংখ্যায় লিখুন।\n**উদাহরণ:** একটি সিঙ্গেল রুম হলে `150`–`250`, আর ২ BHK ফ্ল্যাট হলে `750`–`950` লিখুন।',
        en: '📐 In **Property Area (sq. ft.)**, enter the approximate floor area in square feet.\n**Example:** `200` for a single room or `850` for a 2 BHK flat.',
      },
      {
        test: /furnish|ফার্নিশ/i,
        bn: '🛋️ **Furnishing** ৩ রকমের হয়:\n• **Unfurnished:** কোনো আসবাবপত্র নেই।\n• **Semi-furnished:** ফ্যান, লাইট, খাট বা ওয়ার্ডরোবের মতো বেসিক জিনিস আছে।\n• **Fully furnished:** খাট, আলমারি, AC, ফ্রিজ, গিজার ইত্যাদি সব রয়েছে।',
        en: '🛋️ **Furnishing** options:\n• **Unfurnished:** No furniture.\n• **Semi-furnished:** Basic items like fan, light, or bed.\n• **Fully furnished:** Complete setup with bed, wardrobe, AC/fridge, etc.',
      },
      {
        test: /sub[\s-]*meter|electricity|ইলেকট্রিসিটি|বিদ্যুৎ/i,
        bn: '⚡ **Electricity**: `Included` মানে ভাড়ার মধ্যেই বিদ্যুৎ বিল ধরা আছে। আর `Excluded (Sub-meter)` মানে আপনার আলাদা মিটার অনুযায়ী প্রতি ইউনিট (যেমন ₹8/unit) হিসেবে আলাদা বিল দিতে হবে।',
        en: '⚡ **Electricity**: `Included` means power is part of rent; `Excluded (Sub-meter)` means you pay separately per unit consumed (e.g., ₹8/unit).',
      },
      {
        test: /10[\s-]*min|quick\s*delivery|blinkit|zepto|flipkart\s*min|amazon\s*now/i,
        bn: '⚡ **10-Min & Quick Delivery** মানে আপনার এলাকায় Blinkit, Zepto, Flipkart Minutes, Amazon Now বা Instamart-এর মতো দ্রুত ডেলিভারি সার্ভিস চালু আছে কিনা।',
        en: '⚡ **10-Min & Quick Delivery** indicates whether instant delivery apps like Blinkit, Zepto, Flipkart Minutes, or Amazon Now deliver to this address.',
      },
      {
        test: /tax\s*receipt|electricity\s*bill|id\s*proof|verification\s*doc|ডকুমেন্ট/i,
        bn: '📄 **Owner Verification Documents**-এ ৩টি ডকুমেন্ট আপলোড করতে হয় (শুধু অ্যাডমিন ভেরিফিকেশনের জন্য, টেন্যান্ট দেখতে পাবে না):\n১. Property Tax Receipt\n২. Electricity Bill Receipt\n৩. Owner ID Proof (Aadhar বা Voter Card)',
        en: '📄 **Owner Verification Documents** requires 3 proofs (visible only to Admin for authenticity checks): Property Tax Receipt, Electricity Bill Receipt, and Aadhar/Voter ID Proof.',
      },
      {
        test: /shared|members|roommate|শেয়ার/i,
        bn: '👥 **Shared Room Members**: আপনি যদি Shared / Double / Triple রুম সিলেক্ট করেন, তাহলে ওই রুমে মোট কত জন মেম্বার থাকবে সেই সংখ্যাটি লিখুন (যেমন: `2` বা `3`)।',
        en: '👥 **Shared Room Members**: When selecting a shared room, enter the total number of members sharing the room (e.g., `2` or `3`).',
      },
    ];

    const hit = knowledge.find((k) => k.test.test(q));
    if (hit) {
      addUserMessage(raw);
      addBotMessage(isBn ? hit.bn : hit.en);
      return true;
    }

    // 6. On non-Home pages (Property Details, Post Property, etc.), never fall back to property-search NLU for general questions
    if (!checkIsHomePage()) {
      addUserMessage(raw);
      addBotMessage(
        isBn
          ? modalOpen
            ? 'আমি আপনাকে ফর্মের যেকোনো ফিল্ড উদাহরণসহ বুঝিয়ে দিতে পারি (যেমন: "Street / Road / Lane এ কী লিখব?", "Consideration Limit মানে কী?", "কি এরর আসছে?"), অথবা আপনার অনুমতি নিয়ে ফর্ম পূরণ করে দিতে পারি ("ফর্ম পূরণ করে দাও")।'
            : 'আমি আপনাকে এই প্রপার্টির যেকোনো নিয়ম বা টার্ম বুঝিয়ে দিতে পারি (যেমন: "Notice period মানে কী?", "Security deposit কী?", "Sub-meter কী?")।'
          : modalOpen
          ? 'I can explain any form field with examples (e.g. "What should I write in Street / Road / Lane?", "What error is missing?"), or fill the form step-by-step if you ask me ("Help me fill the form").'
          : 'I can explain any rental term on this property page (e.g. "What is Notice Period?", "What is Security Deposit?", "What is Consideration Limit?").'
      );
      return true;
    }

    return false;
  };

  const handleSendTyped = async (e) => {
    if (e) e.preventDefault();
    const raw = inputText.trim();
    if (!raw || busy) return;
    setInputText('');

    if (isRestricted) {
      handleRestrictedChatQuery(raw);
      return;
    }

    if (handleContextualAssistant(raw)) {
      return;
    }

    const q = raw.toLowerCase().trim();

    // 1. If budget slider is active and user typed a number
    if (stateRef.current.step === 'budget' || showBudgetSlider) {
      const nums = q.match(/(?:₹|rs\.?\s*)?(\d{3,6})/);
      if (nums) {
        const num = Number(nums[1]);
        stateRef.current.budget = num;
        setBudgetVal(num);
        setShowBudgetSlider(false);
        addUserMessage(raw);
        matchProperties();
        return;
      }
    }

    // 2. If there are active options on screen, check if user's typed input closely matches one of them
    if (currentOptions && currentOptions.items && currentOptions.callback) {
      const matched = currentOptions.items.find((item) => {
        const itemLower = item.toLowerCase();
        const clean = itemLower.replace(/\s*\(.*?\)/, '').replace(/^[^\w\u0980-\u09FF\u0900-\u097F]+/, '').trim();
        return itemLower === q || clean === q;
      });
      if (matched) {
        const cb = currentOptions.callback;
        setCurrentOptions(null);
        cb(matched);
        return;
      }
    }

    // 3. Sublocation direct reply when bot asked for a sublocation
    if (stateRef.current.step === 'sublocation' && q.length <= 40 && !q.includes('?')) {
      handleSubLocationSelect(raw, raw);
      return;
    }

    // 4. Call backend AI NLU (with fast local multilingual fallback)
    addUserMessage(raw);
    setBusy(true);
    let aiRes = null;
    try {
      const resp = await api.post('/ai/chat', {
        message: raw,
        language: langRef.current,
        step: stateRef.current.step,
      });
      aiRes = resp?.data || null;
    } catch {
      aiRes = null;
    } finally {
      setBusy(false);
    }

    if (!aiRes || !aiRes.intent) {
      aiRes = localFallbackNlu(raw, langRef.current);
    }

    const detectedLang = ['en', 'bn', 'hi'].includes(aiRes.language) ? aiRes.language : langRef.current;
    if (detectedLang !== langRef.current) {
      setChatLanguage(detectedLang);
    }
    const t = CHAT_I18N[detectedLang] || CHAT_I18N.en;
    const ext = aiRes.extracted || {};

    if (aiRes.intent === 'LANGUAGE_SET') {
      addBotMessage(aiRes.reply || t.langSet);
      showMainMenu(detectedLang);
      return;
    }

    if (aiRes.intent === 'CHANGE_LANGUAGE') {
      askLanguage();
      return;
    }

    if (aiRes.intent === 'HELP_SUPPORT') {
      if (aiRes.reply) {
        addBotMessage(aiRes.reply);
      }
      if (aiRes.help_topic) {
        answerHelpTopic(aiRes.help_topic);
      } else {
        stateRef.current.step = 'help';
        setCurrentOptions({
          items: t.helpOpts,
          callback: (choice) => {
            addUserMessage(choice);
            if (choice.includes('Main Menu') || choice.includes('মেইন মেনু') || choice.includes('मुख्य मेनू')) {
              showMainMenu();
            } else {
              answerHelpTopic(choice);
            }
          },
        });
      }
      return;
    }

    if (aiRes.intent === 'SEARCH_FACILITY') {
      if (aiRes.reply) {
        addBotMessage(aiRes.reply);
      }
      showFacilityMenu();
      return;
    }

    if (aiRes.intent === 'SEARCH_HOME') {
      if (ext.location) stateRef.current.location = ext.location;
      if (ext.type) stateRef.current.type = ext.type;
      if (ext.subtype) stateRef.current.subtype = ext.subtype;
      if (ext.budget) {
        stateRef.current.budget = Number(ext.budget);
        setBudgetVal(Number(ext.budget));
      }
      if (ext.gender) stateRef.current.gender = ext.gender;
      if (ext.person) stateRef.current.person = ext.person;

      const hasEnough = Boolean(stateRef.current.location && (stateRef.current.type || ext.budget));
      if (hasEnough) {
        addBotMessage(
          aiRes.reply ||
            (detectedLang === 'bn'
              ? `${stateRef.current.location}-এ ₹${Number(stateRef.current.budget).toLocaleString('en-IN')}-এর মধ্যে সেরা ঘর খুঁজছি…`
              : detectedLang === 'hi'
              ? `${stateRef.current.location} में ₹${Number(stateRef.current.budget).toLocaleString('en-IN')} के अंदर सबसे अच्छे घर ढूँढ रहे हैं…`
              : `Searching rentals in ${stateRef.current.location} under ₹${Number(stateRef.current.budget).toLocaleString('en-IN')}…`)
        );
        setTimeout(matchProperties, 350);
        return;
      }

      if (aiRes.reply) addBotMessage(aiRes.reply);
      if (!stateRef.current.location) {
        askLocation();
      } else if (!stateRef.current.person) {
        askPerson();
      } else if (!stateRef.current.gender) {
        askGender();
      } else if (!stateRef.current.type) {
        askType();
      } else {
        askBudget();
      }
      return;
    }

    // GREETING or CLARIFY -> never blindly treat text as a location
    addBotMessage(aiRes.reply || t.menuPrompt);
    showMainMenu(detectedLang);
  };

  const openOnLeft = typeof window !== 'undefined' ? botPos.x > window.innerWidth / 2 : true;
  const openAbove = typeof window !== 'undefined' ? botPos.y > window.innerHeight / 2 : true;

  return (
    <div
      className="pointkey-homemate-wrap"
      style={{
        left: `${botPos.x}px`,
        top: `${botPos.y}px`,
        right: 'auto',
        bottom: 'auto',
      }}
    >
      <style>{`
        .pointkey-homemate-wrap {
          position: fixed;
          z-index: 99999;
          font-family: 'Montserrat', 'Segoe UI', system-ui, sans-serif;
          user-select: none;
        }

        .homemate-robot-btn {
          position: relative;
          width: 82px;
          height: 92px;
          padding: 0;
          border: 0;
          background: transparent;
          cursor: grab;
          touch-action: none;
          display: flex;
          align-items: center;
          justify-content: center;
          outline: none;
          transition: transform 0.18s ease;
        }
        .homemate-robot-btn:active,
        .homemate-robot-btn.is-dragging {
          cursor: grabbing;
        }
        .homemate-robot-btn:hover:not(.is-dragging) {
          transform: scale(1.07);
        }

        .homemate-robot-svg {
          width: 82px;
          height: 92px;
          overflow: visible;
          filter: drop-shadow(0 8px 16px rgba(11, 37, 69, 0.22));
        }

        .robot-float-group {
          animation: robotFloat 3s ease-in-out infinite;
          transform-origin: center center;
        }
        .is-dragging .robot-float-group {
          animation: none;
        }

        .robot-head-group {
          transform-origin: 60px 56px;
          animation: robotHeadIdle 6.5s ease-in-out infinite;
        }
        .is-welcoming .robot-head-group {
          animation: robotHeadWelcome 1.4s ease-in-out infinite;
        }
        .is-dragging .robot-head-group {
          animation: robotHeadDrag 0.45s ease-in-out infinite alternate;
        }
        .is-head-spinning .robot-head-group {
          transform-origin: 60px 40px;
          animation: robotHeadSpin360 1.1s cubic-bezier(0.4, 0, 0.2, 1) 1;
        }

        .robot-arm-left {
          transform-origin: 36px 65px;
          transition: transform 0.2s ease;
        }
        .robot-arm-right {
          transform-origin: 84px 65px;
          transition: transform 0.2s ease;
        }
        .is-welcoming .robot-arm-left {
          animation: robotWaveLeft 0.55s ease-in-out infinite alternate;
        }
        .is-dragging .robot-arm-left {
          animation: robotArmDragLeft 0.32s ease-in-out infinite alternate;
        }
        .is-dragging .robot-arm-right {
          animation: robotArmDragRight 0.32s ease-in-out infinite alternate;
        }

        .robot-eye {
          transform-origin: center center;
          transform-box: fill-box;
          animation: robotBlink 4.6s infinite;
        }

        .homemate-welcome-bubble {
          position: absolute;
          bottom: 94px;
          right: 6px;
          background: #0b2545;
          color: #ffffff;
          font-size: 11px;
          font-weight: 700;
          padding: 7px 12px;
          border-radius: 14px 14px 4px 14px;
          white-space: nowrap;
          box-shadow: 0 8px 22px rgba(11, 37, 69, 0.28);
          border: 1px solid rgba(91, 231, 255, 0.45);
          pointer-events: auto;
          cursor: pointer;
          animation: bubblePop 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        }

        @keyframes robotFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes robotHeadIdle {
          0%, 100% { transform: rotate(0deg) translateX(0px); }
          20% { transform: rotate(-6deg) translateX(-2px); }
          45% { transform: rotate(0deg) translateX(0px); }
          65% { transform: rotate(6deg) translateX(2px); }
          85% { transform: rotate(-2deg) translateX(0px); }
        }
        @keyframes robotHeadWelcome {
          0%, 100% { transform: rotate(-5deg) translateY(0px); }
          50% { transform: rotate(7deg) translateY(-2px); }
        }
        @keyframes robotHeadDrag {
          0% { transform: rotate(-10deg) translateY(-2px); }
          100% { transform: rotate(10deg) translateY(1px); }
        }
        @keyframes robotHeadSpin360 {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes robotWaveLeft {
          0% { transform: rotate(45deg); }
          100% { transform: rotate(95deg); }
        }
        @keyframes robotArmDragLeft {
          0% { transform: rotate(12deg); }
          100% { transform: rotate(42deg); }
        }
        @keyframes robotArmDragRight {
          0% { transform: rotate(-12deg); }
          100% { transform: rotate(-42deg); }
        }
        @keyframes robotBlink {
          0%, 44%, 48%, 94%, 98%, 100% { transform: scaleY(1); }
          46%, 96% { transform: scaleY(0.15); }
        }
        @keyframes bubblePop {
          0% { opacity: 0; transform: translateY(6px) scale(0.92); }
          100% { opacity: 1; transform: translateY(0px) scale(1); }
        }

        /* CHAT WINDOW */
        .homemate-window {
          position: fixed;
          width: 380px;
          max-width: calc(100vw - 24px);
          height: min(560px, calc(100dvh - 110px));
          background: #fff;
          border: 1px solid #ebe1c9;
          border-radius: 20px;
          box-shadow: 0 25px 80px rgba(20, 20, 20, 0.28);
          overflow: hidden;
          display: flex;
          flex-direction: column;
          animation: homematePop .22s cubic-bezier(0.16, 1, 0.3, 1);
        }

        @keyframes homematePop {
          0% { opacity: 0; transform: translateY(14px) scale(0.96); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }

        .homemate-head {
          padding: 14px 16px;
          background: linear-gradient(135deg, #1f4d3f 0%, #15382e 100%);
          color: #fff;
          display: flex;
          align-items: center;
          gap: 12px;
        }

        .homemate-avatar {
          width: 38px;
          height: 38px;
          border-radius: 12px;
          background: rgba(255, 255, 255, 0.2);
          display: grid;
          place-items: center;
          font-weight: 900;
          font-size: 14px;
          border: 1px solid rgba(255, 255, 255, 0.3);
        }

        .homemate-head strong {
          display: block;
          font-size: 15px;
          font-weight: 800;
        }

        .homemate-head small {
          display: block;
          font-size: 11px;
          opacity: .88;
          margin-top: 1px;
        }

        .homemate-close {
          margin-left: auto;
          border: 0;
          background: transparent;
          color: #fff;
          font-size: 24px;
          line-height: 1;
          cursor: pointer;
          opacity: .85;
          transition: opacity .2s;
        }

        .homemate-close:hover {
          opacity: 1;
        }

        .homemate-body {
          flex: 1;
          padding: 16px;
          overflow-y: auto;
          background: #f6efdf;
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .homemate-msg {
          max-width: 88%;
          padding: 10px 14px;
          border-radius: 14px;
          font-size: 12px;
          line-height: 1.55;
          word-break: break-word;
          white-space: pre-wrap;
        }

        .homemate-msg.bot {
          background: #fff;
          border: 1px solid #ebe1c9;
          color: #141414;
          align-self: flex-start;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
        }

        .homemate-msg.user {
          align-self: flex-end;
          background: #1f4d3f;
          color: #fff;
          box-shadow: 0 3px 10px rgba(31, 77, 63, 0.25);
        }

        .homemate-options {
          display: flex;
          flex-wrap: wrap;
          gap: 7px;
          margin: 6px 0 10px;
        }

        .homemate-opt {
          border: 1px solid #ebe1c9;
          background: #fff;
          color: #1f4d3f;
          border-radius: 12px;
          padding: 8px 12px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
          transition: all .16s;
          box-shadow: 0 2px 6px rgba(0,0,0,0.03);
        }

        .homemate-opt:hover {
          border-color: #1f4d3f;
          background: #f3ead6;
          transform: translateY(-1px);
        }

        .homemate-slider-box {
          background: #fff;
          border: 1px solid #ebe1c9;
          border-radius: 14px;
          padding: 14px;
          margin: 6px 0;
        }

        .homemate-range {
          width: 100%;
          accent-color: #1f4d3f;
          cursor: pointer;
        }

        .homemate-budget-val {
          font-size: 15px;
          font-weight: 900;
          color: #1f4d3f;
          text-align: center;
          margin: 6px 0 12px;
        }

        .homemate-slider-btn {
          width: 100%;
          border: 0;
          border-radius: 10px;
          padding: 10px;
          background: #1f4d3f;
          color: #fff;
          font-weight: 700;
          font-size: 12px;
          cursor: pointer;
          transition: background .15s;
        }

        .homemate-slider-btn:hover {
          background: #15382e;
        }

        /* Result card inside chatbot */
        .homemate-result-card {
          display: flex;
          gap: 10px;
          padding: 10px;
          background: #fff;
          border: 1px solid #ebe1c9;
          border-radius: 14px;
          cursor: pointer;
          transition: all .2s;
        }

        .homemate-result-card:hover {
          border-color: #1f4d3f;
          transform: translateY(-1px);
          box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
        }

        .homemate-result-img {
          width: 64px;
          height: 60px;
          border-radius: 10px;
          object-fit: cover;
          flex-shrink: 0;
        }

        .homemate-result-info {
          min-width: 0;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .homemate-result-info b {
          font-size: 12px;
          color: #141414;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .homemate-result-info span {
          font-size: 10px;
          color: #5b5547;
          margin-top: 2px;
        }

        .homemate-result-info strong {
          font-size: 12px;
          color: #1f4d3f;
          margin-top: 3px;
        }

        .homemate-why {
          font-size: 9px;
          color: #e08a1e;
          font-weight: 700;
          margin-top: 2px;
        }

        .homemate-typing {
          display: flex;
          gap: 8px;
          padding: 10px 12px;
          background: #fff;
          border-top: 1px solid #ebe1c9;
        }

        .homemate-input {
          flex: 1;
          border: 1.5px solid #d8cba9;
          border-radius: 12px;
          padding: 10px 14px;
          font-size: 12px;
          outline: none;
          color: #141414;
          transition: border-color .15s;
        }

        .homemate-input:focus {
          border-color: #1f4d3f;
          box-shadow: 0 0 0 3px rgba(31, 77, 63, 0.12);
        }

        .homemate-send {
          border: 0;
          border-radius: 12px;
          padding: 0 16px;
          background: #1f4d3f;
          color: #fff;
          font-weight: 800;
          font-size: 12px;
          cursor: pointer;
          transition: background .15s;
        }

        .homemate-send:hover {
          background: #15382e;
        }

        @media (max-width: 768px) {
          .homemate-window {
            width: calc(100vw - 20px);
            max-width: 420px;
            height: min(510px, calc(100dvh - 140px));
            border-radius: 18px;
          }
          .homemate-input {
            font-size: 16px;
            padding: 9px 12px;
          }
          .homemate-robot-btn,
          .homemate-robot-svg {
            width: 68px;
            height: 76px;
          }
        }

        /* STRIKE SYSTEM BANNER & APPEAL MODAL STYLES */
        .homemate-strike-card {
          background: #ffffff;
          border: 1.5px solid #f59e0b;
          border-radius: 14px;
          padding: 12px 14px;
          margin-bottom: 8px;
          box-shadow: 0 4px 14px rgba(245, 158, 11, 0.12);
        }
        .homemate-strike-card.blocked {
          border-color: #e11d48;
          box-shadow: 0 4px 14px rgba(225, 29, 72, 0.12);
        }
        .strike-badge-label {
          display: inline-flex;
          align-items: center;
          gap: 4px;
          background: #fef3c7;
          color: #92400e;
          border: 1px solid #fde68a;
          border-radius: 8px;
          font-size: 10px;
          font-weight: 800;
          padding: 2px 8px;
          text-transform: uppercase;
          letter-spacing: .02em;
        }
        .homemate-strike-card.blocked .strike-badge-label {
          background: #ffe4e6;
          color: #9f1239;
          border-color: #fecdd3;
        }
        .strike-title {
          font-size: 13px;
          font-weight: 800;
          color: #1f2937;
          margin: 6px 0 2px;
        }
        .strike-reason {
          font-size: 11px;
          color: #4b5563;
          margin: 0 0 5px;
          line-height: 1.4;
        }
        .strike-reason strong {
          color: #111827;
        }
        .strike-subtext {
          font-size: 10.5px;
          color: #6b7280;
          line-height: 1.4;
          margin: 0 0 8px;
        }
        .appeal-open-btn {
          width: 100%;
          border: 0;
          border-radius: 10px;
          background: #1f4d3f;
          color: #ffffff;
          font-size: 11px;
          font-weight: 800;
          padding: 8px 12px;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: transform .15s, background .15s;
        }
        .appeal-open-btn:hover {
          background: #15382e;
          transform: translateY(-1px);
        }
        .appeal-submitted-notice {
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 10px;
          padding: 8px 10px;
          font-size: 10.5px;
          color: #166534;
          display: flex;
          align-items: flex-start;
          gap: 6px;
          line-height: 1.35;
        }
        .appeal-rejected-notice {
          background: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 10px;
          padding: 8px 10px;
          font-size: 10.5px;
          color: #991b1b;
          display: flex;
          align-items: flex-start;
          gap: 6px;
          line-height: 1.35;
        }

        /* APPEAL MODAL OVERLAY INSIDE WINDOW */
        .homemate-appeal-overlay {
          position: absolute;
          inset: 0;
          background: rgba(15, 23, 42, 0.75);
          backdrop-filter: blur(4px);
          z-index: 999;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          border-radius: 20px;
          overflow: hidden;
          animation: modalSlideUp .22s cubic-bezier(0.16, 1, 0.3, 1);
        }
        @keyframes modalSlideUp {
          0% { opacity: 0; transform: translateY(24px); }
          100% { opacity: 1; transform: translateY(0); }
        }
        .homemate-appeal-sheet {
          background: #ffffff;
          border-radius: 20px 20px 0 0;
          padding: 16px;
          max-height: 92%;
          overflow-y: auto;
          box-shadow: 0 -10px 40px rgba(0, 0, 0, 0.3);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .appeal-sheet-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          border-bottom: 1px solid #ebe1c9;
          padding-bottom: 8px;
        }
        .appeal-sheet-head h4 {
          margin: 0;
          font-size: 13.5px;
          font-weight: 800;
          color: #1f4d3f;
        }
        .appeal-sheet-head p {
          margin: 2px 0 0;
          font-size: 10px;
          color: #6b7280;
        }
        .appeal-sheet-close {
          border: 0;
          background: #f3f4f6;
          border-radius: 8px;
          width: 24px;
          height: 24px;
          font-size: 13px;
          cursor: pointer;
          display: grid;
          place-items: center;
          color: #4b5563;
        }
        .appeal-rules-box {
          background: #faf7f0;
          border: 1px solid #ebe1c9;
          border-radius: 12px;
          padding: 10px 12px;
          font-size: 11px;
          color: #4b5563;
          line-height: 1.45;
        }
        .appeal-rules-box h6 {
          margin: 0 0 6px;
          font-size: 11px;
          font-weight: 800;
          color: #1f4d3f;
        }
        .appeal-rules-box ul {
          margin: 0;
          padding-left: 14px;
        }
        .appeal-rules-box li {
          margin-bottom: 4px;
        }
        .appeal-warning-box {
          background: #fffbeb;
          border: 1px solid #fde68a;
          border-radius: 10px;
          padding: 8px 10px;
          font-size: 10.5px;
          color: #92400e;
          line-height: 1.35;
        }
        .appeal-textarea {
          width: 100%;
          border: 1px solid #d1d5db;
          border-radius: 10px;
          padding: 8px 10px;
          font-size: 11px;
          box-sizing: border-box;
          font-family: inherit;
          resize: none;
        }
        .appeal-checkbox-row {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          font-size: 10.5px;
          color: #374151;
          line-height: 1.35;
          cursor: pointer;
        }
        .appeal-checkbox-row input {
          margin-top: 2px;
          accent-color: #1f4d3f;
        }
        .appeal-action-row {
          display: flex;
          gap: 8px;
          margin-top: 4px;
        }
        .appeal-submit-btn {
          flex: 1;
          border: 0;
          border-radius: 10px;
          background: #1f4d3f;
          color: #ffffff;
          font-size: 11px;
          font-weight: 800;
          padding: 9px;
          cursor: pointer;
          transition: opacity .15s;
        }
        .appeal-submit-btn:disabled {
          opacity: .5;
          cursor: not-allowed;
        }
        .appeal-cancel-btn {
          border: 1px solid #d1d5db;
          border-radius: 10px;
          background: #ffffff;
          color: #4b5563;
          font-size: 11px;
          font-weight: 700;
          padding: 9px 12px;
          cursor: pointer;
        }
      `}</style>

      {/* CHAT WINDOW */}
      {isOpen && (
        <div
          className="homemate-window"
          style={{
            left: openOnLeft ? 'auto' : '12px',
            right: openOnLeft ? '12px' : 'auto',
            bottom: openAbove ? '96px' : 'auto',
            top: openAbove ? 'auto' : '84px',
          }}
        >
          <div className="homemate-head">
            <div className="homemate-avatar">pR</div>
            <div>
              <strong>HomeMate</strong>
              <small>
                {isRestricted
                  ? (CHAT_I18N[language] || CHAT_I18N.en).restrictedSubtitle
                  : (CHAT_I18N[language] || CHAT_I18N.en).subtitle}
              </small>
            </div>
            {!isRestricted && checkIsHomePage() && (
              <button
                type="button"
                onClick={startDialogue}
                style={{
                  marginLeft: 'auto',
                  marginRight: '6px',
                  border: '1px solid rgba(255,255,255,0.28)',
                  background: 'rgba(255,255,255,0.14)',
                  color: '#fff',
                  borderRadius: '999px',
                  padding: '4px 10px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
                title="Main Menu"
              >
                ☰ {(CHAT_I18N[language] || CHAT_I18N.en).menuBtn}
              </button>
            )}
            <button
              className="homemate-close"
              onClick={() => setIsOpen(false)}
              aria-label="Close HomeMate"
              style={!isRestricted && checkIsHomePage() ? { marginLeft: 0 } : { marginLeft: 'auto' }}
            >
              ×
            </button>
          </div>

          <div className="homemate-body" ref={bodyRef}>
            {/* STRIKE 1 & STRIKE 2 PERSISTENT NOTICE CARD */}
            {user?.account_status === 'SUSPENDED' && (
              <div className="homemate-strike-card">
                <span className="strike-badge-label">⚠️ Rule Violation · Strike 1 of 2</span>
                <h5 className="strike-title">Account Suspended by Admin</h5>
                <p className="strike-reason">
                  <strong>Reason:</strong> {user.block_reason || 'PointKey platform rules & regulations violation.'}
                </p>
                <p className="strike-subtext">
                  Your access to View Details, Advance Payments, and Visit Bookings is currently disabled by Admin.
                </p>

                {user.unblock_appeal_status === 'SUBMITTED' ? (
                  <div className="appeal-submitted-notice">
                    <span>⏳</span>
                    <div>
                      <strong>Appeal Under Review</strong>
                      <p style={{ margin: '2px 0 0' }}>Your signed rules undertaking has been submitted to Admin. Access will be restored upon manual approval.</p>
                    </div>
                  </div>
                ) : user.unblock_appeal_status === 'REJECTED' ? (
                  <div>
                    <div className="appeal-rejected-notice">
                      <span>✕</span>
                      <span>Your previous appeal was rejected by Admin. You may submit an updated pledge.</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowAppealModal(true)}
                      className="appeal-open-btn"
                      style={{ marginTop: '6px' }}
                    >
                      📝 Resubmit Unblock Agreement
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAppealModal(true)}
                    className="appeal-open-btn"
                  >
                    📝 Unblock Me / Appeal Suspension
                  </button>
                )}
              </div>
            )}

            {user?.account_status === 'BLOCKED' && (
              <div className="homemate-strike-card blocked">
                <span className="strike-badge-label">⛔ Permanent Ban · Strike 2</span>
                <h5 className="strike-title">Account Permanently Blocked</h5>
                <p className="strike-reason">
                  <strong>Reason:</strong> {user.block_reason || 'Repeated rule violations.'}
                </p>
                <p className="strike-subtext">
                  In accordance with PointKey zero-tolerance community safety policies, repeated violations result in permanent account termination. No appeals or unblocking are permitted.
                </p>
              </div>
            )}

            {messages.map((m) => (
              <div key={m.id} className={`homemate-msg ${m.sender}`}>
                {m.text}
              </div>
            ))}

            {/* Interactive Options Pills */}
            {currentOptions && (
              <div className="homemate-options">
                {currentOptions.items.map((opt, i) => (
                  <button
                    key={i}
                    className="homemate-opt"
                    onClick={() => {
                      const cb = currentOptions.callback;
                      setCurrentOptions(null);
                      cb(opt);
                    }}
                  >
                    {opt}
                  </button>
                ))}
              </div>
            )}

            {/* Range Slider for Budget Question */}
            {showBudgetSlider && (
              <div className="homemate-slider-box">
                <input
                  type="range"
                  min={3000}
                  max={50000}
                  step={500}
                  value={budgetVal}
                  onChange={(e) => setBudgetVal(Number(e.target.value))}
                  className="homemate-range"
                />
                <div className="homemate-budget-val">
                  Up to ₹{budgetVal.toLocaleString('en-IN')}/mo
                </div>
                <button
                  className="homemate-slider-btn"
                  onClick={() => {
                    setShowBudgetSlider(false);
                    stateRef.current.budget = budgetVal;
                    addUserMessage(`Up to ₹${budgetVal.toLocaleString('en-IN')}`);
                    matchProperties();
                  }}
                >
                  {(CHAT_I18N[language] || CHAT_I18N.en).findBtn}
                </button>
              </div>
            )}

            {/* Matched Property Cards inside Chat */}
            {matchedResults.length > 0 && (
              <div style={{ display: 'grid', gap: '8px', margin: '4px 0' }}>
                {matchedResults.map((prop, idx) => (
                  <div
                    key={idx}
                    className="homemate-result-card"
                    onClick={() => {
                      setIsOpen(false);
                      navigate(`/tenant/property/${prop.id}`);
                    }}
                  >
                    <img
                      src={prop.image || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=600&q=80'}
                      alt={prop.title}
                      className="homemate-result-img"
                    />
                    <div className="homemate-result-info">
                      <b>{idx + 1}. {prop.title}</b>
                      <span>{prop.location} · {prop.type || prop.subtype}</span>
                      <strong>₹{Number(prop.price || prop.monthly_rent).toLocaleString('en-IN')}/month</strong>
                      <div className="homemate-why">✓ Verified Match</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="homemate-typing">
            <input
              type="text"
              placeholder={
                isRestricted
                  ? (CHAT_I18N[language] || CHAT_I18N.en).restrictedPlaceholder
                  : (CHAT_I18N[language] || CHAT_I18N.en).placeholder
              }
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendTyped()}
              className="homemate-input"
            />
            <button
              onClick={handleSendTyped}
              disabled={busy}
              className="homemate-send"
            >
              {busy ? '…' : (CHAT_I18N[language] || CHAT_I18N.en).send}
            </button>
          </div>

          {/* ===============================================================
              REINSTATEMENT APPEAL & RULES UNDERTAKING SHEET (STRIKE 1 ONLY)
              =============================================================== */}
          {showAppealModal && (
            <div className="homemate-appeal-overlay">
              <div className="homemate-appeal-sheet">
                <div className="appeal-sheet-head">
                  <div>
                    <h4>PointKey Reinstatement Undertaking</h4>
                    <p>Community Rules &amp; Regulations Agreement (1st Warning)</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAppealModal(false)}
                    className="appeal-sheet-close"
                  >
                    ✕
                  </button>
                </div>

                <div className="appeal-warning-box">
                  <strong>⚠️ Critical Notice:</strong> This is your <u>First and Only Warning (Strike 1)</u>. Once unblocked by Admin, any future rule breach will trigger <strong>Strike 2 (Permanent Ban)</strong> with zero appeals allowed.
                </div>

                <div className="appeal-rules-box">
                  <h6>PointKey Platform Rules Undertaking:</h6>
                  <ul>
                    <li><strong>1. No AI / Fake Room Photos:</strong> All photos must genuinely represent the actual property taken on-site.</li>
                    <li><strong>2. No Off-Platform Deals:</strong> Advance payments &amp; bookings must strictly be made via PointKey escrow checkout. Demanding cash/direct UPI is strictly forbidden.</li>
                    <li><strong>3. Price Transparency:</strong> The rent amount and terms on the app are binding. Demanding extra charges is a direct rule violation.</li>
                    <li><strong>4. Honesty &amp; Fair Conduct:</strong> Accurate representation of amenities and respectful communication.</li>
                  </ul>
                </div>

                <div>
                  <label style={{ fontSize: '11px', fontWeight: 700, color: '#374151', display: 'block', marginBottom: '4px' }}>
                    Your Pledge / Explanation to Admin:
                  </label>
                  <textarea
                    rows={2}
                    value={appealText}
                    onChange={(e) => setAppealText(e.target.value)}
                    placeholder="I acknowledge the platform rules and pledge to strictly follow PointKey guidelines without violation..."
                    className="appeal-textarea"
                  />
                </div>

                <label className="appeal-checkbox-row">
                  <input
                    type="checkbox"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                  />
                  <span>
                    I have read, understood, and solemnly pledge to follow all PointKey rules and regulations. I acknowledge that any second violation results in permanent Strike 2 termination.
                  </span>
                </label>

                {appealError && (
                  <p style={{ color: '#dc2626', fontSize: '10.5px', margin: '2px 0' }}>{appealError}</p>
                )}

                <div className="appeal-action-row">
                  <button
                    type="button"
                    onClick={() => setShowAppealModal(false)}
                    className="appeal-cancel-btn"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!agreedToTerms || submittingAppeal}
                    onClick={handleSubmitAppeal}
                    className="appeal-submit-btn"
                  >
                    {submittingAppeal ? 'Submitting Application...' : 'Submit Unblock Application'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* WELCOME BUBBLE ON FIRST VISIT */}
      {!isOpen && showWelcomeBubble && (
        <div
          className="homemate-welcome-bubble"
          onClick={handleOpen}
          role="button"
          tabIndex={0}
        >
          Hi! 👋 {getTimeGreeting()}! Welcome to PointKey
        </div>
      )}

      {/* MOVABLE 3D-STYLE ROBOT LAUNCHER (TRANSPARENT BACKGROUND) */}
      <button
        type="button"
        className={`homemate-robot-btn ${isDragging ? 'is-dragging' : ''} ${isWelcoming && !isOpen ? 'is-welcoming' : ''} ${isHeadSpinning && !isDragging ? 'is-head-spinning' : ''}`}
        onPointerDown={handleBotPointerDown}
        aria-label="Open NestAI Robot Assistant (Drag to move)"
        title="Click to chat · Drag to move"
        style={{
          transform: isDragging ? `rotate(${dragTilt}deg) scale(1.06)` : undefined,
        }}
      >
        <svg
          viewBox="0 0 120 132"
          className="homemate-robot-svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="pkRobotShell" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#e5ecf4" />
              <stop offset="100%" stopColor="#b8c4d6" />
            </linearGradient>
            <linearGradient id="pkRobotBody" x1="15%" y1="0%" x2="85%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="50%" stopColor="#e8eef6" />
              <stop offset="100%" stopColor="#b4c0d2" />
            </linearGradient>
            <radialGradient id="pkRobotVisor" cx="50%" cy="40%" r="65%">
              <stop offset="0%" stopColor="#123047" />
              <stop offset="100%" stopColor="#07121d" />
            </radialGradient>
            <linearGradient id="pkRobotArm" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f5f8fc" />
              <stop offset="100%" stopColor="#c3cddc" />
            </linearGradient>
          </defs>

          {/* Ground shadow */}
          <ellipse cx="60" cy="122" rx="20" ry="4" fill="rgba(15, 23, 42, 0.18)" />

          <g className="robot-float-group">
            {/* Left Arm */}
            <g className="robot-arm-left">
              <path
                d="M36 65 C24 67, 17 85, 21 97 C24 104, 32 103, 35 95 C38 87, 39 74, 36 65 Z"
                fill="url(#pkRobotArm)"
              />
            </g>

            {/* Right Arm (waves on welcome & swings on drag) */}
            <g className="robot-arm-right">
              <path
                d="M84 65 C96 67, 103 85, 99 97 C96 104, 88 103, 85 95 C82 87, 81 74, 84 65 Z"
                fill="url(#pkRobotArm)"
              />
            </g>

            {/* Floating Torso */}
            <path
              d="M36 62 C36 56, 84 56, 84 62 C85 88, 76 109, 60 109 C44 109, 35 88, 36 62 Z"
              fill="url(#pkRobotBody)"
            />
            {/* Gloss highlight on chest */}
            <ellipse cx="47" cy="72" rx="6" ry="11" transform="rotate(-18 47 72)" fill="rgba(255,255,255,0.65)" />
            {/* Chest seam */}
            <path d="M37 83 L51 83 L53 86 L67 86 L69 83 L83 83" fill="none" stroke="#b3bfd0" strokeWidth="1.5" strokeLinecap="round" />

            {/* Neck */}
            <rect x="49" y="51" width="22" height="10" rx="5" fill="#bcc6d6" />

            {/* Head Group (turns, tilts, nods) */}
            <g className="robot-head-group">
              {/* Top head cap */}
              <rect x="47" y="13" width="26" height="9" rx="4.5" fill="url(#pkRobotShell)" />
              {/* Left & right ear pods */}
              <rect x="20" y="29" width="10" height="18" rx="5" fill="#c7d1e0" />
              <rect x="90" y="29" width="10" height="18" rx="5" fill="#c7d1e0" />
              {/* Outer head shell */}
              <rect x="25" y="17" width="70" height="41" rx="18" fill="url(#pkRobotShell)" />
              {/* Gloss highlight on forehead */}
              <path d="M34 23 Q44 19 56 20" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2.5" strokeLinecap="round" />
              {/* Dark visor */}
              <rect x="32" y="23" width="56" height="29" rx="13" fill="url(#pkRobotVisor)" />
              {/* Happy glowing cyan eyes */}
              <path
                className="robot-eye"
                d="M42 36 Q47 30 52 36 Z"
                fill="#5be7ff"
                style={{ filter: 'drop-shadow(0 0 4px rgba(91,231,255,0.85))' }}
              />
              <path
                className="robot-eye"
                d="M68 36 Q73 30 78 36 Z"
                fill="#5be7ff"
                style={{ filter: 'drop-shadow(0 0 4px rgba(91,231,255,0.85))' }}
              />
              {/* Happy smiling cyan mouth */}
              <path
                d="M55 41 Q60 47 65 41 Z"
                fill="#5be7ff"
                style={{ filter: 'drop-shadow(0 0 4px rgba(91,231,255,0.85))' }}
              />
            </g>
          </g>
        </svg>
      </button>
    </div>
  );
}
