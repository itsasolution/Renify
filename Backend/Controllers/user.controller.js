const mongoose = require("mongoose");
const userModel = require("../models/user.model");
const bcrypt = require('bcrypt');
const { createToken, cookieOptions } = require("../middleware/auth");
const { pickAllowedFields } = require("../middleware/validators");
const { deleteImageByUrl } = require("../utils/storage");
const { calculateRentalQuote } = require("../utils/pricing");
const bucket = require("../utils/firebase");
require("dotenv").config();
const BookingModel = require("../models/bookings.model");
const vehiclesModel = require("../models/vehicles.model");

// Utility function to remove spaces from a string
const removeSpaces = (str) => str.replace(/\s+/g, '');

// Shared createToken and cookieOptions imported from ../middleware/auth

// Helper: strip password from user object before sending to client
const sanitizeUser = (userDoc) => {
    const obj = userDoc.toObject ? userDoc.toObject() : { ...userDoc };
    delete obj.password;
    return obj;
};

const signup = async (req, res) => {
    const { username, email, name, password } = req.body;

    if (!username || !email || !name || !password) {
        return res.status(400).json({ message: 'All fields are required' });
    }

    try {
        const userExists = await userModel.findOne({ username });
        if (userExists) {
            return res.status(409).json({ message: 'User already exists' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const userdata = await userModel.create({ username, name, email, password: hashedPassword });

        const token = createToken(userdata, 'user');
        res.cookie("token", token, cookieOptions);

        res.status(201).json({ message: "Registration successful!", token, userdata: sanitizeUser(userdata) });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const login = async (req, res) => {
    const { credential, password } = req.body;

    if (!credential || !password) {
        return res.status(400).json({ message: 'Username/email and password are required' });
    }

    try {
        const SearchCredential = removeSpaces(credential);
        let user = await userModel.findOne({ username: SearchCredential }).populate('myRides');

        if (!user) {
            user = await userModel.findOne({ email: new RegExp(`^${SearchCredential}$`, 'i') }).populate('myRides');
            if (!user) {
                return res.status(401).json({ message: 'Invalid username/email or password' });
            }
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Invalid username/email or password' });
        }

        const token = createToken(user, 'user');
        res.cookie('token', token, cookieOptions);

        res.status(200).json({ message: 'Login successful', token, userdata: sanitizeUser(user) });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const DeleteUser = async (req, res) => {
    if (!req.params.uid)
        return res.status(400).json({ err: "user id missing" });

    const user = await userModel.findOne({ _id: req.params.uid });
    if (!user) {
        return res.status(404).json({ message: "User Not Found" });
    }

    try {
        await deleteImageByUrl(user.avatar);
        await userModel.deleteOne({ _id: req.params.uid });
        res.status(200).json({ message: "User deleted successfully" });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const ALLOWED_USER_UPDATE_FIELDS = ['name', 'email', 'mobileNumber', 'address', 'documents'];

// in user route file multer setup
const updateUser = async (req, res) => {
    if (!req.params.uid)
        return res.status(400).json({ err: "user id missing" });

    const user = await userModel.findById(req.params.uid);
    if (!user) {
        return res.status(404).json({ message: 'User not found' });
    }

    let publicUrl;
    let update = pickAllowedFields(req.body, ALLOWED_USER_UPDATE_FIELDS);

    if (user.avatar && req.file) {
        await deleteImageByUrl(user.avatar);
    }

    const uploadFile = async () => {
        const fileName = `Renify/Avatars/${Date.now()}-${req.file.originalname}`;

        const blob = bucket.file(fileName);
        const blobStream = blob.createWriteStream({
            metadata: {
                contentType: req.file.mimetype
            }
        });

        await new Promise((resolve, reject) => {
            blobStream.on('error', (err) => {
                reject(err);
            });

            blobStream.on('finish', async () => {
                publicUrl = `https://storage.googleapis.com/${bucket.name}/${fileName}`;
                await blob.makePublic();
                resolve();
            });

            blobStream.end(req.file.buffer);
        });
    };

    try {
        if (req.file) {
            await uploadFile();
        }

        if (publicUrl) update["avatar"] = publicUrl;

        const updatedUser = await userModel.findByIdAndUpdate(req.params.uid, update, { new: true });

        res.status(200).json({ user: sanitizeUser(updatedUser) });
    }
    catch (err) {
        res.status(500).json({ error: err.message });
    }
};

// BOOKING SECTION

const bookVehicle = async (req, res) => {
    const { id, userId: requestedUserId, bookingDate, passCode, startDate, endDate } = req.body;
    if (requestedUserId && requestedUserId !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Access denied. Cannot book on behalf of another user.' });
    }
    const userId = req.user.role === 'admin' && requestedUserId ? requestedUserId : req.user.id;
    const session = await mongoose.startSession();

    try {
        let createdBooking;
        let abortError;

        await session.withTransaction(async () => {
            const vehicle = await vehiclesModel.findOneAndUpdate(
                { _id: id, availability: true },
                { $inc: { __v: 1 } },
                { new: true, session }
            );

            if (!vehicle) {
                const exists = await vehiclesModel.exists({ _id: id }).session(session);
                abortError = exists
                    ? { status: 409, message: "Vehicle is currently paused by the owner" }
                    : { status: 404, message: "Vehicle not found" };
                throw new Error(abortError.message);
            }

            const quote = calculateRentalQuote(startDate, endDate, vehicle);
            if (quote.error) {
                abortError = { status: 400, message: quote.error };
                throw new Error(abortError.message);
            }

            if (quote.startDate.getTime() < Date.now() - 5 * 60 * 1000) {
                abortError = { status: 400, message: "Start date cannot be in the past." };
                throw new Error(abortError.message);
            }

            const overlappingBooking = await BookingModel.exists({
                vehicle: id,
                status: { $in: ['Booked', 'Ongoing'] },
                startDate: { $lt: quote.endDate },
                endDate: { $gt: quote.startDate },
            }).session(session);

            if (overlappingBooking) {
                abortError = { status: 409, message: "Vehicle is already booked for the selected dates" };
                throw new Error(abortError.message);
            }

            const user = await userModel.findById(userId).session(session);
            if (!user) {
                abortError = { status: 404, message: "User not found" };
                throw new Error(abortError.message);
            }

            const resolvedPassCode = passCode || Math.floor(1000 + Math.random() * 9000);

            const [booking] = await BookingModel.create([{
                user: userId,
                vehicle: id,
                provider: vehicle.providerId,
                bookingDate: bookingDate || new Date(),
                startDate: quote.startDate,
                endDate: quote.endDate,
                journeyTime: quote.journeyTime,
                cost: quote.cost,
                passCode: resolvedPassCode,
            }], { session });

            vehicle.bookings.push(booking._id);
            await vehicle.save({ session });

            user.myRides.push(booking._id);
            await user.save({ session });

            createdBooking = booking;
        });

        if (abortError) {
            return res.status(abortError.status).json({ message: abortError.message });
        }

        return res.status(201).json({ booking: createdBooking });
    } catch (err) {
        if (err.message === "Vehicle is currently paused by the owner" || err.message === "Vehicle Not Available" || err.message === "Vehicle is already booked for the selected dates") {
            return res.status(409).json({ message: err.message });
        }
        if (err.message.includes("Rental duration") || err.message.includes("Invalid start or end date") || err.message.includes("Start date cannot be in the past")) {
            return res.status(400).json({ message: err.message });
        }
        if (err.message === "Vehicle not found" || err.message === "User not found") {
            return res.status(404).json({ message: err.message });
        }
        return res.status(500).json({ error: err.message });
    } finally {
        await session.endSession();
    }
};

const myrides = async (req, res) => {
    if (!req.params.uid)
        return res.status(400).json({ err: "user id missing" });

    try {
        const user = await userModel.findOne({ _id: req.params.uid })
            .populate({
                path: 'myRides',
                populate: {
                    path: 'vehicle',
                    model: 'Vehicle'
                }
            });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        const bookings = user.myRides;
        return res.status(200).json(bookings);

    } catch (err) {
        console.error("Error fetching user with bookings and vehicles:", err);
        return res.status(500).json({ error: err.message });
    }
};

// FindBooking User for current vehicle
const checkUserBooking = async (req, res) => {
    const { uid: requestedUid, vid } = req.body;
    if (requestedUid && requestedUid !== req.user.id && req.user.role !== 'admin') {
        return res.status(403).json({ message: 'Access denied.' });
    }
    const uid = req.user.role === 'admin' && requestedUid ? requestedUid : req.user.id;

    try {
        const booking = await BookingModel.findOne({
            user: uid,
            vehicle: vid,
            status: { $in: ['Ongoing', 'Booked'] }
        }).populate("provider");

        if (!booking) {
            return res.status(404).json({ message: "No bookings found" });
        }
        res.status(200).json({ booking });

    } catch (err) {
        res.status(500).json({ error: err.message });
    }
};

const cancelBooking = async (req, res) => {
    if (!req.params.bookingId) {
        return res.status(400).json({ message: "Booking id missing" });
    }

    try {
        const existingBooking = await BookingModel.findById(req.params.bookingId).select('user provider');
        if (!existingBooking) {
            return res.status(404).json({ message: "Booking not found" });
        }

        const isOwner =
            existingBooking.user?.toString() === req.user.id ||
            existingBooking.provider?.toString() === req.user.id ||
            req.user.role === 'admin';
        if (!isOwner) {
            return res.status(403).json({ message: "Access denied. You cannot cancel this booking." });
        }
    } catch (err) {
        return res.status(500).json({ error: err.message });
    }

    const session = await mongoose.startSession();

    try {
        let notFound = false;

        await session.withTransaction(async () => {
            const booking = await BookingModel.findByIdAndDelete(req.params.bookingId, { session });

            if (!booking) {
                notFound = true;
                return;
            }

            await userModel.findByIdAndUpdate(
                booking.user,
                { $pull: { myRides: booking._id } },
                { session }
            );

            await vehiclesModel.findByIdAndUpdate(
                booking.vehicle,
                {
                    $pull: { bookings: booking._id },
                },
                { session }
            );
        });

        if (notFound) {
            return res.status(404).json({ message: "Booking not found" });
        }

        return res.status(200).json({ message: "Booking cancelled" });
    } catch (err) {
        return res.status(500).json({ error: err.message });
    } finally {
        await session.endSession();
    }
};

module.exports = {
    login, signup, DeleteUser, updateUser, myrides, checkUserBooking, cancelBooking, bookVehicle
};
