import { useEffect, useRef, useState } from 'react';
import { resolveMediaUrl, isStockFallbackImageUrl } from '../../utils/mediaStorage';
import api from '../../services/api';

function parsePhotos(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value); } catch { return []; }
  }
  if (!Array.isArray(value)) return value && typeof value === 'object' ? [value] : [];
  return value.flatMap((photo) => typeof photo === 'string' ? parsePhotos(photo) : [photo]);
}

function getOwnerPhotos(property, fallback) {
  const source = ['photos', 'media', 'images', 'image_urls', 'site_photos']
    .flatMap((key) => parsePhotos(property?.[key]));
  const photos = source
    .filter((photo) => String(photo?.media_type || photo?.type || '').toUpperCase() !== 'VIDEO')
    .map((photo) => {
      const raw = typeof photo === 'string' ? photo : photo?.src || photo?.url || photo?.media_url || photo?.preview || photo?.dataUrl;
      const backup = typeof photo === 'object' ? photo?.preview || photo?.dataUrl : '';
      return { src: resolveMediaUrl(raw), backup: resolveMediaUrl(backup), label: String(photo?.label || photo?.room_tag || '') };
    })
    .filter((photo) => photo.src && !isStockFallbackImageUrl(photo.src));

  const uniquePhotos = photos.filter((photo, index) => photos.findIndex((item) => item.src === photo.src) === index);
  uniquePhotos.sort((a, b) => Number(/bed(room)?/i.test(b.label)) - Number(/bed(room)?/i.test(a.label)));
  const cover = resolveMediaUrl(property?.cover_url || property?.image);
  if (cover && !isStockFallbackImageUrl(cover) && !uniquePhotos.some((photo) => photo.src === cover)) {
    const hasBedroomPhoto = uniquePhotos.some((photo) => /bed(room)?/i.test(photo.label));
    uniquePhotos[hasBedroomPhoto ? 'push' : 'unshift']({ src: cover, label: 'Bedroom' });
  }
  if (uniquePhotos.length === 0 && cover) uniquePhotos.push({ src: cover, label: 'Property photo' });
  return uniquePhotos.length ? uniquePhotos : [{ src: fallback, label: 'Property photo' }];
}

export default function OwnerPhotoTour({ property, fallback, className = 'w-full', imageClassName = 'object-contain' }) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [extraPhotos, setExtraPhotos] = useState([]);
  const [portraitMap, setPortraitMap] = useState({});
  const fetchedForProperty = useRef(null);
  const photos = getOwnerPhotos({ ...property, photos: [...parsePhotos(property?.photos), ...extraPhotos] }, fallback);

  useEffect(() => {
    setActiveIndex(0);
    setIsPlaying(false);
    setExtraPhotos([]);
    fetchedForProperty.current = null;
  }, [property?.id]);

  useEffect(() => {
    if (!isPlaying || photos.length < 2) return undefined;
    const timer = window.setInterval(() => setActiveIndex((index) => (index + 1) % photos.length), 1800);
    return () => window.clearInterval(timer);
  }, [isPlaying, photos.length]);

  const startTour = () => {
    setActiveIndex(0);
    setIsPlaying(true);
    if (photos.length < 2 && property?.id && fetchedForProperty.current !== String(property.id)) {
      fetchedForProperty.current = String(property.id);
      api.get(`/properties/${property.id}`)
        .then(({ data }) => {
          const details = data?.property || {};
          const fetched = getOwnerPhotos({ ...property, ...details }, fallback)
            .filter((photo) => photo.src && photo.src !== resolveMediaUrl(fallback));
          setExtraPhotos((current) => [...current, ...fetched].filter((photo, index, all) => all.findIndex((item) => item.src === photo.src) === index));
        })
        .catch(() => {});
    }
  };

  const stopTour = () => {
    setIsPlaying(false);
    setActiveIndex(0);
  };

  const activePhoto = photos[activeIndex] || photos[0];

  return (
    <div className={`group/owner-photo-tour relative overflow-hidden flex items-center justify-center min-h-[192px] bg-slate-950 ${className}`} onMouseEnter={startTour} onMouseLeave={stopTour} onFocus={startTour} onBlur={stopTour}>
      {activePhoto?.src && (
        <img
          src={activePhoto.src}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover blur-xl scale-110 opacity-45 pointer-events-none"
        />
      )}
      {photos.map((photo, index) => {
        const isPortrait = Boolean(portraitMap[index]);
        return (
          <img
            key={`${photo.src}-${index}`}
            src={photo.src}
            alt={`${property?.title || 'Rental property'} ${photo.label || 'photo'}`}
            onLoad={(event) => {
              const img = event.currentTarget;
              const p = img.naturalHeight > img.naturalWidth;
              setPortraitMap((prev) => (prev[index] === p ? prev : { ...prev, [index]: p }));
            }}
            onError={(event) => {
              const image = event.currentTarget;
              if (photo.backup && image.dataset.backupTried !== 'true' && image.src !== photo.backup) {
                image.dataset.backupTried = 'true';
                image.src = photo.backup;
                return;
              }
              image.src = fallback;
            }}
            loading={index === 0 ? 'eager' : 'lazy'}
            style={isPlaying && index === activeIndex ? { '--tour-shift': index % 2 === 0 ? '12px' : '-12px' } : undefined}
            className={`${index === activeIndex ? 'relative z-10' : 'absolute inset-0 pointer-events-none'} ${
              isPortrait ? 'w-[80%] max-h-[360px]' : 'w-full max-h-[260px]'
            } h-auto mx-auto ${imageClassName} transition-[opacity,transform,filter] duration-700 ease-in-out ${
              index === activeIndex ? `scale-100 opacity-100 ${isPlaying ? 'animate-[propertyPhotoTour_1800ms_ease-in-out_infinite_alternate]' : ''}` : 'scale-95 opacity-0'
            }`}
          />
        );
      })}
    </div>
  );
}
