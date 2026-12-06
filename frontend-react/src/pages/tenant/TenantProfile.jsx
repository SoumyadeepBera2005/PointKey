import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ChevronRight, Undo2, History, MapPin, Heart, Star, Receipt, Settings, ShieldCheck, LifeBuoy, Info, FileText, LogOut, CalendarClock, Loader2, Camera, Pencil, Mail, PlusCircle,
} from 'lucide-react';
import Navbar from '../../components/common/Navbar';
import BottomNav from '../../components/common/BottomNav';
import Badge from '../../components/ui/Badge';
import Toast from '../../components/common/Toast';
import RatingStars from '../../components/ui/RatingStars';
import Modal from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
import api from '../../services/api';
import { formatINR } from '../../utils/currencyFormatter';
import { formatDate } from '../../utils/dateTimestampHelper';
import { compressImageToDataUrl } from '../../utils/mediaStorage';

export default function TenantProfile() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [modal, setModal] = useState(null); // 'refunds' | 'history' | 'visits' | 'ratings' | 'receipts' | 'settings' | 'support' | 'about' | 'terms'
  const [refunds, setRefunds] = useState([]);
  const [visits, setVisits] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [toast, setToast] = useState(null);
  const [busy, setBusy] = useState(false);
  const [phoneInput, setPhoneInput] = useState(user?.phone || '');
  const [phoneCode, setPhoneCode] = useState('');
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneDevOtp, setPhoneDevOtp] = useState('');
  const [emailInput, setEmailInput] = useState(user?.email || '');
  const [emailCode, setEmailCode] = useState('');
  const [emailStage, setEmailStage] = useState('');
  const [emailDevOtp, setEmailDevOtp] = useState('');

  const extStorageKey = user?.id ? `pk_profile_ext:${user.id}` : 'pk_profile_ext:guest';
  const loadExtProfile = () => {
    try {
      return JSON.parse(localStorage.getItem(extStorageKey) || '{}') || {};
    } catch {
      return {};
    }
  };
  const [profilePhoto, setProfilePhoto] = useState(() => loadExtProfile().profilePhoto || '');
  const [fullNameInput, setFullNameInput] = useState(user?.full_name || '');
  const [usernameInput, setUsernameInput] = useState(() => loadExtProfile().username || '');
  const [bioInput, setBioInput] = useState(() => loadExtProfile().bio || '');
  const [altPhoneInput, setAltPhoneInput] = useState(() => loadExtProfile().altPhone || '');
  const [whatsappInput, setWhatsappInput] = useState(user?.whatsapp_number || user?.phone || '');
  const [sameWhatsapp, setSameWhatsapp] = useState(() => {
    const ext = loadExtProfile();
    return ext.sameWhatsapp !== undefined ? Boolean(ext.sameWhatsapp) : true;
  });
  const [dobInput, setDobInput] = useState(() => loadExtProfile().dob || '');
  const [ageInput, setAgeInput] = useState(() => loadExtProfile().age || '');
  const [genderInput, setGenderInput] = useState(user?.tenant_gender || '');
  const [addressLine1, setAddressLine1] = useState(() => loadExtProfile().addressLine1 || '');
  const [addressLine2, setAddressLine2] = useState(() => loadExtProfile().addressLine2 || '');

  useEffect(() => {
    if (user?.phone) setPhoneInput(user.phone);
    if (user?.email) setEmailInput(user.email);
    if (user?.full_name) setFullNameInput(user.full_name);
    if (user?.whatsapp_number) setWhatsappInput(user.whatsapp_number);
    else if (user?.phone && sameWhatsapp) setWhatsappInput(user.phone);
    if (user?.tenant_gender) setGenderInput(user.tenant_gender);
    const ext = loadExtProfile();
    if (ext.profilePhoto) setProfilePhoto(ext.profilePhoto);
    if (ext.username) setUsernameInput(ext.username);
    if (ext.bio) setBioInput(ext.bio);
    if (ext.altPhone) setAltPhoneInput(ext.altPhone);
    if (ext.dob) setDobInput(ext.dob);
    if (ext.age) setAgeInput(ext.age);
    if (ext.addressLine1) setAddressLine1(ext.addressLine1);
    if (ext.addressLine2) setAddressLine2(ext.addressLine2);
  }, [user?.id, user?.phone, user?.email, user?.full_name, user?.whatsapp_number, user?.tenant_gender]);

  const handleProfilePhotoChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 400, 0.82);
      setProfilePhoto(dataUrl);
    } catch {
      setToast({ type: 'error', message: 'Could not process image. Please choose JPG or PNG.' });
    }
  };

  const handleDobChange = (val) => {
    setDobInput(val);
    if (val) {
      const birth = new Date(val);
      if (!Number.isNaN(birth.getTime())) {
        const today = new Date();
        let years = today.getFullYear() - birth.getFullYear();
        const m = today.getMonth() - birth.getMonth();
        if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) years -= 1;
        if (years >= 0 && years <= 120) setAgeInput(String(years));
      }
    }
  };

  const handleResetProfileForm = () => {
    const ext = loadExtProfile();
    setProfilePhoto(ext.profilePhoto || '');
    setFullNameInput(user?.full_name || '');
    setUsernameInput(ext.username || '');
    setBioInput(ext.bio || '');
    setEmailInput(user?.email || '');
    setPhoneInput(user?.phone || '');
    setAltPhoneInput(ext.altPhone || '');
    setWhatsappInput(user?.whatsapp_number || user?.phone || '');
    setSameWhatsapp(ext.sameWhatsapp !== undefined ? Boolean(ext.sameWhatsapp) : true);
    setDobInput(ext.dob || '');
    setAgeInput(ext.age || '');
    setGenderInput(user?.tenant_gender || '');
    setAddressLine1(ext.addressLine1 || '');
    setAddressLine2(ext.addressLine2 || '');
    setToast({ type: 'info', message: 'Form reset to saved profile.' });
  };

  const handleSaveProfileForm = async (e) => {
    e.preventDefault();
    if (!fullNameInput.trim()) {
      setToast({ type: 'error', message: 'Please enter your full name.' });
      return;
    }
    setBusy(true);
    try {
      const finalWhatsapp = sameWhatsapp ? phoneInput : whatsappInput;
      try {
        localStorage.setItem(
          extStorageKey,
          JSON.stringify({
            profilePhoto,
            username: usernameInput.trim(),
            bio: bioInput.trim(),
            altPhone: altPhoneInput.trim(),
            sameWhatsapp,
            dob: dobInput,
            age: ageInput,
            addressLine1: addressLine1.trim(),
            addressLine2: addressLine2.trim(),
          })
        );
      } catch {}

      await api.patch('/auth/profile', {
        full_name: fullNameInput.trim(),
        whatsapp_number: finalWhatsapp.trim(),
        tenant_gender: genderInput || undefined,
      });
      await refreshUser();
      setToast({ type: 'success', message: 'Profile changes saved successfully!' });
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Could not save profile changes.' });
    } finally {
      setBusy(false);
    }
  };

  const open = async (key) => {
    setModal(key);
    const cacheKey = user?.id ? `pk_tenant_finance:${user.id}` : 'pk_tenant_finance_guest';
    try {
      const cachedRaw = sessionStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (Array.isArray(cached.receipts)) setReceipts(cached.receipts);
        if (Array.isArray(cached.refunds)) setRefunds(cached.refunds);
        if (Array.isArray(cached.visits)) setVisits(cached.visits);
      }
    } catch {}

    try {
      if (key === 'refunds') {
        const nextRefunds = (await api.get('/payments/my-refunds')).data.payments || [];
        setRefunds(nextRefunds);
      }
      if (key === 'visits') {
        const [visitRes, refundRes] = await Promise.all([api.get('/visits/mine'), api.get('/payments/my-refunds')]);
        const nextVisits = visitRes.data.visits || [];
        const nextRefunds = refundRes.data.payments || [];
        setVisits(nextVisits);
        setRefunds(nextRefunds);
      }
      if (key === 'receipts') {
        const nextReceipts = (await api.get('/payments/receipts')).data.receipts || [];
        setReceipts(nextReceipts);
      }
      if (key === 'payments') {
        const [receiptRes, visitRes] = await Promise.all([api.get('/payments/receipts'), api.get('/visits/mine')]);
        const nextReceipts = receiptRes.data.receipts || [];
        const nextVisits = visitRes.data.visits || [];
        const nextRefunds = nextReceipts.filter((r) => ['REFUND_REQUESTED', 'REFUNDED', 'SUCCESS'].includes(String(r.status).toUpperCase()));
        setReceipts(nextReceipts);
        setRefunds(nextRefunds);
        setVisits(nextVisits);
        try {
          sessionStorage.setItem(cacheKey, JSON.stringify({ receipts: nextReceipts, refunds: nextRefunds, visits: nextVisits }));
        } catch {}
      }
    } catch { /* ignore */ }
  };

  useEffect(() => {
    if (searchParams.get('tab') === 'payments') open('payments');
  }, [searchParams]);

  const requestPhoneOtp = async (event) => {
    event?.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/profile/phone/request-otp', { phone: phoneInput });
      setPhoneOtpSent(true);
      setPhoneCode('');
      setPhoneDevOtp(data.dev_otp || '');
      setToast({ type: 'success', message: data.message || 'OTP sent to your current email.' });
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Could not send verification code.' });
    } finally { setBusy(false); }
  };

  const verifyPhoneOtp = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.post('/auth/profile/phone/verify-otp', { code: phoneCode });
      await refreshUser();
      setPhoneOtpSent(false);
      setPhoneDevOtp('');
      setToast({ type: 'success', message: 'Phone number updated successfully.' });
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Phone verification failed.' });
    } finally { setBusy(false); }
  };

  const requestEmailOtp = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/profile/email/request-otp', { email: emailInput });
      setEmailStage(data.stage || 'current');
      setEmailCode('');
      setEmailDevOtp(data.dev_otp || '');
      setToast({ type: 'success', message: data.message || 'Verification code sent.' });
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Could not start email verification.' });
    } finally { setBusy(false); }
  };

  const verifyEmailOtp = async (event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post('/auth/profile/email/verify-otp', { code: emailCode });
      setEmailCode('');
      setEmailDevOtp(data.dev_otp || '');
      if (data.stage === 'new') {
        setEmailStage('new');
        setToast({ type: 'success', message: data.message });
      } else {
        await refreshUser();
        setEmailStage('');
        setEmailDevOtp('');
        setToast({ type: 'success', message: 'Email address updated successfully.' });
      }
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Email verification failed.' });
    } finally { setBusy(false); }
  };

  const requestVisitRefund = async (visit) => {
    if (!visit.payment_id) return setToast({ type: 'error', message: 'No payment is linked to this visit request.' });
    setBusy(true);
    try {
      await api.post(`/payments/${visit.payment_id}/refund`, { reason: 'Tenant did not like the room after the visit' });
      const [visitRes, refundRes] = await Promise.all([api.get('/visits/mine'), api.get('/payments/my-refunds')]);
      setVisits(visitRes.data.visits || []);
      setRefunds(refundRes.data.payments || []);
      setToast({ type: 'success', message: 'Refund request submitted. Track it under My Payments & Refunds.' });
    } catch (error) {
      setToast({ type: 'error', message: error.response?.data?.message || 'Could not submit refund request.' });
    } finally { setBusy(false); }
  };

  const MENU = [
    { key: 'payments', label: 'My Payments & Refunds', sub: 'Receipts, payment dates and refunds', icon: Receipt, tone: 'text-violet-600 bg-violet-50' },
    { key: 'refunds', label: 'My Refunds', sub: '100% refund tracker', icon: Undo2, tone: 'text-emerald-600 bg-emerald-50' },
    { key: 'visits', label: 'My Bookings', sub: 'Visit slots & status', icon: CalendarClock, tone: 'text-sky-600 bg-sky-50' },
    { key: 'receipts', label: 'Payment Receipts', sub: 'All Razorpay receipts', icon: Receipt, tone: 'text-violet-600 bg-violet-50' },
    { key: 'ratings', label: 'My Ratings', sub: 'Rate owners & properties', icon: Star, tone: 'text-amber-600 bg-amber-50' },
    { key: 'settings', label: 'Settings — Edit Details', sub: 'Name, WhatsApp, gender, occupation', icon: Settings, tone: 'text-slate-600 bg-slate-100' },
    { key: 'privacy', label: 'Privacy Center', sub: 'How pRent handles your data', icon: ShieldCheck, tone: 'text-emerald-700 bg-emerald-50' },
    { key: 'support', label: 'Help & Support', sub: 'FAQs, contact, report scam', icon: LifeBuoy, tone: 'text-blue-600 bg-blue-50' },
    { key: 'about', label: 'About Us', sub: 'Our mission & team', icon: Info, tone: 'text-slate-600 bg-slate-100' },
    { key: 'terms', label: 'Terms & Conditions', sub: 'Rental & refund terms', icon: FileText, tone: 'text-slate-600 bg-slate-100' },
  ];

  const settingsSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    const form = new FormData(e.target);
    try {
      await api.patch('/auth/profile', {
        full_name: form.get('full_name'),
        whatsapp_number: form.get('whatsapp_number'),
        tenant_gender: form.get('tenant_gender'),
        tenant_occupation: form.get('tenant_occupation'),
      });
      await refreshUser();
      setToast({ type: 'success', message: 'Profile updated successfully.' });
      setModal(null);
    } catch {
      setToast({ type: 'error', message: 'Update failed' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface pb-24 md:pb-0">
      <Navbar />
      <main className="mx-auto max-w-2xl px-3 sm:px-4 py-5 sm:py-6">
        <div className="glass-card flex items-center gap-3 sm:gap-4 p-4 sm:p-5">
          {profilePhoto ? (
            <img src={profilePhoto} alt={user?.full_name || 'Profile'} className="h-14 w-14 sm:h-16 sm:w-16 shrink-0 rounded-2xl object-cover border border-slate-200" />
          ) : (
            <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-trust text-xl sm:text-2xl font-black text-white">
              {user?.full_name?.[0]?.toUpperCase() || 'U'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base sm:text-lg font-extrabold text-slate-800">{user?.full_name}</h1>
            <p className="truncate text-xs text-slate-500">{user?.email}</p>
            <p className="text-xs text-slate-500">{user?.phone}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {user?.verification_status === 'VERIFIED' && <Badge tone="green">Verified</Badge>}
              <Badge tone="slate">{user?.tenant_gender || 'TENANT'}</Badge>
              {user?.tenant_occupation && <Badge tone="blue">{String(user.tenant_occupation).replace('_', ' ')}</Badge>}
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveProfileForm} className="mt-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm space-y-6">
          <div>
            <span className="text-[11px] font-black tracking-wider uppercase text-blue-600 block">
              PERSONAL INFORMATION
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">Edit your profile</h2>
            <p className="mt-1 text-xs text-slate-500">
              Keep your details up to date so tenants, owners and property partners can connect with you easily.
            </p>
          </div>

          {/* 1. Profile picture */}
          <div className="border-t border-slate-100 pt-5 space-y-3">
            <div className="flex items-center gap-2 text-sm font-black text-slate-800">
              <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <Camera size={13} />
              </span>
              <span>Profile picture</span>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-wrap items-center gap-4">
              {profilePhoto ? (
                <img src={profilePhoto} alt="Profile preview" className="w-20 h-20 rounded-2xl object-cover border border-slate-200 bg-white shrink-0" />
              ) : (
                <div className="w-20 h-20 rounded-2xl border border-slate-200 bg-white flex items-center justify-center text-slate-400 shrink-0">
                  <Camera size={28} />
                </div>
              )}
              <div className="flex-1 min-w-[200px] space-y-2">
                <div>
                  <p className="text-xs font-bold text-slate-800">Choose a profile photo</p>
                  <p className="text-[11px] text-slate-500">
                    Use a clear image so people can recognise your profile. JPG or PNG recommended.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition shadow-xs">
                    Upload photo
                    <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleProfilePhotoChange} className="hidden" />
                  </label>
                  <button
                    type="button"
                    onClick={() => setProfilePhoto('')}
                    className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 text-xs font-bold cursor-pointer transition"
                  >
                    Remove photo
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Basic information */}
          <div className="border-t border-slate-100 pt-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-black text-slate-800">
              <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <Pencil size={13} />
              </span>
              <span>Basic information</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-full-name">Full name</label>
                <input
                  id="edit-full-name"
                  type="text"
                  required
                  value={fullNameInput}
                  onChange={(e) => setFullNameInput(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-username">Username / Handle</label>
                <input
                  id="edit-username"
                  type="text"
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  placeholder="@yourusername"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <p className="text-[10px] text-slate-400 mt-1">Your unique public profile handle.</p>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-bio">Bio / About</label>
              <textarea
                id="edit-bio"
                rows={3}
                maxLength={240}
                value={bioInput}
                onChange={(e) => setBioInput(e.target.value)}
                placeholder="Write a short introduction about yourself..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none resize-y"
              />
              <p className="text-[10px] text-slate-400 mt-1">{bioInput.length}/240 characters</p>
            </div>
          </div>

          {/* 3. Contact details */}
          <div className="border-t border-slate-100 pt-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-black text-slate-800">
              <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <Mail size={13} />
              </span>
              <span>Contact details</span>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="profile-email">Email address</label>
              <div className="relative flex items-center">
                <input
                  id="profile-email"
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 pr-24 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
                <span className={`absolute right-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${user?.email ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'}`}>
                  • {user?.email ? 'Verified' : 'Unverified'}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="profile-phone">Primary phone number</label>
                <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden bg-white focus-within:border-blue-500">
                  <span className="px-3 py-2.5 bg-slate-50 border-r border-slate-200 text-xs font-bold text-slate-600">+91</span>
                  <input
                    id="profile-phone"
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => {
                      const v = e.target.value;
                      setPhoneInput(v);
                      if (sameWhatsapp) setWhatsappInput(v);
                    }}
                    placeholder="10-digit number"
                    className="w-full px-3 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-alt-phone">Alternative phone number</label>
                <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden bg-white focus-within:border-blue-500">
                  <span className="px-3 py-2.5 bg-slate-50 border-r border-slate-200 text-xs font-bold text-slate-600">+91</span>
                  <input
                    id="edit-alt-phone"
                    type="tel"
                    value={altPhoneInput}
                    onChange={(e) => setAltPhoneInput(e.target.value)}
                    placeholder="Optional number"
                    className="w-full px-3 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-whatsapp">WhatsApp number</label>
              <div className="flex items-center rounded-xl border border-slate-200 overflow-hidden bg-white focus-within:border-blue-500">
                <span className="px-3 py-2.5 bg-slate-50 border-r border-slate-200 text-xs font-bold text-slate-600">+91</span>
                <input
                  id="edit-whatsapp"
                  type="tel"
                  disabled={sameWhatsapp}
                  value={sameWhatsapp ? phoneInput : whatsappInput}
                  onChange={(e) => setWhatsappInput(e.target.value)}
                  placeholder="Enter WhatsApp number"
                  className="w-full px-3 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>
              <label className="mt-2 inline-flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sameWhatsapp}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSameWhatsapp(checked);
                    if (checked) setWhatsappInput(phoneInput);
                  }}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <span>WhatsApp number is the same as my primary phone number</span>
              </label>
            </div>
          </div>

          {/* 4. Other details */}
          <div className="border-t border-slate-100 pt-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-black text-slate-800">
              <span className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <PlusCircle size={13} />
              </span>
              <span>Other details</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-dob">Date of birth</label>
                <input
                  id="edit-dob"
                  type="date"
                  value={dobInput}
                  onChange={(e) => handleDobChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-age">Enter age</label>
                <input
                  id="edit-age"
                  type="number"
                  min="1"
                  max="120"
                  value={ageInput}
                  onChange={(e) => setAgeInput(e.target.value)}
                  placeholder="Enter age"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-gender">Gender</label>
                <select
                  id="edit-gender"
                  value={genderInput}
                  onChange={(e) => setGenderInput(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none cursor-pointer"
                >
                  <option value="">Select gender</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                  <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-addr1">
                Address line 1 <span className="font-normal text-slate-400">(House/Flat No., Building Name, Street/Road)</span>
              </label>
              <input
                id="edit-addr1"
                type="text"
                value={addressLine1}
                onChange={(e) => setAddressLine1(e.target.value)}
                placeholder="e.g. 42/3, Sunrise Apartment, Station Road"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1" htmlFor="edit-addr2">
                Address line 2 <span className="font-normal text-slate-400">(Area/Locality, Landmark, Post Office, City, PIN Code)</span>
              </label>
              <input
                id="edit-addr2"
                type="text"
                value={addressLine2}
                onChange={(e) => setAddressLine2(e.target.value)}
                placeholder="e.g. Rajpur, near Sonarpur Station, Kolkata - 700150"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 pt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-amber-600 shrink-0" />
              <span>Your personal information is handled securely and used according to the platform&apos;s privacy policy.</span>
            </p>
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={handleResetProfileForm}
                className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer transition"
              >
                Reset
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-black shadow-sm cursor-pointer transition disabled:opacity-50"
              >
                {busy ? 'Saving...' : 'Save changes →'}
              </button>
            </div>
          </div>
        </form>

        <div className="glass-card mt-4 divide-y divide-slate-100 overflow-hidden">
          {MENU.map(({ key, label, sub, icon: Icon, tone }) => (
            <button key={key} onClick={() => open(key)} className="flex w-full items-center gap-4 px-5 py-3.5 text-left transition hover:bg-slate-50">
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}`}><Icon size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-slate-800">{label}</span>
                <span className="block truncate text-[11px] text-slate-400">{sub}</span>
              </span>
              <ChevronRight size={18} className="text-slate-300" />
            </button>
          ))}
        </div>

        <button onClick={() => { logout(); navigate('/role-selection'); }} className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border border-red-200 bg-red-50 py-3 text-sm font-bold text-red-500 transition hover:bg-red-100">
          <LogOut size={18} /> Logout
        </button>
      </main>

      {/* Modals */}
      {modal === 'payments' && (
        <Modal title="My Payments & Refunds" onClose={() => setModal(null)}>
          {receipts.length === 0 ? <p className="text-sm text-slate-400">No payment receipts yet.</p> : (
            <ul className="space-y-2">{receipts.map((receipt) => {
              const refund = refunds.find((item) => String(item.id) === String(receipt.id));
              const visit = visits.find((item) => String(item.payment_id) === String(receipt.id));
              return (
                <li key={receipt.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-3 text-sm">
                  <span className="min-w-0"><b className="block truncate">{receipt.property_title || 'Property payment'}</b><span className="block text-xs text-slate-500">{formatDate(receipt.created_at)} · {receipt.payment_method || 'Payment'} · {receipt.gateway_txn_id || receipt.id}</span></span>
                  <span className="text-right"><b className="block">{formatINR(receipt.amount)}</b><span className="text-xs font-bold text-slate-500">{refund?.status || receipt.status}</span></span>
                  {visit && (Boolean(visit.refund_eligible) || String(visit.status).toUpperCase() === 'UNBOOKED' || Boolean(receipt.refund_eligible)) && receipt.status === 'SUCCESS' && !['REFUND_REQUESTED', 'REFUNDED'].includes(refund?.status) && (
                    <button type="button" disabled={busy} onClick={() => requestVisitRefund(visit)} className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-50">Request Refund</button>
                  )}
                </li>
              );
            })}</ul>
          )}
        </Modal>
      )}
      {modal === 'refunds' && (
        <Modal title="My Refunds" onClose={() => setModal(null)}>
          {refunds.length === 0 ? <p className="text-sm text-slate-400">No refund activity yet. If a room isn&apos;t confirmed, request a refund from the property page.</p> : (
            <ul className="space-y-2">{refunds.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm">
                <span><b>{r.property_title}</b><span className="block text-xs text-slate-400">{formatDate(r.created_at)} · {formatINR(r.amount)}</span></span>
                <Badge tone={r.status === 'REFUNDED' ? 'green' : 'amber'}>{r.status.replace('_', ' ')}</Badge>
              </li>
            ))}</ul>
          )}
        </Modal>
      )}
      {modal === 'visits' && (
        <Modal title="My Bookings & Visits" onClose={() => setModal(null)}>
          {visits.length === 0 ? <p className="text-sm text-slate-400">No visit requests yet. Unlock a property to book a slot.</p> : (
            <ul className="space-y-2">{visits.map((v) => (
              <li key={v.id} className="rounded-xl border border-slate-100 p-3 text-sm">
                <div className="flex items-center justify-between"><b>{v.property_title}</b><Badge tone={v.status === 'CONFIRMED' ? 'green' : v.status === 'CANCELLED' ? 'red' : 'amber'}>{v.status}</Badge></div>
                <p className="mt-1 text-xs text-slate-500">{formatDate(v.visit_date)} · {v.time_slot}</p>
                {v.payment_id && (Boolean(v.refund_eligible) || String(v.status).toUpperCase() === 'UNBOOKED') && !['REFUND_REQUESTED', 'REFUNDED'].includes(refunds.find((refund) => String(refund.id) === String(v.payment_id))?.status) && (
                  <button type="button" disabled={busy} onClick={() => requestVisitRefund(v)} className="mt-2 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-bold text-rose-700 disabled:opacity-50">Owner Unbooked? Request Refund</button>
                )}
              </li>
            ))}</ul>
          )}
        </Modal>
      )}
      {modal === 'receipts' && (
        <Modal title="Payment Receipts" onClose={() => setModal(null)}>
          {receipts.length === 0 ? <p className="text-sm text-slate-400">No payments yet.</p> : (
            <ul className="space-y-2">{receipts.map((r) => (
              <li key={r.id} className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm">
                <span><b>{r.property_title}</b><span className="block text-xs text-slate-400">{formatDate(r.created_at)} · {r.payment_method} · {r.gateway_txn_id}</span></span>
                <b className="text-trust">{formatINR(r.amount)}</b>
              </li>
            ))}</ul>
          )}
        </Modal>
      )}
      {modal === 'ratings' && (
        <Modal title="My Ratings" onClose={() => setModal(null)}>
          <p className="text-sm text-slate-500">Rate a property after your visit from its details page — your feedback keeps pRent trusted. Received ratings appear on your public profile.</p>
          <div className="mt-4"><RatingStars value={0} onChange={() => setToast({ type: 'info', message: 'Open a property page to rate it.' })} /></div>
        </Modal>
      )}
      {modal === 'settings' && (
        <Modal title="Settings — Edit Details" onClose={() => setModal(null)}>
          <form onSubmit={settingsSave} className="space-y-3">
            <label className="block"><span className="label">Full name</span><input name="full_name" defaultValue={user?.full_name} className="input" /></label>
            <label className="block"><span className="label">WhatsApp number</span><input name="whatsapp_number" defaultValue={user?.whatsapp_number || ''} className="input" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className="label">Gender</span>
                <select name="tenant_gender" defaultValue={user?.tenant_gender || ''} className="input"><option value="">—</option><option>MALE</option><option>FEMALE</option><option>FAMILY</option></select>
              </label>
              <label className="block"><span className="label">Occupation</span>
                <select name="tenant_occupation" defaultValue={user?.tenant_occupation || ''} className="input"><option value="">—</option><option>STUDENT</option><option>WORKING_PROFESSIONAL</option><option>FAMILY</option></select>
              </label>
            </div>
            <button type="submit" disabled={busy} className="btn-primary w-full">{busy ? <Loader2 className="animate-spin" size={18} /> : 'Save changes'}</button>
          </form>
        </Modal>
      )}
      {modal === 'privacy' && (
        <Modal title="Privacy Center" onClose={() => setModal(null)}>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600">
            <li>Your phone/email are shared with an owner only after you unlock a property.</li>
            <li>Exact addresses and owner contacts are stripped from API responses until payment (privacyGuard).</li>
            <li>Verification images are used solely for ownership checks.</li>
            <li>You can request account deletion anytime via Help &amp; Support.</li>
          </ul>
        </Modal>
      )}
      {modal === 'support' && (
        <Modal title="Help & Support" onClose={() => setModal(null)}>
          <p className="text-sm text-slate-600">Email <b>care@prent.in</b> or call <b>+91 90000 00000</b> (9 AM–9 PM). To report a scam, use the <b>Report a scam</b> button on any property page — it goes straight to pRent Admin&apos;s scam queue.</p>
        </Modal>
      )}
      {modal === 'about' && (
        <Modal title="About Us" onClose={() => setModal(null)}>
          <p className="text-sm text-slate-600">pRent exists to make renting safe: AI-verified owners, privacy-gated details, timestamped photos and a 100% refund guarantee if your room isn&apos;t confirmed.</p>
        </Modal>
      )}
      {modal === 'terms' && (
        <Modal title="Terms & Conditions" onClose={() => setModal(null)}>
          <ul className="list-disc space-y-2 pl-5 text-sm text-slate-600">
            <li>Unlock payments are refundable in full if the room is not confirmed.</li>
            <li>Verified listings may be removed only by pRent Administration.</li>
            <li>Misuse (fake reports, payment fraud) leads to permanent blocking.</li>
            <li>pRent is a marketplace; rental agreements are between tenant and owner.</li>
          </ul>
        </Modal>
      )}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      <BottomNav />
    </div>
  );
}
