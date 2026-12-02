const express = require('express');
const {
  signup,
  login,
  verifyLoginOtp,
  forgotPassword,
  resetPassword,
  adminLogin,
  sendOtp,
  verifyOtp,
  me,
  updateProfile,
  requestPhoneChangeOtp,
  verifyPhoneChangeOtp,
  requestEmailChangeOtp,
  verifyEmailChangeOtp,
  submitUnblockAppeal,
  getNotifications,
  markNotificationsRead,
} = require('../controllers/authController');
const { authMiddleware } = require('../middlewares/authMiddleware');
const { createRateLimiter } = require('../middlewares/securityMiddleware');

const authStrictLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 25,
  keyPrefix: 'auth-strict',
  message: 'Too many authentication attempts. Please wait a few minutes and try again.',
});
const adminLoginLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyPrefix: 'admin-login',
  message: 'Too many admin login attempts. Please wait 15 minutes.',
});

const router = express.Router();
router.post('/signup', authStrictLimiter, signup);
router.post('/login', authStrictLimiter, login);
router.post('/verify-login-otp', authStrictLimiter, verifyLoginOtp);
router.post('/forgot-password', authStrictLimiter, forgotPassword);
router.post('/reset-password', authStrictLimiter, resetPassword);
router.post('/admin/login', adminLoginLimiter, adminLogin);
router.post('/send-otp', authStrictLimiter, sendOtp);
router.post('/verify-otp', authStrictLimiter, verifyOtp);
router.get('/me', authMiddleware, me);
router.patch('/profile', authMiddleware, updateProfile);
router.post('/profile/phone/request-otp', authMiddleware, requestPhoneChangeOtp);
router.post('/profile/phone/verify-otp', authMiddleware, verifyPhoneChangeOtp);
router.post('/profile/email/request-otp', authMiddleware, requestEmailChangeOtp);
router.post('/profile/email/verify-otp', authMiddleware, verifyEmailChangeOtp);

// ইউজার নোটিফিকেশন এন্ডপয়েন্ট
router.get('/notifications', authMiddleware, getNotifications);
router.post('/notifications/read', authMiddleware, markNotificationsRead);
router.patch('/notifications/read-all', authMiddleware, markNotificationsRead);

// ইউজার আনব্লক আপিল আবেদন সাবমিট এন্ডপয়েন্ট
router.post('/unblock-appeal', authMiddleware, submitUnblockAppeal);

module.exports = router;
