import { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { HOME_SERVICES_DATA, SERVICE_CATEGORIES } from '../../data/homeServicesData';

const CATEGORY_MAP = Object.fromEntries(SERVICE_CATEGORIES.map((c) => [c.key, c]));

export default function ServiceDrawer({ isOpen, onClose, onCartCountChange, onBrowseServices }) {
  const { user, openAuthModal } = useAuth();
  const [cart, setCart] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('prent_service_cart') || '{}');
    } catch {
      return {};
    }
  });

  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [lastUpdatedId, setLastUpdatedId] = useState(null);

  // Authentication Guard: Disallow viewing doorstep services without login/signup
  useEffect(() => {
    if (isOpen && !user) {
      onClose();
      openAuthModal?.('input', 'tenant', 'Please log in or sign up to view and book doorstep services.');
    }
  }, [isOpen, user, onClose, openAuthModal]);

  // Sync cart from localStorage when opened
  useEffect(() => {
    if (isOpen && user) {
      try {
        const saved = JSON.parse(localStorage.getItem('prent_service_cart') || '{}');
        setCart(saved);
      } catch {}
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

  const updateQuantity = (id, delta) => {
    let currentCart = {};
    try {
      currentCart = JSON.parse(localStorage.getItem('prent_service_cart') || '{}');
    } catch {}
    const nextQuantity = Number(currentCart[id] || 0) + delta;
    if (nextQuantity <= 0) delete currentCart[id];
    else currentCart[id] = nextQuantity;
    setCart(currentCart);
    setLastUpdatedId(id);
    window.setTimeout(() => setLastUpdatedId((curr) => (curr === id ? null : curr)), 320);
    try {
      localStorage.setItem('prent_service_cart', JSON.stringify(currentCart));
    } catch {}
    window.dispatchEvent(new Event('prent_cart_updated'));
  };

  const removeItem = (id) => {
    let currentCart = {};
    try {
      currentCart = JSON.parse(localStorage.getItem('prent_service_cart') || '{}');
    } catch {}
    delete currentCart[id];
    setCart(currentCart);
    try {
      localStorage.setItem('prent_service_cart', JSON.stringify(currentCart));
    } catch {}
    window.dispatchEvent(new Event('prent_cart_updated'));
  };

  const clearCart = () => {
    setCart({});
    try {
      localStorage.setItem('prent_service_cart', JSON.stringify({}));
      if (onCartCountChange) onCartCountChange(0);
    } catch {}
    window.dispatchEvent(new Event('prent_cart_updated'));
  };

  const bookableServices = HOME_SERVICES_DATA.filter((s) => s.category !== 'emergency');
  const cartItems = bookableServices.filter((item) => (cart[item.id] || 0) > 0);
  const quickAddSuggestions = bookableServices.filter((item) => !(cart[item.id] || 0)).slice(0, 3);

  const totalAmount = Object.entries(cart).reduce((sum, [id, qty]) => {
    const item = bookableServices.find((s) => s.id === id);
    return sum + (item ? item.price * qty : 0);
  }, 0);

  const totalItems = cartItems.reduce((sum, item) => sum + Number(cart[item.id] || 0), 0);

  const handleCheckout = () => {
    setBookingSuccess(true);
    setTimeout(() => {
      clearCart();
      setBookingSuccess(false);
      onClose();
    }, 2200);
  };

  return (
    <div
      className="fixed z-[60] bg-[#0B2545]/55 backdrop-blur-sm flex justify-end animate-in fade-in duration-200"
      style={{
        top: 'max(68px, env(safe-area-inset-top, 0px))',
        bottom: 'calc(env(safe-area-inset-bottom, 0px) + 88px)',
        left: 0,
        right: 0,
      }}
      onClick={onClose}
    >
      <style>{`
        @keyframes serviceCartDrawerIn {
          from { opacity: 0; transform: translate3d(28px, 0, 0) scale(.985); }
          to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes serviceCartCardIn {
          from { opacity: 0; transform: translate3d(0, 16px, 0) scale(.96); }
          to { opacity: 1; transform: translate3d(0, 0, 0) scale(1); }
        }
        @keyframes serviceCartFloat {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-6px) rotate(-3deg); }
        }
        @keyframes serviceCartPop {
          0% { transform: scale(1); }
          45% { transform: scale(1.24); }
          100% { transform: scale(1); }
        }
        @keyframes serviceCartPulseRing {
          0% { transform: scale(.85); opacity: .7; }
          70% { transform: scale(1.28); opacity: 0; }
          100% { transform: scale(1.28); opacity: 0; }
        }
        .service-cart-shell {
          animation: serviceCartDrawerIn 320ms cubic-bezier(.16,1,.3,1) both;
        }
        .service-cart-card {
          position: relative;
          overflow: hidden;
          animation: serviceCartCardIn 420ms cubic-bezier(.2,.8,.25,1) both;
          transition: transform 240ms cubic-bezier(.2,.8,.2,1), box-shadow 240ms ease, border-color 240ms ease;
        }
        .service-cart-card::after {
          content: '';
          position: absolute;
          inset: 0;
          background: linear-gradient(115deg, transparent 30%, rgba(255,255,255,.55) 50%, transparent 70%);
          transform: translateX(-120%);
          transition: transform 650ms ease;
          pointer-events: none;
        }
        .service-cart-card:hover {
          transform: translateY(-3px) scale(1.012);
          box-shadow: 0 16px 30px -10px rgba(11,37,69,.14);
        }
        .service-cart-card:hover::after {
          transform: translateX(120%);
        }
        .service-cart-card:hover .service-cart-icon {
          transform: rotate(-8deg) scale(1.1);
        }
        .service-cart-icon {
          transition: transform 260ms cubic-bezier(.2,.8,.2,1);
        }
        .service-cart-qty-pop {
          animation: serviceCartPop 300ms cubic-bezier(.2,.8,.25,1);
        }
        .service-cart-empty {
          animation: serviceCartCardIn 460ms cubic-bezier(.2,.8,.25,1) both;
        }
        .service-cart-basket-bob {
          animation: serviceCartFloat 3s ease-in-out infinite;
        }
        .service-cart-success-ring::before {
          content: '';
          position: absolute;
          inset: -6px;
          border-radius: 9999px;
          border: 2px solid #10b981;
          animation: serviceCartPulseRing 1.4s ease-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .service-cart-shell,
          .service-cart-card,
          .service-cart-empty,
          .service-cart-basket-bob,
          .service-cart-qty-pop {
            animation: none;
            transition: none;
          }
          .service-cart-card::after,
          .service-cart-success-ring::before {
            display: none;
          }
        }
      `}</style>

      <div
        className="service-cart-shell my-2 mr-2 sm:mr-3 h-[calc(100%-16px)] w-[calc(100%-16px)] max-w-[430px] overflow-hidden rounded-[30px] border border-[#e9dec9] bg-[#FBF7EE] flex flex-col shadow-[0_28px_72px_rgba(11,37,69,.30)] text-[#0B2545]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0B2545] via-[#13355d] to-[#1B4332] px-5 py-4 text-white shadow-md">
          <span aria-hidden="true" className="pointer-events-none -right-8 -top-8 absolute h-28 w-28 rounded-full bg-[#FF9A1F]/20 blur-xl" />
          <span aria-hidden="true" className="pointer-events-none left-16 -bottom-10 absolute h-24 w-24 rounded-full bg-emerald-400/15 blur-xl" />
          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF9A1F] to-[#E85D04] text-lg text-white shadow-lg shadow-[#E85D04]/30 ring-2 ring-white/20">
                <i className="fa-solid fa-basket-shopping"></i>
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-black text-base tracking-tight text-white">FacilityKart Bag</h3>
                  {totalItems > 0 && (
                    <span className="rounded-full bg-[#FF9A1F] px-2 py-0.5 text-[10px] font-black text-white shadow-xs">
                      {totalItems}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-200/85">Verified doorstep home services</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close cart"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-xs ring-1 ring-white/25 transition duration-200 hover:rotate-90 hover:bg-white hover:text-[#0B2545] cursor-pointer"
            >
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto bg-gradient-to-b from-[#FBF7EE] to-[#F5EFE2] p-4 sm:p-5 space-y-3">
          {bookingSuccess ? (
            <div className="service-cart-card rounded-[26px] border border-emerald-200 bg-white px-5 py-12 text-center shadow-sm space-y-3">
              <div className="service-cart-success-ring relative w-16 h-16 mx-auto rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center text-2xl font-black shadow-lg shadow-emerald-600/25">
                <i className="fa-solid fa-check"></i>
              </div>
              <h4 className="text-lg font-black text-emerald-950">Service Request Placed!</h4>
              <p className="text-xs text-slate-600 max-w-xs mx-auto leading-relaxed">
                Our verified local partner in your locality will contact you shortly to confirm the visit slot.
              </p>
            </div>
          ) : (
            <>
              <div className="mb-1 flex items-center justify-between text-[11px] font-black uppercase tracking-[.12em] text-slate-500">
                <span>Your Services</span>
                <div className="flex items-center gap-2">
                  {totalItems > 0 && (
                    <button
                      type="button"
                      onClick={clearCart}
                      className="rounded-full bg-rose-50 px-2.5 py-1 text-[10px] font-extrabold tracking-normal normal-case text-rose-600 ring-1 ring-rose-200 transition hover:bg-rose-100 cursor-pointer"
                    >
                      Clear all
                    </button>
                  )}
                  <span className="rounded-full bg-white px-2.5 py-1 text-[#0B2545] shadow-2xs ring-1 ring-[#e6dac3]">
                    {totalItems} {totalItems === 1 ? 'item' : 'items'}
                  </span>
                </div>
              </div>

              {cartItems.length === 0 ? (
                <div className="space-y-4">
                  <div className="service-cart-empty rounded-[26px] border border-[#e7dac4] bg-gradient-to-br from-white via-white to-[#fff7ed] px-5 py-9 text-center shadow-[0_12px_32px_rgba(11,37,69,.06)]">
                    <span className="service-cart-basket-bob mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-[#fff0e2] to-[#ffd6b4] text-2xl text-[#E85D04] shadow-md ring-1 ring-[#f7d0b0]">
                      <i className="fa-solid fa-basket-shopping" aria-hidden="true"></i>
                    </span>
                    <h4 className="text-base font-black tracking-tight text-[#0B2545]">Your bag is empty</h4>
                    <p className="mx-auto mt-1.5 max-w-xs text-xs leading-relaxed text-slate-500">
                      Add daily essentials, cleaning, laundry or shifting services and schedule everything in one tap.
                    </p>
                    {onBrowseServices && (
                      <button
                        type="button"
                        onClick={onBrowseServices}
                        className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#0B2545] to-[#173963] px-5 py-3 text-xs font-black text-white shadow-md shadow-[#0B2545]/20 transition hover:-translate-y-0.5 hover:from-[#E85D04] hover:to-[#d95300] cursor-pointer"
                      >
                        <span>Browse Facilities</span>
                        <span>→</span>
                      </button>
                    )}
                  </div>

                  {/* Quick Add Popular Services */}
                  {quickAddSuggestions.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-[11px] font-black uppercase tracking-[.12em] text-slate-500">
                        Quick Add Popular
                      </p>
                      <div className="space-y-2">
                        {quickAddSuggestions.map((srv, idx) => {
                          const cat = CATEGORY_MAP[srv.category];
                          return (
                            <div
                              key={srv.id}
                              style={{ animationDelay: `${idx * 70}ms` }}
                              className="service-cart-card flex items-center justify-between gap-3 rounded-[20px] border border-[#e7dac4] bg-white/95 p-3 shadow-2xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="service-cart-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl text-sm shadow-xs"
                                  style={{ background: cat?.panel || '#f1f5f9', color: cat?.accent || '#0B2545' }}
                                >
                                  <i className={`fa-solid ${srv.icon}`}></i>
                                </span>
                                <div className="min-w-0">
                                  <h5 className="truncate text-xs font-extrabold text-[#0B2545]">{srv.title}</h5>
                                  <p className="truncate text-[10.5px] text-slate-500">
                                    ₹{srv.price} <span className="text-slate-400">{srv.unit}</span>
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateQuantity(srv.id, 1)}
                                className="shrink-0 rounded-xl bg-[#0B2545] px-3 py-1.5 text-[11px] font-black text-white shadow-xs transition hover:bg-[#E85D04] active:scale-95 cursor-pointer"
                              >
                                + Add
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                cartItems.map((item, index) => {
                  const qty = cart[item.id] || 0;
                  const cat = CATEGORY_MAP[item.category];
                  const accent = cat?.accent || '#E85D04';
                  const isPopping = lastUpdatedId === item.id;
                  return (
                    <div
                      key={item.id}
                      style={{
                        animationDelay: `${index * 65}ms`,
                        borderLeftWidth: '4px',
                        borderLeftColor: accent,
                      }}
                      className="service-cart-card rounded-[22px] border border-[#e7dac4] bg-white p-3.5 shadow-[0_6px_18px_rgba(11,37,69,.06)] hover:border-[#d3bea0]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <span
                            className="service-cart-icon mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base shadow-xs ring-1 ring-black/5"
                            style={{ background: cat?.panel || '#f1f5f9', color: accent }}
                          >
                            <i className={`fa-solid ${item.icon}`}></i>
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h4 className="font-black text-xs sm:text-sm text-[#0B2545] truncate">
                                {item.title}
                              </h4>
                              {cat?.short && (
                                <span
                                  className="hidden sm:inline-block rounded-full px-2 py-0.5 text-[9px] font-extrabold"
                                  style={{ background: `${accent}15`, color: accent }}
                                >
                                  {cat.short}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 line-clamp-1">{item.subtitle}</p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              <span className="rounded-lg bg-[#fff4e8] px-2 py-0.5 text-[11px] font-black text-[#E85D04]">
                                ₹{item.price} {item.unit}
                              </span>
                              <span className={`text-[11px] font-extrabold text-[#0B2545] ${isPopping ? 'service-cart-qty-pop' : ''}`}>
                                Total: ₹{(item.price * qty).toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={`Remove ${item.title}`}
                          title="Remove service"
                          className="shrink-0 flex h-7 w-7 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                        >
                          <i className="fa-solid fa-trash-can text-[11px]"></i>
                        </button>
                      </div>

                      {/* Stepper Row */}
                      <div className="mt-3 flex items-center justify-between border-t border-dashed border-slate-200 pt-2.5">
                        <span className="text-[10.5px] font-bold text-slate-400">
                          {cat?.highlight || 'Doorstep verified partner'}
                        </span>
                        <div className="flex items-center gap-1 rounded-full bg-[#F6EFE2] p-1 ring-1 ring-[#e6dac3]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, -1)}
                            aria-label="Decrease quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#0B2545] font-black text-xs shadow-2xs transition hover:bg-slate-100 active:scale-90 cursor-pointer"
                          >
                            −
                          </button>
                          <span className={`w-6 text-center text-xs font-black text-[#0B2545] ${isPopping ? 'service-cart-qty-pop' : ''}`}>
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.id, 1)}
                            aria-label="Increase quantity"
                            className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#FF9A1F] to-[#E85D04] text-white font-black text-xs shadow-xs transition hover:brightness-105 active:scale-90 cursor-pointer"
                          >
                            +
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </>
          )}
        </div>

        {/* Drawer Footer (Curved Receipt Card) */}
        {!bookingSuccess && (
          <div className="space-y-3 rounded-t-[26px] border-t border-[#e8dcc7] bg-white px-5 py-4 shadow-[0_-10px_28px_rgba(11,37,69,.06)]">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="font-bold">Doorstep partner fee</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                FREE
              </span>
            </div>
            <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-500">Estimated Total</span>
              <span className="text-xl font-black tracking-tight text-[#0B2545]">
                ₹{totalAmount.toLocaleString('en-IN')}
              </span>
            </div>
            <button
              type="button"
              disabled={totalItems === 0}
              onClick={handleCheckout}
              className="group w-full rounded-2xl bg-gradient-to-r from-[#FF9A1F] via-[#f47721] to-[#E85D04] py-3.5 text-sm font-black text-white shadow-lg shadow-[#E85D04]/25 transition duration-200 hover:-translate-y-0.5 hover:shadow-xl active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
            >
              <i className="fa-solid fa-calendar-check"></i>
              <span>Book &amp; Schedule ({totalItems} {totalItems === 1 ? 'item' : 'items'})</span>
              <span className="transition-transform duration-200 group-hover:translate-x-1">→</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
