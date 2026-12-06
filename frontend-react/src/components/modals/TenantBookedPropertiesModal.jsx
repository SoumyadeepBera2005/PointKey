import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  CalendarDays,
  Clock,
  CheckCircle2,
  Building2,
  MapPin,
  RefreshCw,
  ArrowRight,
  CalendarClock,
  Edit3,
  Check,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { formatINR } from '../../utils/currencyFormatter';
import { formatDate } from '../../utils/dateTimestampHelper';
import { getOwnerBedroomCoverUrl } from '../../utils/mediaStorage';
import api from '../../services/api';

const VISIT_SLOTS = [
  '10:00-11:00 AM',
  '11:00-12:00 PM',
  '3:00-4:00 PM',
  '4:00-5:00 PM',
  '7:00-8:00 PM',
  '8:00-9:00 PM',
];

export default function TenantBookedPropertiesModal({ isOpen, onClose }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [editingKey, setEditingKey] = useState(null);
  const [editDate, setEditDate] = useState('');
  const [editSlot, setEditSlot] = useState(VISIT_SLOTS[0]);
  const [saving, setSaving] = useState(false);
  const [toastMsg, setToastMsg] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const loadBookedAndScheduled = async (isInitial = false) => {
    if (!user) return;
    if (isInitial) setLoading(true);
    try {
      const propMap = new Map();

      // 1. Local properties cache for metadata enrichment
      const localPropLookup = new Map();
      try {
        const allLocal = [
          ...JSON.parse(localStorage.getItem('prent_booked_properties') || '[]'),
          ...JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]'),
          ...JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]'),
          ...JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]'),
        ];
        allLocal.forEach((p) => {
          if (p?.id) localPropLookup.set(String(p.id), p);
        });
      } catch {}

      // 2. Load unlocked & booked properties from localStorage for this tenant
      try {
        const unlockedIds = JSON.parse(localStorage.getItem('prent_unlocked_properties') || '[]');
        if (Array.isArray(unlockedIds)) {
          unlockedIds.forEach((pid) => {
            const strId = String(pid);
            const meta = localPropLookup.get(strId) || {};
            propMap.set(strId, {
              property_id: strId,
              title: meta.title || 'Booked / Unlocked Property',
              property_code: meta.property_code || '',
              locality: meta.locality || 'Kolkata',
              city: meta.city || 'Kolkata',
              rent_amount: meta.rent_amount || meta.price || 0,
              cover_url: getOwnerBedroomCoverUrl(meta, ''),
              owner_id: meta.owner_id || '',
              visit: null,
            });
          });
        }
      } catch {}

      try {
        const bookedList = JSON.parse(localStorage.getItem('prent_booked_properties') || '[]');
        if (Array.isArray(bookedList)) {
          bookedList.forEach((b) => {
            if (!b?.id) return;
            if (b.booked_by_id && user?.id && String(b.booked_by_id) !== String(user.id)) return;
            const strId = String(b.id);
            const existing = propMap.get(strId) || {};
            propMap.set(strId, {
              property_id: strId,
              title: b.title || existing.title || 'Booked Property',
              property_code: b.property_code || existing.property_code || '',
              locality: b.locality || existing.locality || 'Kolkata',
              city: b.city || existing.city || 'Kolkata',
              rent_amount: b.rent_amount || b.price || existing.rent_amount || 0,
              cover_url: getOwnerBedroomCoverUrl(b, existing.cover_url || ''),
              owner_id: b.owner_id || existing.owner_id || '',
              visit: existing.visit || null,
            });
          });
        }
      } catch {}

      // 3. Load local visit requests by this tenant
      const priority = { BOOKED: 5, COMPLETED: 4, CONFIRMED: 3, RESCHEDULED: 2, REQUESTED: 1, UNBOOKED: 0, CANCELLED: 0 };
      const pickBest = (a, b) => {
        if (!a) return b;
        if (!b) return a;
        const pa = priority[String(a.status || '').toUpperCase()] ?? 0;
        const pb = priority[String(b.status || '').toUpperCase()] ?? 0;
        if (pb !== pa) return pb > pa ? b : a;
        return new Date(b.confirmed_at || b.rescheduled_at || b.created_at || 0) > new Date(a.confirmed_at || a.rescheduled_at || a.created_at || 0) ? b : a;
      };

      try {
        const localVisits = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        if (Array.isArray(localVisits)) {
          localVisits.forEach((v) => {
            if (!v?.property_id) return;
            const belongsToUser =
              (user?.id && v.tenant_id && String(v.tenant_id) === String(user.id)) ||
              (user?.email && v.tenant_email && v.tenant_email.toLowerCase() === user.email.toLowerCase()) ||
              (user?.phone && v.tenant_phone && v.tenant_phone === user.phone);
            if (!belongsToUser) return;

            const strId = String(v.property_id);
            const meta = localPropLookup.get(strId) || {};
            const existing = propMap.get(strId) || {
              property_id: strId,
              title: v.property_title || meta.title || 'Booked Property',
              property_code: v.property_code || meta.property_code || '',
              locality: meta.locality || 'Kolkata',
              city: meta.city || 'Kolkata',
              rent_amount: meta.rent_amount || meta.price || 0,
              cover_url: getOwnerBedroomCoverUrl(meta, ''),
              owner_id: v.owner_id || meta.owner_id || '',
              visit: null,
            };
            existing.visit = pickBest(existing.visit, v);
            propMap.set(strId, existing);
          });
        }
      } catch {}

      // 4. Query backend /visits/mine and /payments/receipts in parallel for live confirmed status
      const [resVisits, resReceipts] = await Promise.allSettled([
        api.get('/visits/mine'),
        api.get('/payments/receipts'),
      ]);

      if (resReceipts.status === 'fulfilled' && Array.isArray(resReceipts.value.data?.receipts)) {
        resReceipts.value.data.receipts.forEach((rec) => {
          if (String(rec.payment_type || 'TENANT_UNLOCK').toUpperCase() === 'OWNER_BOOKING_FEE') return;
          if (!['SUCCESS', 'REFUND_REQUESTED', 'REFUNDED'].includes(String(rec.status).toUpperCase())) return;
          const strId = String(rec.property_id);
          const meta = localPropLookup.get(strId) || {};
          const existing = propMap.get(strId) || {
            property_id: strId,
            title: rec.property_title || meta.title || 'Booked Property',
            property_code: meta.property_code || rec.property_code || '',
            locality: meta.locality || rec.locality || 'Kolkata',
            city: meta.city || rec.city || 'Kolkata',
            rent_amount: meta.rent_amount || rec.rent_amount || 0,
            cover_url: meta.cover_url || rec.cover_url || '',
            owner_id: meta.owner_id || rec.owner_id || '',
            visit: null,
          };
          existing.payment_id = rec.id;
          existing.payment_status = rec.status;
          existing.refund_eligible = Boolean(rec.refund_eligible);
          propMap.set(strId, existing);
        });
      }

      if (resVisits.status === 'fulfilled' && Array.isArray(resVisits.value.data?.visits)) {
        resVisits.value.data.visits.forEach((v) => {
          if (!v?.property_id) return;
          const strId = String(v.property_id);
          const meta = localPropLookup.get(strId) || {};
          const existing = propMap.get(strId) || {
            property_id: strId,
            title: v.property_title || meta.title || 'Booked Property',
            property_code: v.property_code || meta.property_code || '',
            locality: v.locality || meta.locality || 'Kolkata',
            city: v.city || meta.city || 'Kolkata',
            rent_amount: v.rent_amount || meta.rent_amount || 0,
            cover_url: v.cover_url || meta.cover_url || '',
            owner_id: v.owner_id || meta.owner_id || '',
            visit: null,
          };
          if (v.property_title) existing.title = v.property_title;
          if (v.property_code) existing.property_code = v.property_code;
          if (v.locality) existing.locality = v.locality;
          if (v.city) existing.city = v.city;
          if (v.rent_amount) existing.rent_amount = v.rent_amount;
          if (v.cover_url) existing.cover_url = v.cover_url;
          existing.visit = pickBest(existing.visit, v);
          propMap.set(strId, existing);
        });
      }

      const newestFirst = (a, b) => {
        const timeOf = (item) => Date.parse(
          item.visit?.updated_at || item.visit?.created_at || item.visit?.requested_at || item.visit?.visit_date || 0
        ) || 0;
        return timeOf(b) - timeOf(a);
      };
      setItems(Array.from(propMap.values()).sort(newestFirst));
    } catch (err) {
      console.warn('Failed loading booked properties:', err);
    } finally {
      if (isInitial) setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    loadBookedAndScheduled(true);
    const onSync = () => loadBookedAndScheduled(false);
    window.addEventListener('prent_visit_updated', onSync);
    window.addEventListener('prent_property_unlocked', onSync);
    window.addEventListener('storage', onSync);
    window.addEventListener('focus', onSync);
    const interval = setInterval(onSync, 4000);

    const origOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = origOverflow;
      window.removeEventListener('prent_visit_updated', onSync);
      window.removeEventListener('prent_property_unlocked', onSync);
      window.removeEventListener('storage', onSync);
      window.removeEventListener('focus', onSync);
      clearInterval(interval);
    };
  }, [isOpen, user?.id]);

  const startEditSchedule = (item) => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const defaultDate = item.visit?.visit_date
      ? String(item.visit.visit_date).slice(0, 10)
      : tomorrow.toISOString().slice(0, 10);
    setEditingKey(item.property_id);
    setEditDate(defaultDate);
    setEditSlot(item.visit?.time_slot || VISIT_SLOTS[0]);
  };

  const handleSaveSchedule = async (item) => {
    if (!editDate || !editSlot) {
      showToast('Please select both a date and time slot.');
      return;
    }
    setSaving(true);
    try {
      let updatedVisit = null;
      if (item.visit?.id && !String(item.visit.id).startsWith('visit-')) {
        try {
          await api.patch(`/visits/${item.visit.id}/status`, {
            status: 'REQUESTED',
            visit_date: editDate,
            time_slot: editSlot,
          });
        } catch (err) {
          console.warn('Backend schedule update notice:', err.message);
        }
        updatedVisit = {
          ...item.visit,
          visit_date: editDate,
          time_slot: editSlot,
          status: 'REQUESTED',
        };
      } else {
        let backendId = null;
        try {
          const res = await api.post('/visits/request', {
            property_id: item.property_id,
            visit_date: editDate,
            time_slot: editSlot,
          });
          if (res.data?.id) backendId = res.data.id;
        } catch (err) {
          console.warn('Backend visit request notice:', err.message);
        }
        updatedVisit = {
          ...(item.visit || {}),
          id: backendId || item.visit?.id || `visit-${Date.now()}`,
          property_id: String(item.property_id),
          property_code: item.property_code || '',
          property_title: item.title || 'Booked Property',
          owner_id: item.owner_id || '',
          tenant_id: user?.id || '',
          tenant_name: user?.full_name || user?.name || 'Tenant',
          tenant_phone: user?.phone || '',
          tenant_email: user?.email || '',
          visit_date: editDate,
          time_slot: editSlot,
          status: 'REQUESTED',
          created_at: new Date().toISOString(),
          is_current_session: true,
        };
      }

      try {
        const raw = JSON.parse(localStorage.getItem('prent_visit_requests') || '[]');
        const idx = raw.findIndex((r) => r.id === updatedVisit.id || (String(r.property_id) === String(item.property_id) && String(r.tenant_id) === String(user?.id)));
        const next = idx >= 0
          ? raw.map((r, i) => (i === idx ? updatedVisit : r))
          : [updatedVisit, ...raw];
        localStorage.setItem('prent_visit_requests', JSON.stringify(next));
      } catch {}

      window.dispatchEvent(new CustomEvent('prent_visit_updated', { detail: updatedVisit }));
      setItems((prev) =>
        prev.map((p) => (p.property_id === item.property_id ? { ...p, visit: updatedVisit } : p))
      );
      setEditingKey(null);
      showToast(`✅ Schedule updated to ${formatDate(editDate)} (${editSlot}) — awaiting owner confirmation!`);
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const todayStr = new Date().toISOString().split('T')[0];

  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-2 sm:p-5 bg-black/60 backdrop-blur-sm overflow-hidden"
      onClick={onClose}
    >
      <div
        className="bg-[#FBF7EE] border border-[#E7DDC8] rounded-2xl sm:rounded-3xl max-w-3xl w-full max-h-[92dvh] flex flex-col shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {toastMsg && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50 bg-[#0B2545] text-white px-5 py-2.5 rounded-full text-xs font-bold shadow-xl">
            {toastMsg}
          </div>
        )}

        {/* Modal Header */}
        <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-[#E7DDC8] bg-white flex flex-wrap items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 sm:w-11 sm:h-11 shrink-0 rounded-2xl bg-[#1f4d3f] text-white flex items-center justify-center shadow-md">
              <CalendarClock size={20} className="text-[#FF9A1F]" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-black text-[#0B2545]">Book Property &amp; Visit Schedule</h2>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800">
                  {items.length} {items.length === 1 ? 'Property' : 'Properties'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Track owner confirmation status and update your visit schedule anytime.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadBookedAndScheduled(false)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition cursor-pointer"
              title="Refresh status"
            >
              <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 overscroll-contain">
          {loading && items.length === 0 ? (
            <div className="py-12 text-center text-slate-400">
              <RefreshCw className="animate-spin mx-auto mb-2 text-[#1f4d3f]" size={24} />
              <p className="text-xs font-bold">Loading your booked properties...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-slate-300 p-8 space-y-3">
              <Building2 size={42} className="mx-auto text-slate-300" />
              <h3 className="text-base font-black text-slate-800">No Booked Properties Yet</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Once you pay to unlock/book a property and schedule a visit, it will appear here so you can check confirmation and change your schedule.
              </p>
            </div>
          ) : (
            items.map((item) => {
              const visit = item.visit;
              const vStatus = String(visit?.status || '').toUpperCase();
              const isConfirmed = vStatus === 'CONFIRMED' || vStatus === 'BOOKED' || vStatus === 'COMPLETED';
              const isRescheduled = vStatus === 'RESCHEDULED';
              const isEditing = editingKey === item.property_id;

              return (
                <div
                  key={item.property_id}
                  className="bg-white rounded-2xl border border-[#E7DDC8] shadow-sm overflow-hidden"
                >
                  {/* Property Header */}
                  <div className="p-4 bg-gradient-to-r from-slate-50 to-amber-50/40 border-b border-[#E7DDC8] flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-200 shrink-0 border border-slate-300">
                        {item.cover_url ? (
                          <img src={item.cover_url} alt={item.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-slate-400">
                            <Building2 size={20} />
                          </div>
                        )}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {item.property_code && (
                            <span className="px-2 py-0.5 rounded-md bg-[#0B2545] text-white text-[10px] font-black">
                              {item.property_code}
                            </span>
                          )}
                          <h3 className="text-sm font-black text-slate-900">{item.title}</h3>
                        </div>
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin size={11} className="text-amber-600" />
                          <span>{item.locality}, {item.city}</span>
                          {item.rent_amount > 0 && (
                            <span className="ml-1 font-bold text-emerald-700">· {formatINR(item.rent_amount)}/mo</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        navigate(`/tenant/property/${item.property_id}`);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1 transition cursor-pointer"
                    >
                      <span>View Property</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>

                  {/* Schedule & Confirmation Body */}
                  <div className="p-4 bg-[#FAF7F0] space-y-3">
                    {!visit ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-amber-200">
                        <div className="text-xs text-slate-600">
                          <strong className="block text-slate-800 font-bold">Payment Completed · Visit Not Scheduled Yet</strong>
                          <span>Pick a date and time slot to request your visit with the owner.</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => startEditSchedule(item)}
                          className="px-4 py-2 rounded-xl bg-[#1f4d3f] hover:bg-[#173a2f] text-white text-xs font-black flex items-center gap-1.5 transition cursor-pointer"
                        >
                          <CalendarDays size={14} />
                          <span>Schedule Visit</span>
                        </button>
                      </div>
                    ) : (
                      <div
                        className={`p-3.5 rounded-xl border-2 ${
                          isConfirmed
                            ? 'bg-emerald-50/70 border-emerald-400'
                            : isRescheduled
                            ? 'bg-blue-50/70 border-blue-300'
                            : 'bg-amber-50/70 border-amber-300'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {isConfirmed ? (
                              <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
                            ) : (
                              <Clock size={18} className={isRescheduled ? 'text-blue-600' : 'text-amber-600 animate-pulse'} />
                            )}
                            <span className="text-xs font-black text-slate-900">
                              {isConfirmed
                                ? 'Visit Confirmed by Owner!'
                                : isRescheduled
                                ? 'Owner Proposed New Schedule'
                                : 'Visit Request Sent · Awaiting Owner Confirmation'}
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              isConfirmed
                                ? 'bg-emerald-200 text-emerald-900'
                                : isRescheduled
                                ? 'bg-blue-200 text-blue-900'
                                : 'bg-amber-200 text-amber-900'
                            }`}
                          >
                            {isConfirmed ? 'Confirmed' : isRescheduled ? 'Rescheduled' : 'Pending'}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-4 text-xs font-bold text-slate-700">
                            <span className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                              <CalendarDays size={13} className="text-[#1f4d3f]" />
                              {formatDate(visit.visit_date)}
                            </span>
                            <span className="flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-slate-200">
                              <Clock size={13} className="text-[#e08a1e]" />
                              {visit.time_slot}
                            </span>
                          </div>

                          {!isEditing && !isConfirmed && vStatus !== 'BOOKED' && vStatus !== 'UNBOOKED' && (
                            <button
                              type="button"
                              onClick={() => startEditSchedule(item)}
                              className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer"
                            >
                              <Edit3 size={13} />
                              <span>Change Schedule</span>
                            </button>
                          )}
                        </div>
                        {(vStatus === 'UNBOOKED' || item.refund_eligible || visit.refund_eligible || ['REFUND_REQUESTED', 'REFUNDED'].includes(String(item.payment_status || visit.payment_status || '').toUpperCase())) && (
                          <div className="mt-3 pt-2.5 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
                            {String(item.payment_status || visit.payment_status || '').toUpperCase() === 'REFUNDED' ? (
                              <span className="text-xs font-black text-emerald-700">✅ 100% Refund Processed</span>
                            ) : String(item.payment_status || visit.payment_status || '').toUpperCase() === 'REFUND_REQUESTED' ? (
                              <span className="text-xs font-black text-amber-700">⏳ Refund Requested · Pending Admin Approval</span>
                            ) : (item.payment_id || visit.payment_id) ? (
                              <>
                                <span className="text-[11px] font-semibold text-rose-700">Owner marked Unbooked — Refund Enabled</span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await api.post(`/payments/${item.payment_id || visit.payment_id}/refund`, {
                                        reason: 'Owner marked property Unbooked — tenant refund requested',
                                      });
                                      showToast('✅ Refund request submitted — track under My Refunds.');
                                      loadBookedAndScheduled(false);
                                    } catch (err) {
                                      showToast(err?.response?.data?.message || 'Could not request refund.');
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black transition cursor-pointer"
                                >
                                  Request 100% Refund
                                </button>
                              </>
                            ) : null}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Inline Change Schedule Drawer */}
                    {isEditing && (
                      <div className="p-4 rounded-xl bg-white border border-[#E7DDC8] space-y-3 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-black text-[#0B2545]">Select New Visit Date &amp; Time Slot</h4>
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            className="text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Visit Date *</label>
                            <input
                              type="date"
                              min={todayStr}
                              value={editDate}
                              onChange={(e) => setEditDate(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#1f4d3f]"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-600 mb-1">Time Slot *</label>
                            <select
                              value={editSlot}
                              onChange={(e) => setEditSlot(e.target.value)}
                              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-[#1f4d3f] bg-white"
                            >
                              {VISIT_SLOTS.map((slot) => (
                                <option key={slot} value={slot}>{slot}</option>
                              ))}
                            </select>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingKey(null)}
                            className="px-3 py-1.5 rounded-xl border border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSaveSchedule(item)}
                            className="px-4 py-1.5 rounded-xl bg-[#1f4d3f] hover:bg-[#173a2f] text-white text-xs font-black flex items-center gap-1.5 shadow cursor-pointer disabled:opacity-50"
                          >
                            {saving ? <RefreshCw size={13} className="animate-spin" /> : <Check size={13} />}
                            <span>Update Schedule</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#E7DDC8] bg-white flex items-center justify-between">
          <span className="text-xs text-slate-500 font-medium">
            Auto-syncing with owner confirmations
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#0B2545] hover:bg-slate-900 text-white text-xs font-black transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
