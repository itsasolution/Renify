require('dotenv').config();
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const userModel = require('../models/user.model');

async function seedAdmin() {
    const email = process.env.ADMIN_EMAIL?.trim();
    const password = process.env.ADMIN_PASSWORD;
    const username = process.env.ADMIN_USERNAME?.trim() || 'admin';
    const name = process.env.ADMIN_NAME?.trim() || 'Renify Admin';

    if (!email || !password) {
        console.error('Error: ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required.');
        process.exit(1);
    }

    if (password.length < 6) {
        console.error('Error: ADMIN_PASSWORD must be at least 6 characters long.');
        process.exit(1);
    }

    await connectDB();

    try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const existing = await userModel.findOne({ $or: [{ email }, { username }] });

        if (existing) {
            existing.email = email;
            existing.username = username;
            existing.name = name;
            existing.password = hashedPassword;
            existing.role = 'admin';
            await existing.save();
            console.log(`Updated existing account "${existing.email}" with admin role.`);
        } else {
            await userModel.create({
                username,
                name,
                email,
                password: hashedPassword,
                role: 'admin',
            });
            console.log(`Created admin account "${email}".`);
        }
    } finally {
        await mongoose.disconnect();
    }
}

seedAdmin().catch((err) => {
    console.error('Failed to seed admin account:', err.message);
    process.exit(1);
});
