import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link, useLocation as useRouterLocation } from 'react-router-dom';
import { CreditCard, Smartphone, Landmark, Wallet, ShieldCheck, Loader2, AlertTriangle, Ban, ArrowLeft } from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import Button from '../../components/ui/Button';
import Toast from '../../components/common/Toast';
import api from '../../services/api';
import { formatINR } from '../../utils/currencyFormatter';
import { SAMPLE_PROPERTIES } from '../../data/sampleProperties';
import { useAuth } from '../../context/AuthContext';
import { publishRealtime } from '../../services/realtimeSync';
import { cacheProperty, getCachedProperty } from '../../utils/propertyCache';

const METHODS = [
  { id: 'UPI', label: 'UPI', icon: Smartphone },
  { id: 'CARD', label: 'Credit / Debit Card', icon: CreditCard },
  { id: 'NET_BANKING', label: 'Net Banking', icon: Landmark },
  { id: 'WALLET', label: 'Wallet', icon: Wallet },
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

export default function PaymentCheckout() {
  const { id } = useParams();
  const navigate = useNavigate();
  const routerLocation = useRouterLocation();
  const { user } = useAuth();
  const isSuspended = user?.account_status === 'SUSPENDED';
  const isBlocked = user?.account_status === 'BLOCKED';

  const [property, setProperty] = useState(() => routerLocation.state?.property || getCachedProperty(id) || null);
  const [method, setMethod] = useState('UPI');
  const [busy, setBusy] = useState(false);
  const [alreadyBooked, setAlreadyBooked] = useState(false);
  const [toast, setToast] = useState(null);

  // Preload Razorpay checkout script immediately so clicking Pay opens the gateway right away
  useEffect(() => {
    loadRazorpayScript();
  }, []);

  const markPropertyBookedLocally = (bookedByMe = true) => {
    try {
      const updateList = (key) => {
        const list = JSON.parse(localStorage.getItem(key) || '[]');
        if (Array.isArray(list)) {
          const next = list.map((p) =>
            String(p.id) === String(id) || String(p.property_code) === String(id)
              ? { ...p, booking_status: 'BOOKED' }
              : p
          );
          localStorage.setItem(key, JSON.stringify(next));
        }
      };
      updateList('prent_user_posted_properties');
      updateList('prent_verified_admin_properties');
      updateList('prent_pending_admin_properties');

      const bookedList = JSON.parse(localStorage.getItem('prent_booked_properties') || '[]');
      if (!bookedByMe && !bookedList.some((b) => String(b.id) === String(id))) {
        bookedList.unshift({
          ...(property || { id }),
          id: String(id),
          booking_status: 'BOOKED',
          booked_by_id: 'other',
          booked_at: new Date().toISOString(),
        });
        localStorage.setItem('prent_booked_properties', JSON.stringify(bookedList));
      }
      window.dispatchEvent(new CustomEvent('prent_property_status_changed', { detail: { id, locked_by_tenant: bookedByMe } }));
      publishRealtime('PROPERTY_LOCKED', { id: String(id), property_id: String(id), locked_by_id: bookedByMe ? user?.id : 'other' });
    } catch {}
  };

  useEffect(() => {
    // 1. Check local storage first for user-posted or admin-verified property
    try {
      const bookedList = JSON.parse(localStorage.getItem('prent_booked_properties') || '[]');
      const isLocallyBooked = bookedList.some((b) => String(b.id) === String(id) && b.booked_by_id !== user?.id);
      if (isLocallyBooked) setAlreadyBooked(true);

      const localProps = [
        ...JSON.parse(localStorage.getItem('prent_verified_admin_properties') || '[]'),
        ...JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]'),
        ...JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]'),
      ];
      const matched = localProps.find(
        (lp) => String(lp.id) === String(id) || String(lp.property_code) === String(id)
      );
      if (matched) {
        if (String(matched.booking_status || '').toUpperCase() === 'BOOKED') {
          setAlreadyBooked(true);
        }
        setProperty({
          id: matched.id,
          title: matched.title,
          locality: matched.locality || 'Area',
          city: matched.city || 'Kolkata',
          property_code: matched.property_code || id,
          rent_amount: matched.rent_amount || matched.price || 5000,
          advance_amount: matched.advance_amount || matched.deposit || 1000,
          booking_status: matched.booking_status,
        });
      }
    } catch {}

    // 2. Fetch from backend API
    api.get(`/properties/${id}`)
      .then(({ data }) => {
        if (data?.property) {
          cacheProperty(data.property);
          setProperty(data.property);
        }
        if (data?.booked_by_other || (String(data?.property?.booking_status || '').toUpperCase() === 'BOOKED' && !data?.unlocked)) {
          setAlreadyBooked(true);
        }
      })
      .catch((err) => {
        if (err?.response?.status === 403 || err?.response?.data?.booked_by_other || err?.response?.data?.property_unavailable) {
          setAlreadyBooked(true);
          return;
        }
        // Fallback for sample demo properties
        const sample = SAMPLE_PROPERTIES.find((s) => String(s.id) === String(id));
        if (sample) {
          setProperty({
            id: sample.id,
            title: sample.title,
            locality: sample.location,
            city: 'Kolkata',
            property_code: `P${sample.id}`,
            rent_amount: sample.price,
            advance_amount: sample.deposit || 1000,
          });
          return;
        }

        // Generic fallback so checkout never breaks
        setProperty((prev) => prev || {
          id: id,
          title: 'Verified Property Listing',
          locality: 'Kolkata',
          city: 'Kolkata',
          property_code: id,
          rent_amount: 6000,
          advance_amount: 1000,
        });
      });
  }, [id]);

  const verifyAndFinish = async (orderId, razorpayResponse = {}) => {
    try {
      await api.post('/payments/verify', {
        order_id: orderId,
        razorpay_payment_id: razorpayResponse.razorpay_payment_id,
        razorpay_signature: razorpayResponse.razorpay_signature,
      });
    } catch (e) {
      if (e.response?.status === 409 || e.response?.data?.already_booked) {
        setAlreadyBooked(true);
        markPropertyBookedLocally(false);
        setToast({
          type: 'error',
          message: e.response?.data?.message || '⛔ Already Booked! Another tenant completed payment just before you.',
        });
        return;
      }
      setToast({
        type: 'error',
        message: e.response?.data?.message || 'Payment verification failed. Please try again.',
      });
      return;
    }

    // Persist unlocked property locally scoped to current user
    try {
      const unlockKey = user?.id ? `prent_unlocked_properties:${user.id}` : 'prent_unlocked_properties';
      const unlockedList = JSON.parse(localStorage.getItem(unlockKey) || '[]');
      if (!unlockedList.includes(String(id))) {
        localStorage.setItem(unlockKey, JSON.stringify([...unlockedList, String(id)]));
      }
    } catch {}

    // Real-time broadcast so PropertyDetails tab instantly unlocks
    publishRealtime('PROPERTY_UNLOCKED', { property_id: id });
    window.dispatchEvent(new CustomEvent('prent_property_unlocked', { detail: { id } }));

    if (property) {
      cacheProperty({ ...property });
    }
    setToast({ type: 'success', message: 'Payment successful — property unlocked & reserved for your visit!' });
    navigate(`/tenant/property/${id}`, {
      replace: true,
      state: property ? { property: { ...property } } : undefined,
    });
  };

  const pay = async () => {
    if (alreadyBooked) {
      setToast({ type: 'error', message: '⛔ Already Booked! Another tenant has already paid and booked this property.' });
      return;
    }
    if (isSuspended) {
      setToast({ type: 'error', message: '⚠️ Payments are disabled: Your account is suspended for rule violations (Strike 1). Appeal via chatbot.' });
      return;
    }
    if (isBlocked) {
      setToast({ type: 'error', message: '⛔ Account permanently blocked (Strike 2). Payments are forbidden.' });
      return;
    }
    setBusy(true);
    try {
      let order;
      try {
        const res = await api.post('/payments/checkout', { property_id: id, payment_method: method });
        order = res.data;
      } catch (checkoutErr) {
        if (checkoutErr.response?.status === 409 || checkoutErr.response?.data?.already_booked) {
          setAlreadyBooked(true);
          markPropertyBookedLocally(false);
          setToast({
            type: 'error',
            message: checkoutErr.response?.data?.message || '⛔ Already Booked! Another tenant has already booked this property.',
          });
          return;
        }
        if (checkoutErr.response) {
          setToast({
            type: 'error',
            message: checkoutErr.response.data?.message || 'Could not initiate payment checkout.',
          });
          return;
        }
        throw checkoutErr;
      }

      if (order.sandbox) {
        // No Razorpay keys or sandbox mode — simulate a successful payment end-to-end
        await verifyAndFinish(order.order_id);
        return;
      }

      const scriptOk = await loadRazorpayScript();
      if (!scriptOk) throw new Error('Could not load Razorpay Checkout');
      const rzp = new window.Razorpay({
        key: order.razorpay_key_id,
        amount: Math.round(order.amount * 100),
        currency: order.currency || 'INR',
        name: 'pRent',
        description: `Unlock ${property?.title || 'property'}`,
        order_id: order.order_id,
        theme: { color: '#046A38' },
        handler: (response) => verifyAndFinish(order.order_id, response),
      });
      rzp.open();
    } catch (err) {
      setToast({ type: 'error', message: err.response?.data?.message || err.message || 'Payment failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface pb-20 md:pb-8">
      <Navbar />
      <main className="mx-auto max-w-lg px-3 sm:px-4 py-5 sm:py-8">
        <Link
          to={`/tenant/property/${id}`}
          state={property ? { property } : undefined}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
        >
          <ArrowLeft size={15} /> Back to Property Details
        </Link>
        <div className="glass-card p-4 sm:p-6">
          <div className="flex items-center gap-2 text-trust"><ShieldCheck size={20} /><p className="text-xs font-bold uppercase tracking-widest">Secure Checkout · Razorpay</p></div>
          <h1 className="mt-3 text-xl font-black text-slate-800">Unlock this property</h1>
          {property && (
            <div className="mt-3 rounded-2xl bg-slate-50 p-4 text-sm">
              <p className="font-bold text-slate-800">{property.title}</p>
              <p className="text-xs text-slate-500">{property.locality}, {property.city} · {property.property_code}</p>
              <div className="mt-2 flex items-baseline justify-between border-t border-slate-200 pt-2">
                <span className="text-xs text-slate-500">Unlock amount (advance)</span>
                <span className="text-lg font-extrabold text-trust">{formatINR(property.advance_amount)}</span>
              </div>
            </div>
          )}
          {alreadyBooked && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900">
              <Ban size={18} className="shrink-0 text-rose-600 mt-0.5" />
              <div>
                <strong className="block font-bold">Already Booked</strong>
                <span>Another tenant has already completed payment and booked this property. You cannot book or pay for it.</span>
              </div>
            </div>
          )}

          {isSuspended && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-900">
              <AlertTriangle size={18} className="shrink-0 text-amber-600 mt-0.5" />
              <div>
                <strong className="block font-bold">Payment Option Disabled (Strike 1)</strong>
                <span>Your account is currently suspended for a rule violation: &quot;{user.block_reason || 'Community rules breach'}&quot;. Please open the NestAI chatbot to sign the rules agreement and submit an unblock appeal.</span>
              </div>
            </div>
          )}

          {isBlocked && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-3.5 text-xs text-rose-900">
              <Ban size={18} className="shrink-0 text-rose-600 mt-0.5" />
              <div>
                <strong className="block font-bold">Account Permanently Blocked (Strike 2)</strong>
                <span>Multiple rule violations detected. You cannot make payments on PointKey.</span>
              </div>
            </div>
          )}

          <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-2.5 text-center text-[11px] font-semibold text-emerald-800">
            “If your room is not confirmed, 100% of the money is refundable.”
          </p>
          <div className="mt-4 space-y-2">
            {METHODS.map(({ id: mid, label, icon: Icon }) => (
              <button key={mid} onClick={() => setMethod(mid)} disabled={alreadyBooked || isSuspended || isBlocked} role="radio" aria-checked={method === mid} className={`flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left text-sm font-semibold transition ${method === mid ? 'border-trust bg-emerald-50/50 text-trust shadow-md' : 'border-slate-200 text-slate-600 hover:border-emerald-300'} ${alreadyBooked || isSuspended || isBlocked ? 'opacity-50 cursor-not-allowed' : ''}`}>
                <Icon size={20} /> {label}
                <span className={`ml-auto h-4 w-4 rounded-full border-2 ${method === mid ? 'border-trust bg-trust' : 'border-slate-300'}`} />
              </button>
            ))}
          </div>
          <Button className={`mt-5 w-full ${alreadyBooked || isSuspended || isBlocked ? '!bg-slate-400 !cursor-not-allowed hover:!bg-slate-400' : ''}`} onClick={pay} disabled={busy || alreadyBooked || isSuspended || isBlocked}>
            {busy ? <Loader2 className="animate-spin" size={18} /> : alreadyBooked ? 'Already Booked' : isSuspended ? 'Payment Disabled (Account Suspended)' : isBlocked ? 'Permanently Blocked' : <>Pay {property ? formatINR(property.advance_amount) : ''} &amp; Unlock</>}
          </Button>
          <p className="mt-2 text-center text-[10px] text-slate-400">Payments processed securely by Razorpay. Never share your OTP/PIN.</p>
        </div>
      </main>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
