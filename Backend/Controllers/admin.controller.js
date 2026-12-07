const bcrypt = require('bcrypt');
const { createToken, cookieOptions } = require('../middleware/auth');
const { deleteImageByUrl } = require('../utils/storage');
const userModel = require('../models/user.model');
const providerModel = require('../models/provider.model');
const vehiclesModel = require('../models/vehicles.model');
const BookingModel = require('../models/bookings.model');

const removeSpaces = (str) => str.replace(/\s+/g, '');

// Shared createToken and cookieOptions imported from ../middleware/auth

const sanitizeDoc = (doc) => {
    const obj = doc.toObject ? doc.toObject() : { ...doc };
    delete obj.password;
    return obj;
};

const adminLogin = async (req, res) => {
    const { credential, password } = req.body;

    if (!credential || !password) {
        return res.status(400).json({ message: 'Username/email and password are required' });
    }

    try {
        const searchCredential = removeSpaces(credential);
        let user = await userModel.findOne({ username: searchCredential });

        if (!user) {
            user = await userModel.findOne({ email: new RegExp(`^${searchCredential}$`, 'i') });
        }

        if (!user) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        if (user.role !== 'admin') {
            return res.status(403).json({ message: 'Access denied. Admin account required.' });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid credentials' });
        }

        const token = createToken(user, 'admin');
        res.cookie('token', token, cookieOptions);

        return res.status(200).json({
            message: 'Admin login successful',
            token,
            userdata: sanitizeDoc(user),
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const getDashboardStats = async (req, res) => {
    try {
        const [
            totalUsers,
            totalProviders,
            totalVehicles,
            availableVehicles,
            totalBookings,
            activeBookings,
            completedBookings,
            revenueAgg,
        ] = await Promise.all([
            userModel.countDocuments({ role: 'user' }),
            providerModel.countDocuments(),
            vehiclesModel.countDocuments(),
            vehiclesModel.countDocuments({ availability: true }),
            BookingModel.countDocuments(),
            BookingModel.countDocuments({ status: { $in: ['Booked', 'Ongoing'] } }),
            BookingModel.countDocuments({ status: 'Completed' }),
            BookingModel.aggregate([
                { $match: { status: 'Completed' } },
                { $group: { _id: null, total: { $sum: '$cost' } } },
            ]),
        ]);

        const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].total : 0;

        return res.status(200).json({
            totalUsers,
            totalProviders,
            totalVehicles,
            availableVehicles,
            totalBookings,
            activeBookings,
            completedBookings,
            totalRevenue,
        });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const getAllUsers = async (req, res) => {
    try {
        const users = await userModel
            .find({ role: { $ne: 'admin' } })
            .select('-password')
            .sort({ createdAt: -1 });
        return res.status(200).json(users);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const deleteUserByAdmin = async (req, res) => {
    const { id } = req.params;
    try {
        if (req.adminUser._id.toString() === id) {
            return res.status(400).json({ message: 'Cannot delete your own admin account' });
        }

        const user = await userModel.findByIdAndDelete(id);
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        await deleteImageByUrl(user.avatar);
        return res.status(200).json({ message: 'User deleted successfully' });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const getAllProviders = async (req, res) => {
    try {
        const providers = await providerModel
            .find()
            .select('-password')
            .populate('vehicles', 'brand model registrationNumber availability')
            .sort({ createdAt: -1 });
        return res.status(200).json(providers);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const deleteProviderByAdmin = async (req, res) => {
    const { id } = req.params;
    try {
        const provider = await providerModel.findByIdAndDelete(id);
        if (!provider) {
            return res.status(404).json({ message: 'Provider not found' });
        }

        const providerVehicles = await vehiclesModel.find({ providerId: provider._id }).select('images');
        const imageUrls = providerVehicles.flatMap((v) => v.images || []);
        await Promise.allSettled([deleteImageByUrl(provider.avatar), ...imageUrls.map(deleteImageByUrl)]);

        await vehiclesModel.deleteMany({ providerId: provider._id });
        return res.status(200).json({ message: 'Provider and associated vehicles deleted' });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const getAllVehiclesAdmin = async (req, res) => {
    try {
        const vehicles = await vehiclesModel
            .find()
            .populate('providerId', 'name username email')
            .sort({ createdAt: -1 });
        return res.status(200).json(vehicles);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const toggleVehicleAvailability = async (req, res) => {
    const { id } = req.params;
    try {
        const vehicle = await vehiclesModel.findById(id);
        if (!vehicle) {
            return res.status(404).json({ message: 'Vehicle not found' });
        }

        vehicle.availability =
            typeof req.body.availability === 'boolean'
                ? req.body.availability
                : !vehicle.availability;

        await vehicle.save();
        return res.status(200).json(vehicle);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const deleteVehicleByAdmin = async (req, res) => {
    const { id } = req.params;
    try {
        const vehicle = await vehiclesModel.findByIdAndDelete(id);
        if (!vehicle) {
            return res.status(404).json({ message: 'Vehicle not found' });
        }

        await Promise.allSettled((vehicle.images || []).map(deleteImageByUrl));
        await providerModel.findByIdAndUpdate(vehicle.providerId, {
            $pull: { vehicles: vehicle._id },
        });

        return res.status(200).json({ message: 'Vehicle deleted successfully' });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const getAllBookings = async (req, res) => {
    try {
        const bookings = await BookingModel.find()
            .populate('user', 'name email mobileNumber')
            .populate('provider', 'name email')
            .populate('vehicle', 'brand model registrationNumber')
            .sort({ createdAt: -1 });
        return res.status(200).json(bookings);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

const updateBookingStatus = async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;

    if (!['Booked', 'Ongoing', 'Completed'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status value' });
    }

    try {
        const booking = await BookingModel.findByIdAndUpdate(
            id,
            { status },
            { new: true }
        )
            .populate('user', 'name email mobileNumber')
            .populate('provider', 'name email')
            .populate('vehicle', 'brand model registrationNumber');

        if (!booking) {
            return res.status(404).json({ message: 'Booking not found' });
        }

        if (booking.vehicle) {
            await vehiclesModel.findByIdAndUpdate(booking.vehicle._id, {
                availability: status === 'Completed',
            });
        }

        return res.status(200).json(booking);
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }
};

module.exports = {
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
};
