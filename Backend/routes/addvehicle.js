const express = require('express');
const multer = require('multer');
const router = express.Router();
const providerModel = require("../models/provider.model");
const sharp = require('sharp');
const bucket = require("../utils/firebase");
const vehiclesModel = require('../models/vehicles.model');
const { verifyToken, requireRole } = require('../middleware/auth');

// Memory storage — files are processed in-memory and uploaded directly to Firebase
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024 } // 5 MB per file
}).array('images', 10);

// POST /addvehicle
router.post('/', verifyToken, requireRole('provider', 'admin'), (req, res) => {
    upload(req, res, async (err) => {
        if (err) {
            return res.status(400).json({ message: err.message });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({ message: 'No files uploaded' });
        }

        if (req.user.role !== 'admin' && req.body.PID && req.body.PID !== req.user.id) {
            return res.status(403).json({ message: 'Access denied. Cannot add vehicle for another provider.' });
        }

        const providerId = req.user.role === 'admin' && req.body.PID ? req.body.PID : req.user.id;
        if (!providerId) {
            return res.status(400).json({ message: 'Provider ID is required' });
        }

        try {
            const provider = await providerModel.findById(providerId);
            if (!provider) {
                return res.status(404).json({ message: 'Provider not found' });
            }

            // Upload all images in parallel, resizing each with Sharp first
            const uploadPromises = req.files.map(async (file) => {
                const resizedBuffer = await sharp(file.buffer)
                    .resize(800) // width 800px, height auto
                    .toBuffer();

                const fileName = `Renify/${provider.username}/${Date.now()}-${file.originalname}`;
                const fileRef = bucket.file(fileName);

                await fileRef.save(resizedBuffer, { contentType: file.mimetype });
                await fileRef.makePublic();

                return `https://storage.googleapis.com/${bucket.name}/${fileName}`;
            });

            const imageUrls = await Promise.all(uploadPromises);

            const { type, brand, model, registrationNumber, rentPerDay, rentPerHour, location, city } = req.body;

            const vehicle = await vehiclesModel.create({
                providerId: provider._id,
                images: imageUrls,
                type, brand, model, registrationNumber, rentPerDay, rentPerHour, location, city
            });

            provider.vehicles.push(vehicle._id);
            await provider.save();

            res.status(201).json({
                message: 'Vehicle added successfully',
                newVehicle: vehicle
            });

        } catch (error) {
            if (error.code === 11000) {
                return res.status(422).json({ res: "Registration number is already used" });
            }
            res.status(500).json({ message: error.message });
        }
    });
});

module.exports = router;
