import { useEffect, useState } from 'react';
import { useParams, Link, useNavigate, useLocation as useRouterLocation } from 'react-router-dom';
import { 
  MapPin, 
  ShieldCheck, 
  Phone, 
  Mail, 
  MessageCircle, 
  BedDouble, 
  Bath, 
  Zap, 
  Droplets, 
  CalendarClock, 
  Flag, 
  Undo2, 
  CheckCircle2, 
  Utensils, 
  Ruler, 
  Home as HomeIcon,
  Lock,
  Unlock,
  ExternalLink,
  Sparkles,
  CalendarDays,
  Clock,
  Check,
  X,
  Loader2
} from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import BottomNav from '../../components/common/BottomNav';
import TimestampGallery from '../../components/property/TimestampGallery';
import RatingStars from '../../components/ui/RatingStars';
import Badge from '../../components/ui/Badge';
import Toast from '../../components/common/Toast';
import Skeleton from '../../components/ui/Skeleton';
import api from '../../services/api';
import { formatINR } from '../../utils/currencyFormatter';
import { useAuth } from '../../context/AuthContext';
import { subscribeRealtime } from '../../services/realtimeSync';
import { resolveMediaUrl, isStockFallbackImageUrl } from '../../utils/mediaStorage';
import { formatDate } from '../../utils/dateTimestampHelper';
import { preloadPaymentCheckout, preloadVisitBooking } from '../../utils/routePreloaders';
import { cacheProperty, getCachedProperty as getMemoryCachedProperty } from '../../utils/propertyCache';

function isVerifiedProperty(property) {
  const status = String(property?.verification_status || '').toUpperCase();
  return status ? status === 'VERIFIED' : property?.verified === true;
}

function getSafeRouteProperty(property, id) {
  if (!property || (String(property.id) !== String(id) && String(property.property_code) !== String(id))) return null;
  if (!isVerifiedProperty(property)) return null;
  // Route state improves perceived speed, but the server remains authoritative
  // for the address, verification docs, and owner contact privacy gate.
  return {
    ...property,
    media: getPropertyMedia(property),
    exact_address: null,
    location: null,
    owner_name: null,
    owner: null,
    owner_phone: null,
    owner_whatsapp: null,
    owner_email: null,
    owner_alt_phone: null,
    alternate_phone: null,
    owner_address: null,
    ownership_doc_url: null,
    id_proof_url: null,
    tax_receipt_url: null,
    electricity_bill_url: null,
    nearby_landmarks: null,
    privacy_locked: true,
  };
}

function getPropertyMedia(property) {
  let photos = property?.photos;
  if (typeof photos === 'string') {
    try { photos = JSON.parse(photos); } catch { photos = []; }
  }
  if (!Array.isArray(photos)) photos = [];

  const source = [...photos, ...(Array.isArray(property?.media) ? property.media : [])];
  const media = source.filter((photo) => String(photo?.media_type || photo?.type || '').toUpperCase() !== 'VIDEO').map((photo, index) => {
    const candidates = typeof photo === 'string'
      ? [photo]
      : [photo?.media_url, photo?.url, photo?.preview, photo?.dataUrl];
    const mediaUrl = candidates.map(resolveMediaUrl).find((candidateUrl) => candidateUrl && !isStockFallbackImageUrl(candidateUrl));
    if (!mediaUrl) return null;
    return {
      ...(photo && typeof photo === 'object' ? photo : {}),
      id: photo?.id || `owner-angle-${index + 1}`,
      room_tag: photo?.room_tag || photo?.label || `Angle ${index + 1}`,
      media_type: 'IMAGE',
      media_url: mediaUrl,
      preview: resolveMediaUrl(photo?.preview || photo?.dataUrl || mediaUrl),
      category: photo?.category || 'ROOM',
      captured_date: photo?.captured_date || property?.created_at || new Date().toISOString(),
    };
  }).filter(Boolean);

  const uniqueMedia = [...new Map(media.map((item) => [item.media_url, item])).values()];
  if (uniqueMedia.length > 0) return uniqueMedia;
  const cover = [property?.cover_url, property?.image, ...(Array.isArray(property?.images) ? property.images : [])]
    .map(resolveMediaUrl)
    .find((candidateUrl) => candidateUrl && !candidateUrl.includes('hero-slide-1.jpg'));
  if (!cover) return [];
  return [{ id: 'property-cover', room_tag: 'Main View', media_type: 'IMAGE', media_url: cover, preview: cover }];
}

function getCachedProperty(id) {
  const mem = getMemoryCachedProperty(id);
  const candidates = mem && isVerifiedProperty(mem) ? [mem] : [];
  try {
    const cached = [
      ...JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]'),
      ...JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]'),
      ...JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]'),
    ];
    candidates.push(...cached.filter((item) =>
      (String(item?.id) === String(id) || String(item?.property_code) === String(id)) && isVerifiedProperty(item)
    ));
  } catch {}
  return candidates
    .filter((candidate) => String(candidate.id) === String(id) || String(candidate.property_code) === String(id))
    .sort((a, b) => getPropertyMedia(b).length - getPropertyMedia(a).length)[0] || null;
}

function getRichestVerifiedProperty(id, ...properties) {
  return properties
    .filter((candidate) => candidate && isVerifiedProperty(candidate))
    .filter((candidate) => String(candidate.id) === String(id))
    .sort((a, b) => getPropertyMedia(b).length - getPropertyMedia(a).length)[0] || null;
}

function hasDisplayValue(value) {
  if (value === null || value === undefined) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  if (typeof value === 'number') return Number.isFinite(value) && value > 0;
  if (typeof value === 'boolean') return true;
  if (Array.isArray(value)) return value.some(hasDisplayValue);
  return typeof value === 'object' && Object.values(value).some(hasDisplayValue);
}

function firstProvided(...values) {
  return values.find(hasDisplayValue);
}

function yesNo(value) {
  return value ? 'Yes' : 'No';
}

function prettify(value) {
  return String(value || '').replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function PropertyDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const routerLocation = useRouterLocation();
  const initialProperty = getSafeRouteProperty(
    getRichestVerifiedProperty(id, routerLocation.state?.property, getCachedProperty(id)),
    id
  );
  const hasInitialProperty = Boolean(initialProperty);
  const { user, openAuthModal } = useAuth();
  const isSuspended = user?.account_status === 'SUSPENDED';
  const isBlocked = user?.account_status === 'BLOCKED';

  const [property, setProperty] = useState(() => hasInitialProperty ? initialProperty : null);
  const [unlocked, setUnlocked] = useState(false);
  const [bookedByOther, setBookedByOther] = useState(false);
  const [loading, setLoading] = useState(!hasInitialProperty);
  const [toast, setToast] = useState(null);
  const [rating, setRating] = useState(0);

  // Visit Request States
  const [activeVisit, setActiveVisit] = useState(null);
  const [showVisitModal, setShowVisitModal] = useState(false);
  const [visitDate, setVisitDate] = useState('');
  const [visitSlot, setVisitSlot] = useState('10:00-11:00 AM');
  const [tenantContact, setTenantContact] = useState('');
  const [tenantNotes, setTenantNotes] = useState('');
  const [submittingVisit, setSubmittingVisit] = useState(false);

  useEffect(() => {
    // Do not carry the previous property's paid/unlocked UI state to a new ID.
    setUnlocked(false);
    setBookedByOther(false);
    const cachedProperty = getCachedProperty(id);
    const routeProperty = getSafeRouteProperty(
      getRichestVerifiedProperty(id, routerLocation.state?.property, cachedProperty),
      id
    );
    const routeMedia = getPropertyMedia(routeProperty);
    const cachedMedia = getPropertyMedia(cachedProperty);
    const initialProp = routeProperty
      ? {
          ...routeProperty,
          photos: routeMedia.length > 0 ? routeProperty.photos : cachedProperty?.photos || routeProperty.photos,
          media: routeMedia.length > 0 ? routeMedia : cachedMedia,
          cover_url: routeProperty.cover_url || cachedProperty?.cover_url,
        }
      : null;
    const hasRouteProperty = Boolean(initialProp);
    if (hasRouteProperty) {
      setProperty(initialProp);
      setLoading(false);
    } else {
      setProperty(null);
      setLoading(true);
    }
    api.get(`/properties/${id}`)
      .then(({ data }) => {
        if (data?.booked_by_other && !data?.unlocked) {
          setProperty(null);
          setBookedByOther(true);
          return;
        }
        let prop = data.property;
        if (String(prop?.verification_status || '').toUpperCase() !== 'VERIFIED') {
          setProperty(null);
          setToast({ type: 'info', message: 'This property will be available after admin verification.' });
          navigate('/tenant', { replace: true });
          return;
        }
        if (prop) {
          const cachedMediaForProperty = getPropertyMedia(cachedProperty);
          // Extract owner uploaded photos so tenant sees real images
          let photos = [];
          try {
            photos = typeof prop.photos === 'string' ? JSON.parse(prop.photos) : (Array.isArray(prop.photos) ? prop.photos : []);
          } catch { }

          try {
            const localProps = [
              ...JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]'),
              ...JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]'),
              ...JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]'),
            ];
            const matchedLocal = localProps.find(
              (lp) => String(lp.id) === String(id) || String(lp.property_code) === String(id)
            );
            if (matchedLocal) {
              let matchedPhotos = [];
              try {
                matchedPhotos = typeof matchedLocal.photos === 'string' ? JSON.parse(matchedLocal.photos) : (Array.isArray(matchedLocal.photos) ? matchedLocal.photos : []);
              } catch { }
              if (matchedPhotos.length > 0 && photos.length === 0) {
                photos = matchedPhotos;
              }
              if (!prop.video_url && matchedLocal.video_url) {
                prop.video_url = matchedLocal.video_url;
              }
            }
          } catch { }

          if (photos.length > 0) prop.photos = photos;
          prop.cover_url = resolveMediaUrl(prop.cover_url);
          prop.video_url = resolveMediaUrl(prop.video_url);
          const serverMedia = getPropertyMedia(prop);
          const mediaCandidates = [
            { media: serverMedia, source: prop },
            { media: cachedMediaForProperty, source: cachedProperty },
            { media: routeMedia, source: routeProperty },
          ].sort((a, b) => b.media.length - a.media.length);
          const bestMedia = mediaCandidates[0];
          prop.media = bestMedia.media;
          if (bestMedia.source && bestMedia.source !== prop) {
            if (bestMedia.source.photos) prop.photos = bestMedia.source.photos;
            if (!prop.cover_url && bestMedia.source.cover_url) prop.cover_url = bestMedia.source.cover_url;
          }
        }
        if (prop) {
          cacheProperty(prop);
        }
        setProperty(prop);
        setUnlocked(Boolean(data.unlocked));
        setBookedByOther(Boolean(data.booked_by_other));
      })
      .catch((err) => {
        if (err?.response?.status === 403 || err?.response?.data?.booked_by_other || err?.response?.data?.property_unavailable) {
          setProperty(null);
          setUnlocked(false);
          setBookedByOther(true);
          return;
        }
        // Locally cached pending listings must never bypass the public verification gate.
        // 1. Check local storage first for user-posted or admin-verified property!
        try {
          const localProps = [
            ...JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]'),
            ...JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]'),
            ...JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]'),
          ];
          const matched = localProps.find(
            (lp) => String(lp.id) === String(id) || String(lp.property_code) === String(id)
          );
          if (matched) {
            if (!isVerifiedProperty(matched)) {
              setProperty(null);
              setToast({ type: 'info', message: 'This property will be available after admin verification.' });
              navigate('/tenant', { replace: true });
              return;
            }
            const safeMatched = getSafeRouteProperty(matched, id);
            if (!safeMatched) {
              setProperty(null);
              setUnlocked(false);
              setToast({ type: 'info', message: 'This property will be available after admin verification.' });
              navigate('/tenant', { replace: true });
              return;
            }
            let photos = [];
            try {
              photos = typeof safeMatched.photos === 'string' ? JSON.parse(safeMatched.photos) : (Array.isArray(safeMatched.photos) ? safeMatched.photos : []);
            } catch { }
            if (photos.length > 0) safeMatched.photos = photos;
            const mediaList = getPropertyMedia(safeMatched);

            setProperty({
              ...safeMatched,
              cover_url: resolveMediaUrl(safeMatched.cover_url),
              video_url: resolveMediaUrl(safeMatched.video_url),
              rent_amount: safeMatched.rent_amount || safeMatched.price,
              advance_amount: safeMatched.advance_amount || safeMatched.deposit,
              locality: safeMatched.locality,
              city: safeMatched.city,
              media: mediaList,
            });
            setUnlocked(false);
            return;
          }
        } catch { }

        if (String(id).startsWith('prop-') || String(id).startsWith('dynamic-')) {
          setProperty(null);
          setToast({ type: 'info', message: 'This property will be available after admin verification.' });
          navigate('/tenant', { replace: true });
          return;
        }

        setToast({ type: 'error', message: 'Could not load this property' });
      })
      .finally(() => setLoading(false));
  }, [id]);

  // Details are visible immediately; warm the next likely screens while the
  // visitor reads, instead of waiting for a click to download their code.
  useEffect(() => {
    const warmNextRoutes = () => {
      preloadPaymentCheckout();
      preloadVisitBooking();
    };
    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(warmNextRoutes, { timeout: 1800 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timer = window.setTimeout(warmNextRoutes, 500);
    return () => window.clearTimeout(timer);
  }, []);

  // Refresh access from the API after a payment signal. Local browser flags are
  // never sufficient proof to reveal private location/contact details.
  useEffect(() => {
    const refreshPropertyAccess = async () => {
      try {
        const { data } = await api.get(`/properties/${id}`);
        if (data?.property) setProperty(data.property);
        setUnlocked(Boolean(data?.unlocked));
        setBookedByOther(Boolean(data?.booked_by_other));
      } catch (error) {
        setProperty((current) => getSafeRouteProperty(current, id) || current);
        setUnlocked(false);
        setBookedByOther(Boolean(error?.response?.data?.booked_by_other || error?.response?.data?.property_unavailable));
      }
    };

    const handleUnlock = () => refreshPropertyAccess();
    window.addEventListener('prent_property_unlocked', handleUnlock);

    const unsubscribe = subscribeRealtime((event) => {
      if (event?.type === 'PROPERTY_UNLOCKED' && String(event.payload?.property_id) === String(id)) {
        refreshPropertyAccess();
      }
      if (
        (event?.type === 'PROPERTY_STATUS' || event?.type === 'PROPERTY_SYNC') &&
        String(event.payload?.id) === String(id)
      ) {
        if (event.payload.status) {
          setProperty((prev) => (prev ? { ...prev, verification_status: event.payload.status } : prev));
        }
      }
    });
    return () => {
      window.removeEventListener('prent_property_unlocked', handleUnlock);
      unsubscribe();
    };
  }, [id]);

  // Active Visit Tracking and Sync
  const pickBestVisit = (list) => {
    if (!Array.isArray(list) || list.length === 0) return null;
    const priority = { BOOKED: 5, COMPLETED: 4, CONFIRMED: 3, RESCHEDULED: 2, REQUESTED: 1, UNBOOKED: 0, CANCELLED: 0 };
    return [...list].sort((a, b) => {
      const pa = priority[String(a.status || '').toUpperCase()] ?? 0;
      const pb = priority[String(b.status || '').toUpperCase()] ?? 0;
      if (pb !== pa) return pb - pa;
      return new Date(b.confirmed_at || b.rescheduled_at || b.created_at || 0) - new Date(a.confirmed_at || a.rescheduled_at || a.created_at || 0);
    })[0];
  };

  const checkActiveVisit = () => {
    let localFound = null;
    try {
      const localVisits = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
      if (Array.isArray(localVisits)) {
        const matchingLocal = localVisits.filter((v) => {
          const propMatches = String(v.property_id) === String(id);
          if (!propMatches) return false;
          if (user?.id) {
            if (v.tenant_id && String(v.tenant_id) === String(user.id)) return true;
            if (user?.email && v.tenant_email && v.tenant_email.toLowerCase() === user.email.toLowerCase()) return true;
            if (user?.phone && v.tenant_phone && v.tenant_phone === user.phone) return true;
            return false;
          }
          return false;
        });
        localFound = pickBestVisit(matchingLocal);
        if (localFound) {
          setActiveVisit((prev) => {
            if (prev && prev.id === localFound.id && prev.status === localFound.status && prev.visit_date === localFound.visit_date && prev.time_slot === localFound.time_slot) {
              return prev;
            }
            return localFound;
          });
        } else {
          setActiveVisit(null);
        }
      }
    } catch {}

    // Always check backend API as well so cross-device / cross-tab owner confirmations sync immediately
    if (user?.id) {
      api
        .get('/visits/mine')
        .then(({ data }) => {
          if (data?.visits && Array.isArray(data.visits)) {
            const matchingApi = data.visits.filter((v) => String(v.property_id) === String(id));
            const apiFound = pickBestVisit(matchingApi);
            if (apiFound) {
              // Sync backend visit into localStorage so local cache stays fresh
              try {
                const raw = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
                const idx = raw.findIndex((r) => r.id === apiFound.id);
                const updatedLocal = idx >= 0
                  ? raw.map((r) => (r.id === apiFound.id ? { ...r, ...apiFound } : r))
                  : [apiFound, ...raw];
                localStorage.setItem('prent_visit_requests', JSON.stringify(updatedLocal));
              } catch {}

              setActiveVisit((prev) => {
                if (prev && prev.id === apiFound.id && prev.status === apiFound.status && prev.visit_date === apiFound.visit_date && prev.time_slot === apiFound.time_slot) {
                  return prev;
                }
                return apiFound;
              });
            } else {
              // Backend has no visit for this user + property -> clear any stale cached visit
              setActiveVisit(null);
              try {
                const raw = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
                if (Array.isArray(raw)) {
                  const cleaned = raw.filter(
                    (r) => !(String(r.property_id) === String(id) && (!r.tenant_id || String(r.tenant_id) === String(user.id)))
                  );
                  localStorage.setItem('prent_visit_requests', JSON.stringify(cleaned));
                }
              } catch {}
            }
          }
        })
        .catch(() => {});
    }
  };

  useEffect(() => {
    checkActiveVisit();

    const handleVisitUpdate = (e) => {
      if (
        !e?.detail?.property_id ||
        String(e.detail.property_id) === String(id) ||
        (property?.property_code && String(e.detail.property_code) === String(property.property_code))
      ) {
        checkActiveVisit();
      }
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible' && unlocked) {
        checkActiveVisit();
      }
    };

    window.addEventListener('prent_visit_updated', handleVisitUpdate);
    window.addEventListener('storage', handleVisitUpdate);
    window.addEventListener('focus', checkActiveVisit);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    const pollInterval = unlocked
      ? setInterval(() => {
          if (!document.hidden) checkActiveVisit();
        }, 15000)
      : null;

    return () => {
      window.removeEventListener('prent_visit_updated', handleVisitUpdate);
      window.removeEventListener('storage', handleVisitUpdate);
      window.removeEventListener('focus', checkActiveVisit);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      if (pollInterval) clearInterval(pollInterval);
    };
  }, [id, property?.property_code, user?.id, unlocked]);

  const handleOpenVisitModal = () => {
    if (!user) {
      openAuthModal?.('input', 'tenant', 'Please log in to request a property visit.');
      return;
    }
    if (isOwnProperty) {
      setToast({ type: 'info', message: 'Owners cannot request a visit to their own listing.' });
      return;
    }
    if (!unlockedForCurrentProperty) {
      handlePayClick();
      return;
    }
    if (isSuspended || isBlocked) {
      setToast({ type: 'error', message: '⚠️ Visit requests are disabled due to account restrictions.' });
      return;
    }
    if (!visitDate) {
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      setVisitDate(tomorrow.toISOString().slice(0, 10));
    }
    if (!tenantContact) {
      setTenantContact(user.phone || '');
    }
    setShowVisitModal(true);
  };

  const handleSubmitVisit = async (e) => {
    e?.preventDefault();
    if (!visitDate) {
      setToast({ type: 'error', message: 'Please select a visit date.' });
      return;
    }
    if (!visitSlot) {
      setToast({ type: 'error', message: 'Please select a time slot.' });
      return;
    }

    setSubmittingVisit(true);
    try {
      let backendId = null;
      let backendPaymentId = null;
      try {
        const res = await api.post('/visits/request', {
          property_id: id,
          visit_date: visitDate,
          time_slot: visitSlot,
        });
        if (res.data?.id) backendId = res.data.id;
        if (res.data?.payment_id) backendPaymentId = res.data.payment_id;
      } catch (backendErr) {
        if (backendErr?.response) {
          setToast({ type: 'error', message: backendErr.response.data?.message || 'Could not schedule visit.' });
          return;
        }
        console.warn('Backend API notification:', backendErr.message);
      }

      const newVisit = {
        id: backendId || `visit-${Date.now()}`,
        property_id: String(id),
        property_code: property?.property_code || '',
        property_title: property?.title || property?.name || 'PointKey Property',
        owner_id: property?.owner_id || property?.ownerId || '',
        payment_id: backendPaymentId,
        payment_status: 'SUCCESS',
        tenant_id: user?.id || `tenant-${Date.now()}`,
        tenant_name: user?.full_name || user?.name || 'Interested Tenant',
        tenant_phone: tenantContact || user?.phone || '+91 98765 43210',
        tenant_email: user?.email || '',
        visit_date: visitDate,
        time_slot: visitSlot,
        notes: tenantNotes.trim() || 'Visit requested via property details page.',
        status: 'REQUESTED',
        created_at: new Date().toISOString(),
        is_current_session: true,
      };

      try {
        const existing = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        const filtered = existing.filter(
          (v) => !(String(v.property_id) === String(id) && String(v.tenant_id) === String(user?.id))
        );
        localStorage.setItem('prent_visit_requests', JSON.stringify([newVisit, ...filtered]));
      } catch {}

      try {
        const notifs = JSON.parse(localStorage.getItem('prent_user_notifications') || '[]');
        notifs.unshift({
          id: `notif-${Date.now()}`,
          user_id: property?.owner_id || 'owner',
          title: 'New Visit Request',
          message: `${user?.full_name || 'A tenant'} requested to visit ${property?.title || 'your property'} on ${visitDate} (${visitSlot}).`,
          created_at: new Date().toISOString(),
          read: false,
          type: 'VISIT_REQUEST',
        });
        localStorage.setItem('prent_user_notifications', JSON.stringify(notifs));
      } catch {}

      window.dispatchEvent(new CustomEvent('prent_visit_updated', { detail: newVisit }));
      window.dispatchEvent(new CustomEvent('prent_notification_added', { detail: { type: 'VISIT_REQUEST' } }));

      setActiveVisit(newVisit);
      setShowVisitModal(false);
      setToast({
        type: 'success',
        message: '📅 Visit request sent to owner! Confirmed time will appear here once approved.',
      });
    } catch (err) {
      setToast({ type: 'error', message: err.message || 'Could not schedule visit' });
    } finally {
      setSubmittingVisit(false);
    }
  };

  const submitRating = async (score) => {
    setRating(score);
    try {
      await api.post('/ratings', { score, target_property_id: id });
      setToast({ type: 'success', message: 'Thanks for rating this property!' });
    } catch {
      setToast({ type: 'error', message: 'Could not submit rating' });
    }
  };

  const reportScam = async () => {
    const description = window.prompt('Describe the issue / suspected scam:');
    if (!description) return;
    try {
      await api.post('/reports', { type: 'SCAM', description, target_property_id: id });
      setToast({ type: 'success', message: 'Report submitted to pRent Admin. Thank you.' });
    } catch {
      setToast({ type: 'error', message: 'Could not submit report' });
    }
  };

  const requestRefund = async () => {
    try {
      const receipts = await api.get('/payments/receipts');
      const match = (receipts.data.receipts || []).find(
        (r) => String(r.property_id) === String(id) && r.payment_type !== 'OWNER_BOOKING_FEE' && r.status === 'SUCCESS'
      );
      if (!match) return setToast({ type: 'info', message: 'No eligible payment found for this property.' });
      const reason = window.prompt('Why are you requesting a 100% refund?') || 'Owner marked property as Unbooked — refund requested';
      await api.post(`/payments/${match.id}/refund`, { reason });
      setToast({ type: 'success', message: '100% refund requested — Admin will review and process it.' });
      checkActiveVisit();
    } catch (err) {
      setToast({ type: 'error', message: err?.response?.data?.message || 'Could not process refund request' });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface">
        <Navbar />
        <div className="mx-auto max-w-4xl space-y-4 p-6">
          <Skeleton className="h-80" />
          <Skeleton className="h-40" />
        </div>
      </div>
    );
  }

  const propertyMatchesRoute = Boolean(
    property && (String(property.id) === String(id) || String(property.property_code) === String(id))
  );
  const displayProperty = propertyMatchesRoute ? property : initialProperty;
  const unlockedForCurrentProperty = propertyMatchesRoute && unlocked;
  const bookedByOtherForCurrentProperty = propertyMatchesRoute && bookedByOther;

  if (bookedByOther && !property) {
    return (
      <div className="min-h-screen bg-[#f6efdf] text-[#141414]">
        <Navbar />
        <div className="mx-auto max-w-lg px-4 py-16 text-center space-y-4">
          <div className="rounded-3xl border border-rose-200 bg-white p-8 shadow-lg space-y-3">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center">
              <Lock size={28} />
            </div>
            <h1 className="text-xl font-black text-slate-800">Property Currently Unavailable</h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              Another tenant has already completed payment and locked/booked this property. It cannot be viewed or booked right now.
            </p>
            <button
              type="button"
              onClick={() => navigate('/tenant')}
              className="mt-2 inline-flex items-center justify-center rounded-xl bg-[#1f4d3f] px-5 py-2.5 text-xs font-black text-white hover:bg-[#173a2f] transition cursor-pointer"
            >
              Browse Available Homes
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!displayProperty) {
    return (
      <div className="min-h-screen bg-surface">
        <Navbar />
        <p className="p-10 text-center text-slate-400">Property not found.</p>
      </div>
    );
  }

  const p = displayProperty;
  const isOwnProperty = Boolean(user?.id && String(p.owner_id || p.ownerId) === String(user.id));
  const category = String(p.category || p.property_type || '').trim().toUpperCase();
  const isFlat = category === 'FLAT';
  const isMess = category === 'PG' || /MESS|HOSTEL|PG/i.test(String(p.sub_type || p.type || ''));
  const isRoom = category === 'ROOM' || (!isFlat && !isMess);
  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_KEY;
  const coords = p.location && typeof p.location.lat === 'number' ? p.location : null;
  const mapQuery = coords ? `${coords.lat},${coords.lng}` : (p.exact_address || '');
  const landmarks = p.nearby_landmarks && typeof p.nearby_landmarks === 'object' ? p.nearby_landmarks : {};
  const facts = [
    { label: isFlat ? 'Flat size' : isMess ? 'Accommodation size' : 'Room size', value: firstProvided(p.roomSize, p.size_sqft, p.area_sqft) ? `${firstProvided(p.roomSize, p.size_sqft, p.area_sqft)}${typeof firstProvided(p.roomSize, p.size_sqft, p.area_sqft) === 'number' ? ' sq ft' : ''}` : null },
    { label: 'Floor', value: firstProvided(p.floor, p.roof_floor_type) },
    { label: 'Roof', value: firstProvided(p.roof, p.roof_type) },
    { label: 'Property age', value: firstProvided(p.property_age, p.age) },
    { label: 'Furnishing', value: firstProvided(p.furnishing_status, p.furnishing) },
    { label: 'Gender preference', value: firstProvided(p.gender_specification, p.gender_spec, p.allowed_gender) ? prettify(firstProvided(p.gender_specification, p.gender_spec, p.allowed_gender)) : null },
    ...(isFlat ? [{ label: 'Flat type', value: firstProvided(p.sub_type, p.type) ? prettify(firstProvided(p.sub_type, p.type)) : null }] : []),
    ...(isMess ? [{ label: 'Tenant type', value: firstProvided(p.allowed_tenant_type) ? prettify(p.allowed_tenant_type) : null }] : []),
  ].filter((item) => hasDisplayValue(item.value));

  const materials = firstProvided(p.furnishing_items, p.room_materials);
  const displayList = (value) => Array.isArray(value) ? value.filter(hasDisplayValue).join(', ') : value;
  const details = [
    { label: 'Bathroom', value: firstProvided(p.bathroom, p.bathroom_type) ? prettify(firstProvided(p.bathroom, p.bathroom_type)) : null },
    ...(!isMess ? [{ label: 'Kitchen', value: typeof p.kitchen_available === 'boolean' ? (p.kitchen_available ? 'Available' : 'Not available') : firstProvided(p.kitchen) }] : []),
    ...(isMess ? [{ label: 'Food', value: typeof p.food_included === 'boolean' ? (p.food_included ? 'Included' : 'Not included') : firstProvided(p.food_plan) }] : []),
    { label: 'Electricity', value: firstProvided(p.electricity_option, p.electricity, p.electric, p.electricity_rate) || (typeof p.electricity_bill_included === 'boolean' ? (p.electricity_bill_included ? 'Included in rent' : 'Separate bill') : null) },
    { label: 'Water', value: firstProvided(p.water_charges, p.water, p.water_option) || (typeof p.water_bill_included === 'boolean' ? (p.water_bill_included ? 'Included in rent' : 'Separate bill') : null) },
    { label: 'Wi-Fi', value: firstProvided(p.wifi_charges, p.wifi) },
    { label: 'Furnishing items', value: hasDisplayValue(materials) ? displayList(materials) : null },
    { label: 'Other rooms', value: hasDisplayValue(p.other_rooms) ? displayList(p.other_rooms) : null },
    { label: 'Parking', value: [p.covered_parking > 0 ? `${p.covered_parking} covered` : null, p.open_parking > 0 ? `${p.open_parking} open` : null].filter(Boolean).join(', ') || null },
    { label: 'Shared room members', value: firstProvided(p.room_sharing_capacity, landmarks.room_sharing_capacity) },
    ...(isRoom || isFlat ? [{ label: 'Parents / friends', value: typeof p.allow_parents_friends === 'boolean' ? (p.allow_parents_friends ? 'Allowed' : 'Not allowed') : null }] : []),
    ...(isMess ? [{ label: 'Last entry time', value: firstProvided(p.last_entry_time) }] : []),
  ].filter((item) => hasDisplayValue(item.value));

  const terms = [
    { label: 'Monthly rent', value: firstProvided(p.rent_amount, p.monthly_rent, p.price) ? formatINR(firstProvided(p.rent_amount, p.monthly_rent, p.price)) : null },
    { label: 'Advance / deposit', value: firstProvided(p.deposit_option, p.deposit_amount, p.advance_amount, p.deposit) === 'No Deposit' ? 'No deposit' : (firstProvided(p.deposit_option, p.deposit_amount, p.advance_amount, p.deposit) ? (typeof firstProvided(p.deposit_amount, p.advance_amount, p.deposit) === 'number' ? formatINR(firstProvided(p.deposit_amount, p.advance_amount, p.deposit)) : firstProvided(p.deposit_option, p.deposit_amount, p.advance_amount, p.deposit)) : null) },
    { label: isFlat ? 'Minimum lease' : 'Minimum stay', value: firstProvided(p.minimum_stay, p.minimum_stay_months, p.contract_months) ? `${firstProvided(p.minimum_stay, p.minimum_stay_months, p.contract_months)} months` : null },
    { label: 'Maintenance', value: firstProvided(p.maintenance_option, p.maintenance) },
    { label: 'Notice period', value: firstProvided(p.notice_months) },
    { label: 'Rent grace period', value: firstProvided(p.grace_period, p.consideration_limit) },
    { label: 'Early leaving charges', value: firstProvided(p.early_leaving_charges) },
    { label: 'Availability', value: firstProvided(p.available_from, p.availability) },
  ].filter((item) => hasDisplayValue(item.value));

  const houseRules = p.house_rules_map && typeof p.house_rules_map === 'object' && !Array.isArray(p.house_rules_map) ? p.house_rules_map : {};
  const rules = [...new Set([
    ...(Array.isArray(p.rules) ? p.rules : []),
    ...(typeof p.rules_and_regulations === 'string' ? p.rules_and_regulations.split(/\n+/) : []),
    ...Object.entries(houseRules).map(([key, value]) => hasDisplayValue(value) ? `${prettify(key)}: ${value}` : null),
  ]
    .map((rule) => (typeof rule === 'string' ? rule.replace(/^\s*\d+[.)]\s*/, '').trim() : ''))
    .filter((rule) => rule && !/^\d+$/.test(rule)))];

  const extraNearbyList = Array.isArray(p.extra_nearby_locations)
    ? p.extra_nearby_locations
    : Array.isArray(landmarks.extra_nearby_locations)
    ? landmarks.extra_nearby_locations
    : [];

  const getPlaceIcon = (labelOrName = '') => {
    const s = String(labelOrName).toLowerCase();
    if (s.includes('metro')) return '🚇';
    if (s.includes('station') || s.includes('train')) return '🚆';
    if (s.includes('market') || s.includes('bazar') || s.includes('bazaar') || s.includes('mall')) return '🛒';
    if (s.includes('school') || s.includes('college') || s.includes('university')) return '🎓';
    if (s.includes('hospital') || s.includes('clinic')) return '🏥';
    if (s.includes('atm') || s.includes('bank')) return '🏧';
    return '📍';
  };

  const nearbyDetails = (landmarks.nearby_details && typeof landmarks.nearby_details === 'object')
    ? landmarks.nearby_details
    : (p.nearby_details && typeof p.nearby_details === 'object' ? p.nearby_details : {});

  const nearbyPlaces = [
    ...[
      ['more', 'More / Crossing'], ['bazaar', 'Bazaar'], ['school', 'School'], ['college', 'College / School'],
      ['market', 'Market'], ['atm', 'ATM'], ['station', 'Station'], ['metro', 'Metro'],
      ['bus_stop', 'Bus Stop'], ['hospital', 'Hospital'], ['landmark', 'Landmark'],
    ]
      .map(([key, label]) => ({
        name: firstProvided(p[key], landmarks[key]),
        desc: label,
        icon: getPlaceIcon(label),
        distance: nearbyDetails[key]?.distance || null,
        minutes: nearbyDetails[key]?.minutes || null,
      }))
      .filter((item) => hasDisplayValue(item.name)),
    ...extraNearbyList
      .filter(hasDisplayValue)
      .map((loc) => ({
        name: String(loc).trim(),
        desc: 'Nearby Landmark',
        icon: getPlaceIcon(loc),
      })),
  ];

  const getTransportIcon = (name = '') => {
    const s = String(name).toLowerCase();
    if (s.includes('auto') || s.includes('toto') || s.includes('rickshaw')) return '🛺';
    if (s.includes('bus')) return '🚌';
    if (s.includes('metro')) return '🚇';
    if (s.includes('train') || s.includes('station')) return '🚆';
    if (s.includes('cab') || s.includes('taxi') || s.includes('bike')) return '🚕';
    return '🚦';
  };

  const transportModes = (Array.isArray(p.transport) ? p.transport : Array.isArray(landmarks.transport) ? landmarks.transport : [])
    .map((item) => {
      const name = typeof item === 'string' ? item : Array.isArray(item) ? item[1] : item?.name;
      if (!hasDisplayValue(name)) return null;
      return {
        name: String(name).trim(),
        icon: item?.icon || getTransportIcon(name),
        desc: item?.desc || 'Available nearby',
      };
    })
    .filter(Boolean);

  const getDeliveryBadge = (name = '') => {
    const s = String(name).toLowerCase();
    if (s.includes('blinkit')) return { icon: '⚡', bg: 'bg-amber-100 border-amber-300 text-amber-900', tag: '10-Min Delivery' };
    if (s.includes('zepto') || s.includes('zipto')) return { icon: '🟣', bg: 'bg-purple-100 border-purple-300 text-purple-900', tag: '10-Min Delivery' };
    if (s.includes('swiggy')) return { icon: '🛒', bg: 'bg-orange-100 border-orange-300 text-orange-900', tag: '10-Min Delivery' };
    if (s.includes('flipkart')) return { icon: '📦', bg: 'bg-blue-100 border-blue-300 text-blue-900', tag: '10-Min Delivery' };
    if (s.includes('amazon')) return { icon: '🚚', bg: 'bg-cyan-100 border-cyan-300 text-cyan-900', tag: 'Quick Delivery' };
    if (s.includes('bigbasket')) return { icon: '🥬', bg: 'bg-emerald-100 border-emerald-300 text-emerald-900', tag: '10-Min Delivery' };
    if (s.includes('jiomart')) return { icon: '🛍️', bg: 'bg-indigo-100 border-indigo-300 text-indigo-900', tag: 'Quick Delivery' };
    if (s.includes('zomato')) return { icon: '🍽️', bg: 'bg-rose-100 border-rose-300 text-rose-900', tag: 'Food Delivery' };
    return { icon: '⚡', bg: 'bg-emerald-100 border-emerald-300 text-emerald-900', tag: 'Available' };
  };

  const deliveryServices = (
    Array.isArray(p.delivery_services)
      ? p.delivery_services
      : Array.isArray(landmarks.delivery_services)
      ? landmarks.delivery_services
      : []
  )
    .map((item) => {
      const name = typeof item === 'string' ? item.trim() : item?.name;
      if (!hasDisplayValue(name)) return null;
      return { name: String(name).trim(), ...getDeliveryBadge(name) };
    })
    .filter(Boolean);
  const ownerDetails = unlockedForCurrentProperty ? [
    { label: 'Owner name', value: firstProvided(p.owner_name, p.owner) },
    { label: 'Contact number', value: firstProvided(p.owner_phone, p.owner_whatsapp, p.contact) },
    { label: 'Email ID', value: firstProvided(p.owner_email) },
  ].filter((item) => hasDisplayValue(item.value)) : [];
  const propertyType = [p.category || p.property_type, p.sub_type || p.type].filter(hasDisplayValue).map(prettify).join(' · ');
  const rentAmount = firstProvided(p.rent_amount, p.monthly_rent, p.price);
  const depositChoice = String(p.deposit_option || '').toLowerCase();
  const depositAmount = firstProvided(p.deposit_amount, p.advance_amount, p.deposit);
  const depositDisplay = depositChoice === 'none' ? 'No deposit' : (depositAmount ? formatINR(depositAmount) : null);
  const contractRaw = firstProvided(p.minimum_stay_months, p.contract_months, p.minimum_stay, p.contract);
  const contractDisplay = hasDisplayValue(contractRaw)
    ? (typeof contractRaw === 'string' && /month/i.test(contractRaw) ? contractRaw : `${contractRaw} months`)
    : null;
  const availabilityDisplay = firstProvided(p.availability, p.available_from);
  const heroFacts = [
    { label: 'Type', value: propertyType },
    { label: 'Availability', value: availabilityDisplay },
    { label: 'Deposit', value: depositDisplay },
    { label: 'Contract', value: contractDisplay },
  ].filter((item) => hasDisplayValue(item.value));
  const topFacts = [
    { label: isFlat ? 'Flat size' : 'Room size', value: firstProvided(p.roomSize, p.size_sqft, p.area_sqft) ? `${firstProvided(p.roomSize, p.size_sqft, p.area_sqft)}${typeof firstProvided(p.roomSize, p.size_sqft, p.area_sqft) === 'number' ? ' sq ft' : ''}` : null },
    { label: 'Floor', value: firstProvided(p.floor, p.roof_floor_type) },
    { label: 'Monthly rent', value: rentAmount ? formatINR(rentAmount) : null },
    { label: 'Deposit', value: depositDisplay },
  ].filter((item) => hasDisplayValue(item.value));
  const ratingValue = hasDisplayValue(p.average_rating) ? Number(p.average_rating) : null;
  const propertyLocation = [p.locality, p.city, p.state].filter(hasDisplayValue).join(', ');

  const handlePayClick = (e) => {
    if (!user) {
      e?.preventDefault?.();
      openAuthModal?.('input', 'tenant', 'Please log in to pay and unlock property details.');
      return;
    }
    if (isSuspended) {
      e?.preventDefault?.();
      alert('⚠️ Payment disabled: Your account is suspended (Strike 1). Open the NestAI chatbot to submit an unblock appeal.');
      return;
    }
    if (isBlocked) {
      e?.preventDefault?.();
      alert('⛔ Account Permanently Blocked (Strike 2): You cannot unlock properties or make payments.');
      return;
    }
    navigate(`/tenant/property/${id}/checkout`, { state: { property: p } });
  };

  const handleContactClick = () => {
    if (!unlockedForCurrentProperty) {
      handlePayClick();
      return;
    }
    if (p.owner_phone) {
      window.open(`tel:${p.owner_phone}`, '_self');
    } else if (p.owner_whatsapp) {
      window.open(`https://wa.me/${p.owner_whatsapp.replace(/\D/g, '')}`, '_blank');
    } else {
      setToast({ type: 'info', message: `Owner contact: ${p.owner_name} · ${p.owner_email || 'Verified on PointKey'}` });
    }
  };

  const handleVisitClick = () => {
    if (!user) {
      openAuthModal?.('input', 'tenant', 'Please log in to request a property visit.');
      return;
    }
    navigate(`/tenant/property/${id}/visit`, { state: { property: p } });
  };

  const handleBookingClick = () => {
    if (!user) {
      openAuthModal?.('input', 'tenant', 'Please log in to book this property.');
      return;
    }
    navigate(`/tenant/property/${id}/checkout`, { state: { property: p } });
  };

  const renderVisitCard = () => {
    if (!activeVisit) {
      return (
        <button
          type="button"
          onClick={handleOpenVisitModal}
          className="w-full rounded-2xl py-3.5 px-4 font-black text-sm text-white bg-gradient-to-r from-[#1f4d3f] via-[#245848] to-[#e08a1e] hover:opacity-95 shadow-lg shadow-emerald-950/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
        >
          <CalendarDays size={18} />
          <span>📅 Request Visit</span>
        </button>
      );
    }

    const activeStatus = String(activeVisit.status || '').toUpperCase();
    const payStatus = String(activeVisit.payment_status || '').toUpperCase();
    const isUnbookedByOwner = activeStatus === 'UNBOOKED' || Boolean(activeVisit.owner_unbooked_at) || Boolean(activeVisit.refund_eligible);
    const refundBlock = isUnbookedByOwner || payStatus === 'REFUND_REQUESTED' || payStatus === 'REFUNDED' ? (
      <div className="mt-3 pt-3 border-t border-slate-200/80 space-y-2">
        {payStatus === 'REFUNDED' ? (
          <div className="rounded-xl bg-emerald-100 border border-emerald-300 px-3 py-2 text-xs font-black text-emerald-900 text-center">
            ✅ 100% Refund Processed by Admin
          </div>
        ) : payStatus === 'REFUND_REQUESTED' ? (
          <div className="rounded-xl bg-amber-100 border border-amber-300 px-3 py-2 text-xs font-black text-amber-900 text-center">
            ⏳ Refund Requested · Pending Admin Approval
          </div>
        ) : (
          <>
            <p className="text-[11px] font-semibold text-rose-700">
              Owner marked this property as Unbooked. Your 100% refund option is now enabled:
            </p>
            <button
              type="button"
              onClick={requestRefund}
              className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow transition cursor-pointer"
            >
              Request 100% Refund
            </button>
          </>
        )}
      </div>
    ) : null;

    if (activeStatus === 'UNBOOKED') {
      return (
        <div className="w-full rounded-2xl p-4 bg-gradient-to-br from-rose-50 via-amber-50 to-white border-2 border-rose-300 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-rose-950 font-black text-sm">
              <Clock size={18} className="text-rose-600 shrink-0" />
              <span>Property Marked Unbooked</span>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-800 bg-rose-100 px-2.5 py-0.5 rounded-full border border-rose-300">
              Unbooked
            </span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-left">
            <div className="rounded-xl bg-white border border-rose-200 p-2.5 shadow-2xs">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">📅 Visit Date</span>
              <strong className="block text-xs font-black text-slate-800 mt-1">{formatDate(activeVisit.visit_date)}</strong>
            </div>
            <div className="rounded-xl bg-white border border-rose-200 p-2.5 shadow-2xs">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">⏰ Time Slot</span>
              <strong className="block text-xs font-black text-slate-800 mt-1">{activeVisit.time_slot}</strong>
            </div>
          </div>
          {refundBlock}
        </div>
      );
    }

    if (activeStatus === 'CONFIRMED' || activeStatus === 'BOOKED' || activeStatus === 'COMPLETED') {
      return (
        <div className="w-full rounded-2xl p-4 bg-gradient-to-br from-emerald-50 via-teal-50 to-[#edf7f2] border-2 border-emerald-500 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-emerald-950 font-black text-sm">
              <CheckCircle2 size={20} className="text-emerald-600 shrink-0" />
              <span>{activeStatus === 'BOOKED' || activeStatus === 'COMPLETED' ? 'Visit Confirmed & Completed!' : 'Visit Confirmed by Owner!'}</span>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-200/80 px-2.5 py-0.5 rounded-full border border-emerald-300">
              {activeStatus === 'BOOKED' ? 'Booked' : 'Confirmed'}
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-left">
            <div className="rounded-xl bg-white border border-emerald-200 p-2.5 shadow-2xs">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">📅 Confirmed Date</span>
              <strong className="block text-xs font-black text-slate-800 mt-1">
                {formatDate(activeVisit.visit_date)}
              </strong>
            </div>
            <div className="rounded-xl bg-white border border-emerald-200 p-2.5 shadow-2xs">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">⏰ Confirmed Time</span>
              <strong className="block text-xs font-black text-slate-800 mt-1">
                {activeVisit.time_slot}
              </strong>
            </div>
          </div>

          <p className="mt-2.5 text-[11px] text-emerald-800 font-medium leading-relaxed">
            ✅ The landlord confirmed your appointment for this date &amp; time. You may visit at this scheduled time.
          </p>

          {refundBlock}
        </div>
      );
    }

    if (activeVisit.status === 'RESCHEDULED') {
      return (
        <div className="w-full rounded-2xl p-4 bg-gradient-to-br from-blue-50 to-indigo-50 border-2 border-blue-400 shadow-md">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-blue-900 font-black text-sm">
              <CalendarDays size={18} className="text-blue-600 shrink-0" />
              <span>Owner Rescheduled Visit</span>
            </div>
            <span className="text-[10px] font-black uppercase tracking-wider text-blue-800 bg-blue-200/80 px-2.5 py-0.5 rounded-full border border-blue-300">
              Rescheduled
            </span>
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2 text-left">
            <div className="rounded-xl bg-white border border-blue-200 p-2.5 shadow-2xs">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">📅 Proposed Date</span>
              <strong className="block text-xs font-black text-slate-800 mt-1">
                {formatDate(activeVisit.visit_date)}
              </strong>
            </div>
            <div className="rounded-xl bg-white border border-blue-200 p-2.5 shadow-2xs">
              <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">⏰ Proposed Slot</span>
              <strong className="block text-xs font-black text-slate-800 mt-1">
                {activeVisit.time_slot}
              </strong>
            </div>
          </div>

          {activeVisit.owner_note && (
            <p className="mt-2 text-xs text-blue-950 font-semibold bg-blue-100/70 rounded-lg p-2">
              Note: &quot;{activeVisit.owner_note}&quot;
            </p>
          )}

          <button
            type="button"
            onClick={handleOpenVisitModal}
            className="mt-3 w-full py-2 px-3 text-xs font-bold text-blue-900 bg-blue-100 hover:bg-blue-200 border border-blue-300 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
          >
            <CalendarDays size={14} />
            <span>Select Another Slot</span>
          </button>
          {refundBlock}
        </div>
      );
    }

    // Default: REQUESTED (Pending)
    return (
      <div className="w-full rounded-2xl p-4 bg-gradient-to-br from-amber-50 via-orange-50 to-[#fffbf2] border-2 border-amber-400 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-950 font-black text-sm">
            <Clock size={18} className="text-amber-600 shrink-0 animate-pulse" />
            <span>Visit Request Sent</span>
          </div>
          <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-200/80 px-2.5 py-0.5 rounded-full border border-amber-300">
            Awaiting Owner
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-left">
          <div className="rounded-xl bg-white border border-amber-200 p-2.5 shadow-2xs">
            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">📅 Requested Date</span>
            <strong className="block text-xs font-black text-slate-800 mt-1">
              {formatDate(activeVisit.visit_date)}
            </strong>
          </div>
          <div className="rounded-xl bg-white border border-amber-200 p-2.5 shadow-2xs">
            <span className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">⏰ Requested Slot</span>
            <strong className="block text-xs font-black text-slate-800 mt-1">
              {activeVisit.time_slot}
            </strong>
          </div>
        </div>

        <p className="mt-2.5 text-[11px] text-amber-800 font-medium leading-relaxed">
          ⏳ Sent to owner. When the owner confirms, your confirmed date &amp; time will appear here automatically.
        </p>

        <button
          type="button"
          onClick={handleOpenVisitModal}
          className="mt-3 w-full py-2 px-3 text-xs font-bold text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-xl transition cursor-pointer flex items-center justify-center gap-1.5"
        >
          <CalendarDays size={14} />
          <span>Change Date or Time Slot</span>
        </button>
        {refundBlock}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#f6efdf] text-[#141414] pb-24 md:pb-16 font-sans">
      <Navbar />
      {isSuspended && (
        <div className="mx-auto max-w-6xl px-4 pt-4">
          <div className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-xs text-amber-950">
            <p className="font-bold text-sm text-amber-900">⚠️ Account Suspended by Admin (Strike 1 of 2)</p>
            <p className="mt-1">Reason: {user?.block_reason || 'PointKey platform rules violation'}. Advance payment and visit booking are restricted. Please submit an unblock appeal via NestAI chatbot.</p>
          </div>
        </div>
      )}
      {isBlocked && (
        <div className="mx-auto max-w-6xl px-4 pt-4">
          <div className="rounded-2xl border-2 border-rose-500 bg-rose-50 p-4 text-xs text-rose-950">
            <p className="font-bold text-sm text-rose-900">⛔ Account Permanently Blocked (Strike 2)</p>
            <p className="mt-1">Reason: {user?.block_reason || 'Repeated rule violations'}. All platform interactions are permanently terminated.</p>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-6xl px-3 sm:px-4 py-4 sm:py-6 space-y-5 sm:space-y-7">
        {/* Breadcrumb matching video: Home › Explore Homes › Property details */}
        <div className="text-xs text-[#5b5547] flex flex-wrap items-center gap-1.5 font-medium">
          <Link to="/" className="hover:underline">Home</Link>
          <span>›</span>
          <Link to="/" className="hover:underline">Explore Homes</Link>
          <span>›</span>
          {hasDisplayValue(p.title) && <span className="font-extrabold text-[#1f4d3f] truncate">{p.title}</span>}
        </div>

        {/* Video layout: full width gallery, details below */}
        <section>
          <TimestampGallery media={p.media} videoUrl={p.video_url} propertyTitle={p.title} property={p} />
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-3xl font-black text-slate-800">{p.title}</h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-800"><ShieldCheck size={12} /> VERIFIED PROPERTY</span>
              </div>
              {propertyLocation && <div className="mt-1 flex items-center gap-1.5 text-sm text-[#5b5547]"><MapPin size={15} className="text-[#1f4d3f]" /><span>{propertyLocation}</span>{!unlockedForCurrentProperty && <span className="text-xs text-slate-400">— exact address locked</span>}</div>}
              {ratingValue !== null && Number.isFinite(ratingValue) && <div className="mt-1 flex items-center gap-2"><RatingStars value={ratingValue} /><span className="text-xs font-bold text-slate-600">({ratingValue.toFixed(2)} / 5.0)</span></div>}
            </div>
            {propertyType && <span className="max-w-sm rounded-xl bg-[#fbf7f0] px-3 py-2 text-xs font-bold text-slate-700">{propertyType}</span>}
          </div>
          {topFacts.length > 0 && <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#ebe1c9] bg-white/95 p-3 shadow-sm sm:grid-cols-4">
            {topFacts.map((fact) => <div key={fact.label} className="property-hover-card flex flex-col justify-center rounded-xl sm:border-r sm:last:border-0 border-[#ebe1c9] px-2 py-1"><span className="text-[10px] font-bold uppercase tracking-wide text-[#5b5547]">{fact.label}</span><b className="text-xs font-black text-slate-800 break-words">{fact.value}</b></div>)}
          </div>}
        </section>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-7">
        {/* SECTION 1: Property overview */}
        {facts.length > 0 && <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md">
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#1f4d3f] to-[#e08a1e]" />
            <span>Property overview</span>
          </h2>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {facts.map((f, i) => (
              <div key={i} className="property-hover-card rounded-2xl border border-[#ebe1c9] bg-gradient-to-br from-[#fbf7f0] to-[#f4ebe0] p-4">
                <span className="block text-[11px] font-bold text-[#5b5547] uppercase tracking-wider">{f.label}</span>
                <b className="mt-1 block text-sm sm:text-base font-black text-slate-800">{f.value}</b>
              </div>
            ))}
          </div>
        </section>}

        {/* SECTION 2: Rooms & facilities */}
        {details.length > 0 && <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md">
          <h2 className="text-lg sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#1f2f6b] to-[#1f4d3f]" />
            <span>Rooms & facilities</span>
          </h2>
          <div className="mt-5 space-y-1.5">
            {details.map((d, i) => (
              <div key={i} className="property-info-row grid grid-cols-[minmax(108px,38%)_1fr] sm:grid-cols-[minmax(140px,34%)_1fr] overflow-hidden rounded-xl border border-[#e5e7eb]">
                <h3 className="property-info-label flex items-center gap-2 px-2.5 sm:px-3 py-2.5 sm:py-3 text-[11px] sm:text-xs font-bold"><span className="h-2 w-2 shrink-0 rounded-full bg-current opacity-70" />{d.label}</h3>
                <p className="property-info-value min-w-0 break-words px-2.5 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-black text-slate-800">{d.value}</p>
              </div>
            ))}
          </div>
        </section>}

        {/* SECTION 3: 💰 Rent & payment terms */}
        {terms.length > 0 && <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md">
          <h2 className="text-lg sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#e08a1e] to-[#1f4d3f]" />
            <span>💰 Rent & payment terms</span>
          </h2>
          <div className="mt-5 space-y-1.5">
            {terms.map((t, i) => (
              <div key={i} className="property-info-row property-info-row-warm grid grid-cols-[minmax(108px,38%)_1fr] sm:grid-cols-[minmax(140px,34%)_1fr] overflow-hidden rounded-xl border border-[#e5e7eb]">
                <h3 className="property-info-label flex items-center gap-2 px-2.5 sm:px-3 py-2.5 sm:py-3 text-[11px] sm:text-xs font-bold"><span className="h-2 w-2 shrink-0 rounded-full bg-current opacity-70" />{t.label}</h3>
                <p className="property-info-value min-w-0 break-words px-2.5 sm:px-3 py-2.5 sm:py-3 text-xs sm:text-sm font-black text-slate-800">{t.value}</p>
              </div>
            ))}
          </div>
        </section>}

        {/* SECTION 4: 📜 Rules & regulations */}
        {rules.length > 0 && <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md">
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#e08a1e] to-[#1f4d3f]" />
            <span>📜 Rules & regulations</span>
          </h2>
          <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
            {rules.map((rule, idx) => (
              <div key={idx} className="property-hover-card rounded-2xl border border-[#ebe1c9] bg-[#fbf7f0] p-3.5 text-xs font-bold text-slate-800 flex items-center gap-2.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 text-xs">✓</span>
                <span>{rule}</span>
              </div>
            ))}
          </div>
        </section>}

        {/* SECTION 5A: 🚦 Transportation Available (Shown ONLY if Owner added transport) */}
        {transportModes.length > 0 && <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md">
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#1f2f6b] to-[#1f4d3f]" />
            <span>🚦 Transportation available</span>
          </h2>
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {transportModes.map((t, idx) => (
              <div key={idx} className="property-hover-card rounded-2xl border border-[#ebe1c9] bg-[#fbf7f0] p-3.5 text-center flex flex-col items-center justify-center">
                <div className="w-11 h-11 rounded-2xl bg-white border border-[#ebe1c9] flex items-center justify-center text-2xl shadow-2xs">
                  {t.icon}
                </div>
                <b className="mt-2 block text-xs font-black text-slate-800">{t.name}</b>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  ✓ Available
                </span>
              </div>
            ))}
          </div>
        </section>}

        {/* SECTION 5B: ⚡ 10-Minute & Quick Delivery Available (Shown ONLY if Owner added delivery services) */}
        {deliveryServices.length > 0 && <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md">
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#e08a1e] to-[#1f4d3f]" />
            <span>⚡ 10-Min &amp; Quick Delivery Available</span>
          </h2>
          <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {deliveryServices.map((svc, idx) => (
              <div key={idx} className="property-hover-card rounded-2xl border border-[#ebe1c9] bg-[#fbf7f0] p-3.5 flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl border flex items-center justify-center text-xl shrink-0 shadow-2xs ${svc.bg}`}>
                  {svc.icon}
                </div>
                <div className="min-w-0">
                  <b className="block text-xs font-black text-slate-800 truncate">{svc.name}</b>
                  <span className="mt-0.5 inline-block text-[10px] font-bold text-emerald-700">✓ {svc.tag}</span>
                </div>
              </div>
            ))}
          </div>
        </section>}

        {/* SECTION 5C: 📍 Nearby Landmarks (Shown ONLY if Owner added landmarks) */}
        {nearbyPlaces.length > 0 && <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md">
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#1f2f6b] to-[#1f4d3f]" />
            <span>📍 Nearby landmarks</span>
          </h2>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {nearbyPlaces.map((pl, idx) => (
              <div key={idx} className="property-hover-card rounded-2xl border border-[#ebe1c9] bg-[#fbf7f0] p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-start gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#ebe1c9] flex items-center justify-center text-xl shrink-0 shadow-xs">
                      {pl.icon || '📍'}
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-slate-800 leading-tight">{pl.name}</h4>
                      {(pl.distance || pl.minutes) && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {pl.distance && (
                            <span className="inline-block px-2 py-0.5 rounded-full bg-white border border-[#ebe1c9] text-[10px] font-bold text-[#1f2f6b]">
                              📏 {pl.distance}
                            </span>
                          )}
                          {pl.minutes && (
                            <span className="inline-block px-2 py-0.5 rounded-full bg-white border border-[#ebe1c9] text-[10px] font-bold text-[#1f4d3f]">
                              ⏱️ {pl.minutes} from room
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  {pl.desc && <p className="mt-2 text-[11px] text-[#5b5547] leading-relaxed">{pl.desc}</p>}
                </div>
                {unlockedForCurrentProperty ? (
                  <button
                    type="button"
                    onClick={() => {
                      const origin = p.lat && p.lng
                        ? `${p.lat},${p.lng}`
                        : encodeURIComponent(p.exact_address || `${p.locality || ''}, ${p.city || 'Kolkata'}`);
                      const dest = encodeURIComponent(`${pl.name}, ${p.locality || ''}, ${p.city || 'Kolkata'}`);
                      window.open(`https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${dest}`, '_blank');
                    }}
                    className="mt-3 w-full rounded-xl py-2 px-3 bg-gradient-to-r from-[#1f2f6b] to-[#1f4d3f] text-white text-[11px] font-black hover:opacity-90 shadow-sm transition flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ExternalLink size={12} />
                    <span>🗺️ Route from Room (Maps)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate(`/tenant/property/${encodeURIComponent(p.id || id)}/checkout`)}
                    className="mt-3 w-full rounded-xl py-2 px-3 bg-slate-200 hover:bg-slate-300 text-slate-700 text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer"
                    title="Pay ₹100 Visit Pass to unlock room location & route on Google Maps"
                  >
                    <Lock size={11} />
                    <span>Unlock ₹100 to View Route</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>}

        {/* SECTION 7: 🔐 Exact location & owner details matching video */}
        <section className="rounded-3xl bg-white/95 border border-[#1f4d3f]/25 p-4 sm:p-7 shadow-md space-y-5">
          <h2 className="text-xl sm:text-2xl font-black text-slate-800 flex items-center gap-3">
            <span className="w-1.5 h-6 rounded-full bg-gradient-to-b from-[#1f4d3f] to-[#1f2f6b]" />
            <span>🔐 Exact location & owner details</span>
          </h2>

          {/* Google Maps Embed / Lock Container */}
          <div className="relative h-72 sm:h-80 w-full rounded-2xl overflow-hidden border border-[#ebe1c9] bg-gradient-to-br from-[#f6efdf] to-[#e3ecdf] shadow-inner">
            {!unlockedForCurrentProperty ? (
              // Map Lock Screen matching video
              <div className="absolute inset-0 flex items-center justify-center p-4 bg-white/70 backdrop-blur-xs">
                <div className="max-w-xs rounded-2xl border border-[#ebe1c9] bg-white p-5 text-center shadow-2xl">
                  <div className="text-4xl">📍</div>
                  <h3 className="mt-2 text-base font-black text-slate-800">{isOwnProperty ? 'Your property listing' : 'Exact location locked'}</h3>
                  <p className="mt-1 text-xs text-[#5b5547] leading-relaxed">
                    {isOwnProperty ? 'Manage your property details from My Properties.' : 'Pay ₹100 unlock fee to reveal the exact Google Maps location and verified owner details.'}
                  </p>
                  {!isOwnProperty && (
                    <button
                      type="button"
                      onClick={handlePayClick}
                      className="mt-3.5 w-full rounded-xl py-2 px-3 bg-[#1f4d3f] text-white text-xs font-black hover:bg-[#17324D] transition cursor-pointer"
                    >
                      Unlock Location & Owner
                    </button>
                  )}
                </div>
              </div>
            ) : (
              // Unlocked Live Interactive Map
              <iframe
                title="Google Maps Location"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                loading="lazy"
                src={
                  mapsKey
                    ? `https://www.google.com/maps/embed/v1/place?key=${mapsKey}&q=${encodeURIComponent(mapQuery)}&zoom=15`
                    : `https://maps.google.com/maps?q=${encodeURIComponent(mapQuery)}&t=&z=15&ie=UTF8&iwloc=&output=embed`
                }
              />
            )}
          </div>

          {unlockedForCurrentProperty && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs font-semibold text-emerald-700">
              <span className="flex items-center gap-1">
                <CheckCircle2 size={14} /> Exact Google Maps location unlocked
              </span>
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="font-bold text-[#1f4d3f] hover:underline flex items-center gap-1"
              >
                <span>Open in Google Maps</span>
                <ExternalLink size={12} />
              </a>
            </div>
          )}

          {/* 4 Owner Details Cards matching video */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
            <div className="rounded-2xl border border-[#ebe1c9] bg-gradient-to-br from-white to-[#fbf7f0] p-4 transition hover:-translate-y-0.5">
              <small className="block text-[10px] font-bold text-[#5b5547] uppercase tracking-wider">Owner name</small>
              <strong className="mt-1 block text-sm font-black text-slate-800 truncate">
                {unlockedForCurrentProperty ? (p.owner_name || 'Not provided') : '🔒 Locked'}
              </strong>
            </div>
            <div className="rounded-2xl border border-[#ebe1c9] bg-gradient-to-br from-white to-[#fbf7f0] p-4 transition hover:-translate-y-0.5">
              <small className="block text-[10px] font-bold text-[#5b5547] uppercase tracking-wider">Gender</small>
              <strong className="mt-1 block text-sm font-black text-slate-800">
                {unlockedForCurrentProperty ? (p.owner_gender || p.ownerGender || 'Landlord') : '🔒 Locked'}
              </strong>
            </div>
            <div className="rounded-2xl border border-[#ebe1c9] bg-gradient-to-br from-white to-[#fbf7f0] p-4 transition hover:-translate-y-0.5">
              <small className="block text-[10px] font-bold text-[#5b5547] uppercase tracking-wider">Contact number</small>
              <strong className="mt-1 block text-sm font-black text-slate-800 truncate">
                {unlockedForCurrentProperty ? ((p.owner_phone ? (String(p.owner_phone).startsWith('+') ? p.owner_phone : `+91 ${p.owner_phone}`) : 'Not provided')) : '🔒 Locked'}
              </strong>
            </div>
            <div className="rounded-2xl border border-[#ebe1c9] bg-gradient-to-br from-white to-[#fbf7f0] p-4 transition hover:-translate-y-0.5">
              <small className="block text-[10px] font-bold text-[#5b5547] uppercase tracking-wider">WhatsApp number</small>
              <strong className="mt-1 block text-sm font-black text-slate-800 truncate">
                {unlockedForCurrentProperty ? (p.owner_whatsapp ? (String(p.owner_whatsapp).startsWith('+') ? p.owner_whatsapp : `+91 ${p.owner_whatsapp}`) : 'Not provided') : 'Locked'}
              </strong>
            </div>
            {unlockedForCurrentProperty && p.owner_alt_phone && (
              <div className="rounded-2xl border border-[#ebe1c9] bg-gradient-to-br from-white to-[#fbf7f0] p-4 transition hover:-translate-y-0.5">
                <small className="block text-[10px] font-bold text-[#5b5547] uppercase tracking-wider">Alternate number</small>
                <strong className="mt-1 block text-sm font-black text-slate-800 truncate">{String(p.owner_alt_phone).startsWith('+') ? p.owner_alt_phone : `+91 ${p.owner_alt_phone}`}</strong>
              </div>
            )}
            <div className="rounded-2xl border border-[#ebe1c9] bg-gradient-to-br from-white to-[#fbf7f0] p-4 transition hover:-translate-y-0.5">
              <small className="block text-[10px] font-bold text-[#5b5547] uppercase tracking-wider">Email ID</small>
              <strong className="mt-1 block text-sm font-black text-slate-800 truncate">
                {unlockedForCurrentProperty ? (p.owner_email || 'Not provided') : '🔒 Locked'}
              </strong>
            </div>
          </div>
        </section>

          </div>
          <aside className="lg:sticky lg:top-24 rounded-3xl border border-[#1f4d3f]/25 bg-white/95 p-4 sm:p-5 shadow-xl">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-black text-emerald-800"><ShieldCheck size={12} /> VERIFIED PROPERTY</span>
            {hasDisplayValue(rentAmount) && <div className="mt-3 text-3xl font-black text-[#e08a1e]">{formatINR(rentAmount)}<span className="text-xs font-semibold text-slate-500"> /month</span></div>}
            {heroFacts.length > 0 && <div className="mt-4 grid grid-cols-2 gap-2">{heroFacts.map((fact) => <div key={fact.label} className="property-hover-card rounded-xl border border-[#ebe1c9] bg-[#fbf7f0] p-2.5"><small className="block text-[9px] font-semibold uppercase tracking-wider text-[#5b5547]">{fact.label}</small><b className="mt-0.5 block text-[11px] font-black text-slate-800">{fact.value}</b></div>)}</div>}
            <div className="mt-4">
              {bookedByOtherForCurrentProperty ? <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-center text-xs font-bold text-rose-800">Already booked by another tenant.</div> : isOwnProperty ? <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs font-semibold text-slate-600">This is your listing. Visit requests are for interested tenants.</div> : !unlockedForCurrentProperty ? <div className="space-y-2"><button type="button" onClick={handlePayClick} className="w-full rounded-xl bg-gradient-to-r from-[#1f4d3f] via-[#e08a1e] to-[#1f2f6b] px-3 py-3 text-xs font-black text-white shadow-lg transition hover:opacity-95"><Lock size={14} className="mr-1 inline" />Pay ₹100 &amp; Unlock Location + Contact</button><p className="text-center text-[10px] font-semibold text-slate-400">100% refundable if your room is not confirmed</p></div> : <div>{renderVisitCard()}<p className="mt-2 text-center text-[10px] font-semibold text-slate-400">Choose a time to visit this property</p></div>}
            </div>
            {/* Rate and report controls directly below the unlock action */}
            <section className="mt-4 rounded-2xl bg-white border border-[#1f4d3f]/25 p-4 shadow-sm flex flex-col gap-3">
              <div>
                <p className="text-xs font-bold text-[#5b5547] uppercase tracking-wider">Rate this property</p>
                <div className="mt-1.5"><RatingStars value={rating} interactive onChange={submitRating} /></div>
              </div>
              <button type="button" onClick={reportScam} className="flex items-center gap-1.5 self-start text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer">
                <Flag size={13} />
                <span>Report scam / incorrect details</span>
              </button>
            </section>
          </aside>
        </div>      </main>

      {/* Schedule Property Visit Modal */}
      {showVisitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-2 sm:p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl sm:rounded-3xl bg-white p-4 sm:p-6 shadow-2xl border border-slate-200 max-h-[92vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-emerald-100 p-2 text-emerald-800">
                    <CalendarDays size={20} />
                  </span>
                  <h3 className="text-lg font-black text-slate-800">Schedule Property Visit</h3>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Choose a date and preferred time window to visit <strong>{p?.title || 'this property'}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVisitModal(false)}
                className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmitVisit} className="mt-5 space-y-4">
              {/* Date Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  1. Select Visit Date *
                </label>
                <input
                  type="date"
                  min={new Date().toISOString().slice(0, 10)}
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#1f4d3f] focus:bg-white focus:ring-2 focus:ring-[#1f4d3f]/20 transition"
                />

                {/* Quick Date Chips */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[
                    { label: 'Today', days: 0 },
                    { label: 'Tomorrow', days: 1 },
                    { label: 'Day After', days: 2 },
                  ].map((d) => {
                    const dt = new Date();
                    dt.setDate(dt.getDate() + d.days);
                    const dateStr = dt.toISOString().slice(0, 10);
                    const isSelected = visitDate === dateStr;
                    return (
                      <button
                        key={d.label}
                        type="button"
                        onClick={() => setVisitDate(dateStr)}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#1f4d3f] text-white border-[#1f4d3f]'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {d.label} ({dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })})
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Time Slot Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  2. Choose Time Slot *
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    '10:00-11:00 AM',
                    '11:00-12:00 PM',
                    '3:00-4:00 PM',
                    '4:00-5:00 PM',
                    '7:00-8:00 PM',
                    '8:00-9:00 PM',
                  ].map((slot) => {
                    const isSelected = visitSlot === slot;
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setVisitSlot(slot)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-bold text-left transition flex items-center justify-between cursor-pointer ${
                          isSelected
                            ? 'border-[#1f4d3f] bg-emerald-50 text-[#1f4d3f] ring-2 ring-[#1f4d3f]/20'
                            : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <span>⏰ {slot}</span>
                        {isSelected && <Check size={14} className="text-[#1f4d3f]" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Contact Phone Number */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  3. Your Contact Phone Number *
                </label>
                <input
                  type="tel"
                  placeholder="+91 98300 00000"
                  value={tenantContact}
                  onChange={(e) => setTenantContact(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-800 outline-none focus:border-[#1f4d3f] focus:bg-white focus:ring-2 focus:ring-[#1f4d3f]/20 transition"
                />
                <p className="mt-1 text-[10px] text-slate-400">Owner will use this number to coordinate before the visit.</p>
              </div>

              {/* Message for Landlord */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  4. Message for Owner (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Coming with my parents to see room and attached bath."
                  value={tenantNotes}
                  onChange={(e) => setTenantNotes(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 outline-none focus:border-[#1f4d3f] focus:bg-white focus:ring-2 focus:ring-[#1f4d3f]/20 transition resize-none"
                />
              </div>

              {/* Modal Buttons */}
              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowVisitModal(false)}
                  className="rounded-xl px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingVisit}
                  className="rounded-xl px-5 py-2.5 text-xs font-black text-white bg-gradient-to-r from-[#1f4d3f] to-[#e08a1e] hover:opacity-95 shadow-md transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {submittingVisit ? (
                    <>
                      <Loader2 size={15} className="animate-spin" />
                      <span>Submitting Request...</span>
                    </>
                  ) : (
                    <>
                      <CalendarDays size={15} />
                      <span>Submit Visit Request →</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <BottomNav />
      {toast && <Toast toast={toast} onDismiss={() => setToast(null)} />}
    </div>
  );
}
