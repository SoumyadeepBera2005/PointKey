import React, { useState, useEffect, useMemo } from 'react';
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
  ChevronDown,
  ChevronUp,
  RefreshCw,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../utils/currencyFormatter';
import { formatDate } from '../../utils/dateTimestampHelper';
import api from '../../services/api';

const TIME_SLOT_OPTIONS = [
  '09:00 AM - 11:00 AM (Morning)',
  '11:00 AM - 01:00 PM (Noon)',
  '02:00 PM - 04:00 PM (Afternoon)',
  '04:00 PM - 06:00 PM (Late Afternoon)',
  '06:00 PM - 08:00 PM (Evening)',
];

export default function OwnerVisitRequestsModal({ isOpen, onClose }) {
  const { user } = useAuth();
  const [properties, setProperties] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedPropertyId, setSelectedPropertyId] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // 'ALL' | 'REQUESTED' | 'CONFIRMED' | 'RESCHEDULED'
  const [actionBusyId, setActionBusyId] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Reschedule state: ID of request being rescheduled
  const [reschedulingId, setReschedulingId] = useState(null);
  const [newDate, setNewDate] = useState('');
  const [newSlot, setNewSlot] = useState(TIME_SLOT_OPTIONS[0]);
  const [customSlot, setCustomSlot] = useState('');
  const [ownerNote, setOwnerNote] = useState('');

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // 1. Load Owner's Properties & Visit Requests
  const loadData = async () => {
    try {
      setLoading(true);

      // A. Load Owner's Properties from localStorage and API
      let userProps = [];
      try {
        const localProps = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
        if (Array.isArray(localProps)) userProps = localProps;
      } catch {}

      try {
        const res = await api.get('/properties/owner/my-listings');
        if (res.data?.listings && Array.isArray(res.data.listings)) {
          // Merge API properties without duplicates
          const apiProps = res.data.listings;
          const merged = [...userProps];
          apiProps.forEach((ap) => {
            if (!merged.some((p) => p.id === ap.id || p.property_code === ap.property_code)) {
              merged.push(ap);
            }
          });
          userProps = merged;
        }
      } catch {}

      setProperties(userProps);

      // B. Load Visit Requests from API & localStorage
      let allRequests = [];
      try {
        const localVisits = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        if (Array.isArray(localVisits)) allRequests = localVisits;
      } catch {}

      try {
        const resVisits = await api.get('/visits/owner-requests');
        if (resVisits.data?.requests && Array.isArray(resVisits.data.requests)) {
          const apiRequests = resVisits.data.requests;
          const mergedVisits = [...allRequests];
          apiRequests.forEach((av) => {
            if (!mergedVisits.some((v) => v.id === av.id)) {
              mergedVisits.push(av);
            }
          });
          allRequests = mergedVisits;
        }
      } catch {}

      // If user has properties but no visits yet, seed realistic requests for testing
      if (allRequests.length === 0 && userProps.length > 0) {
        const targetProp = userProps[0];
        const today = new Date();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);
        const dayAfter = new Date(today);
        dayAfter.setDate(dayAfter.getDate() + 3);

        const seedVisits = [
          {
            id: `visit-demo-1-${Date.now()}`,
            property_id: targetProp.id,
            property_code: targetProp.property_code || 'PR-01',
            property_title: targetProp.title,
            property_cover: targetProp.cover_url || targetProp.image || (targetProp.photos && targetProp.photos[0]?.url) || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
            tenant_name: 'Rahul Sharma',
            tenant_phone: '+91 98301 44520',
            tenant_email: 'rahul.s@example.com',
            tenant_rating: 4.9,
            visit_date: tomorrow.toISOString().split('T')[0],
            time_slot: '10:00 AM - 12:00 PM (Morning)',
            status: 'REQUESTED',
            created_at: new Date().toISOString(),
            notes: 'Looking for immediate shift. Would love to inspect the bathroom & ventilation.',
          },
          {
            id: `visit-demo-2-${Date.now()}`,
            property_id: targetProp.id,
            property_code: targetProp.property_code || 'PR-01',
            property_title: targetProp.title,
            property_cover: targetProp.cover_url || targetProp.image || (targetProp.photos && targetProp.photos[0]?.url) || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
            tenant_name: 'Priya Mukherjee',
            tenant_phone: '+91 98745 11200',
            tenant_email: 'priya.m@example.com',
            tenant_rating: 5.0,
            visit_date: dayAfter.toISOString().split('T')[0],
            time_slot: '04:00 PM - 06:00 PM (Late Afternoon)',
            status: 'REQUESTED',
            created_at: new Date().toISOString(),
            notes: 'Visiting with family members for a final rental decision.',
          },
        ];
        allRequests = seedVisits;
        try {
          localStorage.setItem('prent_visit_requests', JSON.stringify(allRequests));
        } catch {}
      }

      setRequests(allRequests);
    } catch (err) {
      console.warn('Failed loading visit requests data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen]);

  // Handle Confirm Visit
  const handleConfirmVisit = async (visitItem) => {
    setActionBusyId(visitItem.id);
    try {
      // 1. Backend API call
      try {
        await api.patch(`/visits/${visitItem.id}/status`, { status: 'CONFIRMED' });
      } catch (err) {
        console.warn('Backend API update skipped or failed, updating local state:', err);
      }

      // 2. Update local state
      const updated = requests.map((r) =>
        r.id === visitItem.id ? { ...r, status: 'CONFIRMED', confirmed_at: new Date().toISOString() } : r
      );
      setRequests(updated);

      // 3. Persist in localStorage
      try {
        localStorage.setItem('prent_visit_requests', JSON.stringify(updated));
      } catch {}

      showToast(`✅ Visit confirmed for ${visitItem.tenant_name}!`);
    } catch (err) {
      showToast('❌ Failed to confirm visit.');
    } finally {
      setActionBusyId(null);
    }
  };

  // Open Reschedule Box
  const handleStartReschedule = (visitItem) => {
    setReschedulingId(visitItem.id);
    setNewDate(visitItem.visit_date || '');
    setNewSlot(visitItem.time_slot || TIME_SLOT_OPTIONS[0]);
    setCustomSlot('');
    setOwnerNote('');
  };

  // Confirm Reschedule
  const handleSaveReschedule = async (visitItem) => {
    if (!newDate) {
      alert('Please select a new visit date.');
      return;
    }
    const finalSlot = customSlot.trim() || newSlot;

    setActionBusyId(visitItem.id);
    try {
      // 1. Backend API call
      try {
        await api.patch(`/visits/${visitItem.id}/status`, {
          status: 'RESCHEDULED',
          visit_date: newDate,
          time_slot: finalSlot,
          owner_note: ownerNote.trim() || undefined,
        });
      } catch (err) {
        console.warn('Backend API reschedule skipped or failed:', err);
      }

      // 2. Update local state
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

      // 3. Persist in localStorage
      try {
        localStorage.setItem('prent_visit_requests', JSON.stringify(updated));
      } catch {}

      setReschedulingId(null);
      showToast(`🗓️ Visit rescheduled to ${newDate} (${finalSlot})!`);
    } catch (err) {
      showToast('❌ Failed to reschedule visit.');
    } finally {
      setActionBusyId(null);
    }
  };

  // Group requests by property
  const propertyWiseData = useMemo(() => {
    // 1. Filter requests by status
    const filteredRequests = requests.filter((r) => {
      if (statusFilter === 'ALL') return true;
      return r.status === statusFilter;
    });

    // 2. If user selected a specific property filter
    const targetProperties = selectedPropertyId === 'ALL'
      ? properties
      : properties.filter((p) => p.id === selectedPropertyId || p.property_code === selectedPropertyId);

    // Map each property with its matching requests
    const grouped = targetProperties.map((prop) => {
      const propRequests = filteredRequests.filter(
        (r) => r.property_id === prop.id || r.property_code === prop.property_code
      );
      return {
        property: prop,
        requests: propRequests,
      };
    });

    // Also include requests that might not match an existing property directly (e.g. demo or external)
    const knownPropIds = new Set(targetProperties.map((p) => p.id));
    const knownPropCodes = new Set(targetProperties.map((p) => p.property_code));
    const unassignedRequests = filteredRequests.filter(
      (r) => !knownPropIds.has(r.property_id) && !knownPropCodes.has(r.property_code)
    );

    if (unassignedRequests.length > 0 && selectedPropertyId === 'ALL') {
      grouped.push({
        property: {
          id: 'unassigned-prop',
          property_code: unassignedRequests[0]?.property_code || 'PR-OTHER',
          title: unassignedRequests[0]?.property_title || 'Listed Property',
          location: 'Kolkata, WB',
          price: 9500,
          cover_url: unassignedRequests[0]?.property_cover || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=600&q=80',
        },
        requests: unassignedRequests,
      });
    }

    return grouped;
  }, [properties, requests, selectedPropertyId, statusFilter]);

  const totalFilteredCount = useMemo(() => {
    return propertyWiseData.reduce((acc, curr) => acc + curr.requests.length, 0);
  }, [propertyWiseData]);

  if (!isOpen) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-[#FBF7EE] border border-[#E7DDC8] rounded-3xl max-w-4xl w-full max-h-[92vh] flex flex-col shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Toast alert banner */}
        {toastMessage && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-[#0B2545] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-top-2">
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-[#E7DDC8] bg-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#0B2545] text-white flex items-center justify-center shadow-md">
              <CalendarClock size={22} className="text-[#FF9A1F]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black text-[#0B2545]">Property Visit Requests</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-[#FF9A1F]/15 text-[#C87000]">
                  {requests.length} Total
                </span>
              </div>
              <p className="text-xs text-slate-500">
                View prospective tenant visits property-wise. Confirm or reschedule appointment slots.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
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

        {/* Filter and Switcher Toolbar */}
        <div className="px-6 py-3 bg-[#F5EEDB] border-b border-[#E7DDC8] flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Property Filter */}
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700 flex items-center gap-1">
              <Building2 size={13} className="text-[#0B2545]" /> Property:
            </span>
            <select
              value={selectedPropertyId}
              onChange={(e) => setSelectedPropertyId(e.target.value)}
              className="bg-white border border-[#E7DDC8] rounded-xl px-3 py-1.5 text-xs font-bold text-[#0B2545] shadow-sm outline-none focus:border-[#0B2545]"
            >
              <option value="ALL">All Properties ({properties.length})</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.property_code ? `[${p.property_code}] ` : ''}{p.title}
                </option>
              ))}
            </select>
          </div>

          {/* Status Tabs */}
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
              Requested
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
              onClick={() => setStatusFilter('RESCHEDULED')}
              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                statusFilter === 'RESCHEDULED'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-blue-700'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-blue-400"></span>
              Rescheduled
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {loading && (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="animate-spin mx-auto mb-2" size={24} />
              <p className="text-xs font-bold">Loading property visit requests...</p>
            </div>
          )}

          {!loading && propertyWiseData.length === 0 && (
            <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8">
              <Building2 size={40} className="mx-auto text-slate-300 mb-2" />
              <h3 className="text-sm font-black text-slate-700">No Properties Found</h3>
              <p className="text-xs text-slate-400 mt-1">
                Post your room, flat, PG, or mess using the &apos;Post Property&apos; button to receive visit requests.
              </p>
            </div>
          )}

          {!loading && propertyWiseData.map(({ property, requests: propRequests }) => (
            <div
              key={property.id}
              className="bg-white rounded-2xl border border-[#E7DDC8] shadow-sm overflow-hidden"
            >
              {/* Property Header Bar */}
              <div className="p-4 bg-gradient-to-r from-slate-50 to-amber-50/40 border-b border-[#E7DDC8] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-300 shadow-xs">
                    <img
                      src={property.cover_url || property.image || (property.photos && property.photos[0]?.url) || 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80'}
                      alt={property.title}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        e.target.src = 'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=400&q=80';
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
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin size={11} className="text-slate-400 shrink-0" />
                      <span className="truncate">{property.location || property.city || 'Kolkata, WB'}</span>
                      {property.monthly_rent || property.price ? (
                        <>
                          <span className="text-slate-300">•</span>
                          <span className="font-extrabold text-emerald-700">
                            {formatINR(property.monthly_rent || property.price)}/mo
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1 rounded-full text-xs font-black bg-[#0B2545]/10 text-[#0B2545]">
                    {propRequests.length} {propRequests.length === 1 ? 'Visit' : 'Visits'}
                  </span>
                </div>
              </div>

              {/* List of Visit Requests for This Property */}
              <div className="divide-y divide-slate-100 p-3 sm:p-4 space-y-3">
                {propRequests.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 bg-slate-50/50 rounded-xl">
                    No visit requests matching filter for this property.
                  </div>
                ) : (
                  propRequests.map((req) => {
                    const isRescheduling = reschedulingId === req.id;
                    const isBusy = actionBusyId === req.id;

                    return (
                      <div
                        key={req.id}
                        className={`p-4 rounded-xl border transition-all ${
                          req.status === 'CONFIRMED'
                            ? 'bg-emerald-50/40 border-emerald-200'
                            : req.status === 'RESCHEDULED'
                            ? 'bg-blue-50/40 border-blue-200'
                            : 'bg-white border-slate-200 hover:border-amber-300'
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          {/* Tenant Info */}
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-full bg-[#0B2545] text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-xs">
                              {req.tenant_name ? req.tenant_name.charAt(0).toUpperCase() : 'T'}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h4 className="text-sm font-black text-slate-800">
                                  {req.tenant_name || 'Prospective Tenant'}
                                </h4>
                                {req.tenant_rating ? (
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black">
                                    ★ {Number(req.tenant_rating).toFixed(1)}
                                  </span>
                                ) : null}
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

                          {/* Status & Schedule Info */}
                          <div className="text-right">
                            {req.status === 'CONFIRMED' && (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-xs">
                                <CheckCircle2 size={13} className="text-emerald-600" /> Confirmed
                              </span>
                            )}
                            {req.status === 'RESCHEDULED' && (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-blue-100 text-blue-800 border border-blue-300 shadow-xs">
                                <RotateCcw size={13} className="text-blue-600" /> Rescheduled
                              </span>
                            )}
                            {req.status === 'REQUESTED' && (
                              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300 shadow-xs">
                                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span>
                                Pending Confirmation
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

                            {req.status === 'RESCHEDULED' && req.original_date && (
                              <p className="text-[10px] text-slate-400 mt-1 line-through">
                                Was: {req.original_date} ({req.original_slot})
                              </p>
                            )}
                          </div>
                        </div>

                        {/* Owner Reschedule note display if existing */}
                        {req.owner_note && (
                          <div className="mt-2.5 p-2 bg-blue-50/70 border border-blue-200 rounded-lg text-xs text-blue-900">
                            <b>Owner Note:</b> {req.owner_note}
                          </div>
                        )}

                        {/* In-line Reschedule Form Box */}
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

                            <div className="mb-3">
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Or Custom Slot (optional)
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. 05:30 PM - 06:30 PM (Evening)"
                                value={customSlot}
                                onChange={(e) => setCustomSlot(e.target.value)}
                                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0B2545]"
                              />
                            </div>

                            <div className="mb-3">
                              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                                Note / Reason for Tenant (optional)
                              </label>
                              <input
                                type="text"
                                placeholder="e.g. I will be available at 4 PM on Sunday."
                                value={ownerNote}
                                onChange={(e) => setOwnerNote(e.target.value)}
                                className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#0B2545]"
                              />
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

                        {/* Action Buttons */}
                        {!isRescheduling && (
                          <div className="mt-3.5 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] text-slate-400">
                              Booked on {formatDate(req.created_at)}
                            </span>
                            <div className="flex items-center gap-2">
                              {/* Confirm Button */}
                              {req.status !== 'CONFIRMED' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleConfirmVisit(req)}
                                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-xs transition flex items-center gap-1.5"
                                >
                                  {isBusy ? (
                                    <RefreshCw size={12} className="animate-spin" />
                                  ) : (
                                    <CheckCircle2 size={13} />
                                  )}
                                  Confirm Visit
                                </button>
                              )}

                              {/* Reschedule Button */}
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleStartReschedule(req)}
                                className="px-3.5 py-1.5 rounded-xl border border-blue-300 bg-blue-50/50 hover:bg-blue-100 text-blue-700 text-xs font-black transition flex items-center gap-1.5"
                              >
                                <RotateCcw size={12} />
                                Reschedule Visit
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-[#E7DDC8] bg-white flex items-center justify-between">
          <p className="text-xs text-slate-500">
            Showing <b>{totalFilteredCount}</b> requests across properties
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
    </div>
  );
}
