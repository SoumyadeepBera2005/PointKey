import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, Clock3, MapPin, Search, X } from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { getUserScopedStorageKey, readUserScopedStorage, writeUserScopedStorage } from '../../utils/userScopedLocalStorage';
import { getCachedProperty } from '../../utils/propertyCache';

const MODES = {
  saved: { title: 'My Favourites', empty: 'No favourite properties are available right now.' },
  recent: { title: 'Search History', empty: 'No search history yet.' },
  contacted: { title: 'My Enquiries', empty: 'No enquiries, unlocked, or booked properties yet.' },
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
    const contactedCacheKey = user?.id ? `pk_contacted_cache:${user.id}` : 'pk_contacted_cache_guest';

    const load = async () => {
      try {
        if (mode === 'contacted') {
          let hasInstantCache = false;
          try {
            const cachedRaw = sessionStorage.getItem(contactedCacheKey);
            const cachedList = cachedRaw ? JSON.parse(cachedRaw) : null;
            if (Array.isArray(cachedList)) {
              setItems(cachedList);
              setLoading(false);
              hasInstantCache = true;
            }
          } catch {}
          if (!hasInstantCache) setLoading(true);

          const [visitRes, receiptRes] = await Promise.all([
            api.get('/visits/mine'),
            api.get('/payments/receipts'),
          ]);
          const visits = Array.isArray(visitRes.data?.visits) ? visitRes.data.visits : [];
          const receipts = (Array.isArray(receiptRes.data?.receipts) ? receiptRes.data.receipts : []).filter(
            (r) => String(r.payment_type || 'TENANT_UNLOCK').toUpperCase() !== 'OWNER_BOOKING_FEE' && ['SUCCESS', 'REFUND_REQUESTED', 'REFUNDED'].includes(String(r.status).toUpperCase())
          );

          const byProperty = new Map();
          receipts.forEach((rec) => {
            const propId = String(rec.property_id);
            if (!byProperty.has(propId)) {
              byProperty.set(propId, {
                id: propId,
                property_id: propId,
                property_title: rec.property_title,
                property_code: rec.property_code,
                locality: rec.locality,
                city: rec.city,
                rent_amount: rec.rent_amount,
                cover_url: rec.cover_url,
                booking_status: rec.booking_status,
                payment_id: rec.id,
                payment_status: rec.status,
                payment_amount: rec.amount,
                owner_unbooked_at: rec.owner_unbooked_at,
                refund_eligible: Boolean(rec.refund_eligible),
                visit_date: null,
                time_slot: null,
                status: String(rec.booking_status || '').toUpperCase() === 'BOOKED' ? 'BOOKED' : 'UNLOCKED',
              });
            }
          });

          const priority = { BOOKED: 6, COMPLETED: 5, CONFIRMED: 4, RESCHEDULED: 3, REQUESTED: 2, UNBOOKED: 1, CANCELLED: 0 };
          visits.forEach((visit) => {
            const propId = String(visit.property_id);
            const prev = byProperty.get(propId);
            const nextPriority = priority[String(visit.status || '').toUpperCase()] ?? 0;
            const prevPriority = prev?.visit_id ? (priority[String(prev.status || '').toUpperCase()] ?? 0) : -1;
            if (!prev || nextPriority >= prevPriority) {
              byProperty.set(propId, {
                ...(prev || {}),
                ...visit,
                id: propId,
                visit_id: visit.id,
                payment_id: visit.payment_id || prev?.payment_id || null,
                payment_status: visit.payment_status || prev?.payment_status || 'SUCCESS',
                payment_amount: visit.payment_amount || prev?.payment_amount || 0,
                owner_unbooked_at: visit.owner_unbooked_at || prev?.owner_unbooked_at || null,
                refund_eligible: Boolean(
                  visit.refund_eligible ||
                  prev?.refund_eligible ||
                  ((String(visit.status || '').toUpperCase() === 'UNBOOKED' || visit.owner_unbooked_at) &&
                    String(visit.payment_status || prev?.payment_status || '').toUpperCase() === 'SUCCESS' &&
                    String(visit.booking_status || prev?.booking_status || '').toUpperCase() !== 'BOOKED')
                ),
              });
            }
          });

          const clearedKey = `pk_cleared_enquiries:${user?.id || 'guest'}`;
          let clearedIds = [];
          try { clearedIds = JSON.parse(localStorage.getItem(clearedKey) || '[]'); } catch {}
          const clearedSet = new Set(Array.isArray(clearedIds) ? clearedIds.map(String) : []);
          const contactedList = Array.from(byProperty.values()).filter((it) => !clearedSet.has(String(it.id)));
          try { sessionStorage.setItem(contactedCacheKey, JSON.stringify(contactedList)); } catch {}
          if (!cancelled) setItems(contactedList);
          return;
        }

        const baseKey = mode === 'recent' ? 'prent_recent_homes' : 'prent_favorites';
        const stored = JSON.parse(readUserScopedStorage(baseKey, user?.id));
        const entries = Array.isArray(stored) ? stored : [];
        const savedSnapshots = new Map(entries
          .filter((entry) => entry && typeof entry === 'object' && entry.id)
          .map((entry) => [String(entry.id), entry]));
        const ids = [...new Set(entries.map((entry) => String(typeof entry === 'object' ? entry?.id : entry)).filter((id) => id && id !== 'undefined'))];

        const buildLocalCard = (id) => {
          const snapshot = savedSnapshots.get(id);
          const feedProp = availableProperties.find((property) => String(property?.id) === id);
          const cachedProp = getCachedProperty(id);
          const fallback = feedProp || cachedProp || snapshot;
          if (!fallback) {
            return { id, property_title: 'Saved Rental Property', locality: '', city: '', rent_amount: 0, cover_url: '' };
          }
          return {
            ...snapshot,
            ...fallback,
            id,
            property_title: fallback.property_title || fallback.title || snapshot?.title || 'Rental property',
            locality: fallback.locality || fallback.location || snapshot?.locality || '',
            city: fallback.city || snapshot?.city || '',
            rent_amount: fallback.rent_amount || fallback.rent || fallback.price || snapshot?.rent || 0,
            cover_url: fallback.cover_url || fallback.image || snapshot?.cover_url || snapshot?.image || '',
          };
        };

        // Render cached/snapshot items instantaneously (0ms)
        const instantItems = ids.map(buildLocalCard);
        if (!cancelled) {
          setItems(instantItems);
          setLoading(false);
        }
        if (mode === 'saved') {
          writeUserScopedStorage(baseKey, user?.id, entries);
        }

        // Only refresh items missing from feed & cache silently in background
        const idsToFetch = ids.filter((id) => {
          const inFeed = availableProperties.some((p) => String(p?.id) === id);
          const cached = getCachedProperty(id);
          return !inFeed && (!cached || !cached.cover_url);
        });
        if (idsToFetch.length > 0) {
          const refreshed = await Promise.all(
            idsToFetch.slice(0, 8).map(async (id) => {
              try {
                const { data } = await api.get(`/properties/${encodeURIComponent(id)}`);
                const property = data?.property;
                if (!property || String(property.verification_status || '').toUpperCase() !== 'VERIFIED') return null;
                if (String(property.booking_status || '').toUpperCase() === 'BOOKED' || data.booked_by_other) return null;
                return [id, property];
              } catch {
                return null;
              }
            })
          );
          const refreshedMap = new Map(refreshed.filter(Boolean));
          if (refreshedMap.size > 0 && !cancelled) {
            setItems((prev) => prev.map((item) => {
              const fresh = refreshedMap.get(String(item.id));
              return fresh ? { ...item, ...fresh, cover_url: fresh.cover_url || item.cover_url } : item;
            }));
          }
        }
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

  const requestRefund = async (item) => {
    if (!item.payment_id) return;
    setRefundBusyId(String(item.id));
    try {
      await api.post(`/payments/${item.payment_id}/refund`, { reason: 'Owner marked property Unbooked — tenant refund requested' });
      setItems((current) =>
        current.map((entry) =>
          String(entry.id) === String(item.id)
            ? { ...entry, payment_status: 'REFUND_REQUESTED', refund_eligible: false }
            : entry
        )
      );
    } catch (error) {
      window.alert(error.response?.data?.message || 'Could not submit the refund request.');
    } finally {
      setRefundBusyId(null);
    }
  };

  const removeSingleItem = (targetId) => {
    const idStr = String(targetId);
    setItems((prev) => prev.filter((it) => String(it.id) !== idStr));
    if (mode === 'saved' || mode === 'recent') {
      const baseKey = mode === 'recent' ? 'prent_recent_homes' : 'prent_favorites';
      try {
        const stored = JSON.parse(readUserScopedStorage(baseKey, user?.id));
        const next = (Array.isArray(stored) ? stored : []).filter(
          (entry) => String(typeof entry === 'object' ? entry?.id : entry) !== idStr
        );
        writeUserScopedStorage(baseKey, user?.id, next);
        if (mode === 'saved') {
          window.dispatchEvent(new Event('prent_fav_change'));
        }
      } catch {}
    } else if (mode === 'contacted') {
      try {
        const clearedKey = `pk_cleared_enquiries:${user?.id || 'guest'}`;
        const prevCleared = JSON.parse(localStorage.getItem(clearedKey) || '[]');
        const nextCleared = [...new Set([...(Array.isArray(prevCleared) ? prevCleared.map(String) : []), idStr])];
        localStorage.setItem(clearedKey, JSON.stringify(nextCleared));
      } catch {}
    }
  };

  const clearAllItems = () => {
    if (mode === 'saved' || mode === 'recent') {
      const baseKey = mode === 'recent' ? 'prent_recent_homes' : 'prent_favorites';
      writeUserScopedStorage(baseKey, user?.id, []);
      if (mode === 'saved') {
        window.dispatchEvent(new Event('prent_fav_change'));
      }
    } else if (mode === 'contacted') {
      try {
        const clearedKey = `pk_cleared_enquiries:${user?.id || 'guest'}`;
        const prevCleared = JSON.parse(localStorage.getItem(clearedKey) || '[]');
        const allIds = items.map((it) => String(it.id));
        localStorage.setItem(clearedKey, JSON.stringify([...new Set([...(Array.isArray(prevCleared) ? prevCleared.map(String) : []), ...allIds])]));
      } catch {}
    }
    setItems([]);
  };

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6" onClick={onClose}>
      <section className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4 gap-2">
          <h2 className="text-lg font-extrabold text-[#0b2545]">{config.title}</h2>
          <div className="flex items-center gap-2">
            {items.length > 0 && (
              <button
                type="button"
                onClick={clearAllItems}
                className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
              >
                Clear All
              </button>
            )}
            <button type="button" onClick={onClose} className="rounded-full p-2 text-slate-500 hover:bg-slate-100 cursor-pointer" aria-label="Close"><X size={19} /></button>
          </div>
        </header>
        <div className="overflow-y-auto p-4 sm:p-5">
          {loading ? <p className="py-10 text-center text-sm text-slate-500">Loading…</p> : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">{config.empty}</div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li key={`${mode}-${item.id}`} className="flex flex-wrap sm:flex-nowrap items-center gap-3 rounded-xl border border-slate-200 p-3">
                  {item.cover_url ? (
                    <img
                      src={item.cover_url}
                      alt=""
                      onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      className="h-16 w-20 shrink-0 rounded-lg object-cover bg-slate-100"
                    />
                  ) : (
                    <div className="flex h-16 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100">{mode === 'contacted' ? <Clock3 size={19} /> : mode === 'recent' ? <Search size={19} /> : <Heart size={19} />}</div>
                  )}
                  <button type="button" onClick={() => openProperty(item.id)} className="min-w-0 flex-1 text-left cursor-pointer">
                    <span className="block truncate text-sm font-bold text-slate-800">{item.property_title || item.title || 'Rental property'}</span>
                    <span className="mt-1 flex items-center gap-1 truncate text-xs text-slate-500"><MapPin size={12} />{item.locality || item.city || 'Location'}{item.locality && item.city ? `, ${item.city}` : ''}</span>
                    {mode === 'contacted' && (
                      <span className="mt-1 block text-xs font-semibold text-amber-800">
                        {String(item.booking_status || '').toUpperCase() === 'BOOKED' || String(item.status || '').toUpperCase() === 'BOOKED'
                          ? 'Booked Property'
                          : item.visit_date
                          ? `Visit: ${new Date(item.visit_date).toLocaleDateString()}${item.time_slot ? ` (${item.time_slot})` : ''} · ${item.status}`
                          : `Unlocked · Paid ₹${Number(item.payment_amount || 0).toLocaleString('en-IN')}`}
                      </span>
                    )}
                  </button>
                  {mode !== 'contacted' && <span className="shrink-0 text-xs font-bold text-emerald-700">₹{Number(item.rent_amount || 0).toLocaleString('en-IN')}/mo</span>}
                  {mode === 'contacted' && item.payment_id && (
                    String(item.payment_status || '').toUpperCase() === 'REFUNDED' ? (
                      <span className="shrink-0 rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">Refunded</span>
                    ) : String(item.payment_status || '').toUpperCase() === 'REFUND_REQUESTED' ? (
                      <span className="shrink-0 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">Refund Requested</span>
                    ) : item.refund_eligible ? (
                      <button type="button" disabled={refundBusyId === String(item.id)} onClick={() => requestRefund(item)} className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50">
                        {refundBusyId === String(item.id) ? 'Sending…' : 'Request Refund'}
                      </button>
                    ) : null
                  )}
                  {mode === 'saved' ? (
                    <button
                      type="button"
                      onClick={() => removeSingleItem(item.id)}
                      className="shrink-0 rounded-full p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                      title="Unlike / Remove from My Favourites"
                      aria-label="Unlike property"
                    >
                      <Heart size={16} className="fill-rose-600 text-rose-600" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => removeSingleItem(item.id)}
                      className="shrink-0 rounded-full p-1.5 bg-slate-100 hover:bg-rose-100 text-slate-500 hover:text-rose-600 transition cursor-pointer"
                      title="Remove item"
                      aria-label="Remove item"
                    >
                      <X size={15} />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
