const axios = require('axios');

const LOCATION_ALIASES = [
  { canonical: 'Salt Lake', keys: ['salt lake', 'saltlake', 'solt lake', 'bidhannagar', 'সল্ট লেক', 'সল্টলেক', 'सॉल्ट लेक'] },
  { canonical: 'New Town', keys: ['new town', 'newtown', 'action area', 'নিউ টাউন', 'নিউটাউন', 'न्यू टाउन'] },
  { canonical: 'Garia', keys: ['garia', 'goria', 'gariya', 'গড়িয়া', 'গড়িয়া', 'गरिया'] },
  { canonical: 'Ballygunge', keys: ['ballygunge', 'ballygunj', 'gariahat', 'বালিগঞ্জ', 'গড়িয়াহাট', 'बालीगंज'] },
  { canonical: 'Jadavpur', keys: ['jadavpur', 'jadabpur', 'যাদবপুর', 'जादवपुर'] },
  { canonical: 'Behala', keys: ['behala', 'বেহালা', 'बेहाला'] },
  { canonical: 'Dum Dum', keys: ['dum dum', 'dumdum', 'দমদম', 'दमदम'] },
  { canonical: 'Park Street', keys: ['park street', 'parkstreet', 'পার্ক স্ট্রিট', 'पार्क स्ट्रीट'] },
  { canonical: 'Rajarhat', keys: ['rajarhat', 'রাজারহাট', 'राजारहाट'] },
  { canonical: 'Howrah', keys: ['howrah', 'haora', 'হাওড়া', 'হাওড়া', 'हावड़ा'] },
  { canonical: 'Tollygunge', keys: ['tollygunge', 'tolly', 'টালিগঞ্জ', 'टॉलीगंज'] },
  { canonical: 'Kasba', keys: ['kasba', 'কসবা', 'कसबा'] },
  { canonical: 'Kolkata', keys: ['kolkata', 'kplkata', 'kolkatta', 'calcutta', 'কলকাতা', 'कोलकाता'] },
];

const FACILITY_ITEMS = [
  { id: 'water', keys: ['water', 'milk', 'jar', 'জল', 'পানি', 'দুধ', 'पानी', 'दूध'], label: { en: 'Water Jar & Milk Delivery', bn: 'পানির জার ও দুধ ডেলিভারি', hi: 'पानी जार और दूध डिलीवरी' } },
  { id: 'food', keys: ['tiffin', 'food', 'meal', 'mess food', 'টিফিন', 'খাবার', 'खाना', 'टिफिन'], label: { en: 'Food & Tiffin Delivery', bn: 'খাবার ও টিফিন ডেলিভারি', hi: 'खाना और टिफिन डिलीवरी' } },
  { id: 'laundry', keys: ['laundry', 'iron', 'wash', 'clothes', 'লন্ড্রি', 'কাপড়', 'ইস্ত্রি', 'लॉन्ड्री', 'कपड़े'], label: { en: 'Laundry & Ironing', bn: 'লন্ড্রি ও ইস্ত্রি', hi: 'लॉन्ड्री और आयरनिंग' } },
  { id: 'cleaning', keys: ['clean', 'maid', 'domestic', 'househelp', 'পরিষ্কার', 'কাজের লোক', 'सफाई', 'मेड'], label: { en: 'Cleaning & Domestic Help', bn: 'পরিষ্কার ও গৃহকর্মী সেবা', hi: 'सफाई और घरेलू मदद' } },
  { id: 'repair', keys: ['repair', 'plumber', 'electrician', 'ac', 'carpenter', 'মেরামত', 'মিস্ত্রি', 'রিপেয়ার', 'रिपेयर', 'प्लंबर', 'इलेक्ट्रीशियन'], label: { en: 'Repair & Maintenance', bn: 'মেরামত ও মেইনটেন্যান্স', hi: 'रिपेयर और मेंटेनेंस' } },
  { id: 'movers', keys: ['packer', 'mover', 'shift', 'truck', 'relocat', 'শিফটিং', 'ট্রাক', 'पैकर', 'मूवर', 'शिफ्टिंग'], label: { en: 'Packers & Movers / Mini Truck', bn: 'প্যাকার্স ও মুভার্স / মিনি ট্রাক', hi: 'पैकर्स और मूवर्स / मिनी ट्रक' } },
  { id: 'newspaper', keys: ['newspaper', 'paper', 'খবরের কাগজ', 'अखबार'], label: { en: 'Newspaper Home Delivery', bn: 'সংবাদপত্র ডেলিভারি', hi: 'अखबार डिलीवरी' } },
];

function detectLanguage(text, fallbackLang = 'en') {
  const raw = String(text || '');
  const q = raw.toLowerCase();
  if (/[\u0980-\u09FF]/.test(raw)) return 'bn';
  if (/[\u0900-\u097F]/.test(raw)) return 'hi';

  const bnWords = ['lagbe', 'kivabe', 'kothay', 'ache', 'taka', 'bhara', 'bari', 'dorkar', 'korbo', 'pabo', 'moddhe', 'chai', 'bangla', 'bengali', 'ferot', 'dekhao', 'kono', 'amar', 'amake'];
  const hiWords = ['chahiye', 'kaise', 'kahan', 'kitna', 'milega', 'karna', 'hai', 'batao', 'kamra', 'kiraya', 'paise', 'hindi', 'mujhe', 'mera', 'ghar', 'kya', 'nahi'];
  const bnScore = bnWords.filter((w) => q.includes(w)).length;
  const hiScore = hiWords.filter((w) => q.includes(w)).length;
  if (bnScore > hiScore && bnScore > 0) return 'bn';
  if (hiScore > bnScore && hiScore > 0) return 'hi';
  return ['en', 'bn', 'hi'].includes(fallbackLang) ? fallbackLang : 'en';
}

const HELP_REPLIES = {
  refund: {
    en: '💯 **100% Refund Policy:** Once the property owner marks your visited property as **Unbooked**, the **Request 100% Refund** button automatically activates under your Visit Schedule (and in Contacted Properties). Submit your request there, and PointKey Admin will approve and process your refund.',
    bn: '💯 **১০০% রিফান্ড নিয়ম:** আপনি ভিজিট করার পর ওনার যখন প্রপার্টিটি **Unbooked** করবেন, তখন আপনার ভিজিট সিডিউলের নিচে **Request 100% Refund** বাটন চালু হবে। সেখান থেকে রিকোয়েস্ট পাঠালেই অ্যাডমিন আপনার ১০০% রিফান্ড প্রসেস করে দেবেন।',
    hi: '💯 **100% रिफंड नियम:** प्रॉपर्टी देखने के बाद जब ओनर प्रॉपर्टी को **Unbooked** मार्क करेंगे, तब आपके विज़िट शेड्यूल के नीचे **Request 100% Refund** बटन अपने आप एक्टिव हो जाएगा। वहाँ से रिक्वेस्ट भेजने पर एडमिन आपका रिफंड प्रोसेस कर देंगे।',
  },
  booking: {
    en: '🏠 **How Booking Works:**\n1. Unlock exact location & owner contact.\n2. Schedule a visit slot — the owner confirms or reschedules.\n3. After visiting, the owner marks it **Booked** (by paying ₹500 platform fee) or **Unbooked** (enabling your refund).',
    bn: '🏠 **বুকিং কীভাবে কাজ করে:**\n১. পেমেন্ট করে লোকেশন ও ওনারের নম্বর আনলক করুন।\n২. ভিজিট সিডিউল করুন — ওনার কনফার্ম বা রিসিডিউল করবেন।\n৩. ভিজিটের পর ওনার **Booked** করলে রুম বুক হবে, আর **Unbooked** করলে আপনি ১০০% রিফান্ড রিকোয়েস্ট করতে পারবেন।',
    hi: '🏠 **बुकिंग कैसे काम करती है:**\n1. पेमेंट करके लोकेशन और ओनर का नंबर अनलॉक करें।\n2. विज़िट शेड्यूल करें — ओनर समय कन्फर्म या रीशेड्यूल करेंगे।\n3. विज़िट के बाद ओनर **Booked** करेंगे तो प्रॉपर्टी बुक होगी, और **Unbooked** करने पर आपका रिफंड ऑप्शन चालू हो जाएगा।',
  },
  post: {
    en: '📋 **How to Post a Property:** Click **+ Post Property FREE** in the top bar, fill in the 4 steps, and submit. Admin verifies your listing; until then you can track it under **Under Review (Pending)**, and once verified it moves to **My Listings**.',
    bn: '📋 **প্রপার্টি পোস্ট করার নিয়ম:** উপরের **+ Post Property FREE** বাটনে ক্লিক করে ৪টি ধাপ পূরণ করে সাবমিট করুন। অ্যাডমিন ভেরিফাই করা পর্যন্ত এটি **Under Review**-তে থাকবে এবং ভেরিফাই হলেই **My Listings**-এ চলে আসবে।',
    hi: '📋 **प्रॉपर्टी पोस्ट कैसे करें:** ऊपर **+ Post Property FREE** पर क्लिक करके 4 आसान स्टेप्स भरें और सबमिट करें। एडमिन वेरिफिकेशन तक यह **Under Review** में दिखेगी और वेरिफाई होने के बाद **My Listings** में आ जाएगी।',
  },
  login: {
    en: '🔐 **Login & OTP Help:** Enter your email and 10-digit mobile number, then enter the 6-digit OTP sent to your email (valid for 5 minutes). Check Spam/Promotions if you don’t see it in Inbox.',
    bn: '🔐 **লগইন ও OTP সাহায্য:** আপনার ইমেইল ও ১০ সংখ্যার মোবাইল নম্বর দিন, তারপর ইমেইলে যাওয়া ৬ সংখ্যার OTP কোড বসান (৫ মিনিট মেয়াদ)। ইনবক্সে না পেলে Spam/Promotions ফোল্ডার দেখুন।',
    hi: '🔐 **लॉगिन और OTP मदद:** अपना ईमेल और 10 अंकों का मोबाइल नंबर डालें, फिर ईमेल पर आया 6 अंकों का OTP दर्ज करें (5 मिनट वैध)। इनबॉक्स में न दिखे तो Spam/Promotions चेक करें।',
  },
  general: {
    en: '💬 **PointKey Help & Support:**\n• Helpline: +91 98765 43210 (8 AM – 10 PM)\n• You can ask me about **Refunds**, **Booking**, **Posting Property**, **Login/OTP**, or **Reporting a Scam**.',
    bn: '💬 **PointKey হেল্প ও সাপোর্ট:**\n• হেল্পলাইন: +91 98765 43210 (সকাল ৮টা – রাত ১০টা)\n• আপনি **রিফান্ড**, **বুকিং**, **প্রপার্টি পোস্ট**, বা **লগইন/OTP** নিয়ে যেকোনো প্রশ্ন করতে পারেন।',
    hi: '💬 **PointKey हेल्प और सपोर्ट:**\n• हेल्पलाइन: +91 98765 43210 (सुबह 8 – रात 10)\n• आप **रिफंड**, **बुकिंग**, **प्रॉपर्टी पोस्ट**, या **लॉगिन/OTP** से जुड़ा कोई भी सवाल पूछ सकते हैं।',
  },
};

function runRuleBasedNlu(message, requestedLang = 'en') {
  const raw = String(message || '').trim();
  const q = raw.toLowerCase();
  const lang = detectLanguage(raw, requestedLang);

  // 1. Language change intent
  if (/(change\s*lang|language|ভাষা|भाषा)/i.test(q) || ['english', 'bengali', 'bangla', 'hindi', 'বাংলা', 'हिन्दी', 'हिंदी'].includes(q)) {
    let targetLang = null;
    if (q.includes('bengali') || q.includes('bangla') || q.includes('বাংলা')) targetLang = 'bn';
    else if (q.includes('hindi') || q.includes('हिन्दी') || q.includes('हिंदी')) targetLang = 'hi';
    else if (q.includes('english')) targetLang = 'en';

    const finalLang = targetLang || lang;
    const replyMap = {
      en: targetLang ? '🌐 Language switched to **English**! How can I help you today?' : '🌐 Please choose your preferred language:',
      bn: targetLang ? '🌐 ভাষা **বাংলা**-য় পরিবর্তন করা হয়েছে! আজ আপনাকে কীভাবে সাহায্য করতে পারি?' : '🌐 অনুগ্রহ করে আপনার পছন্দের ভাষা বেছে নিন:',
      hi: targetLang ? '🌐 भाषा **हिन्दी** में बदल दी गई है! आज मैं आपकी क्या मदद कर सकता हूँ?' : '🌐 कृपया अपनी पसंदीदा भाषा चुनें:',
    };
    return {
      intent: targetLang ? 'LANGUAGE_SET' : 'CHANGE_LANGUAGE',
      language: finalLang,
      reply: replyMap[finalLang],
      extracted: {},
    };
  }

  // 2. Help & Support topics (check BEFORE location/home search so "refund in kolkata" isn't treated as search!)
  if (/(refund|money back|রিফান্ড|ফেরত|ফেরৎ|টাকা|रिफंड|वापस|पैसा)/i.test(q)) {
    return { intent: 'HELP_SUPPORT', help_topic: 'refund', language: lang, reply: HELP_REPLIES.refund[lang], extracted: {} };
  }
  if (/(post property|list property|add property|প্রপার্টি পোস্ট|প্রপার্টি দিতে|प्रॉपर्टी पोस्ट|लिस्ट)/i.test(q)) {
    return { intent: 'HELP_SUPPORT', help_topic: 'post', language: lang, reply: HELP_REPLIES.post[lang], extracted: {} };
  }
  if (/(otp|login|sign in|password|লগইন|ওটিপি|लॉगिन|ओटीपी)/i.test(q)) {
    return { intent: 'HELP_SUPPORT', help_topic: 'login', language: lang, reply: HELP_REPLIES.login[lang], extracted: {} };
  }
  if (/(how.*book|booking|500|unbook|schedule|বুকিং|ভিজিট|बुकिंग|विज़िट)/i.test(q) && !/(need|want|search|looking|lagbe|chai|chahiye|চাই|লাগবে|चाहिए)/i.test(q)) {
    return { intent: 'HELP_SUPPORT', help_topic: 'booking', language: lang, reply: HELP_REPLIES.booking[lang], extracted: {} };
  }
  if (/(help|support|contact|helpline|scam|report|সাহায্য|হেল্প|সাপোর্ট|রিপোর্ট|मदद|सहायता|सपोर्ट)/i.test(q)) {
    return { intent: 'HELP_SUPPORT', help_topic: 'general', language: lang, reply: HELP_REPLIES.general[lang], extracted: {} };
  }

  // 3. Search Facility intent
  const matchedFacility = FACILITY_ITEMS.find((f) => f.keys.some((k) => q.includes(k)));
  if (matchedFacility || /(facility|facilities|service|services|ফ্যাসিলিটি|সার্ভিস|সুবিধা|सुविधा|सर्विस)/i.test(q)) {
    const label = matchedFacility ? matchedFacility.label[lang] : null;
    const replyMap = {
      en: label
        ? `🛠️ Got it! You're looking for **${label}**. Choose a service below or open FacilityKart to book right away:`
        : '🛠️ Here are our **Home & Everyday Facilities**. Pick what you need:',
      bn: label
        ? `🛠️ বুঝতে পেরেছি! আপনি **${label}** খুঁজছেন। নিচের অপশন থেকে বেছে নিন বা FacilityKart খুলুন:`
        : '🛠️ আমাদের **হোম ও দৈনন্দিন ফ্যাসিলিটি** সার্ভিসগুলো নিচে দেখুন:',
      hi: label
        ? `🛠️ समझ गया! आप **${label}** ढूंढ रहे हैं। नीचे विकल्प चुनें या FacilityKart खोलें:`
        : '🛠️ हमारी **होम और डेली फैसिलिटी** सेवाएं नीचे देखें:',
    };
    return {
      intent: 'SEARCH_FACILITY',
      language: lang,
      reply: replyMap[lang],
      extracted: { facility_query: matchedFacility?.id || 'all' },
    };
  }

  // 4. Search Homes extraction (location, type, subtype, budget, gender, occupation)
  const extracted = {};
  for (const loc of LOCATION_ALIASES) {
    if (loc.keys.some((k) => q.includes(k))) {
      extracted.location = loc.canonical;
      break;
    }
  }

  if (/(1\s*bhk|১\s*বিএইচকে|1\s*बीएचके)/i.test(q)) {
    extracted.type = 'Flat';
    extracted.subtype = '1 BHK';
  } else if (/(2\s*bhk|২\s*বিএইচকে|2\s*बीएचके)/i.test(q)) {
    extracted.type = 'Flat';
    extracted.subtype = '2 BHK';
  } else if (/(3\s*bhk|৩\s*বিএইচকে|3\s*बीएचके)/i.test(q)) {
    extracted.type = 'Flat';
    extracted.subtype = '3 BHK';
  } else if (/(flat|apartment|ফ্ল্যাট|फ्लैट)/i.test(q)) {
    extracted.type = 'Flat';
  } else if (/(pg|paying guest|hostel|mess|পিজি|মেস|হোস্টেল|पीजी|हॉस्टल|मेस)/i.test(q)) {
    extracted.type = 'PG';
  } else if (/(room|রুম|ঘর|कमरा|रूम)/i.test(q)) {
    extracted.type = 'Room';
  }

  // Budget extraction (supports "10k", "10000", "₹12,000")
  const kMatch = q.match(/(\d+(?:\.\d+)?)\s*k\b/i);
  const numMatch = q.match(/(?:₹|rs\.?|টাকা|रुपये)?\s*(\d[\d,]{2,6})/);
  if (kMatch) {
    extracted.budget = Math.round(Number(kMatch[1]) * 1000);
  } else if (numMatch) {
    const val = Number(numMatch[1].replace(/,/g, ''));
    if (val >= 1000 && val <= 500000) extracted.budget = val;
  }

  if (/(female|girl|woman|ladies|মেয়ে|মহিলা|লড়কি|लड़की|महिला)/i.test(q)) {
    extracted.gender = 'Female';
  } else if (/(male|boy|man|gents|ছেলে|পুরুষ|लड़का|पुरुष)/i.test(q)) {
    extracted.gender = 'Male';
  }

  if (/(student|college|study|ছাত্র|ছাত্রী|স্টুডেন্ট|छात्र|स्टूडेंट)/i.test(q)) {
    extracted.person = 'Student';
  } else if (/(family|couple|পরিবার|ফ্যামিলি|परिवार|फैमिली)/i.test(q)) {
    extracted.person = 'Family member';
  } else if (/(working|job|office|corporate|চাকরি|অফিস|नौकरी|ऑफिस)/i.test(q)) {
    extracted.person = 'Working person';
  }

  const hasRentalSignal =
    Object.keys(extracted).length > 0 ||
    /(search home|find home|rent|rental|house|home|বাসা|বাড়ি|ভাড়া|খুঁজছি|ঘর চাই|किराया|घर|मकान)/i.test(q);

  if (hasRentalSignal) {
    const replyMap = {
      en: extracted.location || extracted.type || extracted.budget
        ? `🏠 Understood! Searching rentals${extracted.type ? ` (${extracted.subtype || extracted.type})` : ''}${extracted.location ? ` in ${extracted.location}` : ''}${extracted.budget ? ` under ₹${extracted.budget.toLocaleString('en-IN')}` : ''}.`
        : '🏠 Sure! Let’s find your ideal home step by step. Where do you want to rent?',
      bn: extracted.location || extracted.type || extracted.budget
        ? `🏠 বুঝতে পেরেছি! আপনার পছন্দ অনুযায়ী${extracted.location ? ` ${extracted.location}-এ` : ''}${extracted.type ? ` ${extracted.subtype || extracted.type}` : ''}${extracted.budget ? ` ₹${extracted.budget.toLocaleString('en-IN')}-এর মধ্যে` : ''} বাসা খুঁজছি।`
        : '🏠 নিশ্চয়ই! ধাপে ধাপে আপনার পছন্দের বাসা খুঁজে দিচ্ছি। আপনি কোন এলাকায় ভাড়া নিতে চান?',
      hi: extracted.location || extracted.type || extracted.budget
        ? `🏠 समझ गया! मैं${extracted.location ? ` ${extracted.location} में` : ''}${extracted.type ? ` ${extracted.subtype || extracted.type}` : ''}${extracted.budget ? ` ₹${extracted.budget.toLocaleString('en-IN')} के अंदर` : ''} प्रॉपर्टी खोज रहा हूँ।`
        : '🏠 ज़रूर! चलिए स्टेप-बाय-स्टेप आपका घर ढूंढते हैं। आप किस इलाके में किराए पर लेना चाहते हैं?',
    };
    return {
      intent: 'SEARCH_HOME',
      language: lang,
      reply: replyMap[lang],
      extracted,
    };
  }

  // 5. Greetings
  if (/^(hi|hello|hey|namaskar|namaste|salam|kemon acho|kaise ho|হ্যালো|হাই|নমস্কার|কেমন আছো|नमस्ते|हेलो|हाय)/i.test(q)) {
    const replyMap = {
      en: '👋 Hello! Welcome to PointKey HomeMate. How can I help you today?',
      bn: '👋 নমস্কার! PointKey HomeMate-এ স্বাগতম। আজ আপনাকে কীভাবে সাহায্য করতে পারি?',
      hi: '👋 नमस्ते! PointKey HomeMate में आपका स्वागत है। आज मैं आपकी क्या मदद कर सकता हूँ?',
    };
    return { intent: 'GREETING', language: lang, reply: replyMap[lang], extracted: {} };
  }

  // 6. Honest clarification fallback (never pretend or give wrong answer!)
  const clarifyMap = {
    en: `I want to make sure I help you accurately. Could you please clarify what you need, or choose one of the options below?`,
    bn: `আমি আপনাকে একদম সঠিক তথ্য দিতে চাই। আপনি কি বাসা খুঁজছেন, ফ্যাসিলিটি সার্ভিস চাইছেন, নাকি হেল্প ও সাপোর্ট দরকার? নিচের অপশন থেকে বেছে নিন বা বিস্তারিত লিখুন:`,
    hi: `मैं आपको बिल्कुल सही मदद देना चाहता हूँ। कृपया बताएं कि आपको घर खोजना है, फैसिलिटी सर्विस चाहिए, या हेल्प और सपोर्ट चाहिए? नीचे विकल्प चुनें या थोड़ा विस्तार से लिखें:`,
  };
  return { intent: 'CLARIFY', language: lang, reply: clarifyMap[lang], extracted: {} };
}

async function tryGeminiNlu(message, requestedLang, step) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return null;

  const systemPrompt = `You are PointKey's multilingual rental assistant (HomeMate).
The user can write in English, Bengali (বাংলা or Banglish), Hindi (हिन्दी or Hinglish), or any language.
Understand the user's message accurately and respond ONLY with valid JSON (no markdown fences) matching:
{
  "intent": "SEARCH_HOME" | "SEARCH_FACILITY" | "HELP_SUPPORT" | "CHANGE_LANGUAGE" | "GREETING" | "CLARIFY",
  "language": "en" | "bn" | "hi",
  "reply": "helpful concise reply in the detected or requested language (${requestedLang || 'auto'})",
  "extracted": {
    "location": "Kolkata|Salt Lake|New Town|Garia|Ballygunge|Jadavpur|Behala|Dum Dum|Park Street|Rajarhat|Howrah|Tollygunge|Kasba or null",
    "type": "Flat|PG|Room or null",
    "subtype": "1 BHK|2 BHK|3 BHK or null",
    "budget": number_or_null,
    "gender": "Male|Female or null",
    "person": "Student|Working person|Family member or null",
    "facility_query": "water|food|laundry|cleaning|repair|movers|newspaper|all or null"
  }
}
PointKey facts:
- Zero brokerage rental platform (Rooms, PGs, Flats, Mess).
- Tenant pays unlock fee -> views exact location & owner contact -> schedules visit -> Owner confirms/reschedules -> Owner marks Booked (₹500 fee) or Unbooked.
- 100% Refund is enabled under tenant's Visit Schedule only after Owner marks the property Unbooked, then Admin processes it.
- Facilities (FacilityKart): Water & Milk, Food & Tiffin, Laundry, Cleaning & Domestic Help, Repair, Packers & Movers.
Current step: ${step || 'menu'}.`;

  try {
    const { data } = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nUser message: "${String(message).slice(0, 600)}"` }] }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 350 },
      },
      { timeout: 6000 }
    );
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    if (parsed && parsed.intent && parsed.reply) {
      return parsed;
    }
  } catch {
    // Graceful fallback to deterministic multilingual NLU
  }
  return null;
}

// POST /api/v1/ai/chat  { message, language?, step? }
async function chat(req, res, next) {
  try {
    const message = String(req.body?.message || '').trim();
    const requestedLang = String(req.body?.language || 'en').toLowerCase();
    const step = String(req.body?.step || 'menu');

    if (!message) {
      return res.status(400).json({ message: 'message is required' });
    }

    const geminiResult = await tryGeminiNlu(message, requestedLang, step);
    if (geminiResult) {
      return res.json(geminiResult);
    }

    const fallback = runRuleBasedNlu(message, requestedLang);
    return res.json(fallback);
  } catch (e) {
    next(e);
  }
}

module.exports = { chat, runRuleBasedNlu };
