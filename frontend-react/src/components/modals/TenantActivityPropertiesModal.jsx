import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Clock3, MapPin, Search, X } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getUserScopedStorageKey, readUserScopedStorage, writeUserScopedStorage } from '../../utils/userScopedLocalStorage';
import { getCachedProperty } from '../../utils/propertyCache';

const MODES = {
  saved: { title: 'Saved Properties', empty: 'No saved properties are available right now.' },
  recent: { title: 'Recent Searches', empty: 'No recent property views yet.' },
  contacted: { title: 'Contacted Properties', empty: 'No visit requests are waiting for an owner response.' },
};

export default function TenantActivityPropertiesModal({ isOpen, onClose, mode = 'saved', availableProperties = [] }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refundBusyId, setRefundBusyId] = useState(null);
  const config = MODES[mode] || MODES.saved;

  useEffect(() => {
    if (!isOpen) return undefined;
    let cancelled = false;
    setLoading(true);

    const load = async () => {
      try {
        if (mode === 'contacted') {
          const [visitRes, refundRes] = await Promise.all([api.get('/visits/mine'), api.get('/payments/my-refunds')]);
          const refundedPaymentIds = new Set((refundRes.data?.payments || []).filter((payment) => ['REFUND_REQUESTED', 'REFUNDED'].includes(String(payment.status).toUpperCase())).map((payment) => String(payment.id)));
          const pending = (visitRes.data?.visits || []).filter((visit) => String(visit.status).toUpperCase() === 'REQUESTED' && !refundedPaymentIds.has(String(visit.payment_id)));
          if (!cancelled) setItems(pending.map((visit) => ({ ...visit, id: visit.property_id })));
          return;
        }

        const baseKey = mode === 'recent' ? 'prent_recent_homes' : 'prent_favorites';
        const stored = JSON.parse(readUserScopedStorage(baseKey, user?.id));
        const entries = Array.isArray(stored) ? stored : [];
        const savedSnapshots = new Map(entries
          .filter((entry) => entry && typeof entry === 'object' && entry.id)
          .map((entry) => [String(entry.id), entry]));
        const ids = [...new Set(entries.map((entry) => String(typeof entry === 'object' ? entry?.id : entry)).filter((id) => id && id !== 'undefined'))];
        const results = await Promise.all(ids.map(async (id) => {
          const snapshot = savedSnapshots.get(id);
          const feedProp = availableProperties.find((property) => String(property?.id) === id);
          const cachedProp = getCachedProperty(id);
          const fallback = feedProp || cachedProp || snapshot;
          const fromSavedData = () => fallback ? ({
            ...snapshot,
            ...fallback,
            id,
            property_title: fallback.property_title || fallback.title || snapshot?.title || 'Rental property',
            locality: fallback.locality || fallback.location || snapshot?.locality || '',
            city: fallback.city || snapshot?.city || '',
            rent_amount: fallback.rent_amount || fallback.rent || fallback.price || snapshot?.rent || 0,
            cover_url: fallback.cover_url || fallback.image || snapshot?.cover_url || snapshot?.image || '',
          }) : { id, property_title: 'Saved Rental Property', locality: '', city: '', rent_amount: 0, cover_url: '' };
          try {
            const { data } = await api.get(`/properties/${encodeURIComponent(id)}`);
            const property = data?.property;
            if (!property || String(property.verification_status || '').toUpperCase() !== 'VERIFIED') return fromSavedData();
            if (String(property.booking_status || '').toUpperCase() === 'BOOKED' || data.booked_by_other) return fromSavedData();
            return {
              ...property,
              cover_url: property.cover_url || fallback?.cover_url || fallback?.image || '',
            };
          } catch {
            // Keep the saved card visible if the deployed API cannot resolve it.
            return fromSavedData();
          }
        }));
        const valid = results.filter(Boolean);
        if (mode === 'saved') {
          writeUserScopedStorage(baseKey, user?.id, entries);
        }
        if (!cancelled) setItems(valid);
      } catch {
        if (!cancelled) setItems([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    const syncActivity = () => load();
    window.addEventListener('prent_fav_change', syncActivity);
    window.addEventListener('prent_property_status_changed', syncActivity);
    window.addEventListener('prent_property_verified', syncActivity);
    window.addEventListener('prent_property_modified', syncActivity);
    window.addEventListener('storage', syncActivity);
    const refreshTimer = setInterval(syncActivity, 10000);
    return () => {
      cancelled = true;
      clearInterval(refreshTimer);
      window.removeEventListener('prent_fav_change', syncActivity);
      window.removeEventListener('prent_property_status_changed', syncActivity);
      window.removeEventListener('prent_property_verified', syncActivity);
      window.removeEventListener('prent_property_modified', syncActivity);
      window.removeEventListener('storage', syncActivity);
    };
  }, [isOpen, mode, user?.id, availableProperties]);

  if (!isOpen) return null;

  const openProperty = (id) => {
    onClose();
    navigate(`/tenant/property/${id}`);
  };

  const requestRefund = async (visit) => {
    if (!visit.payment_id) return;
    setRefundBusyId(String(visit.id));
    try {
      await api.post(`/payments/${visit.payment_id}/refund`, { reason: 'Tenant did not like the room after the visit' });
      setItems((current) => current.filter((item) => String(item.id) !== String(visit.id)));
    } catch (error) {
      window.alert(error.response?.data?.message || 'Could not submit the refund request.');
    } finally {
      setRefundBusyId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6" onClick={onClose}>
      <section className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-extrabold text-[#0b2545]">{config.title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100" aria-label="Close"><X size={19} /></button>
        </header>
        <div className="overflow-y-auto p-4 sm:p-5">
          {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading…</p> : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">{config.empty}</div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={`${mode}-${item.id}`} className="flex flex-wrap sm:flex-nowrap items-center gap-3 rounded-xl border border-slate-200 p-3">
                  {item.cover_url ? <img src={item.cover_url} alt="" className="h-16 w-20 shrink-0 rounded-lg object-cover" /> : (
                    <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100">{mode === 'contacted' ? <Clock3 size={19} /> : mode === 'recent' ? <Search size={19} /> : <Heart size={19} />}</div>
                  )}
                  <button type="button" onClick={() => openProperty(item.id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-sm font-bold text-slate-800">{item.property_title || item.title || 'Rental property'}</span>
                    <span className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500"><MapPin size={12} />{item.locality || item.city || 'Location'}{item.locality && item.city ? `, ${item.city}` : ''}</span>
                    {mode === 'contacted' && <span className="mt-1 block text-xs font-semibold text-amber-700">Visit request: {item.visit_date ? new Date(item.visit_date).toLocaleDateString() : 'Awaiting owner response'} · {item.status}</span>}
                  </button>
                  {mode !== 'contacted' && <span className="shrink-0 text-xs font-bold text-emerald-700">₹{Number(item.rent_amount || 0).toLocaleString('en-IN')}/mo</span>}
                  {mode === 'contacted' && item.payment_id && <button type="button" disabled={refundBusyId === String(item.id)} onClick={() => requestRefund(item)} className="shrink-0 rounded-lg border border-rose-200 px-3 py-2 text-xs font-bold text-rose-700 disabled:opacity-50">{refundBusyId === String(item.id) ? 'Sending…' : 'Request refund'}</button>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
