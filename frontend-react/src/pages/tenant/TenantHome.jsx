import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import BottomNav from '../../components/common/BottomNav';
import { SAMPLE_PROPERTIES } from '../../data/sampleProperties';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { subscribeRealtime } from '../../services/realtimeSync';
import '../../styles/prototypeFeatures.css';
import PersonaCards from '../../components/home/PersonaCards';
import FacilitiesCarousel from '../../components/home/FacilitiesCarousel';
import PointKeyLocker from '../../components/home/PointKeyLocker';
import SmartPropertyMatching from '../../components/home/SmartPropertyMatching';
import ContactOwnerModal from '../../components/modals/ContactOwnerModal';
import VerificationModal from '../../components/modals/VerificationModal';
import ServiceDrawer from '../../components/modals/ServiceDrawer';
import OwnerPhotoTour from '../../components/property/OwnerPhotoTour';
import { preloadPropertyDetails } from '../../utils/routePreloaders';
import { getUserScopedStorageKey, readUserScopedStorage, writeUserScopedStorage } from '../../utils/userScopedLocalStorage';
import { resolveLocationBounds, fetchOsmAreaLandmarks, searchOsmBoundedPlaces, haversineKm } from '../../utils/osmLocationService';
import { getOwnerBedroomCoverUrl } from '../../utils/mediaStorage';
import { cacheProperty, cacheProperties } from '../../utils/propertyCache';
import { ArrowUp, BadgeCheck, Facebook, Home, Instagram, Percent, UserRound, Youtube } from 'lucide-react';

function generateDynamicCityProperties() {
  return [];
}

function parsePropertyPhotos(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {}
  }
  return [];
}

const HERO_SLIDES = [
  'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=2000&q=85',
  'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=2000&q=85',
  'https://images.unsplash.com/photo-1512917774080-9991f1c4c750?auto=format&fit=crop&w=2000&q=85',
  'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=2000&q=85',
  'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=2000&q=85',
  'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?auto=format&fit=crop&w=2000&q=85',
];

const CITY_LOCATION_SUGGESTIONS = {
  Kolkata: ['Gordaha', 'Gorachand Road', 'Goramari', 'Goran Bose', 'Gora Bazar', 'Salt Lake', 'New Town', 'Garia', 'Gariahat', 'Jadavpur', 'Ballygunge', 'Behala', 'Park Street', 'Dum Dum', 'Tollygunge', 'Howrah', 'Rajarhat', 'Kasba', 'Rajpur Sonarpur', 'Boral', 'Baral', 'Sonarpur', 'Baruipur', 'Narendrapur', 'Kamalgazi', 'Subhasgram'],
  Mumbai: ['Andheri', 'Bandra', 'Borivali', 'Dadar', 'Powai', 'Thane', 'Navi Mumbai', 'Kalyan', 'Mira Road', 'Malad'],
  Delhi: ['Dwarka', 'Rohini', 'Saket', 'South Delhi', 'Vasant Kunj', 'Karol Bagh', 'Lajpat Nagar'],
  'New Delhi': ['Dwarka', 'Rohini', 'Saket', 'South Delhi', 'Vasant Kunj', 'Karol Bagh', 'Lajpat Nagar'],
  Bangalore: ['Whitefield', 'Electronic City', 'Indiranagar', 'Marathahalli', 'Hebbal', 'Yelahanka'],
  Bengaluru: ['Whitefield', 'Electronic City', 'Indiranagar', 'Marathahalli', 'Hebbal', 'Yelahanka'],
  Hyderabad: ['Gachibowli', 'Madhapur', 'Kukatpally', 'Miyapur', 'Kondapur', 'Secunderabad'],
  Chennai: ['Tambaram', 'Velachery', 'Porur', 'Anna Nagar', 'OMR', 'Chromepet'],
  Pune: ['Hinjawadi', 'Wakad', 'Kothrud', 'Hadapsar', 'Baner', 'Pimpri-Chinchwad'],
  'Salt Lake': ['Sector I', 'Sector II', 'Sector III', 'Sector V', 'Karunamoyee', 'City Centre 1'],
  'New Town': ['Action Area 1', 'Action Area 2', 'Action Area 3', 'Rajarhat', 'Eco Park'],
  Garia: ['Garia Station', 'Garia More', 'Mahamayatala', 'Mahamayatala More', 'Kavi Nazrul Metro', 'Kamalgazi', 'Kamalgazi More', 'Patuli', 'Patuli Bazar', 'Boral', 'Rakshiter More', 'Narendrapur', 'Garia Bazar'],
  Jadavpur: ['Jadavpur University', '8B Bus Stand', 'Jadavpur More', 'Sulekha', 'Sulekha More', 'Santoshpur', 'Santoshpur Bazar', 'Baghajatin More', 'Baghajatin Station'],
  'Rajpur Sonarpur': ['Boral', 'Baral', 'Rakshiter More', 'Boral More', 'Boral Bazaar', 'Boral Station', 'Rania', 'Rania More', 'Rania Bazaar', 'Sonarpur Station', 'Sonarpur More', 'Sonarpur Bazar', 'Narendrapur', 'Narendrapur More', 'Rajpur', 'Rajpur Bazar', 'Subhasgram', 'Subhasgram Bazaar', 'Mahamayatala', 'Mahamayatala More', 'Kamalgazi', 'Kamalgazi More', 'Garia-Sonarpur Connector', 'Panchasayar', 'Harinavi', 'Harinavi More', 'Bidyanagar', 'Bamanghata'],
  Boral: ['Rakshiter More', 'Boral More', 'Boral Bazaar', 'Boral Station', 'Rania', 'Rania More', 'Rania Bazaar', 'Boral Main Road', 'Boral High School', 'Boral Rishi Rajnarayan Vidyapith'],
  Baruipur: ['Baruipur Station', 'Padmapukur', 'Madanpur', 'Khasmallik', 'Uttarbhag'],
  Ballygunge: ['Ballygunge Phari', 'Gariahat', 'Southern Avenue', 'Hazra'],
  Behala: ['Behala Chowrasta', 'Taratala', 'Parnasree', 'Thakurpukur'],
};

const CITY_SEARCH_BIASES = {
  Kolkata: { lat: 22.5726, lng: 88.3639 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  'New Delhi': { lat: 28.6139, lng: 77.209 },
  Bangalore: { lat: 12.9716, lng: 77.5946 },
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Garia: { lat: 22.4673, lng: 88.4 },
  'Rajpur Sonarpur': { lat: 22.4388, lng: 88.432 },
  Boral: { lat: 22.44427, lng: 88.37395 },
  Baruipur: { lat: 22.3654, lng: 88.4325 },
};

const INDIAN_CITIES = [
  'Ahmedabad', 'Agra', 'Amritsar', 'Bengaluru', 'Bhopal', 'Bhubaneswar', 'Chandigarh', 'Chennai', 'Coimbatore', 'Dehradun',
  'Delhi', 'Dhanbad', 'Faridabad', 'Gurgaon', 'Guwahati', 'Gwalior', 'Hyderabad', 'Indore', 'Jaipur', 'Jabalpur', 'Jodhpur',
  'Kanpur', 'Kochi', 'Kolkata', 'Kota', 'Lucknow', 'Ludhiana', 'Madurai', 'Meerut', 'Mumbai', 'Mysore', 'Nagpur', 'Nashik',
  'Navi Mumbai', 'New Delhi', 'Noida', 'Patna', 'Pune', 'Raipur', 'Rajkot', 'Ranchi', 'Salem', 'Shimla', 'Siliguri', 'Surat',
  'Thane', 'Thiruvananthapuram', 'Tiruchirappalli', 'Udaipur', 'Vadodara', 'Varanasi', 'Vijayawada', 'Visakhapatnam', 'Baruipur',
];
const LOCATION_PICKER_OPTIONS = [...new Set([...INDIAN_CITIES, ...Object.keys(CITY_LOCATION_SUGGESTIONS)])].sort((a, b) => a.localeCompare(b));

// Local education fallback for places that are not consistently indexed by map autocomplete.
// Future Institute address and coordinates are listed by WBJEEB and MAKAUT.
const CITY_EDUCATION_SUGGESTIONS = {
  Kolkata: [
    { name: 'Future Institute of Technology', label: 'Future Institute of Technology, Boral Main Road, Garia', kind: 'college', isPointOfInterest: true, coordinates: { lat: 22.44427, lng: 88.37395 } },
    { name: 'Dinabandhu Andrews College', label: 'Dinabandhu Andrews College, Garia, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Jadavpur University', label: 'Jadavpur University, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Netaji Subhash Engineering College', label: 'Netaji Subhash Engineering College, Garia, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Future Institute of Engineering and Management', label: 'Future Institute of Engineering and Management, Sonarpur, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Swami Vivekananda Institute of Science and Technology', label: 'Swami Vivekananda Institute of Science and Technology, Sonarpur, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'KPC Medical College and Hospital', label: 'KPC Medical College and Hospital, Jadavpur, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'University of Calcutta', label: 'University of Calcutta, College Street, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: "St. Xavier's College", label: "St. Xavier's College, Park Street, Kolkata", kind: 'college', isPointOfInterest: true },
    { name: 'Asutosh College', label: 'Asutosh College, Hazra Road, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Scottish Church College', label: 'Scottish Church College, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Heritage Institute of Technology', label: 'Heritage Institute of Technology, Anandapur, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Institute of Engineering and Management', label: 'Institute of Engineering and Management, Salt Lake, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Baruipur College', label: 'Baruipur College, Purandarpur Math, Baruipur', kind: 'college', isPointOfInterest: true },
  ],
  Garia: [
    { name: 'Future Institute of Technology', label: 'Future Institute of Technology, Boral Main Road, Garia', kind: 'college', isPointOfInterest: true, coordinates: { lat: 22.44427, lng: 88.37395 } },
    { name: 'Dinabandhu Andrews College', label: 'Dinabandhu Andrews College, Garia, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Netaji Subhash Engineering College', label: 'Netaji Subhash Engineering College, Garia, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Future Institute of Engineering and Management', label: 'Future Institute of Engineering and Management, Sonarpur, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'Swami Vivekananda Institute of Science and Technology', label: 'Swami Vivekananda Institute of Science and Technology, Sonarpur, Kolkata', kind: 'college', isPointOfInterest: true },
    { name: 'KPC Medical College and Hospital', label: 'KPC Medical College and Hospital, Jadavpur, Kolkata', kind: 'college', isPointOfInterest: true },
  ],
  Boral: [
    { name: 'Future Institute of Technology', label: 'Future Institute of Technology, 240 Boral Main Road, Garia', kind: 'college', isPointOfInterest: true, coordinates: { lat: 22.44427, lng: 88.37395 } },
  ],
  'Rajpur Sonarpur': [
    { name: 'Future Institute of Technology', label: 'Future Institute of Technology, Boral Main Road, Garia', kind: 'college', isPointOfInterest: true, coordinates: { lat: 22.44427, lng: 88.37395 } },
    { name: 'Future Institute of Engineering and Management', label: 'Future Institute of Engineering and Management, Sonarpur', kind: 'college', isPointOfInterest: true },
    { name: 'Swami Vivekananda Institute of Science and Technology', label: 'Swami Vivekananda Institute of Science and Technology, Sonarpur', kind: 'college', isPointOfInterest: true },
  ],
  Baruipur: [
    { name: 'Baruipur College', label: 'Baruipur College, Purandarpur Math, Baruipur', kind: 'college', isPointOfInterest: true },
  ],
};

const FAQ_CATEGORIES = [
  { name: 'Getting Started', questions: [
    { q: 'What is PointKey?', a: 'PointKey is a rental search platform where you can find direct Rooms, Flats, PGs and Messes, and manage things after moving in — rental facilities and accounting — all in one place.' },
    { q: 'Do I need to create an account to search?', a: 'You can browse available homes without an account. Sign in to save listings, contact owners, book visits and manage your rental activity.' },
    { q: 'Which cities does PointKey cover?', a: 'PointKey listings are available across supported cities and localities in India. Choose a city or area in search to see homes listed there.' },
    { q: 'Is PointKey free for tenants?', a: 'Yes. Searching, saving and contacting listers is free for tenants.' },
    { q: 'How do I filter by budget and facilities?', a: 'Use the budget filter in search and the category or facility controls available on the listings page to narrow down homes that fit your needs.' },
  ] },
  { name: 'Listings & Brokerage', questions: [
    { q: 'Are the listings on PointKey verified?', a: 'Listings go through checks before they are shown, and you can report any listing that looks wrong. Still, always visit the property and meet the owner before paying anything.' },
    { q: 'Is it really zero brokerage?', a: 'PointKey is built around direct owner-to-tenant listings, so you deal with the owner without a broker in between. Always confirm in writing that no extra commission is being charged.' },
    { q: 'How do I contact an owner?', a: 'Open the listing and use the contact / enquiry button. You will need to be logged in.' },
    { q: "What if the photos don't match the actual property?", a: 'Do not pay until you have seen the home. Report the listing from its details page and share what did not match so the team can review it.' },
    { q: 'Can I save listings and compare them?', a: 'Sign in and tap the heart on a listing to save it. You can review your saved homes from My Activity and compare their rent, location and features.' },
  ] },
  { name: 'Rent & Deposit', questions: [
    { q: 'How much security deposit is usually required?', a: "The amount depends on the city, home and owner. PGs and shared rooms may ask for around one month's rent, while independent flats can require more. Confirm the amount and refund terms in writing before paying." },
    { q: 'Is the security deposit refundable?', a: 'The refundable amount and any permitted deductions should be written into your agreement. Keep your payment proof and move-in photos, and ask the owner to document any deductions when you leave.' },
    { q: 'Can I negotiate the rent?', a: 'Yes, rent is usually negotiable with the owner, especially for a longer stay or advance payment. Agree on the final amount and included charges before signing.' },
    { q: 'How often can the owner increase the rent?', a: 'Rent increases should follow the terms in your rental agreement. Check the amount, timing and notice required, and discuss any change with the owner before it takes effect.' },
    { q: 'What is the best way to pay rent?', a: 'Pay by bank transfer or UPI so you have a digital record, and always keep the payment proof or receipt.' },
  ] },
  { name: 'Agreement & Legal', questions: [
    { q: 'What is a lock-in period and a notice period?', a: 'A lock-in period is the minimum stay agreed by both sides. A notice period is how far in advance you must tell the owner before moving out. Check the exact durations and any early-exit terms in your agreement.' },
    { q: 'Do I need a written rent agreement?', a: 'A written agreement records the rent, deposit, duration, notice period and responsibilities for both sides. Read it carefully and keep a signed copy.' },
    { q: 'What documents does an owner usually ask for?', a: 'Commonly a government photo ID, address proof, a passport-size photo and, for working professionals, an office ID or employment proof. Students may need a college ID and guardian details.' },
    { q: 'What documents should I ask from the owner?', a: 'Ask for proof that the person is authorized to rent the home, a written agreement, a rent receipt and a clear record of the deposit and payment terms.' },
    { q: 'What is police verification and is it needed?', a: 'Tenant verification records who is staying at the property. Requirements vary by locality, so ask the owner or local police station what documents and steps apply.' },
  ] },
  { name: 'Bills & Payments', questions: [
    { q: 'Which bills are typically extra over the base rent?', a: 'Commonly electricity, water, gas, internet, and sometimes maintenance, parking or society charges. Confirm in advance what is included in the rent.' },
    { q: 'How is electricity charged — by meter or fixed?', a: 'It depends on the property. Ask whether you will pay by your own meter reading, a shared meter or a fixed monthly charge, and record the opening reading when you move in.' },
    { q: 'How do I get HRA rent receipts?', a: 'Ask the owner for a receipt each time you pay rent, with the property address, payment period and owner details. Keep receipts and payment records for your tax documentation.' },
    { q: 'How can I split expenses with flatmates?', a: 'Agree how shared bills will be divided, record each bill and payment, and track balances with BudgetKart so everyone can see what they owe.' },
    { q: 'Are there any hidden charges I should watch for?', a: 'Ask for a written list of rent, deposit, maintenance, utilities, parking and any service fees before you commit. Do not pay charges that were not agreed in advance.' },
  ] },
  { name: 'Moving In', questions: [
    { q: 'What should I check before moving in?', a: 'Test the water supply, electricity, fans, lights, locks, plumbing and Wi-Fi. Take dated photos or videos of any existing damage and share them with the owner.' },
    { q: 'What should I check in a PG or mess?', a: 'Check the room, bed, storage, bathroom, water, meal schedule, kitchen rules, cleaning arrangements and what is included in the monthly charge. Confirm sharing and guest rules too.' },
    { q: 'Can I shift my belongings before the agreement is signed?', a: 'Wait until the agreement and move-in date are confirmed in writing, and clarify the deposit and key handover before moving your belongings.' },
    { q: 'How do I handle a handover of keys?', a: 'Agree on a handover time with the owner, count the keys, test each lock and note the handover date in your move-in checklist.' },
    { q: 'What if something breaks right after I move in?', a: 'Inform the owner immediately with photos and keep the messages. Pre-existing issues should not be charged to you if you noted them at move-in.' },
  ] },
  { name: 'For Owners', questions: [
    { q: 'How do I post my property?', a: 'Create an account, choose Post Property and add the home type, rent, location, terms and clear owner photos. Submit the listing for verification before it appears to tenants.' },
    { q: 'Do I have to pay a commission to PointKey?', a: 'PointKey listings are designed for direct owner-to-tenant contact with zero brokerage. Review the current owner terms when posting your property.' },
    { q: 'How can I get genuine tenants?', a: 'Provide accurate details, current photos, clear rent and deposit terms, and respond to enquiries through your account. Verify prospective tenants and meet them before finalizing.' },
    { q: 'Can I edit or remove my listing later?', a: 'Yes. Go to your account, open your listings and edit, pause or delete any listing at any time.' },
    { q: 'How do I mark a property as rented?', a: 'Open your listings from your account and update the booking or availability status so tenants know the property is no longer available.' },
  ] },
  { name: 'Safety & Support', questions: [
    { q: 'How can I avoid rental scams?', a: 'Never pay a deposit before seeing the property. Be careful of rates far below the market, owners who refuse to meet, and requests for advance payment to unknown accounts.' },
    { q: 'What should I do if I face a problem with a listing or user?', a: 'Use the report option on the listing or contact our support. Share screenshots and details so we can look into it quickly.' },
    { q: 'How do I contact PointKey support?', a: 'Open Help and Support from your profile menu or use the Ask NestAI / Contact us option on this page.' },
    { q: 'Is my personal information safe?', a: 'We only use your details to help you rent and manage your tenancy. Avoid sharing sensitive documents until you are sure about the property and the owner.' },
  ] },
];

const FAQS = FAQ_CATEGORIES.flatMap((category) => category.questions.map((faq) => ({ ...faq, category: category.name, id: `${category.name}:${faq.q}` })));

export default function TenantHome() {
  const navigate = useNavigate();
  const { user, openAuthModal } = useAuth();
  const favoritesStorageKey = getUserScopedStorageKey('prent_favorites', user?.id);
  const recentHomesStorageKey = getUserScopedStorageKey('prent_recent_homes', user?.id);
  const [isServiceDrawerOpen, setIsServiceDrawerOpen] = useState(false);
  const [isContactModalOpen, setIsContactModalOpen] = useState(false);
  const [isVerificationModalOpen, setIsVerificationModalOpen] = useState(false);
  const [selectedContactProp, setSelectedContactProp] = useState(null);

  const handleAddToCart = (srv) => {
    if (!user || !srv?.id) {
      openAuthModal?.('input', 'tenant', 'Please log in or sign up to book home services.');
      return false;
    }
    try {
      const currentCart = JSON.parse(localStorage.getItem('prent_service_cart') || '{}');
      currentCart[srv.id] = Number(currentCart[srv.id] || 0) + 1;
      localStorage.setItem('prent_service_cart', JSON.stringify(currentCart));
      window.dispatchEvent(new Event('prent_cart_updated'));
      showToast(`🛒 Added ${srv.title} to FacilityKart bag!`);
      return true;
    } catch { return false; }
  };

  const handlePersonaSelect = (persona) => {
    if (persona === 'student') {
      setSelectedCategory('PG');
      showToast('🎓 Showing budget PGs, student-friendly rooms & meal stays.');
    } else if (persona === 'bachelor') {
      setSelectedCategory('Rooms');
      showToast('💼 Showing 100% bachelor-friendly flats & rooms with zero restrictions.');
    } else if (persona === 'family') {
      setSelectedCategory('Flats');
      showToast('👨‍👩‍👧‍👦 Showing verified 2 & 3 BHK family apartments near top amenities.');
    }
    setTimeout(() => {
      document.getElementById('searchkart-listings-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  };
  const isSuspended = user?.account_status === 'SUSPENDED';
  const isBlocked = user?.account_status === 'BLOCKED';
  const isRestricted = isSuspended || isBlocked;

  // Active platform pillar: 'SearchKart' | 'FacilityKart' | 'BudgetKart'
  const [activePillar, setActivePillar] = useState('SearchKart');

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [selectedSearchAreas, setSelectedSearchAreas] = useState([]);
  const [selectedAreaPoints, setSelectedAreaPoints] = useState({});
  const [selectedAreaKinds, setSelectedAreaKinds] = useState({});
  const [showLocationSuggestions, setShowLocationSuggestions] = useState(false);
  const [remoteLocationOptions, setRemoteLocationOptions] = useState([]);
  const [osmAreaLandmarks, setOsmAreaLandmarks] = useState([]);
  const [activeLocationBounds, setActiveLocationBounds] = useState(null);
  const [isSearchingLocations, setIsSearchingLocations] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All'); // 'All' | 'Flats' | 'Rooms' | 'PG' | 'Mess'
  const [budgetFilter, setBudgetFilter] = useState('ALL');
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [selectedCity, setSelectedCity] = useState(() => {
    try {
      const saved = localStorage.getItem('prent_selected_location');
      if (saved && !['All', 'All Cities', 'All Locations'].includes(saved)) return saved;
      return 'Kolkata';
    } catch {
      return 'Kolkata';
    }
  });
  const [isFetchingCurrentLocation, setIsFetchingCurrentLocation] = useState(false);
  const [sortOption, setSortOption] = useState('featured');
  const [isSearchSticky, setIsSearchSticky] = useState(false);
  const heroSearchRef = useRef(null);

  // Hero Reel Motion state
  const [currentSlide, setCurrentSlide] = useState(0);
  const [reelPlaying, setReelPlaying] = useState(true);

  // Favorites state
  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(readUserScopedStorage('prent_favorites', user?.id));
    } catch {
      return [];
    }
  });

  // Services & Expenses state
  const [selectedService, setSelectedService] = useState('DoorDrop');
  const [toastMessage, setToastMessage] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimeoutRef = useRef(null);

  // BudgetKart state - initially empty, loaded from localStorage
  const [expenseLedger, setExpenseLedger] = useState(() => {
    try {
      const saved = localStorage.getItem('prent_tracked_expenses');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Dynamically calculate monthlyTrackedExpense based on user's added entries
  const monthlyTrackedExpense = expenseLedger.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );
  const monthlyBudgetLimit = 22000;
  const [quickLabel, setQuickLabel] = useState('');
  const [quickAmount, setQuickAmount] = useState('');

  // FAQ state
  const [openFaqs, setOpenFaqs] = useState(new Set());
  const [faqCategory, setFaqCategory] = useState(FAQ_CATEGORIES[0].name);
  const [faqSearch, setFaqSearch] = useState('');
  const [faqDisplayMode, setFaqDisplayMode] = useState('buttons');

  // Properties from DB
  const [properties, setProperties] = useState([]);

  // Toast trigger helper
  const showToast = (msg) => {
    setToastMessage(msg);
    setToastVisible(true);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToastVisible(false);
    }, 3200);
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      showToast('Location is not available in this browser. Search for a city or locality manually.');
      return;
    }
    if (!window.isSecureContext) {
      showToast('Location works only on HTTPS or localhost. Open the secure site or search manually.');
      return;
    }

    setIsFetchingCurrentLocation(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      try {
        let city = '';
        try {
          const params = new URLSearchParams({ lat: String(coords.latitude), lon: String(coords.longitude), lang: 'en' });
          const response = await fetch(`https://photon.komoot.io/reverse?${params.toString()}`);
          if (response.ok) {
            const place = (await response.json()).features?.[0]?.properties || {};
            city = place.city || place.district || place.county || place.locality || '';
          }
        } catch {}
        if (!city) {
          const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${coords.latitude}&longitude=${coords.longitude}&localityLanguage=en`);
          if (response.ok) {
            const place = await response.json();
            city = place.city || place.locality || place.localityInfo?.administrative?.[2]?.name || '';
          }
        }
        if (!city) throw new Error('Could not find your area');
        setSelectedCity(city);
        setSelectedSearchAreas([]);
        setSelectedAreaPoints({});
        setSelectedAreaKinds({});
        setLocationInput('');
        try { localStorage.setItem('prent_selected_location', city); } catch {}
        showToast(`Showing listings near ${city}`);
      } catch {
        showToast('Could not find your area. Please search for a city or locality manually.');
      } finally {
        setIsFetchingCurrentLocation(false);
      }
    }, (error) => {
      setIsFetchingCurrentLocation(false);
      const message = error.code === error.PERMISSION_DENIED
        ? 'Location permission is blocked. Allow it in browser site settings, then try again. You can also search manually.'
        : error.code === error.POSITION_UNAVAILABLE
          ? 'Your device could not find a location. Turn on device location or check your network, then try again. You can also search manually.'
          : 'Location took too long. Check device location and network, then try again. You can also search manually.';
      showToast(message);
    }, { enableHighAccuracy: false, timeout: 20000, maximumAge: 120000 });
  };

  // Handle blocked / suspended user attempt on services and features
  const handleRestrictedAction = (actionName = 'This service') => {
    if (isBlocked) {
      showToast(`⛔ Account Blocked (Strike 2): ${actionName} is permanently disabled due to repeated rule violations.`);
      return true;
    }
    if (isSuspended) {
      showToast(`⚠️ Account Suspended (Strike 1): ${actionName} is disabled. Open the NestAI chatbot to submit an unblock appeal.`);
      return true;
    }
    return false;
  };

  // Sync favorites across tabs and window
  useEffect(() => {
    const syncFavs = () => {
      try {
        setFavorites(JSON.parse(readUserScopedStorage('prent_favorites', user?.id)));
      } catch {
        setFavorites([]);
      }
    };
    syncFavs();
    window.addEventListener('prent_fav_change', syncFavs);
    window.addEventListener('storage', syncFavs);
    return () => {
      window.removeEventListener('prent_fav_change', syncFavs);
      window.removeEventListener('storage', syncFavs);
    };
  }, [favoritesStorageKey]);

  // Listen for real-time account status changes (Admin Strike 1 / Strike 2 or Reinstatement)
  useEffect(() => {
    const handleStatusSync = (e) => {
      const data = e.detail;
      if (data?.account_status === 'BLOCKED') {
        showToast('⛔ Alert: Your account has been permanently blocked by Admin (Strike 2). Platform access is restricted.');
      } else if (data?.account_status === 'SUSPENDED') {
        showToast('⚠️ Alert: Your account has been suspended by Admin (Strike 1). View Details & Payments are disabled. Check notifications.');
      } else if (data?.account_status === 'ACTIVE') {
        showToast('✅ Great news! Your PointKey account access has been fully restored.');
      }
    };
    window.addEventListener('prent_user_status_changed', handleStatusSync);
    return () => window.removeEventListener('prent_user_status_changed', handleStatusSync);
  }, []);

  // Listen to window scroll to stick search bar ONLY after hero search bar is completely out of view
  useEffect(() => {
    const handleScroll = () => {
      if (heroSearchRef.current) {
        const rect = heroSearchRef.current.getBoundingClientRect();
        setIsSearchSticky(rect.bottom <= 64);
      } else {
        setIsSearchSticky(window.scrollY > 520);
      }
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Helper to get persistent set of deleted property IDs
  const getDeletedPropertyIds = useCallback(() => {
    try {
      const list = JSON.parse(localStorage.getItem('prent_deleted_property_ids') || '[]');
      return new Set(Array.isArray(list) ? list.map(String) : []);
    } catch {
      return new Set();
    }
  }, []);

  // Purge any deleted properties from localStorage caches on mount
  useEffect(() => {
    try {
      const deletedIds = getDeletedPropertyIds();
      if (deletedIds.size > 0) {
        const cleanStorage = (key) => {
          const raw = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(raw)) {
            const cleaned = raw.filter((p) => {
              if (!p || !p.id) return false;
              const id = String(p.id);
              const code = p.property_code ? String(p.property_code) : '';
              return !deletedIds.has(id) && (!code || !deletedIds.has(code));
            });
            localStorage.setItem(key, JSON.stringify(cleaned));
          }
        };
        cleanStorage('prent_user_posted_properties');
        cleanStorage('prent_verified_admin_properties');
        cleanStorage('prent_pending_admin_properties');
      }
    } catch {}
  }, [getDeletedPropertyIds]);

  // Helper to check if a property is genuinely verified & approved by Admin
  const isApprovedAndVerified = useCallback((p) => {
    if (!p) return false;
    const vStatus = String(p.verification_status || '').toUpperCase();
    // Strictly block PENDING, UNDER_REVIEW, and REJECTED listings from public tenant feed
    if (vStatus === 'PENDING' || vStatus === 'UNDER_REVIEW' || vStatus === 'REJECTED') {
      return false;
    }
    return vStatus === 'VERIFIED' || p.verified === true || p.is_verified === true;
  }, []);

  // Fetch live properties from backend
  const loadLiveFeedProperties = useCallback(() => {
    const deletedIds = getDeletedPropertyIds();
    let bookedIds = new Set();
    try {
      const bookedArr = JSON.parse(localStorage.getItem('prent_booked_properties') || '[]');
      if (Array.isArray(bookedArr)) {
        bookedIds = new Set(bookedArr.map((b) => String(typeof b === 'object' ? b.id : b)));
      }
    } catch {}

    // 1. Load user posted properties (STRICTLY ADMIN-VERIFIED and NOT DELETED / NOT BOOKED)
    let userActive = [];
    try {
      const userPosted = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
      if (Array.isArray(userPosted)) {
        userActive = userPosted
          .filter((p) => {
            if (!p || !p.id) return false;
            const strId = String(p.id);
            const strCode = String(p.property_code || '');
            if (deletedIds.has(strId) || (strCode && deletedIds.has(strCode)) || p.deleted || p.is_deleted) {
              return false;
            }
            if (String(p.booking_status || '').toUpperCase() === 'BOOKED' || bookedIds.has(strId)) return false;
            // Admin approval requirement: ONLY verified properties can be shown to tenants
            return isApprovedAndVerified(p);
          })
          .map((p) => {
            const bedroomCover = getOwnerBedroomCoverUrl(p, '');
            return {
              id: String(p.id),
              property_code: p.property_code,
              cover_url: bedroomCover || p.cover_url,
              photos: p.photos,
              title: p.title,
              locality: p.locality || p.city || 'Kolkata',
              location: p.locality || p.city || 'Kolkata',
              city: p.city || 'Kolkata',
              category: p.category,
              sub_type: p.sub_type || p.category,
              type: p.category === 'FLAT' || p.property_type === 'Flat' ? 'Flat' : (p.category === 'PG' || p.property_type === 'PG' ? 'PG' : 'Room'),
              subtype: p.sub_type || p.category,
              rent_amount: Number(p.rent_amount || p.monthly_rent || p.price) || 9500,
              price: Number(p.rent_amount || p.monthly_rent || p.price) || 9500,
              advance_amount: p.advance_amount || p.deposit,
              deposit: p.advance_amount || p.deposit,
              contract_months: p.contract_months,
              bathroom_type: p.bathroom_type || 'PRIVATE',
              bathroom: 'Private',
              kitchen: 'Need',
              tenant: 'Any',
              furnishing_status: p.furnishing_status || p.furnishing || 'Furnished',
              furnishing: p.furnishing_status || p.furnishing || 'Furnished',
              food: 'Not included',
              image: bedroomCover || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=90',
              verified: true,
              verification_status: 'VERIFIED',
              booking_status: p.booking_status || 'UNBOOKED',
            };
          });
        cacheProperties(userActive);
      }
    } catch {}

    api
      .get('/properties/search?limit=100&verified=true')
      .then(({ data }) => {
        let cachedVerifiedProperties = [];
        try {
          cachedVerifiedProperties = [
            ...JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]'),
            ...JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]'),
          ].filter((property) => isApprovedAndVerified(property));
        } catch {}
        let backendMapped = [];
        if (data?.results?.length > 0) {
          backendMapped = data.results
            .filter((p) => {
              if (!p || !p.id) return false;
              const strId = String(p.id);
              const strCode = String(p.property_code || '');
              if (deletedIds.has(strId) || (strCode && deletedIds.has(strCode)) || p.deleted || p.is_deleted) {
                return false;
              }
              if (String(p.booking_status || '').toUpperCase() === 'BOOKED' || bookedIds.has(strId)) return false;
              return isApprovedAndVerified(p);
            })
            .map((p) => {
              const bedroomCover = getOwnerBedroomCoverUrl(p, '');
              return {
                id: String(p.id),
                property_code: p.property_code,
                cover_url: bedroomCover || p.cover_url,
                photos: p.photos,
                title: p.title,
                locality: p.locality || p.city || 'Kolkata',
                location: p.locality || p.city || 'Kolkata',
                city: p.city || 'Kolkata',
                category: p.category,
                sub_type: p.sub_type || p.room_type || p.category,
                type: p.category === 'FLAT' ? 'Flat' : p.category === 'PG' ? 'PG' : 'Room',
                subtype: p.sub_type || p.room_type || p.category,
                rent_amount: Number(p.rent_amount || p.monthly_rent || p.price) || 9500,
                price: Number(p.rent_amount || p.monthly_rent || p.price) || 9500,
                advance_amount: p.advance_amount || p.deposit,
                deposit: p.advance_amount || p.deposit,
                contract_months: p.contract_months,
                bathroom_type: p.bathroom_type || 'COMMON',
                bathroom: p.bathroom_type || 'Common',
                kitchen_available: p.kitchen_available,
                kitchen: p.kitchen_available ? 'Need' : "Don't need",
                allowed_tenant_type: p.allowed_tenant_type,
                tenant: p.allowed_tenant_type || p.allowed_tenants || 'Any',
                furnishing_status: p.furnishing_status || p.furnishing || 'Furnished',
                furnishing: p.furnishing_status || p.furnishing || 'Furnished',
                food_included: p.food_included,
                food: p.food_included ? 'Included' : 'Not included',
                average_rating: p.average_rating,
                image: bedroomCover || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=90',
                verified: true,
                verification_status: 'VERIFIED',
                booking_status: p.booking_status || 'UNBOOKED',
              };
            });
          backendMapped = backendMapped.map((property) => {
            const cached = cachedVerifiedProperties.find((item) =>
              String(item.id) === String(property.id) ||
              (item.property_code && String(item.property_code) === String(property.property_code))
            );
            if (!cached) return property;
            const serverPhotos = parsePropertyPhotos(property.photos);
            const cachedPhotos = parsePropertyPhotos(cached.photos);
            const merged = cachedPhotos.length > serverPhotos.length
              ? { ...property, photos: cachedPhotos }
              : property;
            const bedroomCover = getOwnerBedroomCoverUrl(merged, '');
            return {
              ...merged,
              cover_url: bedroomCover || merged.cover_url,
              image: bedroomCover || merged.image,
            };
          });
        }

        cacheProperties(backendMapped);
        // A successful server response is authoritative. Local properties are
        // only a fallback when the API is unavailable, so deleted listings in
        // an old browser cache cannot reappear in the tenant feed.
        setProperties(backendMapped);
      })
      .catch(() => {
        setProperties(userActive);
      });
  }, [getDeletedPropertyIds, isApprovedAndVerified]);

  useEffect(() => {
    loadLiveFeedProperties();

    // 15s background fallback poll (instant updates handled by realtime listeners & events)
    const interval = setInterval(() => {
      if (!document.hidden) loadLiveFeedProperties();
    }, 15000);

    const handlePropertyDeleted = (e) => {
      const deletedId = e.detail?.id ? String(e.detail.id) : null;
      const deletedCode = e.detail?.property_code ? String(e.detail.property_code) : null;
      if (deletedId || deletedCode) {
        setProperties((prev) =>
          prev.filter((p) => String(p.id) !== deletedId && (!deletedCode || String(p.property_code || '') !== deletedCode))
        );
      }
      loadLiveFeedProperties();
    };

    const handleSync = () => loadLiveFeedProperties();
    const unsubscribe = subscribeRealtime((event) => {
      if (event?.type === 'PROPERTY_DELETED') {
        handlePropertyDeleted({ detail: event.payload || {} });
      } else if (event?.type === 'PROPERTY_BOOKED') {
        const bookedId = String(event.payload?.id || event.payload?.property_id || '');
        if (bookedId) {
          setProperties((prev) => prev.filter((p) => String(p.id) !== bookedId));
        }
        loadLiveFeedProperties();
      } else if (event?.type?.includes('PROPERTY') || event?.type?.includes('VERIFIED')) {
        loadLiveFeedProperties();
      }
    });

    window.addEventListener('prent_property_deleted', handlePropertyDeleted);
    window.addEventListener('prent_property_modified', (e) => {
      if (e.detail?.deleted) {
        handlePropertyDeleted(e);
      } else {
        handleSync();
      }
    });
    window.addEventListener('prent_property_status_changed', handleSync);
    window.addEventListener('prent_property_verified', handleSync);
    window.addEventListener('prent_new_pending_property', handleSync);
    window.addEventListener('prent_property_added', handleSync);
    window.addEventListener('pk_new_property', handleSync);
    window.addEventListener('pk_property_status', handleSync);
    window.addEventListener('prent_user_updated', handleSync);
    window.addEventListener('storage', handleSync);

    return () => {
      clearInterval(interval);
      unsubscribe();
      window.removeEventListener('prent_property_deleted', handlePropertyDeleted);
      window.removeEventListener('prent_property_status_changed', handleSync);
      window.removeEventListener('prent_property_verified', handleSync);
      window.removeEventListener('prent_new_pending_property', handleSync);
      window.removeEventListener('prent_property_added', handleSync);
      window.removeEventListener('pk_new_property', handleSync);
      window.removeEventListener('pk_property_status', handleSync);
      window.removeEventListener('prent_user_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [loadLiveFeedProperties]);

  // Hero Video Reel continuous autoplay slideshow
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  // Toggle favorite property
  const toggleFavorite = (e, prop) => {
    e.stopPropagation();
    const id = String(prop.id);
    cacheProperty(prop);
    const exists = favorites.some((f) => String(typeof f === 'object' ? f.id : f) === id);
    let updated;
    if (exists) {
      updated = favorites.filter((f) => String(typeof f === 'object' ? f.id : f) !== id);
      showToast(`Removed "${prop.title || 'Property'}" from Saved Favourites`);
    } else {
      const cover = getOwnerBedroomCoverUrl(
        prop,
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=90'
      );
      const favObj = {
        id,
        property_code: prop.property_code,
        title: prop.title || 'Verified Property',
        property_title: prop.title || 'Verified Property',
        locality: prop.locality || prop.location || 'Kolkata',
        location: prop.location || prop.locality || 'Kolkata',
        city: prop.city || 'Kolkata',
        rent: Number(prop.price || prop.monthly_rent || prop.rent_amount || 0),
        rent_amount: Number(prop.rent_amount || prop.monthly_rent || prop.price || 0),
        image: typeof cover === 'string' && !cover.startsWith('data:') ? cover : '',
        cover_url: typeof cover === 'string' && !cover.startsWith('data:') ? cover : '',
      };
      updated = [...favorites, favObj];
      showToast(`Saved "${prop.title || 'Property'}" to Favourites!`);
    }
    setFavorites(updated);
    writeUserScopedStorage('prent_favorites', user?.id, updated);
    window.dispatchEvent(new Event('prent_fav_change'));
  };

  // The backend is the source of truth for verified listings.
  const allProperties = useMemo(() => {
    const deletedIds = getDeletedPropertyIds();
    const pool = properties;
    const seen = new Set();
    const deduped = [];
    for (const p of pool) {
      if (p && p.id) {
        const strId = String(p.id);
        const strCode = String(p.property_code || '');
        if (deletedIds.has(strId) || (strCode && deletedIds.has(strCode)) || p.deleted || p.is_deleted) {
          continue;
        }
        if (!isApprovedAndVerified(p)) {
          continue;
        }
        if (p.booking_status === 'BOOKED') {
          continue;
        }
        if (!seen.has(strId)) {
          seen.add(strId);
          deduped.push(p);
        }
      }
    }
    return deduped;
  }, [properties, getDeletedPropertyIds, isApprovedAndVerified]);

  // Resolve bounding box & fetch local More, Bazaar, School & College landmarks from OpenStreetMap
  useEffect(() => {
    const parentArea = selectedSearchAreas[selectedSearchAreas.length - 1];
    const activeCity = selectedCity && !['All Cities', 'All Locations', 'All'].includes(selectedCity) ? selectedCity : '';
    const targetName = parentArea || activeCity;
    if (!targetName) {
      setActiveLocationBounds(null);
      setOsmAreaLandmarks([]);
      return undefined;
    }

    const controller = new AbortController();
    const knownCenter = selectedAreaPoints[parentArea] || CITY_SEARCH_BIASES[parentArea] || CITY_SEARCH_BIASES[activeCity] || null;

    (async () => {
      const bounds = await resolveLocationBounds(targetName, knownCenter, controller.signal);
      if (controller.signal.aborted) return;
      setActiveLocationBounds(bounds);
      if (bounds) {
        const landmarks = await fetchOsmAreaLandmarks(targetName, bounds, controller.signal);
        if (!controller.signal.aborted) {
          setOsmAreaLandmarks(landmarks);
        }
      } else {
        setOsmAreaLandmarks([]);
      }
    })();

    return () => controller.abort();
  }, [selectedCity, selectedSearchAreas, selectedAreaPoints]);

  useEffect(() => {
    const typed = locationInput.trim();
    if (!showLocationSuggestions || typed.length < 2) {
      setRemoteLocationOptions((current) => current.length ? [] : current);
      setIsSearchingLocations(false);
      return undefined;
    }

    const controller = new AbortController();
    const parentArea = selectedSearchAreas[selectedSearchAreas.length - 1];
    const activeCity = selectedCity && !['All Cities', 'All Locations', 'All'].includes(selectedCity) ? selectedCity : '';
    const targetName = parentArea || activeCity;

    const timer = window.setTimeout(async () => {
      setIsSearchingLocations(true);
      try {
        let bounds = activeLocationBounds;
        if (!bounds && targetName) {
          const knownCenter = selectedAreaPoints[parentArea] || CITY_SEARCH_BIASES[parentArea] || CITY_SEARCH_BIASES[activeCity] || null;
          bounds = await resolveLocationBounds(targetName, knownCenter, controller.signal);
        }
        const options = await searchOsmBoundedPlaces(typed, targetName, bounds, controller.signal);
        if (!controller.signal.aborted) {
          setRemoteLocationOptions(options);
        }
      } catch (error) {
        if (error.name !== 'AbortError') setRemoteLocationOptions([]);
      } finally {
        if (!controller.signal.aborted) setIsSearchingLocations(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [locationInput, selectedCity, selectedSearchAreas, selectedAreaPoints, activeLocationBounds, showLocationSuggestions]);

  const locationSuggestionOptions = useMemo(() => {
    const city = String(selectedCity || '').trim();
    const cityLower = city.toLowerCase();
    const typed = locationInput.trim().toLowerCase();
    const hasSpecificCity = Boolean(city && !['All Cities', 'All Locations', 'All'].includes(city));
    const selectedArea = selectedSearchAreas[selectedSearchAreas.length - 1];
    const curated = [...new Set([...(CITY_LOCATION_SUGGESTIONS[selectedArea] || []), ...(CITY_LOCATION_SUGGESTIONS[city] || [])])];
    const curatedEducation = [...(CITY_EDUCATION_SUGGESTIONS[city] || []), ...(CITY_EDUCATION_SUGGESTIONS[selectedArea] || [])];
    const curatedEducationByName = new Map(curatedEducation.map((option) => [option.name.toLowerCase(), option]));

    // Only include live property localities that strictly belong to the selected city/sub-area
    const zoneAreas = [...new Set([...(CITY_LOCATION_SUGGESTIONS[city] || []), ...(CITY_LOCATION_SUGGESTIONS[selectedArea] || [])])];
    const live = allProperties
      .filter((property) => {
        if (!hasSpecificCity) return true;
        const propText = `${property.city || ''} ${property.locality || ''} ${property.location || ''} ${property.title || ''}`.toLowerCase();
        return propText.includes(cityLower) || zoneAreas.some((area) => propText.includes(area.toLowerCase()));
      })
      .map((property) => property.locality || property.location)
      .filter(Boolean)
      .map((location) => String(location).split(',')[0].trim());

    const osmByName = new Map(osmAreaLandmarks.map((option) => [option.name.toLowerCase(), option]));
    const remoteByName = new Map(remoteLocationOptions.map((option) => [option.name.toLowerCase(), option]));

    const combinedNames = [
      ...remoteLocationOptions.map((option) => option.name),
      ...osmAreaLandmarks.map((option) => option.name),
      ...curatedEducation.map((option) => option.name),
      ...curated,
      ...live,
    ];

    const inferCuratedKind = (name) => {
      const n = name.toLowerCase();
      if (/\b(more|mor|crossing|stand|phari)\b/.test(n)) return 'more';
      if (/\b(bazar|bazaar|market|haat)\b/.test(n)) return 'bazaar';
      if (/\b(station|metro)\b/.test(n)) return 'station';
      if (/\b(school|vidyalaya|vidyapith|academy)\b/.test(n)) return 'school';
      if (/\b(college|university|institute)\b/.test(n)) return 'college';
      return null;
    };

    return [...new Set(combinedNames)]
      .filter((name) => name && !selectedSearchAreas.includes(name))
      .filter((name) => !typed || name.toLowerCase().includes(typed))
      .slice(0, 60)
      .map((name) => {
        const existing =
          remoteByName.get(name.toLowerCase()) ||
          osmByName.get(name.toLowerCase()) ||
          curatedEducationByName.get(name.toLowerCase());
        if (existing) return existing;
        const kind = inferCuratedKind(name);
        return {
          name,
          label: name.toLowerCase().includes(cityLower)
            ? name
            : `${name}, ${selectedArea || (hasSpecificCity ? city : 'India')}`,
          kind: kind || undefined,
          isPointOfInterest: Boolean(kind),
        };
      });
  }, [allProperties, locationInput, selectedCity, selectedSearchAreas, remoteLocationOptions, osmAreaLandmarks]);

  const addSearchArea = (areaOrOption) => {
    const option = typeof areaOrOption === 'string' ? { name: areaOrOption } : areaOrOption;
    const area = option.name;
    setSelectedSearchAreas((current) => current.includes(area) ? current : [...current, area]);
    if (option.coordinates) setSelectedAreaPoints((current) => ({ ...current, [area]: option.coordinates }));
    setSelectedAreaKinds((current) => ({ ...current, [area]: option.isPointOfInterest ? option.kind : null }));
    setLocationInput('');
    setShowLocationSuggestions(false);
  };

  // Every selected chip (including More, Bazaar, School, College, and Locality) filters properties
  const selectedAreaFilters = selectedSearchAreas;

  const getPropRent = (prop) => {
    const raw = prop?.price ?? prop?.monthly_rent ?? prop?.rent_amount ?? prop?.rent ?? 0;
    const num = Number(String(raw).replace(/[^\d.]/g, ''));
    return Number.isFinite(num) ? num : 0;
  };

  // Filter & rank properties by keyword match count (most matched first -> fewer matched) + strict budget
  const filteredListings = useMemo(() => {
    const activeTypedTokens = locationInput
      .trim()
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((t) => t.length >= 2);
    const activeSearchTokens = searchQuery
      .trim()
      .toLowerCase()
      .split(/[\s,]+/)
      .filter((t) => t.length >= 2);

    const ranked = [];

    for (const prop of allProperties) {
      const nl = prop.nearby_landmarks && typeof prop.nearby_landmarks === 'object' ? prop.nearby_landmarks : {};
      const extraLandmarks = [
        ...(Array.isArray(prop.extra_nearby_locations) ? prop.extra_nearby_locations : []),
        ...(Array.isArray(nl.extra_nearby_locations) ? nl.extra_nearby_locations : []),
        ...(Array.isArray(prop.delivery_services) ? prop.delivery_services : []),
        ...(Array.isArray(nl.delivery_services) ? nl.delivery_services : []),
        ...(Array.isArray(prop.transport) ? prop.transport : []),
        ...(Array.isArray(nl.transport) ? nl.transport : []),
        nl.landmark,
      ];
      const searchableText = [
        prop.title,
        prop.locality,
        prop.location,
        prop.address,
        prop.city,
        prop.landmark,
        prop.nearby_places,
        ...extraLandmarks,
        prop.keywords,
        prop.type,
        prop.subtype,
        prop.category,
        prop.property_type,
        prop.sub_type,
        prop.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      const propLat = Number(prop.lat ?? prop.latitude);
      const propLng = Number(prop.lng ?? prop.longitude);
      const hasPropCoords = Number.isFinite(propLat) && Number.isFinite(propLng) && propLat !== 0 && propLng !== 0;

      // City filter
      if (selectedCity && selectedCity !== 'All Cities' && selectedCity !== 'All Locations' && selectedCity !== 'All') {
        const cityLower = selectedCity.toLowerCase().trim();
        const pCity = (prop.city || 'Kolkata').toLowerCase();
        const pLoc = `${prop.locality || ''} ${prop.location || ''}`.toLowerCase();
        const pKeywords = (prop.keywords || '').toLowerCase();
        const pTitle = (prop.title || '').toLowerCase();
        const cityAreaMatch = (CITY_LOCATION_SUGGESTIONS[selectedCity] || []).some((area) =>
          pLoc.includes(area.toLowerCase()) || pTitle.includes(area.toLowerCase()) || pKeywords.includes(area.toLowerCase())
        );
        const selectedLocationMatch = selectedAreaFilters.some((area) =>
          searchableText.includes(area.toLowerCase())
        );

        const isMedinipurQuery = cityLower.includes('medinipur') || cityLower.includes('midnapore');
        const isMedinipurLocality = [
          'tamluk', 'haldia', 'digha', 'contai', 'kolaghat', 'mecheda', 'mahishadal', 'panskura', 'medinipur', 'midnapore'
        ].some((area) => pLoc.includes(area) || pTitle.includes(area) || pKeywords.includes(area));

        const isKolkataQuery = cityLower === 'kolkata';
        const isKolkataLocality = [
          'salt lake', 'new town', 'garia', 'ballygunge', 'jadavpur', 'behala',
          'park street', 'howrah', 'dum dum', 'tollygunge', 'kasba', 'rajarhat', 'kolkata',
        ].some((area) => pLoc.includes(area) || pTitle.includes(area) || pKeywords.includes(area));

        const matchesCity =
          (isMedinipurQuery && (pCity.includes('medinipur') || isMedinipurLocality || pKeywords.includes('medinipur'))) ||
          (isKolkataQuery && (pCity.includes('kolkata') || isKolkataLocality || pKeywords.includes('kolkata'))) ||
          cityAreaMatch ||
          selectedLocationMatch ||
          pCity.includes(cityLower) ||
          cityLower.includes(pCity) ||
          pLoc.includes(cityLower) ||
          cityLower.includes(pLoc) ||
          pTitle.includes(cityLower) ||
          pKeywords.includes(cityLower);

        if (!matchesCity) continue;
      }

      // Score all selected area/landmark chips (Rakshiter More, Boral, Room, Flat, Mess, etc.)
      let matchScore = 0;
      if (selectedAreaFilters.length) {
        let matchedChipCount = 0;
        for (const area of selectedAreaFilters) {
          const areaLower = area.toLowerCase().trim();
          let chipScore = 0;

          if (searchableText.includes(areaLower)) {
            chipScore += 3;
          }

          const tokens = areaLower
            .split(/[\s,.-]+/)
            .filter((w) => w.length >= 3 && !['more', 'bazar', 'bazaar', 'school', 'college', 'high', 'station', 'road', 'near', 'area'].includes(w));
          for (const tok of tokens) {
            if (searchableText.includes(tok)) chipScore += 1;
          }

          const areaCoords = selectedAreaPoints[area];
          if (hasPropCoords && areaCoords && Number.isFinite(areaCoords.lat) && Number.isFinite(areaCoords.lng)) {
            const maxKm = selectedAreaKinds[area] ? 3.5 : 4.5;
            if (haversineKm(propLat, propLng, areaCoords.lat, areaCoords.lng) <= maxKm) {
              chipScore += 2;
            }
          }

          if (chipScore > 0) {
            matchedChipCount += 1;
            matchScore += chipScore;
          }
        }
        if (matchedChipCount === 0) continue;
        // Bonus so listings matching MORE selected chips always rank ahead of fewer-chip matches
        matchScore += matchedChipCount * 10;
      }

      // Score typed keywords in the search bar (even before pressing Enter)
      if (activeTypedTokens.length) {
        for (const tok of activeTypedTokens) {
          if (searchableText.includes(tok)) matchScore += 2;
        }
      }

      // Category filter
      if (selectedCategory !== 'All') {
        const pType = (prop.type || '').toLowerCase();
        const categoryText = [prop.category, prop.property_type, prop.sub_type, prop.subtype]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (selectedCategory === 'Flats' && !pType.includes('flat')) continue;
        if (selectedCategory === 'Rooms' && !pType.includes('room')) continue;
        if (selectedCategory === 'PG' && !pType.includes('pg') && !pType.includes('co-living') && !pType.includes('shared')) continue;
        if (selectedCategory === 'Mess' && !pType.includes('mess') && !categoryText.includes('mess')) continue;
      }

      // Strict Budget filter — never show properties outside the selected budget
      if (budgetFilter !== 'ALL') {
        const price = getPropRent(prop);
        if (budgetFilter === 'under_5k' && (price <= 0 || price > 5000)) continue;
        if (budgetFilter === '5k_10k' && (price < 5000 || price > 10000)) continue;
        if (budgetFilter === '10k_20k' && (price < 10000 || price > 20000)) continue;
        if (budgetFilter === '20k_plus' && price < 20000) continue;
      }

      // Facility filter
      if (facilityFilter !== 'ALL') {
        const text = `${prop.furnishing || ''} ${prop.bathroom || ''} ${prop.food || ''} ${prop.subtype || ''} ${prop.keywords || ''}`.toLowerCase();
        if (facilityFilter === 'furnished' && !text.includes('furnished')) continue;
        if (facilityFilter === 'food' && !text.includes('included') && !text.includes('food')) continue;
        if (facilityFilter === 'attached_bath' && !text.includes('private') && !text.includes('attached')) continue;
        if (facilityFilter === 'wifi' && !text.includes('wifi') && !text.includes('wi-fi')) continue;
        if (facilityFilter === 'ac' && !text.includes('ac')) continue;
      }

      // Search query filter + keyword match scoring
      if (activeSearchTokens.length) {
        let queryHits = 0;
        for (const tok of activeSearchTokens) {
          if (searchableText.includes(tok)) queryHits += 1;
        }
        if (queryHits === 0) continue;
        matchScore += queryHits * 5;
      }

      ranked.push({ ...prop, _matchScore: matchScore });
    }

    return ranked;
  }, [allProperties, selectedCity, selectedAreaFilters, selectedAreaPoints, selectedAreaKinds, locationInput, selectedCategory, budgetFilter, facilityFilter, searchQuery]);

  // Sort properties (highest keyword match count first by default, then price options)
  const sortedListings = useMemo(() => [...filteredListings].sort((a, b) => {
    const priceA = getPropRent(a);
    const priceB = getPropRent(b);
    if (sortOption === 'priceLow') return priceA - priceB || (b._matchScore || 0) - (a._matchScore || 0);
    if (sortOption === 'priceHigh') return priceB - priceA || (b._matchScore || 0) - (a._matchScore || 0);
    return (b._matchScore || 0) - (a._matchScore || 0);
  }), [filteredListings, sortOption]);

  // Only show actual matching verified properties
  const displayListings = sortedListings;

  // Track clicked properties into recently viewed
  // সাসপেন্ডেড (Strike 1) বা পার্মানেন্ট ব্লকড (Strike 2) হলে ডিটেইলস এক্সেস ব্লক করা হয়
  const handleCardClick = (prop) => {
    if (handleRestrictedAction('View Details')) return;
    cacheProperty(prop);
    try {
      const recents = JSON.parse(readUserScopedStorage('prent_recent_homes', user?.id));
      const filtered = (Array.isArray(recents) ? recents : []).filter((r) => String(r?.id) !== String(prop.id));
      writeUserScopedStorage('prent_recent_homes', user?.id, [prop, ...filtered].slice(0, 8));
    } catch { }
    navigate(`/tenant/property/${prop.id}`, { state: { property: prop } });
  };

  // Scroll smoothly to listings
  const scrollToListings = () => {
    setActivePillar('SearchKart');
    window.setTimeout(() => {
      const el = document.getElementById('searchkart-listings-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  };

  // Apply NestAI Chatbot filters cleanly onto the main listings view
  const handleChatbotSearchFilters = (filters) => {
    if (filters?.location) {
      const rawLoc = String(filters.location).trim();
      const lower = rawLoc.toLowerCase();
      if (lower.includes('all')) {
        setSelectedCity('All Cities');
        setSelectedSearchAreas([]);
      } else if (['kolkata', 'mumbai', 'delhi', 'new delhi', 'bangalore', 'bengaluru', 'hyderabad', 'chennai', 'pune'].includes(lower)) {
        setSelectedCity(rawLoc);
        if (filters.sublocation && !String(filters.sublocation).toLowerCase().startsWith('any')) {
          setSelectedSearchAreas([String(filters.sublocation).trim()]);
        } else {
          setSelectedSearchAreas([]);
        }
      } else {
        setSelectedCity(rawLoc);
        setSelectedSearchAreas([]);
      }
    }
    if (filters?.type) {
      const t = String(filters.type).toLowerCase();
      if (t.includes('flat')) setSelectedCategory('Flats');
      else if (t.includes('pg')) setSelectedCategory('PG');
      else if (t.includes('mess')) setSelectedCategory('Mess');
      else if (t.includes('room')) setSelectedCategory('Rooms');
    }
    if (filters?.budget) {
      const b = Number(filters.budget);
      if (b > 0 && b <= 5000) setBudgetFilter('under_5k');
      else if (b > 5000 && b <= 10000) setBudgetFilter('5k_10k');
      else if (b > 10000 && b <= 20000) setBudgetFilter('10k_20k');
      else if (b > 20000) setBudgetFilter('20k_plus');
    }
    scrollToListings();
  };

  useEffect(() => {
    const onChatSearch = (e) => {
      if (e?.detail) handleChatbotSearchFilters(e.detail);
    };
    const onChatServices = () => setActivePillar('FacilityKart');
    window.addEventListener('prent_chatbot_search_filters', onChatSearch);
    window.addEventListener('prent_chatbot_open_services', onChatServices);
    return () => {
      window.removeEventListener('prent_chatbot_search_filters', onChatSearch);
      window.removeEventListener('prent_chatbot_open_services', onChatServices);
    };
  });

  // Reset all filters
  const resetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All');
    setBudgetFilter('ALL');
    setFacilityFilter('ALL');
    setSelectedCity('Kolkata');
    setSelectedSearchAreas([]);
    setSelectedAreaPoints({});
    setSelectedAreaKinds({});
    setSortOption('featured');
    setActivePillar('SearchKart');
  };

  // Handle Quick Expense addition in BudgetKart
  const handleQuickAddExpense = (e) => {
    e.preventDefault();
    if (handleRestrictedAction('Expense tracking')) return;
    const amt = Number(quickAmount);
    if (!quickLabel.trim() || isNaN(amt) || amt <= 0) {
      showToast('Please enter a valid expense name and amount.');
      return;
    }
    const newEntry = {
      id: Date.now(),
      label: quickLabel.trim(),
      category: 'Living',
      amount: amt,
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    };
    const updated = [newEntry, ...expenseLedger];
    setExpenseLedger(updated);
    try {
      localStorage.setItem('prent_tracked_expenses', JSON.stringify(updated));
    } catch { }
    setQuickLabel('');
    setQuickAmount('');
    showToast(`Added expense "₹${amt.toLocaleString('en-IN')}" for ${quickLabel.trim()}!`);
  };

  // Remove single tracked expense
  const handleRemoveExpense = (id) => {
    if (handleRestrictedAction('Modifying tracked expenses')) return;
    const target = expenseLedger.find((item) => item.id === id);
    const updated = expenseLedger.filter((item) => item.id !== id);
    setExpenseLedger(updated);
    try {
      localStorage.setItem('prent_tracked_expenses', JSON.stringify(updated));
    } catch { }
    showToast(`Removed "${target?.label || 'Item'}" from tracked expenses.`);
  };

  // Toggle single FAQ
  const toggleFaq = (id) => {
    const next = new Set(openFaqs);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpenFaqs(next);
  };

  const visibleFaqs = FAQS.filter((faq) => {
    const query = faqSearch.trim().toLowerCase();
    if (query) return `${faq.q} ${faq.a} ${faq.category}`.toLowerCase().includes(query);
    return faq.category === faqCategory;
  });

  const isFilterActive = searchQuery.trim() !== '' || selectedCategory !== 'All' || budgetFilter !== 'ALL' || facilityFilter !== 'ALL' || selectedSearchAreas.length > 0;

  return (
    <div className="pointkey-tenant-home-wrapper">
      <style>{`
        .pointkey-tenant-home-wrapper {
          min-height: 100vh;
          background-color: #F5F0E6;
          color: #111827;
          font-family: 'Montserrat', 'Segoe UI', system-ui, sans-serif;
          overflow-x: clip;
        }

        /* HERO BACKGROUND IMAGE SLIDESHOW (7 IMAGES, LOOPS FOREVER) */
        .hero-bg {
          position: absolute;
          inset: 0;
          z-index: 0;
          overflow: hidden;
          background: #EAF1F8;
        }

        .hero-slide {
          position: absolute;
          inset: 0;
          background-size: cover;
          background-position: center;
          opacity: 0;
          transform: scale(1.02);
          filter: brightness(1.07) saturate(1.1) contrast(1.02);
          animation: heroFade 42s infinite;
          will-change: opacity, transform;
        }

        .hero-slide:nth-child(1) { animation-delay: -1.8s; background-position: 14% center; }
        .hero-slide:nth-child(2) { animation-delay: 4.2s; background-position: 30% center; }
        .hero-slide:nth-child(3) { animation-delay: 10.2s; }
        .hero-slide:nth-child(4) { animation-delay: 16.2s; }
        .hero-slide:nth-child(5) { animation-delay: 22.2s; background-position: 78% center; }
        .hero-slide:nth-child(6) { animation-delay: 28.2s; }
        .hero-slide:nth-child(7) { animation-delay: 34.2s; }

        @media (max-width: 640px) {
          .hero-slide {
            background-position: center center !important;
            background-size: cover;
          }
        }

        @keyframes heroFade {
          0%   { opacity: 0; transform: scale(1.02); }
          4%   { opacity: 1; }
          15%  { opacity: 1; }
          19%  { opacity: 0; transform: scale(1.09); }
          100% { opacity: 0; transform: scale(1.09); }
        }

        .hero-overlay {
          position: absolute;
          inset: 0;
          z-index: 1;
          background: linear-gradient(180deg, rgba(12,72,132,.62) 0%, rgba(12,72,132,.48) 48%, rgba(12,72,132,.24) 78%, rgba(246,241,231,.78) 100%);
        }

        .hero-text-shadow {
          text-shadow: 0 3px 18px rgba(0,12,35,.95), 0 1px 4px rgba(0,12,35,.9);
        }

        .hero-word {
          display: inline-block;
          color: #FF9A1F;
          text-shadow: 0 1px 0 #c96a00, 0 2px 0 #b35e00, 0 4px 10px rgba(0,0,0,.6);
        }

        .pk-hero-content {
          position: relative;
          z-index: 10;
          max-width: 880px;
          margin: 0 auto;
          text-align: center;
        }

        .pk-hero-kicker {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 6px 16px;
          border-radius: 9999px;
          background: rgba(15, 23, 42, 0.65);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(255, 255, 255, 0.25);
          font-size: 13px;
          font-weight: 700;
          color: #fed7aa;
          letter-spacing: 0.04em;
          margin-bottom: 16px;
        }

        .pk-kicker-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #EA580C;
        }

        .pk-hero-title {
          font-size: clamp(32px, 5.5vw, 56px);
          font-weight: 900;
          line-height: 1.14;
          letter-spacing: -0.025em;
          color: #ffffff;
          margin: 0 0 16px;
          text-shadow: 0 2px 18px rgba(0, 0, 0, 0.55);
        }

        .pk-hero-title span {
          color: #fb923c;
        }

        .pk-hero-subtitle {
          font-size: clamp(15px, 2vw, 18px);
          font-weight: 700;
          line-height: 1.6;
          max-width: 720px;
          margin: 0 auto 32px;
          color: #ffffff;
          letter-spacing: 0.01em;
          text-shadow: 0 2px 14px rgba(0, 0, 0, 0.95), 0 1px 4px rgba(0, 0, 0, 0.95);
        }

        /* SEARCH BAR CARD */
        .pk-searchbar-card {
          background: #ffffff;
          border-radius: 20px;
          padding: 8px 10px 8px 20px;
          display: flex;
          align-items: center;
          gap: 12px;
          max-width: 740px;
          margin: 0 auto;
          box-shadow: 0 18px 45px rgba(15, 23, 42, 0.35);
          border: 1px solid rgba(255, 255, 255, 0.8);
        }

        .pk-search-icon {
          color: #1E3A8A;
          display: flex;
          align-items: center;
          flex-shrink: 0;
        }

        .pk-search-input {
          flex: 1;
          border: 0;
          outline: none;
          background: transparent;
          font-size: 15px;
          font-weight: 700;
          color: #13315C;
          font-family: inherit;
        }

        .pk-search-input::placeholder {
          color: #13315C !important;
          opacity: 1 !important;
          font-weight: 700 !important;
          letter-spacing: 0.01em !important;
        }

        .pk-clear-btn {
          background: transparent;
          border: 0;
          color: #9ca3af;
          font-size: 14px;
          cursor: pointer;
          padding: 4px 8px;
        }

        .pk-clear-btn:hover {
          color: #111827;
        }

        .pk-search-submit {
          background: #14532D;
          color: #ffffff;
          border: 0;
          border-radius: 14px;
          padding: 13px 26px;
          font-weight: 800;
          font-size: 14.5px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: background 0.18s, transform 0.15s;
          white-space: nowrap;
        }

        .pk-search-submit:hover {
          background: #166534;
          transform: scale(1.02);
        }

        /* CATEGORY FILTER PILLS */
        .pk-cat-pills {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-top: 24px;
          flex-wrap: wrap;
        }

        .pk-pill-btn {
          border: 1px solid rgba(255, 255, 255, 0.3);
          background: rgba(17, 24, 39, 0.55);
          backdrop-filter: blur(8px);
          color: #ffffff;
          font-size: 13.5px;
          font-weight: 700;
          padding: 9px 20px;
          border-radius: 9999px;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          align-items: center;
          gap: 6px;
        }

        .pk-pill-btn:hover {
          border-color: #fb923c;
          background: rgba(17, 24, 39, 0.85);
          transform: translateY(-2px);
        }

        .pk-pill-btn.active {
          background: #1E3A8A;
          border-color: #EA580C;
          box-shadow: 0 4px 16px rgba(234, 88, 12, 0.35);
        }

        /* POPULAR LOCALITY QUICK-LINKS IN HERO (OYO STYLE - IMAGE 1) */
        .pk-hero-locations {
          display: flex;
          align-items: center;
          justify-content: center;
          flex-wrap: wrap;
          gap: 8px 14px;
          margin-top: 18px;
          font-size: 13px;
        }

        .pk-loc-label {
          color: rgba(255, 255, 255, 0.72);
          font-weight: 700;
          font-size: 12px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }

        .pk-loc-link {
          background: rgba(255, 255, 255, 0.12);
          border: 1px solid rgba(255, 255, 255, 0.22);
          color: #ffffff;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          padding: 4px 12px;
          border-radius: 9999px;
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          transition: all 0.15s ease;
        }

        .pk-loc-link:hover {
          background: rgba(255, 255, 255, 0.28);
          border-color: #fb923c;
          color: #fed7aa;
          transform: translateY(-1px);
        }

        /* STICKY SEARCH BAR ON SCROLL (MATCHING IMAGE 1 DESIGN) */
        .pk-sticky-search-bar {
          position: fixed;
          top: 84px;
          left: 0;
          right: 0;
          z-index: 40;
          display: flex;
          justify-content: center;
          align-items: center;
          pointer-events: none;
          visibility: hidden;
          transform: translateY(-90px);
          opacity: 0;
          transition: transform 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease, visibility 0.22s ease;
          padding: 0 16px;
        }

        .pk-sticky-search-bar.is-sticky {
          transform: translateY(0);
          opacity: 1;
          visibility: visible;
        }

        .pk-sticky-card {
          pointer-events: none;
          width: min(896px, calc(100vw - 32px));
          margin: 0 auto;
          background: #ffffff;
          border-radius: 999px;
          padding: 6px 8px;
          display: flex;
          align-items: center;
          gap: 0;
          box-shadow: 0 14px 40px rgba(15, 23, 42, 0.18), 0 2px 10px rgba(0, 0, 0, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.9);
        }

        .pk-sticky-search-bar.is-sticky .pk-sticky-card {
          pointer-events: auto;
        }

        @media (max-width: 640px) {
          .pk-sticky-search-bar {
            top: 70px;
          }

          .pk-sticky-card {
            border-radius: 999px;
            padding: 5px 6px;
          }
        }

        .pk-ai-search-btn {
          position: relative;
          isolation: isolate;
          overflow: visible;
          --mx: 50%;
          --my: 50%;
          background: transparent;
          color: #0b2545;
          transition: transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .pk-ai-search-btn .pk-ai-search-fill {
          position: absolute;
          inset: 0;
          border-radius: inherit;
          background: #f8fafc;
          border: 1px solid #e2e8f0;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
          z-index: 1;
          pointer-events: none;
          transition: background-color 0.2s ease, border-color 0.2s ease;
        }
        .pk-ai-search-btn:hover .pk-ai-search-fill {
          background: #ffffff;
          border-color: rgba(255, 255, 255, 0.9);
        }
        .pk-ai-search-btn::before {
          content: '';
          position: absolute;
          inset: -6px;
          border-radius: inherit;
          background: conic-gradient(
            from 0deg at var(--mx) var(--my),
            #4285f4,
            #34a853,
            #fbbc05,
            #ea4335,
            #a855f7,
            #4285f4
          );
          -webkit-mask: radial-gradient(88px circle at var(--mx) var(--my), #000 0%, rgba(0, 0, 0, 0.55) 48%, transparent 82%);
          mask: radial-gradient(88px circle at var(--mx) var(--my), #000 0%, rgba(0, 0, 0, 0.55) 48%, transparent 82%);
          filter: blur(8px);
          opacity: 0;
          z-index: 0;
          pointer-events: none;
          transition: opacity 0.22s ease;
        }
        .pk-ai-search-btn::after {
          content: '';
          position: absolute;
          inset: -2px;
          border-radius: inherit;
          background: radial-gradient(
            76px circle at var(--mx) var(--my),
            #ea4335 0%,
            #fbbc05 28%,
            #34a853 55%,
            #4285f4 80%,
            transparent 100%
          );
          opacity: 0;
          z-index: 0;
          pointer-events: none;
          transition: opacity 0.2s ease;
        }
        .pk-ai-search-btn:hover {
          transform: translateY(-1px);
        }
        .pk-ai-search-btn:hover::before {
          opacity: 0.95;
        }
        .pk-ai-search-btn:hover::after {
          opacity: 1;
        }
        .pk-ai-search-btn i,
        .pk-ai-search-btn .pk-ai-search-label {
          position: relative;
          z-index: 2;
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .pk-ai-search-btn:hover i {
          transform: scale(1.1);
        }

        .pk-search-input-wrap {
          flex: 1;
          display: flex;
          align-items: center;
          background: #f6efdf;
          border: 2px solid #FF9A1F;
          border-radius: 14px;
          padding: 0 12px 0 16px;
          height: 48px;
          min-width: 0;
          transition: all 0.15s ease;
        }

        .pk-search-input-wrap:focus-within {
          border-color: #ea580c;
          box-shadow: 0 0 0 3px rgba(255, 154, 31, 0.2);
        }

        .pk-search-icon {
          color: #64748b;
          font-size: 16px;
          margin-right: 10px;
          flex-shrink: 0;
          display: flex;
          align-items: center;
        }

        .pk-search-input {
          flex: 1;
          background: transparent;
          border: none;
          outline: none;
          font-size: 14.5px;
          font-weight: 700;
          color: #13315C;
          min-width: 0;
          font-family: inherit;
        }

        .pk-search-input::placeholder {
          color: #13315C !important;
          opacity: 1 !important;
          font-weight: 700 !important;
          letter-spacing: 0.01em !important;
        }

        .pk-clear-btn {
          background: #ebdcc0;
          border: none;
          color: #17324D;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          font-size: 11px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          margin-left: 8px;
          flex-shrink: 0;
          transition: background 0.15s;
        }

        .pk-clear-btn:hover {
          background: #d8cba9;
        }

        .pk-search-btn {
          height: 48px;
          padding: 0 24px;
          background: #ea7a24;
          color: #0b2545;
          border: none;
          border-radius: 12px;
          font-size: 14.5px;
          font-weight: 800;
          display: flex;
          align-items: center;
          gap: 6px;
          cursor: pointer;
          flex-shrink: 0;
          transition: all 0.18s ease;
          box-shadow: 0 4px 14px rgba(234, 122, 36, 0.35);
          white-space: nowrap;
        }

        .pk-search-btn:hover {
          background: #d86815;
          transform: scale(1.02);
        }
          background: #ea580c;
          transform: translateY(-1px);
          box-shadow: 0 6px 18px rgba(234, 88, 12, 0.45);
        }

        @media (max-width: 860px) {
          .pk-mobile-pillar-bar {
            display: none !important;
          }
        }

        /* মোবাইল স্ক্রিনের জন্য হিরো ও ফিল্টার ক্যারোসেল অপ্টিমাইজেশন */
        @media (max-width: 768px) {
          .pk-hero-root {
            min-height: 440px !important;
            padding: 76px 14px 40px !important;
          }
          .pk-hero-title {
            font-size: clamp(24px, 6.8vw, 34px) !important;
            line-height: 1.2 !important;
            margin-bottom: 12px !important;
          }
          .pk-hero-subtitle {
            font-size: 14.5px !important;
            font-weight: 700 !important;
            line-height: 1.5 !important;
            margin-bottom: 22px !important;
            text-shadow: 0 2px 12px rgba(0, 0, 0, 0.95) !important;
          }
          .pk-searchbar-card {
            padding: 6px 6px 6px 14px !important;
            border-radius: 16px !important;
            width: 100% !important;
            gap: 8px !important;
          }
          .pk-search-input {
            font-size: 16px !important;
          }
          .pk-search-submit {
            padding: 10px 16px !important;
            font-size: 13px !important;
            border-radius: 12px !important;
          }
          .pk-cat-pills {
            flex-wrap: nowrap !important;
            overflow-x: auto !important;
            -webkit-overflow-scrolling: touch !important;
            scrollbar-width: none !important;
            justify-content: flex-start !important;
            padding: 4px 4px 8px !important;
            margin-top: 16px !important;
            width: 100% !important;
          }
          .pk-cat-pills::-webkit-scrollbar {
            display: none !important;
          }
          .pk-pill-btn {
            flex-shrink: 0 !important;
            padding: 7px 14px !important;
            font-size: 12.5px !important;
          }
          .pk-hero-locations {
            flex-wrap: nowrap !important;
            overflow-x: auto !important;
            -webkit-overflow-scrolling: touch !important;
            scrollbar-width: none !important;
            justify-content: flex-start !important;
            padding: 2px 4px !important;
            gap: 6px !important;
          }
          .pk-hero-locations::-webkit-scrollbar {
            display: none !important;
          }
          .pk-loc-link {
            flex-shrink: 0 !important;
            font-size: 11.5px !important;
            padding: 3px 10px !important;
          }
          .pk-reel-controls {
            bottom: 12px !important;
            left: 14px !important;
          }
        }

        @media (max-width: 600px) {
          .pk-sticky-inner {
            width: calc(100vw - 20px);
            padding: 6px 8px 6px 14px;
          }
          .pk-sticky-submit-btn {
            padding: 8px 14px;
            font-size: 12.5px;
          }
        }

        @media (max-width: 640px) {
          .pk-main-content {
            padding: 20px 12px 100px !important;
          }
          .pk-section-head {
            flex-direction: column !important;
            align-items: flex-start !important;
            gap: 12px !important;
          }
          .pk-section-title {
            font-size: 22px !important;
          }
          .pk-cards-grid {
            grid-template-columns: 1fr !important;
            gap: 16px !important;
          }
          .pk-card-image-wrap {
            height: 180px !important;
          }
          .pk-facility-grid {
            grid-template-columns: 1fr !important;
            gap: 14px !important;
          }
          .pk-facility-card {
            padding: 16px !important;
          }
          .pk-budget-showcase-shell {
            padding: 20px 16px !important;
            border-radius: 18px !important;
          }
          .pk-budget-dashboard-grid {
            grid-template-columns: 1fr !important;
            gap: 16px !important;
          }
          .pk-budget-summary-box {
            padding: 18px 16px !important;
          }
          .pk-budget-ledger-box {
            padding: 18px 16px !important;
          }
          .pk-quick-add-form {
            grid-template-columns: 1fr !important;
          }
          .pk-footer-grid {
            grid-template-columns: 1fr !important;
            gap: 28px !important;
          }
          .pk-footer-root {
            padding: 36px 16px 100px !important;
          }
        }

        /* REEL PLAY / PAUSE CONTROLS AT BOTTOM-LEFT */
        .pk-reel-controls {
          position: absolute;
          bottom: 20px;
          left: 24px;
          z-index: 20;
          display: flex;
          align-items: center;
          gap: 10px;
        }

        .pk-reel-toggle {
          background: rgba(17, 24, 39, 0.65);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(255, 255, 255, 0.25);
          color: #ffffff;
          font-size: 12px;
          font-weight: 700;
          padding: 7px 14px;
          border-radius: 9999px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 6px;
          transition: border-color 0.15s;
        }

        .pk-reel-toggle:hover {
          border-color: #fb923c;
        }

        .pk-reel-dots {
          display: flex;
          align-items: center;
          gap: 6px;
          background: rgba(17, 24, 39, 0.65);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(255, 255, 255, 0.2);
          padding: 7px 12px;
          border-radius: 9999px;
        }

        .pk-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.4);
          cursor: pointer;
          transition: all 0.2s ease;
        }

        .pk-dot.active {
          width: 20px;
          border-radius: 9999px;
          background: #EA580C;
        }

        /* MAIN WRAPPER */
        .pk-main-content {
          max-width: 1400px;
          margin: 0 auto;
          padding: 44px 24px 80px;
        }

        /* SECTION HEADER */
        .pk-section-head {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          margin-bottom: 28px;
          gap: 16px;
          flex-wrap: wrap;
        }

        .pk-tag-row {
          display: flex;
          align-items: center;
          gap: 8px;
          margin-bottom: 6px;
        }

        .pk-tag-blue {
          background: #1E3A8A;
          color: #ffffff;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          padding: 3px 8px;
          border-radius: 6px;
        }

        .pk-tag-orange {
          background: #EA580C;
          color: #ffffff;
          font-size: 11px;
          font-weight: 800;
          padding: 3px 8px;
          border-radius: 6px;
        }

        .pk-tag-green {
          background: #14532D;
          color: #ffffff;
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          padding: 3px 8px;
          border-radius: 6px;
        }

        .pk-section-title {
          font-size: 28px;
          font-weight: 900;
          color: #111827;
          letter-spacing: -0.02em;
          margin: 0 0 4px;
        }

        .pk-section-desc {
          font-size: 13.5px;
          color: #4b5563;
          margin: 0;
        }

        .pk-sort-select {
          background: #ffffff;
          border: 1px solid #d1d5db;
          border-radius: 12px;
          padding: 9px 14px;
          font-size: 13px;
          font-weight: 700;
          color: #111827;
          cursor: pointer;
          outline: none;
        }

        .pk-view-all-btn {
          background: transparent;
          border: 0;
          color: #1E3A8A;
          font-weight: 800;
          font-size: 14px;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 4px;
          transition: color 0.15s;
        }

        .pk-view-all-btn:hover {
          color: #EA580C;
        }

        /* LISTINGS GRID & CARDS */
        .pk-cards-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
          gap: 24px;
        }

        .pk-listing-card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 20px;
          overflow: hidden;
          cursor: pointer;
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.22s ease, border-color 0.2s ease;
          display: flex;
          flex-direction: column;
        }

        .pk-listing-card:hover {
          transform: translateY(-4px);
          border-color: #1E3A8A;
          box-shadow: 0 16px 36px rgba(15, 23, 42, 0.12);
        }

        .pk-card-image-wrap {
          position: relative;
          height: 200px;
          background: #f3f4f6;
          overflow: hidden;
        }

        .pk-card-image-wrap img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          transition: transform 0.3s ease;
        }

        .pk-listing-card:hover .pk-card-image-wrap img {
          transform: scale(1.04);
        }

        .pk-card-badges {
          position: absolute;
          top: 10px;
          left: 10px;
          display: flex;
          gap: 6px;
          z-index: 2;
        }

        .pk-badge-verified {
          background: #14532D;
          color: #ffffff;
          font-size: 10.5px;
          font-weight: 800;
          padding: 3px 8px;
          border-radius: 9999px;
        }

        .pk-badge-category {
          background: #1E3A8A;
          color: #ffffff;
          font-size: 10.5px;
          font-weight: 800;
          padding: 3px 8px;
          border-radius: 9999px;
        }

        .pk-card-heart-btn {
          position: absolute;
          top: 10px;
          right: 10px;
          z-index: 2;
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.92);
          border: 0;
          display: grid;
          place-items: center;
          font-size: 16px;
          color: #4b5563;
          cursor: pointer;
          transition: all 0.15s ease;
        }

        .pk-card-heart-btn:hover {
          background: #ffffff;
          transform: scale(1.1);
        }

        .pk-card-heart-btn.is-fav {
          color: #EA580C;
          font-weight: 900;
        }

        .pk-card-bottom-tag {
          position: absolute;
          bottom: 10px;
          left: 10px;
          background: rgba(17, 24, 39, 0.75);
          backdrop-filter: blur(6px);
          color: #ffffff;
          font-size: 11px;
          font-weight: 700;
          padding: 3px 8px;
          border-radius: 6px;
        }

        .pk-card-details {
          padding: 16px 18px 18px;
          display: flex;
          flex-direction: column;
          flex: 1;
        }

        .pk-card-price-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          margin-bottom: 6px;
        }

        .pk-price-val {
          font-size: 20px;
          font-weight: 900;
          color: #111827;
        }

        .pk-price-unit {
          font-size: 12px;
          color: #6b7280;
          font-weight: 600;
          margin-left: 2px;
        }

        .pk-location-tag {
          font-size: 11.5px;
          font-weight: 700;
          color: #14532D;
          background: #dcfce7;
          padding: 2px 8px;
          border-radius: 6px;
        }

        .pk-card-prop-title {
          font-size: 15px;
          font-weight: 800;
          color: #111827;
          margin: 0 0 6px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .pk-card-address {
          font-size: 12px;
          color: #6b7280;
          margin: 0 0 8px;
          display: flex;
          align-items: center;
          gap: 4px;
        }

        .pk-card-specs {
          font-size: 11.5px;
          color: #4b5563;
          margin: 0 0 14px;
          font-weight: 600;
        }

        .pk-view-details-btn {
          margin-top: auto;
          width: 100%;
          background: #EA580C;
          color: #ffffff;
          border: 0;
          border-radius: 12px;
          padding: 10px 14px;
          font-size: 13.5px;
          font-weight: 800;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          transition: background 0.15s, transform 0.15s;
        }

        .pk-view-details-btn:hover {
          background: #c2410c;
          transform: scale(1.01);
        }

        .pk-view-details-btn.is-suspended {
          background: #d97706 !important;
          color: #ffffff !important;
          cursor: not-allowed !important;
          opacity: 0.9 !important;
          transform: none !important;
          box-shadow: none !important;
        }

        .pk-view-details-btn.is-blocked {
          background: #dc2626 !important;
          color: #ffffff !important;
          cursor: not-allowed !important;
          opacity: 0.9 !important;
          transform: none !important;
          box-shadow: none !important;
        }

        /* FACILITYKART SERVICE TILES */
        .pk-service-tiles-shell {
          margin-top: 56px;
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 28px;
          padding: 28px 32px;
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.05);
        }

        .pk-service-strip-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
          flex-wrap: wrap;
          gap: 16px;
        }

        .pk-service-tiles-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
          gap: 16px;
        }

        .pk-service-tile {
          background: #FAF8F4;
          border: 1.5px solid #EBE3D3;
          border-radius: 20px;
          padding: 18px 14px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s ease;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        .pk-service-tile:hover {
          background: #ffffff;
          border-color: #EA580C;
          transform: translateY(-3px);
          box-shadow: 0 12px 24px rgba(15, 23, 42, 0.08);
        }

        .pk-service-tile.highlighted {
          background: #ffffff;
          border-color: #1E3A8A;
          box-shadow: 0 0 0 2px rgba(234, 88, 12, 0.35), 0 12px 24px rgba(15, 23, 42, 0.1);
        }

        .pk-service-tile.is-disabled {
          opacity: 0.55 !important;
          cursor: not-allowed !important;
          filter: grayscale(0.65) !important;
        }

        .pk-service-tile.is-disabled:hover {
          background: #FAF8F4 !important;
          border-color: #EBE3D3 !important;
          transform: none !important;
          box-shadow: none !important;
        }

        .pk-service-icon {
          font-size: 32px;
          margin-bottom: 10px;
        }

        .pk-service-title {
          font-size: 13.5px;
          font-weight: 800;
          color: #111827;
          margin-bottom: 2px;
        }

        .pk-service-sub {
          font-size: 11px;
          color: #6b7280;
          font-weight: 600;
        }

        /* BUDGETKART SHOWCASE BANNER */
        .pk-budget-showcase-shell {
          margin-top: 48px;
          background: linear-gradient(135deg, #0F172A 0%, #1e293b 60%, #1E3A8A 100%);
          border-radius: 28px;
          color: #ffffff;
          padding: 36px 40px;
          box-shadow: 0 20px 50px rgba(15, 23, 42, 0.25);
          border: 1px solid rgba(255, 255, 255, 0.12);
          display: grid;
          grid-template-columns: 1.2fr 1fr;
          gap: 36px;
          align-items: center;
        }

        @media(max-width: 900px) {
          .pk-budget-showcase-shell {
            grid-template-columns: 1fr;
            padding: 28px 24px;
          }
        }

        .pk-showcase-bullets {
          list-style: none;
          padding: 0;
          margin: 20px 0 24px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .pk-bullet-item {
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 13.5px;
          color: #e2e8f0;
        }

        .pk-bullet-icon {
          width: 28px;
          height: 28px;
          border-radius: 8px;
          background: rgba(234, 88, 12, 0.2);
          border: 1px solid rgba(234, 88, 12, 0.4);
          color: #fed7aa;
          display: grid;
          place-items: center;
          font-size: 14px;
          flex-shrink: 0;
        }

        .pk-open-budget-btn {
          background: #EA580C;
          color: #ffffff;
          border: 0;
          border-radius: 14px;
          padding: 12px 24px;
          font-size: 14px;
          font-weight: 800;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          transition: background 0.15s;
        }

        .pk-open-budget-btn:hover {
          background: #c2410c;
        }

        /* MONTHLY EXPENSE SNAPSHOT CARD */
        .pk-snapshot-card {
          background: rgba(2, 6, 23, 0.7);
          border: 1px solid rgba(255, 255, 255, 0.15);
          backdrop-filter: blur(12px);
          border-radius: 22px;
          padding: 24px;
        }

        .pk-progress-bar-shell {
          width: 100%;
          height: 10px;
          border-radius: 9999px;
          background: rgba(255, 255, 255, 0.15);
          overflow: hidden;
          margin: 12px 0 16px;
        }

        .pk-progress-fill {
          height: 100%;
          border-radius: 9999px;
          background: linear-gradient(90deg, #14532D 0%, #10b981 50%, #EA580C 100%);
          transition: width 0.3s ease;
        }

        .pk-quick-expense-form {
          display: flex;
          gap: 8px;
          margin-top: 14px;
          padding-top: 14px;
          border-top: 1px solid rgba(255, 255, 255, 0.12);
        }

        .pk-quick-input {
          background: rgba(255, 255, 255, 0.1);
          border: 1px solid rgba(255, 255, 255, 0.18);
          border-radius: 10px;
          padding: 8px 12px;
          color: #ffffff;
          font-size: 12.5px;
          outline: none;
        }

        .pk-quick-input::placeholder {
          color: #94a3b8;
        }

        .pk-quick-add-btn {
          background: #14532D;
          color: #ffffff;
          border: 0;
          border-radius: 10px;
          padding: 8px 14px;
          font-size: 12.5px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
        }

        .pk-quick-add-btn:hover {
          background: #166534;
        }

        /* FAQ ACCORDION SECTION */
        .pk-faq-shell {
          margin-top: 56px;
          background: #ffffff;
          border: 1px solid #e1e7eb;
          border-radius: 30px;
          padding: 34px 36px 28px;
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.055);
        }
        .pk-faq-heading-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 16px; }
        .pk-faq-label { display: inline-block; padding: 5px 11px; border-radius: 8px; background: #bdf56f; color: #17333b; font-size: 11px; font-weight: 900; }
        .pk-faq-heading { margin: 9px 0 0; color: #13232b; font-size: clamp(27px, 3vw, 38px); line-height: 1.15; font-weight: 600; letter-spacing: -.035em; }
        .pk-faq-total { padding-bottom: 5px; color: #74818a; font-size: 14px; white-space: nowrap; }
        .pk-faq-card {
          position: relative;
          background: #f4f8fa;
          border: 1px solid #d9e3e8;
          border-radius: 14px;
          overflow: hidden;
          transition: border-color 220ms ease, background 220ms ease, box-shadow 220ms ease, transform 220ms ease;
        }
        .pk-faq-card::before { content: ''; position: absolute; inset: 12px auto 12px 0; width: 4px; border-radius: 0 4px 4px 0; background: #1c5960; transform: scaleY(0); transform-origin: center; transition: transform 240ms ease; }
        .pk-faq-card:hover, .pk-faq-card.is-open { background: #fff; border-color: #9bbec2; box-shadow: 0 8px 22px rgba(23, 68, 75, .09); }
        .pk-faq-card:hover { transform: translateY(-1px); }
        .pk-faq-card:hover::before, .pk-faq-card.is-open::before { transform: scaleY(1); }
        .pk-faq-btn {
          width: 100%;
          border: 0;
          background: transparent;
          text-align: left;
          padding: 15px 16px 15px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          cursor: pointer;
          font-size: 15px;
          font-weight: 700;
          line-height: 1.45;
          color: #17212b;
          transition: color 200ms ease;
        }
        .pk-faq-card:hover .pk-faq-btn, .pk-faq-card.is-open .pk-faq-btn { color: #1c5960; }
        .pk-faq-chevron {
          width: 44px;
          height: 44px;
          border-radius: 12px;
          background: #17474e;
          border: 1px solid #17474e;
          display: grid;
          place-items: center;
          font-size: 22px;
          line-height: 1;
          color: #c5ff71;
          flex-shrink: 0;
          transition: transform 280ms cubic-bezier(.2,.8,.2,1), background 220ms ease, box-shadow 220ms ease;
        }
        .pk-faq-arrow { display: block; transition: transform 320ms cubic-bezier(.2,.8,.2,1); }
        .pk-faq-card:hover:not(.is-open) .pk-faq-chevron { transform: rotate(8deg) scale(1.04); box-shadow: 0 6px 14px rgba(23,71,78,.22); }
        .pk-faq-chevron.open { transform: rotate(180deg) scale(1.04); background: #205e63; box-shadow: 0 6px 14px rgba(23,71,78,.22); }
        .pk-faq-answer {
          padding: 0 66px 18px 20px;
          font-size: 15px;
          line-height: 1.65;
          color: #374550;
        }
        .pk-faq-answer-wrap { display: grid; grid-template-rows: 0fr; opacity: 0; transition: grid-template-rows 360ms cubic-bezier(.2,.8,.2,1), opacity 260ms ease; }
        .pk-faq-answer-wrap > div { min-height: 0; overflow: hidden; }
        .pk-faq-answer-wrap.is-open { grid-template-rows: 1fr; opacity: 1; }
        .pk-faq-toolbar { display: flex; gap: 12px; align-items: center; margin: 18px 0 14px; }
        .pk-faq-search { position: relative; flex: 1; min-width: 160px; }
        .pk-faq-search input { width: 100%; height: 48px; padding: 0 16px 0 46px; border: 1px solid #d8e0e4; border-radius: 12px; outline: none; color: #152b31; background: #fff; font-size: 14px; transition: border-color 180ms ease, box-shadow 180ms ease; }
        .pk-faq-search input:focus { border-color: #1c5960; box-shadow: 0 0 0 3px rgba(28,89,96,.12); }
        .pk-faq-search-icon { position: absolute; left: 16px; top: 50%; transform: translateY(-50%); color: #475b63; font-size: 18px; pointer-events: none; }
        .pk-faq-view-toggle { display: flex; flex-shrink: 0; padding: 4px; border: 1px solid #d8e0e4; border-radius: 12px; background: #fff; }
        .pk-faq-view-toggle button { display: inline-flex; align-items: center; gap: 7px; border: 0; border-radius: 9px; background: transparent; padding: 9px 13px; color: #52616b; font-size: 13px; font-weight: 700; cursor: pointer; transition: color 180ms ease, background 180ms ease, transform 180ms ease; }
        .pk-faq-view-toggle button:hover { transform: translateY(-1px); }
        .pk-faq-view-toggle button.active { color: #fff; background: #17474e; }
        .pk-faq-category-tabs { display: flex; gap: 9px; overflow-x: auto; padding: 2px 0 10px; border-bottom: 1px solid #dce5e8; scrollbar-width: thin; scrollbar-color: #91a0a5 transparent; }
        .pk-faq-category-tab { display: inline-flex; align-items: center; gap: 9px; flex: 0 0 auto; border: 1px solid #d8e0e4; border-radius: 999px; background: #fff; padding: 10px 15px; color: #27343a; font-size: 14px; white-space: nowrap; cursor: pointer; transition: color 200ms ease, background 200ms ease, border-color 200ms ease, transform 200ms ease, box-shadow 200ms ease; }
        .pk-faq-category-tab:hover { transform: translateY(-1px); border-color: #17474e; box-shadow: 0 4px 12px rgba(23,71,78,.12); }
        .pk-faq-category-tab.active { color: #fff; background: #17474e; border-color: #17474e; box-shadow: 0 5px 14px rgba(23,71,78,.2); }
        .pk-faq-count { padding: 2px 7px; border-radius: 999px; background: #edf1f2; color: #52616b; font-size: 11px; }
        .pk-faq-category-tab.active .pk-faq-count { color: #fff; background: rgba(255,255,255,.2); }
        .pk-faq-category-select { width: 100%; height: 48px; margin: 0 0 14px; padding: 0 16px; border: 1px solid #b9c8cd; border-radius: 12px; background: #fff; color: #23353d; font-size: 14px; outline: none; }
        .pk-faq-questions { display: grid; gap: 11px; margin-top: 17px; }
        .pk-faq-empty { margin: 0; padding: 26px 18px; border: 1px dashed #cad6da; border-radius: 14px; color: #61707a; text-align: center; font-size: 14px; }
        .pk-faq-end { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin-top: 27px; padding-top: 14px; border-top: 1px solid #dce5e8; color: #61707a; font-size: 14px; }
        .pk-faq-contact { border: 0; border-radius: 999px; padding: 10px 18px; background: #f99b22; color: #1b2630; font-size: 14px; font-weight: 800; cursor: pointer; transition: transform 180ms ease, background 180ms ease, box-shadow 180ms ease; }
        .pk-faq-contact:hover { transform: translateY(-2px); background: #ffad3c; box-shadow: 0 8px 18px rgba(249,155,34,.25); }
        @media(max-width: 760px) {
          .pk-faq-shell { padding: 24px 18px; border-radius: 22px; }
          .pk-faq-heading-row { align-items: flex-start; flex-direction: column; gap: 6px; }
          .pk-faq-total { padding-bottom: 0; }
          .pk-faq-toolbar { align-items: stretch; flex-direction: column; }
          .pk-faq-view-toggle { align-self: flex-end; }
          .pk-faq-end { align-items: flex-start; flex-direction: column; }
        }
        @media(max-width: 480px) {
          .pk-faq-btn { padding: 13px 12px 13px 16px; font-size: 14px; }
          .pk-faq-chevron { width: 38px; height: 38px; }
          .pk-faq-answer { padding: 0 16px 16px; font-size: 14px; }
        }

        /* PILLAR 2: FACILITYKART VIEW */
        .pk-facility-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
          gap: 24px;
          margin-top: 24px;
        }

        .pk-facility-card {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 22px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          box-shadow: 0 6px 18px rgba(15, 23, 42, 0.05);
          transition: transform 0.2s ease, border-color 0.2s ease;
        }

        .pk-facility-card:hover {
          transform: translateY(-3px);
          border-color: #1E3A8A;
        }

        .pk-facility-icon-wrap {
          width: 48px;
          height: 48px;
          border-radius: 14px;
          display: grid;
          place-items: center;
          font-size: 24px;
          margin-bottom: 14px;
        }

        .pk-book-service-btn {
          margin-top: 20px;
          width: 100%;
          padding: 12px 18px;
          border-radius: 14px;
          font-size: 14px;
          font-weight: 800;
          color: #ffffff;
          border: 0;
          cursor: pointer;
          transition: opacity 0.15s;
        }

        .pk-book-service-btn:hover {
          opacity: 0.9;
        }

        /* PILLAR 3: BUDGETKART VIEW */
        .pk-budget-dashboard-grid {
          display: grid;
          grid-template-columns: 1fr 2fr;
          gap: 24px;
          margin-top: 24px;
        }

        .pk-budget-actions-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
          margin-bottom: 24px;
        }

        @media(max-width: 900px) {
          .pk-budget-dashboard-grid {
            grid-template-columns: 1fr;
          }
        }

        @media(max-width: 640px) {
          .pk-budget-actions-grid {
            grid-template-columns: 1fr;
            gap: 10px;
          }
        }

        .pk-budget-summary-box {
          background: #0F172A;
          color: #ffffff;
          border-radius: 22px;
          padding: 26px;
        }

        .pk-budget-ledger-box {
          background: #ffffff;
          border: 1px solid #e5e7eb;
          border-radius: 22px;
          padding: 26px;
        }

        /* TOAST BANNER */
        .pk-toast-banner {
          position: fixed;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          z-index: 10000;
          background: #111827;
          color: #ffffff;
          padding: 12px 24px;
          border-radius: 9999px;
          font-size: 13.5px;
          font-weight: 700;
          display: flex;
          align-items: center;
          gap: 10px;
          box-shadow: 0 16px 36px rgba(0, 0, 0, 0.35);
          border: 1px solid rgba(255, 255, 255, 0.2);
          animation: toastPop 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }

        @keyframes toastPop {
          from { opacity: 0; transform: translate(-50%, 15px); }
          to { opacity: 1; transform: translate(-50%, 0); }
        }

        /* FOOTER */
        .pk-footer-root {
          position: relative;
          isolation: isolate;
          overflow: hidden;
          background-color: #071d33;
          background-image: radial-gradient(ellipse at 50% 32%, rgba(12, 43, 68, .42), rgba(5, 21, 38, .12) 78%), url('/assets/footer-geometric-pattern.svg');
          background-size: 100% 100%, 140px 140px;
          background-position: center, center;
          background-repeat: no-repeat, repeat;
          color: #d5dfeb;
          border-top: 1px solid rgba(148, 163, 184, .22);
          padding: 58px 24px 32px;
          margin-top: 60px;
        }

        .pk-footer-inner { max-width: 1400px; margin: 0 auto; }
        .pk-footer-brand { display: flex; flex-direction: column; align-items: center; text-align: center; margin: 0 auto 42px; }
        .pk-footer-logo { display: flex; align-items: center; gap: 14px; }
        .pk-footer-logo-mark { width: 72px; height: 72px; border-radius: 9999px; background: #fff; padding: 2px; object-fit: cover; box-shadow: 0 8px 24px rgba(0,0,0,.18); }
        .pk-footer-brand-name { font-size: 36px; line-height: 1; font-weight: 800; letter-spacing: -.04em; color: #f8fafc; }
        .pk-footer-brand-name span { color: #f99b22; }
        .pk-footer-tag { margin-top: 16px; color: #f99b22; font-size: 12px; font-weight: 900; letter-spacing: .28em; }
        .pk-footer-intro { max-width: 690px; margin: 14px auto 0; color: #cbd5e1; font-size: 14px; line-height: 1.8; }
        .pk-footer-feature-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; margin: 0 auto 42px; }
        .pk-footer-feature { min-height: 106px; padding: 20px; display: flex; align-items: center; gap: 16px; border: 1px solid rgba(148,163,184,.25); border-radius: 20px; background: rgba(30,58,81,.72); transition: transform 240ms cubic-bezier(.2,.8,.2,1), background 240ms ease, border-color 240ms ease, box-shadow 240ms ease; }
        .pk-footer-feature:hover { transform: translateY(-5px); background: rgba(38,76,102,.92); border-color: rgba(249,155,34,.7); box-shadow: 0 16px 32px rgba(0,0,0,.22); }
        .pk-footer-feature-icon { width: 54px; height: 54px; flex: 0 0 54px; display: grid; place-items: center; border-radius: 15px; background: #f99b22; color: #071d33; transition: transform 240ms ease, background 240ms ease; }
        .pk-footer-feature:hover .pk-footer-feature-icon { transform: rotate(-5deg) scale(1.06); background: #ffad3d; }
        .pk-footer-feature-title { color: #fff; font-size: 15px; line-height: 1.3; font-weight: 800; }
        .pk-footer-feature-title, .pk-footer-feature-copy { display: block; }
        .pk-footer-feature-copy { margin-top: 4px; color: #cbd5e1; font-size: 13px; line-height: 1.45; }
        .pk-footer-section { border-top: 1px solid rgba(148,163,184,.24); padding: 30px 0; }
        .pk-footer-eyebrow { margin: 0 0 24px; color: #f99b22; font-size: 12px; font-weight: 900; letter-spacing: .22em; text-transform: uppercase; }
        .pk-footer-services { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 34px; }
        .pk-footer-title { width: fit-content; font-size: 13px; font-weight: 900; text-transform: uppercase; letter-spacing: .09em; color: #f8fafc; margin: 0 0 18px; padding-bottom: 8px; border-bottom: 2px solid #f99b22; }
        .pk-footer-list { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 11px; }
        .pk-footer-list a, .pk-footer-list button { color: #b8c7d8; text-decoration: none; font-size: 13px; background: transparent; border: 0; padding: 0; text-align: left; cursor: pointer; transition: color 180ms ease, transform 180ms ease; }
        .pk-footer-list a:hover, .pk-footer-list button:hover { color: #ffab38; transform: translateX(3px); }
        .pk-footer-locations { display: flex; flex-wrap: wrap; gap: 9px; }
        .pk-footer-location { padding: 9px 17px; border: 1px solid rgba(148,163,184,.25); border-radius: 999px; background: rgba(30,58,81,.35); color: #cbd5e1; font-size: 13px; transition: color 200ms ease, background 200ms ease, border-color 200ms ease, transform 200ms ease, box-shadow 200ms ease; }
        .pk-footer-location:hover { color: #fff; background: rgba(249,155,34,.28); border-color: rgba(249,155,34,.7); transform: translateY(-2px); box-shadow: 0 7px 16px rgba(0,0,0,.18); }
        .pk-footer-grid {
          display: grid;
          grid-template-columns: .85fr .9fr 1fr .95fr 1.55fr;
          gap: 30px;
          padding: 36px 0;
          border-top: 1px solid rgba(148,163,184,.24);
          border-bottom: 1px solid rgba(148,163,184,.24);
        }
        .pk-footer-column-title { margin: 0 0 18px; color: #f8fafc; font-size: 17px; font-weight: 700; }
        .pk-footer-contact { margin: 0 0 12px; color: #b8c7d8; font-size: 13px; line-height: 1.55; }

        @media(max-width: 900px) {
          .pk-footer-feature-grid, .pk-footer-services { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .pk-footer-grid {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        @media(max-width: 600px) {
          .pk-footer-brand-name { font-size: 30px; }
          .pk-footer-logo-mark { width: 60px; height: 60px; }
          .pk-footer-feature-grid, .pk-footer-services { grid-template-columns: 1fr; }
          .pk-footer-feature { min-height: 88px; padding: 16px; }
          .pk-footer-grid {
            grid-template-columns: 1fr;
            gap: 26px;
          }
        }

        .pk-footer-bottom {
          margin: 24px auto 0;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          color: #64748b;
          flex-wrap: wrap;
          gap: 12px;
        }
        .pk-footer-back-top { display: inline-flex; align-items: center; gap: 8px; padding: 9px 18px; border: 1px solid rgba(148,163,184,.3); border-radius: 999px; background: rgba(30,58,81,.42); color: #dbe5ef; font-size: 13px; cursor: pointer; transition: background 180ms ease, color 180ms ease, transform 180ms ease; }
        .pk-footer-back-top:hover { color: #fff; background: rgba(249,155,34,.25); transform: translateY(-2px); }
        .pk-footer-socials { display: flex; gap: 10px; margin-top: 16px; }
        .pk-footer-social { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; background: #f8fafc; color: #0b2545; transition: transform 200ms ease, color 200ms ease, background 200ms ease; }
        .pk-footer-social:hover { color: #071d33; background: #f99b22; transform: translateY(-3px); }
        .pk-footer-newsletter { display: flex; width: 100%; margin-top: 14px; overflow: hidden; border-radius: 8px; background: #fff; }
        .pk-footer-newsletter input { min-width: 0; flex: 1; border: 0; outline: none; padding: 12px 14px; color: #0b2545; font-size: 13px; }
        .pk-footer-newsletter button { border: 0; background: #f99b22; color: #0b2545; padding: 0 16px; font-size: 13px; font-weight: 800; cursor: pointer; transition: background 180ms ease; }
        .pk-footer-newsletter button:hover { background: #ffb44d; }
      `}</style>

      {/* TOP NAVIGATION BAR (TRANSPARENT FLOATING OVER HERO SLIDESHOW) */}
      <Navbar
        transparent={true}
        selectedLocation={selectedCity}
        availableProperties={properties}
        activePillar={activePillar}
        onSwitchPillar={(pillar) => setActivePillar(pillar)}
        onSelectLocation={(loc) => {
          setSelectedCity(loc);
          setSelectedSearchAreas([]);
          setSelectedAreaPoints({});
          setSelectedAreaKinds({});
          setSearchQuery('');
          showToast(`Filtered listings in ${loc}`);
        }}
        onOpenServices={() => setActivePillar('FacilityKart')}
        onOpenExpenses={() => setActivePillar('BudgetKart')}
      />

      {/* STICKY SEARCH BAR ON SCROLL (MATCHING IMAGE 1 DESIGN) */}
      <div
        className={`pk-sticky-search-bar ${isSearchSticky ? 'is-sticky' : ''}`}
        aria-hidden={!isSearchSticky}
      >
        <div className="pk-sticky-card">
          <div className="flex w-full flex-row items-center gap-1">
            <div className="relative flex min-w-0 flex-1 flex-wrap items-center gap-1 px-1.5 py-1 sm:border-r sm:border-slate-200 sm:gap-1.5 sm:px-4 sm:py-2">
              <button type="button" onClick={useCurrentLocation} disabled={isFetchingCurrentLocation} className="inline-flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full text-rose-600 transition hover:bg-rose-50 disabled:cursor-wait disabled:opacity-50" aria-label="Use my current location" title={isFetchingCurrentLocation ? 'Getting your location…' : 'Use my current location'}>
                {isFetchingCurrentLocation ? <i className="fa-solid fa-spinner fa-spin text-xs"></i> : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                  <path d="M12 21s-6-5.686-6-11a6 6 0 1 1 12 0c0 5.314-6 11-6 11z" />
                  <circle cx="12" cy="10" r="2.5" />
                </svg>}
              </button>
              <select value={selectedCity} onChange={(e) => { setSelectedCity(e.target.value); setSelectedSearchAreas([]); setSelectedAreaPoints({}); setSelectedAreaKinds({}); setLocationInput(''); }} className="max-w-[74px] sm:max-w-[118px] bg-transparent text-[11px] font-bold text-[#0b2545] outline-none cursor-pointer truncate sm:text-sm" aria-label="Select Location">
                <option value="All Cities">Select Location</option>
                <option value="All Locations">All Locations</option>
                {!LOCATION_PICKER_OPTIONS.includes(selectedCity) && <option value={selectedCity}>{selectedCity}</option>}
                {LOCATION_PICKER_OPTIONS.map((place) => <option key={place} value={place}>{place}</option>)}
              </select>
              {selectedSearchAreas.map((area) => (
                <span key={area} className="inline-flex max-w-[130px] items-center gap-1 rounded-full bg-rose-50 px-2 py-1 text-[10px] font-semibold text-[#0b2545]">
                  <span className="truncate">{area}</span>
                  <button type="button" onClick={() => {
                    setSelectedSearchAreas((current) => current.filter((item) => item !== area));
                    setSelectedAreaPoints((current) => { const next = { ...current }; delete next[area]; return next; });
                    setSelectedAreaKinds((current) => { const next = { ...current }; delete next[area]; return next; });
                  }} className="shrink-0 text-slate-500 hover:text-rose-600" aria-label={`Remove ${area}`}>&times;</button>
                </span>
              ))}
              <input
                type="search"
                value={locationInput}
                onFocus={() => setShowLocationSuggestions(true)}
                onBlur={() => window.setTimeout(() => setShowLocationSuggestions(false), 160)}
                onChange={(event) => { setLocationInput(event.target.value); setShowLocationSuggestions(true); }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && locationInput.trim()) {
                    event.preventDefault();
                    addSearchArea(locationSuggestionOptions[0] || locationInput.trim());
                  }
                  if (event.key === 'Escape') setShowLocationSuggestions(false);
                }}
                placeholder="Add more..."
                className="min-w-[60px] flex-1 border-0 bg-transparent px-1 py-1 text-[11px] font-medium text-[#0b2545] outline-none placeholder:text-slate-400 sm:min-w-[90px] sm:text-sm"
                aria-label="Search city localities"
              />
              {showLocationSuggestions && (locationInput.trim() || locationSuggestionOptions.length > 0 || isSearchingLocations) && (
                <div className="absolute left-0 top-full z-[80] mt-2 max-h-72 w-full min-w-0 overflow-y-auto rounded-xl border border-slate-200 bg-white py-2 text-left shadow-xl sm:min-w-[300px]" onMouseDown={(event) => event.preventDefault()}>
                  <p className="px-4 pb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    {locationInput.trim()
                      ? `Places in ${selectedSearchAreas[selectedSearchAreas.length - 1] || selectedCity}`
                      : `More, Bazaar, Schools & Colleges in ${selectedSearchAreas[selectedSearchAreas.length - 1] || selectedCity}`}
                  </p>
                  {locationSuggestionOptions.length ? locationSuggestionOptions.map((option) => (
                    <button key={`${option.name}-${option.label}`} type="button" onClick={() => addSearchArea(option)} className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-slate-700 hover:bg-rose-50">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600"><i className="fa-solid fa-location-dot text-xs"></i></span>
                      <span className="min-w-0"><span className="font-semibold">{option.name}</span><span className="ml-1 text-xs text-slate-500">{option.label.includes(',') ? `, ${option.label.split(',').slice(1).join(',').trim()}` : ''}</span>{(option.isPointOfInterest || option.kind) && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold uppercase text-blue-700">{option.kind || 'area'}</span>}</span>
                    </button>
                  )) : isSearchingLocations ? (
                    <p className="px-4 py-3 text-xs text-slate-500">Searching places in {selectedCity}...</p>
                  ) : (
                    <p className="px-4 py-3 text-xs text-slate-500">No matching locations in {selectedCity}. Press Enter to add &quot;{locationInput}&quot;.</p>
                  )}
                  <div className="mt-1 border-t border-slate-100 px-4 pt-2 text-[10px] text-slate-400">Data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap contributors</a> &middot; Nominatim &amp; Overpass</div>
                </div>
              )}
            </div>

            {/* Mobile icon-only Budget selector */}
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center border-l border-slate-200 pl-1 sm:hidden">
              <span className={`text-sm font-black ${budgetFilter !== 'ALL' ? 'text-[#FF9A1F]' : 'text-[#0b2545]'}`}>&#8377;</span>
              {budgetFilter !== 'ALL' && <span className="absolute right-0.5 top-1 h-1.5 w-1.5 rounded-full bg-[#FF9A1F]" />}
              <select value={budgetFilter} onChange={(e) => setBudgetFilter(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" aria-label="Budget">
                <option value="ALL">Budget</option>
                <option value="under_5k">Under &#8377;5,000</option>
                <option value="5k_10k">&#8377;5,000 &ndash; &#8377;10,000</option>
                <option value="10k_20k">&#8377;10,000 &ndash; &#8377;20,000</option>
                <option value="20k_plus">&#8377;20,000+</option>
              </select>
            </div>

            {/* Desktop Budget selector */}
            <div className="hidden min-w-0 items-center gap-1.5 sm:flex sm:w-[125px] sm:flex-none sm:border-r sm:border-slate-200 sm:px-3 sm:py-2">
              <span className="shrink-0 text-xs font-black text-slate-500">&#8377;</span>
              <select value={budgetFilter} onChange={(e) => setBudgetFilter(e.target.value)} className="w-full min-w-0 bg-transparent text-xs font-bold text-[#0b2545] outline-none cursor-pointer sm:text-sm" aria-label="Budget">
                <option value="ALL">Budget</option>
                <option value="under_5k">Under &#8377;5,000</option>
                <option value="5k_10k">&#8377;5,000 &ndash; &#8377;10,000</option>
                <option value="10k_20k">&#8377;10,000 &ndash; &#8377;20,000</option>
                <option value="20k_plus">&#8377;20,000+</option>
              </select>
            </div>

            <button
              type="button"
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
              }}
              onClick={() => { setShowLocationSuggestions(false); scrollToListings(); }}
              className="pk-ai-search-btn flex h-9 shrink-0 items-center justify-center gap-2 rounded-full px-3.5 text-xs font-bold sm:ml-2 sm:h-11 sm:min-w-[112px] sm:px-5 sm:text-sm cursor-pointer"
              aria-label="Search Properties"
            >
              <span className="pk-ai-search-fill" aria-hidden="true" />
              <i className="fa-solid fa-magnifying-glass text-xs sm:text-sm"></i>
              <span className="pk-ai-search-label hidden sm:inline">Search</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== 2. HERO SECTION WITH 7-IMAGE LOOPING SLIDESHOW ==================== */}
      <section id="top" className="relative overflow-hidden bg-[#0b2545] flex min-h-[100svh] -mt-[68px] lg:-mt-[74px] pt-[84px] pb-16 sm:pt-[68px] sm:pb-0 lg:pt-[74px]">
        {/* Animated background slideshow (7 images, looping) */}
        <div className="hero-bg" aria-hidden="true">
          <div className="hero-slide" style={{ backgroundImage: "url('/assets/images/hero-slide-1.jpg')" }} />
          <div className="hero-slide" style={{ backgroundImage: "url('/assets/images/hero-slide-2.jpg')" }} />
          <div className="hero-slide" style={{ backgroundImage: "url('/assets/images/hero-slide-3.jpg')" }} />
          <div className="hero-slide" style={{ backgroundImage: "url('/assets/images/hero-slide-4.jpg')" }} />
          <div className="hero-slide" style={{ backgroundImage: "url('/assets/images/hero-slide-5.jpg')" }} />
          <div className="hero-slide" style={{ backgroundImage: "url('/assets/images/hero-slide-6.jpg')" }} />
          <div className="hero-slide" style={{ backgroundImage: "url('/assets/images/hero-slide-7.jpg')" }} />
        </div>
        <div className="hero-overlay" />

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 flex flex-col justify-center gap-5 sm:gap-6 min-h-[calc(100svh-68px)] lg:min-h-[calc(100svh-74px)] z-10">
          <div className="text-center max-w-4xl mx-auto">
            <h1 className="hero-text-shadow text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Find Direct <span className="hero-word">Rooms</span>, <span className="hero-word">Flats</span>, <span className="hero-word">PGs</span> &amp; <span className="hero-word">Messes</span> — Zero Brokerage, <span className="hero-word">Save Time &amp; Energy</span>
            </h1>
            <p className="mt-3 text-sm sm:text-base font-bold text-white/95 drop-shadow max-w-2xl mx-auto">
              Easily find properties and manage everything after moving in — rental facilities and accounting, all in one place.
            </p>
          </div>

          {/* Hero Multi-Filter Search Box (Doc Design) */}
          <div ref={heroSearchRef} className="max-w-4xl w-full mx-auto bg-white rounded-full shadow-2xl border border-white/90 p-1.5 sm:p-2">
            <div className="flex flex-row items-center gap-1 sm:gap-0">
              {/* 1. Select Location */}
              <div className="relative flex flex-1 min-w-0 flex-wrap items-center gap-1 sm:gap-1.5 px-1.5 py-1 sm:px-3 sm:py-2 sm:border-r border-slate-200">
                <button type="button" onClick={useCurrentLocation} disabled={isFetchingCurrentLocation} className="inline-flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full text-rose-600 transition hover:bg-rose-50 disabled:cursor-wait disabled:opacity-50" aria-label="Use my current location" title={isFetchingCurrentLocation ? 'Getting your location…' : 'Use my current location'}>
                  {isFetchingCurrentLocation ? <i className="fa-solid fa-spinner fa-spin text-xs"></i> : <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
                    <path d="M12 21s-6-5.686-6-11a6 6 0 1 1 12 0c0 5.314-6 11-6 11z" />
                    <circle cx="12" cy="10" r="2.5" />
                  </svg>}
                </button>
                <select
                  value={selectedCity}
                  onChange={(e) => {
                    setSelectedCity(e.target.value);
                    setSelectedSearchAreas([]);
                    setSelectedAreaPoints({});
                    setSelectedAreaKinds({});
                    setLocationInput('');
                  }}
                  className="max-w-[74px] sm:max-w-[118px] bg-transparent text-[11px] sm:text-sm font-bold text-[#0b2545] outline-none cursor-pointer truncate"
                  aria-label="Select Location"
                >
                  <option value="All Cities">Select Location</option>
                  <option value="All Locations">All Locations</option>
                  {!LOCATION_PICKER_OPTIONS.includes(selectedCity) && <option value={selectedCity}>{selectedCity}</option>}
                  {LOCATION_PICKER_OPTIONS.map((place) => <option key={place} value={place}>{place}</option>)}
                </select>
                {selectedSearchAreas.map((area) => (
                  <span key={area} className="inline-flex max-w-[145px] items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-[#0b2545]">
                    <span className="truncate">{area}</span>
                    <button type="button" onClick={() => {
                      setSelectedSearchAreas((current) => current.filter((item) => item !== area));
                      setSelectedAreaPoints((current) => { const next = { ...current }; delete next[area]; return next; });
                      setSelectedAreaKinds((current) => { const next = { ...current }; delete next[area]; return next; });
                    }} className="shrink-0 text-slate-500 hover:text-rose-600" aria-label={`Remove ${area}`}>&times;</button>
                  </span>
                ))}
                <input
                  type="search"
                  value={locationInput}
                  onFocus={() => setShowLocationSuggestions(true)}
                  onBlur={() => window.setTimeout(() => setShowLocationSuggestions(false), 160)}
                  onChange={(event) => {
                    setLocationInput(event.target.value);
                    setShowLocationSuggestions(true);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && locationInput.trim()) {
                      event.preventDefault();
                      addSearchArea(locationSuggestionOptions[0] || locationInput.trim());
                    }
                    if (event.key === 'Escape') setShowLocationSuggestions(false);
                  }}
                  placeholder="Add more..."
                  className="min-w-[60px] flex-1 border-0 bg-transparent px-1 py-1 text-[11px] font-medium text-[#0b2545] outline-none placeholder:text-slate-400 sm:min-w-[90px] sm:text-sm"
                  aria-label="Search city localities"
                />
                {showLocationSuggestions && (locationInput.trim() || locationSuggestionOptions.length > 0 || isSearchingLocations) && (
                  <div className="absolute left-0 top-full z-[80] mt-2 max-h-72 w-full min-w-0 overflow-y-auto rounded-xl border border-slate-200 bg-white py-2 text-left shadow-xl sm:min-w-[300px]" onMouseDown={(event) => event.preventDefault()}>
                    <p className="px-4 pb-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {locationInput.trim()
                        ? `Places in ${selectedSearchAreas[selectedSearchAreas.length - 1] || selectedCity}`
                        : `More, Bazaar, Schools & Colleges in ${selectedSearchAreas[selectedSearchAreas.length - 1] || selectedCity}`}
                    </p>
                    {locationSuggestionOptions.length ? locationSuggestionOptions.map((option) => (
                      <button key={`${option.name}-${option.label}`} type="button" onClick={() => addSearchArea(option)} className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm text-slate-700 hover:bg-rose-50">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-600"><i className="fa-solid fa-location-dot text-xs"></i></span>
                        <span className="min-w-0"><span className="font-semibold">{option.name}</span><span className="ml-1 text-xs text-slate-500">{option.label.includes(',') ? `, ${option.label.split(',').slice(1).join(',').trim()}` : ''}</span>{(option.isPointOfInterest || option.kind) && <span className="ml-2 rounded-full bg-blue-50 px-2 py-0.5 text-[9px] font-bold uppercase text-blue-700">{option.kind || 'area'}</span>}</span>
                      </button>
                    )) : isSearchingLocations ? (
                      <p className="px-4 py-3 text-xs text-slate-500">Searching places in {selectedCity}...</p>
                    ) : (
                      <p className="px-4 py-3 text-xs text-slate-500">No matching places in {selectedCity}. Press Enter to add &quot;{locationInput}&quot;.</p>
                    )}
                    <div className="mt-1 border-t border-slate-100 px-4 pt-2 text-[10px] text-slate-400">
                      Data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap contributors</a> &middot; Nominatim &amp; Overpass
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Budget (Icon-only on mobile, full on desktop) */}
              <div className="relative flex h-8 w-8 shrink-0 items-center justify-center border-l border-slate-200 pl-1 sm:hidden">
                <span className={`text-sm font-black ${budgetFilter !== 'ALL' ? 'text-[#FF9A1F]' : 'text-[#0b2545]'}`}>₹</span>
                {budgetFilter !== 'ALL' && <span className="absolute right-0.5 top-1 h-1.5 w-1.5 rounded-full bg-[#FF9A1F]" />}
                <select
                  value={budgetFilter}
                  onChange={(e) => setBudgetFilter(e.target.value)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  aria-label="Budget"
                >
                  <option value="ALL">Budget</option>
                  <option value="under_5k">Under &#8377;5,000</option>
                  <option value="5k_10k">&#8377;5,000 &ndash; &#8377;10,000</option>
                  <option value="10k_20k">&#8377;10,000 &ndash; &#8377;20,000</option>
                  <option value="20k_plus">&#8377;20,000+</option>
                </select>
              </div>
              <div className="hidden min-w-0 items-center gap-1.5 sm:flex sm:w-[125px] sm:flex-none sm:border-r sm:border-slate-200 sm:px-3 sm:py-2">
                <span className="text-xs font-black text-slate-500">₹</span>
                <select
                  value={budgetFilter}
                  onChange={(e) => setBudgetFilter(e.target.value)}
                  className="w-full bg-transparent text-xs sm:text-sm font-bold text-[#0b2545] outline-none cursor-pointer"
                  aria-label="Budget"
                >
                  <option value="ALL">Budget</option>
                <option value="under_5k">Under &#8377;5,000</option>
                <option value="5k_10k">&#8377;5,000 &ndash; &#8377;10,000</option>
                <option value="10k_20k">&#8377;10,000 &ndash; &#8377;20,000</option>
                <option value="20k_plus">&#8377;20,000+</option>
                </select>
              </div>

              {/* 5. Search Button */}
              <button
                type="button"
                onMouseMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                }}
                onClick={() => {
                  setShowLocationSuggestions(false);
                  scrollToListings();
                }}
                className="pk-ai-search-btn shrink-0 h-9 sm:h-11 px-3.5 sm:px-5 sm:min-w-[116px] sm:ml-2 rounded-full font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
                aria-label="Search Properties"
              >
                <span className="pk-ai-search-fill" aria-hidden="true" />
                <i className="fa-solid fa-magnifying-glass text-xs sm:text-sm"></i>
                <span className="pk-ai-search-label hidden sm:inline">Search</span>
              </button>
            </div>
          </div>

          {/* Quick Category Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3 -mt-1">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
                scrollToListings();
              }}
              className={`min-w-[96px] px-5 py-2.5 rounded-full font-extrabold text-sm border shadow-lg transition hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 ${selectedCategory === 'All'
                ? 'bg-[#FF9A1F] text-white border-[#FF9A1F]'
                : 'bg-white/95 hover:bg-white text-[#0b2545] border-white'
                }`}
            >
              <span>All</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Flats');
                scrollToListings();
              }}
              className={`min-w-[96px] px-5 py-2.5 rounded-full font-extrabold text-sm border shadow-lg transition hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 ${selectedCategory === 'Flats'
                ? 'bg-[#FF9A1F] text-white border-[#FF9A1F]'
                : 'bg-white/95 hover:bg-white text-[#0b2545] border-white'
                }`}
            >
              <span>Flats</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('PG');
                scrollToListings();
              }}
              className={`min-w-[96px] px-5 py-2.5 rounded-full font-extrabold text-sm border shadow-lg transition hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 ${selectedCategory === 'PG'
                ? 'bg-[#FF9A1F] text-white border-[#FF9A1F]'
                : 'bg-white/95 hover:bg-white text-[#0b2545] border-white'
                }`}
            >
              <span>PGs</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Rooms');
                scrollToListings();
              }}
              className={`min-w-[96px] px-5 py-2.5 rounded-full font-extrabold text-sm border shadow-lg transition hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 ${selectedCategory === 'Rooms'
                ? 'bg-[#FF9A1F] text-white border-[#FF9A1F]'
                : 'bg-white/95 hover:bg-white text-[#0b2545] border-white'
                }`}
            >
              <span>Rooms</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Mess');
                scrollToListings();
              }}
              className={`min-w-[96px] px-5 py-2.5 rounded-full font-extrabold text-sm border shadow-lg transition hover:-translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5 ${selectedCategory === 'Mess'
                ? 'bg-[#FF9A1F] text-white border-[#FF9A1F]'
                : 'bg-white/95 hover:bg-white text-[#0b2545] border-white'
                }`}
            >
              <span>Messes</span>
            </button>
          </div>
        </div>
      </section>

      {/* MAIN CONTENT AREA */}
      <main className="pk-main-content">
        {/* ========================================================================= */}
        {/* CRITICAL SUSPENSION & BLOCK BANNER (FOR SUSPENDED / BLOCKED TENANTS)      */}
        {/* ========================================================================= */}
        {user?.account_status === 'BLOCKED' && (
          <div
            style={{
              marginBottom: '20px',
              padding: '16px 20px',
              borderRadius: '16px',
              background: '#fef2f2',
              border: '2px solid #ef4444',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '14px',
              boxShadow: '0 8px 24px rgba(239, 68, 68, 0.15)',
            }}
          >
            <span style={{ fontSize: '28px', lineHeight: 1 }}>⛔</span>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ background: '#dc2626', color: '#fff', fontSize: '10px', fontWeight: 900, padding: '2px 8px', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Strike 2 Penalty
                </span>
                <strong style={{ fontSize: '15px', color: '#991b1b' }}>Account Permanently Blocked by Admin</strong>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#7f1d1d', lineHeight: 1.5 }}>
                <strong>Reason:</strong> {user.block_reason || 'Repeated rule violations'}.
                Under PointKey zero-tolerance community safety policies, all access to view property details, in-person visits, and payments is permanently blocked. No appeals are permitted.
              </p>
            </div>
          </div>
        )}

        {user?.account_status === 'SUSPENDED' && (
          <div
            style={{
              marginBottom: '20px',
              padding: '16px 20px',
              borderRadius: '16px',
              background: '#fffbeb',
              border: '2px solid #f59e0b',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '14px',
              boxShadow: '0 8px 24px rgba(245, 158, 11, 0.15)',
            }}
          >
            <span style={{ fontSize: '28px', lineHeight: 1 }}>⚠️</span>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ background: '#d97706', color: '#fff', fontSize: '10px', fontWeight: 900, padding: '2px 8px', borderRadius: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Strike 1 Penalty
                </span>
                <strong style={{ fontSize: '15px', color: '#92400e' }}>Account Suspended by Admin</strong>
              </div>
              <p style={{ margin: '6px 0 0', fontSize: '12px', color: '#78350f', lineHeight: 1.5 }}>
                <strong>Reason:</strong> {user.block_reason || 'Platform rules and regulations violation'}.
                Your access to &apos;View Details&apos; and advance payments has been restricted by Admin.
              </p>
              <p style={{ margin: '6px 0 0', fontSize: '11.5px', color: '#1f4d3f', fontWeight: 700 }}>
                👉 Open the NestAI Assistant (bottom right) to review the platform rules undertaking and submit an unblock appeal.
              </p>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* SECTION 2: PERSONA CARDS (FOR STUDENTS, BACHELORS, FAMILIES)             */}
        {/* ========================================================================= */}
        <PersonaCards onSelectPersona={handlePersonaSelect} />

        {/* ========================================================================= */}
        {/* PILLAR 1: SEARCHKART VIEW                                                 */}
        {/* ========================================================================= */}
        {activePillar === 'SearchKart' && (
          <div id="searchkart-listings-section" className="scroll-mt-24">
            {/* Listings Header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-[#0b2545]">
                  Verified Rental Properties {selectedCity && !['All Cities', 'All Locations', 'All'].includes(selectedCity) ? `in ${selectedSearchAreas[selectedSearchAreas.length - 1] || selectedCity}` : ''}
                </h2>
                <p className="text-xs text-slate-500">
                  {displayListings.length} verified {displayListings.length === 1 ? 'listing' : 'listings'} available · 100% Zero Brokerage
                </p>
              </div>
              {isFilterActive && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>

            {/* Property Cards Grid */}
            <div className="pk-property-card-grid">
              {displayListings.length === 0 ? (
                <div className="col-span-full py-16 px-4 text-center bg-white rounded-2xl border border-[#d8cba9] shadow-xs">
                  <div className="text-4xl mb-3">🏡</div>
                  <h3 className="text-lg font-bold text-[#0b2545]">No verified listings found in {selectedCity}</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                    There are currently no verified listings matching this filter. Once owners post new properties and they get verified by admin, they will appear here.
                  </p>
                  {isFilterActive && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-4 px-4 py-2 rounded-xl bg-[#0b2545] text-white text-xs font-bold hover:bg-[#153858] transition cursor-pointer"
                    >
                      Clear All Filters
                    </button>
                  )}
                </div>
              ) : (
                displayListings.map((prop, idx) => {
                const isFav = favorites.some((f) => String(typeof f === 'object' ? f.id : f) === String(prop.id));
                const typeText =
                  prop.type === 'PG' || prop.type === 'pg'
                    ? 'PG / Hostel'
                    : prop.type === 'Room' || prop.type === 'room'
                      ? 'Room'
                      : 'Flat';

                const depositText = prop.deposit
                  ? typeof prop.deposit === 'number'
                    ? `₹${prop.deposit.toLocaleString('en-IN')} security deposit`
                    : prop.deposit
                  : '₹14,000 security deposit';

                const nearbyText =
                  typeof prop.nearby === 'string'
                    ? prop.nearby
                    : Array.isArray(prop.nearby) && prop.nearby.length > 0
                      ? `${prop.nearby[0][1]} (${prop.nearby[0][2]})`
                      : 'Near Salt Lake Sector V Metro Station';

                const rulePills =
                  Array.isArray(prop.rules) && prop.rules.length > 0
                    ? prop.rules
                    : [
                      prop.furnishing || 'Semi-furnished',
                      prop.bathroom ? `${prop.bathroom} bathroom` : '1 bathroom',
                      prop.availability || 'Available now',
                    ];

                return (
                  <article
                    key={prop.id || idx}
                    className="marketplace-card rounded-2xl overflow-hidden flex flex-col justify-between shadow-xs transition hover:shadow-lg cursor-pointer"
                    onMouseEnter={() => {
                      cacheProperty(prop);
                      preloadPropertyDetails();
                    }}
                    onTouchStart={() => {
                      cacheProperty(prop);
                      preloadPropertyDetails();
                    }}
                    onClick={() => handleCardClick(prop)}
                  >
                    <div>
                      {/* Image container */}
                      <div className="relative min-h-[192px] bg-[#E6DEC9] overflow-hidden flex items-center justify-center">
                        <OwnerPhotoTour
                          property={prop}
                          fallback="https://housing-images.n7net.in/01c16c28/eeed79bf947f40eba111e6b8b2f6fc78/v0/medium/1_rk_apartment-for-rent-mohishgot-Kolkata-bedroom.jpg"
                          className="w-full"
                        />

                        {/* Top-left Badges */}
                        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 z-10">
                          <span className="px-2.5 py-1 rounded-md bg-[#1B4332] text-white text-[11px] font-extrabold shadow-xs">
                            100% Zero-Brokerage
                          </span>
                          {prop.verifiedOwner !== false ? (
                            <span
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#1B4332] text-white text-[11px] font-bold shadow-xs cursor-pointer hover:brightness-110"
                              onClick={(e) => {
                                e.stopPropagation();
                                setIsVerificationModalOpen(true);
                              }}
                              title="Verified Owner"
                            >
                              <i className="fa-solid fa-certificate text-emerald-300 text-[10px]"></i>
                              <span>Verified Owner</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0B2545]/90 text-white text-[11px] font-semibold shadow-xs">
                              {prop.listerRole || 'PG / room listing'}
                            </span>
                          )}
                        </div>

                        {/* Top-right Heart Button */}
                        <button
                          type="button"
                          onClick={(e) => toggleFavorite(e, prop)}
                          className={`absolute top-3 right-3 w-8 h-8 rounded-full ${isFav
                            ? 'bg-[#E85D04] text-white'
                            : 'bg-white/90 text-[#0B2545] hover:bg-white'
                            } flex items-center justify-center shadow-xs transition cursor-pointer z-10`}
                          title={isFav ? 'Saved' : 'Save Property'}
                        >
                          <i className={`${isFav ? 'fa-solid' : 'fa-regular'} fa-heart text-xs`}></i>
                        </button>

                        {/* Bottom-right Category Badge */}
                        <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-md bg-[#0B2545]/90 text-white text-[11px] font-bold shadow-xs">
                          {typeText}
                        </span>
                      </div>

                      {/* Card Details */}
                      <div className="p-5">
                        {/* Price & Deposit Row */}
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <span className="text-xl font-extrabold text-[#0B2545]">
                              ₹{Number(prop.rent || prop.price || prop.monthly_rent || 0).toLocaleString('en-IN')}
                            </span>
                            <span className="text-xs font-medium text-slate-500 ml-1">/ month</span>
                          </div>
                          <span className="text-[11px] font-semibold text-slate-600 bg-[#E6DEC9] px-2.5 py-0.5 rounded-md">
                            {depositText}
                          </span>
                        </div>

                        {/* Title */}
                        <h3
                          className="text-base font-extrabold text-[#0B2545] mt-2 line-clamp-1"
                          title={prop.title}
                        >
                          {prop.title}
                        </h3>

                        {/* Locality */}
                        <p className="text-xs font-semibold text-slate-600 mt-1 flex items-center gap-1 truncate">
                          <i className="fa-solid fa-location-dot text-[#E85D04] shrink-0 text-xs"></i>
                          <span>{prop.locality || prop.location}</span>
                        </p>

                        {/* Nearby / Landmark */}
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {nearbyText}
                        </p>

                        {/* Rule / Amenity Pills */}
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {rulePills.map((rule, rIdx) => {
                            const isBachelor =
                              typeof rule === 'string' &&
                              rule.toLowerCase().includes('bachelor');
                            return (
                              <span
                                key={rIdx}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold ${isBachelor
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-600/25'
                                  : 'bg-[#E6DEC9] text-[#0B2545]'
                                  }`}
                              >
                                {rule}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Row (Orange Button + Report Flag) */}
                    <div className="px-5 pb-5 pt-2 border-t border-[#D6CCB4]/60 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (handleRestrictedAction('View Details')) return;
                          handleCardClick(prop);
                        }}
                        className="flex-1 py-2.5 px-3 rounded-xl bg-[#E85D04] hover:bg-[#d05303] text-white text-xs font-extrabold transition shadow-xs flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <span>View Details</span>
                        <i className="fa-solid fa-arrow-right text-[11px]"></i>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          showToast('Report submitted: Listing verification team notified.');
                        }}
                        title="Report if brokerage is requested"
                        className="py-2.5 px-3 rounded-xl bg-[#E6DEC9] hover:bg-rose-100 text-slate-600 hover:text-rose-700 text-xs font-bold transition cursor-pointer"
                      >
                        <i className="fa-solid fa-flag"></i>
                      </button>
                    </div>
                  </article>
                );
              }))}
            </div>

            {/* ========================================================================= */}
            {/* SECTION: FACILITIES & EVERYDAY SERVICES (CAROUSEL + 20+ SERVICES GRID)  */}
            {/* ========================================================================= */}
            <FacilitiesCarousel
              onAddToCart={handleAddToCart}
              onOpenDrawer={() => {
                if (!user) {
                  openAuthModal?.('input', 'tenant', 'Please log in or sign up to view and book doorstep services.');
                  return;
                }
                setIsServiceDrawerOpen(true);
              }}
            />

            {/* ========================================================================= */}
            {/* SECTION: POINTKEY LOCKER & FINANCIAL HUB (PICKBILLS, DOCSTORE, ACC)      */}
            {/* ========================================================================= */}
            <PointKeyLocker onOpenAuth={openAuthModal} />

            {/* RENT RELATED QUESTIONS & ANSWERS (FAQ ACCORDION) */}
            <section className="pk-faq-shell" id="rentFaqSection" aria-label="Rent Related Questions">
              <div className="pk-faq-heading-row">
                <div>
                  <span className="pk-faq-label">// FAQs</span>
                  <h3 className="pk-faq-heading">Frequently asked questions</h3>
                </div>
                <span className="pk-faq-total">{visibleFaqs.length} questions</span>
              </div>

              <div className="pk-faq-toolbar">
                <label className="pk-faq-search">
                  <span className="pk-faq-search-icon">⌕</span>
                  <input type="search" value={faqSearch} onChange={(event) => setFaqSearch(event.target.value)} placeholder="Search a question..." aria-label="Search frequently asked questions" />
                </label>
                <div className="pk-faq-view-toggle" aria-label="FAQ category view">
                  <button type="button" className={faqDisplayMode === 'buttons' ? 'active' : ''} onClick={() => setFaqDisplayMode('buttons')}><span>▦</span> Buttons</button>
                  <button type="button" className={faqDisplayMode === 'dropdown' ? 'active' : ''} onClick={() => setFaqDisplayMode('dropdown')}><span>☷</span> Dropdown</button>
                </div>
              </div>

              {faqDisplayMode === 'buttons' ? (
                <div className="pk-faq-category-tabs" aria-label="Question categories">
                  {FAQ_CATEGORIES.map((category) => (
                    <button key={category.name} type="button" className={`pk-faq-category-tab ${faqCategory === category.name && !faqSearch.trim() ? 'active' : ''}`} onClick={() => { setFaqCategory(category.name); setFaqSearch(''); }}>
                      {category.name}<span className="pk-faq-count">{category.questions.length}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <select className="pk-faq-category-select" value={faqCategory} onChange={(event) => { setFaqCategory(event.target.value); setFaqSearch(''); }} aria-label="Choose a question category">
                  {FAQ_CATEGORIES.map((category) => <option key={category.name} value={category.name}>{category.name} ({category.questions.length})</option>)}
                </select>
              )}

              <div className="pk-faq-questions">
                {visibleFaqs.length ? visibleFaqs.map((faq) => {
                  const isOpen = openFaqs.has(faq.id);
                  return (
                    <article key={faq.id} className={`pk-faq-card ${isOpen ? 'is-open' : ''}`}>
                      <button type="button" className="pk-faq-btn" onClick={() => toggleFaq(faq.id)} aria-expanded={isOpen}>
                        <span>{faq.q}</span>
                        <span className={`pk-faq-chevron ${isOpen ? 'open' : ''}`} aria-hidden="true"><span className="pk-faq-arrow">↗</span></span>
                      </button>
                      <div className={`pk-faq-answer-wrap ${isOpen ? 'is-open' : ''}`} aria-hidden={!isOpen}>
                        <div><div className="pk-faq-answer">{faq.a}</div></div>
                      </div>
                    </article>
                  );
                }) : <p className="pk-faq-empty">No matching questions. Try another search.</p>}
              </div>

              <div className="pk-faq-end">
                <span>Still have a question?</span>
              </div>
            </section>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PILLAR 2: FACILITYKART VIEW                                               */}
        {/* ========================================================================= */}
        {activePillar === 'FacilityKart' && (
          <div id="facilitykart-section" className="scroll-mt-24">
            <div className="pk-section-head">
              <div>
                <div className="pk-tag-row">
                  <span className="pk-tag-green">FacilityKart</span>
                  {isRestricted && (
                    <span style={{
                      background: isBlocked ? '#fee2e2' : '#fef3c7',
                      color: isBlocked ? '#991b1b' : '#92400e',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      border: `1px solid ${isBlocked ? '#fca5a5' : '#fde68a'}`,
                      marginLeft: '8px'
                    }}>
                      {isBlocked ? '⛔ Services Blocked' : '⚠️ Services Suspended'}
                    </span>
                  )}
                </div>
                <h2 className="pk-section-title">Everyday Home Services, On-Demand</h2>
                <p className="pk-section-desc">
                  Background-verified professionals for PointKey tenants and homeowners.
                </p>
              </div>

              <button
                type="button"
                className="pk-view-all-btn"
                onClick={() => setActivePillar('SearchKart')}
              >
                <span>← Back to SearchKart Homes</span>
              </button>
            </div>

            {isRestricted && (
              <div style={{
                marginBottom: '24px',
                padding: '16px 20px',
                borderRadius: '16px',
                background: isBlocked ? '#fef2f2' : '#fffbeb',
                border: `2px solid ${isBlocked ? '#ef4444' : '#f59e0b'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.06)'
              }}>
                <span style={{ fontSize: '28px', lineHeight: 1 }}>{isBlocked ? '⛔' : '⚠️'}</span>
                <div>
                  <strong style={{ fontSize: '15px', color: isBlocked ? '#991b1b' : '#92400e', display: 'block' }}>
                    {isBlocked ? 'FacilityKart Services Permanently Blocked (Strike 2)' : 'FacilityKart Services Suspended (Strike 1)'}
                  </strong>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: isBlocked ? '#7f1d1d' : '#78350f', lineHeight: 1.5 }}>
                    {isBlocked
                      ? 'Due to repeated rule violations, all home repair, cleaning, shifting, and delivery service bookings are permanently terminated.'
                      : 'All service bookings are restricted while your account is suspended. Open the NestAI chatbot to submit an unblock appeal.'}
                  </p>
                </div>
              </div>
            )}

            <div className="pk-facility-grid">
              {/* HomeService */}
              <div className={`pk-facility-card ${isRestricted ? 'opacity-70' : ''}`}>
                <div className="pk-facility-icon-wrap" style={{ background: isRestricted ? '#f1f5f9' : '#fff7ed', color: isRestricted ? '#64748b' : '#ea580c' }}>
                  {isRestricted ? '🔒' : '🛠️'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                    HomeService <span style={{ fontSize: '12px', color: '#6b7280' }}>(Home &amp; Repair)</span>
                  </h3>
                  <span
                    style={{
                      background: isRestricted ? '#f1f5f9' : '#ffedd5',
                      color: isRestricted ? '#64748b' : '#ea580c',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                    }}
                  >
                    ₹249 Visit
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#6b7280', margin: '8px 0 0', flex: 1 }}>
                  Plumbing, electrical, appliance &amp; carpenter repairs with transparent upfront pricing.
                </p>
                <button
                  type="button"
                  disabled={isRestricted}
                  className="pk-book-service-btn"
                  style={{
                    background: isRestricted ? '#94a3b8' : '#ea580c',
                    cursor: isRestricted ? 'not-allowed' : 'pointer',
                    opacity: isRestricted ? 0.75 : 1
                  }}
                  onClick={() => {
                    if (handleRestrictedAction('HomeService booking')) return;
                    showToast('HomeService technician request booked successfully!');
                  }}
                >
                  {isRestricted ? '🔒 Booking Disabled' : 'Book HomeService'}
                </button>
              </div>

              {/* HouseKeeping */}
              <div className={`pk-facility-card ${isRestricted ? 'opacity-70' : ''}`}>
                <div className="pk-facility-icon-wrap" style={{ background: isRestricted ? '#f1f5f9' : '#f0fdf4', color: isRestricted ? '#64748b' : '#14532d' }}>
                  {isRestricted ? '🔒' : '🧹'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                    HouseKeeping <span style={{ fontSize: '12px', color: '#6b7280' }}>(Household Help)</span>
                  </h3>
                  <span
                    style={{
                      background: isRestricted ? '#f1f5f9' : '#dcfce7',
                      color: isRestricted ? '#64748b' : '#14532d',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                    }}
                  >
                    ₹1,499
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#6b7280', margin: '8px 0 0', flex: 1 }}>
                  Daily or deep home cleaning, dish &amp; laundry help, and move-in sanitization.
                </p>
                <button
                  type="button"
                  disabled={isRestricted}
                  className="pk-book-service-btn"
                  style={{
                    background: isRestricted ? '#94a3b8' : '#14532d',
                    cursor: isRestricted ? 'not-allowed' : 'pointer',
                    opacity: isRestricted ? 0.75 : 1
                  }}
                  onClick={() => {
                    if (handleRestrictedAction('HouseKeeping booking')) return;
                    showToast('HouseKeeping slot reserved successfully!');
                  }}
                >
                  {isRestricted ? '🔒 Booking Disabled' : 'Book HouseKeeping'}
                </button>
              </div>

              {/* DoorDrop */}
              <div className={`pk-facility-card ${isRestricted ? 'opacity-70' : ''}`}>
                <div className="pk-facility-icon-wrap" style={{ background: isRestricted ? '#f1f5f9' : '#eff6ff', color: isRestricted ? '#64748b' : '#1e3a8a' }}>
                  {isRestricted ? '🔒' : '📦'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                    DoorDrop <span style={{ fontSize: '12px', color: '#6b7280' }}>(Daily Deliveries)</span>
                  </h3>
                  <span
                    style={{
                      background: isRestricted ? '#f1f5f9' : '#dbeafe',
                      color: isRestricted ? '#64748b' : '#1e3a8a',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                    }}
                  >
                    From ₹49
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#6b7280', margin: '8px 0 0', flex: 1 }}>
                  Morning essentials, groceries, tiffins &amp; parcels delivered right to your doorstep.
                </p>
                <button
                  type="button"
                  disabled={isRestricted}
                  className="pk-book-service-btn"
                  style={{
                    background: isRestricted ? '#94a3b8' : '#1e3a8a',
                    cursor: isRestricted ? 'not-allowed' : 'pointer',
                    opacity: isRestricted ? 0.75 : 1
                  }}
                  onClick={() => {
                    if (handleRestrictedAction('DoorDrop delivery schedule')) return;
                    showToast('DoorDrop schedule activated for your address!');
                  }}
                >
                  {isRestricted ? '🔒 Delivery Disabled' : 'Schedule DoorDrop'}
                </button>
              </div>

              {/* GharSafar */}
              <div className={`pk-facility-card ${isRestricted ? 'opacity-70' : ''}`}>
                <div className="pk-facility-icon-wrap" style={{ background: isRestricted ? '#f1f5f9' : '#eff6ff', color: isRestricted ? '#64748b' : '#1e3a8a' }}>
                  {isRestricted ? '🔒' : '🚚'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                    GharSafar <span style={{ fontSize: '12px', color: '#6b7280' }}>(Shifting &amp; Pack)</span>
                  </h3>
                  <span
                    style={{
                      background: isRestricted ? '#f1f5f9' : '#dbeafe',
                      color: isRestricted ? '#64748b' : '#1e3a8a',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                    }}
                  >
                    From ₹2,999
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#6b7280', margin: '8px 0 0', flex: 1 }}>
                  Insured local shifting within city limits with multi-layer bubble &amp; carton packing.
                </p>
                <button
                  type="button"
                  disabled={isRestricted}
                  className="pk-book-service-btn"
                  style={{
                    background: isRestricted ? '#94a3b8' : '#1e3a8a',
                    cursor: isRestricted ? 'not-allowed' : 'pointer',
                    opacity: isRestricted ? 0.75 : 1
                  }}
                  onClick={() => {
                    if (handleRestrictedAction('GharSafar shifting quote')) return;
                    showToast('GharSafar shifting quote generated!');
                  }}
                >
                  {isRestricted ? '🔒 Shifting Disabled' : 'Get Shifting Quote'}
                </button>
              </div>

              {/* LifeLine */}
              <div className={`pk-facility-card ${isRestricted ? 'opacity-70' : ''}`} style={{ gridColumn: 'span 2' }}>
                <div className="pk-facility-icon-wrap" style={{ background: isRestricted ? '#f1f5f9' : '#fef2f2', color: isRestricted ? '#64748b' : '#b91c1c' }}>
                  {isRestricted ? '🔒' : '🚨'}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <h3 style={{ fontSize: '18px', fontWeight: 800, margin: 0 }}>
                    LifeLine <span style={{ fontSize: '12px', color: '#6b7280' }}>(Emergency Support)</span>
                  </h3>
                  <span
                    style={{
                      background: isRestricted ? '#f1f5f9' : '#fee2e2',
                      color: isRestricted ? '#64748b' : '#b91c1c',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '9999px',
                    }}
                  >
                    24/7 Priority
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#6b7280', margin: '8px 0 0', flex: 1 }}>
                  Round-the-clock urgent assistance for lockouts, power/water hazards, and local
                  emergency coordination.
                </p>
                <button
                  type="button"
                  disabled={isRestricted}
                  className="pk-book-service-btn"
                  style={{
                    background: isRestricted ? '#94a3b8' : '#ea580c',
                    maxWidth: '280px',
                    cursor: isRestricted ? 'not-allowed' : 'pointer',
                    opacity: isRestricted ? 0.75 : 1
                  }}
                  onClick={() => {
                    if (handleRestrictedAction('LifeLine Emergency Desk')) return;
                    showToast('LifeLine Emergency Desk notified! We are reaching out.');
                  }}
                >
                  {isRestricted ? '🔒 Support Disabled' : 'Activate LifeLine Support'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PILLAR 3: BUDGETKART VIEW                                                 */}
        {/* ========================================================================= */}
        {activePillar === 'BudgetKart' && (
          <div>
            <div className="pk-section-head">
              <div>
                <div className="pk-tag-row">
                  <span className="pk-tag-orange">BudgetKart</span>
                  {isRestricted && (
                    <span style={{
                      background: isBlocked ? '#fee2e2' : '#fef3c7',
                      color: isBlocked ? '#991b1b' : '#92400e',
                      fontSize: '11px',
                      fontWeight: 800,
                      padding: '3px 9px',
                      borderRadius: '9999px',
                      border: `1px solid ${isBlocked ? '#fca5a5' : '#fde68a'}`,
                      marginLeft: '8px'
                    }}>
                      {isBlocked ? '⛔ Expenses Blocked' : '⚠️ Expenses Suspended'}
                    </span>
                  )}
                </div>
                <h2 className="pk-section-title">Smart Rent, Deposit &amp; Utility Tracker</h2>
                <p className="pk-section-desc">
                  Track monthly living costs, split bills with flatmates, and download HRA rent receipts.
                </p>
              </div>

              <button
                type="button"
                className="pk-view-all-btn"
                onClick={() => setActivePillar('SearchKart')}
              >
                <span>← Back to SearchKart Homes</span>
              </button>
            </div>

            {isRestricted && (
              <div style={{
                marginBottom: '24px',
                padding: '16px 20px',
                borderRadius: '16px',
                background: isBlocked ? '#fef2f2' : '#fffbeb',
                border: `2px solid ${isBlocked ? '#ef4444' : '#f59e0b'}`,
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                boxShadow: '0 8px 24px rgba(0,0,0,0.06)'
              }}>
                <span style={{ fontSize: '28px', lineHeight: 1 }}>{isBlocked ? '⛔' : '⚠️'}</span>
                <div>
                  <strong style={{ fontSize: '15px', color: isBlocked ? '#991b1b' : '#92400e', display: 'block' }}>
                    {isBlocked ? 'BudgetKart Features Permanently Blocked (Strike 2)' : 'BudgetKart Features Suspended (Strike 1)'}
                  </strong>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: isBlocked ? '#7f1d1d' : '#78350f', lineHeight: 1.5 }}>
                    {isBlocked
                      ? 'Expense logging, flatmate split settlements, and HRA receipts are permanently disabled for blocked accounts.'
                      : 'Expense tracking, receipt downloads, and bill settlements are disabled while your account is suspended. Open NestAI to appeal.'}
                  </p>
                </div>
              </div>
            )}

            <div className="pk-budget-dashboard-grid">
              {/* Left Column: Monthly Living Budget Box */}
              <div className="pk-budget-summary-box">
                <span style={{ fontSize: '11px', fontWeight: 800, color: '#fed7aa', textTransform: 'uppercase' }}>
                  Monthly Living Budget
                </span>
                <div style={{ marginTop: '14px', display: 'flex', alignItems: 'baseline', gap: '8px' }}>
                  <span style={{ fontSize: '36px', fontWeight: 900 }}>
                    ₹{monthlyTrackedExpense.toLocaleString('en-IN')}
                  </span>
                  <span style={{ fontSize: '13px', color: '#94a3b8' }}>
                    / ₹{monthlyBudgetLimit.toLocaleString('en-IN')} limit
                  </span>
                </div>

                <div className="pk-progress-bar-shell" style={{ height: '12px', marginTop: '16px' }}>
                  <div
                    className="pk-progress-fill"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((monthlyTrackedExpense / monthlyBudgetLimit) * 100)
                      )}%`,
                    }}
                  />
                </div>

                <p style={{ fontSize: '12.5px', color: '#cbd5e1', lineHeight: 1.6, marginTop: '14px' }}>
                  {expenseLedger.length === 0
                    ? 'Track your monthly rent, electricity, Wi-Fi and living expenses here.'
                    : `Includes ${expenseLedger.map((e) => `${e.label} (₹${e.amount.toLocaleString('en-IN')})`).join(', ')}.`}
                </p>

                <div
                  style={{
                    marginTop: '24px',
                    paddingTop: '20px',
                    borderTop: '1px solid rgba(255,255,255,0.12)',
                  }}
                >
                  <h4 style={{ fontSize: '13px', fontWeight: 800, margin: '0 0 12px', color: '#fed7aa' }}>
                    Add Living Expense
                  </h4>
                  <form onSubmit={handleQuickAddExpense} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    <input
                      type="text"
                      placeholder={isRestricted ? '🔒 Expense tracking disabled' : 'Expense Name (e.g. Wi-Fi bill, Groceries)'}
                      className="pk-quick-input"
                      disabled={isRestricted}
                      style={{ opacity: isRestricted ? 0.6 : 1, cursor: isRestricted ? 'not-allowed' : 'text' }}
                      value={quickLabel}
                      onChange={(e) => setQuickLabel(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <input
                        type="number"
                        placeholder="Amount (₹)"
                        className="pk-quick-input"
                        style={{ flex: 1, opacity: isRestricted ? 0.6 : 1, cursor: isRestricted ? 'not-allowed' : 'text' }}
                        value={quickAmount}
                        disabled={isRestricted}
                        onChange={(e) => setQuickAmount(e.target.value)}
                      />
                      <button
                        type="submit"
                        disabled={isRestricted}
                        className="pk-quick-add-btn"
                        style={{
                          padding: '8px 20px',
                          opacity: isRestricted ? 0.6 : 1,
                          cursor: isRestricted ? 'not-allowed' : 'pointer',
                          background: isRestricted ? '#64748b' : undefined
                        }}
                      >
                        {isRestricted ? 'Locked' : '+ Add Expense'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>

              {/* Right Column: Quick Actions & Split Ledger */}
              <div className="pk-budget-ledger-box">
                <h3 style={{ fontSize: '18px', fontWeight: 900, color: '#111827', margin: '0 0 16px' }}>
                  Quick Actions &amp; Split Ledger
                </h3>

                <div className="pk-budget-actions-grid">
                  <div
                    style={{
                      background: '#FAF8F4',
                      border: '1px solid #EBE3D3',
                      borderRadius: '16px',
                      padding: '14px 16px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '10px',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      opacity: isRestricted ? 0.75 : 1
                    }}
                  >
                    <div>
                      <p style={{ fontSize: '13px', fontWeight: 800, color: '#1E3A8A', margin: 0 }}>
                        November Rent Receipt
                      </p>
                      <p style={{ fontSize: '11px', color: '#6b7280', margin: '2px 0 0' }}>
                        HRA Tax Exemption Ready
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isRestricted}
                      style={{
                        background: isRestricted ? '#94a3b8' : '#1E3A8A',
                        color: '#ffffff',
                        border: 0,
                        borderRadius: '10px',
                        padding: '8px 14px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: isRestricted ? 'not-allowed' : 'pointer',
                        opacity: isRestricted ? 0.75 : 1
                      }}
                      onClick={() => {
                        if (handleRestrictedAction('HRA Rent Receipt download')) return;
                        showToast('HRA Rent Receipt PDF downloaded successfully!');
                      }}
                    >
                      {isRestricted ? '🔒 Locked' : 'Download'}
                    </button>
                  </div>

                  <div
                    style={{
                      background: '#FAF8F4',
                      border: '1px solid #EBE3D3',
                      borderRadius: '16px',
                      padding: '14px 16px',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '10px',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      opacity: isRestricted ? 0.75 : 1
                    }}
                  >
                    <div>
                      <p style={{ fontSize: '13px', fontWeight: 800, color: '#14532D', margin: 0 }}>
                        Flatmate Utility Split
                      </p>
                      <p style={{ fontSize: '11px', color: '#6b7280', margin: '2px 0 0' }}>
                        2 roommates settled • 0 pending
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={isRestricted}
                      style={{
                        background: isRestricted ? '#94a3b8' : '#14532D',
                        color: '#ffffff',
                        border: 0,
                        borderRadius: '10px',
                        padding: '8px 14px',
                        fontSize: '12px',
                        fontWeight: 700,
                        cursor: isRestricted ? 'not-allowed' : 'pointer',
                        opacity: isRestricted ? 0.75 : 1
                      }}
                      onClick={() => {
                        if (handleRestrictedAction('Flatmate bill split')) return;
                        showToast('All flatmate dues are settled for this cycle!');
                      }}
                    >
                      {isRestricted ? '🔒 Locked' : 'View Split'}
                    </button>
                  </div>
                </div>

                {/* Ledger Items */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '0 0 12px' }}>
                  <h4 style={{ fontSize: '14px', fontWeight: 800, color: '#111827', margin: 0 }}>
                    Tracked Entries Ledger
                  </h4>
                  {expenseLedger.length > 0 && (
                    <button
                      type="button"
                      disabled={isRestricted}
                      style={{
                        background: 'transparent',
                        border: 0,
                        color: isRestricted ? '#94a3b8' : '#b91c1c',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        cursor: isRestricted ? 'not-allowed' : 'pointer',
                      }}
                      onClick={() => {
                        if (handleRestrictedAction('Clearing tracked expenses')) return;
                        setExpenseLedger([]);
                        try {
                          localStorage.setItem('prent_tracked_expenses', JSON.stringify([]));
                        } catch { }
                        showToast('Cleared all tracked entries');
                      }}
                    >
                      Clear All
                    </button>
                  )}
                </div>

                {expenseLedger.length === 0 ? (
                  <div
                    style={{
                      textAlign: 'center',
                      padding: '36px 16px',
                      background: '#FAF8F4',
                      borderRadius: '16px',
                      border: '1.5px dashed #d8cba9',
                    }}
                  >
                    <span style={{ fontSize: '28px', display: 'block', marginBottom: '8px' }}>🧾</span>
                    <p style={{ margin: 0, fontSize: '13.5px', fontWeight: 800, color: '#111827' }}>
                      No tracked entries yet
                    </p>
                    <p style={{ margin: '4px 0 0', fontSize: '11.5px', color: '#6b7280' }}>
                      Add your monthly rent or bills using the "Add Living Expense" form on the left.
                    </p>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {expenseLedger.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '12px 14px',
                          background: '#FAF8F4',
                          borderRadius: '12px',
                          border: '1px solid #EBE3D3',
                        }}
                      >
                        <div>
                          <b style={{ fontSize: '13px', color: '#111827', display: 'block' }}>{item.label}</b>
                          <span style={{ fontSize: '11px', color: '#6b7280' }}>
                            {item.category} • {item.date}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '14.5px', fontWeight: 900, color: '#1E3A8A' }}>
                            ₹{item.amount.toLocaleString('en-IN')}
                          </span>
                          <button
                            type="button"
                            title="Remove entry"
                            onClick={() => handleRemoveExpense(item.id)}
                            style={{
                              background: '#f3f4f6',
                              border: 0,
                              borderRadius: '50%',
                              width: '22px',
                              height: '22px',
                              display: 'grid',
                              placeItems: 'center',
                              fontSize: '11px',
                              color: '#6b7280',
                              cursor: 'pointer',
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* FOOTER */}
      <footer className="pk-footer-root">
        <div className="pk-footer-inner">
          <div className="pk-footer-brand">
            <div className="pk-footer-logo">
              <img className="pk-footer-logo-mark" src="/assets/images/pointkey-brand-logo.png" alt="PointKey" />
              <div className="pk-footer-brand-name">Point<span>Key</span></div>
            </div>
            <div className="pk-footer-tag">FIND DIRECT · LIVE EASY</div>
            <p className="pk-footer-intro">Rooms, Flats, PGs &amp; Messes with zero brokerage — plus everything you need after moving in, rental facilities and accounting, all in one place.</p>
          </div>

          <div className="pk-footer-feature-grid">
            {[
              { Icon: Percent, title: 'Zero Brokerage', copy: 'No broker commission to pay' },
              { Icon: UserRound, title: 'Direct from Owners', copy: 'Talk to owners, no middleman' },
              { Icon: Home, title: 'Rooms, Flats, PGs & Messes', copy: 'Everything in one search' },
              { Icon: BadgeCheck, title: 'After Move-in Support', copy: 'Services & accounting in one place' },
            ].map(({ Icon, title, copy }) => (
              <div className="pk-footer-feature" key={title}>
                <span className="pk-footer-feature-icon"><Icon size={26} strokeWidth={2.2} /></span>
                <span><span className="pk-footer-feature-title">{title}</span><span className="pk-footer-feature-copy">{copy}</span></span>
              </div>
            ))}
          </div>

          <section className="pk-footer-section">
            <h3 className="pk-footer-eyebrow">Our Services</h3>
            <div className="pk-footer-services">
              {[
                { title: 'Delivery Essentials', links: ['Water Jar & Milk Delivery', 'Food & Tiffin Home Delivery', 'Newspaper Home Delivery', 'Laundry & Ironing'] },
                { title: 'Your House Our Services', links: ['Cleaning & Domestic Help', 'Repair & Maintenance', 'Installation & Home Improvement', 'Safety & Security (Emergency)'] },
                { title: 'Moving & Relocation', links: ['Packers & Movers', 'Local Shifting', 'Loading & Unloading', 'Mini Truck Booking'] },
                { title: 'Lifestyle', links: ['Flatmate Search', 'Fitness & Wellness'] },
              ].map((group) => (
                <div key={group.title}>
                  <h4 className="pk-footer-title">{group.title}</h4>
                  <ul className="pk-footer-list">
                    {group.links.map((label) => <li key={label}><button type="button" onClick={() => setActivePillar('FacilityKart')}>{label}</button></li>)}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          <section className="pk-footer-section">
            <h3 className="pk-footer-eyebrow">Popular Locations in {selectedCity || 'Kolkata'}</h3>
            <div className="pk-footer-locations">
              {['Salt Lake', 'New Town', 'Rajarhat', 'Dum Dum', 'Baguiati', 'Lake Town', 'Shyambazar', 'Baranagar', 'Behala', 'Jadavpur', 'Garia', 'Tollygunge', 'Ballygunge', 'Park Street', 'Kasba', 'Santoshpur', 'Sonarpur', 'Howrah', 'Barasat', 'Barrackpore'].map((area) => (
                <button key={area} type="button" className="pk-footer-location" onClick={() => { setSelectedCity(area); setSelectedSearchAreas([]); scrollToListings(); }}>{area}</button>
              ))}
              <button type="button" className="pk-footer-location" style={{ color: '#f99b22' }} onClick={() => showToast('Choose a city from the location selector to explore more areas.')}>View all locations →</button>
            </div>
          </section>

          <div className="pk-footer-grid">
            <div>
              <h4 className="pk-footer-column-title">Explore</h4>
              <ul className="pk-footer-list">
                <li><button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Home</button></li>
                <li><button type="button" onClick={() => { setSelectedCategory('Rooms'); scrollToListings(); }}>Find Rooms</button></li>
                <li><button type="button" onClick={() => { setSelectedCategory('Flats'); scrollToListings(); }}>Find Flats</button></li>
                <li><button type="button" onClick={() => { setSelectedCategory('PG'); scrollToListings(); }}>Find PGs</button></li>
                <li><button type="button" onClick={() => { setSelectedCategory('Mess'); scrollToListings(); }}>Find Messes</button></li>
                <li><button type="button" onClick={() => showToast('Use Post Property in the top navigation to list your home.')}>Post Property (Free)</button></li>
              </ul>
            </div>
            <div>
              <h4 className="pk-footer-column-title">For You</h4>
              <ul className="pk-footer-list">
                <li><button type="button" onClick={() => user ? navigate('/tenant/profile') : openAuthModal?.('input', 'tenant', 'Please log in to view your tenant profile.')}>For Tenants</button></li>
                <li><button type="button" onClick={() => user ? showToast('Open Post Property or My Properties from the top bar.') : openAuthModal?.('input', 'owner', 'Please log in or sign up as an Owner.')}>For Owners</button></li>
                <li><button type="button" onClick={() => showToast('Builder tools are available from your account dashboard.')}>For Builders</button></li>
                <li><button type="button" onClick={() => setActivePillar('FacilityKart')}>For Facilities</button></li>
                <li><button type="button" onClick={() => setActivePillar('BudgetKart')}>For Locker</button></li>
                <li><button type="button" onClick={() => showToast('NestAI Assistant is ready at bottom right!')}>Ask NestAI</button></li>
              </ul>
            </div>
            <div>
              <h4 className="pk-footer-column-title">Help &amp; Support</h4>
              <ul className="pk-footer-list">
                <li><button type="button" onClick={() => document.getElementById('rentFaqSection')?.scrollIntoView({ behavior: 'smooth' })}>Rental FAQs</button></li>
                <li><button type="button" onClick={() => showToast('Help Center is ready to assist you.')}>Help Center</button></li>
                <li><button type="button" onClick={() => showToast('Use Report scam / incorrect details on a property page to report a listing.')}>Report a Listing</button></li>
                <li><button type="button" onClick={() => showToast('Privacy Policy opened')}>Privacy Policy</button></li>
                <li><button type="button" onClick={() => showToast('Rental Terms opened')}>Terms &amp; Conditions</button></li>
                <li><button type="button" onClick={() => showToast('Support desk online. Reach us at your-email@example.com.')}>Contact Us</button></li>
              </ul>
            </div>
            <div>
              <h4 className="pk-footer-column-title">Connect With Us</h4>
              <p className="pk-footer-contact">Email: your-email@example.com</p>
              <p className="pk-footer-contact">Phone: +91 00000 00000</p>
              <p className="pk-footer-contact">Kolkata, West Bengal</p>
              <div className="pk-footer-socials">
                <button type="button" className="pk-footer-social" aria-label="Facebook" onClick={() => showToast('Follow PointKey on Facebook.')}><Facebook size={17} fill="currentColor" /></button>
                <button type="button" className="pk-footer-social" aria-label="Instagram" onClick={() => showToast('Follow PointKey on Instagram.')}><Instagram size={17} /></button>
                <button type="button" className="pk-footer-social" aria-label="YouTube" onClick={() => showToast('Watch PointKey on YouTube.')}><Youtube size={17} /></button>
              </div>
            </div>
            <div>
              <h4 className="pk-footer-column-title">Newsletter Signup</h4>
              <p className="pk-footer-contact">Get new Rooms, Flats and PG listings in your area, plus useful renting tips.</p>
              <p className="pk-footer-contact" style={{ marginTop: '10px' }}>No spam — only updates you will actually use.</p>
              <form className="pk-footer-newsletter" onSubmit={(event) => { event.preventDefault(); showToast('Thanks for subscribing to PointKey updates!'); event.currentTarget.reset(); }}>
                <input type="email" name="email" placeholder="Enter your email" aria-label="Email address for newsletter" required />
                <button type="submit">Subscribe</button>
              </form>
            </div>
          </div>

          <div className="pk-footer-bottom">
            <button type="button" className="pk-footer-back-top" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}><ArrowUp size={16} /> Back to top</button>
            <p>© 2026 PointKey. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* ========================================================================= */}
      {/* NEW PROTOTYPE MODALS                                                      */}
      {/* ========================================================================= */}
      <ContactOwnerModal
        isOpen={isContactModalOpen}
        property={selectedContactProp}
        onClose={() => setIsContactModalOpen(false)}
        onScheduled={(p, d, s) =>
          showToast(`Direct visit requested for ${p.title} on ${d} (${s})!`)
        }
      />

      <VerificationModal
        isOpen={isVerificationModalOpen}
        onClose={() => setIsVerificationModalOpen(false)}
      />

      <ServiceDrawer
        isOpen={isServiceDrawerOpen}
        onClose={() => setIsServiceDrawerOpen(false)}
        onCartCountChange={() => window.dispatchEvent(new Event('prent_cart_updated'))}
        onBrowseServices={() => {
          setIsServiceDrawerOpen(false);
          window.setTimeout(() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
        }}
      />

      {/* NON-BLOCKING TOAST NOTIFICATION */}
      {toastVisible && (
        <div className="pk-toast-banner">
          <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#EA580C' }} />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* MOBILE BOTTOM NAVIGATION DOCK */}
      <BottomNav />
    </div>
  );
}
