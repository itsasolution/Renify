const vehiclesModel = require("../models/vehicles.model");
const VehicleModel = require("../models/vehicles.model");
const providerModel = require("../models/provider.model");
const BookingModel = require("../models/bookings.model");
const { pickAllowedFields } = require("../middleware/validators");
const { deleteImageByUrl } = require("../utils/storage");


const getAllVehicles = async (req, res) => {
    try {
        const vehicles = await vehiclesModel.find({ availability: true })?.populate('providerId');
        if (!vehicles) {
            return res.status(404).json({ message: "Vehicle Not found !" });
        }
        res.status(200).json(vehicles);

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// FIX: recalculate after adding the new review (called after push), not before
const calculateOverallRating = (reviews) => {
    if (!reviews || reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
    return parseFloat((sum / reviews.length).toFixed(1));
};

const addReview = async (req, res) => {
    try {
        const vehicle = await VehicleModel.findById(req.params.vid);
        if (!vehicle) {
            return res.status(404).json({ message: "Vehicle not found" });
        }

        // Push first, THEN recalculate so the new review is counted
        vehicle.reviews.push(req.body);
        vehicle.overallRating = calculateOverallRating(vehicle.reviews);

        await vehicle.save();
        res.status(201).json(vehicle);

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

async function findvehicle(req, res) {
    try {
        const vehicle = await VehicleModel.findOne({ _id: req.params.vid })?.populate("providerId");
        if (!vehicle)
            return res.status(404).json({ message: "No such vehicle available" });

        vehicle.overallRating = calculateOverallRating(vehicle.reviews);

        res.status(200).json(vehicle);
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
}

/**
 * Returns non-PII active/upcoming booking windows and expected return time for a vehicle.
 */
async function getVehicleSchedule(req, res) {
    try {
        const now = new Date();
        const bookings = await BookingModel.find({
            vehicle: req.params.vid,
            status: { $in: ['Booked', 'Ongoing'] },
            endDate: { $gt: now },
        })
            .select('startDate endDate status')
            .sort({ startDate: 1 })
            .lean();

        const currentSlot = bookings.find(
            (slot) => new Date(slot.startDate) <= now && new Date(slot.endDate) > now
        ) || null;

        return res.status(200).json({
            bookings,
            isCurrentlyBooked: Boolean(currentSlot),
            currentReturnDate: currentSlot ? currentSlot.endDate : null,
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
}

const filterVehicle = async (req, res) => {
    res.json(res.paginatedResults);
};

// Pagination middleware
const paginate = async (req, res, next) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    let filterParams = {};

    if (req.query.type && req.query.type !== "all") {
        filterParams.type = req.query.type;
    }

    if (req.query.availability && req.query.availability !== "all") {
        filterParams.availability = req.query.availability === "true";
    }

    try {
        const results = await VehicleModel.find(filterParams).limit(limit).skip(skip).exec();
        const totalDocuments = await VehicleModel.countDocuments(filterParams).exec();

        const response = {
            results,
            pagination: {
                totalDocuments,
                totalPages: Math.ceil(totalDocuments / limit),
                currentPage: page,
                nextPage: page < Math.ceil(totalDocuments / limit) ? page + 1 : null,
                prevPage: page > 1 ? page - 1 : null,
            }
        };

        res.paginatedResults = response;
        next();

    } catch (e) {
        res.status(500).json({ error: e.message });
    }
};


const ALLOWED_VEHICLE_UPDATE_FIELDS = [
    'type',
    'brand',
    'model',
    'registrationNumber',
    'rentPerDay',
    'rentPerHour',
    'location',
    'city',
    'availability',
];

const updateVehicle = async (req, res) => {
    if (!req.params.id) {
        return res.status(400).json({ message: "Vehicle ID required" });
    }
    try {
        const existing = await vehiclesModel.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({ message: "Vehicle Not found !" });
        }
        if (existing.providerId?.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ message: "Access denied. You do not own this vehicle." });
        }

        const updateData = pickAllowedFields(req.body, ALLOWED_VEHICLE_UPDATE_FIELDS);

        const vehicle = await vehiclesModel.findByIdAndUpdate(req.params.id, updateData, { new: true }).populate('providerId');
        res.status(200).json(vehicle);

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const deleteVehicle = async (req, res) => {
    if (!req.params.id) {
        return res.status(400).json({ message: "Vehicle ID required" });
    }
    try {
        const existing = await vehiclesModel.findById(req.params.id);
        if (!existing) {
            return res.status(404).json({ message: "Vehicle Not found !" });
        }
        if (existing.providerId?.toString() !== req.user.id && req.user.role !== 'admin') {
            return res.status(403).json({ message: "Access denied. You do not own this vehicle." });
        }

        await Promise.allSettled((existing.images || []).map(deleteImageByUrl));
        await providerModel.findByIdAndUpdate(existing.providerId, {
            $pull: { vehicles: existing._id },
        });
        await vehiclesModel.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: "Deleted Successfully" });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};


module.exports = {
    findvehicle, getVehicleSchedule, filterVehicle, addReview, paginate, updateVehicle, deleteVehicle, getAllVehicles
};
