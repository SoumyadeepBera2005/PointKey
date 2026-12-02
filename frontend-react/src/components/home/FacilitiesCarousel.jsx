import { useEffect, useRef, useState } from 'react';
import { Ambulance, Boxes, Dumbbell, Flame, HandHelping, Newspaper, Package, PackageOpen, Plug, ShieldCheck, Shirt, Soup, Sparkles, Truck, UsersRound, Utensils, Wrench, Droplets } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SERVICE_CATEGORIES, HOME_SERVICES_DATA } from '../../data/homeServicesData';

const SRV_PHOTOS = {
  essentials: 'https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=1800&q=90',
  homecare: 'https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=1800&q=90',
  lifestyle: 'https://images.unsplash.com/photo-1699760813893-fe5b1e5695a9?auto=format&fit=crop&w=1800&q=90',
  shifting: 'https://images.unsplash.com/photo-1758523671087-b256bbbca475?auto=format&fit=crop&w=1800&q=90',
  emergency: 'https://images.pexels.com/photos/8942494/pexels-photo-8942494.jpeg?auto=compress&cs=tinysrgb&w=1800',
};

const CATEGORY_MARKS = { essentials: '🛍️', homecare: '🏠', lifestyle: '👥', shifting: '🚚', emergency: '🚨' };
const SERVICE_ICONS = {
  essentials: [Droplets, Utensils, Soup, Newspaper, Shirt],
  homecare: [Sparkles, Wrench, HandHelping, Plug, Wrench, ShieldCheck],
  lifestyle: [UsersRound, Dumbbell],
  shifting: [Boxes, Truck, PackageOpen, Truck],
  emergency: [Ambulance, ShieldCheck, Flame],
};

const CARD_TITLES = {
  essentials: 'Delivery Essentials',
  homecare: 'Your House, Our Services',
  lifestyle: 'Lifestyle',
  shifting: 'Moving & Relocation',
};

const CARD_SERVICE_LABELS = {
  essentials: ['Water Jar', 'Food Home Delivery', 'PG Meals Home Delivery', 'Newspaper Home Delivery', 'Laundry & Ironing'],
  homecare: ['Cleaning Services', 'Repair & Maintenance', 'Domestic Help', 'Installation & Setup', 'Home Improvement', 'Safety & Security'],
  lifestyle: ['Flatmate Search', 'Fitness & Wellness'],
  shifting: ['Packers & Movers', 'Local Shifting', 'Loading & Unloading', 'Mini Truck Booking'],
};

export default function FacilitiesCarousel({ onAddToCart }) {
  const { user, openAuthModal } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [addedItems, setAddedItems] = useState({});
  const [expandedCard, setExpandedCard] = useState(null);
  const trackRef = useRef(null);
  const animationRef = useRef(null);
  const exploreRef = useRef(null);
  const categories = SERVICE_CATEGORIES;

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return undefined;
    const animation = track.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-50%)' }],
      { duration: 55000, iterations: Infinity, easing: 'linear' }
    );
    animationRef.current = animation;
    return () => {
      animation.cancel();
      animationRef.current = null;
    };
  }, []);

  const handleExplore = (category) => {
    setSelectedCategory(category);
    window.setTimeout(() => exploreRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const handleAdd = (service) => {
    if (!user) {
      openAuthModal?.('input', 'tenant', 'Please log in or sign up to book home services.');
      return;
    }
    setAddedItems((prev) => ({ ...prev, [service.id]: true }));
    window.setTimeout(() => setAddedItems((prev) => ({ ...prev, [service.id]: false })), 1800);
    onAddToCart?.(service);
  };

  const filteredServices = selectedCategory
    ? HOME_SERVICES_DATA.filter((service) => service.category === selectedCategory)
    : [];
  const activeCategory = categories.find((category) => category.key === selectedCategory);

  return (
    <section id="services" className="relative left-1/2 w-screen max-w-none -translate-x-1/2 overflow-hidden bg-[#fbf4ee] py-12 sm:py-16">
      <span aria-hidden="true" className="pointer-events-none absolute -left-24 top-[42%] h-56 w-56 rounded-full bg-[#ead9b9]/55 blur-3xl"></span>
      <span aria-hidden="true" className="pointer-events-none absolute -right-24 top-[42%] h-56 w-56 rounded-full bg-[#ead9b9]/55 blur-3xl"></span>
      <div className="relative mb-7 px-4 text-center sm:px-6 lg:px-8">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#f0d7c4] bg-white px-4 py-2 text-xs font-black text-[#db681d] shadow-sm">
          Your home &amp; daily life, sorted
        </span>
        <h2 className="mt-3 text-4xl font-black tracking-tight text-[#0B2545] sm:text-6xl">
          PointKey <span className="rounded-xl bg-[#f7b17d] px-2 text-[#0B2545]">Facilities</span>
        </h2>
        <p className="mx-auto mt-3 max-w-4xl text-sm font-extrabold leading-relaxed text-[#0B2545] sm:text-lg">
          Everything for your home and daily life, from verified local providers.
        </p>
        <p className="mx-auto mt-2 max-w-5xl text-sm leading-relaxed text-slate-600">
          From daily water, milk, tiffin and laundry to cleaning, repairs, flatmate search and moving help, book every facility you need in one place. Trained, verified providers come to your door, and for emergencies free hotlines are always one call away.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          {[
            ['fa-shield-halved', 'Verified local providers', '#198754'],
            ['fa-clock-rotate-left', 'Pause or stop any time', '#3568aa'],
            ['fa-phone-volume', 'Free emergency calls, 24 x 7', '#bd1744'],
          ].map(([icon, label, color]) => (
            <span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-[#ece4d8] bg-white/80 px-3 py-1 text-[10px] font-bold text-[#42536b] shadow-sm">
              <i className={`fa-solid ${icon}`} style={{ color }}></i>{label}
            </span>
          ))}
        </div>
      </div>

      <div className="w-full overflow-hidden pb-3">
        <div ref={trackRef} className="flex w-max will-change-transform">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 gap-4 pr-4">
              {categories.map((category) => {
                const services = HOME_SERVICES_DATA.filter((service) => service.category === category.key);
                return (
                  <article
                    key={`${category.key}-${copy}`}
                    onMouseEnter={() => { animationRef.current?.pause(); setExpandedCard(category.key); }}
                    onMouseLeave={() => { animationRef.current?.play(); setExpandedCard(null); }}
                    onTouchStart={() => animationRef.current?.pause()}
                    onTouchEnd={() => animationRef.current?.play()}
                    className="srv-facility-card group flex w-[84vw] shrink-0 flex-col overflow-hidden rounded-[1.35rem] border bg-[#fffdfa] shadow-[0_8px_22px_rgba(44,34,18,0.09)] transition duration-500 hover:-translate-y-2 hover:shadow-[0_22px_48px_rgba(44,34,18,0.22)] sm:w-[calc((100vw-1rem)/2)] lg:w-[min(29vw,540px)]"
                    style={{ '--facility-accent': category.accent }}
                  >
              <div className="srv-facility-photo relative aspect-[1.62/1] w-full shrink-0 overflow-hidden bg-[#0b2545]">
                <img src={SRV_PHOTOS[category.key]} alt="" className="h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-110" loading="lazy" referrerPolicy="no-referrer" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b2545]/30 via-transparent to-transparent"></div>
                <div className={`srv-facility-service-overlay absolute inset-x-3 bottom-3 z-10 grid grid-cols-2 gap-2 rounded-2xl border border-white/70 bg-white/85 p-3 shadow-xl backdrop-blur-md sm:inset-x-4 sm:bottom-4 sm:p-4 ${expandedCard === category.key ? 'is-visible' : ''}`}>
                  {(CARD_SERVICE_LABELS[category.key] || services.slice(0, 5).map((service) => service.title)).map((label, index) => {
                    const Icon = (SERVICE_ICONS[category.key] || [Package])[index % (SERVICE_ICONS[category.key]?.length || 1)];
                    return <span key={`${category.key}-overlay-${label}`} className="srv-facility-service-chip flex min-w-0 items-center gap-2 rounded-full border border-white bg-white/90 px-2.5 py-2 text-[10px] font-bold text-slate-700 shadow-sm sm:text-xs" style={{ '--chip-index': index }}><Icon aria-hidden="true" size={17} strokeWidth={2.4} className="shrink-0" style={{ color: category.accent }} /><span className="truncate">{label}</span></span>;
                  })}
                </div>
              </div>

              <div className="srv-facility-details relative flex flex-1 flex-col px-5 pb-4 pt-8 sm:px-6">
                <span aria-hidden="true" className="srv-facility-mark absolute -top-7 left-5 z-20 flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-white bg-white text-[30px] transition-transform duration-300 group-hover:scale-110" style={{ '--facility-accent': category.accent }}>
                  {CATEGORY_MARKS[category.key] || '🏠'}
                </span>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div>
                    <p className="mb-1 text-sm font-black uppercase tracking-[0.06em]" style={{ color: category.accent }}>{CARD_TITLES[category.key] || category.short}</p>
                    <span className="block h-0.5 w-10 rounded-full" style={{ backgroundColor: category.accent }}></span>
                  </div>
                  <button type="button" aria-expanded={expandedCard === category.key} onClick={() => setExpandedCard((current) => current === category.key ? null : category.key)} className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-2 text-[10px] font-bold text-slate-600 shadow-sm transition hover:border-[var(--facility-accent)] hover:text-[var(--facility-accent)] sm:text-xs">
                    Services <span className="rounded-full px-1.5 py-0.5 text-white" style={{ backgroundColor: category.accent }}>{services.length}</span><i className={`fa-solid fa-chevron-down text-[9px] transition-transform ${expandedCard === category.key ? 'rotate-180' : ''}`}></i>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleExplore(category.key)}
                  className="srv-facility-cta mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-black text-white shadow-sm transition hover:brightness-110"
                  style={{ backgroundColor: category.accent }}
                >
                  Explore {category.short} Services <i className="fa-solid fa-arrow-right"></i>
                </button>
              </div>
                  </article>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {selectedCategory && activeCategory && (
        <div
          id="servicesExplore"
          ref={exploreRef}
          className="mt-9 scroll-mt-24 rounded-3xl border border-[#e7ddc8] bg-[#fbf7ee] p-4 shadow-sm sm:p-7"
        >
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-[#e7ddc8] pb-4">
            <div>
              <p className="text-[10px] font-black uppercase tracking-[0.14em]" style={{ color: activeCategory.accent }}>{activeCategory.short}</p>
              <h3 className="mt-1 text-xl font-black uppercase text-[#0B2545]">{activeCategory.name}</h3>
              <p className="mt-1 text-xs text-slate-600">{filteredServices.length} services from verified local providers</p>
            </div>
            <button type="button" onClick={() => setSelectedCategory(null)} className="inline-flex items-center gap-2 rounded-full bg-white px-3.5 py-2 text-[10px] font-black text-[#0B2545] shadow-sm transition hover:bg-slate-100">
              <i className="fa-solid fa-xmark"></i> Close
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredServices.map((service) => {
              const isAdded = !!addedItems[service.id];
              const isEmergency = service.category === 'emergency';
              return (
                <article key={service.id} className="flex min-h-[176px] flex-col justify-between rounded-2xl border border-[#e7ddc8] bg-[#f2ecdf] p-4 transition hover:-translate-y-0.5 hover:shadow-md">
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl text-sm text-white" style={{ backgroundColor: isEmergency ? '#bd1744' : activeCategory.accent }}>
                        <i className={`fa-solid ${service.icon}`}></i>
                      </span>
                      <span className="text-[8px] font-black uppercase tracking-wide text-slate-500">{activeCategory.short}</span>
                    </div>
                    <h4 className="text-sm font-black text-[#0B2545]">{service.title}</h4>
                    <p className="mt-0.5 text-[10px] font-bold text-slate-600">{service.subtitle}</p>
                    <p className="mt-2 line-clamp-2 text-[10px] leading-relaxed text-slate-600">{service.desc}</p>
                  </div>
                  <div className="mt-4 flex items-end justify-between gap-2 border-t border-[#ddd2be] pt-3">
                    <span className="text-[9px] font-bold text-slate-500">{isEmergency ? 'Free, 24 x 7' : 'Provider details after booking'}</span>
                    {isEmergency ? (
                      <a href={`tel:${service.call}`} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#bd1744] px-2.5 py-2 text-[9px] font-black text-white hover:bg-[#a9133b]">
                        <i className="fa-solid fa-phone"></i> Call {service.callLabel}
                      </a>
                    ) : (
                      <button type="button" onClick={() => handleAdd(service)} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[9px] font-black transition ${isAdded ? 'bg-[#1b4332] text-white' : 'bg-[#e07a2b] text-[#0B2545] hover:bg-[#cf6b1f]'}`}>
                        <i className={`fa-solid ${isAdded ? 'fa-check' : 'fa-cart-plus'}`}></i>{isAdded ? 'Added' : 'Add to Cart'}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
