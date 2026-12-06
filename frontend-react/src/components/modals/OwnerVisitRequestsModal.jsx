import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Calendar,
  Clock,
  CheckCircle2,
  RotateCcw,
  Building2,
  Phone,
  Mail,
  User,
  Filter,
  Search,
  AlertCircle,
  CalendarClock,
  MapPin,
  RefreshCw,
  MessageSquare,
  ShieldCheck,
  CreditCard,
  QrCode,
  ArrowRight,
  Check,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../utils/currencyFormatter';
import { formatDate } from '../../utils/dateTimestampHelper';
import { getOwnerBedroomCoverUrl } from '../../utils/mediaStorage';
import api from '../../services/api';

const TIME_SLOT_OPTIONS = [
  '10:00-11:00 AM',
  '11:00-12:00 PM',
  '3:00-4:00 PM',
  '4:00-5:00 PM',
  '7:00-8:00 PM',
  '8:00-9:00 PM',
];

function loadRazorpayScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function OwnerVisitRequestsModal({ isOpen, onClose }) {
  const { user } = useAuth();
  const [properties, setProperties] = useState([]);
  const [requests, setRequests] = useState([]);
  const persistentPropsRef = useRef([]);
  const persistentRequestsRef = useRef([]);
  const [loading, setLoading] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'REQUESTED' | 'CONFIRMED' | 'BOOKED' | 'UNBOOKED'
  const [actionBusyId, setActionBusyId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Reschedule state: ID of request being rescheduled
  const [reschedulingId, setReschedulingId] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState(TIME_SLOT_OPTIONS[0]);
  const [customSlot, setCustomSlot] = useState('');
  const [ownerNote, setOwnerNote] = useState('');

  // Payment Checkout Modal State for ₹500 Platform Fee
  const [paymentModalData, setPaymentModalData] = useState(null); // { request, property }
  const [paymentMethod, setPaymentMethod] = useState('UPI'); // 'UPI' | 'CARD' | 'NETBANKING'
  const [paymentStep, setPaymentStep] = useState('CHECKOUT'); // 'CHECKOUT' | 'PROCESSING' | 'SUCCESS'
  const [paymentReceipt, setPaymentReceipt] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Filter strictly to visit requests belonging to properties owned by the current user
  const filterVisitsForOwner = (reqList, propList) => {
    const ownedPropList = propList.filter(
      (p) => !user?.id || !p.owner_id || String(p.owner_id) === String(user.id)
    );
    const vIds = new Set(ownedPropList.map((p) => String(p.id)));
    const vCodes = new Set(ownedPropList.map((p) => String(p.property_code || '').trim().toLowerCase()).filter(Boolean));
    const vTitles = new Set(ownedPropList.map((p) => String(p.title || '').trim().toLowerCase()).filter(Boolean));

    return reqList.filter((r) => {
      if (user?.id && r.tenant_id && String(r.tenant_id) === String(user.id) && r.owner_id && String(r.owner_id) !== String(user.id)) {
        return false;
      }
      if (vIds.has(String(r.property_id))) return true;
      if (r.property_code && vCodes.has(String(r.property_code).trim().toLowerCase())) return true;
      if (r.property_title && vTitles.has(String(r.property_title).trim().toLowerCase())) return true;
      if (user?.id && r.owner_id && String(r.owner_id) === String(user.id)) return true;
      return false;
    });
  };

  // 1. Load ONLY real properties posted by the owner and their real visit requests
  const loadData = async (isInitial = false) => {
    try {
      // A. Seed from memory cache + all localStorage stores so data is NEVER cleared or downgraded between polls
      const propMap = new Map();
      persistentPropsRef.current.forEach((p) => {
        if (p?.id) propMap.set(String(p.id), p);
      });

      try {
        const localProps = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
        if (Array.isArray(localProps)) {
          localProps.forEach((p) => {
            if (p?.id) propMap.set(String(p.id), { ...propMap.get(String(p.id)), ...p });
          });
        }
      } catch {}

      try {
        const pendingProps = JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]');
        if (Array.isArray(pendingProps)) {
          pendingProps.forEach((pp) => {
            if (pp?.id && !propMap.has(String(pp.id))) {
              propMap.set(String(pp.id), pp);
            }
          });
        }
      } catch {}

      try {
        const verifiedProps = JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]');
        if (Array.isArray(verifiedProps)) {
          verifiedProps.forEach((vp) => {
            const isOwner =
              (user?.id && (String(vp.owner_id) === String(user.id) || String(vp.ownerId) === String(user.id))) ||
              (user?.email && vp.owner_email && vp.owner_email.toLowerCase() === user.email.toLowerCase()) ||
              (user?.phone && vp.owner_phone && vp.owner_phone === user.phone);
            if (isOwner && vp?.id && !propMap.has(String(vp.id))) {
              propMap.set(String(vp.id), vp);
            }
          });
        }
      } catch {}

      // B. Load Visit Requests from memory cache + localStorage
      const reqMap = new Map();
      persistentRequestsRef.current.forEach((r) => {
        if (r?.id) reqMap.set(String(r.id), r);
      });

      try {
        const localVisits = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        if (Array.isArray(localVisits)) {
          localVisits.forEach((r) => {
            if (r?.id) reqMap.set(String(r.id), { ...reqMap.get(String(r.id)), ...r });
          });
        }
      } catch {}

      // Render cached props & requests ONLY on initial open (0ms) so background polls never flash stale local data
      if (isInitial) {
        const instantProps = Array.from(propMap.values());
        const instantReqs = filterVisitsForOwner(Array.from(reqMap.values()), instantProps);
        if (instantProps.length > 0 || instantReqs.length > 0) {
          setProperties(instantProps);
          setRequests(instantReqs);
          setLoading(false);
        }
      }

      // C. Query backend APIs in parallel for properties owned by this user + requests received on them
      try {
        const [resListings, resOwnerVisits] = await Promise.allSettled([
          api.get('/properties/owner/my-listings'),
          api.get('/visits/owner-requests'),
        ]);

        if (resListings.status === 'fulfilled' && Array.isArray(resListings.value.data?.listings)) {
          resListings.value.data.listings.forEach((ap) => {
            if (ap?.id) propMap.set(String(ap.id), { ...propMap.get(String(ap.id)), ...ap });
          });
        }

        if (resOwnerVisits.status === 'fulfilled' && Array.isArray(resOwnerVisits.value.data?.requests)) {
          // Backend is authoritative for owner visit requests; clear stale cached requests for this owner
          reqMap.clear();
          const seenActiveTenantProp = new Set();
          resOwnerVisits.value.data.requests.forEach((av) => {
            if (!av?.id) return;
            const st = String(av.status || '').toUpperCase();
            // Keep only the latest REQUESTED/RESCHEDULED visit per (property_id, tenant_id) so schedule changes never show duplicates
            if ((st === 'REQUESTED' || st === 'RESCHEDULED') && av.property_id && av.tenant_id) {
              const pairKey = `${av.property_id}:${av.tenant_id}`;
              if (seenActiveTenantProp.has(pairKey)) return;
              seenActiveTenantProp.add(pairKey);
            }
            reqMap.set(String(av.id), av);
          });
        }
      } catch {}

      // D. Ensure every property referenced by requests in reqMap is guaranteed to exist in propMap
      reqMap.forEach((req) => {
        const propId = req.property_id ? String(req.property_id) : '';
        const exists = Array.from(propMap.values()).some(
          (p) =>
            (propId && String(p.id) === propId) ||
            (p.property_code && req.property_code && String(p.property_code).trim().toLowerCase() === String(req.property_code).trim().toLowerCase()) ||
            (p.title && req.property_title && String(p.title).trim().toLowerCase() === String(req.property_title).trim().toLowerCase())
        );
        if (!exists && (propId || req.property_title)) {
          const synthId = propId || `prop-${Date.now()}`;
          propMap.set(synthId, {
            id: synthId,
            title: req.property_title || 'Listed Property',
            property_code: req.property_code || 'PROP',
            booking_status: 'UNBOOKED',
            locality: 'PointKey Verified Listing',
            city: 'Kolkata',
            owner_id: user?.id || req.owner_id || '',
          });
        }
      });

      const userProps = Array.from(propMap.values());
      const allRequests = Array.from(reqMap.values());

      // Persist merged results to memory cache & localStorage so future polls never start empty
      persistentPropsRef.current = userProps;
      persistentRequestsRef.current = allRequests;
      try {
        if (userProps.length > 0) {
          localStorage.setItem('prent_user_posted_properties', JSON.stringify(userProps));
        }
        if (allRequests.length > 0) {
          localStorage.setItem('prent_visit_requests', JSON.stringify(allRequests));
        }
      } catch {}

      // Recalculate matching visits
      const finalMatchingVisits = filterVisitsForOwner(allRequests, userProps);

      setProperties((prev) => {
        if (prev.length === userProps.length && prev.every((p, idx) => p.id === userProps[idx]?.id)) {
          return prev;
        }
        return userProps;
      });

      setRequests((prev) => {
        if (
          prev.length === finalMatchingVisits.length &&
          prev.every((p, idx) => p.id === finalMatchingVisits[idx]?.id && p.status === finalMatchingVisits[idx]?.status && p.visit_date === finalMatchingVisits[idx]?.visit_date && p.time_slot === finalMatchingVisits[idx]?.time_slot)
        ) {
          return prev;
        }
        return finalMatchingVisits;
      });
    } catch (err) {
      console.warn('Failed loading visit requests data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData(true);
      const onVisitUpdate = () => loadData(false);
      window.addEventListener('prent_visit_updated', onVisitUpdate);
      window.addEventListener('storage', onVisitUpdate);
      const interval = setInterval(() => loadData(false), 12000);

      // Lock document scroll so background page never moves or scrolls sticky search bar over modal
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';

      return () => {
        document.body.style.overflow = originalOverflow;
        window.removeEventListener('prent_visit_updated', onVisitUpdate);
        window.removeEventListener('storage', onVisitUpdate);
        clearInterval(interval);
      };
    }
  }, [isOpen]);

  // 2. Handle Confirm Visit (Optimistic 0ms UI update, background API sync)
  const handleConfirmVisit = async (visitItem) => {
    setActionBusyId(visitItem.id);
    try {
      const confirmedAt = new Date().toISOString();
      const updated = requests.map((r) =>
        r.id === visitItem.id ? { ...r, status: 'CONFIRMED', confirmed_at: confirmedAt } : r
      );
      persistentRequestsRef.current = persistentRequestsRef.current.map((r) =>
        r.id === visitItem.id ? { ...r, status: 'CONFIRMED', confirmed_at: confirmedAt } : r
      );
      setRequests(updated);

      // Fire backend sync in background so button responds instantaneously
      api.patch(`/visits/${visitItem.id}/status`, { status: 'CONFIRMED' }).catch((err) => {
        console.warn('Backend API update skipped, updating local state:', err);
      });

      try {
        const raw = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        const idx = raw.findIndex((r) => r.id === visitItem.id);
        let updatedAll;
        if (idx >= 0) {
          updatedAll = raw.map((r) =>
            r.id === visitItem.id ? { ...r, status: 'CONFIRMED', confirmed_at: new Date().toISOString() } : r
          );
        } else {
          updatedAll = [{ ...visitItem, status: 'CONFIRMED', confirmed_at: new Date().toISOString() }, ...raw];
        }
        localStorage.setItem('prent_visit_requests', JSON.stringify(updatedAll));
        window.dispatchEvent(
          new CustomEvent('prent_visit_updated', {
            detail: {
              id: visitItem.id,
              property_id: visitItem.property_id,
              property_code: visitItem.property_code,
              status: 'CONFIRMED',
              visit_date: visitItem.visit_date,
              time_slot: visitItem.time_slot,
            },
          })
        );
      } catch {}

      try {
        const notifs = JSON.parse(localStorage.getItem('prent_user_notifications') || '[]');
        notifs.unshift({
          id: `notif-${Date.now()}`,
          user_id: visitItem.tenant_id || 'tenant',
          title: 'Visit Confirmed!',
          message: `The landlord has confirmed your visit on ${visitItem.visit_date} at ${visitItem.time_slot}.`,
          created_at: new Date().toISOString(),
          read: false,
          type: 'VISIT_CONFIRMED',
        });
        localStorage.setItem('prent_user_notifications', JSON.stringify(notifs));
        window.dispatchEvent(new CustomEvent('prent_notification_added'));
      } catch {}

      showToast(`✅ Visit confirmed! When tenant visits, mark as Booked or Unbooked.`);
    } catch (err) {
      showToast('❌ Failed to confirm visit.');
    } finally {
      setActionBusyId(null);
    }
  };

  // 3. Open Reschedule Drawer
  const handleStartReschedule = (visitItem) => {
    setReschedulingId(visitItem.id);
    setNewDate(visitItem.visit_date || '');
    setNewSlot(visitItem.time_slot || TIME_SLOT_OPTIONS[0]);
    setCustomSlot('');
    setOwnerNote('');
  };

  // 4. Save Reschedule
  const handleSaveReschedule = async (visitItem) => {
    if (!newDate) {
      alert('Please select a new visit date.');
      return;
    }
    const finalSlot = customSlot.trim() || newSlot;

    setActionBusyId(visitItem.id);
    try {
      try {
        await api.patch(`/visits/${visitItem.id}/status`, {
          status: 'RESCHEDULED',
          visit_date: newDate,
          time_slot: finalSlot,
          owner_note: ownerNote.trim() || undefined,
        });
      } catch (err) {}

      const updated = requests.map((r) => {
        if (r.id === visitItem.id) {
          return {
            ...r,
            status: 'RESCHEDULED',
            original_date: r.original_date || r.visit_date,
            original_slot: r.original_slot || r.time_slot,
            visit_date: newDate,
            time_slot: finalSlot,
            owner_note: ownerNote.trim(),
            rescheduled_at: new Date().toISOString(),
          };
        }
        return r;
      });
      setRequests(updated);

      try {
        const raw = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        const updatedAll = raw.map((r) =>
          r.id === visitItem.id
            ? {
                ...r,
                status: 'RESCHEDULED',
                original_date: r.original_date || r.visit_date,
                original_slot: r.original_slot || r.time_slot,
                visit_date: newDate,
                time_slot: finalSlot,
                owner_note: ownerNote.trim(),
                rescheduled_at: new Date().toISOString(),
              }
            : r
        );
        localStorage.setItem('prent_visit_requests', JSON.stringify(updatedAll));
        window.dispatchEvent(
          new CustomEvent('prent_visit_updated', {
            detail: {
              id: visitItem.id,
              property_id: visitItem.property_id,
              property_code: visitItem.property_code,
              status: 'RESCHEDULED',
              visit_date: newDate,
              time_slot: finalSlot,
              owner_note: ownerNote.trim(),
            },
          })
        );
      } catch {}

      setReschedulingId(null);
      showToast(`🗓️ Visit rescheduled to ${newDate} (${finalSlot})!`);
    } catch (err) {
      showToast('❌ Failed to reschedule visit.');
    } finally {
      setActionBusyId(null);
    }
  };

  // 5. Click "Booked" -> Open Payment Checkout Modal for ₹500 Platform Fee
  const handleOpenBookedPayment = (visitItem, prop) => {
    setPaymentModalData({ request: visitItem, property: prop });
    setPaymentMethod('UPI');
    setPaymentStep('CHECKOUT');
    setPaymentReceipt(null);
  };

  // 6. Complete Razorpay Payment of ₹500 & Mark Property as BOOKED
  const finalizeBookedSuccess = (req, prop, txnId) => {
    const receipt = {
      txnId,
      amount: 500,
      propertyTitle: prop.title,
      propertyCode: prop.property_code || 'PROP',
      tenantName: req.tenant_name || 'Confirmed Tenant',
      date: new Date().toLocaleString(),
      paymentMethod,
    };

    try {
      const userProps = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
      const updatedProps = userProps.map((p) => {
        if (p.id === prop.id || p.property_code === prop.property_code) {
          return {
            ...p,
            booking_status: 'BOOKED',
            booked_by: req.tenant_name,
            booked_at: new Date().toISOString(),
            platform_fee_paid: 500,
            platform_fee_txn: txnId,
          };
        }
        return p;
      });
      localStorage.setItem('prent_user_posted_properties', JSON.stringify(updatedProps));
      setProperties(updatedProps);
    } catch {}

    try {
      const bookedList = JSON.parse(localStorage.getItem('prent_booked_properties') || '[]');
      const bookedEntry = {
        ...prop,
        booking_status: 'BOOKED',
        booked_by_name: req.tenant_name,
        booked_by_phone: req.tenant_phone,
        booked_at: new Date().toISOString(),
        platform_fee_paid: 500,
        txn_id: txnId,
      };
      const filtered = bookedList.filter((b) => b.id !== prop.id);
      filtered.unshift(bookedEntry);
      localStorage.setItem('prent_booked_properties', JSON.stringify(filtered));
    } catch {}

    const updatedRequests = requests.map((r) =>
      r.id === req.id
        ? { ...r, status: 'BOOKED', booking_fee_paid: 500, payment_txn_id: txnId, booked_at: new Date().toISOString() }
        : r
    );
    persistentRequestsRef.current = persistentRequestsRef.current.map((r) =>
      r.id === req.id
        ? { ...r, status: 'BOOKED', booking_fee_paid: 500, payment_txn_id: txnId, booked_at: new Date().toISOString() }
        : r
    );
    setRequests(updatedRequests);
    try {
      const raw = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
      const idx = raw.findIndex((r) => r.id === req.id);
      const mergedAll = idx >= 0
        ? raw.map((r) => (r.id === req.id ? { ...r, status: 'BOOKED', booking_fee_paid: 500, payment_txn_id: txnId, booked_at: new Date().toISOString() } : r))
        : [{ ...req, status: 'BOOKED', booking_fee_paid: 500, payment_txn_id: txnId, booked_at: new Date().toISOString() }, ...raw];
      localStorage.setItem('prent_visit_requests', JSON.stringify(mergedAll));
    } catch {}

    window.dispatchEvent(
      new CustomEvent('prent_property_status_changed', {
        detail: { id: prop.id, booking_status: 'BOOKED', property: prop },
      })
    );
    window.dispatchEvent(new CustomEvent('prent_user_updated'));
    window.dispatchEvent(new Event('storage'));

    setPaymentReceipt(receipt);
    setPaymentStep('SUCCESS');
  };

  const handlePayAndConfirmBooked = async () => {
    if (!paymentModalData) return;
    const { request: req, property: prop } = paymentModalData;

    setPaymentStep('PROCESSING');
    try {
      const { data: order } = await api.post('/payments/owner-booking-checkout', {
        property_id: prop.id,
        visit_id: req.id,
        payment_method: paymentMethod,
      });

      if (order.sandbox) {
        const { data: verified } = await api.post('/payments/owner-booking-verify', {
          order_id: order.order_id,
          visit_id: req.id,
        });
        finalizeBookedSuccess(req, prop, verified?.gateway_txn_id || order.order_id);
        return;
      }

      const scriptOk = await loadRazorpayScript();
      if (!scriptOk) {
        throw new Error('Could not load Razorpay Checkout. Please retry.');
      }

      const rzp = new window.Razorpay({
        key: order.razorpay_key_id,
        amount: Math.round(Number(order.amount || 500) * 100),
        currency: order.currency || 'INR',
        name: 'PointKey',
        description: `₹500 Booking Fee · ${prop.title || 'Property'}`,
        order_id: order.order_id,
        theme: { color: '#1f4d3f' },
        handler: async (rzpResponse) => {
          try {
            const { data: verified } = await api.post('/payments/owner-booking-verify', {
              order_id: order.order_id,
              razorpay_payment_id: rzpResponse.razorpay_payment_id,
              razorpay_signature: rzpResponse.razorpay_signature,
              visit_id: req.id,
            });
            finalizeBookedSuccess(req, prop, verified?.gateway_txn_id || rzpResponse.razorpay_payment_id);
          } catch (verifyErr) {
            alert(verifyErr?.response?.data?.message || 'Payment verification failed. Please contact support.');
            setPaymentStep('CHECKOUT');
          }
        },
        modal: {
          ondismiss: () => {
            setPaymentStep('CHECKOUT');
          },
        },
      });
      rzp.open();
    } catch (err) {
      alert(err?.response?.data?.message || err.message || 'Could not initiate ₹500 booking fee payment.');
      setPaymentStep('CHECKOUT');
    }
  };

  // 7. Click "Unbooked" -> Mark as Unbooked & Keep Live for other tenants
  const handleMarkUnbooked = async (visitItem, prop) => {
    const ok = window.confirm(
      `Tenant visited but did not confirm the booking?\n\nThis will mark "${prop.title}" as UNBOOKED so other prospective tenants can view and book it on PointKey.`
    );
    if (!ok) return;

    setActionBusyId(visitItem.id);
    try {
      // A. Call backend API (marks property UNBOOKED, unlocks for tenants, & enables tenant refund)
      await api.patch(`/properties/${prop.id}/booking-status`, { booking_status: 'UNBOOKED' });

      // B. Update prent_user_posted_properties in localStorage
      try {
        const userProps = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
        const updatedProps = userProps.map((p) => {
          if (p.id === prop.id || p.property_code === prop.property_code) {
            return {
              ...p,
              booking_status: 'UNBOOKED',
              booked_by: null,
              booked_at: null,
            };
          }
          return p;
        });
        localStorage.setItem('prent_user_posted_properties', JSON.stringify(updatedProps));
        setProperties(updatedProps);
      } catch {}

      // C. Remove from prent_booked_properties
      try {
        const bookedList = JSON.parse(localStorage.getItem('prent_booked_properties') || '[]');
        const filtered = bookedList.filter((b) => b.id !== prop.id);
        localStorage.setItem('prent_booked_properties', JSON.stringify(filtered));
      } catch {}

      // D. Update visit item status to UNBOOKED
      const unbookedFields = {
        status: 'UNBOOKED',
        unbooked_note: 'Tenant visited but did not confirm. Property restored to live listings.',
        unbooked_at: new Date().toISOString(),
      };
      const updatedRequests = requests.map((r) => (r.id === visitItem.id ? { ...r, ...unbookedFields } : r));
      persistentRequestsRef.current = persistentRequestsRef.current.map((r) =>
        r.id === visitItem.id ? { ...r, ...unbookedFields } : r
      );
      setRequests(updatedRequests);
      try {
        const raw = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        const idx = raw.findIndex((r) => r.id === visitItem.id);
        const mergedAll = idx >= 0
          ? raw.map((r) => (r.id === visitItem.id ? { ...r, ...unbookedFields } : r))
          : [{ ...visitItem, ...unbookedFields }, ...raw];
        localStorage.setItem('prent_visit_requests', JSON.stringify(mergedAll));
      } catch {}

      // E. Dispatch global event so property reappears live for tenants
      window.dispatchEvent(
        new CustomEvent('prent_property_status_changed', {
          detail: { id: prop.id, booking_status: 'UNBOOKED', property: prop },
        })
      );
      window.dispatchEvent(new CustomEvent('prent_user_updated'));
      window.dispatchEvent(new Event('storage'));

      showToast(`🟢 Property restored to Live & Unbooked! Available for other tenants.`);
    } catch (err) {
      showToast('❌ Failed to update status.');
    } finally {
      setActionBusyId(null);
    }
  };

  const getRequestTimestamp = (r) => {
    const raw = r?.created_at || r?.updated_at || r?.requested_at || r?.visit_date || 0;
    const ts = typeof raw === 'number' ? raw : Date.parse(raw);
    if (Number.isFinite(ts) && ts > 0) return ts;
    const idNum = Number(String(r?.id || '').replace(/\D/g, ''));
    return Number.isFinite(idNum) ? idNum : 0;
  };

  // Group requests strictly under the owner's posted properties (newest first)
  const propertyWiseData = useMemo(() => {
    const sortNewestFirst = (list) =>
      [...list].sort((a, b) => getRequestTimestamp(b) - getRequestTimestamp(a));

    const filteredRequests = sortNewestFirst(
      requests.filter((r) => {
        if (statusFilter === 'ALL') return true;
        return r.status === statusFilter;
      })
    );

    const targetProperties =
      selectedPropertyId === 'ALL'
        ? properties
        : properties.filter((p) => p.id === selectedPropertyId || p.property_code === selectedPropertyId);

    const matchedPropIds = new Set();
    const result = targetProperties.map((prop) => {
      const propRequests = sortNewestFirst(
        filteredRequests.filter((r) => {
          if (r.property_id) {
            return String(r.property_id) === String(prop.id);
          }
          return (
            (prop.property_code && String(r.property_code) === String(prop.property_code)) ||
            (prop.title && r.property_title && prop.title.trim().toLowerCase() === r.property_title.trim().toLowerCase())
          );
        })
      );
      propRequests.forEach((pr) => matchedPropIds.add(pr.id));
      return {
        property: prop,
        requests: propRequests,
      };
    });

    // If any request didn't match targetProperties, synthesize a container so the owner NEVER misses a request
    const unmatchedRequests = filteredRequests.filter((r) => !matchedPropIds.has(r.id));
    if (unmatchedRequests.length > 0 && selectedPropertyId === 'ALL') {
      const byProp = {};
      unmatchedRequests.forEach((req) => {
        const key = req.property_id || req.property_title || 'unmatched';
        if (!byProp[key]) byProp[key] = [];
        byProp[key].push(req);
      });
      Object.entries(byProp).forEach(([key, reqs]) => {
        const sortedReqs = sortNewestFirst(reqs);
        result.push({
          property: {
            id: sortedReqs[0].property_id || key,
            title: sortedReqs[0].property_title || 'Direct Tenant Visit Request',
            property_code: sortedReqs[0].property_code || 'PROP',
            locality: 'PointKey Verified Listing',
            city: 'Kolkata',
          },
          requests: sortedReqs,
        });
      });
    }

    // Sort property groups so the property with the latest tenant response appears at the top
    if (selectedPropertyId === 'ALL') {
      result.sort((a, b) => {
        const hasA = a.requests.length > 0 ? 1 : 0;
        const hasB = b.requests.length > 0 ? 1 : 0;
        if (hasB !== hasA) return hasB - hasA;
        const latestA = a.requests.length ? getRequestTimestamp(a.requests[0]) : 0;
        const latestB = b.requests.length ? getRequestTimestamp(b.requests[0]) : 0;
        if (latestB !== latestA) return latestB - latestA;
        return b.requests.length - a.requests.length;
      });
    }

    return result;
  }, [properties, requests, selectedPropertyId, statusFilter]);

  const totalFilteredCount = useMemo(() => {
    return propertyWiseData.reduce((acc, curr) => acc + curr.requests.length, 0);
  }, [propertyWiseData]);

  if (!isOpen) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-5 bg-black/60 backdrop-blur-sm overflow-hidden"
      onClick={onClose}
    >
      <div
        className="bg-[#FBF7EE] border border-[#E7DDC8] rounded-2xl sm:rounded-3xl max-w-4xl w-full max-h-[92dvh] flex flex-col shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Toast alert banner */}
        {toastMessage && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-[#0B2545] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Modal Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-[#E7DDC8] bg-white flex flex-wrap items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-2xl bg-[#0B2545] text-white flex items-center justify-center shadow-md">
              <CalendarClock size={20} className="text-[#FF9A1F]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-[#0B2545]">Property Visit Requests</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-[#FF9A1F]/15 text-[#C87000]">
                  {requests.length} Requests
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Manage prospective tenant visits. Confirm visit, then mark as Booked (₹500 fee) or Unbooked.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadData(false)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition"
              title="Refresh requests"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Toolbar: Property Selector & Status Filter */}
        <div className="px-4 sm:px-6 py-3 bg-[#F5EEDB] border-b border-[#E7DDC8] flex flex-wrap items-center justify-between gap-2.5 text-xs">
          {/* Property Selector */}
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <Building2 size={13} className="text-[#0B2545]" /> Your Properties:
            </span>
            <select
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="bg-white border border-[#E7DDC8] rounded-xl px-3 py-1.5 text-xs font-bold text-[#0B2545] shadow-sm outline-none focus:border-[#0B2545]"
            >
              <option value="ALL">All Your Properties ({properties.length})</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.property_code ? `[${p.property_code}] ` : ''}{p.title}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1 bg-white/80 p-1 rounded-xl border border-[#E7DDC8]">
            <button
              type="button"
              onClick={() => setStatusFilter('ALL')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition ${
                statusFilter === 'ALL'
                  ? 'bg-[#0B2545] text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('REQUESTED')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                statusFilter === 'REQUESTED'
                  ? 'bg-amber-500 text-white shadow-sm'
                  : 'text-slate-600 hover:text-amber-700'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
              Pending
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('CONFIRMED')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                statusFilter === 'CONFIRMED'
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-emerald-700'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              Confirmed
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter('BOOKED')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                statusFilter === 'BOOKED'
                  ? 'bg-purple-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-purple-700'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-purple-400"></span>
              Booked
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 overscroll-contain">
          {loading && propertyWiseData.length === 0 && (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="animate-spin mx-auto mb-2 text-[#0B2545]" size={24} />
              <p className="text-xs font-bold">Loading your visit requests...</p>
            </div>
          )}

          {!loading && propertyWiseData.length === 0 && (
            <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-3">
              <Building2 size={42} className="mx-auto text-slate-300" />
              <h3 className="text-base font-black text-slate-800">No Properties Posted Yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Once you post a Room, Flat, PG or Mess, it will show up here along with prospective tenant visit requests.
              </p>
            </div>
          )}

          {propertyWiseData.length > 0 &&
            propertyWiseData.map(({ property, requests: propRequests }) => {
              const isPropBooked = property.booking_status === 'BOOKED';

              return (
                <div
                  key={property.id}
                  className="group bg-white rounded-2xl border-2 border-[#E7DDC8] ring-1 ring-[#E7DDC8] shadow-md overflow-hidden transition-all duration-200 hover:border-[#0B2545]/45 hover:shadow-lg hover:-translate-y-0.5"
                >
                  {/* Property Banner */}
                  <div className="p-4 bg-gradient-to-r from-slate-50 to-amber-50/40 border-b border-[#E7DDC8] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-300 shadow-xs">
                        <img
                          src={getOwnerBedroomCoverUrl(
                            property,
                            'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80'
                          )}
                          alt={property.title}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            e.target.src =
                              'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80';
                          }}
                        />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-[#0B2545] text-white font-mono text-[10px] font-black">
                            {property.property_code || 'PROP'}
                          </span>
                          <h3 className="text-sm font-black text-[#0B2545] truncate max-w-xs sm:max-w-md">
                            {property.title}
                          </h3>
                          {isPropBooked ? (
                            <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-purple-300 text-[10px] font-black">
                              🔒 BOOKED
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-black">
                              🟢 LIVE / UNBOOKED
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin size={11} className="text-slate-400 shrink-0" />
                          <span className="truncate">
                            {property.locality ? `${property.locality}, ` : ''}
                            {property.city || 'Kolkata, WB'}
                          </span>
                          {(property.monthly_rent || property.price) && (
                            <>
                              <span className="text-slate-300">•</span>
                              <span className="font-extrabold text-emerald-700">
                                {formatINR(property.monthly_rent || property.price)}/mo
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-full text-xs font-black bg-[#0B2545]/10 text-[#0B2545]">
                        {propRequests.length} {propRequests.length === 1 ? 'Visit' : 'Visits'}
                      </span>
                    </div>
                  </div>

                  {/* Visit Requests List */}
                  <div className="divide-y divide-slate-100 p-3 sm:p-4 space-y-3">
                    {propRequests.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl">
                        No visit requests received for this property yet. When a prospective tenant books a visit, it will appear here.
                      </div>
                    ) : (
                      propRequests.map((req) => {
                        const isRescheduling = reschedulingId === req.id;
                        const isBusy = actionBusyId === req.id;
                        const reqStatus = String(req.status || 'REQUESTED').toUpperCase();
                        const isConfirmed = reqStatus === 'CONFIRMED';
                        const isBooked = reqStatus === 'BOOKED';
                        const isUnbooked = reqStatus === 'UNBOOKED';
                        const canManageRequest = Boolean(
                          user?.id &&
                            (!req.owner_id ||
                              String(req.owner_id) === String(user.id) ||
                              String(property.owner_id) === String(user.id))
                        );

                        const emailPrefix = req.tenant_email && req.tenant_email.includes('@') ? req.tenant_email.split('@')[0] : '';
                        const isPlaceholderName = !req.tenant_name || /^user\s*\d*$/i.test(String(req.tenant_name).trim());
                        const displayTenantName = isPlaceholderName ? (emailPrefix || req.tenant_name || 'Interested Tenant') : req.tenant_name;

                        return (
                          <div
                            key={req.id}
                            className={`p-4 rounded-xl border transition-all ${
                              isBooked
                                ? 'bg-purple-50/50 border-purple-200'
                                : isConfirmed
                                ? 'bg-emerald-50/40 border-emerald-300 shadow-xs'
                                : reqStatus === 'RESCHEDULED'
                                ? 'bg-blue-50/40 border-blue-200'
                                : isUnbooked
                                ? 'bg-slate-50/70 border-slate-200'
                                : 'bg-white border-slate-200 hover:border-amber-300'
                            }`}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              {/* Tenant Details */}
                              <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-full bg-[#0B2545] text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                                  {displayTenantName ? displayTenantName.charAt(0).toUpperCase() : 'T'}
                                </div>
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-black text-slate-800">
                                      {displayTenantName}
                                    </h4>
                                    {req.tenant_rating && (
                                      <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                                        ★ {Number(req.tenant_rating).toFixed(1)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 mt-0.5">
                                    {req.tenant_phone && (
                                      <a
                                        href={`tel:${req.tenant_phone}`}
                                        className="flex items-center gap-1 hover:text-[#0B2545] font-semibold"
                                      >
                                        <Phone size={11} className="text-slate-400" />
                                        <span>{req.tenant_phone}</span>
                                      </a>
                                    )}
                                    {req.tenant_email && (
                                      <span className="flex items-center gap-1">
                                        <Mail size={11} className="text-slate-400" />
                                        <span>{req.tenant_email}</span>
                                      </span>
                                    )}
                                  </div>
                                  {req.notes && (
                                    <p className="text-xs text-slate-600 bg-slate-50 border border-slate-100 rounded-lg p-2 mt-2 italic flex items-start gap-1.5">
                                      <MessageSquare size={12} className="text-slate-400 shrink-0 mt-0.5" />
                                      <span>&ldquo;{req.notes}&rdquo;</span>
                                    </p>
                                  )}
                                </div>
                              </div>

                              {/* Status Badge & Visit Date/Slot */}
                              <div className="text-right">
                                {isBooked && (
                                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-purple-100 text-purple-900 border border-purple-300 shadow-xs">
                                    <Sparkles size={13} className="text-purple-600" /> Room Booked (₹500 Fee Paid)
                                  </span>
                                )}
                                {isConfirmed && (
                                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-xs">
                                    <CheckCircle2 size={13} className="text-emerald-600" /> Visit Confirmed
                                  </span>
                                )}
                                {reqStatus === 'RESCHEDULED' && (
                                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-blue-100 text-blue-800 border border-blue-300 shadow-xs">
                                    <RotateCcw size={13} className="text-blue-600" /> Rescheduled
                                  </span>
                                )}
                                {(reqStatus === 'REQUESTED' || reqStatus === 'PENDING') && (
                                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300 shadow-xs">
                                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                                    Pending Confirmation
                                  </span>
                                )}
                                {isUnbooked && (
                                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-slate-100 text-slate-700 border border-slate-300 shadow-xs">
                                    🔄 Unbooked / Not Taken
                                  </span>
                                )}

                                <div className="mt-2 text-xs font-bold text-slate-700">
                                  <span className="flex items-center gap-1 justify-end text-slate-800">
                                    <Calendar size={12} className="text-[#0B2545]" />
                                    {formatDate(req.visit_date)}
                                  </span>
                                  <span className="flex items-center gap-1 justify-end text-slate-500 text-[11px] mt-0.5">
                                    <Clock size={11} className="text-slate-400" />
                                    {req.time_slot}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Reschedule Box */}
                            {isRescheduling && (
                              <div className="mt-4 p-4 rounded-xl bg-amber-50/80 border border-amber-200 animate-in fade-in duration-150">
                                <div className="flex items-center justify-between mb-3">
                                  <h5 className="text-xs font-black text-amber-950 flex items-center gap-1.5">
                                    <RotateCcw size={14} className="text-amber-600" />
                                    Reschedule Visit for {req.tenant_name}
                                  </h5>
                                  <button
                                    type="button"
                                    onClick={() => setReschedulingId(null)}
                                    className="text-slate-400 hover:text-slate-700 text-xs"
                                  >
                                    ✕ Cancel
                                  </button>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                                  <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                      New Visit Date *
                                    </label>
                                    <input
                                      type="date"
                                      min={todayStr}
                                      value={newDate}
                                      onChange={(e) => setNewDate(e.target.value)}
                                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#0B2545]"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                      Select Time Slot *
                                    </label>
                                    <select
                                      value={newSlot}
                                      onChange={(e) => setNewSlot(e.target.value)}
                                      className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#0B2545]"
                                    >
                                      {TIME_SLOT_OPTIONS.map((slot) => (
                                        <option key={slot} value={slot}>
                                          {slot}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setReschedulingId(null)}
                                    className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-100 transition"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSaveReschedule(req)}
                                    className="px-4 py-1.5 rounded-xl bg-[#0B2545] hover:bg-slate-900 text-white text-xs font-black shadow transition flex items-center gap-1.5"
                                  >
                                    {isBusy ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                                    Confirm Reschedule
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Action Buttons: Confirm, Booked, Unbooked, Reschedule */}
                            {!isRescheduling && (
                              <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] text-slate-400">
                                  Requested on {formatDate(req.created_at)}
                                </span>

                                <div className="flex flex-wrap items-center gap-2">
                                  {/* 1. BEFORE CONFIRMATION (REQUESTED, PENDING, or RESCHEDULED): Show Confirm Visit & Reschedule */}
                                  {canManageRequest && (reqStatus === 'REQUESTED' || reqStatus === 'PENDING' || reqStatus === 'RESCHEDULED') && (
                                    <>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleConfirmVisit(req)}
                                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs transition flex items-center gap-1.5"
                                      >
                                        {isBusy ? <RefreshCw size={12} className="animate-spin" /> : <CheckCircle2 size={13} />}
                                        Confirm Visit
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleStartReschedule(req)}
                                        className="px-3 py-1.5 rounded-xl border border-blue-300 bg-blue-50/50 hover:bg-blue-100 text-blue-700 text-xs font-black transition flex items-center gap-1"
                                      >
                                        <RotateCcw size={12} />
                                        Reschedule
                                      </button>
                                    </>
                                  )}

                                  {/* 2. AFTER CONFIRMATION: Show ONLY the 2 requested buttons: "Booked" & "Unbooked" */}
                                  {canManageRequest && isConfirmed && (
                                    <>
                                      {/* Booked Button -> Opens ₹500 Razorpay Booking Fee Checkout Modal */}
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleOpenBookedPayment(req, property)}
                                        className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition flex items-center gap-1.5"
                                        title="Tenant confirmed room! Pay ₹500 platform fee via Razorpay to mark as Booked."
                                      >
                                        <Sparkles size={13} className="text-amber-300" />
                                        Booked (Pay ₹500 Fee)
                                      </button>

                                      {/* Unbooked Button -> Keeps property live and enables tenant refund */}
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleMarkUnbooked(req, property)}
                                        className="px-3.5 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition flex items-center gap-1.5"
                                        title="Tenant did not confirm. Restore property for all tenants and enable tenant refund."
                                      >
                                        <RotateCcw size={12} />
                                        Unbooked (Keep Available)
                                      </button>
                                    </>
                                  )}

                                  {/* 3. IF ALREADY BOOKED: Option to restore to Unbooked if tenant cancels later */}
                                  {canManageRequest && isBooked && (
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => handleMarkUnbooked(req, property)}
                                      className="px-3 py-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition flex items-center gap-1.5"
                                    >
                                      <RotateCcw size={12} />
                                      Re-open Listing (Unbook)
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-[#E7DDC8] bg-white flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Showing <b>{totalFilteredCount}</b> requests across your properties
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-slate-900 text-white text-xs font-bold transition shadow-sm"
          >
            Done
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* ₹500 PLATFORM BOOKING FEE PAYMENT CHECKOUT MODAL                           */}
      {/* ========================================================================= */}
      {paymentModalData && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in duration-200"
          onClick={() => {
            if (paymentStep !== 'PROCESSING') setPaymentModalData(null);
          }}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 relative overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {paymentStep === 'CHECKOUT' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
                      <ShieldCheck size={18} />
                    </div>
                    <div>
                      <h3 className="text-base font-black text-[#0B2545]">Confirm Property Booking</h3>
                      <p className="text-[11px] text-slate-500">PointKey Official Booking Confirmation</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPaymentModalData(null)}
                    className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 text-xs font-bold transition"
                  >
                    ✕
                  </button>
                </div>

                {/* Property & Tenant Summary */}
                <div className="bg-[#FBF7EE] p-3.5 rounded-2xl border border-[#E7DDC8] space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-600">Property:</span>
                    <span className="font-black text-[#0B2545] truncate max-w-[160px] sm:max-w-[200px]">
                      {paymentModalData.property.title}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-600">Confirmed Tenant:</span>
                    <span className="font-bold text-slate-800">
                      {paymentModalData.request.tenant_name}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-600">Monthly Rent:</span>
                    <span className="font-black text-emerald-700">
                      {formatINR(paymentModalData.property.monthly_rent || paymentModalData.property.price)}/mo
                    </span>
                  </div>
                </div>

                {/* Platform Fee Breakdown */}
                <div className="border border-slate-100 rounded-2xl p-3.5 bg-slate-50/60 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>PointKey Platform Booking Fee:</span>
                    <span className="font-bold text-slate-900">₹500.00</span>
                  </div>
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Brokerage Commission:</span>
                    <span className="font-bold text-emerald-600">₹0 (Zero Brokerage)</span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-sm">
                    <span className="font-extrabold text-slate-800">Total Payable:</span>
                    <span className="font-black text-emerald-700 text-lg">₹500.00</span>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-2">
                    Select Payment Method
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('UPI')}
                      className={`p-2.5 rounded-xl border text-center text-xs font-bold transition flex flex-col items-center gap-1 ${
                        paymentMethod === 'UPI'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <QrCode size={16} />
                      <span>UPI / QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('CARD')}
                      className={`p-2.5 rounded-xl border text-center text-xs font-bold transition flex flex-col items-center gap-1 ${
                        paymentMethod === 'CARD'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <CreditCard size={16} />
                      <span>Card</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('NETBANKING')}
                      className={`p-2.5 rounded-xl border text-center text-xs font-bold transition flex flex-col items-center gap-1 ${
                        paymentMethod === 'NETBANKING'
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <Building2 size={16} />
                      <span>NetBanking</span>
                    </button>
                  </div>
                </div>

                {paymentMethod === 'UPI' && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs space-y-1">
                    <p className="font-bold text-slate-700">PointKey Merchant VPA</p>
                    <p className="font-mono text-emerald-700 font-black text-xs">pointkey.rentals@icici</p>
                    <p className="text-[10px] text-slate-400">Instant approval via GPay / PhonePe / Paytm / BHIM</p>
                  </div>
                )}

                {/* Notice */}
                <p className="text-[11px] text-slate-500 leading-tight">
                  Once payment of ₹500 is completed, this property will be marked as <b>BOOKED</b> and moved to Booked Properties.
                </p>

                {/* Pay Button */}
                <button
                  type="button"
                  onClick={handlePayAndConfirmBooked}
                  className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-lg transition flex items-center justify-center gap-2"
                >
                  <ShieldCheck size={18} />
                  <span>Pay ₹500 &amp; Confirm Booking</span>
                </button>
              </div>
            )}

            {paymentStep === 'PROCESSING' && (
              <div className="py-12 text-center space-y-3">
                <RefreshCw size={36} className="animate-spin mx-auto text-emerald-600" />
                <h4 className="text-base font-black text-slate-800">Processing ₹500 Payment...</h4>
                <p className="text-xs text-slate-500">
                  Verifying with gateway and locking property as Booked. Please do not close this window.
                </p>
              </div>
            )}

            {paymentStep === 'SUCCESS' && paymentReceipt && (
              <div className="text-center space-y-4 py-2 animate-in fade-in zoom-in-95 duration-200">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center text-2xl shadow-sm">
                  🎉
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-800">Property Booked Successfully!</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Platform booking fee of ₹500 paid. This property has been moved to Booked Properties.
                  </p>
                </div>

                <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-xs space-y-1.5 text-left">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Transaction ID:</span>
                    <span className="font-mono font-bold text-slate-800">{paymentReceipt.txnId}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Amount Paid:</span>
                    <span className="font-black text-emerald-700">₹500.00</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Property:</span>
                    <span className="font-bold text-slate-800 truncate max-w-[200px]">{paymentReceipt.propertyTitle}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Booked By:</span>
                    <span className="font-bold text-slate-800">{paymentReceipt.tenantName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Date &amp; Time:</span>
                    <span className="text-slate-700">{paymentReceipt.date}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setPaymentModalData(null)}
                  className="w-full py-2.5 rounded-xl bg-[#0B2545] hover:bg-slate-900 text-white font-bold text-xs transition"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
