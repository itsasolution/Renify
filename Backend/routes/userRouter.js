const express = require('express');
const { login, signup, DeleteUser, updateUser, myrides, checkUserBooking, cancelBooking, bookVehicle } = require('../Controllers/user.controller');
const upload = require('../utils/multer');
const { verifyToken, requireRole, requireSelfOrAdmin, cookieOptions } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { validateUserSignup, validateLogin, validateBooking } = require('../middleware/validators');
const router = express.Router();


// --- Auth Routes (public) ---
router.post('/sign-up', authLimiter, validateUserSignup, signup);
router.post("/login", authLimiter, validateLogin, login);
router.get("/logout", (req, res) => {
    res.clearCookie("token", cookieOptions);
    res.status(200).json({ message: 'Logged out successfully' });
});

// --- User profile (protected + owner-only) ---
router.route('/id/:uid')
    .get(verifyToken, requireSelfOrAdmin('uid', ['user']), (req, res) => res.json({ message: "get user endpoint" }))
    .delete(verifyToken, requireSelfOrAdmin('uid', ['user']), DeleteUser)
    .patch(verifyToken, requireSelfOrAdmin('uid', ['user']), upload.single('avatar'), updateUser);

// --- Bookings (protected + owner-only) ---
router.post("/bookVehicle", verifyToken, requireRole('user', 'admin'), validateBooking, bookVehicle);
router.post("/checkBooking", verifyToken, requireRole('user', 'admin'), checkUserBooking);
router.get("/myrides/:uid", verifyToken, requireSelfOrAdmin('uid', ['user']), myrides);

// FIX: was GET — changed to DELETE (mutates data, should not be a GET)
router.delete("/cancelBooking/:bookingId", verifyToken, cancelBooking);

module.exports = router;
