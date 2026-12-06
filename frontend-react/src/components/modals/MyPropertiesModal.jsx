import React, { useState, useEffect, useRef } from 'react';
import { 
  X, 
  Home, 
  MapPin, 
  Camera, 
  Video, 
  FileText, 
  CheckCircle2, 
  Clock, 
  Search, 
  AlertCircle, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  PlusCircle,
  ShieldCheck,
  RefreshCw
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../utils/currencyFormatter';
import api from '../../services/api';
import { subscribeRealtime } from '../../services/realtimeSync';
import { resolveMediaUrl, DEFAULT_ANGLE_PLACEHOLDERS } from '../../utils/mediaStorage';

/**
 * Robust Error Boundary to guarantee the screen never goes blank
 */
class SafeModalBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('SafeModalBoundary caught error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 text-center space-y-3 bg-amber-50 rounded-2xl border border-amber-200">
          <AlertCircle size={32} className="text-amber-600 mx-auto" />
          <h3 className="text-sm font-black text-amber-900">Something went wrong displaying properties</h3>
          <p className="text-xs text-amber-700">Please try refreshing or post a new property.</p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, error: null });
              if (this.props.onRetry) this.props.onRetry();
            }}
            className="px-4 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw size={12} />
            <span>Retry</span>
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Safely normalize photos to [{ url, label }]
function getSafePhotos(rawPhotos) {
  if (!rawPhotos) return [];
  let list = rawPhotos;
  if (typeof list === 'string') {
    try {
      list = JSON.parse(list);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  const ROOM_FALLBACKS = DEFAULT_ANGLE_PLACEHOLDERS;
  return list.map((item, idx) => {
    let rawUrl = typeof item === 'string' ? item : (item?.url || item?.preview || item?.dataUrl || '');
    let url = resolveMediaUrl(rawUrl);
    if (!url || url.includes('hero-slide-1.jpg')) {
      url = ROOM_FALLBACKS[idx % 3];
    }
    return {
      url,
      preview: resolveMediaUrl(item?.preview || item?.dataUrl || url),
      label: (typeof item === 'object' && item?.label) ? item.label : `Angle ${idx + 1}`,
    };
  }).filter((p) => typeof p.url === 'string' && p.url.trim().length > 0);
}

// Safely format location as a string
function getSafeLocation(prop) {
  if (!prop) return 'Kolkata, WB';
  if (typeof prop.location === 'string' && prop.location.trim().length > 0) {
    return prop.location.trim();
  }
  const parts = [];
  if (typeof prop.locality === 'string' && prop.locality.trim()) parts.push(prop.locality.trim());
  if (typeof prop.city === 'string' && prop.city.trim()) parts.push(prop.city.trim());
  return parts.length > 0 ? parts.join(', ') : 'Kolkata, WB';
}

// Safely format rules
function getSafeRules(prop) {
  if (!prop) return 'Standard house rules';
  if (typeof prop.rules_and_regulations === 'string' && prop.rules_and_regulations.trim().length > 0) {
    return prop.rules_and_regulations.trim();
  }
  if (Array.isArray(prop.rules)) {
    return prop.rules.filter((r) => typeof r === 'string').join(', ') || 'Standard house rules';
  }
  if (typeof prop.rules === 'string' && prop.rules.trim().length > 0) {
    return prop.rules.trim();
  }
  return 'Standard house rules';
}

// Safely extract numerical GPS
function getSafeGPS(prop) {
  if (!prop) return null;
  let lat = null;
  let lng = null;
  if (prop.lat != null && !isNaN(Number(prop.lat))) lat = Number(prop.lat);
  if (prop.lng != null && !isNaN(Number(prop.lng))) lng = Number(prop.lng);
  if (lat == null && prop.location && typeof prop.location === 'object') {
    if (prop.location.lat != null && !isNaN(Number(prop.location.lat))) lat = Number(prop.location.lat);
    else if (prop.location.y != null && !isNaN(Number(prop.location.y))) lat = Number(prop.location.y);
    if (prop.location.lng != null && !isNaN(Number(prop.location.lng))) lng = Number(prop.location.lng);
    else if (prop.location.x != null && !isNaN(Number(prop.location.x))) lng = Number(prop.location.x);
  }
  if (lat != null && lng != null) {
    return { lat, lng };
  }
  return null;
}

export default function MyPropertiesModal({ isOpen, onClose, onOpenPostProperty, onOpenVisitRequests, initialView = 'ALL' }) {
  const { user } = useAuth();
  const [properties, setProperties] = useState([]);
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [videoUploadBusy, setVideoUploadBusy] = useState(null);
  const [bookingFilter, setBookingFilter] = useState('ALL'); // 'ALL' | 'UNBOOKED' | 'BOOKED'
  const [viewFilter, setViewFilter] = useState('ALL');
  const requestSequence = useRef(0);
  const requestInFlight = useRef(false);
  const latestPropertiesRef = useRef([]);

  // Sync properties posted by this user from instant session/localStorage & backend without flickering
  const loadUserProperties = async (isInitial = false) => {
    if (requestInFlight.current) return;
    requestInFlight.current = true;
    const requestId = ++requestSequence.current;
    try {
      const cacheKey = user?.id ? `pk_my_listings:${user.id}` : 'pk_my_listings_guest';
      let cachedSessionList = null;
      try {
        const cachedRaw = sessionStorage.getItem(cacheKey);
        const parsed = cachedRaw ? JSON.parse(cachedRaw) : null;
        if (Array.isArray(parsed) && parsed.length > 0) {
          cachedSessionList = parsed;
        }
      } catch {}

      // 1. Build base map from session cache / current live state + localStorage (never regress on background polls)
      let localPosted = [];
      let pendingAdmin = [];
      let verifiedAdmin = [];

      try {
        localPosted = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
        if (!Array.isArray(localPosted)) localPosted = [];
      } catch { localPosted = []; }

      try {
        pendingAdmin = JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]');
        if (!Array.isArray(pendingAdmin)) pendingAdmin = [];
      } catch { pendingAdmin = []; }

      try {
        verifiedAdmin = JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]');
        if (!Array.isArray(verifiedAdmin)) verifiedAdmin = [];
      } catch { verifiedAdmin = []; }

      const propMap = new Map();

      // Seed with local posted
      localPosted.forEach((p) => {
        if (p && p.id) {
          propMap.set(String(p.id), { ...p });
        }
      });

      // Overlay pending admin status updates (e.g. UNDER_REVIEW)
      pendingAdmin.forEach((p) => {
        if (p && p.id) {
          const key = String(p.id);
          propMap.set(key, propMap.has(key) ? { ...propMap.get(key), ...p } : { ...p });
        }
      });

      // Overlay verified admin status updates
      verifiedAdmin.forEach((p) => {
        if (p && p.id) {
          const key = String(p.id);
          propMap.set(key, {
            ...(propMap.get(key) || {}),
            ...p,
            verification_status: 'VERIFIED',
            verified: true,
            is_verified: true,
          });
        }
      });

      // Overlay already-known session/live items so server-synced properties (e.g. F04) NEVER vanish mid-poll
      (cachedSessionList || []).forEach((p) => {
        if (p && p.id) {
          const key = String(p.id);
          propMap.set(key, { ...(propMap.get(key) || {}), ...p });
        }
      });
      latestPropertiesRef.current.forEach((p) => {
        if (p && p.id) {
          const key = String(p.id);
          propMap.set(key, { ...(propMap.get(key) || {}), ...p });
        }
      });

      const filterAndSortListings = (mapObj) => {
        const list = Array.from(mapObj.values()).filter((p) => {
          if (!p || typeof p !== 'object') return false;
          if (!user) return true;
          const uEmail = user.email ? String(user.email).toLowerCase().trim() : '';
          const pEmail = p.owner_email ? String(p.owner_email).toLowerCase().trim() : '';
          const uPhone = user.phone ? String(user.phone).replace(/\D/g, '') : '';
          const pPhone = (p.owner_phone || p.phone) ? String(p.owner_phone || p.phone).replace(/\D/g, '') : '';
          const uId = user.id ? String(user.id) : '';
          const pOwnerId = p.owner_id ? String(p.owner_id) : '';

          if (uId && pOwnerId && uId === pOwnerId) return true;
          if (uEmail && pEmail && uEmail === pEmail) return true;
          if (uPhone && pPhone && uPhone === pPhone) return true;
          return false;
        });
        list.sort((a, b) => new Date(b.created_at || b.submitted_at || 0) - new Date(a.created_at || a.submitted_at || 0));
        return list;
      };

      // Only populate initial placeholder data on first open; never overwrite live state on background polls!
      if (isInitial) {
        const instantList = filterAndSortListings(propMap);
        if (instantList.length > 0) {
          latestPropertiesRef.current = instantList;
          setProperties(instantList);
          setLoading(false);
        } else {
          setLoading(true);
        }
      }

      // 2. Fetch authoritative fresh state from backend API
      let serverListings = null;
      try {
        const token = localStorage.getItem('prent_token');
        if (token) {
          const res = await api.get('/properties/owner/my-listings');
          if (res.data?.listings && Array.isArray(res.data.listings)) {
            serverListings = res.data.listings;
          }
        }
      } catch {
        // quiet fallback
      }

      let finalMap = propMap;
      if (serverListings !== null) {
        // Backend is authoritative for this owner's DB properties; keep only pending offline items not yet on server
        finalMap = new Map();
        const serverIds = new Set(serverListings.map((s) => String(s?.id)));
        const serverCodes = new Set(serverListings.map((s) => String(s?.property_code || '')).filter(Boolean));
        serverListings.forEach((srv) => {
          if (!srv?.id) return;
          const prev = propMap.get(String(srv.id)) || {};
          finalMap.set(String(srv.id), { ...prev, ...srv });
        });
        // Preserve purely offline/un-synced items (if any) whose ID isn't in DB yet
        propMap.forEach((lp, key) => {
          const code = lp.property_code ? String(lp.property_code) : '';
          if (!serverIds.has(key) && !(code && serverCodes.has(code)) && String(lp.id).startsWith('prop-')) {
            finalMap.set(key, lp);
          }
        });
      }

      const userListings = filterAndSortListings(finalMap);
      if (requestId === requestSequence.current) {
        const prev = latestPropertiesRef.current;
        const unchanged =
          prev.length === userListings.length &&
          prev.every((p, idx) => {
            const n = userListings[idx];
            return (
              p &&
              n &&
              String(p.id) === String(n.id) &&
              String(p.verification_status || '') === String(n.verification_status || '') &&
              String(p.booking_status || '') === String(n.booking_status || '') &&
              String(p.title || '') === String(n.title || '') &&
              Number(p.rent_amount || 0) === Number(n.rent_amount || 0)
            );
          });
        if (!unchanged) {
          latestPropertiesRef.current = userListings;
          setProperties(userListings);
        }
        try { sessionStorage.setItem(cacheKey, JSON.stringify(userListings)); } catch {}
      }
    } catch (err) {
      console.warn('Failed to load user properties:', err);
      if (requestId === requestSequence.current && latestPropertiesRef.current.length === 0) {
        setProperties([]);
      }
    } finally {
      if (requestId === requestSequence.current && isInitial) setLoading(false);
      requestInFlight.current = false;
    }
  };

  const replaceWalkthroughVideo = async (property, file) => {
    if (!file) return;
    setVideoUploadBusy(String(property.id));
    try {
      const formData = new FormData();
      formData.append('file', file, file.name);
      const { data } = await api.patch(`/properties/${property.id}/video`, formData, { timeout: 120000 });
      const updateList = (list) => list.map((item) => String(item.id) === String(property.id)
        ? { ...item, video_url: data.video_url, video_name: data.video_name, video_size_mb: (file.size / 1048576).toFixed(1) }
        : item);
      setProperties((current) => updateList(current));
      for (const key of ['prent_user_posted_properties', 'prent_pending_admin_properties', 'prent_verified_admin_properties']) {
        try {
          const list = JSON.parse(localStorage.getItem(key) || '[]');
          if (Array.isArray(list)) localStorage.setItem(key, JSON.stringify(updateList(list)));
        } catch { /* The server copy is saved; ignore an unavailable local cache. */ }
      }
      window.dispatchEvent(new Event('storage'));
      window.alert('Owner walkthrough video uploaded and saved.');
    } catch (error) {
      window.alert(error.response?.data?.message || 'Video upload failed. Please try again.');
    } finally {
      setVideoUploadBusy(null);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setViewFilter(initialView);
      setBookingFilter('ALL');
      loadUserProperties(true);
      const interval = setInterval(() => loadUserProperties(false), 12000);
      return () => clearInterval(interval);
    }
  }, [isOpen, user?.id, initialView]);

  // Real-time listener: status changes by Admin update immediately across all open tabs!
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleStatusSync = () => {
      loadUserProperties(false);
    };

    const unsubscribe = subscribeRealtime(() => {
      loadUserProperties(false);
    });

    window.addEventListener('prent_property_status_changed', handleStatusSync);
    window.addEventListener('prent_property_verified', handleStatusSync);
    window.addEventListener('prent_property_modified', handleStatusSync);
    window.addEventListener('prent_new_pending_property', handleStatusSync);
    window.addEventListener('prent_property_added', handleStatusSync);
    window.addEventListener('storage', handleStatusSync);

    return () => {
      unsubscribe();
      window.removeEventListener('prent_property_status_changed', handleStatusSync);
      window.removeEventListener('prent_property_verified', handleStatusSync);
      window.removeEventListener('prent_property_modified', handleStatusSync);
      window.removeEventListener('prent_new_pending_property', handleStatusSync);
      window.removeEventListener('prent_property_added', handleStatusSync);
      window.removeEventListener('storage', handleStatusSync);
    };
  }, [isOpen, user?.id]);

  if (!isOpen) return null;

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[#fffaf0] border border-[#d8cba9] rounded-2xl sm:rounded-3xl max-w-2xl w-full p-4 sm:p-7 shadow-2xl relative my-2 sm:my-6 text-[#17324D] max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <SafeModalBoundary onRetry={loadUserProperties}>
          {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[#e5dac4] shrink-0">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#e0ece6] text-[#1f4d3f] text-[10px] font-extrabold uppercase tracking-wide">
                  {initialView === 'PENDING' ? 'PENDING APPROVALS' : initialView === 'UNBOOKED' ? 'ACTIVE LISTINGS' : initialView === 'BOOKED' ? 'BOOKED PROPERTIES' : 'MY LISTINGS & VERIFICATION TRACKER'}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-black">
                  {properties.length} {properties.length === 1 ? 'Property' : 'Properties'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#17324D] mt-1 flex items-center gap-2">
                <span>{initialView === 'PENDING' ? 'Pending Approvals' : initialView === 'UNBOOKED' ? 'Active Listings' : initialView === 'BOOKED' ? 'Booked Properties' : '🏠 My Posted Properties'}</span>
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Track real-time admin review status, electricity bill verification, and live tenant visibility.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-3">
              {properties.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm('Clear all properties in this view?')) return;
                    const idsToClear = properties.map((p) => String(p.id));
                    setProperties([]);
                    for (const key of ['prent_user_posted_properties', 'prent_pending_admin_properties', 'prent_verified_admin_properties']) {
                      try {
                        const raw = JSON.parse(localStorage.getItem(key) || '[]');
                        if (Array.isArray(raw)) {
                          localStorage.setItem(key, JSON.stringify(raw.filter((item) => !idsToClear.includes(String(item.id)))));
                        }
                      } catch {}
                    }
                    idsToClear.forEach((pid) => { api.delete(`/properties/${encodeURIComponent(pid)}`).catch(() => {}); });
                  }}
                  className="px-3 py-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition cursor-pointer"
                >
                  Clear All
                </button>
              )}
              {onOpenVisitRequests && (
                <button
                  type="button"
                  onClick={onOpenVisitRequests}
                  className="px-3 py-1.5 rounded-xl border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition flex items-center gap-1.5 shadow-xs"
                >
                  <span>📅 Visit Requests</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-[#f6efdf] hover:bg-[#ebdcc0] text-[#17324D] flex items-center justify-center text-sm font-bold transition cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Booking & Status Filter Tabs */}
          {properties.length > 0 && initialView === 'ALL' && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-b border-[#e5dac4] pb-2 text-xs shrink-0">
              <button
                type="button"
                onClick={() => { setViewFilter('ALL'); setBookingFilter('ALL'); }}
                className={`px-3 py-1 rounded-xl font-bold transition cursor-pointer ${
                  viewFilter === 'ALL' && bookingFilter === 'ALL'
                    ? 'bg-[#17324D] text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:text-slate-900 border border-slate-200'
                }`}
              >
                All ({properties.length})
              </button>
              <button
                type="button"
                onClick={() => { setViewFilter('ALL'); setBookingFilter('UNBOOKED'); }}
                className={`px-3 py-1 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  viewFilter === 'UNBOOKED' || (viewFilter === 'ALL' && bookingFilter === 'UNBOOKED')
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-emerald-800 hover:bg-emerald-50 border border-emerald-200'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                My Listings (Unbooked) ({properties.filter((p) => String(p.booking_status || '').toUpperCase() !== 'BOOKED').length})
              </button>
              <button
                type="button"
                onClick={() => { setViewFilter('ALL'); setBookingFilter('BOOKED'); }}
                className={`px-3 py-1 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  viewFilter === 'BOOKED' || (viewFilter === 'ALL' && bookingFilter === 'BOOKED')
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'bg-white text-purple-800 hover:bg-purple-50 border border-purple-200'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
                Booked Properties ({properties.filter((p) => String(p.booking_status || '').toUpperCase() === 'BOOKED').length})
              </button>
              <button
                type="button"
                onClick={() => { setViewFilter('PENDING'); setBookingFilter('ALL'); }}
                className={`px-3 py-1 rounded-xl font-bold transition flex items-center gap-1.5 cursor-pointer ${
                  viewFilter === 'PENDING'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-white text-amber-800 hover:bg-amber-50 border border-amber-200'
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                Under Review ({properties.filter((p) => ['PENDING', 'UNDER_REVIEW'].includes(String(p.verification_status || (p.verified ? 'VERIFIED' : 'PENDING')).toUpperCase())).length})
              </button>
            </div>
          )}

          {/* Property List Body */}
          <div className="overflow-y-auto py-3 space-y-3.5 flex-1 pr-1">
            {loading && properties.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-3 my-auto" role="status" aria-live="polite">
                <RefreshCw size={24} className="mx-auto animate-spin text-[#1f4d3f]" />
                <h3 className="text-sm font-bold text-slate-700">Loading your properties…</h3>
              </div>
            ) : properties.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-3 my-auto">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-[#f4ebe0] text-slate-400 flex items-center justify-center">
                  <Home size={32} />
                </div>
                <h3 className="text-base font-black text-slate-700">No Properties Posted Yet</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  Have a flat, PG, or room to rent? Post it for free directly with zero brokerage and reach thousands of verified tenants!
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    if (onOpenPostProperty) onOpenPostProperty();
                  }}
                  className="mt-2 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF9A1F] hover:bg-[#ea580c] text-white text-xs font-black shadow-md transition cursor-pointer"
                >
                  <PlusCircle size={16} />
                  <span>Post Your Property Free</span>
                </button>
              </div>
            ) : (() => {
              const filteredProperties = properties.filter((p) => {
                const verification = String(p.verification_status || (p.verified ? 'VERIFIED' : 'PENDING')).toUpperCase();
                if (viewFilter === 'PENDING') return ['PENDING', 'UNDER_REVIEW'].includes(verification);
                if (viewFilter === 'UNBOOKED' || bookingFilter === 'UNBOOKED') return String(p.booking_status || '').toUpperCase() !== 'BOOKED';
                if (viewFilter === 'BOOKED' || bookingFilter === 'BOOKED') return String(p.booking_status || '').toUpperCase() === 'BOOKED';
                return true;
              });

              if (filteredProperties.length === 0) {
                return (
                  <div className="py-10 px-4 text-center space-y-3 my-auto">
                    <h3 className="text-sm font-black text-slate-700">No properties in this tab</h3>
                    <p className="text-xs text-slate-500">
                      {initialView === 'PENDING'
                        ? 'No properties are waiting for review.'
                        : initialView === 'UNBOOKED'
                        ? 'You have no unbooked listings.'
                        : initialView === 'BOOKED'
                        ? 'You have no booked properties.'
                        : `You have ${properties.length} posted ${properties.length === 1 ? 'property' : 'properties'}.`}
                    </p>
                  </div>
                );
              }

              return filteredProperties.map((prop) => {
                const status = String(prop.verification_status || (prop.verified ? 'VERIFIED' : 'PENDING')).toUpperCase();
                const isExpanded = expandedId === prop.id;
                const safePhotos = getSafePhotos(prop.photos);
                const safeLocation = getSafeLocation(prop);
                const safeRules = getSafeRules(prop);
                const safeGPS = getSafeGPS(prop);
                const ownerPhone = (prop.owner_phone || prop.phone) ? String(prop.owner_phone || prop.phone) : '';
                const altPhone = prop.alternate_phone ? String(prop.alternate_phone) : '';

                return (
                  <div
                    key={prop.id || Math.random()}
                    className="bg-white border-2 border-[#d8cba9] rounded-2xl p-4 shadow-md ring-1 ring-[#e5dac4] hover:border-[#1f4d3f]/60 hover:shadow-lg hover:ring-[#1f4d3f]/20 transition-all duration-200 space-y-3"
                  >
                    {/* Top Bar: Code, Category, Price & Live Status Badge */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[10px] font-black uppercase tracking-wider">
                          {prop.property_code || 'PROP'} · {prop.lister_type || 'Owner'}
                        </span>
                        <span className="text-xs font-black text-[#1f4d3f]">
                          {String(prop.subtype || prop.sub_type || prop.category || 'Rental')}
                        </span>
                      </div>

                      {/* LIVE VERIFICATION & BOOKING STATUS BADGE */}
                      <div className="flex items-center gap-1.5">
                        {prop.booking_status === 'BOOKED' ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-300 text-[10px] font-black">
                            🔒 BOOKED (Fee Paid)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 text-[10px] font-black border border-emerald-200">
                            🟢 Live &amp; Unbooked
                          </span>
                        )}

                        {status === 'PENDING' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[11px] font-black shadow-2xs animate-pulse">
                            <Clock size={12} className="text-amber-600" />
                            <span>⏳ Pending Verification</span>
                          </span>
                        )}
                        {status === 'UNDER_REVIEW' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-300 text-[11px] font-black shadow-2xs">
                            <Search size={12} className="text-sky-600 animate-spin" />
                            <span>🔍 Under Review</span>
                          </span>
                        )}
                        {status === 'VERIFIED' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-300 text-[11px] font-black shadow-2xs">
                            <CheckCircle2 size={12} className="text-emerald-600" />
                            <span>✅ Verified</span>
                          </span>
                        )}
                        {status === 'REJECTED' && (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-800 border border-rose-300 text-[11px] font-black shadow-2xs">
                            <AlertCircle size={12} className="text-rose-600" />
                            <span>❌ Rejected</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Property Title & Rent */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-black text-[#17324D] leading-snug">
                          {prop.title || 'Property Listing'}
                        </h4>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin size={13} className="text-emerald-700 shrink-0" />
                          <span>{prop.exact_address ? `${prop.exact_address}, ` : ''}{safeLocation}</span>
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="text-sm font-black text-emerald-700 block">
                          {formatINR(prop.rent_amount || prop.price || 0)}<span className="text-[10px] font-normal text-slate-500">/mo</span>
                        </span>
                        <span className="text-[10px] text-slate-400 block">
                          Deposit: ₹{Number(prop.advance_amount || prop.deposit || 0)}
                        </span>
                      </div>
                    </div>

                    {/* Status Explanation Box */}
                    <div className={`p-2.5 rounded-xl text-xs font-semibold leading-relaxed border ${
                      status === 'PENDING'
                        ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                        : status === 'UNDER_REVIEW'
                        ? 'bg-sky-50/70 border-sky-200 text-sky-900'
                        : status === 'VERIFIED'
                        ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50/70 border-rose-200 text-rose-900'
                    }`}>
                      {status === 'PENDING' && (
                        <p>
                          ⏳ <strong>Status: Pending Verification.</strong> Your property submission with 3-angle photos, video, and electricity bill has been received. Our admin team will begin review shortly.
                        </p>
                      )}
                      {status === 'UNDER_REVIEW' && (
                        <p>
                          🔍 <strong>Status: Under Review.</strong> PointKey Administration is currently reviewing your property details, GPS satellite coordinates, and previous month&apos;s electricity bill.
                        </p>
                      )}
                      {status === 'VERIFIED' && (
                        <p>
                          🎉 <strong>Status: Verified &amp; Published!</strong> Your property has passed all authenticity and zero-brokerage checks. It is now visible to all tenants searching in {typeof prop.city === 'string' ? prop.city : 'your area'}.
                        </p>
                      )}
                      {status === 'REJECTED' && (
                        <p>
                          ⚠️ <strong>Status: Verification Rejected.</strong> The submitted electricity bill or location could not be verified. Please contact PointKey Support or re-submit genuine proof.
                        </p>
                      )}
                    </div>

                    {/* Collapsible Details & Individual Remove */}
                    <div className="pt-1">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleExpand(prop.id)}
                          className="text-xs font-bold text-slate-600 hover:text-[#17324D] flex items-center gap-1 transition cursor-pointer"
                        >
                          <span>{isExpanded ? 'Hide Details' : 'View Full Details & Documents'}</span>
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.confirm(`Remove "${prop.title || 'this property'}"?`)) return;
                            const pid = String(prop.id);
                            setProperties((prev) => prev.filter((item) => String(item.id) !== pid));
                            for (const key of ['prent_user_posted_properties', 'prent_pending_admin_properties', 'prent_verified_admin_properties']) {
                              try {
                                const raw = JSON.parse(localStorage.getItem(key) || '[]');
                                if (Array.isArray(raw)) {
                                  localStorage.setItem(key, JSON.stringify(raw.filter((item) => String(item.id) !== pid)));
                                }
                              } catch {}
                            }
                            api.delete(`/properties/${encodeURIComponent(pid)}`).catch(() => {});
                          }}
                          className="px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold transition cursor-pointer"
                          title="Remove this property"
                        >
                          Remove
                        </button>
                      </div>

                      {isExpanded && (
                        <div className="mt-3 pt-3 border-t border-slate-100 space-y-3 text-xs">
                          {/* 3 Photos */}
                          {safePhotos.length > 0 && (
                            <div>
                              <span className="block text-[11px] font-black text-slate-700 mb-1.5 flex items-center gap-1">
                                <Camera size={13} className="text-[#FF9A1F]" />
                                <span>Uploaded Photos ({safePhotos.length} Angles):</span>
                              </span>
                              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                                {safePhotos.map((ph, idx) => (
                                  <div key={idx} className="rounded-lg overflow-hidden border border-slate-200">
                                    <img 
                                      src={ph.url} 
                                      alt={ph.label} 
                                      className="w-full h-18 object-cover bg-slate-100" 
                                      onError={(e) => { 
                                        e.currentTarget.src = DEFAULT_ANGLE_PLACEHOLDERS[idx % 3];
                                      }}
                                    />
                                    <span className="block text-[9px] font-bold text-center py-0.5 bg-slate-50 truncate px-1 text-slate-600">
                                      {ph.label}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Video & Electricity Bill Tags */}
                          <div className="flex flex-wrap gap-2 text-[11px]">
                            {(prop.video_name || prop.video_url || prop.video_size_mb) && (
                              <div className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-800 border border-sky-200 font-bold flex items-center gap-1.5">
                                <Video size={13} />
                                <span>Walkthrough Video: {prop.video_name || `${prop.video_size_mb || ''} MB`}</span>
                              </div>
                            )}
                            <label className="px-2.5 py-1 rounded-lg bg-white text-sky-800 border border-sky-300 font-bold flex items-center gap-1.5 cursor-pointer hover:bg-sky-50">
                              <Video size={13} />
                              <span>{videoUploadBusy === String(prop.id) ? 'Uploading video…' : (prop.video_url ? 'Replace walkthrough video' : 'Upload walkthrough video')}</span>
                              <input
                                type="file"
                                accept="video/mp4,video/webm,video/quicktime"
                                className="sr-only"
                                disabled={videoUploadBusy === String(prop.id)}
                                onChange={(event) => {
                                  const file = event.target.files?.[0];
                                  event.target.value = '';
                                  replaceWalkthroughVideo(prop, file);
                                }}
                              />
                            </label>

                            {(prop.electricity_bill_uploaded || prop.electricity_bill_name || prop.electricity_bill_url) && (
                              <div className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 font-bold flex items-center gap-1.5">
                                <FileText size={13} />
                                <span>Current Bill: {prop.electricity_bill_name || 'Uploaded & Verified'}</span>
                              </div>
                            )}

                            {safeGPS && (
                              <a
                                href={`https://www.google.com/maps?q=${safeGPS.lat},${safeGPS.lng}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold flex items-center gap-1 hover:bg-emerald-100 transition"
                              >
                                <MapPin size={13} className="text-emerald-700" />
                                <span>Live GPS: {safeGPS.lat.toFixed(4)}, {safeGPS.lng.toFixed(4)}</span>
                                <ExternalLink size={10} />
                              </a>
                            )}
                          </div>

                          {/* Rules & Contact */}
                          <div className="bg-[#fcfaf5] p-2.5 rounded-xl border border-[#ebe1c9] space-y-1 text-[11px]">
                            <p>
                              <strong>Contact:</strong> {prop.owner_name || 'Property Lister'} · 📞 +91 {ownerPhone || 'N/A'} {altPhone ? `· Alt: +91 ${altPhone}` : ''}
                            </p>
                            <p>
                              <strong>Rules:</strong> {safeRules}
                            </p>
                            <p className="text-slate-400 text-[10px]">
                              Submitted on: {new Date(prop.created_at || prop.submitted_at || Date.now()).toLocaleString()}
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              });
            })()}
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-[#e5dac4] flex items-center justify-between shrink-0 mt-1">
            <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
              <ShieldCheck size={14} className="text-[#1f4d3f]" />
              <span>PointKey Zero-Brokerage Authenticity Shield</span>
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                if (onOpenPostProperty) onOpenPostProperty();
              }}
              className="px-4 py-2 rounded-xl bg-[#1f4d3f] hover:bg-[#15382e] text-white text-xs font-black shadow-sm transition flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle size={14} />
              <span>Post Another Property</span>
            </button>
          </div>
        </SafeModalBoundary>
      </div>
    </div>
  );
}
