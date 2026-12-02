import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import BottomNav from '../../components/common/BottomNav';
import PropertyCard from '../../components/property/PropertyCard';
import Skeleton from '../../components/ui/Skeleton';
import { useLocation } from '../../context/LocationContext';
import api from '../../services/api';
import { subscribeRealtime } from '../../services/realtimeSync';
import { cacheProperties } from '../../utils/propertyCache';
import { getOwnerBedroomCoverUrl } from '../../utils/mediaStorage';

export default function SearchResults() {
  const [params] = useSearchParams();
  const { coords } = useLocation();
  const lat = coords?.lat;
  const lng = coords?.lng;
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    const q = new URLSearchParams(params);
    if (!q.get('lat') && lat && lng) { q.set('lat', lat); q.set('lng', lng); }
    api.get(`/properties/search?${q.toString()}`)
      .then(({ data }) => {
        const deletedIds = new Set(
          JSON.parse(localStorage.getItem('prent_deleted_property_ids') || '[]').map(String)
        );
        const bookedIds = new Set(
          JSON.parse(localStorage.getItem('prent_booked_properties') || '[]').map((b) => String(b.id || b))
        );
        const raw = data.results || [];
        const filtered = raw
          .filter((p) => {
            if (!p || !p.id) return false;
            if (deletedIds.has(String(p.id)) || (p.property_code && deletedIds.has(String(p.property_code)))) return false;
            if (String(p.booking_status || '').toUpperCase() === 'BOOKED' || bookedIds.has(String(p.id))) return false;
            const vStatus = String(p.verification_status || '').toUpperCase();
            if (vStatus === 'PENDING' || vStatus === 'UNDER_REVIEW' || vStatus === 'REJECTED') return false;
            return vStatus === 'VERIFIED' || p.verified === true || p.is_verified === true;
          })
          .map((p) => {
            const cover = getOwnerBedroomCoverUrl(p, p.cover_url);
            return cover ? { ...p, cover_url: cover } : p;
          });
        cacheProperties(filtered);
        setResults(filtered);
      })
      .catch((err) => setError(err.response?.data?.message || 'Search failed'))
      .finally(() => setLoading(false));

    const unsubscribe = subscribeRealtime((event) => {
      if (event?.type === 'PROPERTY_DELETED') {
        const deletedId = String(event.payload?.id || '');
        const deletedCode = String(event.payload?.property_code || '');
        setResults((prev) => prev.filter((p) =>
          String(p.id) !== deletedId && (!deletedCode || String(p.property_code || '') !== deletedCode)
        ));
      } else if (event?.type === 'PROPERTY_BOOKED' || event?.type === 'PROPERTY_STATUS_CHANGED') {
        const bookedId = String(event.payload?.id || event.payload?.property_id || '');
        if (bookedId && event.payload?.booking_status !== 'UNBOOKED') {
          setResults((prev) => prev.filter((p) => String(p.id) !== bookedId));
        }
      }
    });
    return () => unsubscribe();
  }, [params, lat, lng]);

  const activeFilters = [...params.entries()].filter(([k]) => !['lat', 'lng', 'radiusKm', 'limit'].includes(k));

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-0">
      <Navbar />
      <main className="mx-auto max-w-6xl px-4 py-5">
        <h1 className="text-xl font-extrabold text-navy">Search Results</h1>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {activeFilters.length
            ? activeFilters.map(([k, v]) => <span key={k} className="rounded-full bg-forest/15 border border-forest/30 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-forest">{k}: {v}</span>)
            : <span className="text-xs text-navy/60">No filters — showing top-rated available listings.</span>}
        </div>
        {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4">
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} className="h-64" />)}</div>
          ) : results.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-400">Nothing matched. Try removing a filter or widening the radius.</p>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{results.map((p) => <PropertyCard key={p.id} property={p} />)}</div>
          )}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}
