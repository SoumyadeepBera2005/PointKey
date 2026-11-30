// Share these import promises with React.lazy so likely next pages are ready
// before a user clicks through to them.
export const preloadPropertyDetails = () => import('../pages/tenant/PropertyDetails');
export const preloadPaymentCheckout = () => import('../pages/tenant/PaymentCheckout');
export const preloadVisitBooking = () => import('../pages/tenant/VisitBooking');
