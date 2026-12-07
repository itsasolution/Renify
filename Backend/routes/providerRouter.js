const express = require('express');
const { signup, login, myVehicles, updateUser, DeleteUser, currentBooking } = require('../Controllers/provider.controller');
const upload = require('../utils/multer');
const { findProviderBooking, startRide, completeRide } = require('../Controllers/booking.controller');
const { cancelBooking } = require('../Controllers/user.controller');
const { verifyToken, requireRole, requireSelfOrAdmin, cookieOptions } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { validateProviderSignup, validateLogin } = require('../middleware/validators');
const router = express.Router();

// --- Auth Routes (public) ---
router.post('/sign-up', authLimiter, validateProviderSignup, signup);
router.post("/login", authLimiter, validateLogin, login);
router.get("/logout", async (req, res) => {
    res.clearCookie("token", cookieOptions);
    res.status(200).json({ message: 'Logged out successfully' });
});

// --- Provider Profile (protected + owner-only) ---
router.route('/id/:uid')
    .delete(verifyToken, requireSelfOrAdmin('uid', ['provider']), DeleteUser)
    .patch(verifyToken, requireSelfOrAdmin('uid', ['provider']), upload.single('avatar'), updateUser);

// --- Vehicles (protected + owner-only) ---
router.post("/my-vehicles", verifyToken, requireRole('provider', 'admin'), myVehicles);

// --- Bookings (protected + owner-only) ---
router.get("/find-bookings/:providerId", verifyToken, requireSelfOrAdmin('providerId', ['provider']), findProviderBooking);
router.get('/currentBooking/:bookingId', verifyToken, currentBooking);

// FIX: was GET — changed to PATCH (mutates booking status)
router.patch('/complete/:bookingId', verifyToken, completeRide);
router.patch('/currentBooking/start/:bookingId', verifyToken, startRide);

// FIX: was GET — changed to DELETE
router.delete("/cancelBooking/:bookingId", verifyToken, cancelBooking);

module.exports = router;
