import { useState, useRef, useEffect, useCallback, lazy, Suspense } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { AlertTriangle, AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { getSocket } from '../../services/socket';
import { subscribeRealtime } from '../../services/realtimeSync';
import {
  preloadPostPropertyModal,
  preloadMyPropertiesModal,
  preloadOwnerVisitRequestsModal,
  preloadTenantBookedModal,
  preloadTenantActivityModal,
  preloadServiceDrawer,
  warmProfileMenuAssets,
} from '../../utils/routePreloaders';
const PostPropertyModal = lazy(preloadPostPropertyModal);
const MyPropertiesModal = lazy(preloadMyPropertiesModal);
const OwnerVisitRequestsModal = lazy(preloadOwnerVisitRequestsModal);
const TenantBookedPropertiesModal = lazy(preloadTenantBookedModal);
const TenantActivityPropertiesModal = lazy(preloadTenantActivityModal);
const ServiceDrawer = lazy(preloadServiceDrawer);

function getRecentLocationsStorageKey(currentUser) {
  const uid = currentUser?.id || (currentUser?.email ? currentUser.email.toLowerCase().trim() : null);
  return uid ? `prent_recent_locations_${uid}` : 'prent_recent_locations_guest';
}

const CITY_AREAS = {
  Kolkata: ['Salt Lake', 'New Town', 'Jadavpur', 'Garia', 'Tollygunge', 'Ballygunge', 'Behala', 'Howrah', 'Rajpur Sonarpur'],
  Mumbai: ['Thane', 'Navi Mumbai', 'Andheri', 'Borivali', 'Dadar', 'Powai', 'Bandra', 'Kalyan'],
  Delhi: ['Noida', 'Gurgaon', 'Ghaziabad', 'Faridabad', 'Dwarka', 'Rohini', 'Saket'],
  'New Delhi': ['Noida', 'Gurgaon', 'Ghaziabad', 'Faridabad', 'Dwarka', 'Rohini', 'Saket'],
  Bengaluru: ['Whitefield', 'Electronic City', 'Indiranagar', 'Marathahalli', 'Hebbal', 'Yelahanka'],
  Bangalore: ['Whitefield', 'Electronic City', 'Indiranagar', 'Marathahalli', 'Hebbal', 'Yelahanka'],
  Hyderabad: ['Gachibowli', 'Madhapur', 'Kukatpally', 'Miyapur', 'Kondapur', 'Secunderabad'],
  Chennai: ['Tambaram', 'Velachery', 'Porur', 'Anna Nagar', 'OMR', 'Chromepet'],
  Pune: ['Hinjawadi', 'Wakad', 'Kothrud', 'Hadapsar', 'Baner', 'Pimpri-Chinchwad'],
  Ahmedabad: ['Gandhinagar', 'Bopal', 'Maninagar', 'Satellite', 'Thaltej'],
  Gurgaon: ['Sohna Road', 'Golf Course Road', 'Dwarka Expressway', 'Manesar', 'Sector 56'],
  Jaipur: ['Vaishali Nagar', 'Mansarovar', 'Jagatpura', 'Malviya Nagar', 'Sanganer'],
  Lucknow: ['Gomti Nagar', 'Aliganj', 'Indira Nagar', 'Hazratganj', 'Sushant Golf City'],
  Indore: ['Vijay Nagar', 'Rau', 'Bhawarkua', 'Palasia', 'Rajendra Nagar'],
  Noida: ['Greater Noida', 'Ghaziabad', 'Indirapuram', 'Sector 62', 'Sector 137'],
  'Navi Mumbai': ['Vashi', 'Nerul', 'Belapur', 'Kharghar', 'Panvel'],
  Thane: ['Mulund', 'Mira Road', 'Kalyan', 'Dombivli', 'Ghodbunder Road'],
  Bhubaneswar: ['Patia', 'Jayadev Vihar', 'Saheed Nagar', 'Khandagiri', 'Old Town'],
  Guwahati: ['Dispur', 'Six Mile', 'Paltan Bazaar', 'Zoo Road', 'Lokhra'],
  Agra: ['Sikandra', 'Tajganj', 'Dayal Bagh', 'Kamla Nagar'],
  Bhopal: ['MP Nagar', 'Kolar Road', 'Arera Colony', 'Bawadiya Kalan'],
  Chandigarh: ['Mohali', 'Panchkula', 'Zirakpur', 'Manimajra'],
  Coimbatore: ['Peelamedu', 'Gandhipuram', 'Saravanampatti', 'RS Puram'],
  Dehradun: ['Rajpur Road', 'Clement Town', 'Prem Nagar', 'Sahastradhara Road'],
  Faridabad: ['NIT', 'Greater Faridabad', 'Ballabgarh', 'Sector 15'],
  Ghaziabad: ['Indirapuram', 'Vaishali', 'Raj Nagar Extension', 'Crossings Republik'],
  Kochi: ['Edappally', 'Kakkanad', 'Aluva', 'Fort Kochi'],
  Ludhiana: ['Sarabha Nagar', 'Model Town', 'Ferozepur Road', 'Dugri'],
  Mysore: ['Vijayanagar', 'Hebbal', 'Saraswathipuram', 'Jayalakshmipuram'],
  Nagpur: ['Dharampeth', 'Manish Nagar', 'Hingna', 'Wardha Road'],
  Nashik: ['College Road', 'Gangapur Road', 'Indira Nagar', 'Panchavati'],
  Patna: ['Kankarbagh', 'Danapur', 'Boring Road', 'Phulwari Sharif'],
  Raipur: ['Shankar Nagar', 'Telibandha', 'Avanti Vihar', 'Naya Raipur'],
  Ranchi: ['Harmu', 'Morabadi', 'Lalpur', 'Kanke Road'],
  Siliguri: ['Sevoke Road', 'Matigara', 'Hill Cart Road', 'Pradhan Nagar'],
  Surat: ['Adajan', 'Vesu', 'Piplod', 'Varachha'],
  Vadodara: ['Alkapuri', 'Manjalpur', 'Gotri', 'Vasna-Bhayli'],
  Varanasi: ['Lanka', 'Sigra', 'Bhelupur', 'Ramnagar'],
  Vijayawada: ['Benz Circle', 'Patamata', 'Poranki', 'Gannavaram'],
};

const POPULAR_CITIES = ['Ahmedabad', 'Bangalore', 'Chennai', 'Gurgaon', 'Hyderabad', 'Indore', 'Jaipur', 'Kolkata', 'Lucknow', 'Mumbai', 'Navi Mumbai', 'New Delhi', 'Noida', 'Pune', 'Thane', 'Bhubaneswar', 'Guwahati'];
const OTHER_CITIES = ['Agra', 'Aurangabad', 'Bhiwandi', 'Bhopal', 'Chandigarh', 'Coimbatore', 'Dehradun', 'Faridabad', 'Ghaziabad', 'Goa', 'Gorakhpur', 'Jabalpur', 'Jodhpur', 'Kanpur', 'Kochi', 'Ludhiana', 'Mysore', 'Nagpur', 'Nashik', 'Patna', 'Raipur', 'Ranchi', 'Salem', 'Shimla', 'Siliguri', 'Surat', 'Thiruvananthapuram', 'Vadodara', 'Varanasi', 'Vijayawada'];

function getNotificationVisual(notification) {
  const type = String(notification?.type || '').toUpperCase();
  if (/BLOCK|FAIL|ERROR|REJECT/.test(type)) {
    return { label: 'Error', Icon: AlertCircle, color: '#c24145', surface: '#fff0ef', border: '#f6d1ce' };
  }
  if (/SUSPEND|STRIKE|WARN|DELETE|REMOV/.test(type)) {
    return { label: 'Warning', Icon: AlertTriangle, color: '#b7791f', surface: '#fff8e8', border: '#f2e2b8' };
  }
  if (/VERIF|SUCCESS|RESTOR|APPROV|BOOK|PAYMENT/.test(type)) {
    return { label: 'Success', Icon: CheckCircle2, color: '#21875a', surface: '#edf9f1', border: '#ccebd7' };
  }
  return { label: 'Information', Icon: Info, color: '#398da4', surface: '#edf8fb', border: '#cfe9ef' };
}

export default function Navbar({
  onSelectLocation,
  onOpenServices,
  onOpenExpenses,
  activePillar = 'SearchKart',
  onSwitchPillar,
  selectedLocation,
  availableProperties = [],
  transparent = false,
}) {
  const { user, logout, openAuthModal } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isHomeRoute = location?.pathname === '/' || location?.pathname === '/tenant' || location?.pathname === '';
  const isCurrentlyTransparent = (transparent || isHomeRoute) && !isScrolled;

  // Location selector state
  const [locationOpen, setLocationOpen] = useState(false);
  const manualLocationSelection = useRef(false);
  const [selectedLocationName, setSelectedLocationName] = useState(() => {
    try {
      const saved = localStorage.getItem('prent_selected_location');
      return saved && !['All', 'All Cities', 'All Locations'].includes(saved) ? saved : 'Kolkata';
    } catch {
      return 'Kolkata';
    }
  });

  useEffect(() => {
    if (selectedLocation) setSelectedLocationName(selectedLocation);
  }, [selectedLocation]);

  // Modals & Drawers state
  const [showPostPropertyModal, setShowPostPropertyModal] = useState(false);
  const [showMyPropertiesModal, setShowMyPropertiesModal] = useState(false);
  const [myPropertiesView, setMyPropertiesView] = useState('ALL');
  const [showVisitRequestsModal, setShowVisitRequestsModal] = useState(false);
  const [showBookedPropertiesModal, setShowBookedPropertiesModal] = useState(false);

  // Detect whether the current user has posted a property or is an owner/builder
  const belongsToCurrentUser = (property) => Boolean(
    (user?.id && String(property?.owner_id || property?.ownerId || '') === String(user.id)) ||
    (user?.email && String(property?.owner_email || '').toLowerCase() === String(user.email).toLowerCase()) ||
    (user?.phone && String(property?.owner_phone || property?.phone || '').replace(/\D/g, '') === String(user.phone).replace(/\D/g, ''))
  );
  const [hasPostedProps, setHasPostedProps] = useState(() => {
    try {
      const list = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
      return Array.isArray(list) && list.some(belongsToCurrentUser);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const handlePropsSync = () => {
      try {
        const list = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
        setHasPostedProps(Array.isArray(list) && list.some(belongsToCurrentUser));
      } catch {
        setHasPostedProps(false);
      }
    };
    window.addEventListener('prent_user_updated', handlePropsSync);
    window.addEventListener('prent_new_pending_property', handlePropsSync);
    window.addEventListener('storage', handlePropsSync);
    return () => {
      window.removeEventListener('prent_user_updated', handlePropsSync);
      window.removeEventListener('prent_new_pending_property', handlePropsSync);
      window.removeEventListener('storage', handlePropsSync);
    };
  }, [user?.id, user?.email, user?.phone]);

  useEffect(() => {
    if (!user?.id) return undefined;
    const warm = () => warmProfileMenuAssets();
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(warm, { timeout: 1500 });
      return () => window.cancelIdleCallback(id);
    }
    const timer = window.setTimeout(warm, 600);
    return () => window.clearTimeout(timer);
  }, [user?.id]);

  const isOwnerOrHasPosted = Boolean(
    (user?.role || '').toUpperCase() === 'OWNER' ||
    (user?.role || '').toUpperCase().includes('OWNER') ||
    (user?.role || '').toUpperCase().includes('BUILDER') ||
    user?.is_owner ||
    hasPostedProps
  );
  const isOwnerOrBuilder = Boolean(
    ['OWNER', 'BUILDER', 'TENANT+OWNER', 'TENANT+BUILDER'].includes((user?.role || '').toUpperCase()) ||
    user?.is_owner ||
    hasPostedProps
  );
  const [showServiceDrawer, setShowServiceDrawer] = useState(false);
  const [serviceCartCount, setServiceCartCount] = useState(() => {
    try {
      const cart = JSON.parse(localStorage.getItem('prent_service_cart') || '{}');
      return Object.values(cart).reduce((a, b) => a + Number(b || 0), 0);
    } catch {
      return 0;
    }
  });

  // Dropdowns & Menu state
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileActivityOpen, setProfileActivityOpen] = useState(false);
  const [activityModalMode, setActivityModalMode] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeModal, setActiveModal] = useState(null); // 'addressBook' | 'payments' | 'refunds' | 'history' | 'support'
  const [activeMega, setActiveMega] = useState(null);
  const megaCloseTimerRef = useRef(null);

  const openMegaMenu = (key) => {
    if (megaCloseTimerRef.current) clearTimeout(megaCloseTimerRef.current);
    setActiveMega(key);
  };

  const handleOwnerFeatureAction = (actionFn, loginRole, loginMsg) => {
    if (!user) {
      openAuthModal?.('input', loginRole, loginMsg);
      return;
    }
    if (!isOwnerOrHasPosted) {
      onSwitchPillar?.('SearchKart');
      navigate('/');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    actionFn();
  };

  const scheduleCloseMegaMenu = () => {
    if (megaCloseTimerRef.current) clearTimeout(megaCloseTimerRef.current);
    megaCloseTimerRef.current = setTimeout(() => {
      setActiveMega(null);
    }, 160);
  };

  const closeMegaMenuImmediately = () => {
    if (megaCloseTimerRef.current) clearTimeout(megaCloseTimerRef.current);
    setActiveMega(null);
  };

  useEffect(() => () => {
    if (megaCloseTimerRef.current) clearTimeout(megaCloseTimerRef.current);
  }, []);

  // Notifications
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Sync service bag count on custom event or storage change
  useEffect(() => {
    const handleCartSync = () => {
      try {
        const cart = JSON.parse(localStorage.getItem('prent_service_cart') || '{}');
        setServiceCartCount(Object.values(cart).reduce((a, b) => a + Number(b || 0), 0));
      } catch { }
    };
    window.addEventListener('prent_cart_updated', handleCartSync);
    window.addEventListener('storage', handleCartSync);
    return () => {
      window.removeEventListener('prent_cart_updated', handleCartSync);
      window.removeEventListener('storage', handleCartSync);
    };
  }, []);

  // Protected actions: Prompt login/signup if user is not logged in
  const handleProtectedPostProperty = () => {
    if (!user) {
      openAuthModal?.('input', 'owner', 'Please log in or sign up to post a property for free.');
      return;
    }
    if (user?.account_status === 'BLOCKED') {
      alert(`⛔ Account Blocked (Strike 2): You cannot post properties.\nReason: "${user.block_reason || 'Rule violation'}"`);
      return;
    }
    if (user?.account_status === 'SUSPENDED') {
      alert(`⚠️ Account Suspended (Strike 1): Property listing is disabled.\nReason: "${user.block_reason || 'Rule violation'}". Open NestAI to submit an unblock appeal.`);
      return;
    }
    setShowPostPropertyModal(true);
  };

  const handleProtectedServices = () => {
    if (!user) {
      openAuthModal?.('input', 'tenant', 'Please log in or sign up to view and book doorstep home services.');
      return;
    }
    setShowServiceDrawer(true);
  };

  const handleGoToFacilities = () => {
    onSwitchPillar?.('SearchKart');
    window.setTimeout(() => {
      document.getElementById('services')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleGoToLocker = () => {
    onSwitchPillar?.('SearchKart');
    window.setTimeout(() => {
      document.getElementById('locker')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleProtectedLocker = () => {
    if (!user) {
      openAuthModal?.('input', 'tenant', 'Please log in or sign up to access PointKey Locker & Financial services.');
      return;
    }
    onOpenExpenses?.();
    onSwitchPillar?.('BudgetKart');
  };

  const locationRef = useRef(null);
  const notifyRef = useRef(null);
  const profileRef = useRef(null);

  // Load notifications from API / socket
  const loadNotifications = useCallback(async () => {
    let combined = [];
    const isAdmin = user?.role === 'ADMIN';

    // ১. ইউজার-স্পেসিফিক লোকাল নোটিফিকেশন লোড করা
    try {
      if (isAdmin) {
        localStorage.removeItem('prent_user_notifications');
        const adminNotifs = JSON.parse(localStorage.getItem('prent_admin_notifications') || '[]');
        if (Array.isArray(adminNotifs)) combined = [...adminNotifs];

        // এডমিনের জন্য পেন্ডিং প্রপার্টির ভেরিফিকেশন অ্যালার্ট স্বয়ংক্রিয়ভাবে নোটিফিকেশনে সিঙ্ক করা
        const pendingProps = JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]');
        if (Array.isArray(pendingProps)) {
          pendingProps.forEach((pp) => {
            if (pp?.id && !combined.some((n) => n.property_id === pp.id || n.id?.includes(pp.id))) {
              combined.push({
                id: `notif-prop-${pp.id}`,
                type: 'NEW_PROPERTY_SUBMITTED',
                title: '🏠 Property Verification Pending',
                message: `"${pp.title}" (${pp.property_code || 'PROP'}) awaits admin verification.`,
                property_id: pp.id,
                created_at: pp.created_at || new Date().toISOString(),
                is_read: false,
              });
            }
          });
        }
      } else {
        const userKey = user?.id ? `prent_user_notifications_${user.id}` : null;
        if (userKey) {
          const localNotifs = JSON.parse(localStorage.getItem(userKey) || '[]');
          if (Array.isArray(localNotifs)) combined = [...localNotifs];
        }
      }
    } catch { }

    const token = localStorage.getItem('prent_token');
    if (token) {
      try {
        const res = await api.get('/auth/notifications').catch(() => api.get('/notifications'));
        const apiNotifs = res.data?.notifications || [];
        if (Array.isArray(apiNotifs)) {
          const existingIds = new Set(combined.map((n) => n.id));
          for (const an of apiNotifs) {
            if (!existingIds.has(an.id)) {
              combined.push(an);
              existingIds.add(an.id);
            }
          }
        }
      } catch { }
    }

    // ২. এডমিনের কাছে যেন কোনোভাবেই টেন্যান্ট/ওনারের পেনাল্টি নোটিফিকেশন না আসে
    if (isAdmin) {
      const userPenaltyTypes = [
        'ACCOUNT_BLOCKED',
        'ACCOUNT_SUSPENDED',
        'ACCOUNT_RESTORED',
        'APPEAL_APPROVED',
        'APPEAL_REJECTED',
        'PROPERTY_VERIFIED',
        'PROPERTY_REJECTED',
        'PROPERTY_UNDER_REVIEW',
      ];
      combined = combined.filter((n) => !userPenaltyTypes.includes(n.type));
    } else {
      // সাধারণ ব্যবহারকারী (TENANT / OWNER) হলে তার নিজস্ব নোটিফিকেশন ফিল্টার
      if (user?.id) {
        combined = combined.filter((n) => !n.user_id || n.user_id === user.id);
      }
      // ইউজার বর্তমানে SUSPENDED বা BLOCKED থাকলে নোটিফিকেশন তালিকায় বাধ্যতামূলক সতর্কতা ইনজেক্ট করা হবে
      if (user?.account_status === 'BLOCKED' || user?.account_status === 'SUSPENDED') {
        const isBlockedUser = user.account_status === 'BLOCKED';
        const hasAlert = combined.some((n) => n.type?.includes(isBlockedUser ? 'BLOCK' : 'SUSPEND'));
        if (!hasAlert) {
          combined.unshift({
            id: `alert-status-${Date.now()}`,
            type: isBlockedUser ? 'ACCOUNT_BLOCKED' : 'ACCOUNT_SUSPENDED',
            title: isBlockedUser ? '⛔ Account Permanently Blocked (Strike 2)' : '⚠️ Account Suspended by Admin (Strike 1)',
            message: isBlockedUser
              ? `Admin has permanently blocked your account: "${user.block_reason || 'Repeated rule violations'}". All platform access is terminated.`
              : `Your account was suspended by Admin for: "${user.block_reason || 'Rule violation'}". View details, payments, and visits are restricted. Open NestAI to appeal.`,
            is_read: false,
            created_at: new Date().toISOString(),
          });
        }
      }
    }

    if (user?.id) {
      try {
        const dismissed = JSON.parse(localStorage.getItem(`prent_dismissed_notifications_${user.id}`) || '[]');
        if (Array.isArray(dismissed)) {
          const dismissedIds = new Set(dismissed.map(String));
          combined = combined.filter((notification) => !dismissedIds.has(String(notification.id)));
        }
      } catch { }
    }

    setNotifications(combined);
    const unread = combined.filter((n) => !n.is_read).length;
    setUnreadCount(
      unread > 0
        ? unread
        : (!isAdmin && (user?.account_status === 'BLOCKED' || user?.account_status === 'SUSPENDED') ? 1 : 0)
    );
  }, [user?.id, user?.role, user?.account_status, user?.block_reason]);

  const dismissNotification = (notification) => {
    const notificationId = String(notification?.id || '');
    if (!notificationId) return;
    setNotifications((prev) => prev.filter((item) => String(item.id) !== notificationId));
    if (!notification.is_read) setUnreadCount((count) => Math.max(0, count - 1));
    try {
      const key = `prent_dismissed_notifications_${user?.id || 'guest'}`;
      const current = JSON.parse(localStorage.getItem(key) || '[]');
      const dismissed = Array.isArray(current) ? current.map(String) : [];
      if (!dismissed.includes(notificationId)) dismissed.push(notificationId);
      localStorage.setItem(key, JSON.stringify(dismissed.slice(-200)));
    } catch { }
  };

  useEffect(() => {
    loadNotifications();

    // Background fallback poll (every 12s, skipped when tab is hidden)
    const pollInterval = setInterval(() => {
      if (!document.hidden) loadNotifications();
    }, 12000);

    const handleSync = () => loadNotifications();
    const handleNewNotif = (e) => {
      if (e?.detail?.user_id && user?.id && e.detail.user_id !== user.id) return;
      loadNotifications();
    };
    const handleStatusSync = (e) => {
      if (e?.detail?.userId && user?.id && e.detail.userId !== user.id) return;
      loadNotifications();
    };

    const unsubscribe = subscribeRealtime((event) => {
      if (
        event?.type?.includes('NOTIF') ||
        event?.type?.includes('PROPERTY') ||
        event?.type?.includes('VISIT') ||
        event?.type?.includes('STATUS') ||
        event?.type?.includes('USER')
      ) {
        loadNotifications();
      }
    });

    window.addEventListener('prent_new_notification', handleNewNotif);
    window.addEventListener('prent_new_pending_property', handleSync);
    window.addEventListener('prent_property_verified', handleSync);
    window.addEventListener('prent_property_status_changed', handleSync);
    window.addEventListener('prent_account_status_changed', handleStatusSync);
    window.addEventListener('prent_user_status_changed', handleStatusSync);
    window.addEventListener('prent_user_updated', handleSync);
    window.addEventListener('pk_new_property', handleSync);
    window.addEventListener('pk_property_status', handleSync);
    window.addEventListener('storage', handleSync);

    const socket = getSocket();
    let onNotif = null;
    let onStatus = null;
    if (socket) {
      onNotif = (notif) => {
        if (notif?.user_id && user?.id && notif.user_id !== user.id) return;
        loadNotifications();
      };
      onStatus = (data) => {
        if (data?.userId && user?.id && data.userId !== user.id) return;
        loadNotifications();
      };
      socket.on('notification', onNotif);
      socket.on('new_notification', onNotif);
      socket.on('account_status_changed', onStatus);
      socket.on('user_status_sync', onStatus);
    }
    return () => {
      clearInterval(pollInterval);
      unsubscribe();
      window.removeEventListener('prent_new_notification', handleNewNotif);
      window.removeEventListener('prent_new_pending_property', handleSync);
      window.removeEventListener('prent_property_verified', handleSync);
      window.removeEventListener('prent_property_status_changed', handleSync);
      window.removeEventListener('prent_account_status_changed', handleStatusSync);
      window.removeEventListener('prent_user_status_changed', handleStatusSync);
      window.removeEventListener('prent_user_updated', handleSync);
      window.removeEventListener('pk_new_property', handleSync);
      window.removeEventListener('pk_property_status', handleSync);
      window.removeEventListener('storage', handleSync);
      if (socket) {
        if (onNotif) {
          socket.off('notification', onNotif);
          socket.off('new_notification', onNotif);
        }
        if (onStatus) {
          socket.off('account_status_changed', onStatus);
          socket.off('user_status_sync', onStatus);
        }
      }
    };
  }, [loadNotifications, user?.id]);

  // Click outside listener for popovers
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (locationRef.current && !locationRef.current.contains(e.target)) {
        setLocationOpen(false);
      }
      if (notifyRef.current && !notifyRef.current.contains(e.target)) {
        setNotifyOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle location selection
  const handleSelectLocation = (loc, closeDropdown = true) => {
    manualLocationSelection.current = true;
    setSelectedLocationName(loc);
    try {
      localStorage.setItem('prent_selected_location', loc);
      const key = getRecentLocationsStorageKey(user);
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      if (!saved.includes(loc) && loc !== 'All Locations') {
        saved.unshift(loc);
        localStorage.setItem(key, JSON.stringify(saved.slice(0, 6)));
      }
    } catch { }
    if (onSelectLocation) onSelectLocation(loc);
    if (closeDropdown) setLocationOpen(false);
  };

  useEffect(() => {
    let hasSavedCity = false;
    try { hasSavedCity = Boolean(localStorage.getItem('prent_selected_location')); } catch { }
    if (hasSavedCity || !navigator.geolocation) return undefined;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&localityLanguage=en`)
          .then((response) => response.json())
          .then((data) => {
            if (manualLocationSelection.current) return;
            const city = data.city || data.locality || 'Kolkata';
            setSelectedLocationName(city);
            try { localStorage.setItem('prent_selected_location', city); } catch { }
            onSelectLocation?.(city);
          })
          .catch(() => { });
      },
      () => { },
      { timeout: 6000, maximumAge: 300000 }
    );
    return undefined;
  }, []);

  const initialLetter = (() => {
    const emailAlpha = (user?.email || '').replace(/[^a-zA-Z]/g, '');
    if (emailAlpha.length >= 2) return emailAlpha.slice(0, 2).toUpperCase();
    if (user?.email) return user.email.trim().slice(0, 2).toUpperCase();
    const nameStr = (user?.full_name || user?.name || '').trim();
    if (nameStr) return nameStr.slice(0, 2).toUpperCase();
    return 'U';
  })();
  const rawFullName = String(user?.full_name || user?.name || '').trim();
  const isAutoPlaceholderName = !rawFullName || /^(user(\s*\d+)?|tenant|owner|member)$/i.test(rawFullName);
  const profileDisplayName =
    (isAutoPlaceholderName ? user?.email?.split('@')[0] : rawFullName) ||
    user?.email?.split('@')[0] ||
    rawFullName ||
    'User';
  const nearbyCityOptions = CITY_AREAS[selectedLocationName] || [];

  return (
    <>
      <style>{`
        .pk-header-root {
          position: sticky;
          top: 0;
          z-index: 50;
          color: #ffffff;
          font-family: 'Montserrat', 'Segoe UI', system-ui, sans-serif;
          transition: background-color 0.3s ease, border-color 0.3s ease, box-shadow 0.3s ease, backdrop-filter 0.3s ease;
        }

        /* 100% CRYSTAL CLEAR TRANSPARENT NAVBAR OVER HERO */
        .pk-header-root.pk-header-transparent {
          background: transparent !important;
          border-bottom: 1px solid rgba(255, 255, 255, 0.15) !important;
          box-shadow: none !important;
          backdrop-filter: none !important;
          -webkit-backdrop-filter: none !important;
        }

        /* SOLID / SCROLLED NAVBAR */
        .pk-header-root.pk-header-solid,
        .pk-header-root.is-scrolled {
          background: rgba(11, 37, 69, 0.90) !important;
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border-bottom: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow: 0 4px 25px rgba(0, 0, 0, 0.25) !important;
        }

        .pk-header-inner {
          width: 100%;
          max-width: none;
          margin: 0;
          padding: 0 16px;
          height: 68px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        @media (min-width: 1024px) {
          .pk-header-inner {
            display: grid;
            grid-template-columns: auto 1fr auto;
            height: 74px;
            padding: 0 16px;
          }
        }

        /* BRAND */
        .pk-brand-link {
          display: flex;
          align-items: center;
          gap: 10px;
          text-decoration: none;
          color: #ffffff;
          user-select: none;
        }

        .pk-brand-logo-box {
          height: 42px;
          width: 42px;
          padding: 0;
          border-radius: 9999px;
          overflow: hidden;
          background: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.25);
          display: flex;
          align-items: center;
          justify-content: center;
          box-shadow: 0 2px 10px rgba(0,0,0,0.25);
          transition: transform 0.2s ease, border-color 0.2s ease;
        }

        .pk-brand-link:hover .pk-brand-logo-box {
          transform: scale(1.05);
          border-color: rgba(255, 255, 255, 0.4);
        }

        .pk-brand-name {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          font-size: 20px;
          font-weight: 900;
          letter-spacing: -0.5px;
          line-height: 0.92;
          color: #ffffff;
          text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8), 0 2px 8px rgba(0, 0, 0, 0.6);
        }

        .pk-brand-name span {
          background: #ffffff;
          color: #0B2545;
          padding: 1px 7px;
          border-radius: 7px;
          margin-left: 0;
          text-shadow: none;
          display: inline-block;
        }

        /* ICON BUTTONS */
        .pk-nav-icon-btn {
          position: relative;
          width: 40px;
          height: 40px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border-radius: 9999px;
          background: #153858;
          color: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.14);
          font-size: 16px;
          cursor: pointer;
          transition: all 0.18s ease;
          flex-shrink: 0;
        }

        .pk-nav-icon-btn:hover {
          background: #21496e;
          transform: translateY(-1px);
          border-color: rgba(255, 255, 255, 0.3);
        }

        .pk-nav-dot {
          position: absolute;
          right: -4px;
          top: -4px;
          min-width: 18px;
          height: 18px;
          padding: 0 4px;
          border-radius: 9999px;
          background: #ef4444;
          color: white;
          font-size: 10px;
          font-weight: 900;
          display: flex;
          align-items: center;
          justify-content: center;
          border: 2px solid #0b2545;
        }

        /* POPOVERS */
        .pk-nav-popover {
          position: absolute;
          top: calc(100% + 10px);
          z-index: 80;
          background: #ffffff;
          color: #0b2545;
          border: 1px solid #e8e0d3;
          border-radius: 18px;
          box-shadow: 0 18px 48px rgba(2, 18, 36, 0.22);
          overflow: hidden;
          animation: popFade 0.18s ease-out;
        }

        .pk-location-popover {
          left: 0;
          width: min(740px, calc(100vw - 250px));
          max-height: min(72vh, 620px);
          overflow-y: auto;
        }

        .pk-city-select-btn {
          min-height: 40px;
          max-width: 180px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          padding: 0 12px;
          border: 1px solid transparent;
          border-radius: 9999px;
          background: transparent;
          color: #ffffff;
          font-size: 13px;
          font-weight: 800;
          cursor: pointer;
          flex-shrink: 0;
        }

        @media (max-width: 640px) {
          .pk-header-inner {
            height: 60px;
            padding: 0 10px;
            gap: 6px;
          }
          .pk-brand-link {
            gap: 6px;
          }
          .pk-brand-logo-box {
            height: 34px;
            width: 34px;
            border-radius: 10px;
          }
          .pk-brand-name {
            font-size: 16px;
          }
          .pk-nav-icon-btn {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            font-size: 14px;
          }
          .pk-city-select-btn {
            min-height: 34px;
            max-width: 96px;
            padding: 0 6px;
            font-size: 11.5px;
            gap: 4px;
          }
          .pk-nav-popover {
            position: fixed !important;
            top: 64px !important;
            left: 10px !important;
            right: 10px !important;
            width: auto !important;
            max-width: calc(100vw - 20px) !important;
            max-height: calc(100vh - 84px) !important;
            overflow-y: auto !important;
          }
        }

        @media (max-width: 380px) {
          .pk-city-select-btn {
            max-width: 78px;
            font-size: 11px;
          }
        }

        @keyframes popFade {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }

        @keyframes popFadeMega {
          from { opacity: 0; transform: translateX(-50%) translateY(-4px); }
          to { opacity: 1; transform: translateX(-50%) translateY(0); }
        }

        /* PRIMARY MEGA NAVIGATION */
        .pk-mega-nav {
          display: none;
        }

        @media (min-width: 1024px) {
          .pk-mega-nav {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 4px;
            height: 100%;
            font-size: 14px;
            font-weight: 700;
            white-space: nowrap;
          }
        }

        .nav-group {
          position: relative;
          height: 100%;
          display: flex;
          align-items: center;
        }

        .nav-trigger {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 14px;
          border-radius: 10px;
          color: #ffffff !important;
          background: transparent;
          border: none;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: -0.2px;
          text-shadow: 0 1px 4px rgba(0, 0, 0, 0.9), 0 2px 8px rgba(0, 0, 0, 0.7);
          cursor: pointer;
          transition: all 0.18s ease;
        }

        .nav-trigger:hover,
        .nav-group.is-open .nav-trigger {
          color: #FFB347 !important;
          background: rgba(255, 255, 255, 0.15);
          text-shadow: 0 2px 8px rgba(0, 0, 0, 0.95);
        }

        .nav-trigger .chevron {
          font-size: 10px;
          color: #ffffff !important;
          filter: drop-shadow(0 1px 3px rgba(0, 0, 0, 0.9));
          transition: transform 0.2s ease;
        }

        .nav-group.is-open .nav-trigger .chevron {
          transform: rotate(180deg);
        }

        .nav-mega {
          display: none;
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          top: calc(100% + 2px);
          max-width: calc(100vw - 32px);
          background: #ffffff;
          color: #0b2545;
          border-radius: 20px;
          box-shadow: 0 20px 50px rgba(0, 0, 0, 0.25);
          border: 1px solid #e8e0d3;
          padding: 24px 28px;
          white-space: normal;
          z-index: 90;
        }

        .nav-mega::before {
          content: '';
          position: absolute;
          left: 0;
          right: 0;
          top: -18px;
          height: 20px;
        }

        .nav-group.is-open .nav-mega {
          display: block;
          animation: popFadeMega 0.14s ease-out;
        }

        /* Keep the first and last mega menus cleanly inside the viewport */
        @media (min-width: 1024px) {
          .pk-mega-nav > .nav-group:first-child > .nav-mega {
            left: 0;
            transform: none;
            animation: popFade 0.14s ease-out;
            width: min(820px, calc(100vw - 32px)) !important;
            max-height: calc(100vh - 100px);
            overflow-y: auto;
          }
          .pk-mega-nav > .nav-group:last-child > .nav-mega {
            left: auto;
            right: 0;
            transform: none;
            animation: popFade 0.14s ease-out;
            width: min(780px, calc(100vw - 32px)) !important;
          }
        }

        .nav-mega-title {
          display: inline-block;
          font-size: 13px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.75px;
          color: #0b2545;
          border-bottom: 2px solid #ff9a1f;
          padding-bottom: 3px;
          margin-bottom: 12px;
        }

        .nav-feature-card {
          background: transparent;
          border: none;
          border-radius: 0;
          padding: 0;
        }

        .nav-feature-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 10px;
          font-size: 13px;
          font-weight: 600;
          line-height: 1.5;
          color: #1e293b;
        }

        .nav-mega-list {
          list-style: none;
          margin: 0;
          padding: 0;
          display: grid;
          gap: 10px;
        }

        .nav-mega-btn {
          display: block;
          width: 100%;
          text-align: left;
          background: none;
          border: none;
          padding: 4px 0;
          font-size: 13px;
          font-weight: 600;
          color: #1e293b;
          cursor: pointer;
          transition: color 0.15s ease;
        }

        .nav-mega-btn:hover {
          color: #ea580c;
        }

        /* RIGHT ACTIONS */
        .pk-right-actions {
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
        }

        .pk-post-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: #FF9A1F;
          color: #ffffff;
          border: none;
          border-radius: 9999px;
          padding: 9px 16px;
          font-size: 13px;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 2px 10px rgba(255, 154, 31, 0.35);
          transition: all 0.18s ease;
          white-space: nowrap;
        }

        .pk-post-btn:hover {
          background: #ea580c;
          transform: translateY(-1px);
          box-shadow: 0 4px 14px rgba(234, 88, 12, 0.45);
        }

        .pk-post-free-badge {
          background: #1f4d3f;
          color: #ffffff;
          font-size: 10px;
          font-weight: 900;
          padding: 2px 6px;
          border-radius: 6px;
        }

        .pk-login-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 8px 16px;
          border-radius: 9999px;
          background: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.4);
          color: #0b2545;
          font-size: 13px;
          font-weight: 800;
          cursor: pointer;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
          transition: all 0.18s ease;
          white-space: nowrap;
        }

        .pk-login-btn:hover {
          background: #f6efdf;
          color: #1f4d3f;
          transform: translateY(-1px);
        }

        .pk-profile-avatar {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #6b7f3a;
          border: 2px solid rgba(255, 255, 255, 0.85);
          color: #ffffff;
          font-size: 13px;
          font-weight: 900;
          cursor: pointer;
          box-shadow: 0 3px 12px rgba(0, 0, 0, 0.18);
        }

        .pk-location-grid-popular {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 6px;
        }
        .pk-location-grid-other {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 4px 8px;
        }
        @media (min-width: 640px) {
          .pk-location-grid-popular {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 4px;
          }
          .pk-location-grid-other {
            grid-template-columns: repeat(5, minmax(0, 1fr));
            gap: 2px 8px;
          }
        }

        @media (max-width: 767px) {
          .pk-right-actions {
            gap: 6px;
          }
          .pk-right-actions .pk-post-btn {
            display: none;
          }
          .pk-profile-avatar {
            width: 34px;
            height: 34px;
            font-size: 12px;
          }
          .pk-login-btn {
            padding: 6px 10px;
            font-size: 12px;
            border-radius: 10px;
          }
          .pk-mobile-drawer {
            top: 60px;
            max-height: calc(100vh - 60px);
            overflow-y: auto;
            padding: 14px 14px 22px;
          }
          .pk-modal-card {
            padding: 16px;
            border-radius: 18px;
          }
        }

        /* MOBILE MENU DRAWER */
        .pk-mobile-drawer {
          position: fixed;
          top: 68px;
          left: 0;
          right: 0;
          background: #0f1e33;
          border-bottom: 1px solid rgba(255,255,255,0.15);
          padding: 16px;
          z-index: 50;
          box-shadow: 0 16px 32px rgba(0,0,0,0.3);
          display: grid;
          gap: 8px;
        }

        .pk-hamburger-btn {
          display: inline-flex;
        }

        @media (min-width: 1024px) {
          .pk-hamburger-btn,
          .pk-mobile-drawer {
            display: none !important;
          }
        }

        .pk-mobile-nav-link {
          padding: 10px 14px;
          border-radius: 10px;
          color: #ffffff;
          background: rgba(255,255,255,0.06);
          font-size: 13.5px;
          font-weight: 700;
          border: none;
          text-align: left;
          cursor: pointer;
        }

        .pk-mobile-nav-link:hover {
          background: rgba(255,255,255,0.12);
          color: #FF9A1F;
        }

        /* MODAL OVERLAY STYLES */
        .pk-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 90;
          background: rgba(0, 0, 0, 0.6);
          backdrop-filter: blur(4px);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
        }

        .pk-modal-card {
          background: #fffaf0;
          border: 1px solid #d8cba9;
          border-radius: 24px;
          width: 100%;
          max-width: 540px;
          max-height: 90vh;
          overflow-y: auto;
          box-shadow: 0 24px 60px rgba(0, 0, 0, 0.3);
          padding: 24px;
          position: relative;
        }

        .pk-modal-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          border-bottom: 1px solid #e8e0d3;
          padding-bottom: 14px;
          margin-bottom: 16px;
        }

        .pk-modal-head h3 {
          margin: 0;
          font-size: 18px;
          font-weight: 900;
          color: #17324D;
        }

        .pk-modal-head p {
          margin: 4px 0 0;
          font-size: 12px;
          color: #64748b;
        }

        .pk-modal-close-btn {
          width: 32px;
          height: 32px;
          border-radius: 50%;
          background: #f6efdf;
          border: none;
          color: #17324D;
          font-weight: 800;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
        }
      `}</style>

      <header className={`pk-header-root ${isCurrentlyTransparent ? 'pk-header-transparent' : 'pk-header-solid'} ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="pk-header-inner">
          {/* Left: Brand Logo & Location Picker */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                if (onSelectLocation) onSelectLocation('Kolkata');
                onSwitchPillar?.('SearchKart');
                navigate('/');
              }}
              className="pk-brand-link"
            >
              <div className="pk-brand-logo-box">
                <img
                  src="/assets/images/pointkey-brand-logo.png"
                  alt="PointKey"
                  style={{ height: '100%', width: '100%', maxWidth: 'none', flexShrink: 0, objectFit: 'contain' }}
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
              <span className="pk-brand-name">
                Point<span>Key</span>
              </span>
            </a>

            {/* Interactive Location Selector Pin Button */}
            <div style={{ position: 'relative' }} ref={locationRef}>
              <button
                type="button"
                onClick={() => setLocationOpen(!locationOpen)}
                className="pk-city-select-btn"
                title={`Location: ${selectedLocationName}`}
                aria-label="Choose location"
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{selectedLocationName}</span>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={locationOpen ? 'm6 9 6 6 6-6' : 'm6 15 6-6 6 6'} />
                </svg>
              </button>

              {locationOpen && (
                <div className="pk-nav-popover pk-location-popover">
                  <div style={{ padding: '14px 16px', display: 'grid', gap: '12px' }}>
                    <div>
                      <p style={{ margin: '0 0 6px', fontSize: '10.5px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Nearby Cities in {selectedLocationName}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {nearbyCityOptions.length ? nearbyCityOptions.map((loc) => (
                          <button
                            key={loc}
                            type="button"
                            onClick={() => handleSelectLocation(loc)}
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              padding: '4px 9px',
                              borderRadius: '8px',
                              background: selectedLocationName === loc ? '#0b2545' : '#f6efdf',
                              color: selectedLocationName === loc ? '#ffffff' : '#0b2545',
                              border: '1px solid #ebe1c9',
                              cursor: 'pointer',
                            }}
                          >
                            {loc}
                          </button>
                        )) : <span style={{ color: '#64748b', fontSize: '11px' }}>Nearby localities will appear as listings are added.</span>}
                      </div>
                    </div>

                    <div>
                      <p style={{ margin: '0 0 6px', fontSize: '10.5px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Popular Cities
                      </p>
                      <div className="pk-location-grid-popular">
                        {POPULAR_CITIES.map((cityItem) => (
                          <button
                            key={cityItem}
                            type="button"
                            onClick={() => handleSelectLocation(cityItem, false)}
                            style={{
                              textAlign: 'left',
                              fontSize: '11.5px',
                              fontWeight: 600,
                              padding: '4px 6px',
                              borderRadius: '6px',
                              background: 'transparent',
                              color: '#334155',
                              border: 'none',
                              cursor: 'pointer',
                            }}
                          >
                            {cityItem}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <p style={{ margin: '0 0 6px', fontSize: '10.5px', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                        Other Cities
                      </p>
                      <div className="pk-location-grid-other">
                        {OTHER_CITIES.map((cityItem) => (
                          <button
                            key={cityItem}
                            type="button"
                            onClick={() => handleSelectLocation(cityItem, false)}
                            style={{ textAlign: 'left', fontSize: '11px', fontWeight: 500, padding: '3px 2px', color: '#475569', background: 'transparent', border: 'none', cursor: 'pointer' }}
                          >
                            {cityItem}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectLocation('All Locations')}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#64748b',
                        fontSize: '11.5px',
                        fontWeight: 700,
                        textAlign: 'left',
                        cursor: 'pointer',
                        padding: '2px',
                      }}
                    >
                      Clear location filter
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Center: Mega Navigation Menus */}
          <nav className="pk-mega-nav" aria-label="Primary navigation" onMouseLeave={scheduleCloseMegaMenu}>
            {/* 1. For Tenants */}
            <div
              className={`nav-group ${activeMega === 'tenants' ? 'is-open' : ''}`}
              onMouseEnter={() => openMegaMenu('tenants')}
              onMouseLeave={scheduleCloseMegaMenu}
            >
              <button
                type="button"
                className="nav-trigger"
                onClick={() => {
                  closeMegaMenuImmediately();
                  onSwitchPillar?.('SearchKart');
                  navigate('/');
                }}
              >
                <span>For Tenants</span>
                <span className="chevron">▼</span>
              </button>
              <div className="nav-mega" style={{ width: '820px' }} onClick={closeMegaMenuImmediately}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.25fr 1.05fr', gap: '22px' }}>
                  <div>
                    <p className="nav-mega-title">Find a Home</p>
                    <ul className="nav-mega-list">
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => { onSwitchPillar?.('SearchKart'); navigate('/tenant/search?category=FLAT'); }}>
                          Flats for Rent
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => { onSwitchPillar?.('SearchKart'); navigate('/tenant/search?category=ROOM'); }}>
                          Rooms for Rent
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => { onSwitchPillar?.('SearchKart'); navigate('/tenant/search?category=PG'); }}>
                          PG for Rent
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => { onSwitchPillar?.('SearchKart'); navigate('/tenant/search?category=MESS'); }}>
                          Mess for Rent
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div>
                    <p className="nav-mega-title">IN YOUR LOCATION AND BASED ON YOUR CRITERIA</p>
                    <ul className="nav-mega-list">
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => navigate('/tenant/search')}>
                          Find properties near preferred location
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => navigate('/tenant/search?max_rent=10000')}>
                          Filter homes based on your budget
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => navigate('/tenant/search')}>
                          Furnished, Semi or Unfurnished homes
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => navigate('/tenant/search?gender=FAMILY')}>
                          Family, Bachelor or Student-friendly
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => navigate('/tenant/search')}>
                          Filter properties by facilities
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => navigate('/tenant/search')}>
                          Nearby schools, hospitals &amp; markets
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div className="nav-feature-card">
                    <p className="nav-mega-title" style={{ color: '#0b2545', marginBottom: '10px' }}>Tenant Services</p>
                    <ul className="nav-mega-list">
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => { window.dispatchEvent(new CustomEvent('pk_open_chatbot')); }}>
                          Guidance using NestAI Chatbot
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>
                          After-rent Facilities Section
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={handleProtectedLocker}>
                          Bills &amp; Finances in Locker Section
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* 2. For Owners (Separate Profile & Menu) */}
            <div
              className={`nav-group ${activeMega === 'owners' ? 'is-open' : ''}`}
              onMouseEnter={() => openMegaMenu('owners')}
              onMouseLeave={scheduleCloseMegaMenu}
            >
              <button
                type="button"
                className="nav-trigger"
                onClick={() => {
                  closeMegaMenuImmediately();
                  if (!user) {
                    openAuthModal?.('input', 'owner', 'Please log in or sign up as an Owner to post or manage listings.');
                    return;
                  }
                  if (isOwnerOrHasPosted) {
                    setShowMyPropertiesModal(true);
                  } else {
                    handleProtectedPostProperty();
                  }
                }}
              >
                <span>For Owners</span>
                <span className="chevron">▼</span>
              </button>
              <div className="nav-mega" style={{ width: '620px' }} onClick={closeMegaMenuImmediately}>
                <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '24px' }}>
                  <div>
                    <p className="nav-mega-title">Website Features for Owners</p>
                    <ul className="nav-mega-list">
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={handleProtectedPostProperty}>
                          Post Property FREE
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => handleOwnerFeatureAction(() => setShowMyPropertiesModal(true), 'owner', 'Please log in to manage properties.')}>
                          Manage My Properties &amp; Verification
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => handleOwnerFeatureAction(() => setShowVisitRequestsModal(true), 'owner', 'Please log in to view visit requests.')}>
                          Tenant Visit Requests
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => handleOwnerFeatureAction(handleProtectedLocker, 'owner', 'Please log in to access Rent & Payment Tracker.')}>
                          Rent &amp; Payment Tracker
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => handleOwnerFeatureAction(handleProtectedServices, 'owner', 'Please log in to access Home Care & Maintenance.')}>
                          Home Care &amp; Maintenance
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div className="nav-feature-card">
                    <p className="nav-mega-title">Who It&apos;s For (Owners)</p>
                    <ul className="nav-feature-list">
                      <li>Individual flat owners</li>
                      <li>Independent house owners</li>
                      <li>Apartment owners</li>
                      <li>Owners renting out a spare room</li>
                      <li>Landlords with multiple properties</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* 3. For Builders (Separate Profile & Menu) */}
            <div
              className={`nav-group ${activeMega === 'builders' ? 'is-open' : ''}`}
              onMouseEnter={() => openMegaMenu('builders')}
              onMouseLeave={scheduleCloseMegaMenu}
            >
              <button
                type="button"
                className="nav-trigger"
                onClick={() => {
                  closeMegaMenuImmediately();
                  if (!user) {
                    openAuthModal?.('input', 'builder', 'Please log in or sign up as a Builder / Developer.');
                    return;
                  }
                  if (isOwnerOrHasPosted) {
                    setShowMyPropertiesModal(true);
                  } else {
                    handleProtectedPostProperty();
                  }
                }}
              >
                <span>For Builders</span>
                <span className="chevron">▼</span>
              </button>
              <div className="nav-mega" style={{ width: '640px' }} onClick={closeMegaMenuImmediately}>
                <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 1fr', gap: '24px' }}>
                  <div>
                    <p className="nav-mega-title">Website Features for Builders</p>
                    <ul className="nav-mega-list">
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={handleProtectedPostProperty}>
                          Post New Projects &amp; Bulk Units
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => handleOwnerFeatureAction(() => setShowMyPropertiesModal(true), 'builder', 'Please log in to manage units.')}>
                          Manage Multiple Units &amp; Inventory
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => handleOwnerFeatureAction(() => setShowVisitRequestsModal(true), 'builder', 'Please log in to view tenant enquiries.')}>
                          Tenant Visit Requests &amp; Enquiries
                        </button>
                      </li>
                      <li>
                        <button type="button" className="nav-mega-btn" onClick={() => handleOwnerFeatureAction(() => setShowMyPropertiesModal(true), 'builder', 'Please log in.')}>
                          Project Profile &amp; Verification
                        </button>
                      </li>
                    </ul>
                  </div>
                  <div className="nav-feature-card">
                    <p className="nav-mega-title">Who It&apos;s For (Builders)</p>
                    <ul className="nav-feature-list">
                      <li>Real estate developers</li>
                      <li>Apartment project developers</li>
                      <li>Residential project companies</li>
                      <li>Developers managing multiple housing units</li>
                      <li>Builders offering newly constructed flats</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* 4. For Facilities */}
            <div
              className={`nav-group ${activeMega === 'facilities' ? 'is-open' : ''}`}
              onMouseEnter={() => openMegaMenu('facilities')}
              onMouseLeave={scheduleCloseMegaMenu}
            >
              <button
                type="button"
                className="nav-trigger"
                onClick={() => {
                  closeMegaMenuImmediately();
                  handleGoToFacilities();
                }}
              >
                <span>For Facilities</span>
                <span className="chevron">▼</span>
              </button>
              <div className="nav-mega" style={{ width: '820px' }} onClick={closeMegaMenuImmediately}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '22px' }}>
                  <div>
                    <p className="nav-mega-title">Delivery Essentials</p>
                    <ul className="nav-mega-list">
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Water Jar &amp; Milk Delivery</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Food &amp; Tiffin Home Delivery</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Newspaper Home Delivery</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Laundry &amp; Ironing</button></li>
                    </ul>
                  </div>
                  <div>
                    <p className="nav-mega-title">Your House Our Services</p>
                    <ul className="nav-mega-list">
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Cleaning &amp; Domestic Help</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Repair &amp; Maintenance</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Installation &amp; Home Improvement</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Safety &amp; Security (Emergency)</button></li>
                    </ul>
                  </div>
                  <div>
                    <p className="nav-mega-title">Moving &amp; Relocation</p>
                    <ul className="nav-mega-list">
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Packers &amp; Movers</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Local Shifting</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Loading &amp; Unloading</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Mini Truck Booking</button></li>
                    </ul>
                  </div>
                  <div>
                    <p className="nav-mega-title">Lifestyle</p>
                    <ul className="nav-mega-list">
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Flatmate Search</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedServices}>Fitness &amp; Wellness</button></li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            {/* 5. For Locker */}
            <div
              className={`nav-group ${activeMega === 'locker' ? 'is-open' : ''}`}
              onMouseEnter={() => openMegaMenu('locker')}
              onMouseLeave={scheduleCloseMegaMenu}
            >
              <button
                type="button"
                className="nav-trigger"
                onClick={() => {
                  closeMegaMenuImmediately();
                  handleGoToLocker();
                }}
              >
                <span>For Locker</span>
                <span className="chevron">▼</span>
              </button>
              <div className="nav-mega" style={{ width: '780px' }} onClick={closeMegaMenuImmediately}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px' }}>
                  <div>
                    <p className="nav-mega-title">PickBills</p>
                    <ul className="nav-mega-list">
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedLocker}>Rent bills</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedLocker}>Electricity &amp; water bills</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={handleProtectedLocker}>Service bills</button></li>
                    </ul>
                  </div>
                  <div>
                    <p className="nav-mega-title">DocStore</p>
                    <ul className="nav-mega-list">
                      <li><button type="button" className="nav-mega-btn" onClick={() => setActiveModal('addressBook')}>Rent agreements</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={() => navigate('/tenant/profile?tab=payments')}>Receipts</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={() => setActiveModal('addressBook')}>Identity papers</button></li>
                    </ul>
                  </div>
                  <div>
                    <p className="nav-mega-title">Accounting</p>
                    <ul className="nav-mega-list">
                      <li><button type="button" className="nav-mega-btn" onClick={() => { onOpenExpenses?.(); onSwitchPillar?.('BudgetKart'); }}>Monthly expenses</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={() => { onOpenExpenses?.(); onSwitchPillar?.('BudgetKart'); }}>Paid &amp; due amounts</button></li>
                      <li><button type="button" className="nav-mega-btn" onClick={() => setActiveModal('history')}>Month-wise history</button></li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

          </nav>

          {/* Right: Post Property, Cart, Notifications & Profile/Login */}
          <div className="pk-right-actions">
            {/* Post Property Button */}
            <button
              type="button"
              onClick={handleProtectedPostProperty}
              className="pk-post-btn"
            >
              <span>＋</span>
              <span>Post Property</span>
              <span className="pk-post-free-badge">FREE</span>
            </button>

            {/* Service Cart / Bag */}
            <button
              type="button"
              onClick={handleProtectedServices}
              className="pk-nav-icon-btn"
              title="Everyday Service Bag"
              aria-label="Everyday Service Bag"
            >
              <span>🛒</span>
              {serviceCartCount > 0 && <span className="pk-nav-dot">{serviceCartCount}</span>}
            </button>

            {/* Notifications */}
            {user && (
              <div style={{ position: 'relative' }} ref={notifyRef}>
                <button
                  type="button"
                  onClick={() => {
                    const nextState = !notifyOpen;
                    setNotifyOpen(nextState);
                    if (nextState && unreadCount > 0) {
                      setUnreadCount(0);
                      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
                      try {
                        api.post('/notifications/read').catch(() => { });
                        const userKey = user?.id ? `prent_user_notifications_${user.id}` : null;
                        if (userKey) {
                          const local = JSON.parse(localStorage.getItem(userKey) || '[]');
                          localStorage.setItem(userKey, JSON.stringify(local.map((n) => ({ ...n, is_read: true }))));
                        }
                      } catch { }
                    }
                  }}
                  className="pk-nav-icon-btn"
                  title="Notifications"
                  aria-label="Notifications"
                >
                  <span>🔔</span>
                  {unreadCount > 0 && <span className="pk-nav-dot">{unreadCount}</span>}
                </button>

                {notifyOpen && (
                  <div
                    className="pk-nav-popover"
                    style={{ right: 0, width: 'min(370px, calc(100vw - 24px))', overflow: 'hidden', borderRadius: '18px', border: '1px solid #e5e7eb', boxShadow: '0 18px 48px rgba(15,23,42,.2)', background: '#fff' }}
                  >
                    <div
                      style={{
                        padding: '15px 17px',
                        borderBottom: '1px solid #e8eaf0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        background: '#fff',
                      }}
                    >
                      <b style={{ fontSize: '14px', color: '#0b2545' }}>Notifications &amp; Alerts</b>
                      <span style={{ fontSize: '11px', color: '#8290a5' }}>
                        {notifications.length} updates
                      </span>
                    </div>
                    <div className="pk-notification-list" style={{ maxHeight: 'min(68vh, 420px)', overflowY: 'auto', padding: '10px', background: '#f0f1f3', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <style>{`
                        .pk-notification-card .pk-notification-message {
                          overflow: hidden;
                          white-space: nowrap;
                          text-overflow: ellipsis;
                          transition: max-height 280ms cubic-bezier(0.2, 0.8, 0.2, 1);
                          max-height: 1.5em;
                        }
                        .pk-notification-card .pk-notification-status {
                          display: none;
                        }
                        .pk-notification-card {
                          position: relative;
                          transition: transform 220ms ease, box-shadow 220ms ease, filter 220ms ease;
                        }
                        .pk-notification-card .pk-notification-dismiss {
                          opacity: 0;
                          pointer-events: none;
                          transition: opacity 160ms ease;
                        }
                        .pk-notification-card:hover .pk-notification-message,
                        .pk-notification-card:focus-within .pk-notification-message {
                          max-height: 40em;
                          white-space: normal;
                          overflow-wrap: anywhere;
                        }
                        .pk-notification-card:hover .pk-notification-status,
                        .pk-notification-card:focus-within .pk-notification-status {
                          display: inline-block;
                        }
                        .pk-notification-card:hover,
                        .pk-notification-card:focus-within {
                          z-index: 2;
                          transform: none;
                          box-shadow: 0 10px 24px rgba(15, 23, 42, .16);
                        }
                        .pk-notification-card:hover .pk-notification-dismiss,
                        .pk-notification-card:focus-within .pk-notification-dismiss {
                          opacity: 1;
                          pointer-events: auto;
                        }
                        @media (prefers-reduced-motion: reduce) {
                          .pk-notification-card .pk-notification-message,
                          .pk-notification-card,
                          .pk-notification-card .pk-notification-dismiss { transition: none; }
                        }
                      `}</style>
                      {notifications.length === 0 ? (
                        <p style={{ textAlign: 'center', color: '#78869a', fontSize: '12px', padding: '18px 0' }}>
                          🔔 No new notifications
                        </p>
                      ) : (
                        notifications.map((n) => {
                          const visual = getNotificationVisual(n);
                          const NotificationIcon = visual.Icon;

                          return (
                            <div
                              key={n.id}
                              className="pk-notification-card"
                              style={{
                                display: 'flex',
                                alignItems: 'flex-start',
                                gap: '10px',
                                padding: '11px 10px',
                                borderRadius: '13px',
                                background: '#fff',
                                border: `1px solid ${visual.border}`,
                                boxShadow: '0 3px 10px rgba(15,23,42,.07)',
                              }}
                            >
                              <span style={{ width: '34px', height: '34px', flex: '0 0 34px', borderRadius: '10px', display: 'grid', placeItems: 'center', background: visual.surface, color: visual.color }}>
                                <NotificationIcon size={17} strokeWidth={2.2} />
                              </span>
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                                  <b style={{ fontSize: '12px', lineHeight: 1.35, color: '#1e2e45' }}>{n.title || visual.label}</b>
                                  {n.created_at && (
                                    <span style={{ fontSize: '10px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                                      {new Date(n.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                    </span>
                                  )}
                                </div>
                                <p className="pk-notification-message" style={{ margin: '4px 0 0', fontSize: '11px', color: '#68778d', lineHeight: 1.45 }}>
                                  {n.message}
                                </p>
                                <span className="pk-notification-status" style={{ marginTop: '6px', fontSize: '9px', fontWeight: 700, color: visual.color }}>{visual.label}</span>
                              </div>
                              <button
                                type="button"
                                className="pk-notification-dismiss"
                                onClick={() => dismissNotification(n)}
                                aria-label="Dismiss notification"
                                title="Dismiss notification"
                                style={{ width: '24px', height: '24px', flex: '0 0 24px', border: 0, borderRadius: '7px', display: 'grid', placeItems: 'center', color: '#9aa4b2', background: 'transparent', cursor: 'pointer' }}
                              >
                                <X size={14} />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Login or User Profile */}
            {user ? (
              <div style={{ position: 'relative' }} ref={profileRef}>
                <button
                  type="button"
                  onMouseEnter={warmProfileMenuAssets}
                  onClick={() => {
                    warmProfileMenuAssets();
                    setProfileOpen(!profileOpen);
                    setProfileActivityOpen(false);
                  }}
                  className="pk-profile-avatar"
                  title="Open profile"
                >
                  <span>{initialLetter}</span>
                </button>

                {profileOpen && (
                  <div
                    className="pk-nav-popover pk-profile-menu"
                    style={{ right: 0, width: '280px', maxHeight: 'min(82vh, 680px)', overflowY: 'auto', padding: '8px' }}
                  >
                    <div
                      style={{
                        padding: '10px 12px',
                        borderBottom: '1px solid #e8e0d3',
                        marginBottom: '6px',
                      }}
                    >
                      <b style={{ fontSize: '13px', color: '#0b2545', display: 'block' }}>
                        Profile
                      </b>
                      <small style={{ color: '#64748b', fontSize: '11px' }}>Hi {profileDisplayName}</small>
                    </div>

                    {user.role === 'ADMIN' && (
                      <>
                        <button
                          type="button"
                          className="nav-mega-btn"
                          style={{ padding: '8px 12px', borderRadius: '8px', color: '#0b2545', fontWeight: 'bold' }}
                          onClick={() => {
                            setProfileOpen(false);
                            navigate('/admin');
                          }}
                        >
                          👑 Admin Dashboard
                        </button>
                        <button
                          type="button"
                          className="nav-mega-btn"
                          style={{ padding: '8px 12px', borderRadius: '8px', color: '#1f4d3f', fontWeight: 'bold' }}
                          onClick={() => {
                            setProfileOpen(false);
                            navigate('/admin/properties');
                          }}
                        >
                          Manage Properties &amp; Bookings
                        </button>
                      </>
                    )}
                    <button type="button" className="nav-mega-btn" style={{ padding: '8px 12px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); handleProtectedPostProperty(); }}>
                      Post Property Free
                    </button>
                    <button type="button" className="nav-mega-btn" style={{ padding: '8px 12px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); navigate('/tenant/profile'); }}>
                      Manage Profile
                    </button>
                    <div
                      style={{ borderTop: '1px solid #e8e0d3', marginTop: '6px', paddingTop: '6px' }}
                      onMouseEnter={() => setProfileActivityOpen(true)}
                      onMouseLeave={() => setProfileActivityOpen(false)}
                    >
                      <button type="button" className="nav-mega-btn" aria-expanded={profileActivityOpen} style={{ padding: '8px 12px', borderRadius: '8px', fontWeight: 800 }} onClick={() => setProfileActivityOpen(true)}>
                        My Activity <span style={{ float: 'right' }}>{profileActivityOpen ? '−' : '+'}</span>
                      </button>
                      {profileActivityOpen && (
                        <div style={{ paddingBottom: '4px' }}>
                          <button type="button" className="nav-mega-btn" style={{ padding: '6px 12px 6px 28px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setActivityModalMode('recent'); }}>
                            Recent Searches
                          </button>
                          <button type="button" className="nav-mega-btn" style={{ padding: '6px 12px 6px 28px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setActivityModalMode('saved'); }}>
                            Saved Properties
                          </button>
                          <button type="button" className="nav-mega-btn" style={{ padding: '6px 12px 6px 28px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setActivityModalMode('contacted'); }}>
                            Contacted Properties
                          </button>
                          {isOwnerOrBuilder && (
                            <>
                              <button type="button" className="nav-mega-btn" style={{ padding: '6px 12px 6px 28px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setMyPropertiesView('PENDING'); setShowMyPropertiesModal(true); }}>
                                Under Review (Pending)
                              </button>
                              <button type="button" className="nav-mega-btn" style={{ padding: '6px 12px 6px 28px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setMyPropertiesView('UNBOOKED'); setShowMyPropertiesModal(true); }}>
                                My Listings (Unbooked)
                              </button>
                              <button type="button" className="nav-mega-btn" style={{ padding: '6px 12px 6px 28px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setMyPropertiesView('BOOKED'); setShowMyPropertiesModal(true); }}>
                                My Bookings (Booked)
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    {isOwnerOrBuilder ? (
                      <button type="button" className="nav-mega-btn" style={{ padding: '8px 12px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setShowVisitRequestsModal(true); }}>
                        View Tenant Responses
                      </button>
                    ) : (
                      <button type="button" className="nav-mega-btn" style={{ padding: '8px 12px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setShowBookedPropertiesModal(true); }}>
                        View Responses &amp; Visit Schedule
                      </button>
                    )}
                    <button type="button" className="nav-mega-btn" style={{ padding: '8px 12px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); navigate('/tenant/profile?tab=payments'); }}>
                      My Payments &amp; Refunds
                    </button>
                    <button type="button" className="nav-mega-btn" style={{ padding: '8px 12px', borderRadius: '8px' }} onClick={() => { setProfileOpen(false); setActiveModal('support'); }}>
                      Help and Support
                    </button>
                    <div style={{ height: '1px', background: '#e8e0d3', margin: '6px 0' }} />

                    <button
                      type="button"
                      className="nav-mega-btn"
                      style={{ padding: '8px 12px', borderRadius: '8px', color: '#dc2626' }}
                      onClick={() => {
                        setProfileOpen(false);
                        logout();
                        navigate('/');
                      }}
                    >
                      ↪ Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => openAuthModal?.('input', 'tenant')}
                className="pk-login-btn"
                title="Log in or Sign up"
              >
                <span style={{ color: '#FF9A1F', fontSize: '14px' }}>👤</span>
                <span>Login</span>
              </button>
            )}

            {/* Mobile Menu Hamburger (Hidden on Desktop) */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="pk-nav-icon-btn pk-hamburger-btn lg:hidden"
              aria-label="Toggle menu"
            >
              <span>{mobileMenuOpen ? '✕' : '☰'}</span>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Drawer */}
        {mobileMenuOpen && (
          <div className="pk-mobile-drawer">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                handleProtectedPostProperty();
              }}
              className="pk-post-btn"
              style={{ justifyContent: 'center', width: '100%', padding: '11px 16px' }}
            >
              <span>＋</span>
              <span>Post Property</span>
              <span className="pk-post-free-badge">FREE</span>
            </button>
            <button
              type="button"
              className="pk-mobile-nav-link"
              onClick={() => {
                setMobileMenuOpen(false);
                onSwitchPillar?.('SearchKart');
                navigate('/');
              }}
            >
              For Tenants
            </button>
            <button
              type="button"
              className="pk-mobile-nav-link"
              onClick={() => {
                setMobileMenuOpen(false);
                if (!user) {
                  openAuthModal?.('input', 'owner', 'Please log in or sign up to post a property or manage listings.');
                  return;
                }
                if (isOwnerOrHasPosted) {
                  setShowMyPropertiesModal(true);
                } else {
                  handleProtectedPostProperty();
                }
              }}
            >
              For Owners / Builders
            </button>
            <button
              type="button"
              className="pk-mobile-nav-link"
              onClick={() => {
                setMobileMenuOpen(false);
                handleGoToFacilities();
              }}
            >
              For Facilities
            </button>
            <button
              type="button"
              className="pk-mobile-nav-link"
              onClick={() => {
                setMobileMenuOpen(false);
                handleGoToLocker();
              }}
            >
              For Locker
            </button>
            {user && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <button
                  type="button"
                  className="pk-mobile-nav-link"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setShowVisitRequestsModal(true);
                  }}
                >
                  📋 Visit Requests
                </button>
                <button
                  type="button"
                  className="pk-mobile-nav-link"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setActivityModalMode('saved');
                  }}
                >
                  ♥ Saved Homes
                </button>
              </div>
            )}
            {user?.role === 'ADMIN' && (
              <button
                type="button"
                className="pk-mobile-nav-link"
                style={{ background: 'rgba(255,154,31,0.18)', color: '#FFD28F' }}
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/admin');
                }}
              >
                👑 Admin Dashboard
              </button>
            )}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '8px',
                paddingTop: '8px',
                borderTop: '1px solid rgba(255,255,255,0.15)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleProtectedServices();
                }}
                className="pk-post-btn"
                style={{ justifyContent: 'center', background: '#153858' }}
              >
                <span>🛒 Cart ({serviceCartCount})</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (user) {
                    navigate('/tenant/profile');
                  } else {
                    openAuthModal?.('input', 'tenant');
                  }
                }}
                className="pk-post-btn"
                style={{ justifyContent: 'center' }}
              >
                <span>{user ? '👤 Profile' : '👤 Login'}</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ACCOUNT RESTRICTION ALERT BANNER (STRIKE 1 / STRIKE 2) - ONLY SHOWN TO RESTRICTED TENANTS / OWNERS */}
      {user?.role !== 'ADMIN' && user?.account_status === 'BLOCKED' && (
        <div className="w-full bg-rose-600 text-white px-4 py-2.5 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-md sticky top-[60px] z-40 animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="text-base">⛔</span>
            <span>
              <strong>Account Permanently Blocked (Strike 2):</strong> {user.block_reason || 'Repeated platform rule violations'}. All features, listings, view details, and payments are permanently locked.
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded bg-white/20 text-[10px] uppercase font-black tracking-wider">
            Permanently Banned
          </span>
        </div>
      )}

      {user?.role !== 'ADMIN' && user?.account_status === 'SUSPENDED' && (
        <div className="w-full bg-amber-500 text-white px-4 py-2.5 text-xs font-bold flex flex-wrap items-center justify-between gap-2 shadow-md sticky top-[60px] z-40 animate-in fade-in">
          <div className="flex items-center gap-2">
            <span className="text-base">⚠️</span>
            <span>
              <strong>Account Suspended by Admin (Strike 1):</strong> {user.block_reason || 'PointKey rules breach'}. View contact, booking visits, and payments are disabled. Open NestAI chatbot to submit rules pledge.
            </span>
          </div>
          <span className="px-2.5 py-0.5 rounded bg-white/20 text-[10px] uppercase font-black tracking-wider">
            Strike 1 Active
          </span>
        </div>
      )}

      <Suspense fallback={null}>
        {/* POST PROPERTY MODAL */}
        {showPostPropertyModal && (
          <PostPropertyModal
            isOpen
            onClose={() => setShowPostPropertyModal(false)}
          />
        )}

        {/* MY PROPERTIES & REAL-TIME VERIFICATION TRACKER MODAL */}
        {showMyPropertiesModal && (
          <MyPropertiesModal
            isOpen
            initialView={myPropertiesView}
            onClose={() => setShowMyPropertiesModal(false)}
            onOpenPostProperty={() => setShowPostPropertyModal(true)}
            onOpenVisitRequests={() => {
              setShowMyPropertiesModal(false);
              setShowVisitRequestsModal(true);
            }}
          />
        )}

        {/* OWNER VISIT REQUESTS MODAL (PROPERTY-WISE, CONFIRM & RESCHEDULE) */}
        {showVisitRequestsModal && (
          <OwnerVisitRequestsModal
            isOpen
            onClose={() => setShowVisitRequestsModal(false)}
          />
        )}

        {/* TENANT BOOKED PROPERTIES & SCHEDULE TRACKER MODAL */}
        {showBookedPropertiesModal && (
          <TenantBookedPropertiesModal
            isOpen
            onClose={() => setShowBookedPropertiesModal(false)}
          />
        )}

        {Boolean(activityModalMode) && (
          <TenantActivityPropertiesModal
            isOpen
            mode={activityModalMode || 'saved'}
            availableProperties={availableProperties}
            onClose={() => setActivityModalMode(null)}
          />
        )}

        {/* SERVICE CART DRAWER */}
        {showServiceDrawer && (
          <ServiceDrawer
            isOpen
            onClose={() => setShowServiceDrawer(false)}
            onCartCountChange={setServiceCartCount}
            onBrowseServices={() => {
              setShowServiceDrawer(false);
              handleGoToFacilities();
            }}
          />
        )}
      </Suspense>

      {/* PROFILE DASHBOARD MODALS */}
      {activeModal && (
        <div className="pk-modal-overlay" onClick={() => setActiveModal(null)}>
          <div className="pk-modal-card" onClick={(e) => e.stopPropagation()}>
            {activeModal === 'addressBook' && (
              <>
                <div className="pk-modal-head">
                  <div>
                    <h3>📍 Address Book &amp; Agreements</h3>
                    <p>Manage your verified residence, office and identity documents</p>
                  </div>
                  <button
                    type="button"
                    className="pk-modal-close-btn"
                    onClick={() => setActiveModal(null)}
                  >
                    ✕
                  </button>
                </div>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div
                    style={{
                      background: '#fff',
                      border: '1.5px solid #1f4d3f',
                      borderRadius: '14px',
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <b style={{ color: '#1f4d3f', fontSize: '13px' }}>🏠 Current Rental (Primary)</b>
                      <span
                        style={{
                          background: '#e0ece6',
                          color: '#1f4d3f',
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: '6px',
                        }}
                      >
                        ACTIVE LEASE
                      </span>
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#141414', lineHeight: 1.5 }}>
                      Flat 4B, Greenwood Heights, Salt Lake Sector V, Kolkata - 700091
                    </p>
                    <small style={{ color: '#5b5547', fontSize: '11px', display: 'block', marginTop: '4px' }}>
                      Verified via PointKey Digital Lease Vault.
                    </small>
                  </div>

                  <div
                    style={{
                      background: '#fff',
                      border: '1px solid #ebe1c9',
                      borderRadius: '14px',
                      padding: '14px 16px',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <b style={{ color: '#141414', fontSize: '13px' }}>💼 Workplace / Office</b>
                      <span
                        style={{
                          background: '#f6efdf',
                          color: '#5b5547',
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '6px',
                        }}
                      >
                        WORK
                      </span>
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: '12.5px', color: '#141414', lineHeight: 1.5 }}>
                      Candor TechSpace, Tower 2, Action Area 1, New Town, Kolkata - 700156
                    </p>
                  </div>
                </div>
              </>
            )}

            {activeModal === 'payments' && (
              <>
                <div className="pk-modal-head">
                  <div>
                    <h3>💳 Payment &amp; Escrow Receipts</h3>
                    <p>Transparent rent settlements and security deposits</p>
                  </div>
                  <button
                    type="button"
                    className="pk-modal-close-btn"
                    onClick={() => setActiveModal(null)}
                  >
                    ✕
                  </button>
                </div>
                <div style={{ display: 'grid', gap: '10px' }}>
                  <div
                    style={{
                      background: '#fff',
                      border: '1px solid #ebe1c9',
                      borderRadius: '14px',
                      padding: '14px 16px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <b style={{ fontSize: '13px', color: '#141414', display: 'block' }}>
                        November Rent Payment
                      </b>
                      <small style={{ color: '#64748b', fontSize: '11px' }}>
                        TXN: PK-202611-9821 • Paid via UPI
                      </small>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <b style={{ fontSize: '14px', color: '#1f4d3f', display: 'block' }}>₹9,500</b>
                      <span style={{ fontSize: '10px', color: '#16a34a', fontWeight: 800 }}>SETTLED</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeModal === 'history' && (
              <>
                <div className="pk-modal-head">
                  <div>
                    <h3>🕘 Rental History &amp; Milestones</h3>
                    <p>Review completed leases and visit schedule logs</p>
                  </div>
                  <button
                    type="button"
                    className="pk-modal-close-btn"
                    onClick={() => setActiveModal(null)}
                  >
                    ✕
                  </button>
                </div>
                <div style={{ padding: '24px 0', textAlign: 'center', color: '#64748b', fontSize: '12.5px' }}>
                  <p>✨ Current lease is active with 100% on-time payment track record.</p>
                </div>
              </>
            )}

            {activeModal === 'support' && (
              <>
                <div className="pk-modal-head">
                  <div>
                    <h3>❓ Help &amp; Support</h3>
                    <p>24/7 PointKey Resident Care Desk</p>
                  </div>
                  <button
                    type="button"
                    className="pk-modal-close-btn"
                    onClick={() => setActiveModal(null)}
                  >
                    ✕
                  </button>
                </div>
                <div style={{ display: 'grid', gap: '10px', fontSize: '13px' }}>
                  <div style={{ background: '#fff', padding: '14px', borderRadius: '12px', border: '1px solid #ebe1c9' }}>
                    <b>📞 Resident Helpline:</b> +91 98765 43210 (Mon - Sun, 8 AM - 10 PM)
                  </div>
                  <div style={{ background: '#fff', padding: '14px', borderRadius: '12px', border: '1px solid #ebe1c9' }}>
                    <b>💬 Live NestAI Assistant:</b> Click the chat bubble at the bottom right.
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
