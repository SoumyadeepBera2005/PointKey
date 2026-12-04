// Share these import promises with React.lazy so likely next pages and modals are ready
// before a user clicks through to them.
export const preloadSearchResults = () => import('../pages/tenant/SearchResults');
export const preloadPropertyDetails = () => import('../pages/tenant/PropertyDetails');
export const preloadPaymentCheckout = () => import('../pages/tenant/PaymentCheckout');
export const preloadVisitBooking = () => import('../pages/tenant/VisitBooking');
export const preloadTenantProfile = () => import('../pages/tenant/TenantProfile');
export const preloadTenantChats = () => import('../pages/tenant/TenantChats');

export const preloadPostPropertyModal = () => import('../components/modals/PostPropertyModal');
export const preloadMyPropertiesModal = () => import('../components/modals/MyPropertiesModal');
export const preloadOwnerVisitRequestsModal = () => import('../components/modals/OwnerVisitRequestsModal');
export const preloadTenantBookedModal = () => import('../components/modals/TenantBookedPropertiesModal');
export const preloadTenantActivityModal = () => import('../components/modals/TenantActivityPropertiesModal');
export const preloadServiceDrawer = () => import('../components/modals/ServiceDrawer');

export function warmTenantRoutes() {
  preloadSearchResults();
  preloadPropertyDetails();
  preloadPaymentCheckout();
  preloadVisitBooking();
  preloadTenantProfile();
}

export function warmProfileMenuAssets() {
  preloadTenantActivityModal();
  preloadMyPropertiesModal();
  preloadOwnerVisitRequestsModal();
  preloadTenantBookedModal();
  preloadPostPropertyModal();
  preloadTenantProfile();
}
