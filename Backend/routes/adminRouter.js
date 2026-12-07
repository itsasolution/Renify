const express = require('express');
const router = express.Router();
const { verifyToken, requireAdmin } = require('../middleware/auth');
const { authLimiter } = require('../middleware/rateLimit');
const { validateLogin } = require('../middleware/validators');
const {
    adminLogin,
    getDashboardStats,
    getAllUsers,
    deleteUserByAdmin,
    getAllProviders,
    deleteProviderByAdmin,
    getAllVehiclesAdmin,
    toggleVehicleAvailability,
    deleteVehicleByAdmin,
    getAllBookings,
    updateBookingStatus,
} = require('../Controllers/admin.controller');

// Public admin auth endpoint
router.post('/login', authLimiter, validateLogin, adminLogin);

// All routes below require a valid JWT AND role === 'admin'
router.use(verifyToken, requireAdmin);

router.get('/stats', getDashboardStats);

router.get('/users', getAllUsers);
router.delete('/users/:id', deleteUserByAdmin);

router.get('/providers', getAllProviders);
router.delete('/providers/:id', deleteProviderByAdmin);

router.get('/vehicles', getAllVehiclesAdmin);
router.patch('/vehicles/:id/availability', toggleVehicleAvailability);
router.delete('/vehicles/:id', deleteVehicleByAdmin);

router.get('/bookings', getAllBookings);
router.patch('/bookings/:id/status', updateBookingStatus);

module.exports = router;
