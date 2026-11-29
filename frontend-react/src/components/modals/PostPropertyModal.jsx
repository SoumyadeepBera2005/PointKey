import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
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
  Edit3,
  ShieldCheck,
  FileCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { publishRealtime } from '../../services/realtimeSync';
import { compressImageToDataUrl, storeMediaBlob } from '../../utils/mediaStorage';

export default function PostPropertyModal({ isOpen, onClose, onSuccess }) {
  const { user, refreshUser, openAuthModal } = useAuth();
  const navigate = useNavigate();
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

  // 4. Location (Automatically / Live GPS)
  const [city, setCity] = useState('Kolkata');
  const [state, setState] = useState('West Bengal');
  const [pincode, setPincode] = useState('700149');
  const [liveLocation, setLiveLocation] = useState(null); // { lat, lng, accuracy, address, timestamp }
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');

  // 5. Address (Manually Enter)
  const [houseFlatNo, setHouseFlatNo] = useState('');
  const [buildingName, setBuildingName] = useState('');
  const [streetRoad, setStreetRoad] = useState('');
  const [locality, setLocality] = useState('Rajpur Sonarpur');
  const [landmark, setLandmark] = useState('');

  // 6. Property Area
  const [propertyArea, setPropertyArea] = useState('450');

  // 7. Property Age: New Construction | 0–5 years | 5–10 years | 10–20 years | 20+ years
  const [propertyAge, setPropertyAge] = useState('0–5 years');

  // 8. Floor: Ground Floor | 1st | 2nd | 3rd | 4+
  const [floorLevel, setFloorLevel] = useState('2nd');

  // 9. Roof Types: RCC / Concrete Roof | Asbestos Roof | Tin / Corrugated Sheet | Tile Roof
  const [roofType, setRoofType] = useState('RCC / Concrete Roof');

  // 10. Rules & Regulations
  const [rulesAndRegulations, setRulesAndRegulations] = useState(
    '1. Not allowed alcohol or smoking inside premises\n2. Quiet hours after 10:30 PM\n3. 1 Month advance notice before vacating'
  );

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
  // STEP 2: RENTAL DETAILS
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

  // 8. Consideration Limit (Due Rent Payment Grace Period)
  const [dueGraceLimit, setDueGraceLimit] = useState('1 Month');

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

  // Video Upload (Max 20MB)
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

  // 4 Declarations
  const [declAccurate, setDeclAccurate] = useState(false);
  const [declPermission, setDeclPermission] = useState(false);
  const [declTerms, setDeclTerms] = useState(false);
  const [declNoFraud, setDeclNoFraud] = useState(false);

  // Submission State
  const [stepErrors, setStepErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [createdProperty, setCreatedProperty] = useState(null);

  // Auto-fetch GPS on opening if not available
  useEffect(() => {
    if (isOpen && user && !liveLocation && !isFetchingLocation) {
      fetchLiveLocation();
    }
  }, [isOpen, user]);

  if (!isOpen || !user) return null;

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

  // Image compressor helper
  const handlePhotoSelect = async (e, setPhotoState, label) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 1280, 0.85);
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

  // Document file helper
  const handleDocSelect = (e, setDocState) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 15 * 1024 * 1024) {
      alert('File size exceeds 15MB limit. Please upload a smaller document.');
      return;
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
    if (file.size > 22 * 1024 * 1024) {
      setVideoError(`Video file size is ${sizeMB} MB. Please upload a video under 20MB.`);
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
  };

  // Step 1 validation
  const validateStep1 = () => {
    const errors = {};
    if (!propertyTitle.trim()) {
      errors.propertyTitle = 'Property title is required (e.g. Mukherjee PG, Uttam Bhavan).';
    }
    if (!locality.trim()) {
      errors.locality = 'Locality/Area name is required.';
    }
    if (!city.trim()) {
      errors.city = 'City is required.';
    }
    if (!propertyArea || Number(propertyArea) <= 0) {
      errors.propertyArea = 'Please enter approximate property area in sq ft.';
    }
    setStepErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Step 2 validation
  const validateStep2 = () => {
    const errors = {};
    if (!monthlyRent || Number(monthlyRent) <= 0) {
      errors.monthlyRent = 'Monthly rent amount is required.';
    }
    if (depositOption === 'amount' && (!depositAmount || Number(depositAmount) < 0)) {
      errors.depositAmount = 'Please enter security deposit amount or choose "No Deposit".';
    }
    setStepErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Step 3 validation
  const validateStep3 = () => {
    const errors = {};
    if (!photoBedroom && !photoLiving && !photoBathroom && !photoKitchen && !photoOutside) {
      errors.photos = 'Please upload at least 1 property photograph (Bedroom, Bathroom, etc.).';
    }
    if (!declAccurate || !declPermission || !declTerms || !declNoFraud) {
      errors.declaration = 'All 4 declarations must be checked before submitting.';
    }
    setStepErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Move between steps
  const handleNext = () => {
    if (currentStep === 1) {
      if (validateStep1()) {
        setCurrentStep(2);
        formContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (currentStep === 2) {
      if (validateStep2()) {
        setCurrentStep(3);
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
    if (!validateStep3()) return;

    setIsSubmitting(true);

    const rentNum = Number(monthlyRent);
    const depositNum = depositOption === 'none' ? 0 : Number(depositAmount || rentNum * 2);

    // Format full exact address
    const fullAddress = [
      houseFlatNo && `House/Room: ${houseFlatNo.trim()}`,
      buildingName && buildingName.trim(),
      streetRoad && streetRoad.trim(),
      locality.trim(),
      landmark && `Near ${landmark.trim()}`,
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

    // Compile all 5 photos
    const compiledPhotos = [
      photoBedroom && { label: 'Bedroom', name: photoBedroom.name, url: photoBedroom.dataUrl, preview: photoBedroom.dataUrl },
      photoBathroom && { label: 'Bathroom', name: photoBathroom.name, url: photoBathroom.dataUrl, preview: photoBathroom.dataUrl },
      photoKitchen && { label: 'Kitchen', name: photoKitchen.name, url: photoKitchen.dataUrl, preview: photoKitchen.dataUrl },
      photoLiving && { label: 'Balcony / Living Dining', name: photoLiving.name, url: photoLiving.dataUrl, preview: photoLiving.dataUrl },
      photoOutside && { label: 'Outside of House', name: photoOutside.name, url: photoOutside.dataUrl, preview: photoOutside.dataUrl },
    ].filter(Boolean);

    // Fallback cover url
    const coverUrl = compiledPhotos[0]?.url || 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=90';

    // Property Code Generator
    const prefix = propertyType === 'Flat' ? 'F' : propertyType === 'PG' ? 'PG' : propertyType === 'Mess' ? 'M' : 'R';
    const randomSuffix = Math.floor(10 + Math.random() * 90);
    const generatedCode = `${prefix}${randomSuffix}`;
    const generatedId = `prop-${Date.now()}`;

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
      floor: floorLevel,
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
      consideration_limit: dueGraceLimit,

      // Media & Documents
      cover_url: coverUrl,
      image: coverUrl,
      images: compiledPhotos.map((p) => p.url),
      image_urls: compiledPhotos.map((p) => p.url),
      site_photos: compiledPhotos.map((p) => p.url),
      photos: compiledPhotos,
      video_name: videoFile?.name || null,
      video_url: videoFile?.preview || null,
      video_size_mb: videoFile?.sizeMB || null,

      ownership_doc_type: ownershipDocType,
      ownership_doc_name: ownershipDoc?.name || null,
      ownership_doc_url: ownershipDoc?.dataUrl || null,

      electricity_bill_name: electricityBill?.name || null,
      electricity_bill_url: electricityBill?.dataUrl || null,

      tax_receipt_name: taxReceipt?.name || null,
      tax_receipt_url: taxReceipt?.dataUrl || null,

      id_proof_type: idProofType,
      id_proof_name: idProof?.name || null,
      id_proof_url: idProof?.dataUrl || null,

      // Status
      verification_status: 'PENDING',
      verified: false,
      booking_status: 'UNBOOKED',
      lister_type: listerType,
      created_at: new Date().toISOString(),

      // Owner details
      owner_id: user?.id || 'owner-guest',
      owner_name: user?.name || user?.full_name || 'Property Owner',
      owner_phone: user?.phone || '',
      owner_email: user?.email || '',

      // Complete structured specs stored in nearby_landmarks JSON column for backend compatibility
      nearby_landmarks: {
        property_type: propertyType,
        gender_spec: genderSpec,
        type_details: typeConfigDetail,
        food_plan: foodPlanDetail,
        furnishing,
        area_sqft: propertyArea,
        age: propertyAge,
        floor: floorLevel,
        roof: roofType,
        deposit_option: depositOption,
        deposit_amount: depositNum,
        maintenance: maintenanceOption,
        electricity: electricityOption,
        electricity_rate: electricityUnitRate,
        water: waterOption,
        wifi: wifiOption,
        minimum_stay: minimumStayMonths,
        grace_period: dueGraceLimit,
        ownership_doc: ownershipDocType,
        ownership_doc_name: ownershipDoc?.name || null,
        ownership_doc_url: ownershipDoc?.dataUrl || null,
        id_proof: idProofType,
        id_proof_name: idProof?.name || null,
        id_proof_url: idProof?.dataUrl || null,
        tax_receipt_name: taxReceipt?.name || null,
        tax_receipt_url: taxReceipt?.dataUrl || null,
        electricity_bill_name: electricityBill?.name || null,
        electricity_bill_url: electricityBill?.dataUrl || null,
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
          photos: propertyPayload.photos, // Preserve all 5 uploaded photos with labels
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
      if (res.data?.user) {
        localStorage.setItem('prent_user', JSON.stringify(res.data.user));
        window.dispatchEvent(new CustomEvent('prent_user_updated', { detail: res.data.user }));
        if (refreshUser) refreshUser();
      } else {
        // Fallback user role upgrade to OWNER upon posting
        const currentUser = JSON.parse(localStorage.getItem('prent_user') || 'null');
        if (currentUser) {
          const upgraded = { ...currentUser, role: 'OWNER', is_owner: true };
          localStorage.setItem('prent_user', JSON.stringify(upgraded));
          window.dispatchEvent(new CustomEvent('prent_user_updated', { detail: upgraded }));
          if (refreshUser) refreshUser();
        }
      }
    } catch (err) {
      console.warn('Backend API submission saved to local queue:', err);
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
    setIsSubmitting(false);
    setSubmitted(true);
    if (onSuccess) onSuccess(result);
  };

  const handleResetAndClose = () => {
    setCurrentStep(1);
    setSubmitted(false);
    setCreatedProperty(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={handleResetAndClose}
    >
      <div
        className="bg-[#fffaf0] border border-[#d8cba9] rounded-3xl max-w-3xl w-full p-5 sm:p-7 shadow-2xl relative my-6 text-[#17324D] animate-in fade-in zoom-in-95 duration-200 max-h-[92vh] flex flex-col"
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
          <div className="py-6 px-2 text-center space-y-4 my-auto">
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

            {/* Action Buttons: View Property / Edit Property / Done */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  handleResetAndClose();
                  if (createdProperty?.id) {
                    navigate(`/tenant/property/${createdProperty.id}`);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-[#0b2545] hover:bg-[#153858] text-white font-bold text-xs shadow-md transition flex items-center gap-1.5 cursor-pointer"
              >
                <Eye size={14} />
                <span>View Property</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setCurrentStep(1);
                }}
                className="px-5 py-2.5 rounded-xl bg-white border border-[#d8cba9] text-[#17324D] hover:bg-[#f6efdf] font-bold text-xs shadow-xs transition flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 size={14} />
                <span>Edit Property</span>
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
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-[#e0ece6] text-[#1f4d3f] text-[10px] font-extrabold uppercase tracking-wide">
                  NO BROKERS • ZERO BROKERAGE DIRECT LISTING
                </span>
                <span className="text-xs font-black text-[#FF9A1F]">
                  Step {currentStep} of 3
                </span>
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-[#17324D] mt-1">
                Post Your Property for Free in Just 3 Easy Steps!
              </h2>

              {/* Step Navigation Tabs */}
              <div className="grid grid-cols-3 gap-2 mt-3 text-xs font-black text-center">
                <div
                  className={`py-2 px-1 rounded-xl transition border ${
                    currentStep === 1
                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                      : currentStep > 1
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-white/60 text-slate-500 border-slate-200'
                  }`}
                >
                  <span>1. Location &amp; Property</span>
                </div>
                <div
                  className={`py-2 px-1 rounded-xl transition border ${
                    currentStep === 2
                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                      : currentStep > 2
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : 'bg-white/60 text-slate-500 border-slate-200'
                  }`}
                >
                  <span>2. Rental Details</span>
                </div>
                <div
                  className={`py-2 px-1 rounded-xl transition border ${
                    currentStep === 3
                      ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-xs'
                      : 'bg-white/60 text-slate-500 border-slate-200'
                  }`}
                >
                  <span>3. Photos &amp; Documents</span>
                </div>
              </div>
            </div>

            {/* Scrollable Form Body */}
            <div ref={formContainerRef} className="flex-1 overflow-y-auto pr-1 py-1 space-y-5">
              {/* ==============================================================
                  STEP 1: LOCATION & PROPERTY DETAILS
                  ============================================================== */}
              {currentStep === 1 && (
                <div className="space-y-4">
                  {/* Are you an Owner or a Builder? (Top Selection) */}
                  <div className="p-3 sm:p-3.5 bg-white rounded-2xl border-2 border-[#d8cba9] shadow-2xs">
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-black text-[#17324D] flex items-center gap-1.5">
                        <Building size={14} className="text-[#FF9A1F]" />
                        <span>Are you an Owner or a Builder?</span> <span className="text-rose-500">*</span>
                      </label>
                      <span className="text-[10px] text-[#1f4d3f] font-black uppercase tracking-wider bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        {listerType === 'Builder' ? '🏗️ Builder Selected' : '🏠 Owner Selected'}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setListerType('Owner')}
                        className={`p-3 rounded-xl border-2 font-black text-xs flex items-center gap-2.5 transition cursor-pointer ${
                          listerType === 'Owner'
                            ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-md ring-2 ring-[#1f4d3f]/25'
                            : 'bg-slate-50 text-[#17324D] border-slate-200 hover:border-slate-400 hover:bg-slate-100'
                        }`}
                      >
                        <span className="text-2xl">🏠</span>
                        <div className="text-left">
                          <span className="block text-xs font-extrabold leading-tight">Property Owner</span>
                          <span className={`block text-[10px] font-medium leading-tight ${listerType === 'Owner' ? 'text-emerald-100' : 'text-slate-500'}`}>
                            Individual Landlord
                          </span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setListerType('Builder')}
                        className={`p-3 rounded-xl border-2 font-black text-xs flex items-center gap-2.5 transition cursor-pointer ${
                          listerType === 'Builder'
                            ? 'bg-[#1f4d3f] text-white border-[#1f4d3f] shadow-md ring-2 ring-[#1f4d3f]/25'
                            : 'bg-slate-50 text-[#17324D] border-slate-200 hover:border-slate-400 hover:bg-slate-100'
                        }`}
                      >
                        <span className="text-2xl">🏗️</span>
                        <div className="text-left">
                          <span className="block text-xs font-extrabold leading-tight">Builder / Developer</span>
                          <span className={`block text-[10px] font-medium leading-tight ${listerType === 'Builder' ? 'text-emerald-100' : 'text-slate-500'}`}>
                            Real Estate Company
                          </span>
                        </div>
                      </button>
                    </div>
                  </div>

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
                    <div className="grid grid-cols-3 gap-2">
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
                        <span>⚙️</span> Specific Details for: <span className="text-[#FF9A1F] font-black">{propertyType}</span>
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
                          </label>
                          <select
                            value={roomOccupancy}
                            onChange={(e) => setRoomOccupancy(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                          >
                            <option value="Single Room + Attached Bathroom + Private Kitchen">Single Room + Attached Bathroom + Private Kitchen</option>
                            <option value="Single Room + Shared Bathroom + Shared Kitchen">Single Room + Shared Bathroom + Shared Kitchen</option>
                            <option value="Double Sharing + Shared Bathroom + Shared Kitchen">Double Sharing + Shared Bathroom + Shared Kitchen</option>
                            <option value="Triple Sharing + Shared Bathroom + Shared Kitchen">Triple Sharing + Shared Bathroom + Shared Kitchen</option>
                            <option value="(4+) Sharing + Shared Bathroom + Shared Kitchen">(4+) Sharing + Shared Bathroom + Shared Kitchen</option>
                            <option value="Family Rooms + Private Bathroom + Private Kitchen">Family Rooms + Private Bathroom + Private Kitchen</option>
                          </select>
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
                          <div className="grid grid-cols-5 gap-1.5">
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
                          </label>
                          <select
                            value={pgType}
                            onChange={(e) => setPgType(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                          >
                            <option value="Students & Working Bachelors PG">Students &amp; Working Bachelors PG</option>
                            <option value="Students PG">Students PG</option>
                            <option value="Working Bachelors PG">Working Bachelors PG</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            PG Occupancy <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={pgOccupancy}
                            onChange={(e) => setPgOccupancy(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                          >
                            <option value="Single Room + Attached Bathroom">Single Room + Attached Bathroom</option>
                            <option value="Single Room + Shared Bathroom">Single Room + Shared Bathroom</option>
                            <option value="Double Sharing + Shared Bathroom">Double Sharing + Shared Bathroom</option>
                            <option value="Triple Sharing + Shared Bathroom">Triple Sharing + Shared Bathroom</option>
                            <option value="(4+) Sharing + Shared Bathroom">(4+) Sharing + Shared Bathroom</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Food Plan (Include in Rent Amount) <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={pgFoodPlan}
                            onChange={(e) => setPgFoodPlan(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                          >
                            <option value="Breakfast + Lunch + Snacks + Dinner Included">Breakfast + Lunch + Snacks + Dinner Included</option>
                            <option value="Breakfast + Lunch + Dinner Included">Breakfast + Lunch + Dinner Included</option>
                            <option value="Lunch + Dinner Included">Lunch + Dinner Included</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* === MESS SPECIFIC === */}
                    {propertyType === 'Mess' && (
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Mess Type <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={messType}
                            onChange={(e) => setMessType(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                          >
                            <option value="Students & Working Bachelors Mess">Students &amp; Working Bachelors Mess</option>
                            <option value="Students Mess">Students Mess</option>
                            <option value="Working Bachelors Mess">Working Bachelors Mess</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Mess Occupancy <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={messOccupancy}
                            onChange={(e) => setMessOccupancy(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                          >
                            <option value="Single Room + Attached Bathroom">Single Room + Attached Bathroom</option>
                            <option value="Single Room + Shared Bathroom">Single Room + Shared Bathroom</option>
                            <option value="Double Sharing + Shared Bathroom">Double Sharing + Shared Bathroom</option>
                            <option value="Triple Sharing + Shared Bathroom">Triple Sharing + Shared Bathroom</option>
                            <option value="(4+) Sharing + Shared Bathroom">(4+) Sharing + Shared Bathroom</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-[#17324D] mb-1">
                            Food Plan (Exclude in Rent Amount) <span className="text-rose-500">*</span>
                          </label>
                          <select
                            value={messFoodPlan}
                            onChange={(e) => setMessFoodPlan(e.target.value)}
                            className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                          >
                            <option value="Breakfast + Lunch + Snacks + Dinner Excluded">Breakfast + Lunch + Snacks + Dinner Excluded (Available on demand)</option>
                            <option value="Breakfast + Lunch + Dinner Excluded">Breakfast + Lunch + Dinner Excluded</option>
                            <option value="Lunch + Dinner Excluded">Lunch + Dinner Excluded</option>
                            <option value="Cook & Kitchen Facility Available">Cook &amp; Kitchen Facility Available</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Furnishing Selection (Applies to all) */}
                    <div>
                      <label className="block text-xs font-bold text-[#17324D] mb-1">
                        Furnishing Status <span className="text-rose-500">*</span>
                      </label>
                      <div className="grid grid-cols-3 gap-2">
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

                  {/* 4. Location (Automatic via Live GPS) */}
                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                        <MapPin size={15} className="text-emerald-700" />
                        <span>4. Live GPS Property Location (Google Maps Pin) *</span>
                      </label>

                      <button
                        type="button"
                        onClick={fetchLiveLocation}
                        disabled={isFetchingLocation}
                        className="px-3 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-black transition cursor-pointer flex items-center gap-1 shadow-xs"
                      >
                        <Navigation size={12} className={isFetchingLocation ? 'animate-spin' : ''} />
                        <span>{isFetchingLocation ? 'Fetching...' : liveLocation ? 'Re-fetch GPS' : 'Fetch GPS Pin'}</span>
                      </button>
                    </div>

                    {liveLocation ? (
                      <div className="p-2.5 rounded-xl bg-white border border-emerald-200 text-xs text-emerald-950 font-semibold space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          <span>Lat: {liveLocation.lat}°, Lng: {liveLocation.lng}° (±{liveLocation.accuracy}m)</span>
                        </div>
                        <p className="text-[11px] text-slate-500">{liveLocation.address}</p>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-600">
                        {locationError || 'Click "Fetch GPS Pin" to automatically capture exact Google Maps coordinates.'}
                      </p>
                    )}

                    {/* Auto-filled Location Fields */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div>
                        <span className="text-[10px] font-bold text-slate-600 block">City *</span>
                        <input
                          type="text"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8cba9] bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-600 block">State *</span>
                        <input
                          type="text"
                          value={state}
                          onChange={(e) => setState(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8cba9] bg-white text-xs font-semibold"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-bold text-slate-600 block">Pincode *</span>
                        <input
                          type="text"
                          value={pincode}
                          onChange={(e) => setPincode(e.target.value)}
                          className="w-full px-2.5 py-1.5 rounded-lg border border-[#d8cba9] bg-white text-xs font-semibold"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 5. Address (Manually Enter) */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      5. Detailed Address (Manually Enter) <span className="text-rose-500">*</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <input
                        type="text"
                        value={houseFlatNo}
                        onChange={(e) => setHouseFlatNo(e.target.value)}
                        placeholder="House / Flat / Room No."
                        className="px-3 py-2 rounded-xl border border-[#d8cba9] bg-white font-semibold"
                      />
                      <input
                        type="text"
                        value={buildingName}
                        onChange={(e) => setBuildingName(e.target.value)}
                        placeholder="Building / Apartment Name"
                        className="px-3 py-2 rounded-xl border border-[#d8cba9] bg-white font-semibold"
                      />
                      <input
                        type="text"
                        value={streetRoad}
                        onChange={(e) => setStreetRoad(e.target.value)}
                        placeholder="Street / Road / Lane"
                        className="px-3 py-2 rounded-xl border border-[#d8cba9] bg-white font-semibold"
                      />
                      <input
                        type="text"
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        placeholder="Locality / Area Name *"
                        className="px-3 py-2 rounded-xl border border-[#d8cba9] bg-white font-semibold"
                      />
                      <input
                        type="text"
                        value={landmark}
                        onChange={(e) => setLandmark(e.target.value)}
                        placeholder="Nearby Landmark (e.g. Near Metro / Market)"
                        className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#d8cba9] bg-white font-semibold"
                      />
                    </div>
                  </div>

                  {/* 6. Property Area */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1">
                      6. Property Area (in sq ft) <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={propertyArea}
                        onChange={(e) => setPropertyArea(e.target.value)}
                        placeholder="e.g. 120"
                        className="w-40 px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                      />
                      <span className="text-xs font-bold text-slate-500">sq ft</span>
                    </div>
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
                          onClick={() => setFloorLevel(flr)}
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

                  {/* 10. Rules & Regulations */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1">
                      10. Rules &amp; Regulations
                    </label>
                    <textarea
                      rows={3}
                      value={rulesAndRegulations}
                      onChange={(e) => setRulesAndRegulations(e.target.value)}
                      placeholder="1. Not allowed alcohol&#10;2. Not allowed Pets&#10;3. Visitors only till 9:30 PM"
                      className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#1f4d3f]"
                    />
                    <span className="text-[11px] text-slate-500">
                      Manually enter house rules line-by-line (e.g. 1. Not allowed alcohol, 2. No pets).
                    </span>
                  </div>
                </div>
              )}

              {/* ==============================================================
                  STEP 2: RENTAL DETAILS
                  ============================================================== */}
              {currentStep === 2 && (
                <div className="space-y-4">
                  {/* 1. Monthly Rent */}
                  <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-1.5">
                    <label className="block text-xs font-black text-amber-950">
                      1. Monthly Rent (₹ / month) <span className="text-rose-500">*</span>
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
                          onChange={(e) => setDepositAmount(e.target.value)}
                          placeholder="e.g. 17000"
                          className="w-full pl-7 pr-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                        />
                      </div>
                    )}
                  </div>

                  {/* 3. Maintenance */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      3. Maintenance Charges
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      {['Included in Rent', 'Extra'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setMaintenanceOption(opt)}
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
                          onChange={(e) => setExtraMaintenanceAmount(e.target.value)}
                          placeholder="Extra ₹/month"
                          className="w-36 px-3 py-1.5 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                        />
                      )}
                    </div>
                  </div>

                  {/* 4. Electricity */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      4. Electricity
                    </label>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setElectricityOption('Included')}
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
                        onClick={() => setElectricityOption('Excluded')}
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
                            onChange={(e) => setElectricityUnitRate(e.target.value)}
                            className="w-16 px-2 py-1.5 rounded-xl border border-[#d8cba9] bg-white text-center font-bold"
                          />
                          <span className="text-slate-600">per unit &amp; Monthly Pay</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 5. Water Charges */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      5. Water Charges
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {['Included', 'Exclude (Depending on Headcount/Roommates)'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setWaterOption(opt)}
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
                  </div>

                  {/* 6. WiFi Charges */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      6. WiFi Charges
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {['Included', 'Exclude (Depending on Headcount/Roommates)'].map((opt) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setWifiOption(opt)}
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
                  </div>

                  {/* 7. Minimum Stay (Months) */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1">
                      7. Minimum Stay (in Months)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={minimumStayMonths}
                        onChange={(e) => setMinimumStayMonths(e.target.value)}
                        placeholder="e.g. 6"
                        className="w-32 px-3 py-2 rounded-xl border border-[#d8cba9] bg-white text-xs font-semibold"
                      />
                      <span className="text-xs font-semibold text-slate-500">
                        (0 = no minimum stay, 1 = 1 month, 6 = 6 months etc.)
                      </span>
                    </div>
                  </div>

                  {/* 8. Consideration Limit (Due Rent Payment) */}
                  <div>
                    <label className="block text-xs font-black text-[#17324D] mb-1.5">
                      8. Consideration Limit (Due Rent Payment Grace Period)
                    </label>
                    <div className="flex flex-wrap gap-2 text-xs">
                      {['1 Month', '2 Months', '3 Months', '4 Months', '5 Months', '6+ Months'].map((limit) => (
                        <button
                          key={limit}
                          type="button"
                          onClick={() => setDueGraceLimit(limit)}
                          className={`py-1.5 px-3 rounded-xl border font-bold transition cursor-pointer ${
                            dueGraceLimit === limit
                              ? 'bg-[#FF9A1F] text-white border-[#FF9A1F] shadow-xs'
                              : 'bg-white text-[#17324D] border-[#d8cba9] hover:bg-[#f6efdf]'
                          }`}
                        >
                          {limit}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* ==============================================================
                  STEP 3: PHOTOS & DOCUMENTS UPLOAD
                  ============================================================== */}
              {currentStep === 3 && (
                <div className="space-y-5">
                  {/* 1. 5 Photos Specification */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-black text-[#17324D] flex items-center gap-1.5">
                        <Camera size={15} className="text-[#1f4d3f]" />
                        <span>1. Property Photos (5 Different Angles) *</span>
                      </label>
                      <span className="text-[10px] text-slate-500 font-bold">All 5 areas recommended</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {[
                        { label: 'Bedroom', state: photoBedroom, setter: setPhotoBedroom },
                        { label: 'Bathroom', state: photoBathroom, setter: setPhotoBathroom },
                        { label: 'Kitchen', state: photoKitchen, setter: setPhotoKitchen },
                        { label: 'Balcony / Living', state: photoLiving, setter: setPhotoLiving },
                        { label: 'Outside of House', state: photoOutside, setter: setPhotoOutside },
                      ].map((slot, index) => (
                        <div
                          key={slot.label}
                          className="p-2.5 rounded-2xl border border-[#d8cba9] bg-white flex flex-col items-center justify-between min-h-[140px] text-center relative group"
                        >
                          <span className="text-[11px] font-black text-[#0b2545] mb-1">
                            {index + 1}. {slot.label}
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
                                onClick={() => slot.setter(null)}
                                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center text-xs shadow-xs"
                                title="Remove photo"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ) : (
                            <label className="w-full h-20 rounded-xl border-2 border-dashed border-[#d8cba9] hover:border-[#1f4d3f] bg-[#fbf7ee] flex flex-col items-center justify-center cursor-pointer transition">
                              <Camera size={20} className="text-slate-400 group-hover:text-[#1f4d3f]" />
                              <span className="text-[10px] font-bold text-slate-500 mt-1">Upload</span>
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => handlePhotoSelect(e, slot.setter, slot.label)}
                                className="hidden"
                              />
                            </label>
                          )}

                          <span className="text-[9px] text-slate-400 mt-1">
                            {slot.state ? `${slot.state.sizeKB} KB` : 'Required'}
                          </span>
                        </div>
                      ))}
                    </div>
                    {stepErrors.photos && (
                      <p className="text-rose-600 text-[11px] font-bold">⚠️ {stepErrors.photos}</p>
                    )}
                  </div>

                  {/* 2. Video Upload */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#d8cba9] space-y-2">
                    <label className="text-xs font-black text-[#17324D] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Video size={15} className="text-[#FF9A1F]" />
                        <span>2. Property Walkthrough Video (Max 20MB)</span>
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
                          onClick={() => setVideoFile(null)}
                          className="text-rose-600 hover:text-rose-800 p-1"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ) : (
                      <label className="p-4 rounded-xl border-2 border-dashed border-[#d8cba9] hover:border-[#FF9A1F] bg-[#fbf7ee] flex flex-col items-center justify-center cursor-pointer transition text-center">
                        <Upload size={22} className="text-slate-400 mb-1" />
                        <b className="text-xs text-[#0b2545]">Upload Walkthrough Video</b>
                        <span className="text-[10px] text-slate-500">MP4, WebM or MOV up to 20MB</span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/quicktime"
                          onChange={handleVideoSelect}
                          className="hidden"
                        />
                      </label>
                    )}
                    {videoError && <p className="text-rose-600 text-[11px] font-bold">{videoError}</p>}
                  </div>

                  {/* 3. Ownership Document */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#d8cba9] space-y-2">
                    <label className="text-xs font-black text-[#17324D] flex items-center gap-1.5">
                      <FileCheck size={15} className="text-[#1f4d3f]" />
                      <span>3. Ownership Document</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-[11px] font-bold text-slate-600 block mb-1">Select Document Type:</span>
                        <select
                          value={ownershipDocType}
                          onChange={(e) => setOwnershipDocType(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white font-semibold"
                        >
                          <option value="Registered Sale Deed">Registered Sale Deed</option>
                          <option value="Gift / Partition Deed">Gift / Partition Deed</option>
                          <option value="Allotment / Conveyance Letter">Allotment / Conveyance Letter</option>
                          <option value="Inheritance / Succession Document">Inheritance / Succession Document</option>
                        </select>
                      </div>

                      <div>
                        <span className="text-[11px] font-bold text-slate-600 block mb-1">Upload Document (PDF / Image):</span>
                        {ownershipDoc ? (
                          <div className="flex items-center justify-between p-2 rounded-xl bg-emerald-50 border border-emerald-200">
                            <span className="font-bold text-emerald-900 truncate">{ownershipDoc.name}</span>
                            <button
                              type="button"
                              onClick={() => setOwnershipDoc(null)}
                              className="text-rose-600 ml-2"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        ) : (
                          <label className="w-full py-2 px-3 rounded-xl border border-dashed border-[#d8cba9] hover:border-[#1f4d3f] bg-[#fbf7ee] flex items-center justify-center gap-1.5 cursor-pointer font-bold text-slate-600">
                            <Upload size={14} />
                            <span>Choose Document File</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleDocSelect(e, setOwnershipDoc)}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 4. Supporting Documents (Electricity Bill & Tax Receipt) */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#d8cba9] space-y-2">
                    <label className="text-xs font-black text-[#17324D] flex items-center gap-1.5">
                      <FileText size={15} className="text-[#FF9A1F]" />
                      <span>4. Supporting Verification Documents</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      {/* Electricity Bill */}
                      <div className="p-2.5 rounded-xl bg-[#fbf7ee] border border-[#e5dac4] space-y-1.5">
                        <b className="text-[11px] text-[#0b2545] block">Previous Month Electricity Bill</b>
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
                          <label className="py-2 px-3 rounded-lg border border-dashed border-[#d8cba9] bg-white flex items-center justify-center gap-1.5 cursor-pointer font-bold text-slate-600 hover:border-[#1f4d3f]">
                            <Upload size={14} />
                            <span>Upload Electric Bill</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleDocSelect(e, setElectricityBill)}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>

                      {/* Tax Receipt */}
                      <div className="p-2.5 rounded-xl bg-[#fbf7ee] border border-[#e5dac4] space-y-1.5">
                        <b className="text-[11px] text-[#0b2545] block">Property Tax Receipt</b>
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
                          <label className="py-2 px-3 rounded-lg border border-dashed border-[#d8cba9] bg-white flex items-center justify-center gap-1.5 cursor-pointer font-bold text-slate-600 hover:border-[#1f4d3f]">
                            <Upload size={14} />
                            <span>Upload Tax Receipt</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleDocSelect(e, setTaxReceipt)}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 5. ID Proof */}
                  <div className="p-3.5 rounded-2xl bg-white border border-[#d8cba9] space-y-2">
                    <label className="text-xs font-black text-[#17324D] flex items-center gap-1.5">
                      <ShieldCheck size={15} className="text-emerald-700" />
                      <span>5. Owner / Lister ID Proof</span>
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-[11px] font-bold text-slate-600 block mb-1">Select ID Type:</span>
                        <select
                          value={idProofType}
                          onChange={(e) => setIdProofType(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-[#d8cba9] bg-white font-semibold"
                        >
                          <option value="Aadhar Card">Aadhar Card</option>
                          <option value="Voter Card">Voter Card</option>
                          <option value="Pan Card">Pan Card</option>
                          <option value="Ration Card">Ration Card</option>
                        </select>
                      </div>

                      <div>
                        <span className="text-[11px] font-bold text-slate-600 block mb-1">Upload ID Proof:</span>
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
                          <label className="w-full py-2 px-3 rounded-xl border border-dashed border-[#d8cba9] hover:border-[#1f4d3f] bg-[#fbf7ee] flex items-center justify-center gap-1.5 cursor-pointer font-bold text-slate-600">
                            <Upload size={14} />
                            <span>Choose ID File</span>
                            <input
                              type="file"
                              accept="image/*,.pdf"
                              onChange={(e) => handleDocSelect(e, setIdProof)}
                              className="hidden"
                            />
                          </label>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 6. 4 Declarations (All Required by Document) */}
                  <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2 text-xs">
                    <b className="text-amber-950 font-black block">6. Required Owner Declarations:</b>
                    {[
                      { state: declAccurate, setter: setDeclAccurate, text: 'I confirm that the information provided is accurate.' },
                      { state: declPermission, setter: setDeclPermission, text: 'I confirm that I have the right/permission to list this property.' },
                      { state: declTerms, setter: setDeclTerms, text: "I agree to the platform's Terms & Conditions and Listing Policy." },
                      { state: declNoFraud, setter: setDeclNoFraud, text: 'I understand that misleading or fraudulent listings may be removed.' },
                    ].map((item, i) => (
                      <label key={i} className="flex items-start gap-2.5 cursor-pointer font-semibold text-slate-800">
                        <input
                          type="checkbox"
                          checked={item.state}
                          onChange={(e) => setItemState(e, item.setter)}
                          className="mt-0.5 rounded text-[#1f4d3f] focus:ring-[#1f4d3f]"
                        />
                        <span>{item.text}</span>
                      </label>
                    ))}
                    {stepErrors.declaration && (
                      <p className="text-rose-600 text-[11px] font-bold pt-1">⚠️ {stepErrors.declaration}</p>
                    )}
                  </div>
                </div>
              )}
            </div>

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

              {currentStep < 3 ? (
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
