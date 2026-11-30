import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { SERVICE_CATEGORIES, HOME_SERVICES_DATA } from '../../data/homeServicesData';

const SRV_PHOTOS = {
  essentials: 'https://images.pexels.com/photos/6682773/pexels-photo-6682773.jpeg?auto=compress&cs=tinysrgb&w=1200',
  homecare: 'https://images.pexels.com/photos/6195198/pexels-photo-6195198.jpeg?auto=compress&cs=tinysrgb&w=1200',
  lifestyle: 'https://images.pexels.com/photos/3764496/pexels-photo-3764496.jpeg?auto=compress&cs=tinysrgb&w=1200',
  shifting: 'https://images.pexels.com/photos/8293696/pexels-photo-8293696.jpeg?auto=compress&cs=tinysrgb&w=1200',
  emergency: 'https://images.pexels.com/photos/8942494/pexels-photo-8942494.jpeg?auto=compress&cs=tinysrgb&w=1200',
};

export default function FacilitiesCarousel({ onAddToCart }) {
  const { user, openAuthModal } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [addedItems, setAddedItems] = useState({});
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
    <section id="services" className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
      <div className="mb-7 text-center">
        <span className="inline-flex items-center gap-2 rounded-full bg-[#fff0df] px-3.5 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-[#db681d]">
          <i className="fa-solid fa-house-chimney"></i> Your home &amp; daily life, sorted
        </span>
        <h2 className="mt-2 text-3xl font-black tracking-tight text-[#0B2545] sm:text-4xl">
          PointKey <span className="text-[#e9782b]">Facilities</span>
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-xs leading-relaxed text-slate-600 sm:text-sm">
          Everything for your home and daily life, from verified local providers.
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

      <div className="overflow-hidden pb-3">
        <div ref={trackRef} className="flex w-max will-change-transform">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 gap-4 pr-4">
              {categories.map((category) => {
                const services = HOME_SERVICES_DATA.filter((service) => service.category === category.key);
                return (
                  <article
                    key={`${category.key}-${copy}`}
                    onMouseEnter={() => animationRef.current?.pause()}
                    onMouseLeave={() => animationRef.current?.play()}
                    onTouchStart={() => animationRef.current?.pause()}
                    onTouchEnd={() => animationRef.current?.play()}
                    className="flex w-[84vw] shrink-0 flex-col overflow-hidden rounded-[1.35rem] border border-[#e6ddce] bg-[#fffdf8] shadow-[0_8px_22px_rgba(44,34,18,0.09)] transition-shadow duration-300 hover:shadow-[0_14px_30px_rgba(44,34,18,0.14)] sm:w-[calc((100vw-3rem)/2)] lg:w-[calc((min(100vw,88rem)-6rem)/4)]"
                  >
              <div className="relative h-36 shrink-0 overflow-hidden bg-slate-100">
                <img src={SRV_PHOTOS[category.key]} alt="" className="h-full w-full object-cover" loading="lazy" referrerPolicy="no-referrer" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0b2545]/55 via-transparent to-transparent"></div>
                <span className="absolute bottom-3 left-3 inline-flex items-center gap-2 rounded-xl bg-white/95 px-3 py-2 text-xs font-black uppercase tracking-wide text-[#26364d] shadow-sm">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg text-white" style={{ backgroundColor: category.accent }}>
                    <i className={`fa-solid ${category.icon}`}></i>
                  </span>
                  {category.short}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-3.5">
                <p className="mb-2.5 text-[11px] font-black uppercase tracking-[0.1em]" style={{ color: category.accent }}>{category.name}</p>
                <div className="mb-3.5 flex flex-col gap-1.5">
                  {services.slice(0, 5).map((service) => (
                    <div key={service.id} className="flex min-w-0 items-center gap-2.5 rounded-lg bg-white/80 px-2.5 py-2 text-xs font-semibold text-[#526176]">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[10px]" style={{ backgroundColor: `${category.accent}16`, color: category.accent }}>
                        <i className={`fa-solid ${service.icon}`}></i>
                      </span>
                      <span className="truncate">{service.title}</span>
                      {service.callLabel && <span className="ml-auto shrink-0 text-[10px] font-black" style={{ color: category.accent }}>{service.callLabel}</span>}
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleExplore(category.key)}
                  className="mt-auto inline-flex w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-black text-white shadow-sm transition hover:brightness-110"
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
