// Share these import promises with React.lazy so likely next pages are ready
// before a user clicks through to them.
export const preloadSearchResults = () => import('../pages/tenant/SearchResults');
export const preloadPropertyDetails = () => import('../pages/tenant/PropertyDetails');
export const preloadPaymentCheckout = () => import('../pages/tenant/PaymentCheckout');
export const preloadVisitBooking = () => import('../pages/tenant/VisitBooking');
export const preloadTenantProfile = () => import('../pages/tenant/TenantProfile');
export const preloadTenantChats = () => import('../pages/tenant/TenantChats');

export function warmTenantRoutes() {
  preloadSearchResults();
  preloadPropertyDetails();
  preloadPaymentCheckout();
  preloadVisitBooking();
  preloadTenantProfile();
}
