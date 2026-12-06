import { useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import HomeMateChatbot from './components/ai/HomeMateChatbot';

import TenantHome from './pages/tenant/TenantHome';
import {
  preloadSearchResults,
  preloadPropertyDetails,
  preloadPaymentCheckout,
  preloadVisitBooking,
  preloadTenantProfile,
  preloadTenantChats,
  warmTenantRoutes,
} from './utils/routePreloaders';

const SearchResults = lazy(preloadSearchResults);
const PropertyDetails = lazy(preloadPropertyDetails);
const PaymentCheckout = lazy(preloadPaymentCheckout);
const VisitBooking = lazy(preloadVisitBooking);
const TenantProfile = lazy(preloadTenantProfile);
const TenantChats = lazy(preloadTenantChats);

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const ManageTenants = lazy(() => import('./pages/admin/ManageTenants'));
const ManageOwners = lazy(() => import('./pages/admin/ManageOwners'));
const ManageProperties = lazy(() => import('./pages/admin/ManageProperties'));
const AdminProfile = lazy(() => import('./pages/admin/AdminProfile'));

function RequireRole({ roles }) {
  const { user, openAuthModal } = useAuth();
  const location = useLocation();

  if (!user) {
    setTimeout(() => {
      if (roles.includes('ADMIN')) {
        openAuthModal?.('admin', 'admin', 'Please log in as Admin to access this panel.');
      } else {
        openAuthModal?.('input', 'tenant', 'Please log in to continue.');
      }
    }, 120);

    return <Navigate to="/" state={{ from: location }} replace />;
  }

  const userRole = (user.role || 'TENANT').toUpperCase();
  const isAllowed = roles.some((r) => {
    const target = r.toUpperCase();
    if (userRole === target) return true;
    if (target === 'TENANT' && (userRole.includes('TENANT') || userRole.includes('OWNER') || userRole.includes('BUILDER'))) return true;
    if (target === 'OWNER' && (userRole.includes('OWNER') || userRole.includes('BUILDER'))) return true;
    if (userRole === 'ADMIN') return true;
    return false;
  });

  if (!isAllowed) {
    return <Navigate to="/" replace />;
  }
  return <Outlet />;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;
  return <TenantHome />;
}

function AuthRedirect() {
  const { openAuthModal } = useAuth();
  useEffect(() => {
    openAuthModal?.('input', 'tenant');
  }, [openAuthModal]);
  return <Navigate to="/" replace />;
}

function AdminLoginRedirect() {
  const { openAuthModal } = useAuth();
  useEffect(() => {
    openAuthModal?.('admin', 'admin', 'Admin authentication required.');
  }, [openAuthModal]);
  return <Navigate to="/" replace />;
}

export default function App() {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const idleId = window.requestIdleCallback(warmTenantRoutes, { timeout: 2000 });
      return () => window.cancelIdleCallback(idleId);
    }
    const timer = window.setTimeout(warmTenantRoutes, 800);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#f6f1e7] flex items-center justify-center text-xs font-bold text-[#0b2545]">Loading...</div>}>
      <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/tenant" element={<TenantHome />} />
      <Route path="/tenant/search" element={<SearchResults />} />
      <Route path="/tenant/property/:id" element={<PropertyDetails />} />

      {/* Auth route redirects to main UI and opens Login/Signup Modal */}
      <Route path="/auth" element={<AuthRedirect />} />
      <Route path="/splash" element={<Navigate to="/" replace />} />
      <Route path="/onboarding" element={<Navigate to="/" replace />} />
      <Route path="/role-selection" element={<Navigate to="/" replace />} />
      <Route path="/admin/login" element={<AdminLoginRedirect />} />

      {/* Checkout and Visit Booking: Accessible to any authenticated user (TENANT, OWNER, TENANT+OWNER, ADMIN) */}
      <Route element={<RequireRole roles={['TENANT', 'OWNER', 'ADMIN', 'TENANT+OWNER', 'TENANT+BUILDER']} />}>
        <Route path="/tenant/property/:id/checkout" element={<PaymentCheckout />} />
        <Route path="/tenant/property/:id/visit" element={<VisitBooking />} />
      </Route>

      {/* Protected Tenant Routes */}
      <Route element={<RequireRole roles={['TENANT']} />}>
        <Route path="/tenant/chats" element={<TenantChats />} />
        <Route path="/tenant/profile" element={<TenantProfile />} />
      </Route>

      {/* Owner Routes redirected to main platform modals */}
      <Route path="/owner" element={<Navigate to="/" replace />} />
      <Route path="/owner/my-listings" element={<Navigate to="/" replace />} />
      <Route path="/owner/listings" element={<Navigate to="/" replace />} />
      <Route path="/owner/requests" element={<Navigate to="/" replace />} />

      {/* Protected Admin Routes */}
      <Route element={<RequireRole roles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/admin/properties" element={<ManageProperties />} />
        <Route path="/admin/tenants" element={<ManageTenants />} />
        <Route path="/admin/owners" element={<ManageOwners />} />
        <Route path="/admin/profile" element={<AdminProfile />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    {!isAdminRoute && <HomeMateChatbot />}
    </Suspense>
  );
}
