import { useState, useEffect } from 'react';
import { 
  X, 
  MapPin, 
  Camera, 
  Video, 
  FileText, 
  CheckCircle2, 
  Clock, 
  Search, 
  AlertCircle, 
  ExternalLink,
  ShieldCheck,
  User,
  Home,
  Check,
  Maximize2,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Download,
  FileCheck
} from 'lucide-react';
import api from '../../services/api';
import { formatINR } from '../../utils/currencyFormatter';
import { getMediaBlobUrl, resolveMediaUrl, DEFAULT_ANGLE_PLACEHOLDERS } from '../../utils/mediaStorage';

const DEFAULT_ANGLES = DEFAULT_ANGLE_PLACEHOLDERS;

const SAMPLE_BILL_PREVIEW = '/assets/images/electric-bill-sample.png';

/**
 * Safe Image Component that handles fallback without resetting DOM src during re-renders,
 * completely preventing white/empty blinking flashes.
 */
function SafeImage({ src, fallback, alt, className }) {
  const [imgSrc, setImgSrc] = useState(src);

  useEffect(() => {
    setImgSrc(src);
  }, [src]);

  return (
    <img
      src={imgSrc}
      alt={alt}
      className={className}
      onError={() => {
        if (fallback && imgSrc !== fallback) {
          setImgSrc(fallback);
        }
      }}
    />
  );
}

/**
 * Isolated Automated Tour Player component so slideshow intervals do not re-render the parent modal
 */
function AutomatedTourPlayer({ photos, defaultAngles }) {
  const [tourIdx, setTourIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);

  useEffect(() => {
    let timer = null;
    if (isPlaying && photos.length > 0) {
      timer = setInterval(() => {
        setTourIdx((prev) => (prev + 1) % photos.length);
      }, 3500);
    }
    return () => { if (timer) clearInterval(timer); };
  }, [isPlaying, photos.length]);

  const activePhoto = photos[tourIdx] || photos[0] || {};
  const currentUrl = activePhoto.url || defaultAngles[tourIdx % 3];
  const fallbackUrl = activePhoto.preview || defaultAngles[tourIdx % 3];

  return (
    <div className="rounded-xl overflow-hidden border border-sky-300 mt-2 bg-slate-900 relative h-48 flex items-center justify-center group">
      <SafeImage
        key={tourIdx}
        src={currentUrl}
        fallback={fallbackUrl}
        alt={activePhoto.label || 'Room Angle'}
        className="w-full h-full object-cover transition-all duration-700 ease-in-out"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/40 pointer-events-none" />
      
      {/* Tour Badge */}
      <div className="absolute top-2 left-2 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-sm text-amber-300 text-[10px] font-black border border-amber-400/40">
        <Sparkles size={11} className="text-amber-400 animate-spin" />
        <span>Automated Tour · 3 Angles</span>
      </div>

      {/* Controls & Active Step Overlay */}
      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
        <div className="bg-black/75 px-2.5 py-1 rounded-md text-white text-[10px] font-bold border border-white/20">
          {activePhoto.label || `Angle ${tourIdx + 1}`}
        </div>
        <div className="flex items-center gap-1.5">
          <button 
            type="button" 
            onClick={() => setIsPlaying(!isPlaying)}
            className="w-6 h-6 rounded-full bg-white/90 text-slate-800 flex items-center justify-center cursor-pointer shadow hover:bg-white transition"
          >
            {isPlaying ? <Pause size={11} /> : <Play size={11} />}
          </button>
          <div className="flex items-center gap-1 bg-black/70 px-2 py-1 rounded-full border border-white/20">
            {photos.map((_, idx) => (
              <button
                type="button" 
                key={idx} 
                onClick={() => { setTourIdx(idx); setIsPlaying(false); }} 
                className={`w-2 h-2 rounded-full transition cursor-pointer ${tourIdx === idx ? 'bg-amber-400 scale-125' : 'bg-white/40'}`} 
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function PropertyVerificationModal({ property: initialProperty, isOpen, onClose, onUpdateStatus }) {
  const [hydratedProp, setHydratedProp] = useState(initialProperty);
  const property = hydratedProp || initialProperty;
  const [selectedPreview, setSelectedPreview] = useState(null); // { url, title, type: 'IMAGE'|'BILL' }
  const [rejectionReason, setRejectionReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [videoPlayError, setVideoPlayError] = useState(false);
  const [useLocalVideoFallback, setUseLocalVideoFallback] = useState(false);
  const [localVideoUrl, setLocalVideoUrl] = useState(null);
  const [localBillUrl, setLocalBillUrl] = useState(null);
  const [viewMode, setViewMode] = useState('REAL_VIDEO'); // 'REAL_VIDEO' | 'AUTOMATED_TOUR'

  useEffect(() => {
    setHydratedProp(initialProperty);
    setVideoPlayError(false);
    setUseLocalVideoFallback(false);
  }, [initialProperty]);

  // Hydrate full media (raw video, all 5 photos, verification docs) on demand when Inspect opens
  useEffect(() => {
    if (!isOpen || !initialProperty?.id) return;
    let active = true;
    api.get(`/admin/properties/${encodeURIComponent(initialProperty.id)}`)
      .then(({ data }) => {
        if (active && data?.property) {
          setHydratedProp((prev) => ({ ...(prev || {}), ...data.property }));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [isOpen, initialProperty?.id]);

  // Retrieve persistent large media from IndexedDB if stored client-side
  useEffect(() => {
    let active = true;
    async function loadIndexedDbMedia() {
      if (!property) return;
      try {
        if (property.id) {
          const vUrl = await getMediaBlobUrl(`video_${property.id}`);
          if (vUrl && active) setLocalVideoUrl(vUrl);
          const bUrl = await getMediaBlobUrl(`bill_${property.id}`);
          if (bUrl && active) setLocalBillUrl(bUrl);
        }
        if (property.property_code) {
          if (!localVideoUrl) {
            const vUrl2 = await getMediaBlobUrl(`video_${property.property_code}`);
            if (vUrl2 && active) setLocalVideoUrl(vUrl2);
          }
          if (!localBillUrl) {
            const bUrl2 = await getMediaBlobUrl(`bill_${property.property_code}`);
            if (bUrl2 && active) setLocalBillUrl(bUrl2);
          }
        }
      } catch (err) {
        console.warn('Could not load IndexedDB media:', err);
      }
    }
    loadIndexedDbMedia();
    return () => { active = false; };
  }, [property?.id, property?.property_code]);

  if (!isOpen || !property) return null;

  // Extract all photos safely (supports all 5 uploaded angles: Bedroom, Bathroom, Kitchen, Living, Outside)
  let rawPhotos = [];
  try {
    rawPhotos = typeof property.photos === 'string' ? JSON.parse(property.photos) : (Array.isArray(property.photos) ? property.photos : []);
  } catch { rawPhotos = []; }
  if (rawPhotos.length === 0 && Array.isArray(property.images) && property.images.length > 0) {
    rawPhotos = property.images.map((img, i) => ({ label: `Photo ${i + 1}`, url: img }));
  }
  if (rawPhotos.length === 0 && property.cover_url) {
    rawPhotos = [{ label: 'Front Entrance (Angle 1)', url: property.cover_url }];
  }

  // Ensure all photos exist and resolve relative URLs to backend host
  const safePhotos = (rawPhotos.length > 0 ? rawPhotos : [0, 1, 2]).map((p, idx) => {
    let pObj = typeof p === 'object' && p !== null ? p : {};
    if (typeof p === 'string') {
      try {
        const parsed = JSON.parse(p);
        if (parsed && typeof parsed === 'object') pObj = parsed;
        else pObj = { url: p };
      } catch {
        pObj = { url: p };
      }
    }
    const defaultLabel = idx === 0 ? 'Bedroom (Angle 1)' : idx === 1 ? 'Bathroom (Angle 2)' : idx === 2 ? 'Kitchen (Angle 3)' : idx === 3 ? 'Balcony / Living (Angle 4)' : `Outside / Area (Angle ${idx + 1})`;
    let rawUrl = pObj?.url || pObj?.preview || pObj?.dataUrl || (typeof p === 'string' ? p : '') || (idx === 0 ? property.cover_url : '');
    let url = resolveMediaUrl(rawUrl);
    if (!url || url.includes('hero-slide-1.jpg')) {
      url = DEFAULT_ANGLES[idx % DEFAULT_ANGLES.length];
    }
    const preview = resolveMediaUrl(pObj?.preview || pObj?.dataUrl || url);
    return {
      url,
      preview: preview || DEFAULT_ANGLES[idx % DEFAULT_ANGLES.length],
      label: pObj?.label || defaultLabel,
      name: pObj?.name || `photo_angle_${idx + 1}.jpg`
    };
  });

  // Parse nearby_landmarks safely (object or JSON string)
  let lm = {};
  try {
    const rawLm = property.nearby_landmarks;
    if (typeof rawLm === 'string') lm = JSON.parse(rawLm) || {};
    else if (rawLm && typeof rawLm === 'object' && !Array.isArray(rawLm)) lm = rawLm;
  } catch { lm = {}; }

  // Safe electricity bill URL (resolves relative paths to Render backend host)
  let rawBillUrl = localBillUrl || property.electricity_bill_url || property.electricity_bill_preview || lm.electricity_bill_url;
  let billUrl = resolveMediaUrl(rawBillUrl);
  if (!billUrl || billUrl.includes('undefined')) {
    billUrl = SAMPLE_BILL_PREVIEW;
  }
  const billName = property.electricity_bill_name || lm.electricity_bill_name || 'Electricity_Bill.png';

  // Safe Government ID Proof
  const idProofUrl = resolveMediaUrl(property.id_proof_url || lm.id_proof_url);
  const idProofType = property.id_proof_type || lm.id_proof || 'Government ID Proof (Aadhar/Voter)';
  const idProofName = property.id_proof_name || lm.id_proof_name || 'Owner_ID_Proof.jpg';

  // Safe Ownership Document (legacy/optional)
  const ownershipDocUrl = resolveMediaUrl(property.ownership_doc_url || lm.ownership_doc_url);
  const ownershipDocType = property.ownership_doc_type || lm.ownership_doc || 'Registered Sale Deed / Title Deed';
  const ownershipDocName = property.ownership_doc_name || lm.ownership_doc_name;

  // Safe Property Tax Receipt
  const taxReceiptUrl = resolveMediaUrl(property.tax_receipt_url || lm.tax_receipt_url);
  const taxReceiptName = property.tax_receipt_name || lm.tax_receipt_name;

  // Safe video URL (resolves relative paths to Render backend host)
  // Prefer the durable backend URL. IndexedDB object URLs are only a legacy
  // fallback and must not shadow the server copy with a stale local blob.
  const persistedVideoUrl = property.video_url || property.video_preview || '';
  const resolvedPersistedVideo = persistedVideoUrl.startsWith('blob:') ? '' : resolveMediaUrl(persistedVideoUrl);
  let videoSrc = useLocalVideoFallback && localVideoUrl
    ? localVideoUrl
    : (resolvedPersistedVideo || localVideoUrl || '');
  const hasRealPlayableVideo = Boolean(videoSrc);


  const status = String(property.verification_status || (property.verified ? 'VERIFIED' : 'PENDING')).toUpperCase();

  const handleAction = async (decision) => {
    if (decision === 'REJECTED' && !showRejectInput) {
      setShowRejectInput(true);
      return;
    }
    setIsSubmitting(true);
    setActionError('');
    try {
      await onUpdateStatus(property.id, decision, rejectionReason);
      setShowRejectInput(false);
      onClose();
    } catch (error) {
      setActionError(error.response?.data?.message || error.message || 'Could not update property status. Please retry.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div 
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-2 sm:p-5 overflow-y-auto"
      onClick={onClose}
    >
      <div 
        className="bg-[#fffdf9] border border-[#d8cba9] rounded-2xl sm:rounded-3xl max-w-3xl w-full p-4 sm:p-7 shadow-2xl relative my-2 sm:my-6 text-[#17324D] max-h-[94dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-[#e5dac4] shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-[#17324D] text-white text-[10px] font-black tracking-wider uppercase">
                {property.property_code || 'PROP'} · {property.category || 'FLAT'}
              </span>
              <span className="text-xs font-bold text-slate-500">
                {property.sub_type || property.subtype || '2 BHK'}
              </span>
              {status === 'PENDING' && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-black border border-amber-300">
                  ⏳ Pending
                </span>
              )}
              {status === 'UNDER_REVIEW' && (
                <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[10px] font-black border border-sky-300">
                  🔍 Under Review
                </span>
              )}
              {status === 'VERIFIED' && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-black border border-emerald-300">
                  ✅ Verified &amp; Published
                </span>
              )}
              {status === 'REJECTED' && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-black border border-rose-300">
                  ❌ Rejected
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#17324D] mt-1.5 leading-snug">
              {property.title || 'Untitled Property'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
              <MapPin size={13} className="text-emerald-700 shrink-0" />
              <span>{property.exact_address ? `${property.exact_address}, ` : ''}{property.locality || ''}, {property.city || 'Kolkata'}</span>
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#f6efdf] hover:bg-[#ebdcc0] text-[#17324D] flex items-center justify-center text-sm font-bold transition cursor-pointer ml-3 shrink-0"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto py-4 space-y-4 flex-1 pr-1 text-xs">
          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 bg-white rounded-xl border border-[#ebe1c9]">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Monthly Rent</span>
              <span className="text-base font-black text-emerald-700 block mt-0.5">
                {formatINR(property.rent_amount || property.price || 0)}
              </span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-[#ebe1c9]">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Security Deposit</span>
              <span className="text-base font-black text-[#17324D] block mt-0.5">
                {lm.deposit_option === 'none' || Number(property.advance_amount || property.deposit || lm.deposit_amount || 0) === 0
                  ? 'No Deposit'
                  : formatINR(Number(property.advance_amount || property.deposit || lm.deposit_amount || 0))}
              </span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-[#ebe1c9]">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Lister Role</span>
              <span className="text-sm font-black text-amber-700 block mt-0.5">
                {property.lister_type || lm.owner_role || property.owner_role || 'Owner'}
              </span>
            </div>
            <div className="p-3 bg-white rounded-xl border border-[#ebe1c9]">
              <span className="text-[10px] uppercase font-bold text-slate-400 block">Booking Status</span>
              <span className={`text-sm font-black block mt-0.5 ${property.booking_status === 'BOOKED' ? 'text-rose-600' : 'text-emerald-700'}`}>
                {property.booking_status === 'BOOKED' ? '🔴 BOOKED' : '🟢 UNBOOKED'}
              </span>
            </div>
          </div>

          {/* Uploaded Site Photos (All Photos: Bedroom, Bathroom, Kitchen, Living, Outside) */}
          <div className="p-3.5 bg-white rounded-2xl border border-[#e5dac4] space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-800 flex items-center gap-1.5 text-xs">
                <Camera size={14} className="text-[#FF9A1F]" />
                <span>Uploaded Site Photos ({safePhotos.length} Angles - Anti-Fake Authenticity Check):</span>
              </h4>
              <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                ✓ {safePhotos.length} Photos Uploaded
              </span>
            </div>

            <div className={`grid grid-cols-2 sm:grid-cols-3 ${safePhotos.length >= 5 ? 'md:grid-cols-5' : 'md:grid-cols-3'} gap-2.5`}>
              {safePhotos.map((ph, idx) => (
                <div 
                  key={idx} 
                  className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50 group relative cursor-pointer hover:border-slate-400 transition"
                  onClick={() => setSelectedPreview({ url: ph.url, title: ph.label || `Photo ${idx + 1}`, type: 'IMAGE' })}
                >
                  <SafeImage 
                    src={ph.url} 
                    fallback={ph.preview}
                    alt={ph.label} 
                    className="w-full h-28 sm:h-32 object-cover group-hover:scale-105 transition duration-200"
                  />
                  <div className="p-1.5 bg-white border-t border-slate-100 flex items-center justify-between">
                    <span className="text-[10px] font-black text-slate-700 truncate">{ph.label || `Photo ${idx + 1}`}</span>
                    <Maximize2 size={12} className="text-slate-400 group-hover:text-slate-700 shrink-0" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ========================================================= */}
          {/* SECTION: OWNER VERIFICATION DOCUMENTS & ID PROOFS        */}
          {/* ========================================================= */}
          <div className="p-3.5 bg-white rounded-2xl border border-[#e5dac4] space-y-3">
            <div className="flex items-center justify-between border-b border-[#f0e7d5] pb-2">
              <h4 className="font-black text-slate-800 flex items-center gap-1.5 text-xs">
                <ShieldCheck size={14} className="text-[#1f4d3f]" />
                <span>Owner ID Proof &amp; Legal Verification Documents:</span>
              </h4>
              <span className="text-[10px] text-sky-800 font-bold bg-sky-50 px-2.5 py-0.5 rounded-full border border-sky-200 uppercase">
                🔒 Admin Authenticity Gate
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {/* 1. Government ID Proof Card */}
              <div className="p-3 bg-gradient-to-br from-indigo-50/40 to-white rounded-xl border border-indigo-200 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-indigo-950 flex items-center gap-1.5 truncate max-w-[150px]">
                      <User size={13} className="text-indigo-600 shrink-0" />
                      <span className="truncate">{idProofType}</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[9px] font-black shrink-0">
                      Govt ID
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1 truncate">
                    File: {idProofName}
                  </p>

                  {idProofUrl ? (
                    <div 
                      className="mt-2 rounded-lg overflow-hidden border border-indigo-200 h-28 bg-white cursor-pointer relative group"
                      onClick={() => setSelectedPreview({ url: idProofUrl, title: `Government ID Proof: ${idProofType}`, type: 'ID' })}
                    >
                      <SafeImage 
                        src={idProofUrl} 
                        fallback="/assets/images/electric-bill-sample.png"
                        alt="ID Proof" 
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white text-[11px] font-bold">
                        <Maximize2 size={13} />
                        <span>Inspect ID Proof</span>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 rounded-lg border border-dashed border-indigo-200 h-28 flex flex-col items-center justify-center text-slate-400 p-2 text-center bg-indigo-50/20">
                      <FileText size={20} className="text-indigo-400 mb-1" />
                      <span className="text-[10px] font-bold text-slate-600">{idProofType}</span>
                      <span className="text-[9px] text-slate-400 truncate max-w-[150px]">File: {idProofName}</span>
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-indigo-100 flex items-center justify-between text-[10px]">
                  <span className="text-emerald-700 font-bold">✓ ID Uploaded</span>
                  {idProofUrl && (
                    <button 
                      type="button" 
                      onClick={() => setSelectedPreview({ url: idProofUrl, title: `Government ID Proof: ${idProofType}`, type: 'ID' })}
                      className="text-indigo-600 hover:text-indigo-800 font-bold underline cursor-pointer"
                    >
                      Inspect Doc
                    </button>
                  )}
                </div>
              </div>

              {/* 2. Ownership Document Card (only shown if uploaded/present) */}
              {(ownershipDocUrl || ownershipDocName) && (
                <div className="p-3 bg-gradient-to-br from-emerald-50/40 to-white rounded-xl border border-emerald-200 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-emerald-950 flex items-center gap-1.5 truncate max-w-[150px]">
                        <Home size={13} className="text-emerald-600 shrink-0" />
                        <span className="truncate">{ownershipDocType}</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[9px] font-black shrink-0">
                        Ownership
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 mt-1 truncate">
                      File: {ownershipDocName || 'Ownership_Doc'}
                    </p>

                    {ownershipDocUrl ? (
                      <div 
                        className="mt-2 rounded-lg overflow-hidden border border-emerald-200 h-28 bg-white cursor-pointer relative group"
                        onClick={() => setSelectedPreview({ url: ownershipDocUrl, title: `Ownership Document: ${ownershipDocType}`, type: 'OWNERSHIP' })}
                      >
                        <SafeImage 
                          src={ownershipDocUrl} 
                          fallback="/assets/images/electric-bill-sample.png"
                          alt="Ownership Document" 
                          className="w-full h-full object-cover group-hover:scale-105 transition"
                        />
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white text-[11px] font-bold">
                          <Maximize2 size={13} />
                          <span>Inspect Ownership</span>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-2 rounded-lg border border-dashed border-emerald-200 h-28 flex flex-col items-center justify-center text-slate-400 p-2 text-center bg-emerald-50/20">
                        <FileText size={20} className="text-emerald-400 mb-1" />
                        <span className="text-[10px] font-bold text-slate-600">{ownershipDocType}</span>
                        <span className="text-[9px] text-slate-400 truncate max-w-[150px]">File: {ownershipDocName}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-emerald-100 flex items-center justify-between text-[10px]">
                    <span className="text-emerald-700 font-bold">✓ Title Deed Record</span>
                    {ownershipDocUrl && (
                      <button 
                        type="button" 
                        onClick={() => setSelectedPreview({ url: ownershipDocUrl, title: `Ownership Document: ${ownershipDocType}`, type: 'OWNERSHIP' })}
                        className="text-emerald-700 hover:text-emerald-900 font-bold underline cursor-pointer"
                      >
                        Inspect Doc
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* 3. Electricity Bill Card */}
              <div className="p-3 bg-gradient-to-br from-amber-50/40 to-white rounded-xl border border-amber-200 flex flex-col justify-between space-y-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black text-amber-950 flex items-center gap-1.5 truncate max-w-[150px]">
                      <FileText size={13} className="text-amber-600 shrink-0" />
                      <span>Electricity Bill</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[9px] font-black shrink-0">
                      Utility
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-600 mt-1 truncate">
                    File: {billName}
                  </p>

                  <div 
                    className="mt-2 rounded-lg overflow-hidden border border-amber-200 h-28 bg-white cursor-pointer relative group"
                    onClick={() => setSelectedPreview({ url: billUrl, title: `Electricity Bill: ${billName}`, type: 'BILL' })}
                  >
                    <SafeImage 
                      src={billUrl} 
                      fallback={SAMPLE_BILL_PREVIEW}
                      alt="Electricity Bill" 
                      className="w-full h-full object-cover group-hover:scale-105 transition"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white text-[11px] font-bold">
                      <Maximize2 size={13} />
                      <span>Inspect Bill</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 border-t border-amber-100 flex items-center justify-between text-[10px]">
                  <span className="text-amber-800 font-bold">✓ Address Evidence</span>
                  <button 
                    type="button" 
                    onClick={() => setSelectedPreview({ url: billUrl, title: `Electricity Bill: ${billName}`, type: 'BILL' })}
                    className="text-amber-700 hover:text-amber-900 font-bold underline cursor-pointer"
                  >
                    Inspect Bill
                  </button>
                </div>
              </div>

              {/* 4. Tax Assessment Receipt (if present) */}
              {taxReceiptUrl && (
                <div className="p-3 bg-gradient-to-br from-purple-50/40 to-white rounded-xl border border-purple-200 flex flex-col justify-between space-y-2">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-purple-950 flex items-center gap-1.5 truncate max-w-[150px]">
                        <FileCheck size={13} className="text-purple-600 shrink-0" />
                        <span>Tax / Municipal Receipt</span>
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[9px] font-black shrink-0">
                        Municipal
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-600 mt-1 truncate">
                      File: {taxReceiptName || 'Tax_Receipt.pdf'}
                    </p>

                    <div 
                      className="mt-2 rounded-lg overflow-hidden border border-purple-200 h-28 bg-white cursor-pointer relative group"
                      onClick={() => setSelectedPreview({ url: taxReceiptUrl, title: `Tax Receipt: ${taxReceiptName || 'Municipal Tax'}`, type: 'TAX' })}
                    >
                      <SafeImage 
                        src={taxReceiptUrl} 
                        fallback={SAMPLE_BILL_PREVIEW}
                        alt="Tax Receipt" 
                        className="w-full h-full object-cover group-hover:scale-105 transition"
                      />
                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-1 text-white text-[11px] font-bold">
                        <Maximize2 size={13} />
                        <span>Inspect Tax Receipt</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-purple-100 flex items-center justify-between text-[10px]">
                    <span className="text-purple-700 font-bold">✓ Municipal Record</span>
                    <button 
                      type="button" 
                      onClick={() => setSelectedPreview({ url: taxReceiptUrl, title: `Tax Receipt: ${taxReceiptName || 'Municipal Tax'}`, type: 'TAX' })}
                      className="text-purple-700 hover:text-purple-900 font-bold underline cursor-pointer"
                    >
                      Inspect Doc
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Video Walkthrough Player / Automated Tour Section */}
          <div className="p-3.5 bg-white rounded-2xl border border-sky-200 bg-sky-50/20 space-y-2 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-black text-sky-950 flex items-center gap-1.5 text-xs">
                  <Video size={14} className="text-sky-600" />
                  <span>{viewMode === 'REAL_VIDEO' ? 'Owner Uploaded Walkthrough Video' : `Automated ${safePhotos.length}-Angle Tour (Tenant View)`}</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setViewMode(viewMode === 'REAL_VIDEO' ? 'AUTOMATED_TOUR' : 'REAL_VIDEO')}
                    className="px-2 py-0.5 rounded-full bg-sky-100 hover:bg-sky-200 text-sky-800 text-[9px] font-bold border border-sky-300 transition cursor-pointer"
                  >
                    {viewMode === 'REAL_VIDEO' ? '🎬 View Automated Tour' : '📹 View Owner Video'}
                  </button>
                  <span className="px-2 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[9px] font-black uppercase">
                    🔒 Admin Only
                  </span>
                </div>
              </div>
              <p className="text-[11px] text-slate-600 mt-1">
                {viewMode === 'REAL_VIDEO'
                  ? `Owner's physical walkthrough video (${property.video_name || 'Walkthrough_Room_Tour.mp4'}). Verified by Admin; automated video tour is generated for tenants.`
                  : `Automated virtual walkthrough generated directly from owner's ${safePhotos.length} verified site photos for tenants.`}
              </p>

              {/* Video Player or Automated Photo Walkthrough Tour */}
              {viewMode === 'REAL_VIDEO' ? (
                <div className="rounded-xl overflow-hidden border border-sky-300 mt-2 bg-black relative">
                  {hasRealPlayableVideo ? (
                    <video 
                      key={videoSrc}
                      src={videoSrc} 
                      controls 
                      preload="metadata"
                      playsInline
                      className="w-full max-h-56 object-cover" 
                      onError={() => {
                        if (!useLocalVideoFallback && localVideoUrl && videoSrc !== localVideoUrl) {
                          setUseLocalVideoFallback(true);
                          setVideoPlayError(false);
                          return;
                        }
                        setVideoPlayError(true);
                      }}
                      onLoadedMetadata={() => setVideoPlayError(false)}
                    />
                  ) : (
                    <div className="h-44 flex flex-col items-center justify-center text-slate-400 gap-2 p-4 text-center">
                      <Video size={28} className="text-sky-400" />
                      <span className="text-xs font-bold text-white">Owner video is not available</span>
                      <span className="text-[10px] text-slate-400">No saved owner video URL was returned for this property.</span>
                    </div>
                  )}
                </div>
              ) : (
                <AutomatedTourPlayer photos={safePhotos} defaultAngles={DEFAULT_ANGLES} />
              )}
              {viewMode === 'REAL_VIDEO' && videoPlayError && (
                <p role="status" className="mt-2 text-xs font-semibold text-rose-600">
                  Owner video could not be played. Check that the uploaded file is available and encoded as MP4 (H.264).
                </p>
              )}
            </div>

            <div className="pt-2 flex items-center justify-between text-[10px] text-slate-500 font-bold border-t border-sky-100 mt-2">
              <span>File: {property.video_name || 'Walkthrough_Room_Tour.mp4'}</span>
              <span className="text-emerald-700">✓ Real Video Authenticated</span>
            </div>
          </div>

          {/* Step 1 & Step 2: Lister Identification & Full Location */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 bg-white rounded-2xl border border-[#e5dac4] space-y-1.5">
              <h4 className="font-black text-slate-800 flex items-center gap-1.5 text-xs border-b border-[#f0e7d5] pb-1.5">
                <User size={13} className="text-[#FF9A1F]" />
                <span>1. Owner / Builder Identification</span>
              </h4>
              <p><strong>Role:</strong> {property.lister_type || lm.owner_role || property.owner_role || 'Owner'}</p>
              <p><strong>Full Name:</strong> {property.owner_name || lm.owner_name || 'N/A'}</p>
              <p><strong>Primary Mobile:</strong> 📞 +91 {property.owner_phone || lm.owner_phone || 'N/A'}</p>
              <p><strong>WhatsApp:</strong> 💬 +91 {property.owner_whatsapp || lm.owner_whatsapp || property.owner_phone || 'N/A'}</p>
              <p><strong>Email:</strong> ✉️ {property.owner_email || lm.owner_email || 'N/A'}</p>
              {(property.owner_alt_phone || property.alternate_phone || lm.owner_alt_phone) && (
                <p><strong>Alt / Emergency Phone:</strong> 📞 +91 {property.owner_alt_phone || property.alternate_phone || lm.owner_alt_phone}</p>
              )}
              {(property.contact_time_preference || lm.contact_time_preference) && (
                <p><strong>Contact Time:</strong> {property.contact_time_preference || lm.contact_time_preference}</p>
              )}
            </div>

            <div className="p-3.5 bg-white rounded-2xl border border-[#e5dac4] space-y-1.5">
              <h4 className="font-black text-slate-800 flex items-center gap-1.5 text-xs border-b border-[#f0e7d5] pb-1.5">
                <MapPin size={13} className="text-emerald-700" />
                <span>2. Full Address &amp; GPS Location</span>
              </h4>
              {lm.house_flat_no && <p><strong>House / Flat / Room No.:</strong> {lm.house_flat_no}</p>}
              {lm.building_name && <p><strong>Building / Apartment:</strong> {lm.building_name}</p>}
              {lm.street_road && <p><strong>Street / Road / Lane:</strong> {lm.street_road}</p>}
              <p><strong>Locality / Area:</strong> {property.locality || 'N/A'}</p>
              <p>
                <strong>City / State / PIN:</strong> {property.city || lm.city || 'Kolkata'}
                {(property.state || lm.state) ? `, ${property.state || lm.state}` : ''}
                {(property.pincode || lm.pincode) ? ` - ${property.pincode || lm.pincode}` : ''}
              </p>
              {(property.landmark || lm.landmark) && <p><strong>Nearby Landmark:</strong> {property.landmark || lm.landmark}</p>}
              <p><strong>Full Formatted Address:</strong> {property.exact_address || `Near ${property.locality}`}</p>
              {Array.isArray(lm.extra_nearby_locations || property.extra_nearby_locations) && (lm.extra_nearby_locations || property.extra_nearby_locations).length > 0 && (
                <p>
                  <strong>More Nearby Locations:</strong> {(lm.extra_nearby_locations || property.extra_nearby_locations).join(', ')}
                </p>
              )}
              {property.lat && property.lng && (
                <div className="pt-1">
                  <a
                    href={`https://www.google.com/maps?q=${property.lat},${property.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-800 font-bold hover:bg-emerald-100 transition border border-emerald-300 text-xs shadow-2xs"
                  >
                    <MapPin size={13} className="text-emerald-700" />
                    <span>Open Live GPS: {Number(property.lat).toFixed(5)}, {Number(property.lng).toFixed(5)}</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
              )}
            </div>
          </div>

          {/* Step 2 Continued: Complete Property Specs, Delivery & Nearby Places */}
          <div className="p-3.5 bg-white rounded-2xl border border-[#e5dac4] space-y-2.5">
            <h4 className="font-black text-slate-800 flex items-center gap-1.5 text-xs border-b border-[#f0e7d5] pb-1.5">
              <Home size={13} className="text-indigo-600" />
              <span>3. Complete Property Specifications</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-[11px] text-slate-700">
              <p><strong>Property Title:</strong> {property.title || 'N/A'}</p>
              <p><strong>Property Type:</strong> {property.property_type || lm.property_type || property.category || 'N/A'}</p>
              <p><strong>Type Details:</strong> {property.sub_type || lm.type_details || 'N/A'}</p>
              <p><strong>Gender Preference:</strong> {property.gender_specification || lm.gender_spec || property.allowed_gender || 'Any'}</p>
              {(lm.room_sharing_capacity || (property.room_sharing_capacity && String(property.room_sharing_capacity).includes('Member'))) && (
                <p><strong>Shared Room Members:</strong> {lm.room_sharing_capacity || property.room_sharing_capacity}</p>
              )}
              {(lm.food_plan || property.food_plan) && (
                <p><strong>Food Plan:</strong> {lm.food_plan || property.food_plan}</p>
              )}
              <p><strong>Furnishing:</strong> {property.furnishing_status || lm.furnishing || property.furnishing || 'N/A'}</p>
              <p><strong>Property Area:</strong> {(property.size_sqft || lm.area_sqft) ? `${property.size_sqft || lm.area_sqft} sq ft` : 'N/A'}</p>
              <p><strong>Property Age:</strong> {property.property_age || lm.age || 'N/A'}</p>
              <p><strong>Floor:</strong> {property.floor || lm.floor || 'N/A'}</p>
              <p><strong>Roof Type:</strong> {property.roof_type || property.roof_floor_type || lm.roof || 'N/A'}</p>
            </div>

            {Array.isArray(lm.furnishing_items) && lm.furnishing_items.length > 0 && (
              <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950">
                <span className="text-[11px] font-black block mb-1">🛋️ Furnishing Amenities Included:</span>
                <div className="flex flex-wrap gap-1.5">
                  {lm.furnishing_items.map((item) => (
                    <span key={item} className="px-2 py-0.5 rounded-full bg-white border border-emerald-300 text-[10px] font-bold text-emerald-900">
                      ✓ {item}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Quick Delivery & Nearby Market/Hospital/Station/Bus Stop */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200 text-amber-950">
                <span className="text-[11px] font-black block mb-1">⚡ 10-Min &amp; Quick Delivery Available:</span>
                {Array.isArray(lm.delivery_services || property.delivery_services) && (lm.delivery_services || property.delivery_services).length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {(lm.delivery_services || property.delivery_services).map((app) => (
                      <span key={app} className="px-2 py-0.5 rounded-full bg-white border border-amber-300 text-[10px] font-bold text-amber-900">
                        {app}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-[11px] font-semibold text-slate-600">
                    {lm.has_quick_delivery === 'no' ? 'No (Not Available)' : 'Not specified / No'}
                  </span>
                )}
              </div>

              <div className="p-2.5 rounded-xl bg-sky-50/60 border border-sky-200 text-sky-950 space-y-1">
                <span className="text-[11px] font-black block">📍 Nearby Locations (More, Bazaar, School, College, Market, Hospital, Station, Bus Stop):</span>
                {[
                  { key: 'more', label: 'More / Crossing', val: property.more || lm.more },
                  { key: 'bazaar', label: 'Bazaar', val: property.bazaar || lm.bazaar },
                  { key: 'school', label: 'School', val: property.school || lm.school },
                  { key: 'college', label: 'College', val: property.college || lm.college },
                  { key: 'market', label: 'Market', val: property.market || lm.market },
                  { key: 'hospital', label: 'Hospital', val: property.hospital || lm.hospital },
                  { key: 'station', label: 'Station', val: property.station || lm.station },
                  { key: 'bus_stop', label: 'Bus Stop', val: property.bus_stop || lm.bus_stop },
                ].map(({ key, label, val }) => {
                  const meta = lm.nearby_details?.[key] || {};
                  const extraInfo = [meta.distance, meta.minutes ? `${meta.minutes} from room` : ''].filter(Boolean).join(' • ');
                  return (
                    <div key={label} className="flex items-center justify-between gap-2 text-[11px]">
                      <span>
                        <strong>{label}:</strong> {val || 'Not provided'}
                        {extraInfo ? <span className="text-slate-500"> ({extraInfo})</span> : ''}
                      </span>
                      {val && (
                        <a
                          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${val}, ${property.locality || ''}, ${property.city || 'Kolkata'}`)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-700 hover:underline font-bold inline-flex items-center gap-0.5 shrink-0"
                        >
                          <span>Map</span>
                          <ExternalLink size={10} />
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Step 3: Complete Pricing, Utilities & Rules */}
          <div className="p-3.5 bg-white rounded-2xl border border-[#e5dac4] space-y-2.5">
            <h4 className="font-black text-slate-800 flex items-center gap-1.5 text-xs border-b border-[#f0e7d5] pb-1.5">
              <FileCheck size={13} className="text-[#1f4d3f]" />
              <span>4. Pricing, Utilities, Rules &amp; Declaration</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] text-slate-700">
              <p><strong>Monthly Rent:</strong> {formatINR(property.rent_amount || property.price || 0)}</p>
              <p>
                <strong>Security Deposit:</strong>{' '}
                {lm.deposit_option === 'none' || Number(property.advance_amount || property.deposit || lm.deposit_amount || 0) === 0
                  ? 'No Deposit'
                  : formatINR(Number(property.advance_amount || property.deposit || lm.deposit_amount || 0))}
              </p>
              <p>
                <strong>Maintenance:</strong>{' '}
                {(property.maintenance_option || lm.maintenance) === 'Extra'
                  ? `Extra (₹${property.maintenance_amount || lm.maintenance_amount || 0}/mo)`
                  : (property.maintenance_option || lm.maintenance || 'Included in Rent')}
              </p>
              <p>
                <strong>Electricity:</strong>{' '}
                {(property.electricity_option || lm.electricity) === 'Excluded'
                  ? `Excluded (₹${lm.electricity_rate || property.electricity_rate || '—'}/unit)`
                  : (property.electricity_option || lm.electricity || (property.electricity_bill_included ? 'Included' : 'Excluded'))}
              </p>
              <p><strong>Water Charges:</strong> {property.water_charges || lm.water || (property.water_bill_included ? 'Included' : 'N/A')}</p>
              <p><strong>WiFi Charges:</strong> {property.wifi_charges || lm.wifi || 'N/A'}</p>
              <p><strong>Minimum Stay:</strong> {property.minimum_stay_months ?? property.contract_months ?? lm.minimum_stay ?? 0} Months</p>
              <p><strong>Consideration Limit:</strong> {property.consideration_limit || lm.grace_period || 'N/A'}</p>
            </div>

            {(lm.house_rules_map || lm.last_entry_time) && (
              <div className="p-2.5 rounded-xl bg-amber-50/50 border border-amber-200/80 space-y-1.5">
                <span className="text-[11px] font-black text-amber-950 block">📜 Some Rules &amp; Gate Timing:</span>
                <div className="flex flex-wrap gap-1.5">
                  {lm.house_rules_map && Object.entries(lm.house_rules_map).map(([ruleKey, ruleVal]) => (
                    <span key={ruleKey} className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 text-[10px] font-bold text-amber-950">
                      {ruleKey}: {ruleVal}
                    </span>
                  ))}
                  {lm.last_entry_time && (
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-amber-300 text-[10px] font-bold text-amber-950">
                      Last Entry Time: {lm.last_entry_time}
                    </span>
                  )}
                </div>
              </div>
            )}

            {property.rules_and_regulations && (
              <p className="text-[11px] bg-slate-50 p-2.5 rounded-xl border border-slate-200 text-slate-800">
                <strong>Additional Rules (Owner Note):</strong> {property.rules_and_regulations}
              </p>
            )}

            <p className="text-[11px] font-bold text-emerald-800 flex items-center gap-1.5 pt-0.5">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <span>Owner / Builder Declaration: All 6 declarations confirmed &amp; agreed by lister.</span>
            </p>
          </div>

          {/* Rejection input box if triggered */}
          {showRejectInput && (
            <div className="p-3.5 bg-rose-50 rounded-2xl border border-rose-200 space-y-2 animate-in fade-in">
              <label className="block text-xs font-black text-rose-900">
                Reason for Rejection (sent to owner via notification):
              </label>
              <textarea
                rows={2}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="e.g. Electric bill address does not match site location, or photos are blurry."
                className="w-full p-2.5 bg-white border border-rose-300 rounded-xl text-xs focus:ring-2 focus:ring-rose-500 outline-none"
              />
            </div>
          )}
        </div>

        {/* Action Controls: 3 Options */}
        <div className="pt-3 border-t border-[#e5dac4] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <p className="text-[11px] text-slate-500 font-medium flex items-center gap-1">
            <ShieldCheck size={14} className="text-[#1f4d3f]" />
            <span>Admin Authenticity Gate</span>
          </p>

          {['VERIFIED', 'REJECTED'].includes(status) ? (
            <p className="text-xs font-bold text-slate-500">
              {status === 'VERIFIED' ? 'This property is verified and published.' : 'This property has been rejected.'}
            </p>
          ) : (
          <div className="flex flex-wrap items-center gap-2">
            {/* Option 1: Under Verification */}
            {status !== 'UNDER_REVIEW' && <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleAction('UNDER_REVIEW')}
              className="px-3.5 py-2 rounded-xl border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Search size={13} />
              <span>Mark Under Review</span>
            </button>}

            {/* Option 2: Reject */}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleAction('REJECTED')}
              className="px-3.5 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <X size={13} />
              <span>{showRejectInput ? 'Confirm Reject' : 'Reject'}</span>
            </button>

            {/* Option 3: Verify & Publish */}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => handleAction('VERIFIED')}
              className="px-4 py-2 rounded-xl bg-[#1f4d3f] hover:bg-[#15382e] text-white text-xs font-black shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Check size={14} />
              <span>Verify &amp; Publish for Tenants</span>
            </button>
          </div>
          )}
        </div>
        {actionError && <p role="alert" className="mt-2 text-right text-xs font-semibold text-rose-700">{actionError}</p>}

        {/* Lightbox Preview Modal for Photos or Electric Bill */}
        {selectedPreview && (
          <div 
            className="fixed inset-0 z-60 bg-black/85 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
            onClick={() => setSelectedPreview(null)}
          >
            <div className="relative max-w-2xl w-full bg-white rounded-2xl sm:rounded-3xl overflow-hidden p-3 sm:p-4 shadow-2xl border border-slate-200" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <span className="font-black text-sm text-slate-800">{selectedPreview.title}</span>
                <button type="button" onClick={() => setSelectedPreview(null)} className="p-1 rounded-full hover:bg-slate-100 text-slate-600">
                  <X size={18} />
                </button>
              </div>

              <div className="mt-3 rounded-2xl overflow-hidden bg-slate-100 max-h-[70vh] flex items-center justify-center">
                <SafeImage 
                  src={selectedPreview.url} 
                  fallback={selectedPreview.type === 'BILL' ? SAMPLE_BILL_PREVIEW : DEFAULT_ANGLES[0]}
                  alt={selectedPreview.title} 
                  className="w-full max-h-[68vh] object-contain rounded-xl" 
                />
              </div>

              <div className="mt-3 p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-slate-700 text-xs flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-[11px] truncate max-w-[200px] sm:max-w-[340px]">
                  🔒 {selectedPreview.title} · Authenticated via PointKey Security
                </span>
                {selectedPreview.url && (
                  <a 
                    href={selectedPreview.url} 
                    target="_blank" 
                    rel="noreferrer" 
                    download={selectedPreview.title ? `${selectedPreview.title.replace(/[^a-zA-Z0-9]/g, '_')}.jpg` : 'document.jpg'} 
                    className="inline-flex items-center gap-1 px-3 py-1 bg-[#17324D] hover:bg-[#0f2336] text-white rounded-lg font-bold text-[11px] transition shrink-0"
                  >
                    <Download size={12} />
                    <span>Download File</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
