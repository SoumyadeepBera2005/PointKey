import { useState, useRef, useEffect } from 'react';
import { 
  X, 
  MapPin, 
  Upload, 
  Camera, 
  Video, 
  FileText, 
  CheckCircle2, 
  AlertTriangle, 
  ShieldAlert, 
  ArrowRight, 
  ArrowLeft, 
  Check, 
  Phone, 
  Mail, 
  Home, 
  Building, 
  Trash2, 
  Navigation,
  Zap,
  Eye,
  ShieldCheck,
  FileCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { publishRealtime } from '../../services/realtimeSync';
import { compressImageToDataUrl, storeMediaBlob } from '../../utils/mediaStorage';

function FieldInfoTip({ text, example }) {
  return (
    <span className="relative inline-flex items-center group ml-1.5 align-middle">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Field info and example"
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#1f4d3f]/10 text-[#1f4d3f] border border-[#1f4d3f]/25 text-[10px] font-black leading-none cursor-help transition hover:bg-[#1f4d3f] hover:text-white"
      >
        i
      </button>
      <span
        role="tooltip"
        className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-all duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-2 z-[90] w-60 rounded-xl bg-[#0b2545] text-white p-2.5 shadow-xl text-left text-[11px] font-medium leading-relaxed"
      >
        <span className="block font-bold text-[#FF9A1F] mb-0.5">What to enter:</span>
        <span className="block text-white/95">{text}</span>
        {example && (
          <span className="mt-1 block rounded-lg bg-white/10 px-2 py-1 text-[10px] text-emerald-200 font-semibold">
            Example: {example}
          </span>
        )}
      </span>
    </span>
  );
}

export default function PostPropertyModal({ isOpen, onClose }) {
  const { user, refreshUser, openAuthModal } = useAuth();
  const formContainerRef = useRef(null);

  // Authentication Guard: Disallow viewing/submitting Post Property without login/signup
  useEffect(() => {
    if (isOpen && !user) {
      onClose();
      openAuthModal?.('input', 'owner', 'Please log in or sign up to post a property for free.');
    }
  }, [isOpen, user, onClose, openAuthModal]);

  // Active step: 1 | 2 | 3
  const [currentStep, setCurrentStep] = useState(1);

  // ==========================================
  // STEP 1: LOCATION & PROPERTY DETAILS
  // ==========================================
  // 1. Property Type: Room | PG | Flat | Mess
  const [propertyType, setPropertyType] = useState('Flat');

  // 2. Gender Specification: Male/Boy | Female/Girl | None (Family)
  const [genderSpec, setGenderSpec] = useState('None (Family)');

  // 3. Property Title
  const [propertyTitle, setPropertyTitle] = useState('');

  // 4. Location (Automatically / Live GPS - empty until user clicks Current Location or types)
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [pincode, setPincode] = useState('');
  const [liveLocation, setLiveLocation] = useState(null); // { lat, lng, accuracy, address, timestamp }
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');

  // 5. Address (Manually Enter)
  const [houseFlatNo, setHouseFlatNo] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [streetRoad, setStreetRoad] = useState('');
  const [locality, setLocality] = useState('');
  const [landmark, setLandmark] = useState('');
  const [extraNearbyLocations, setExtraNearbyLocations] = useState([]);
  const [nearbyInput, setNearbyInput] = useState('');
  const [hasQuickDelivery, setHasQuickDelivery] = useState('no');
  const [deliveryServices, setDeliveryServices] = useState([]);
  const [nearbyMore, setNearbyMore] = useState('');
  const [nearbyBazaar, setNearbyBazaar] = useState('');
  const [nearbySchool, setNearbySchool] = useState('');
  const [nearbyCollege, setNearbyCollege] = useState('');
  const [nearbyMarket, setNearbyMarket] = useState('');
  const [nearbyHospital, setNearbyHospital] = useState('');
  const [nearbyStation, setNearbyStation] = useState('');
  const [nearbyBusStop, setNearbyBusStop] = useState('');
  const [nearbyDistances, setNearbyDistances] = useState({});
  const updateNearbyDistance = (key, field, value) => {
    setNearbyDistances((prev) => ({
      ...prev,
      [key]: { ...(prev[key] || {}), [field]: value },
    }));
  };
  const [sharedMembersCount, setSharedMembersCount] = useState('2');

  // 6. Property Area
  const [propertyArea, setPropertyArea] = useState('450');

  // 7. Property Age: New Construction | 0–5 years | 5–10 years | 10–20 years | 20+ years
  const [propertyAge, setPropertyAge] = useState('0–5 years');

  // 8. Floor: Ground Floor | 1st | 2nd | 3rd | 4+
  const [floorLevel, setFloorLevel] = useState('2nd');
  const [customFloorNumber, setCustomFloorNumber] = useState('');

  // 9. Roof Types: RCC / Concrete Roof | Asbestos Roof | Tin / Corrugated Sheet | Tile Roof
  const [roofType, setRoofType] = useState('RCC / Concrete Roof');

  // 10. Rules & Regulations (blank by default so only owner-entered rules show)
  const [rulesAndRegulations, setRulesAndRegulations] = useState('');

  // --- Type-Specific Conditional Fields (Step 1) ---
  // When Room
  const [roomOccupancy, setRoomOccupancy] = useState('Single Room + Attached Bathroom + Private Kitchen');
  // When Flat
  const [flatConfig, setFlatConfig] = useState('2 BHK');
  // When PG
  const [pgType, setPgType] = useState('Students & Working Bachelors PG');
  const [pgOccupancy, setPgOccupancy] = useState('Single Room + Attached Bathroom');
  const [pgFoodPlan, setPgFoodPlan] = useState('Breakfast + Lunch + Dinner Included');
  // When Mess
  const [messType, setMessType] = useState('Students & Working Bachelors Mess');
  const [messOccupancy, setMessOccupancy] = useState('Single Room + Attached Bathroom');
  const [messFoodPlan, setMessFoodPlan] = useState('Breakfast + Lunch + Dinner Excluded');

  // Furnishing (for all types: Unfurnished | Semi-furnished | Fully furnished)
  const [furnishing, setFurnishing] = useState('Semi-furnished');

  // Lister Type (Owner vs Builder)
  const [listerType, setListerType] = useState('Owner');

  // ==========================================
  // STEP 2: OWNER / LISTER DETAILS (NEW STEP)
  // ==========================================
  const [ownerFullName, setOwnerFullName] = useState(user?.name || user?.full_name || '');
  const [ownerRole, setOwnerRole] = useState('Owner');
  const [ownerPhone, setOwnerPhone] = useState(user?.phone || '');
  const [ownerWhatsapp, setOwnerWhatsapp] = useState(user?.phone || '');
  const [sameAsPhone, setSameAsPhone] = useState(true);
  const [ownerEmail, setOwnerEmail] = useState(user?.email || '');
  const [ownerAltPhone, setOwnerAltPhone] = useState('');
  const [ownerCityAddress, setOwnerCityAddress] = useState(locality || 'Kolkata');
  const [contactTimePreference, setContactTimePreference] = useState('Any Time (9 AM – 9 PM)');

  // Sync owner info from user context when user loads
  useEffect(() => {
    if (user) {
      if (!ownerFullName) setOwnerFullName(user?.name || user?.full_name || '');
      if (!ownerPhone) {
        setOwnerPhone(user?.phone || '');
        if (sameAsPhone) setOwnerWhatsapp(user?.phone || '');
      }
      if (!ownerEmail) setOwnerEmail(user?.email || '');
    }
  }, [user]);

  // Keep owner role in sync with listerType
  useEffect(() => {
    setOwnerRole(listerType);
  }, [listerType]);

  // ==========================================
  // STEP 3: RENTAL DETAILS
  // ==========================================
  // 1. Monthly Rent
  const [monthlyRent, setMonthlyRent] = useState('');

  // 2. Security Deposit (Advance)
  const [depositOption, setDepositOption] = useState('amount'); // 'amount' | 'none'
  const [depositAmount, setDepositAmount] = useState('');

  // 3. Maintenance: Included in Rent | Extra
  const [maintenanceOption, setMaintenanceOption] = useState('Included in Rent');
  const [extraMaintenanceAmount, setExtraMaintenanceAmount] = useState('');

  // 4. Electricity: Included | Excluded (₹8 per unit & Monthly Pay)
  const [electricityOption, setElectricityOption] = useState('Excluded');
  const [electricityUnitRate, setElectricityUnitRate] = useState('8');

  // 5. Water Charges: Included | Excluded (Depending on Headcount/Roommates)
  const [waterOption, setWaterOption] = useState('Included');

  // 6. WiFi Charges: Included | Excluded (Depending on Headcount/Roommates)
  const [wifiOption, setWifiOption] = useState('Included');

  // 7. Minimum Stay (Months) - 0 = no minimum stay
  const [minimumStayMonths, setMinimumStayMonths] = useState('6');

  // 8. Consideration Limit (Due Rent Payment Grace Period in Months)
  const [dueGraceLimit, setDueGraceLimit] = useState('1');

  // Additional Doc Fields (Furnishing items, Other rooms, Parking, Notice, House Rules, YouTube)
  const [furnishingItems, setFurnishingItems] = useState([]);
  const [customFurnishingInput, setCustomFurnishingInput] = useState('');
  const [customFurnishingList, setCustomFurnishingList] = useState([]);
  const [otherRooms, setOtherRooms] = useState([]);
  const [coveredParking, setCoveredParking] = useState(0);
  const [openParking, setOpenParking] = useState(0);
  const [availableFrom, setAvailableFrom] = useState('');
  const [noticeMonths, setNoticeMonths] = useState('1 month');
  const [earlyLeavingCharges, setEarlyLeavingCharges] = useState('None');
  const [houseRulesMap, setHouseRulesMap] = useState({
    pets: 'No',
    visitors: 'Yes',
    smoking: 'No',
    alcohol: 'No',
    party: 'No',
  });
  const [lastEntryTime, setLastEntryTime] = useState('10:30 PM');
  const [youtubeLink, setYoutubeLink] = useState('');

  // ==========================================
  // STEP 3: PHOTOS & DOCUMENTS UPLOAD
  // ==========================================
  // 5 Photos Slots:
  // 1) Bedroom, 2) Bathroom, 3) Kitchen, 4) Balcony/Living Dining, 5) Outside of House
  const [photoBedroom, setPhotoBedroom] = useState(null);
  const [photoBathroom, setPhotoBathroom] = useState(null);
  const [photoKitchen, setPhotoKitchen] = useState(null);
  const [photoLiving, setPhotoLiving] = useState(null);
  const [photoOutside, setPhotoOutside] = useState(null);

  // Video Upload (Max 100MB)
  const [videoFile, setVideoFile] = useState(null);
  const [videoError, setVideoError] = useState('');

  // Ownership Document
  const [ownershipDocType, setOwnershipDocType] = useState('Registered Sale Deed');
  const [ownershipDoc, setOwnershipDoc] = useState(null); // { name, size, dataUrl }

  // Supporting Documents
  const [electricityBill, setElectricityBill] = useState(null); // { name, size, dataUrl }
  const [taxReceipt, setTaxReceipt] = useState(null); // { name, size, dataUrl }

  // ID Proof
  const [idProofType, setIdProofType] = useState('Aadhar Card');
  const [idProof, setIdProof] = useState(null); // { name, size, dataUrl }

  // 7 Declarations (6 items + master agreement)
  const [declAccurate, setDeclAccurate] = useState(false);
  const [declPermission, setDeclPermission] = useState(false);
  const [declVerificationDocs, setDeclVerificationDocs] = useState(false);
  const [declGenuineMedia, setDeclGenuineMedia] = useState(false);
  const [declUpdateRemoved, setDeclUpdateRemoved] = useState(false);
  const [declTerms, setDeclTerms] = useState(false);
  const [declAllAgreed, setDeclAllAgreed] = useState(false);
  const videoUploadPromiseRef = useRef(null);
  const mediaUploadPromisesRef = useRef({});

  const startBackgroundUpload = (key, file) => {
    if (!key || !file) return;
    const formData = new FormData();
    formData.append('file', file, file.name);
    mediaUploadPromisesRef.current[key] = api
      .post('/upload', formData, { timeout: 60000 })
      .then((res) => res.data?.relativeUrl || res.data?.url || null)
      .catch(() => null);
  };

  // Submission State
  const [stepErrors, setStepErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [createdProperty, setCreatedProperty] = useState(null);
  const [showSubmittedSummary, setShowSubmittedSummary] = useState(false);

  // Live Property Score (0% - 100%) — reaches 100% when all essential (*) fields are filled
  const propertyScore = (() => {
    let score = 0;
    if (ownerFullName.trim() && ownerPhone.replace(/\D/g, '').length >= 10 && ownerEmail.trim().includes('@')) score += 15;
    if (propertyTitle.trim()) score += 10;
    if (houseFlatNo.trim() && buildingName.trim() && streetRoad.trim() && locality.trim() && landmark.trim()) score += 10;
    if (city.trim() && state.trim() && pincode.trim()) score += 10;
    if (propertyArea && Number(propertyArea) > 0) score += 10;
    if (monthlyRent && Number(monthlyRent) > 0 && (furnishing === 'Unfurnished' || furnishingItems.length > 0)) score += 10;
    if (photoBedroom && photoBathroom && photoKitchen && photoOutside) score += 15;
    if (videoFile) score += 10;
    if (taxReceipt && electricityBill && idProof) score += 10;
    return Math.min(100, score);
  })();

  // This modal remains mounted while closed. Clear the previous success state
  // whenever the user opens it again to start another listing.
  useEffect(() => {
    if (!isOpen) return;
    setSubmitted(false);
    setCreatedProperty(null);
    setShowSubmittedSummary(false);
    setCurrentStep(1);
  }, [isOpen]);

  if (!isOpen || !user) return null;

  const summarySource = createdProperty || {};
  const summaryExtras = summarySource.nearby_landmarks && typeof summarySource.nearby_landmarks === 'object'
    ? summarySource.nearby_landmarks
    : {};
  const submittedSummaryRows = [
    ['Property', summarySource.title || propertyTitle],
    ['Type & configuration', [summarySource.property_type || propertyType, summarySource.sub_type || (propertyType === 'Flat' ? flatConfig : propertyType === 'Room' ? roomOccupancy : propertyType === 'PG' ? `${pgType} · ${pgOccupancy}` : `${messType} · ${messOccupancy}`)].filter(Boolean).join(' · ')],
    ['Monthly rent', summarySource.rent_amount ? `₹${Number(summarySource.rent_amount).toLocaleString('en-IN')} / month` : monthlyRent ? `₹${Number(monthlyRent).toLocaleString('en-IN')} / month` : ''],
    ['Security deposit', summarySource.advance_amount ? `₹${Number(summarySource.advance_amount).toLocaleString('en-IN')}` : depositOption === 'none' ? 'No deposit' : depositAmount ? `₹${Number(depositAmount).toLocaleString('en-IN')}` : ''],
    ['Location', [summarySource.locality || locality, summarySource.city || city, summarySource.state || state, summarySource.pincode || pincode].filter(Boolean).join(', ')],
    ['Address', summarySource.exact_address || [houseFlatNo, buildingName, streetRoad, landmark && `Near ${landmark}`].filter(Boolean).join(', ')],
    ['Area & floor', [summarySource.size_sqft || propertyArea, 'sq ft', summarySource.floor || floorLevel].filter(Boolean).join(' · ')],
    ['Furnishing', summarySource.furnishing_status || summarySource.furnishing || furnishing],
    ['Gender preference', summarySource.gender_specification || genderSpec],
    ['Property age & roof', [summarySource.property_age || summaryExtras.age || propertyAge, summarySource.roof_floor_type || summarySource.roof_type || summaryExtras.roof || roofType].filter(Boolean).join(' · ')],
    ['Availability', summaryExtras.available_from || availableFrom],
    ['Contract duration', `${summarySource.contract_months || minimumStayMonths} months`],
    ['Maintenance & notice', [summarySource.maintenance_option || summaryExtras.maintenance || maintenanceOption, summaryExtras.notice_months || noticeMonths].filter(Boolean).join(' · ')],
    ['Utilities', [`Water: ${summarySource.water_charges || waterOption}`, `Wi-Fi: ${summarySource.wifi_charges || wifiOption}`, `Electricity: ${summarySource.electricity_option || electricityOption}`].join(' · ')],
    ['Furnishing items', (Array.isArray(summaryExtras.furnishing_items) ? summaryExtras.furnishing_items : furnishingItems).join(', ')],
    ['Parking', [`Covered: ${summaryExtras.covered_parking ?? coveredParking}`, `Open: ${summaryExtras.open_parking ?? openParking}`].join(' · ')],
    ['Last entry time', summaryExtras.last_entry_time || lastEntryTime],
    ['Owner contact', [summarySource.owner_name || ownerFullName, summarySource.owner_phone || ownerPhone, summarySource.owner_email || ownerEmail].filter(Boolean).join(' · ')],
    ['House rules', summarySource.rules_and_regulations || rulesAndRegulations],
  ].filter(([, value]) => value && value !== 'Not Included');

  // ==========================================
  // GPS LOCATION FETCHER
  // ==========================================
  function fetchLiveLocation() {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }

    setIsFetchingLocation(true);
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        const lat = Number(latitude.toFixed(6));
        const lng = Number(longitude.toFixed(6));

        let resolvedLocality = locality || 'Rajpur Sonarpur';
        let resolvedCity = city || 'Kolkata';
        let resolvedState = state || 'West Bengal';
        let resolvedPincode = pincode || '700149';

        try {
          const res = await fetch(
            `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=en`
          );
          if (res.ok) {
            const data = await res.json();
            if (data.locality || data.city) {
              resolvedLocality = data.locality || data.city || resolvedLocality;
              resolvedCity = data.city || data.principalSubdivision || resolvedCity;
              resolvedState = data.principalSubdivision || resolvedState;
              resolvedPincode = data.postcode || resolvedPincode;

              setLocality(resolvedLocality);
              setCity(resolvedCity);
              setState(resolvedState);
              setPincode(resolvedPincode);
            }
          }
        } catch {}

        setLiveLocation({
          lat,
          lng,
          accuracy: Math.round(accuracy),
          address: `${resolvedLocality}, ${resolvedCity}, ${resolvedState} - ${resolvedPincode}`,
          timestamp: new Date().toLocaleTimeString(),
        });

        setIsFetchingLocation(false);
      },
      (err) => {
        setIsFetchingLocation(false);
        if (err.code === 1) {
          setLocationError('GPS permission denied. Please allow location access to verify pin.');
        } else if (err.code === 2) {
          setLocationError('Device location is OFF. Please enable GPS.');
        } else {
          setLocationError('Location timed out. Please click to retry.');
        }
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  // Image compressor helper + background upload
  const handlePhotoSelect = async (e, setPhotoState, label, uploadKey) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadKey) startBackgroundUpload(uploadKey, file);
    try {
      const dataUrl = await compressImageToDataUrl(file, 1024, 0.72);
      setPhotoState({
        file,
        name: file.name,
        sizeKB: Math.round(file.size / 1024),
        dataUrl,
        label,
      });
      setStepErrors((prev) => ({ ...prev, photos: '' }));
    } catch {
      alert('Unable to process this image. Please choose another JPG/PNG file.');
    }
  };

  // Document file helper + background upload
  const handleDocSelect = async (e, setDocState, uploadKey) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert('File size exceeds 15MB limit. Please upload a smaller document.');
      return;
    }

    if (uploadKey) startBackgroundUpload(uploadKey, file);

    if (file.type && file.type.startsWith('image/')) {
      try {
        const dataUrl = await compressImageToDataUrl(file, 1280, 0.78);
        setDocState({
          file,
          name: file.name,
          sizeKB: Math.round(file.size / 1024),
          dataUrl,
        });
        return;
      } catch {
        // fallback to FileReader below
      }
    }

    const reader = new FileReader();
    reader.onload = () => {
      setDocState({
        file,
        name: file.name,
        sizeKB: Math.round(file.size / 1024),
        dataUrl: reader.result,
      });
    };
    reader.readAsDataURL(file);
  };

  // Video handler
  const handleVideoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const sizeMB = (file.size / (1024 * 1024)).toFixed(1);
    if (file.size > 100 * 1024 * 1024) {
      setVideoError(`Video file size is ${sizeMB} MB. Please upload a video under 100MB.`);
      return;
    }

    setVideoError('');
    const previewUrl = URL.createObjectURL(file);
    setVideoFile({
      file,
      name: file.name,
      sizeMB,
      preview: previewUrl,
    });

    // Start background upload immediately so clicking Submit finishes fast
    const formData = new FormData();
    formData.append('file', file, file.name);
    videoUploadPromiseRef.current = api
      .post('/upload', formData, { timeout: 120000 })
      .then((res) => res.data?.relativeUrl || res.data?.url || null)
      .catch(() => null);
  };

  // Step 2 (Property Details) validation
  const isSharedOccupancySelected = () => {
    const occ = propertyType === 'Room' ? roomOccupancy : propertyType === 'PG' ? pgOccupancy : propertyType === 'Mess' ? messOccupancy : '';
    return /sharing|double|triple/i.test(occ);
  };

  const validateStep1 = () => {
    const errors = {};
    if (!propertyTitle.trim()) {
      errors.propertyTitle = 'Property title is required (e.g. Mukherjee PG, Uttam Bhavan).';
    }
    if (isSharedOccupancySelected() && (!sharedMembersCount || Number(sharedMembersCount) <= 0)) {
      errors.sharedMembersCount = 'Please enter how many members are in this shared room.';
    }
    if (!houseFlatNo.trim()) {
      errors.houseFlatNo = 'House / Flat / Room No. is required.';
    }
    if (!buildingName.trim()) {
      errors.buildingName = 'Building / Apartment Name is required.';
    }
    if (!streetRoad.trim()) {
      errors.streetRoad = 'Street / Road / Lane is required.';
    }
    if (!locality.trim()) {
      errors.locality = 'Locality / Area Name is required.';
    }
    if (!landmark.trim()) {
      errors.landmark = 'Nearby Landmark is required.';
    }
    if (!city.trim()) {
      errors.city = 'City is required.';
    }
    if (!state.trim()) {
      errors.state = 'State is required.';
    }
    if (!pincode.trim()) {
      errors.pincode = 'Pincode is required.';
    }
    if (!propertyArea || Number(propertyArea) <= 0) {
      errors.propertyArea = 'Please enter approximate property area in sq ft.';
    }
    if (floorLevel === '4+' && (!customFloorNumber || Number(customFloorNumber) < 4)) {
      errors.customFloorNumber = 'Please enter the floor number (4 or higher).';
    }
    setStepErrors(errors);
    if (Object.keys(errors).length > 0) {
      formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return Object.keys(errors).length === 0;
  };

  // Step 2 validation (Owner Details)
  const validateStep2 = () => {
    const errors = {};
    if (!ownerFullName.trim()) {
      errors.ownerFullName = 'Owner / Lister full name is required.';
    }
    const cleanPhone = ownerPhone.replace(/\D/g, '');
    if (!cleanPhone || cleanPhone.length < 10) {
      errors.ownerPhone = 'Valid 10-digit primary mobile number is required.';
    }
    if (!sameAsPhone) {
      const cleanWhatsapp = ownerWhatsapp.replace(/\D/g, '');
      if (!cleanWhatsapp || cleanWhatsapp.length < 10) {
        errors.ownerWhatsapp = 'Valid 10-digit WhatsApp number is required.';
      }
    }
    if (!ownerEmail.trim() || !ownerEmail.includes('@')) {
      errors.ownerEmail = 'Valid email address is required for tenant updates.';
    }
    setStepErrors(errors);
    if (Object.keys(errors).length > 0) {
      formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return Object.keys(errors).length === 0;
  };

  // Step 3 validation (Pricing & Rules - all fields required)
  const validateStep3 = () => {
    const errors = {};
    if (!monthlyRent || Number(monthlyRent) <= 0) {
      errors.monthlyRent = 'Monthly rent amount is required.';
    }
    if (!depositOption) {
      errors.depositAmount = 'Please choose Security Deposit option.';
    } else if (depositOption === 'amount' && (depositAmount === '' || Number(depositAmount) <= 0)) {
      errors.depositAmount = 'Please enter security deposit amount or choose "No Deposit".';
    }
    if (!maintenanceOption) {
      errors.maintenance = 'Please select Maintenance Charges option.';
    } else if (maintenanceOption === 'Extra' && (extraMaintenanceAmount === '' || Number(extraMaintenanceAmount) <= 0)) {
      errors.maintenance = 'Please enter extra maintenance ₹/month.';
    }
    if (!electricityOption) {
      errors.electricity = 'Please select Electricity option.';
    } else if (electricityOption === 'Excluded' && (electricityUnitRate === '' || Number(electricityUnitRate) <= 0)) {
      errors.electricity = 'Please enter electricity ₹ per unit.';
    }
    if (!waterOption) {
      errors.water = 'Please select Water Charges option.';
    }
    if (!wifiOption) {
      errors.wifi = 'Please select WiFi Charges option.';
    }
    if (minimumStayMonths === '' || Number(minimumStayMonths) < 0) {
      errors.minimumStay = 'Minimum stay (in months) is required (enter 0 if none).';
    }
    if (dueGraceLimit === '' || Number(dueGraceLimit) < 0) {
      errors.dueGraceLimit = 'Consideration Limit (in months) is required (enter 0 if none).';
    }
    if ((furnishing === 'Semi-furnished' || furnishing === 'Fully furnished') && furnishingItems.length === 0) {
      errors.furnishingItems = 'Please select or add at least 1 furnishing amenity.';
    }
    if (!houseRulesMap.pets || !houseRulesMap.visitors || !houseRulesMap.smoking || !houseRulesMap.alcohol || !houseRulesMap.party || !lastEntryTime) {
      errors.someRules = 'Please complete all options in Some Rules.';
    }
    setStepErrors(errors);
    if (Object.keys(errors).length > 0) {
      formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
    return Object.keys(errors).length === 0;
  };

  // Step 4 validation - ALL fields & uploads are mandatory
  const validateStep4 = () => {
    const errors = {};

    // 1. 4 mandatory photos (Balcony / Living is optional)
    if (!photoBedroom) errors.photoBedroom = 'Bedroom photo is required.';
    if (!photoBathroom) errors.photoBathroom = 'Bathroom photo is required.';
    if (!photoKitchen) errors.photoKitchen = 'Kitchen photo is required.';
    if (!photoOutside) errors.photoOutside = 'Outside of House photo is required.';

    if (!photoBedroom || !photoBathroom || !photoKitchen || !photoOutside) {
      errors.photos = 'Bedroom, Bathroom, Kitchen & Outside of House photos are required (Balcony / Living is optional).';
    }

    // 2. Video is mandatory
    if (!videoFile) {
      errors.video = 'Property walkthrough video is required (up to 100MB).';
    }

    // 3. Electricity bill is mandatory
    if (!electricityBill) {
      errors.electricityBill = 'Previous month electricity bill is required.';
    }

    // 4. Tax receipt is mandatory
    if (!taxReceipt) {
      errors.taxReceipt = 'Property tax receipt is required.';
    }

    // 5. ID Proof is mandatory
    if (!idProof) {
      errors.idProof = 'Owner / Builder ID proof (Aadhar / Voter) is required.';
    }

    // 6. All declarations + master confirmation are mandatory
    if (
      !declAccurate ||
      !declPermission ||
      !declVerificationDocs ||
      !declGenuineMedia ||
      !declUpdateRemoved ||
      !declTerms ||
      !declAllAgreed
    ) {
      errors.declaration = 'Please check all declarations and confirm the final agreement.';
    }

    setStepErrors(errors);

    if (Object.keys(errors).length > 0) {
      const missingList = [];
      if (!photoBedroom) missingList.push('1. Bedroom Photo');
      if (!photoBathroom) missingList.push('2. Bathroom Photo');
      if (!photoKitchen) missingList.push('3. Kitchen Photo');
      if (!photoOutside) missingList.push('4. Outside of House Photo');
      if (!videoFile) missingList.push('5. Full Property Video');
      if (!taxReceipt) missingList.push('6. Property Tax Receipt');
      if (!electricityBill) missingList.push('7. Electricity Bill Receipt');
      if (!idProof) missingList.push('8. ID Proof (Aadhar / Voter)');
      if (
        !declAccurate ||
        !declPermission ||
        !declVerificationDocs ||
        !declGenuineMedia ||
        !declUpdateRemoved ||
        !declTerms ||
        !declAllAgreed
      ) {
        missingList.push('9. Owner / Builder Declarations');
      }

      alert(`⚠️ Please upload all required fields before submitting. Missing:\n\n${missingList.join('\n')}`);
      formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }

    return Object.keys(errors).length === 0;
  };

  // Move between steps
  const handleNext = () => {
    if (currentStep === 1) {
      if (validateStep2()) {
        setCurrentStep(2);
        formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (currentStep === 2) {
      if (validateStep1()) {
        setCurrentStep(3);
        formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (currentStep === 3) {
      if (validateStep3()) {
        setCurrentStep(4);
        formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  };

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
      formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // ==========================================
  // FINAL SUBMISSION HANDLER
  // ==========================================
  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!validateStep4()) return;

    setIsSubmitting(true);

    const rentNum = Number(monthlyRent);
    const depositNum = depositOption === 'none' ? 0 : Number(depositAmount || rentNum * 2);

    // Format full exact address
    const allNearbySpots = [landmark.trim(), ...extraNearbyLocations].filter(Boolean);
    const fullAddress = [
      houseFlatNo && `House/Room: ${houseFlatNo.trim()}`,
      buildingName && buildingName.trim(),
      streetRoad && streetRoad.trim(),
      locality.trim(),
      landmark && `Near ${landmark.trim()}`,
      extraNearbyLocations.length ? `Nearby: ${extraNearbyLocations.join(', ')}` : '',
      `${city.trim()}, ${state.trim()} - ${pincode.trim()}`
    ].filter(Boolean).join(', ');

    // Compile Type-Specific Details
    let typeConfigDetail = '';
    let foodPlanDetail = 'Not Included';

    if (propertyType === 'Room') {
      typeConfigDetail = roomOccupancy;
    } else if (propertyType === 'Flat') {
      typeConfigDetail = flatConfig;
    } else if (propertyType === 'PG') {
      typeConfigDetail = `${pgType} • ${pgOccupancy}`;
      foodPlanDetail = pgFoodPlan;
    } else if (propertyType === 'Mess') {
      typeConfigDetail = `${messType} • ${messOccupancy}`;
      foodPlanDetail = messFoodPlan;
    }

    // Resolve all background media/doc uploads in parallel so POST /properties stays tiny & fast
    const resolveUploadedUrl = async (key, fallbackDataUrl) => {
      try {
        const p = mediaUploadPromisesRef.current[key];
        if (p) {
          const uploaded = await p;
          if (uploaded) return uploaded;
        }
      } catch {}
      return fallbackDataUrl || null;
    };

    const [
      bedroomUrl,
      bathroomUrl,
      kitchenUrl,
      livingUrl,
      outsideUrl,
      taxReceiptUrl,
      electricityBillUrl,
      idProofUrl,
      ownershipDocUrl,
    ] = await Promise.all([
      photoBedroom ? resolveUploadedUrl('photoBedroom', photoBedroom.dataUrl) : Promise.resolve(null),
      photoBathroom ? resolveUploadedUrl('photoBathroom', photoBathroom.dataUrl) : Promise.resolve(null),
      photoKitchen ? resolveUploadedUrl('photoKitchen', photoKitchen.dataUrl) : Promise.resolve(null),
      photoLiving ? resolveUploadedUrl('photoLiving', photoLiving.dataUrl) : Promise.resolve(null),
      photoOutside ? resolveUploadedUrl('photoOutside', photoOutside.dataUrl) : Promise.resolve(null),
      taxReceipt ? resolveUploadedUrl('taxReceipt', taxReceipt.dataUrl) : Promise.resolve(null),
      electricityBill ? resolveUploadedUrl('electricityBill', electricityBill.dataUrl) : Promise.resolve(null),
      idProof ? resolveUploadedUrl('idProof', idProof.dataUrl) : Promise.resolve(null),
      ownershipDoc ? resolveUploadedUrl('ownershipDoc', ownershipDoc.dataUrl) : Promise.resolve(null),
    ]);

    // Compile all 5 photos
    const compiledPhotos = [
      photoBedroom && { label: 'Bedroom', name: photoBedroom.name, url: bedroomUrl, preview: bedroomUrl },
      photoBathroom && { label: 'Bathroom', name: photoBathroom.name, url: bathroomUrl, preview: bathroomUrl },
      photoKitchen && { label: 'Kitchen', name: photoKitchen.name, url: kitchenUrl, preview: kitchenUrl },
      photoLiving && { label: 'Balcony / Living Dining', name: photoLiving.name, url: livingUrl, preview: livingUrl },
      photoOutside && { label: 'Outside of House', name: photoOutside.name, url: outsideUrl, preview: outsideUrl },
    ].filter(Boolean);

    // Fallback cover url
    const coverUrl = compiledPhotos[0]?.url || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=90';

    // Property Code Generator
    const prefix = propertyType === 'Flat' ? 'F' : propertyType === 'PG' ? 'PG' : propertyType === 'Mess' ? 'M' : 'R';
    const randomSuffix = Math.floor(10 + Math.random() * 90);
    const generatedCode = `${prefix}${randomSuffix}`;
    const generatedId = `prop-${Date.now()}`;

    // A blob: URL only exists in the owner's current browser session. Upload the
    // actual file so admins and tenants can stream it from the backend later.
    let uploadedVideoUrl = null;
    if (videoFile?.file) {
      try {
        if (videoUploadPromiseRef.current) {
          uploadedVideoUrl = await videoUploadPromiseRef.current;
        }
        if (!uploadedVideoUrl) {
          const formData = new FormData();
          formData.append('file', videoFile.file, videoFile.name);
          const uploadResponse = await api.post('/upload', formData, { timeout: 120000 });
          uploadedVideoUrl = uploadResponse.data?.relativeUrl || uploadResponse.data?.url;
        }
        if (!uploadedVideoUrl) throw new Error('The server did not return a video URL.');
      } catch (err) {
        setVideoError(`Video upload failed: ${err.response?.data?.message || err.message || 'Please try again.'}`);
        setIsSubmitting(false);
        return;
      }
    }

    // Payload conforming to backend and database specifications
    const propertyPayload = {
      id: generatedId,
      property_code: generatedCode,
      title: propertyTitle.trim(),
      category: propertyType.toUpperCase(),
      sub_type: typeConfigDetail,
      property_type: propertyType,
      gender_specification: genderSpec,
      allowed_gender: genderSpec === 'Male/Boy' ? 'MALE' : genderSpec === 'Female/Girl' ? 'FEMALE' : 'ANY',
      allowed_tenant_type: genderSpec === 'None (Family)' ? 'FAMILY' : 'ANY',
      furnishing_status: furnishing,
      furnishing: furnishing,
      size_sqft: Number(propertyArea) || 120,
      property_age: propertyAge,
      floor: floorLevel === '4+' && customFloorNumber ? `${customFloorNumber}th Floor` : floorLevel,
      roof_floor_type: roofType,
      roof_type: roofType,
      rules_and_regulations: rulesAndRegulations,
      food_included: propertyType === 'PG' && pgFoodPlan.includes('Included'),
      food_plan: foodPlanDetail,

      // Address & Location
      city: city.trim(),
      state: state.trim(),
      pincode: pincode.trim(),
      locality: locality.trim(),
      landmark: landmark.trim(),
      extra_nearby_locations: extraNearbyLocations,
      nearby_places: [landmark.trim(), nearbyMore.trim(), nearbyBazaar.trim(), nearbySchool.trim(), nearbyCollege.trim(), ...extraNearbyLocations, nearbyMarket.trim(), nearbyHospital.trim(), nearbyStation.trim(), nearbyBusStop.trim()].filter(Boolean).join(', '),
      keywords: [propertyTitle.trim(), locality.trim(), city.trim(), ...allNearbySpots, nearbyMore.trim(), nearbyBazaar.trim(), nearbySchool.trim(), nearbyCollege.trim(), nearbyMarket.trim(), nearbyHospital.trim(), nearbyStation.trim(), nearbyBusStop.trim(), ...deliveryServices].filter(Boolean).join(', '),
      more: nearbyMore.trim() || null,
      bazaar: nearbyBazaar.trim() || null,
      school: nearbySchool.trim() || null,
      college: nearbyCollege.trim() || null,
      market: nearbyMarket.trim() || null,
      hospital: nearbyHospital.trim() || null,
      station: nearbyStation.trim() || null,
      bus_stop: nearbyBusStop.trim() || null,
      room_sharing_capacity: isSharedOccupancySelected() && sharedMembersCount ? `${sharedMembersCount} Members` : null,
      delivery_services: hasQuickDelivery === 'yes' ? deliveryServices : [],
      exact_address: fullAddress,
      location: `${locality.trim()}, ${city.trim()}`,
      lat: liveLocation?.lat || 22.5726,
      lng: liveLocation?.lng || 88.3639,
      live_location_verified: !!liveLocation,
      gps_accuracy: liveLocation?.accuracy || 15,

      // Rental Details
      rent_amount: rentNum,
      price: rentNum,
      monthly_rent: rentNum,
      deposit_option: depositOption,
      advance_amount: depositNum,
      deposit: depositNum,
      maintenance_option: maintenanceOption,
      maintenance_amount: maintenanceOption === 'Extra' ? Number(extraMaintenanceAmount) || 0 : 0,
      electricity_option: electricityOption,
      electricity_rate: electricityOption === 'Excluded' ? `${electricityUnitRate} per unit` : 'Included',
      water_charges: waterOption,
      wifi_charges: wifiOption,
      contract_months: Number(minimumStayMonths) || 0,
      minimum_stay_months: Number(minimumStayMonths) || 0,
      consideration_limit: `${dueGraceLimit} ${Number(dueGraceLimit) === 1 ? 'Month' : 'Months'}`,

      // Media & Documents
      cover_url: coverUrl,
      image: coverUrl,
      images: compiledPhotos.map((p) => p.url),
      image_urls: compiledPhotos.map((p) => p.url),
      site_photos: compiledPhotos.map((p) => p.url),
      photos: compiledPhotos,
      video_name: videoFile?.name || null,
      video_url: uploadedVideoUrl,
      video_size_mb: videoFile?.sizeMB || null,

      ownership_doc_type: ownershipDocType,
      ownership_doc_name: ownershipDoc?.name || null,
      ownership_doc_url: ownershipDocUrl,

      electricity_bill_name: electricityBill?.name || null,
      electricity_bill_url: electricityBillUrl,

      tax_receipt_name: taxReceipt?.name || null,
      tax_receipt_url: taxReceiptUrl,

      id_proof_type: idProofType,
      id_proof_name: idProof?.name || null,
      id_proof_url: idProofUrl,

      // Status
      verification_status: 'PENDING',
      verified: false,
      booking_status: 'UNBOOKED',
      lister_type: listerType,
      created_at: new Date().toISOString(),

      // Owner details
      owner_id: user?.id || 'owner-guest',
      owner_name: ownerFullName.trim() || user?.name || user?.full_name || 'Property Owner',
      owner_phone: ownerPhone.trim() || user?.phone || '',
      owner_whatsapp: sameAsPhone ? (ownerPhone.trim() || user?.phone || '') : (ownerWhatsapp.trim() || ownerPhone.trim()),
      owner_email: ownerEmail.trim() || user?.email || '',
      owner_alt_phone: ownerAltPhone.trim() || null,
      alternate_phone: ownerAltPhone.trim() || null,
      owner_address: ownerCityAddress.trim() || null,
      contact_time_preference: contactTimePreference,
      owner_role: ownerRole || listerType || 'Owner',

      // Complete structured specs stored in nearby_landmarks JSON column for backend compatibility
      nearby_landmarks: {
        owner_name: ownerFullName.trim() || user?.name || 'Property Owner',
        owner_phone: ownerPhone.trim() || user?.phone || '',
        owner_whatsapp: sameAsPhone ? ownerPhone.trim() : ownerWhatsapp.trim(),
        owner_email: ownerEmail.trim() || user?.email || '',
        owner_alt_phone: ownerAltPhone.trim() || null,
        owner_address: ownerCityAddress.trim() || null,
        contact_time_preference: contactTimePreference,
        owner_role: ownerRole || listerType || 'Owner',
        property_type: propertyType,
        gender_spec: genderSpec,
        type_details: typeConfigDetail,
        food_plan: foodPlanDetail,
        furnishing,
        area_sqft: propertyArea,
        age: propertyAge,
        floor: floorLevel === '4+' && customFloorNumber ? `${customFloorNumber}th Floor` : floorLevel,
        roof: roofType,
        deposit_option: depositOption,
        deposit_amount: depositNum,
        maintenance: maintenanceOption,
        maintenance_amount: maintenanceOption === 'Extra' ? Number(extraMaintenanceAmount) || 0 : 0,
        electricity: electricityOption,
        electricity_rate: electricityUnitRate,
        water: waterOption,
        wifi: wifiOption,
        minimum_stay: minimumStayMonths,
        grace_period: `${dueGraceLimit} ${Number(dueGraceLimit) === 1 ? 'Month' : 'Months'}`,
        furnishing_items: furnishingItems,
        other_rooms: otherRooms,
        covered_parking: coveredParking,
        open_parking: openParking,
        available_from: availableFrom || null,
        notice_months: noticeMonths,
        early_leaving_charges: earlyLeavingCharges,
        house_rules_map: houseRulesMap,
        last_entry_time: lastEntryTime,
        house_flat_no: houseFlatNo.trim() || null,
        building_name: buildingName.trim() || null,
        street_road: streetRoad.trim() || null,
        city: city.trim() || null,
        state: state.trim() || null,
        pincode: pincode.trim() || null,
        landmark: landmark.trim() || null,
        extra_nearby_locations: extraNearbyLocations,
        has_quick_delivery: hasQuickDelivery,
        delivery_services: hasQuickDelivery === 'yes' ? deliveryServices : [],
        room_sharing_capacity: isSharedOccupancySelected() && sharedMembersCount ? `${sharedMembersCount} Members` : null,
        more: nearbyMore.trim() || null,
        bazaar: nearbyBazaar.trim() || null,
        school: nearbySchool.trim() || null,
        college: nearbyCollege.trim() || null,
        market: nearbyMarket.trim() || null,
        hospital: nearbyHospital.trim() || null,
        station: nearbyStation.trim() || null,
        bus_stop: nearbyBusStop.trim() || null,
        nearby_details: nearbyDistances,
        youtube_link: null,
        ownership_doc: ownershipDocType,
        ownership_doc_name: ownershipDoc?.name || null,
        ownership_doc_url: ownershipDocUrl,
        id_proof: idProofType,
        id_proof_name: idProof?.name || null,
        id_proof_url: idProofUrl,
        tax_receipt_name: taxReceipt?.name || null,
        tax_receipt_url: taxReceiptUrl,
        electricity_bill_name: electricityBill?.name || null,
        electricity_bill_url: electricityBillUrl,
      }
    };

    let result = propertyPayload;

    try {
      const res = await api.post('/properties', propertyPayload);
      if (res.data?.property) {
        result = {
          ...propertyPayload,
          ...res.data.property,
          id: res.data.property.id,
          property_code: res.data.property.property_code || propertyPayload.property_code,
          photos: propertyPayload.photos, // Preserve all uploaded photos with labels
          id_proof_url: propertyPayload.id_proof_url,
          id_proof_type: propertyPayload.id_proof_type,
          id_proof_name: propertyPayload.id_proof_name,
          ownership_doc_url: propertyPayload.ownership_doc_url,
          ownership_doc_type: propertyPayload.ownership_doc_type,
          ownership_doc_name: propertyPayload.ownership_doc_name,
          tax_receipt_url: propertyPayload.tax_receipt_url,
          tax_receipt_name: propertyPayload.tax_receipt_name,
          electricity_bill_url: propertyPayload.electricity_bill_url,
          electricity_bill_name: propertyPayload.electricity_bill_name,
          video_url: propertyPayload.video_url,
          video_name: propertyPayload.video_name,
        };
      }
      if (res.data?.token) localStorage.setItem('prent_token', res.data.token);
      if (res.data?.user) {
        localStorage.setItem('prent_user', JSON.stringify(res.data.user));
        window.dispatchEvent(new CustomEvent('prent_user_updated', { detail: res.data.user }));
        if (refreshUser) refreshUser();
      }
    } catch (err) {
      if (err?.response) {
        const msg = err.response.data?.message || 'Could not submit property. Please check your details and try again.';
        setStepErrors((prev) => ({ ...prev, submit: msg }));
        setIsSubmitting(false);
        return;
      }
      console.warn('Backend API submission saved to local queue:', err);
    }

    // Save video blob to IndexedDB (non-blocking) as a same-browser fallback if backend /uploads is unavailable
    if (videoFile?.file) {
      storeMediaBlob(`video_${result.id}`, videoFile.file).catch(() => {});
      if (result.property_code) {
        storeMediaBlob(`video_${result.property_code}`, videoFile.file).catch(() => {});
      }
    }

    // Save to localStorage so Admin (/admin/properties) & Owner (/owner/my-listings) see it immediately
    try {
      const pendingAdmin = JSON.parse(localStorage.getItem('prent_pending_admin_properties') || '[]');
      const filteredPending = pendingAdmin.filter((p) => p.id !== result.id);
      filteredPending.unshift(result);
      localStorage.setItem('prent_pending_admin_properties', JSON.stringify(filteredPending));

      const userPosted = JSON.parse(localStorage.getItem('prent_user_posted_properties') || '[]');
      const filteredUser = userPosted.filter((p) => p.id !== result.id);
      filteredUser.unshift(result);
      localStorage.setItem('prent_user_posted_properties', JSON.stringify(filteredUser));

      // Create realtime notification for Admin
      const adminNotif = {
        id: `notif-prop-${result.id}-${Date.now()}`,
        type: 'NEW_PROPERTY_SUBMITTED',
        title: '🏠 New Property Submitted for Verification',
        message: `Owner ${result.owner_name || 'User'} submitted "${result.title}" (${result.property_code}) for verification.`,
        property_id: result.id,
        created_at: new Date().toISOString(),
        is_read: false,
      };
      try {
        const adminNotifs = JSON.parse(localStorage.getItem('prent_admin_notifications') || '[]');
        adminNotifs.unshift(adminNotif);
        localStorage.setItem('prent_admin_notifications', JSON.stringify(adminNotifs));
      } catch {}

      // Dispatch realtime events across all open tabs and windows
      publishRealtime('NEW_PROPERTY', result);
      publishRealtime('NEW_NOTIFICATION', adminNotif);
      publishRealtime('PROPERTY_STATUS', { id: result.id, status: 'PENDING', property: result });
      window.dispatchEvent(new CustomEvent('prent_new_pending_property', { detail: result }));
      window.dispatchEvent(new CustomEvent('prent_new_notification', { detail: adminNotif }));
      window.dispatchEvent(new CustomEvent('prent_property_status_changed', { detail: { id: result.id, status: 'PENDING' } }));
      window.dispatchEvent(new Event('prent_user_updated'));
      window.dispatchEvent(new Event('storage'));
    } catch {}

    setCreatedProperty(result);
    setShowSubmittedSummary(true);
    setIsSubmitting(false);
    setSubmitted(true);
  };

  const handleResetAndClose = () => {
    setCurrentStep(1);
    setSubmitted(false);
    setCreatedProperty(null);
    setShowSubmittedSummary(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <div
        className="bg-[#fffaf0] border border-[#d8cba9] rounded-2xl sm:rounded-3xl max-w-5xl w-full p-4 sm:p-7 shadow-2xl relative my-2 sm:my-6 text-[#17324D] animate-in fade-in zoom-in-95 duration-200 max-h-[94dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={handleResetAndClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#f6efdf] hover:bg-[#ebdcc0] text-[#17324D] flex items-center justify-center text-sm font-bold transition cursor-pointer z-10"
        >
          <X size={18} />
        </button>

        {/* ==============================================================
            SUCCESS SCREEN (ACCORDING TO SPECIFICATION)
            ============================================================== */}
        {submitted ? (
          <div className="py-6 px-2 text-center space-y-4 my-auto overflow-y-auto">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 text-[#1f4d3f] flex items-center justify-center text-3xl shadow-sm border border-emerald-300">
              <CheckCircle2 size={40} className="text-emerald-700" />
            </div>

            <div className="space-y-1">
              <span className="inline-block px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-black tracking-wide uppercase">
                ⏳ Under Admin Verification
              </span>
              <h3 className="text-2xl font-black text-[#17324D]">
                🎉 Property Posted Successfully!
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
                Your listing for <strong>{propertyTitle || 'Property'}</strong> ({propertyType}) in {locality}, {city} has been submitted for verification.
              </p>
            </div>

            {/* Workflow Pipeline Explainer from Spec */}
            <div className="p-4 rounded-2xl bg-[#f4ebe0] border border-[#e5dac4] max-w-lg mx-auto text-left space-y-2.5 text-xs">
              <b className="text-[#0b2545] text-xs flex items-center gap-1.5">
                <span>🔄</span> Verification &amp; Publishing Workflow:
              </b>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[11px] text-center font-bold">
                <div className="p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                  1. Submission Done
                </div>
                <div className="p-2 rounded-xl bg-sky-50 border border-sky-200 text-sky-900">
                  2. Admin Review (Pending Property)
                </div>
                <div className="p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
                  3. Verified (In My Listings)
                </div>
                <div className="p-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-900">
                  4. After Book (Booked Property)
                </div>
              </div>
            </div>

            {showSubmittedSummary && (
              <div className="mx-auto max-h-56 w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#e5dac4] bg-white/90 p-4 text-left shadow-inner">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h4 className="text-sm font-black text-[#17324D]">Your submitted property summary</h4>
                  <span className="shrink-0 rounded-full bg-amber-100 px-2.5 py-1 text-[10px] font-black uppercase text-amber-900">Pending verification</span>
                </div>
                <dl className="grid grid-cols-1 gap-x-5 gap-y-2 text-xs sm:grid-cols-2">
                  {submittedSummaryRows.map(([label, value]) => (
                    <div key={label} className="min-w-0 border-b border-[#eee7dc] pb-2">
                      <dt className="font-bold text-slate-500">{label}</dt>
                      <dd className="mt-0.5 break-words font-semibold text-[#17324D]">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-[11px] font-semibold text-slate-500">Photos, video and documents stay hidden until admin verification.</p>
              </div>
            )}

            {/* Action Buttons: View Property / Done */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowSubmittedSummary((visible) => !visible)}
                className="px-5 py-2.5 rounded-xl bg-[#0b2545] hover:bg-[#153858] text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <Eye size={14} />
                <span>{showSubmittedSummary ? 'Hide Summary' : 'View Property'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetAndClose}
                className="px-5 py-2.5 rounded-xl bg-[#1f4d3f] hover:bg-[#16372c] text-white font-bold text-xs shadow-md transition cursor-pointer"
              >
                <span>Done</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Modal Header & Top Tag */}
            <div className="shrink-0 mb-3">
              <div className="flex flex-wrap items-center gap-2 pr-9">
                <span className="px-2.5 py-0.5 rounded-full bg-[#e0ece6] text-[#1f4d3f] text-[10px] font-extrabold uppercase tracking-wide">
                  NO BROKERS • ZERO BROKERAGE DIRECT LISTING
                </span>
                <span className="text-xs font-black text-[#FF9A1F]">
                  Step {currentStep} of 4
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-[#17324D] mt-1">
                Post Your Property for Free in Just 4 Easy Steps!
              </h2>

              {/* Step Navigation Tabs */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 sm:gap-2 mt-3 text-[11px] sm:text-xs font-black text-center">
                <div
                  className={`py-2 px-1.5 rounded-xl transition border truncate ${
                    currentStep === 1
                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                      : currentStep > 1
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-white/60 text-slate-500 border-slate-200'
                  }`}
                >
                  <span>1. {ownerRole === 'Builder' ? 'Builder Identification' : 'Owner Identification'}</span>
                </div>
                <div
                  className={`py-2 px-1.5 rounded-xl transition border truncate ${
                    currentStep === 2
                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                      : currentStep > 2
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-white/60 text-slate-500 border-slate-200'
                  }`}
                >
                  <span>2. Location and Property Details</span>
                </div>
                <div
                  className={`py-2 px-1.5 rounded-xl transition border truncate ${
                    currentStep === 3
                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                      : currentStep > 3
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-white/60 text-slate-500 border-slate-200'
                  }`}
                >
                  <span>3. Pricing &amp; Rules</span>
                </div>
                <div
                  className={`py-2 px-1.5 rounded-xl transition border truncate ${
                    currentStep === 4
                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                      : 'bg-white/60 text-slate-500 border-slate-200'
                  }`}
                >
                  <span>4. Photos, Videos &amp; Docs</span>
                </div>
              </div>
            </div>

            {/* Main Layout: Left Sidebar (Stepper + Property Score) + Scrollable Form Body */}
            <div className="flex-1 min-h-0 flex flex-col md:flex-row gap-5">
              {/* Left Sidebar (Desktop) */}
              <aside className="hidden md:flex md:w-64 shrink-0 flex-col gap-3.5">
                <div className="p-4 rounded-2xl bg-[#f4f7fb] border border-[#dce4f0] space-y-3">
                  {[
                    { step: 1, title: ownerRole === 'Builder' ? 'Builder Identification' : 'Owner Identification', sub: `${listerType} · Name & Contact` },
                    { step: 2, title: 'Location and Property Details', sub: `${propertyType} · Location & Specs` },
                    { step: 3, title: 'Pricing & Rules', sub: 'Rent, Deposit & Amenities' },
                    { step: 4, title: 'Photos, Videos & Docs', sub: 'Max 100MB Full Video' },
                  ].map((s) => {
                    const isActive = currentStep === s.step;
                    const isDone = currentStep > s.step;
                    return (
                      <div key={s.step} className="relative flex items-start gap-2.5">
                        {s.step < 4 && (
                          <span
                            aria-hidden="true"
                            className={`absolute left-[11px] top-7 z-0 h-6 w-px ${currentStep > s.step ? 'bg-[#2563eb]' : 'bg-slate-200'}`}
                          />
                        )}
                        <div
                          className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 mt-0.5 border ${
                            isDone
                              ? 'bg-[#2563eb] border-[#2563eb] text-white'
                              : isActive
                              ? 'bg-white border-2 border-[#2563eb] text-[#2563eb]'
                              : 'bg-white border-slate-300 text-slate-400'
                          }`}
                        >
                          {isDone ? '✓' : s.step}
                        </div>
                        <div className="min-w-0">
                          <p className={`text-xs font-black truncate ${isActive || isDone ? 'text-[#0b2545]' : 'text-slate-500'}`}>
                            {s.title}
                          </p>
                          <p className="text-[10.5px] text-slate-500 truncate">{s.sub}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Property Score Gauge */}
                <div className="p-4 rounded-2xl bg-[#f4f7fb] border border-[#dce4f0] flex items-center gap-3">
                  <div className="relative w-14 h-14 shrink-0">
                    <svg className="w-14 h-14 -rotate-90" viewBox="0 0 36 36">
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="#cbd5e1"
                        strokeWidth="3.2"
                      />
                      <path
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="3.2"
                        strokeDasharray={`${propertyScore}, 100`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute inset-0 flex items-center justify-center text-xs font-black text-[#0b2545]">
                      {propertyScore}%
                    </span>
                  </div>
                  <div>
                    <p className="text-xs font-black text-[#0b2545]">Property Score</p>
                    <p className="text-[10.5px] text-slate-500 leading-snug">
                      Better your property score, greater your visibility
                    </p>
                  </div>
                </div>
              </aside>

              {/* Scrollable Form Body */}
              <div ref={formContainerRef} className="flex-1 overflow-y-auto pr-1 py-1 space-y-5">
              {/* ==============================================================
                  STEP 2: LOCATION & PROPERTY DETAILS
                  ============================================================== */}
              {currentStep === 2 && (
                <div className="space-y-4">
                  {/* 1. Property Type (Room, PG, Flat, Mess) */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      1. Property Type <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { key: 'Room', label: 'Room', desc: 'Single / Shared Room', icon: '🚪' },
                        { key: 'PG', label: 'PG', desc: 'Paying Guest & Food', icon: '🛏️' },
                        { key: 'Flat', label: 'Flat', desc: '1-5 BHK Apartment', icon: '🏢' },
                        { key: 'Mess', label: 'Mess', desc: 'Student / Worker Mess', icon: '🍲' },
                      ].map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setPropertyType(item.key)}
                          className={`p-3 rounded-2xl border-2 text-left transition cursor-pointer flex flex-col justify-between ${
                            propertyType === item.key
                              ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-md'
                              : 'bg-white text-[#17324D] border-[#d8cba9] hover:border-[#1f4d3f]'
                          }`}
                        >
                          <span className="text-2xl">{item.icon}</span>
                          <div className="mt-2">
                            <b className="text-sm block">{item.label}</b>
                            <span className="text-[10px] opacity-80 block">{item.desc}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 2. Gender Specification */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      2. Gender Specification <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {['Male/Boy', 'Female/Girl', 'None (Family)'].map((gender) => (
                        <button
                          key={gender}
                          type="button"
                          onClick={() => setGenderSpec(gender)}
                          className={`py-2 px-3 rounded-xl border text-xs font-bold text-center transition cursor-pointer ${
                            genderSpec === gender
                              ? 'bg-[#FF9A1F] text-white border-[#FF9A1F] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9] hover:bg-[#f6efdf]'
                          }`}
                        >
                          {gender === 'Male/Boy' ? '👦 Male / Boy' : gender === 'Female/Girl' ? '👧 Female / Girl' : '👨‍👩‍👧 None (Family)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 3. Property Title */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1">
                      3. Property Title <span className="text-rose-500">*</span>
                      <FieldInfoTip text="Write a clear name for your room, PG, flat, or mess." example="Mukherjee PG / Uttam Bhavan" />
                    </label>
                    <input
                      type="text"
                      value={propertyTitle}
                      onChange={(e) => setPropertyTitle(e.target.value)}
                      placeholder="e.g. Mukherjee PG / Uttam Bhavan / MyKuthi etc."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1f4d3f]"
                    />
                    {stepErrors.propertyTitle && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.propertyTitle}</p>
                    )}
                  </div>

                  {/* ==============================================================
                      TYPE-SPECIFIC CONDITIONAL FIELDS (SPECIFICATION COMPLIANT)
                      ============================================================== */}
                  <div className="p-3.5 rounded-2xl bg-[#f4ebe0] border border-[#d8cba9] space-y-3">
                    <div className="flex items-center justify-between border-b border-[#e5dac4] pb-2">
                      <b className="text-xs text-[#0b2545] flex items-center gap-1.5">
                        <span>4.</span>
                        <span>Specific Details for: <span className="text-[#FF9A1F] font-black">{propertyType}</span></span>
                      </b>
                      <span className="text-[10px] bg-white px-2 py-0.5 rounded-full text-slate-600 font-bold border border-[#e5dac4]">
                        Conditional Requirements
                      </span>
                    </div>

                    {/* === ROOM SPECIFIC === */}
                    {propertyType === 'Room' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Room Occupancy &amp; Facilities <span className="text-rose-500">*</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-[#1f4d3f]">(Click to choose option)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={roomOccupancy}
                              onChange={(e) => setRoomOccupancy(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none text-xs font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                            <option value="Single Room + Attached Bathroom + Private Kitchen">Single Room + Attached Bathroom + Private Kitchen</option>
                            <option value="Single Room + Shared Bathroom + Shared Kitchen">Single Room + Shared Bathroom + Shared Kitchen</option>
                            <option value="Double Sharing + Shared Bathroom + Shared Kitchen">Double Sharing + Shared Bathroom + Shared Kitchen</option>
                            <option value="Triple Sharing + Shared Bathroom + Shared Kitchen">Triple Sharing + Shared Bathroom + Shared Kitchen</option>
                            <option value="(4+) Sharing + Shared Bathroom + Shared Kitchen">(4+) Sharing + Shared Bathroom + Shared Kitchen</option>
                            <option value="Family Rooms + Private Bathroom + Private Kitchen">Family Rooms + Private Bathroom + Private Kitchen</option>
                          </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* === FLAT SPECIFIC === */}
                    {propertyType === 'Flat' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            FLAT Configuration <span className="text-rose-500">*</span>
                          </label>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                            {['1 BHK', '2 BHK', '3 BHK', '4 BHK', '5 BHK'].map((bhk) => (
                              <button
                                key={bhk}
                                type="button"
                                onClick={() => setFlatConfig(bhk)}
                                className={`py-2 px-1 text-xs font-bold rounded-xl border text-center transition cursor-pointer ${
                                  flatConfig === bhk
                                    ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                                    : 'bg-white text-[#17324D] border-[#d8cba9] hover:bg-[#f6efdf]'
                                }`}
                              >
                                {bhk}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* === PG SPECIFIC === */}
                    {propertyType === 'PG' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            PG Type <span className="text-rose-500">*</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-[#1f4d3f]">(Click to choose)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={pgType}
                              onChange={(e) => setPgType(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none text-xs font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                              <option value="Students & Working Bachelors PG">Students &amp; Working Bachelors PG</option>
                              <option value="Students PG">Students PG</option>
                              <option value="Working Bachelors PG">Working Bachelors PG</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            PG Occupancy <span className="text-rose-500">*</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-[#1f4d3f]">(Click to choose)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={pgOccupancy}
                              onChange={(e) => setPgOccupancy(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none text-xs font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                              <option value="Single Room + Attached Bathroom">Single Room + Attached Bathroom</option>
                              <option value="Single Room + Shared Bathroom">Single Room + Shared Bathroom</option>
                              <option value="Double Sharing + Shared Bathroom">Double Sharing + Shared Bathroom</option>
                              <option value="Triple Sharing + Shared Bathroom">Triple Sharing + Shared Bathroom</option>
                              <option value="(4+) Sharing + Shared Bathroom">(4+) Sharing + Shared Bathroom</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Food Plan (Include in Rent Amount) <span className="text-rose-500">*</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-[#1f4d3f]">(Click to choose)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={pgFoodPlan}
                              onChange={(e) => setPgFoodPlan(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none text-xs font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                              <option value="Breakfast + Lunch + Snacks + Dinner Included">Breakfast + Lunch + Snacks + Dinner Included</option>
                              <option value="Breakfast + Lunch + Dinner Included">Breakfast + Lunch + Dinner Included</option>
                              <option value="Lunch + Dinner Included">Lunch + Dinner Included</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* === MESS SPECIFIC === */}
                    {propertyType === 'Mess' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Mess Type <span className="text-rose-500">*</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-[#1f4d3f]">(Click to choose)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={messType}
                              onChange={(e) => setMessType(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none text-xs font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                              <option value="Students & Working Bachelors Mess">Students &amp; Working Bachelors Mess</option>
                              <option value="Students Mess">Students Mess</option>
                              <option value="Working Bachelors Mess">Working Bachelors Mess</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Mess Occupancy <span className="text-rose-500">*</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-[#1f4d3f]">(Click to choose)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={messOccupancy}
                              onChange={(e) => setMessOccupancy(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none text-xs font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                              <option value="Single Room + Attached Bathroom">Single Room + Attached Bathroom</option>
                              <option value="Single Room + Shared Bathroom">Single Room + Shared Bathroom</option>
                              <option value="Double Sharing + Shared Bathroom">Double Sharing + Shared Bathroom</option>
                              <option value="Triple Sharing + Shared Bathroom">Triple Sharing + Shared Bathroom</option>
                              <option value="(4+) Sharing + Shared Bathroom">(4+) Sharing + Shared Bathroom</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Food Plan (Exclude in Rent Amount) <span className="text-rose-500">*</span>
                            <span className="ml-1.5 text-[10px] font-semibold text-[#1f4d3f]">(Click to choose)</span>
                          </label>
                          <div className="relative">
                            <select
                              value={messFoodPlan}
                              onChange={(e) => setMessFoodPlan(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2.5 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none text-xs font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                              <option value="Breakfast + Lunch + Snacks + Dinner Excluded">Breakfast + Lunch + Snacks + Dinner Excluded (Available on demand)</option>
                              <option value="Breakfast + Lunch + Dinner Excluded">Breakfast + Lunch + Dinner Excluded</option>
                              <option value="Lunch + Dinner Excluded">Lunch + Dinner Excluded</option>
                              <option value="Cook & Kitchen Facility Available">Cook &amp; Kitchen Facility Available</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Shared Room Roommates Count (if Shared / Double / Triple selected) */}
                    {isSharedOccupancySelected() && (
                      <div className="pt-2 border-t border-[#e5dac4]">
                        <label className="block text-xs font-bold text-[#17324D] mb-1">
                          How many roommates in this shared room? <span className="text-rose-500">*</span>
                          <FieldInfoTip text="Enter how many roommates are staying in this shared room." example="2" />
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            max="20"
                            value={sharedMembersCount}
                            onChange={(e) => {
                              setSharedMembersCount(e.target.value);
                              if (stepErrors.sharedMembersCount) setStepErrors((prev) => ({ ...prev, sharedMembersCount: '' }));
                            }}
                            placeholder="e.g. 2"
                            className={`w-36 px-3 py-2 rounded-xl border bg-white text-xs font-semibold ${
                              stepErrors.sharedMembersCount ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                            }`}
                          />
                          <span className="text-xs font-semibold text-slate-500">roommates</span>
                        </div>
                        {stepErrors.sharedMembersCount && (
                          <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.sharedMembersCount}</p>
                        )}
                      </div>
                    )}

                    {/* Furnishing Selection (Applies to all) */}
                    <div>
                      <label className="block text-xs font-bold text-[#17324D] mb-1">
                        Furnishing Status <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {['Unfurnished', 'Semi-furnished', 'Fully furnished'].map((fur) => (
                          <button
                            key={fur}
                            type="button"
                            onClick={() => setFurnishing(fur)}
                            className={`py-1.5 px-2 rounded-xl border text-xs font-bold text-center transition cursor-pointer ${
                              furnishing === fur
                                ? 'bg-[#0b2545] text-white border-[#0b2545] shadow-xs'
                                : 'bg-white text-[#17324D] border-[#d8cba9] hover:bg-[#f6efdf]'
                            }`}
                          >
                            {fur}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 5. Unified Address & Current Location */}
                  <div className="p-4 rounded-2xl bg-white border border-[#d8cba9] space-y-3.5">
                    <label className="block text-xs font-black text-[#17324D]">
                      5. Address <span className="text-rose-500">*</span>
                      <FieldInfoTip text="Enter full property address, nearby More/Bazaar/School/College, and tap Current Location for GPS." example="Flat 2B, Shanti Niketan, Boral Main Road, Rajpur Sonarpur" />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">1. House / Flat / Room No. <span className="text-rose-500">*</span></label>
                        <input
                          type="text"
                          value={houseFlatNo}
                          onChange={(e) => {
                            setHouseFlatNo(e.target.value);
                            if (stepErrors.houseFlatNo) setStepErrors((prev) => ({ ...prev, houseFlatNo: '' }));
                          }}
                          placeholder="e.g. Flat 2B / Room 4"
                          className={`w-full px-3 py-2 rounded-xl border bg-[#fcfaf5] font-semibold ${
                            stepErrors.houseFlatNo ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                        {stepErrors.houseFlatNo && (
                          <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.houseFlatNo}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">2. Building / Apartment Name <span className="text-rose-500">*</span></label>
                        <input
                          type="text"
                          value={buildingName}
                          onChange={(e) => {
                            setBuildingName(e.target.value);
                            if (stepErrors.buildingName) setStepErrors((prev) => ({ ...prev, buildingName: '' }));
                          }}
                          placeholder="e.g. Shanti Niketan / Apna Villa"
                          className={`w-full px-3 py-2 rounded-xl border bg-[#fcfaf5] font-semibold ${
                            stepErrors.buildingName ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                        {stepErrors.buildingName && (
                          <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.buildingName}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">3. Street / Road / Lane <span className="text-rose-500">*</span></label>
                        <input
                          type="text"
                          value={streetRoad}
                          onChange={(e) => {
                            setStreetRoad(e.target.value);
                            if (stepErrors.streetRoad) setStepErrors((prev) => ({ ...prev, streetRoad: '' }));
                          }}
                          placeholder="e.g. Boral Main Road"
                          className={`w-full px-3 py-2 rounded-xl border bg-[#fcfaf5] font-semibold ${
                            stepErrors.streetRoad ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                        {stepErrors.streetRoad && (
                          <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.streetRoad}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          4. Locality / Area Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          value={locality}
                          onChange={(e) => {
                            setLocality(e.target.value);
                            if (stepErrors.locality) setStepErrors((prev) => ({ ...prev, locality: '' }));
                          }}
                          placeholder="e.g. Rajpur Sonarpur"
                          className={`w-full px-3 py-2 rounded-xl border bg-[#fcfaf5] font-semibold ${
                            stepErrors.locality ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                        {stepErrors.locality && (
                          <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.locality}</p>
                        )}
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">Nearby Landmark <span className="text-rose-500">*</span></label>
                        <input
                          type="text"
                          value={landmark}
                          onChange={(e) => {
                            setLandmark(e.target.value);
                            if (stepErrors.landmark) setStepErrors((prev) => ({ ...prev, landmark: '' }));
                          }}
                          placeholder="e.g. Near Metro / Market"
                          className={`w-full px-3 py-2 rounded-xl border bg-[#fcfaf5] font-semibold ${
                            stepErrors.landmark ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                        {stepErrors.landmark && (
                          <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.landmark}</p>
                        )}
                      </div>
                    </div>

                    {/* Nearby Locations (More, Bazaar, School, College) right after Nearby Landmark with Google Maps */}
                    <div className="p-3 rounded-xl bg-[#fbf7ee] border border-[#e5dac4] space-y-2">
                      <label className="block text-[11px] font-black text-[#17324D]">
                        📍 Nearby Locations (More, Bazaar, School, College)
                        <FieldInfoTip text="Enter nearby More, Bazaar, School & College names with Google Maps location links so tenants can easily locate your property." example="Rakshiter More, Boral Bazaar, Boral High School, Sonarpur College" />
                      </label>
                      <div className="space-y-2 text-xs">
                        {[
                          { key: 'more', label: '1. Nearby More / Crossing', val: nearbyMore, set: setNearbyMore, ph: 'e.g. Rakshiter More' },
                          { key: 'bazaar', label: '2. Nearby Bazaar', val: nearbyBazaar, set: setNearbyBazaar, ph: 'e.g. Boral Bazaar' },
                          { key: 'school', label: '3. Nearby School', val: nearbySchool, set: setNearbySchool, ph: 'e.g. Boral High School' },
                          { key: 'college', label: '4. Nearby College', val: nearbyCollege, set: setNearbyCollege, ph: 'e.g. Sonarpur Mahavidyalaya' },
                        ].map((item) => (
                          <div key={item.label} className="space-y-1">
                            <label className="block text-[10px] font-bold text-slate-600">{item.label}</label>
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={item.val}
                                onChange={(e) => item.set(e.target.value)}
                                placeholder={item.ph}
                                className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#d8cba9] bg-white text-xs font-semibold"
                              />
                              {item.val.trim() && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    window.open(
                                      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.val.trim()} ${locality} ${city}`)}`,
                                      '_blank'
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg bg-[#1f2f6b] text-white text-[10px] font-bold cursor-pointer hover:opacity-90 shrink-0"
                                  title="View on Google Maps"
                                >
                                  🗺️ Map
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={nearbyDistances[item.key]?.distance || ''}
                                onChange={(e) => updateNearbyDistance(item.key, 'distance', e.target.value)}
                                placeholder="Distance from room (e.g. 500 m / 1.2 km)"
                                className="px-2.5 py-1 rounded-lg border border-[#e5dac4] bg-white text-[11px] font-medium"
                              />
                              <input
                                type="text"
                                value={nearbyDistances[item.key]?.minutes || ''}
                                onChange={(e) => updateNearbyDistance(item.key, 'minutes', e.target.value)}
                                placeholder="Time from room (e.g. 5 min)"
                                className="px-2.5 py-1 rounded-lg border border-[#e5dac4] bg-white text-[11px] font-medium"
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="pt-1 border-t border-[#e5dac4]/70">
                        <label className="block text-[10px] font-bold text-slate-600 mb-1">Add More Nearby Locations (Optional)</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={nearbyInput}
                            onChange={(e) => setNearbyInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' && nearbyInput.trim()) {
                                e.preventDefault();
                                const val = nearbyInput.trim();
                                if (!extraNearbyLocations.some((x) => x.toLowerCase() === val.toLowerCase())) {
                                  setExtraNearbyLocations((prev) => [...prev, val]);
                                }
                                setNearbyInput('');
                              }
                            }}
                            placeholder="e.g. Park, Temple, Gym..."
                            className="flex-1 px-3 py-1.5 rounded-lg border border-[#d8cba9] bg-white text-xs font-semibold"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = nearbyInput.trim();
                              if (!val) return;
                              if (!extraNearbyLocations.some((x) => x.toLowerCase() === val.toLowerCase())) {
                                setExtraNearbyLocations((prev) => [...prev, val]);
                              }
                              setNearbyInput('');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#1f4d3f] text-white text-xs font-bold cursor-pointer hover:bg-[#15382e]"
                          >
                            + Add
                          </button>
                        </div>
                        {extraNearbyLocations.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1.5">
                            {extraNearbyLocations.map((loc) => (
                              <span key={loc} className="inline-flex items-center gap-1 rounded-full bg-white border border-[#d8cba9] px-2.5 py-1 text-[11px] font-bold text-[#0b2545]">
                                <span>📍 {loc}</span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    window.open(
                                      `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${loc} ${locality} ${city}`)}`,
                                      '_blank'
                                    )
                                  }
                                  className="text-[#1f2f6b] font-bold ml-0.5 cursor-pointer hover:underline text-[10px]"
                                  title="View on Google Maps"
                                >
                                  🗺️
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExtraNearbyLocations((prev) => prev.filter((x) => x !== loc))}
                                  className="text-rose-600 font-black ml-0.5 cursor-pointer"
                                  aria-label={`Remove ${loc}`}
                                >
                                  ×
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Current Location inside Unified Address */}
                    <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={fetchLiveLocation}
                          disabled={isFetchingLocation}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                        >
                          <Navigation size={12} className={isFetchingLocation ? 'animate-spin' : ''} />
                          <span>{isFetchingLocation ? 'Fetching Current Location...' : 'Current Location'}</span>
                        </button>
                        {!liveLocation && (
                          <span className="text-[11px] text-slate-600">
                            {locationError || 'Click "Current Location" to auto-fill City, State & Pincode.'}
                          </span>
                        )}
                      </div>

                      {liveLocation && (
                        <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-xs text-emerald-950 font-semibold space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                            <span>Lat: {liveLocation.lat}°, Lng: {liveLocation.lng}° (±{liveLocation.accuracy}m)</span>
                          </div>
                          <p className="text-[11px] text-slate-500">{liveLocation.address}</p>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                        <div>
                          <label className="text-[10px] font-bold text-slate-600 block mb-0.5">City <span className="text-rose-500">*</span></label>
                          <input
                            type="text"
                            value={city}
                            onChange={(e) => {
                              setCity(e.target.value);
                              if (stepErrors.city) setStepErrors((prev) => ({ ...prev, city: '' }));
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold ${
                              stepErrors.city ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                            }`}
                          />
                          {stepErrors.city && (
                            <p className="text-rose-600 text-[10px] font-bold mt-0.5">⚠️ {stepErrors.city}</p>
                          )}
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-600 block mb-0.5">State <span className="text-rose-500">*</span></label>
                          <input
                            type="text"
                            value={state}
                            onChange={(e) => {
                              setState(e.target.value);
                              if (stepErrors.state) setStepErrors((prev) => ({ ...prev, state: '' }));
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold ${
                              stepErrors.state ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                            }`}
                          />
                          {stepErrors.state && (
                            <p className="text-rose-600 text-[10px] font-bold mt-0.5">⚠️ {stepErrors.state}</p>
                          )}
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-600 block mb-0.5">Pincode <span className="text-rose-500">*</span></label>
                          <input
                            type="text"
                            value={pincode}
                            onChange={(e) => {
                              setPincode(e.target.value);
                              if (stepErrors.pincode) setStepErrors((prev) => ({ ...prev, pincode: '' }));
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-lg border bg-white text-xs font-semibold ${
                              stepErrors.pincode ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                            }`}
                          />
                          {stepErrors.pincode && (
                            <p className="text-rose-600 text-[10px] font-bold mt-0.5">⚠️ {stepErrors.pincode}</p>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* 10-Min Delivery (Yes / No) & Nearby Transport Availability */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="p-3 rounded-xl bg-[#fcfaf5] border border-[#e5dac4] space-y-2">
                        <label className="block text-[11px] font-black text-[#17324D]">
                          ⚡ 10-Min &amp; Quick Delivery Available?
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setHasQuickDelivery('yes')}
                            className={`px-3.5 py-1 rounded-full border text-xs font-bold cursor-pointer transition ${
                              hasQuickDelivery === 'yes' ? 'bg-[#1f4d3f] text-white border-[#1f4d3f]' : 'bg-white text-slate-700 border-[#d8cba9]'
                            }`}
                          >
                            Yes
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHasQuickDelivery('no');
                              setDeliveryServices([]);
                            }}
                            className={`px-3.5 py-1 rounded-full border text-xs font-bold cursor-pointer transition ${
                              hasQuickDelivery === 'no' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700 border-[#d8cba9]'
                            }`}
                          >
                            No
                          </button>
                        </div>
                        {hasQuickDelivery === 'yes' && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {[
                              { name: 'Blinkit', icon: '⚡' },
                              { name: 'Zepto', icon: '🟣' },
                              { name: 'Swiggy Instamart', icon: '🛒' },
                              { name: 'Zomato', icon: '🍽️' },
                              { name: 'Flipkart Minutes', icon: '📦' },
                              { name: 'Amazon Now', icon: '🚚' },
                              { name: 'BigBasket Now', icon: '🥬' },
                              { name: 'JioMart Express', icon: '🛍️' },
                            ].map((svc) => {
                              const active = deliveryServices.includes(svc.name);
                              return (
                                <button
                                  key={svc.name}
                                  type="button"
                                  onClick={() =>
                                    setDeliveryServices((prev) => (active ? prev.filter((x) => x !== svc.name) : [...prev, svc.name]))
                                  }
                                  className={`px-2.5 py-1 rounded-full border text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                                    active
                                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f]'
                                      : 'bg-white text-slate-700 border-[#d8cba9]'
                                  }`}
                                >
                                  <span>{svc.icon}</span>
                                  <span>{svc.name}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      <div className="p-3 rounded-xl bg-[#fcfaf5] border border-[#e5dac4] space-y-2">
                        <label className="block text-[11px] font-black text-[#17324D]">
                          📍 Nearby Market, Hospital, Station &amp; Bus Stop <span className="text-slate-400 font-semibold">(Optional)</span>
                        </label>
                        <div className="space-y-2 text-xs">
                          {[
                            { key: 'market', label: '🏪 Nearby Market', val: nearbyMarket, set: setNearbyMarket, ph: 'e.g. Sonarpur Bazar' },
                            { key: 'hospital', label: '🏥 Nearby Hospital', val: nearbyHospital, set: setNearbyHospital, ph: 'e.g. Subhashgram Hospital' },
                            { key: 'station', label: '🚆 Nearby Station / Metro', val: nearbyStation, set: setNearbyStation, ph: 'e.g. Sonarpur Station' },
                            { key: 'bus_stop', label: '🚌 Nearby Bus Stop', val: nearbyBusStop, set: setNearbyBusStop, ph: 'e.g. Rakshiter More Bus Stop' },
                          ].map((item) => (
                            <div key={item.label} className="space-y-1">
                              <label className="block text-[10px] font-bold text-slate-600">{item.label}</label>
                              <div className="flex gap-1.5">
                                <input
                                  type="text"
                                  value={item.val}
                                  onChange={(e) => item.set(e.target.value)}
                                  placeholder={item.ph}
                                  className="flex-1 px-2.5 py-1.5 rounded-lg border border-[#d8cba9] bg-white text-xs font-semibold"
                                />
                                {item.val.trim() && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      window.open(
                                        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${item.val.trim()} ${locality} ${city}`)}`,
                                        '_blank'
                                      )
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-[#1f2f6b] text-white text-[10px] font-bold cursor-pointer hover:opacity-90 shrink-0"
                                    title="View on Google Maps"
                                  >
                                    🗺️ Map
                                  </button>
                                )}
                              </div>
                              <div className="grid grid-cols-2 gap-1.5">
                                <input
                                  type="text"
                                  value={nearbyDistances[item.key]?.distance || ''}
                                  onChange={(e) => updateNearbyDistance(item.key, 'distance', e.target.value)}
                                  placeholder="Distance (e.g. 500 m)"
                                  className="px-2.5 py-1 rounded-lg border border-[#e5dac4] bg-white text-[11px] font-medium"
                                />
                                <input
                                  type="text"
                                  value={nearbyDistances[item.key]?.minutes || ''}
                                  onChange={(e) => updateNearbyDistance(item.key, 'minutes', e.target.value)}
                                  placeholder="Time (e.g. 5 min)"
                                  className="px-2.5 py-1 rounded-lg border border-[#e5dac4] bg-white text-[11px] font-medium"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 6. Property Area */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1">
                      6. Property Area (in sq ft) <span className="text-rose-500">*</span>
                      <FieldInfoTip text="Enter approximate carpet area (Length × Width in feet)." example="120 (10 ft × 12 ft)" />
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={propertyArea}
                        onChange={(e) => {
                          setPropertyArea(e.target.value);
                          if (stepErrors.propertyArea) setStepErrors((prev) => ({ ...prev, propertyArea: '' }));
                        }}
                        placeholder="e.g. 120"
                        className={`w-40 px-3 py-2 rounded-xl border bg-white text-xs font-semibold ${
                          stepErrors.propertyArea ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                        }`}
                      />
                      <span className="text-xs font-bold text-slate-500">sq ft</span>
                    </div>
                    {stepErrors.propertyArea && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.propertyArea}</p>
                    )}
                    <span className="text-[11px] text-slate-500 mt-1 block">
                      Example: 120 sq ft (Length 10 Feet and Width 12 Feet)
                    </span>
                  </div>

                  {/* 7. Property Age */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      7. Property Age <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {['New Construction', '0–5 years', '5–10 years', '10–20 years', '20+ years'].map((age) => (
                        <button
                          key={age}
                          type="button"
                          onClick={() => setPropertyAge(age)}
                          className={`py-1.5 px-3 rounded-xl border font-bold transition cursor-pointer ${
                            propertyAge === age
                              ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9] hover:bg-[#f6efdf]'
                          }`}
                        >
                          {age}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 8. Floor */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      8. Floor <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {['Ground Floor', '1st', '2nd', '3rd', '4+'].map((flr) => (
                        <button
                          key={flr}
                          type="button"
                          onClick={() => {
                            setFloorLevel(flr);
                            if (flr !== '4+' && stepErrors.customFloorNumber) {
                              setStepErrors((prev) => ({ ...prev, customFloorNumber: '' }));
                            }
                          }}
                          className={`py-1.5 px-3.5 rounded-xl border font-bold transition cursor-pointer ${
                            floorLevel === flr
                              ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9] hover:bg-[#f6efdf]'
                          }`}
                        >
                          {flr}
                        </button>
                      ))}
                    </div>
                    {floorLevel === '4+' && (
                      <div className="mt-2.5">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Enter Floor Number <span className="text-rose-500">*</span>
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="4"
                            max="100"
                            value={customFloorNumber}
                            onChange={(e) => {
                              setCustomFloorNumber(e.target.value);
                              if (stepErrors.customFloorNumber) setStepErrors((prev) => ({ ...prev, customFloorNumber: '' }));
                            }}
                            placeholder="e.g. 5"
                            className={`w-40 px-3 py-2 rounded-xl border bg-white text-xs font-semibold ${
                              stepErrors.customFloorNumber ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                            }`}
                          />
                          <span className="text-xs font-bold text-slate-500">Floor</span>
                        </div>
                        {stepErrors.customFloorNumber && (
                          <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.customFloorNumber}</p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* 9. Roof Types */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      9. Roof Types <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      {['RCC / Concrete Roof', 'Asbestos Roof', 'Tin / Corrugated Sheet', 'Tile Roof'].map((roof) => (
                        <button
                          key={roof}
                          type="button"
                          onClick={() => setRoofType(roof)}
                          className={`py-2 px-2 rounded-xl border font-bold text-center transition cursor-pointer ${
                            roofType === roof
                              ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9] hover:bg-[#f6efdf]'
                          }`}
                        >
                          {roof}
                        </button>
                      ))}
                    </div>
                  </div>

                </div>
              )}

              {/* ==============================================================
                  STEP 1: OWNER / BUILDER DETAILS
                  ============================================================== */}
              {currentStep === 1 && (
                <div className="space-y-4">
                  {/* 1. Lister Role Selection (Owner & Builder only) */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-[#17324D]">
                      1. Your Role with Respect to this Property *
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { label: 'Owner', desc: 'Property Owner' },
                        { label: 'Builder', desc: 'Builder / Developer' },
                      ].map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            setOwnerRole(item.label);
                            setListerType(item.label === 'Builder' ? 'Builder' : 'Owner');
                          }}
                          className={`rounded-2xl border p-3 text-left transition-all duration-200 cursor-pointer ${
                            ownerRole === item.label
                              ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-md shadow-[#1f4d3f]/15 ring-1 ring-[#1f4d3f]/10'
                              : 'bg-white text-[#17324D] border-[#d8cba9] hover:-translate-y-0.5 hover:border-[#1f4d3f]/50 hover:shadow-sm'
                          }`}
                        >
                          <span className="block text-xs font-extrabold">{item.label}</span>
                          <span className={`mt-0.5 block text-[10px] font-normal ${ownerRole === item.label ? 'text-emerald-100' : 'text-slate-500'}`}>
                            {item.desc}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 1. Full Name */}
                  <div className="space-y-1.5">
                    <label className="text-xs font-black text-[#17324D] flex items-center justify-between">
                      <span>2. Owner / Builder Full Name * <FieldInfoTip text="Enter your full legal name as printed on Aadhaar or PAN." example="Rahul Sharma" /></span>
                      <span className="text-[10px] text-slate-500 font-medium">As on Govt ID</span>
                    </label>
                    <input
                      type="text"
                      value={ownerFullName}
                      onChange={(e) => {
                        setOwnerFullName(e.target.value);
                        if (stepErrors.ownerFullName) setStepErrors((prev) => ({ ...prev, ownerFullName: '' }));
                      }}
                      placeholder="e.g. Rahul Sharma"
                      className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-xs font-semibold focus:ring-2 focus:ring-[#1f4d3f] outline-none ${
                        stepErrors.ownerFullName ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                      }`}
                    />
                    {stepErrors.ownerFullName && (
                      <p className="text-rose-600 text-[11px] font-bold">⚠️ {stepErrors.ownerFullName}</p>
                    )}
                  </div>

                  {/* 3. Primary Mobile & WhatsApp */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Primary Mobile */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-[#17324D] flex items-center justify-between">
                        <span>3. Primary Mobile Number * <FieldInfoTip text="Enter your active 10-digit mobile number for tenant calls." example="9830144520" /></span>
                        <span className="text-[10px] text-slate-500 font-medium">10 digits</span>
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-xs font-bold text-slate-500">+91</span>
                        <input
                          type="tel"
                          maxLength={10}
                          value={ownerPhone}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            setOwnerPhone(val);
                            if (sameAsPhone) setOwnerWhatsapp(val);
                            if (stepErrors.ownerPhone) setStepErrors((prev) => ({ ...prev, ownerPhone: '' }));
                          }}
                          placeholder="9830144520"
                          className={`w-full pl-12 pr-3.5 py-2.5 rounded-xl border bg-white text-xs font-semibold focus:ring-2 focus:ring-[#1f4d3f] outline-none ${
                            stepErrors.ownerPhone ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                      </div>
                      {stepErrors.ownerPhone && (
                        <p className="text-rose-600 text-[11px] font-bold">⚠️ {stepErrors.ownerPhone}</p>
                      )}
                    </div>

                    {/* WhatsApp Number */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-black text-[#17324D]">4. WhatsApp Number * <FieldInfoTip text="Enter your 10-digit WhatsApp number for tenant inquiries." example="9830144520" /></label>
                        <label className="flex items-center gap-1.5 text-[11px] font-bold text-[#1f4d3f] cursor-pointer">
                          <input
                            type="checkbox"
                            checked={sameAsPhone}
                            onChange={(e) => {
                              setSameAsPhone(e.target.checked);
                              if (e.target.checked) setOwnerWhatsapp(ownerPhone);
                            }}
                            className="rounded text-[#1f4d3f] focus:ring-[#1f4d3f]"
                          />
                          <span>Same as Mobile</span>
                        </label>
                      </div>
                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-xs font-bold text-slate-500">+91</span>
                        <input
                          type="tel"
                          maxLength={10}
                          disabled={sameAsPhone}
                          value={sameAsPhone ? ownerPhone : ownerWhatsapp}
                          onChange={(e) => {
                            const val = e.target.value.replace(/\D/g, '');
                            setOwnerWhatsapp(val);
                            if (stepErrors.ownerWhatsapp) setStepErrors((prev) => ({ ...prev, ownerWhatsapp: '' }));
                          }}
                          placeholder="9830144520"
                          className={`w-full pl-12 pr-3.5 py-2.5 rounded-xl border bg-white text-xs font-semibold focus:ring-2 focus:ring-[#1f4d3f] outline-none disabled:bg-slate-100 disabled:text-slate-500 ${
                            stepErrors.ownerWhatsapp ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                      </div>
                      {stepErrors.ownerWhatsapp && (
                        <p className="text-rose-600 text-[11px] font-bold">⚠️ {stepErrors.ownerWhatsapp}</p>
                      )}
                    </div>
                  </div>

                  {/* 4. Email & Alternate Phone */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Email */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-[#17324D]">5. Email Address * <FieldInfoTip text="Enter a valid email for verification & booking alerts." example="owner@example.com" /></label>
                      <input
                        type="email"
                        value={ownerEmail}
                        onChange={(e) => {
                          setOwnerEmail(e.target.value);
                          if (stepErrors.ownerEmail) setStepErrors((prev) => ({ ...prev, ownerEmail: '' }));
                        }}
                        placeholder="owner@example.com"
                        className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-xs font-semibold focus:ring-2 focus:ring-[#1f4d3f] outline-none ${
                          stepErrors.ownerEmail ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                        }`}
                      />
                      {stepErrors.ownerEmail && (
                        <p className="text-rose-600 text-[11px] font-bold">⚠️ {stepErrors.ownerEmail}</p>
                      )}
                    </div>

                    {/* Alternate Phone */}
                    <div className="space-y-1.5">
                      <label className="text-xs font-black text-[#17324D] flex items-center justify-between">
                        <span>6. Alternate / Emergency Phone <FieldInfoTip text="Optional backup 10-digit number if primary is unreachable." example="9830011223" /></span>
                        <span className="text-[10px] text-slate-400 font-medium">Optional</span>
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3 text-xs font-bold text-slate-500">+91</span>
                        <input
                          type="tel"
                          maxLength={10}
                          value={ownerAltPhone}
                          onChange={(e) => setOwnerAltPhone(e.target.value.replace(/\D/g, ''))}
                          placeholder="Optional second number"
                          className="w-full pl-12 pr-3.5 py-2.5 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold focus:ring-2 focus:ring-[#1f4d3f] outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==============================================================
                  STEP 3: RENTAL DETAILS
                  ============================================================== */}
              {currentStep === 3 && (
                <div className="space-y-4">
                  {/* 1. Monthly Rent */}
                  <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-1.5">
                    <label className="block text-xs font-black text-amber-950">
                      1. Monthly Rent (₹ / month) <span className="text-rose-500">*</span>
                      <FieldInfoTip text="Enter the monthly rent in rupees per room/bed/flat." example="8500" />
                    </label>
                    <div className="relative max-w-xs">
                      <span className="absolute left-3.5 top-2.5 text-base font-black text-[#0b2545]">₹</span>
                      <input
                        type="number"
                        value={monthlyRent}
                        onChange={(e) => setMonthlyRent(e.target.value)}
                        placeholder="e.g. 8500"
                        className="w-full pl-8 pr-4 py-2.5 rounded-xl border border-amber-300 bg-white text-base font-black text-[#0b2545] focus:outline-none focus:ring-2 focus:ring-[#FF9A1F]"
                      />
                    </div>
                    {stepErrors.monthlyRent && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.monthlyRent}</p>
                    )}
                  </div>

                  {/* 2. Security Deposit (Advance) */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      2. Security Deposit (Advance) <span className="text-rose-500">*</span>
                      <FieldInfoTip text="Enter refundable advance deposit in ₹, or select No Deposit." example="17000 (2 months rent)" />
                    </label>
                    <div className="flex items-center gap-3 mb-2">
                      <button
                        type="button"
                        onClick={() => setDepositOption('amount')}
                        className={`px-4 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          depositOption === 'amount'
                            ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                            : 'bg-white text-[#17324D] border-[#d8cba9]'
                        }`}
                      >
                        Enter Deposit (₹)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDepositOption('none');
                          setDepositAmount('0');
                        }}
                        className={`px-4 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          depositOption === 'none'
                            ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                            : 'bg-white text-[#17324D] border-[#d8cba9]'
                        }`}
                      >
                        ✨ No Deposit (Zero Advance)
                      </button>
                    </div>

                    {depositOption === 'amount' && (
                      <div className="relative max-w-xs">
                        <span className="absolute left-3 top-2 text-xs font-bold text-slate-500">₹</span>
                        <input
                          type="number"
                          value={depositAmount}
                          onChange={(e) => {
                            setDepositAmount(e.target.value);
                            if (stepErrors.depositAmount) setStepErrors((prev) => ({ ...prev, depositAmount: '' }));
                          }}
                          placeholder="e.g. 17000"
                          className={`w-full pl-7 pr-3 py-2 rounded-xl border bg-white text-xs font-semibold ${
                            stepErrors.depositAmount ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                      </div>
                    )}
                    {stepErrors.depositAmount && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.depositAmount}</p>
                    )}
                  </div>

                  {/* 3. Maintenance */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      3. Maintenance Charges <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {['Included in Rent', 'Extra'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setMaintenanceOption(opt);
                            if (stepErrors.maintenance) setStepErrors((prev) => ({ ...prev, maintenance: '' }));
                          }}
                          className={`py-1.5 px-4 rounded-xl border text-xs font-bold transition cursor-pointer ${
                            maintenanceOption === opt
                              ? 'bg-[#0b2545] text-white border-[#0b2545] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                      {maintenanceOption === 'Extra' && (
                        <input
                          type="number"
                          value={extraMaintenanceAmount}
                          onChange={(e) => {
                            setExtraMaintenanceAmount(e.target.value);
                            if (stepErrors.maintenance) setStepErrors((prev) => ({ ...prev, maintenance: '' }));
                          }}
                          placeholder="Extra ₹/month"
                          className={`w-36 px-3 py-1.5 rounded-xl border bg-white text-xs font-semibold ${
                            stepErrors.maintenance ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                          }`}
                        />
                      )}
                    </div>
                    {stepErrors.maintenance && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.maintenance}</p>
                    )}
                  </div>

                  {/* 4. Electricity */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      4. Electricity <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setElectricityOption('Included');
                          if (stepErrors.electricity) setStepErrors((prev) => ({ ...prev, electricity: '' }));
                        }}
                        className={`py-1.5 px-4 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          electricityOption === 'Included'
                            ? 'bg-[#0b2545] text-white border-[#0b2545] shadow-xs'
                            : 'bg-white text-[#17324D] border-[#d8cba9]'
                        }`}
                      >
                        Included in Rent
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setElectricityOption('Excluded');
                          if (stepErrors.electricity) setStepErrors((prev) => ({ ...prev, electricity: '' }));
                        }}
                        className={`py-1.5 px-4 rounded-xl border text-xs font-bold transition cursor-pointer ${
                          electricityOption === 'Excluded'
                            ? 'bg-[#0b2545] text-white border-[#0b2545] shadow-xs'
                            : 'bg-white text-[#17324D] border-[#d8cba9]'
                        }`}
                      >
                        Excluded (Sub-meter Basis)
                      </button>

                      {electricityOption === 'Excluded' && (
                        <div className="flex items-center gap-1.5 text-xs font-bold">
                          <span>₹</span>
                          <input
                            type="number"
                            value={electricityUnitRate}
                            onChange={(e) => {
                              setElectricityUnitRate(e.target.value);
                              if (stepErrors.electricity) setStepErrors((prev) => ({ ...prev, electricity: '' }));
                            }}
                            className={`w-16 px-2 py-1.5 rounded-xl border bg-white text-center font-bold ${
                              stepErrors.electricity ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                            }`}
                          />
                          <span className="text-slate-600">per unit &amp; Monthly Pay</span>
                        </div>
                      )}
                    </div>
                    {stepErrors.electricity && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.electricity}</p>
                    )}
                  </div>

                  {/* 5. Water Charges */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      5. Water Charges <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {['Included', 'Exclude (Depending on Headcount/Roommates)'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setWaterOption(opt);
                            if (stepErrors.water) setStepErrors((prev) => ({ ...prev, water: '' }));
                          }}
                          className={`py-2 px-3 rounded-xl border font-bold text-center transition cursor-pointer ${
                            waterOption === opt
                              ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {stepErrors.water && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.water}</p>
                    )}
                  </div>

                  {/* 6. WiFi Charges */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      6. WiFi Charges <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {['Included', 'Exclude (Depending on Headcount/Roommates)'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setWifiOption(opt);
                            if (stepErrors.wifi) setStepErrors((prev) => ({ ...prev, wifi: '' }));
                          }}
                          className={`py-2 px-3 rounded-xl border font-bold text-center transition cursor-pointer ${
                            wifiOption === opt
                              ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9]'
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {stepErrors.wifi && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.wifi}</p>
                    )}
                  </div>

                  {/* 7. Minimum Stay (Months) */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1">
                      7. Minimum Stay (in Months) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={minimumStayMonths}
                        onChange={(e) => {
                          setMinimumStayMonths(e.target.value);
                          if (stepErrors.minimumStay) setStepErrors((prev) => ({ ...prev, minimumStay: '' }));
                        }}
                        placeholder="e.g. 6"
                        className={`w-32 px-3 py-2 rounded-xl border bg-white text-xs font-semibold ${
                          stepErrors.minimumStay ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                        }`}
                      />
                      <span className="text-xs font-semibold text-slate-500">
                        (0 = no minimum stay, 1 = 1 month, 6 = 6 months etc.)
                      </span>
                    </div>
                    {stepErrors.minimumStay && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.minimumStay}</p>
                    )}
                  </div>

                  {/* 8. Consideration Limit (Due Rent Payment) */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1">
                      8. Consideration Limit (Due Rent Payment Grace Period in Months) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        value={dueGraceLimit}
                        onChange={(e) => {
                          setDueGraceLimit(e.target.value);
                          if (stepErrors.dueGraceLimit) setStepErrors((prev) => ({ ...prev, dueGraceLimit: '' }));
                        }}
                        placeholder="e.g. 1"
                        className={`w-32 px-3 py-2 rounded-xl border bg-white text-xs font-semibold ${
                          stepErrors.dueGraceLimit ? 'border-rose-500 bg-rose-50/30' : 'border-[#d8cba9]'
                        }`}
                      />
                      <span className="text-xs font-semibold text-slate-500">
                        (0 = no grace period, 1 = 1 month, 2 = 2 months etc.)
                      </span>
                    </div>
                    {stepErrors.dueGraceLimit && (
                      <p className="text-rose-600 text-[11px] font-bold mt-1">⚠️ {stepErrors.dueGraceLimit}</p>
                    )}
                  </div>

                  {/* 9. Furnishing Amenities (Shown ONLY when Semi-furnished or Fully furnished - Required) */}
                  {(furnishing === 'Semi-furnished' || furnishing === 'Fully furnished') && (
                    <div className={`p-4 rounded-2xl bg-white border space-y-3 ${
                      stepErrors.furnishingItems ? 'border-rose-500 bg-rose-50/20' : 'border-[#e5dac4]'
                    }`}>
                      <div>
                        <label className="block text-xs font-black text-[#17324D] mb-2">
                          9. Furnishing Amenities <span className="text-rose-500">*</span>
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                          {[...new Set(['AC', 'TV', 'Beds', 'Wardrobe', 'Light', 'Fans', 'Geyser', 'Fridge', 'Curtains', 'Study Table', ...customFurnishingList])].map((item) => {
                            const checked = furnishingItems.includes(item);
                            return (
                              <label key={item} className="flex items-center gap-1.5 cursor-pointer font-semibold text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    if (e.target.checked) setFurnishingItems([...furnishingItems, item]);
                                    else setFurnishingItems(furnishingItems.filter((x) => x !== item));
                                    if (stepErrors.furnishingItems) setStepErrors((prev) => ({ ...prev, furnishingItems: '' }));
                                  }}
                                  className="rounded text-[#1f4d3f]"
                                />
                                <span>{item}</span>
                              </label>
                            );
                          })}
                        </div>
                        {stepErrors.furnishingItems && (
                          <p className="text-rose-600 text-[11px] font-bold mt-2">⚠️ {stepErrors.furnishingItems}</p>
                        )}
                      </div>

                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={customFurnishingInput}
                          onChange={(e) => setCustomFurnishingInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && customFurnishingInput.trim()) {
                              e.preventDefault();
                              const val = customFurnishingInput.trim();
                              if (!customFurnishingList.includes(val)) setCustomFurnishingList((prev) => [...prev, val]);
                              if (!furnishingItems.includes(val)) setFurnishingItems((prev) => [...prev, val]);
                              setCustomFurnishingInput('');
                            }
                          }}
                          placeholder="Add custom furnishing item (e.g. Sofa, Microwave)"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#d8cba9] bg-[#fcfaf5] text-xs font-semibold"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const val = customFurnishingInput.trim();
                            if (!val) return;
                            if (!customFurnishingList.includes(val)) setCustomFurnishingList((prev) => [...prev, val]);
                            if (!furnishingItems.includes(val)) setFurnishingItems((prev) => [...prev, val]);
                            setCustomFurnishingInput('');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#1f4d3f] text-white text-xs font-bold cursor-pointer hover:bg-[#15382e]"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 10. Some Rules */}
                  <div className="p-4 rounded-2xl bg-white border border-[#e5dac4] space-y-4">
                    <div className="space-y-2">
                      <label className="block text-xs font-black text-[#17324D]">
                        Some Rules <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {[
                          { key: 'pets', label: 'Pets allowed' },
                          { key: 'visitors', label: 'Visitors allowed' },
                          { key: 'smoking', label: 'Smoking allowed' },
                          { key: 'alcohol', label: 'Alcohol allowed' },
                          { key: 'party', label: 'Party / Event allowed' },
                        ].map((r) => (
                          <div key={r.key} className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#fcfaf5] border border-[#e5dac4]">
                            <span className="font-semibold text-slate-700">{r.label}</span>
                            <div className="flex items-center gap-3">
                              {['Yes', 'No'].map((opt) => (
                                <label key={opt} className="flex items-center gap-1 cursor-pointer font-bold">
                                  <input
                                    type="radio"
                                    name={`rule_${r.key}`}
                                    checked={houseRulesMap[r.key] === opt}
                                    onChange={() => setHouseRulesMap({ ...houseRulesMap, [r.key]: opt })}
                                  />
                                  <span>{opt}</span>
                                </label>
                              ))}
                            </div>
                          </div>
                        ))}
                        <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#fcfaf5] border border-[#e5dac4]">
                          <span className="font-semibold text-slate-700">Last entry time</span>
                          <div className="relative">
                            <select
                              value={lastEntryTime}
                              onChange={(e) => setLastEntryTime(e.target.value)}
                              className="appearance-none px-3 py-1 pr-7 rounded-lg border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] text-xs font-bold text-[#0b2545] outline-none cursor-pointer"
                            >
                              <option value="No Curfew">No Curfew</option>
                              <option value="10:00 PM">10:00 PM</option>
                              <option value="10:30 PM">10:30 PM</option>
                              <option value="11:00 PM">11:00 PM</option>
                              <option value="12:00 AM">12:00 AM</option>
                            </select>
                            <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-[10px]">▼</span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#efe7d6]">
                        <label className="block text-[11px] font-bold text-slate-700 mb-1">
                          Additional Rules <span className="text-slate-400 font-semibold">(Optional)</span>
                        </label>
                        <textarea
                          rows={2}
                          value={rulesAndRegulations}
                          onChange={(e) => setRulesAndRegulations(e.target.value)}
                          placeholder="Optional extra rules (e.g. Quiet hours after 10:30 PM)"
                          className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-[#fcfaf5] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1f4d3f]"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ==============================================================
                  STEP 4: PHOTOS & DOCUMENTS UPLOAD
                  ============================================================== */}
              {currentStep === 4 && (
                <div className="space-y-5">
                  {/* 1. 5 Photos Specification */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <label className="text-xs font-black text-[#17324D] flex items-center gap-1.5">
                        <Camera size={15} className="text-[#1f4d3f]" />
                        <span>1. Property Photos (4 Mandatory, Balcony / Living Optional) *</span>
                      </label>
                      <span className="text-[10px] text-rose-600 font-bold">Bedroom, Bathroom, Kitchen &amp; Outside required</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {[
                        { label: 'Bedroom', state: photoBedroom, setter: setPhotoBedroom, errorKey: 'photoBedroom', required: true },
                        { label: 'Bathroom', state: photoBathroom, setter: setPhotoBathroom, errorKey: 'photoBathroom', required: true },
                        { label: 'Kitchen', state: photoKitchen, setter: setPhotoKitchen, errorKey: 'photoKitchen', required: true },
                        { label: 'Balcony / Living', state: photoLiving, setter: setPhotoLiving, errorKey: 'photoLiving', required: false },
                        { label: 'Outside of House', state: photoOutside, setter: setPhotoOutside, errorKey: 'photoOutside', required: true },
                      ].map((slot, index) => {
                        const isMissing = slot.required && !slot.state && (stepErrors.photos || stepErrors[slot.errorKey]);
                        return (
                          <div
                            key={slot.label}
                            className={`p-2.5 rounded-2xl border bg-white flex flex-col items-center justify-between min-h-[140px] text-center relative group transition ${
                              isMissing ? 'border-rose-500 bg-rose-50/20 shadow-xs ring-1 ring-rose-400' : 'border-[#d8cba9]'
                            }`}
                          >
                            <span className="text-[11px] font-black text-[#0b2545] mb-1">
                              {index + 1}. {slot.label} {slot.required && <span className="text-rose-500">*</span>}
                            </span>

                            {slot.state?.dataUrl ? (
                              <div className="relative w-full h-20 rounded-xl overflow-hidden border border-[#e8e0d3]">
                                <img
                                  src={slot.state.dataUrl}
                                  alt={slot.label}
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    slot.setter(null);
                                    delete mediaUploadPromisesRef.current[slot.errorKey];
                                  }}
                                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs shadow-xs"
                                  title="Remove photo"
                                >
                                  <X size={12} />
                                </button>
                              </div>
                            ) : (
                              <label className={`w-full h-20 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition ${
                                isMissing ? 'border-rose-400 bg-rose-50 hover:border-rose-600' : 'border-[#d8cba9] hover:border-[#1f4d3f] bg-[#fbf7ee]'
                              }`}>
                                <Camera size={20} className={isMissing ? 'text-rose-500' : 'text-slate-400 group-hover:text-[#1f4d3f]'} />
                                <span className={`text-[10px] font-bold mt-1 ${isMissing ? 'text-rose-600' : 'text-slate-500'}`}>Upload</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handlePhotoSelect(e, slot.setter, slot.label, slot.errorKey)}
                                  className="hidden"
                                />
                              </label>
                            )}

                            <span className={`text-[9px] mt-1 font-bold ${isMissing ? 'text-rose-600' : 'text-slate-400'}`}>
                              {slot.state ? `${slot.state.sizeKB} KB` : slot.required ? 'Required *' : 'Optional'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    {stepErrors.photos && (
                      <p className="text-rose-600 text-[11px] font-bold">⚠️ {stepErrors.photos}</p>
                    )}
                  </div>

                  {/* 2. Full Property Video */}
                  <div className={`p-3.5 rounded-2xl bg-white border space-y-2 transition ${
                    stepErrors.video && !videoFile ? 'border-rose-500 bg-rose-50/20 ring-1 ring-rose-400' : 'border-[#d8cba9]'
                  }`}>
                    <label className="text-xs font-black text-[#17324D] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Video size={15} className="text-[#FF9A1F]" />
                        <span>2. Full Property Video (Max 100MB) <span className="text-rose-500">*</span></span>
                      </span>
                      <span className="text-[10px] text-slate-500">Cover all portions of the property</span>
                    </label>

                    {videoFile ? (
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-[#f6efdf] border border-[#e8e0d3] text-xs">
                        <div className="flex items-center gap-2 truncate">
                          <Video size={16} className="text-[#1f4d3f] shrink-0" />
                          <span className="font-bold truncate">{videoFile.name}</span>
                          <span className="text-slate-500">({videoFile.sizeMB} MB)</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVideoFile(null);
                            videoUploadPromiseRef.current = null;
                          }}
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ) : (
                      <label className={`p-4 rounded-xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition text-center ${
                        stepErrors.video ? 'border-rose-400 bg-rose-50 hover:border-rose-600' : 'border-[#d8cba9] hover:border-[#FF9A1F] bg-[#fbf7ee]'
                      }`}>
                        <Upload size={22} className={stepErrors.video ? 'text-rose-500 mb-1' : 'text-slate-400 mb-1'} />
                        <b className={`text-xs ${stepErrors.video ? 'text-rose-900' : 'text-[#0b2545]'}`}>Upload Full Property Video *</b>
                        <span className={`text-[10px] ${stepErrors.video ? 'text-rose-700' : 'text-slate-500'}`}>MP4, WebM or MOV up to 100MB (Mandatory)</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          onChange={handleVideoSelect}
                          className="hidden"
                        />
                      </label>
                    )}
                    {videoError && <p className="text-rose-600 text-[11px] font-bold">⚠️ {videoError}</p>}
                    {stepErrors.video && !videoFile && <p className="text-rose-600 text-[11px] font-bold">⚠️ {stepErrors.video}</p>}
                  </div>

                  {/* 3. Owner Verification Documents (Tax Receipt Left, Electricity Bill Right, ID Proof Aadhar/Voter) */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#d8cba9] space-y-3">
                    <label className="text-xs font-black text-[#17324D] flex items-center gap-1.5">
                      <FileText size={15} className="text-[#FF9A1F]" />
                      <span>3. {ownerRole === 'Builder' ? 'Builder' : 'Owner'} Verification Documents <span className="text-rose-500">*</span></span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {/* Left: Property Tax Receipt */}
                      <div className={`p-2.5 rounded-xl border space-y-1.5 transition ${
                        stepErrors.taxReceipt && !taxReceipt ? 'bg-rose-50/50 border-rose-400 ring-1 ring-rose-400' : 'bg-[#fbf7ee] border-[#e5dac4]'
                      }`}>
                        <b className="text-[11px] text-[#0b2545] block">
                          Property Tax Receipt <span className="text-rose-500">*</span>
                        </b>
                        {taxReceipt ? (
                          <div className="flex items-center justify-between p-1.5 bg-white rounded-lg border border-emerald-200">
                            <span className="font-bold text-emerald-900 truncate">{taxReceipt.name}</span>
                            <button
                              type="button"
                              onClick={() => setTaxReceipt(null)}
                              className="text-rose-600 ml-2"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <label className={`py-2 px-3 rounded-lg border border-dashed bg-white flex items-center justify-center gap-1.5 cursor-pointer font-bold transition ${
                            stepErrors.taxReceipt ? 'border-rose-400 text-rose-700 hover:border-rose-600' : 'border-[#d8cba9] text-slate-600 hover:border-[#1f4d3f]'
                          }`}>
                            <Upload size={14} />
                            <span>Upload Tax Receipt (Required)</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleDocSelect(e, setTaxReceipt, 'taxReceipt')}
                              className="hidden"
                            />
                          </label>
                        )}
                        {stepErrors.taxReceipt && !taxReceipt && (
                          <p className="text-rose-600 text-[10px] font-bold">⚠️ {stepErrors.taxReceipt}</p>
                        )}
                      </div>

                      {/* Right: Electricity Bill Receipt */}
                      <div className={`p-2.5 rounded-xl border space-y-1.5 transition ${
                        stepErrors.electricityBill && !electricityBill ? 'bg-rose-50/50 border-rose-400 ring-1 ring-rose-400' : 'bg-[#fbf7ee] border-[#e5dac4]'
                      }`}>
                        <b className="text-[11px] text-[#0b2545] block">
                          Electricity Bill Receipt <span className="text-rose-500">*</span>
                        </b>
                        {electricityBill ? (
                          <div className="flex items-center justify-between p-1.5 bg-white rounded-lg border border-emerald-200">
                            <span className="font-bold text-emerald-900 truncate">{electricityBill.name}</span>
                            <button
                              type="button"
                              onClick={() => setElectricityBill(null)}
                              className="text-rose-600 ml-2"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <label className={`py-2 px-3 rounded-lg border border-dashed bg-white flex items-center justify-center gap-1.5 cursor-pointer font-bold transition ${
                            stepErrors.electricityBill ? 'border-rose-400 text-rose-700 hover:border-rose-600' : 'border-[#d8cba9] text-slate-600 hover:border-[#1f4d3f]'
                          }`}>
                            <Upload size={14} />
                            <span>Upload Electricity Bill (Required)</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleDocSelect(e, setElectricityBill, 'electricityBill')}
                              className="hidden"
                            />
                          </label>
                        )}
                        {stepErrors.electricityBill && !electricityBill && (
                          <p className="text-rose-600 text-[10px] font-bold">⚠️ {stepErrors.electricityBill}</p>
                        )}
                      </div>
                    </div>

                    {/* 3rd Doc: ID Proof (Aadhar / Voter) */}
                    <div className={`p-2.5 rounded-xl border space-y-2 transition ${
                      stepErrors.idProof && !idProof ? 'bg-rose-50/50 border-rose-400 ring-1 ring-rose-400' : 'bg-[#fbf7ee] border-[#e5dac4]'
                    }`}>
                      <b className="text-[11px] text-[#0b2545] flex items-center gap-1.5">
                        <ShieldCheck size={14} className="text-emerald-700" />
                        <span>ID Proof (Aadhar / Voter) <span className="text-rose-500">*</span></span>
                      </b>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div>
                          <label className="text-[11px] font-bold text-slate-600 block mb-1">Select ID Type:</label>
                          <div className="relative">
                            <select
                              value={idProofType === 'Voter Card' ? 'Voter Card' : 'Aadhar Card'}
                              onChange={(e) => setIdProofType(e.target.value)}
                              className="w-full appearance-none px-3.5 py-2 pr-9 rounded-xl border-2 border-[#1f4d3f]/45 bg-[#fbf7ee] hover:border-[#1f4d3f] focus:border-[#1f4d3f] focus:outline-none font-bold text-[#0b2545] cursor-pointer shadow-xs"
                            >
                              <option value="Aadhar Card">Aadhar Card</option>
                              <option value="Voter Card">Voter Card</option>
                            </select>
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#1f4d3f] font-black text-xs">▼</span>
                          </div>
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-slate-600 block mb-1">Upload ID Proof (Required) *</label>
                          {idProof ? (
                            <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                              <span className="font-bold text-emerald-900 truncate">{idProof.name}</span>
                              <button
                                type="button"
                                onClick={() => setIdProof(null)}
                                className="text-rose-600 ml-2"
                              >
                                <X size={14} />
                              </button>
                            </div>
                          ) : (
                            <label className={`w-full py-2 px-3 rounded-xl border border-dashed flex items-center justify-center gap-1.5 cursor-pointer font-bold transition ${
                              stepErrors.idProof ? 'border-rose-400 bg-rose-50 text-rose-700 hover:border-rose-600' : 'border-[#d8cba9] hover:border-[#1f4d3f] bg-white text-slate-600'
                            }`}>
                              <Upload size={14} />
                              <span>Choose ID File (Required)</span>
                              <input
                                type="file"
                                accept="image/*,.pdf"
                                onChange={(e) => handleDocSelect(e, setIdProof, 'idProof')}
                                className="hidden"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                      {stepErrors.idProof && !idProof && (
                        <p className="text-rose-600 text-[10px] font-bold">⚠️ {stepErrors.idProof}</p>
                      )}
                    </div>
                  </div>

                  {/* 4. Owner / Builder – Terms & Conditions & Declaration */}
                  <div className={`p-3.5 rounded-2xl border space-y-2 text-xs transition ${
                    stepErrors.declaration ? 'bg-rose-50/70 border-rose-300 ring-1 ring-rose-400' : 'bg-amber-50/70 border-amber-200'
                  }`}>
                    <b className={`font-black block ${stepErrors.declaration ? 'text-rose-950' : 'text-amber-950'}`}>
                      4. {ownerRole === 'Builder' ? 'Builder' : 'Owner'} – Terms &amp; Conditions · Declaration <span className="text-rose-500">*</span>
                    </b>
                    {[
                      { state: declAccurate, setter: setDeclAccurate, text: 'I confirm that all property details provided are true and accurate.' },
                      { state: declPermission, setter: setDeclPermission, text: 'I am the legal owner or authorized person to list this property.' },
                      { state: declVerificationDocs, setter: setDeclVerificationDocs, text: 'I agree to provide valid ownership or authorization documents for verification.' },
                      { state: declGenuineMedia, setter: setDeclGenuineMedia, text: 'I confirm that the property images, rent and security deposit details are genuine.' },
                      { state: declUpdateRemoved, setter: setDeclUpdateRemoved, text: 'I agree to update or remove the listing once the property is rented or unavailable.' },
                      { state: declTerms, setter: setDeclTerms, text: "I agree to the platform's Terms & Conditions and Privacy Policy." },
                    ].map((item, i) => (
                      <label key={i} className="flex items-start gap-2.5 cursor-pointer font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={item.state}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            item.setter(checked);
                            if (!checked) setDeclAllAgreed(false);
                            if (stepErrors.declaration) setStepErrors((prev) => ({ ...prev, declaration: '' }));
                          }}
                          className="mt-0.5 rounded text-[#1f4d3f] focus:ring-[#1f4d3f]"
                        />
                        <span>{item.text} <span className="text-rose-500">*</span></span>
                      </label>
                    ))}
                    <div className="pt-2 border-t border-amber-200/80">
                      <label className="flex items-start gap-2.5 cursor-pointer font-black text-[#0b2545]">
                        <input
                          type="checkbox"
                          checked={declAllAgreed}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setDeclAllAgreed(checked);
                            setDeclAccurate(checked);
                            setDeclPermission(checked);
                            setDeclVerificationDocs(checked);
                            setDeclGenuineMedia(checked);
                            setDeclUpdateRemoved(checked);
                            setDeclTerms(checked);
                            if (stepErrors.declaration) setStepErrors((prev) => ({ ...prev, declaration: '' }));
                          }}
                          className="mt-0.5 rounded text-[#1f4d3f] focus:ring-[#1f4d3f]"
                        />
                        <span>I have read and agree to all the above declarations. <span className="text-rose-500">*</span></span>
                      </label>
                    </div>
                    {stepErrors.declaration && (
                      <p className="text-rose-600 text-[11px] font-bold pt-1">⚠️ {stepErrors.declaration}</p>
                    )}
                  </div>
                </div>
              )}
              </div>
            </div>

            {stepErrors.submit && (
              <p className="text-xs font-bold text-rose-600 pt-2 text-right">⚠️ {stepErrors.submit}</p>
            )}

            {/* Bottom Actions Footer */}
            <div className="shrink-0 pt-3 border-t border-[#e8e0d3] flex items-center justify-between">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={handleBack}
                  className="px-5 py-2.5 rounded-xl border border-[#d8cba9] bg-white hover:bg-[#f6efdf] text-[#17324D] font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>Back</span>
                </button>
              ) : (
                <div />
              )}

              {currentStep < 4 ? (
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-6 py-2.5 rounded-xl bg-[#1f4d3f] hover:bg-[#16372c] text-white font-black text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Continue to Step {currentStep + 1}</span>
                  <ArrowRight size={14} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="px-7 py-3 rounded-xl bg-[#E85D04] hover:bg-[#d05303] text-white font-black text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <span>{isSubmitting ? 'Submitting to Admin...' : 'Submit Property for Verification'}</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  function setItemState(e, setter) {
    setter(e.target.checked);
  }
}
