const express = require('express');
const router = express.Router();

const { findvehicle, getVehicleSchedule, addReview, paginate, filterVehicle, updateVehicle, deleteVehicle, getAllVehicles } = require("../Controllers/vehicle.controller");
const { recentBooking } = require('../Controllers/booking.controller');
const { verifyToken } = require('../middleware/auth');
const { validateReview, validateVehicleUpdate } = require('../middleware/validators');

// --- Public routes ---
router.get("/", paginate, filterVehicle);
router.get("/getAllVehicles", getAllVehicles);
router.get("/findvehicle/:vid", findvehicle);
router.get("/:vid/schedule", getVehicleSchedule);

// --- Protected routes ---
router.get("/recentBooking/:bookingId", verifyToken, recentBooking);
router.post("/addreview/:vid", verifyToken, validateReview, addReview);

// FIX: was POST for update — changed to PATCH (partial update semantics)
router.patch("/update/:id", verifyToken, validateVehicleUpdate, updateVehicle);
router.delete("/:id", verifyToken, deleteVehicle);

module.exports = router;
