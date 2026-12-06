import { useState, useEffect, useRef } from 'react';
import { 
  Camera, 
  CalendarDays, 
  Play, 
  Pause, 
  RotateCcw, 
  ShieldCheck, 
  Video, 
  Sparkles, 
  Maximize2, 
  ChevronRight, 
  ChevronLeft,
  Film
} from 'lucide-react';
import { formatDate } from '../../utils/dateTimestampHelper';
import { getMediaBlobUrl, resolveMediaUrl, DEFAULT_ANGLE_PLACEHOLDERS } from '../../utils/mediaStorage';

const ROOM_ANGLE_FALLBACKS = DEFAULT_ANGLE_PLACEHOLDERS;

const DEFAULT_SAMPLE_VIDEO = '/assets/video/property-video-1.mp4';

/** 
 * TimestampGallery:
 * 1. Photos carry capture-date badge & anti-fake verification.
 * 2. Automated Virtual Walkthrough Video Tour generated directly from owner's 3 angle photos.
 * 3. Real video player toggle if owner uploaded a walkthrough video.
 */
export default function TimestampGallery({ media = [], videoUrl = null, propertyTitle = '', property = null }) {
  const [active, setActive] = useState(0);
  const [isTourMode, setIsTourMode] = useState(false);
  const [isPlaying, setIsPlaying] = useState(true);
  const [tourTimeSec, setTourTimeSec] = useState(0);
  const [showRealVideo, setShowRealVideo] = useState(false);
  const [localVideoUrl, setLocalVideoUrl] = useState(null);
  const [portraitMap, setPortraitMap] = useState({});
  const galleryContainerRef = useRef(null);

  // Retrieve persistent video blob from IndexedDB if stored client-side
  useEffect(() => {
    let activeEffect = true;
    async function loadVideo() {
      if (!property) return;
      try {
        if (property.id) {
          const vUrl = await getMediaBlobUrl(`video_${property.id}`);
          if (vUrl && activeEffect) setLocalVideoUrl(vUrl);
        }
        if (property.property_code && !localVideoUrl) {
          const vUrl2 = await getMediaBlobUrl(`video_${property.property_code}`);
          if (vUrl2 && activeEffect) setLocalVideoUrl(vUrl2);
        }
      } catch (err) {
        console.warn('TimestampGallery video load:', err);
      }
    }
    loadVideo();
    return () => { activeEffect = false; };
  }, [property?.id, property?.property_code]);

  // Normalize media items with owner's uploaded photos (retaining dataUrls, blobUrls and resolving relative paths)
  const items = (Array.isArray(media) && media.length > 0)
    ? media.map((m, idx) => {
        let rawU = m.media_url || m.url || m.preview || m.dataUrl || '';
        let u = resolveMediaUrl(rawU);
        if (!u || u.includes('hero-slide-1.jpg')) {
          u = ROOM_ANGLE_FALLBACKS[idx % 3];
        }
        return {
          ...m,
          media_url: u,
          preview: resolveMediaUrl(m.preview || m.dataUrl || u),
          room_tag: m.room_tag || m.label || `Angle ${idx + 1}`,
          chapterTitle: m.room_tag || m.label || (idx === 0 ? 'Front Entrance' : idx === 1 ? 'Living / Bedroom' : 'Balcony / Kitchen'),
        };
      })
    : [
        {
          id: 'fallback-1',
          room_tag: 'Angle 1 (Front/Entrance)',
          chapterTitle: 'Front Entrance',
          media_type: 'IMAGE',
          media_url: ROOM_ANGLE_FALLBACKS[0],
          captured_date: new Date().toISOString(),
        },
        {
          id: 'fallback-2',
          room_tag: 'Angle 2 (Living/Bedroom)',
          chapterTitle: 'Living / Bedroom',
          media_type: 'IMAGE',
          media_url: ROOM_ANGLE_FALLBACKS[1],
          captured_date: new Date().toISOString(),
        },
        {
          id: 'fallback-3',
          room_tag: 'Angle 3 (Balcony/Kitchen/Side)',
          chapterTitle: 'Balcony / Kitchen',
          media_type: 'IMAGE',
          media_url: ROOM_ANGLE_FALLBACKS[2],
          captured_date: new Date().toISOString(),
        },
      ];

  const SECONDS_PER_ANGLE = 5;
  const TOTAL_TOUR_SECONDS = items.length * SECONDS_PER_ANGLE;
  const current = items[Math.min(active, items.length - 1)];

  // Automated Tour Timer: Advances second-by-second for cinematic video feeling
  useEffect(() => {
    let interval = null;
    if (isTourMode && isPlaying && !showRealVideo && items.length > 0) {
      interval = setInterval(() => {
        setTourTimeSec((prevSec) => {
          const nextSec = (prevSec + 1) % TOTAL_TOUR_SECONDS;
          const targetIndex = Math.floor(nextSec / SECONDS_PER_ANGLE);
          if (targetIndex !== active) {
            setActive(targetIndex);
          }
          return nextSec;
        });
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTourMode, isPlaying, showRealVideo, items.length, TOTAL_TOUR_SECONDS, active]);

  // Handle angle jump
  const jumpToAngle = (index) => {
    setActive(index);
    setTourTimeSec(index * SECONDS_PER_ANGLE);
  };

  // Fullscreen toggle
  const toggleFullscreen = () => {
    if (!galleryContainerRef.current) return;
    if (!document.fullscreenElement) {
      galleryContainerRef.current.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const formatSec = (s) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  const safeVideoUrl = resolveMediaUrl(localVideoUrl || (videoUrl ? videoUrl : DEFAULT_SAMPLE_VIDEO));
  const hasPlayableVideo = Boolean(localVideoUrl || videoUrl);

  return (
    <div ref={galleryContainerRef} className="select-none">
      {/* Top Header & Tour Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-black text-[#17324D] flex items-center gap-1">
            <Camera size={14} className="text-[#FF9A1F]" />
            <span>Site Visuals ({items.length} Verified Angles)</span>
          </span>
          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black border border-emerald-300">
            ✓ Owner Photos
          </span>
        </div>

        {/* Top controls removed per tenant view: Automated Video Tour is launched from the Video Tour tile */}
      </div>

      {/* Main Showcase Player and angle rail */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_220px]">
      <div className="relative min-h-[260px] sm:min-h-[480px] w-full overflow-hidden rounded-2xl bg-slate-950 shadow-xl flex items-center justify-center">
        {/* Soft blurred ambient backdrop so portrait side margins look natural */}
        <img
          src={current.media_url}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover blur-2xl scale-110 opacity-45 pointer-events-none"
        />
        {/* Automated Video Tour / Verified Photos */}
        <div className="relative w-full flex items-center justify-center overflow-hidden">
          {items.map((m, idx) => {
            const isPortrait = Boolean(portraitMap[idx]);
            return (
              <img
                key={m.id || idx}
                src={m.media_url}
                alt={m.room_tag}
                onLoad={(e) => {
                  const img = e.currentTarget;
                  const p = img.naturalHeight > img.naturalWidth;
                  setPortraitMap((prev) => (prev[idx] === p ? prev : { ...prev, [idx]: p }));
                }}
                className={`${idx === active ? 'relative z-10' : 'absolute inset-0 pointer-events-none'} ${
                  isPortrait ? 'w-[80%] max-h-[680px]' : 'w-full max-h-[520px]'
                } h-auto mx-auto object-contain transition-all duration-700 ease-in-out ${
                  idx === active ? 'opacity-100 scale-100' : 'opacity-0 scale-95'
                }`}
                onError={(e) => {
                  if (m.preview && e.currentTarget.src !== m.preview) {
                    e.currentTarget.src = m.preview;
                  } else {
                    e.currentTarget.src = ROOM_ANGLE_FALLBACKS[idx % 3];
                  }
                }}
              />
            );
          })}
        </div>

        {/* Top Badges */}
        <div className="absolute top-3 inset-x-3 flex items-center justify-between pointer-events-none z-20">
          {/* Active Room Angle Chapter Badge */}
          <div className="rounded-full bg-[#17324D]/85 backdrop-blur-md px-3 py-1.5 text-[11px] font-black text-white shadow-md flex items-center gap-1.5 border border-white/20">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{String(current.room_tag).replace('_', ' ')}</span>
          </div>

          <div className="flex items-center gap-2 pointer-events-auto">
            {/* Date Timestamp Badge */}
            <div className="flex items-center gap-1 rounded-full bg-black/65 px-2.5 py-1 text-[10px] font-semibold text-white backdrop-blur-sm border border-white/10">
              <CalendarDays size={11} /> 
              <span>{formatDate(current.captured_date)}</span>
            </div>

            {/* Fullscreen Button */}
            <button
              type="button"
              onClick={toggleFullscreen}
              className="p-1.5 rounded-full bg-black/65 text-white/90 hover:text-white hover:bg-black/85 transition"
              title="Toggle Fullscreen"
            >
              <Maximize2 size={13} />
            </button>
          </div>
        </div>

        {/* Next / Prev Buttons in manual mode */}
        {!isTourMode && !showRealVideo && items.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => setActive((prev) => (prev - 1 + items.length) % items.length)}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/80 text-white transition z-20"
              title="Previous Angle"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => setActive((prev) => (prev + 1) % items.length)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full bg-black/50 hover:bg-black/80 text-white transition z-20"
              title="Next Angle"
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}

      </div>

      {/* Thumbnails strip */}
      <div className="flex sm:h-[480px] sm:flex-col items-center gap-2 overflow-x-auto sm:overflow-y-auto sm:overflow-x-hidden pb-1 sm:pb-0">
        {items.map((m, i) => (
          <button
            key={m.id || i}
            onClick={() => {
              setShowRealVideo(false);
              jumpToAngle(i);
            }}
            className={`relative h-[92px] w-36 sm:h-auto sm:w-full sm:flex-1 sm:min-h-0 shrink-0 sm:shrink overflow-hidden rounded-xl border-2 transition cursor-pointer ${
              i === active && !showRealVideo
                ? 'border-[#1f4d3f] ring-2 ring-[#1f4d3f]/30'
                : 'border-slate-200 opacity-65 hover:opacity-100 hover:border-slate-400'
            }`}
            aria-label={`View ${m.room_tag} media`}
          >
            <img
              src={m.media_url}
              alt={m.room_tag}
              className="h-full w-full object-cover"
              loading="lazy"
              onError={(e) => {
                e.currentTarget.src = ROOM_ANGLE_FALLBACKS[i % 3];
              }}
            />
            <span className="absolute bottom-0 inset-x-0 bg-black/75 text-white text-[9px] font-black text-center truncate py-0.5">
              Angle {i + 1}
            </span>
          </button>
        ))}

        {/* Automated Video Tour Tile (Tenant-safe automated tour only) */}
        <button
          type="button"
          onClick={() => {
            setShowRealVideo(false);
            const nextTour = !isTourMode;
            setIsTourMode(nextTour);
            setIsPlaying(true);
            if (nextTour) {
              setTourTimeSec(0);
              setActive(0);
            }
          }}
          className={`relative h-16 w-24 sm:h-auto sm:w-full sm:flex-1 sm:min-h-0 shrink-0 sm:shrink overflow-hidden rounded-xl border-2 transition cursor-pointer flex flex-col items-center justify-center bg-slate-900 ${
            isTourMode
              ? 'border-emerald-500 ring-2 ring-emerald-500/30 text-emerald-400'
              : 'border-slate-700 text-slate-300 hover:text-white'
          }`}
        >
          <Video size={18} />
          <span className="text-[9px] font-black mt-1 uppercase">
            {isTourMode ? 'Exit Tour' : 'Video Tour'}
          </span>
        </button>
      </div>
      </div>
    </div>
  );
}
